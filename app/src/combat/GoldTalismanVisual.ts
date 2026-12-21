import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group, Mesh, MeshBasicMaterial,
  Object3D, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3,
} from 'three'
import type {Player} from '../types'

type Contact='shield'|'broken'|'hurt'
const axes=new Vector3(.81,1.14,.74), body=new Vector3(.34,.58,.31)
const rises=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t)
const {sin,cos,sqrt,PI}=Math
const lead=18, coils=88, sides=7, thickness=.031
const up=new Vector3(0,1,0)
const positions=(n:number)=>new BufferAttribute(new Float32Array(n*3),3).setUsage(DynamicDrawUsage)

// Draw the lacquer directly in UV space. The strokes go bright before the
// final, much faster, movement to the chest. No texture or canvas lifetime.
function makePaper(){
  return new Mesh(new PlaneGeometry(.239,.418),new ShaderMaterial({
    side:DoubleSide,toneMapped:false,uniforms:{shine:{value:0}},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v; uniform float shine;
      float stroke(vec2 p,vec2 a,vec2 b){
        vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
      }
      void main(){
        vec2 p=vec2(abs(v.x-.5),v.y);
        float d=min(stroke(p,vec2(.25,.85),vec2(.0,.7)),stroke(p,vec2(0.,.9),vec2(0.,.23)));
        d=min(d,stroke(p,vec2(0.,.73),vec2(.31,.73)));
        d=min(d,stroke(p,vec2(.26,.625),vec2(.0,.5)));
        d=min(d,stroke(p,vec2(0.,.5),vec2(.25,.405)));
        d=min(d,stroke(p,vec2(.25,.405),vec2(0.,.25)));
        d=min(d,stroke(p,vec2(.205,.125),vec2(0.,.25)));
        float ink=1.-smoothstep(.02,.03+fwidth(d)*.7,d);
        float trim=1.-smoothstep(.006,.025,abs(max(p.x,abs(p.y-.5))-.42));
        float lit=smoothstep(1.-shine*1.25,1.16-shine*1.25,v.y);
        vec3 paper=mix(vec3(.39,.071,.016),vec3(.81,.27,.048),v.y);
        vec3 lacquer=mix(vec3(.55,.24,.035),vec3(1.,.95,.41),lit);
        vec3 c=mix(paper,lacquer,max(ink,trim*.84)) + vec3(.21,.16,.04)*lit*(1.-smoothstep(.0,.105,d));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
}

// Front surface only. The wave is a chord distance on the unit ellipsoid,
// not a camera-facing sprite or full-screen pulse. Deformation goes inward.
function makeShell(){
  const shell=new Mesh(new SphereGeometry(1,48,30),new ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{a:{value:0},seal:{value:0},age:{value:1},travel:{value:3},pole:{value:new Vector3(0,0,-1)}},
    vertexShader:`varying vec3 n; varying vec3 eye; varying vec3 unit;
      uniform vec3 pole; uniform float age; uniform float travel;
      void main(){
        unit=position;
        float d=length(unit-pole);
        float press=(1.-smoothstep(.035,.19,age))*(1.-smoothstep(0.,.58,d));
        float ring=(1.-smoothstep(.045,.17,abs(d-travel)))*(1.-smoothstep(.07,.235,age));
        vec3 local=unit*(1.-press*.082-ring*.034);
        vec4 view=modelViewMatrix*vec4(local,1.);
        n=normalMatrix*normal;
        eye=-view.xyz;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`varying vec3 n; varying vec3 eye; varying vec3 unit;
      uniform vec3 pole;uniform float age;uniform float seal;uniform float a;uniform float travel;
      void main(){
        vec3 s=normalize(unit);
        float edge=1.-clamp(dot(normalize(n),normalize(eye)),0.,1.);
        float rim=edge*edge;
        float d=length(s-pole);
        float wake=1.-smoothstep(.035,.29,age);
        float wave=(1.-smoothstep(.009,.066,abs(d-travel)))*wake;
        float pulse=(1.-smoothstep(.075,.52,d))*(1.-smoothstep(.018,.16,age));
        float rimHit=wake*rim*smoothstep(.12,1.,dot(s,pole)*.64+.56);
        float seam=s.y+.09*s.x+.062*s.z*s.x;
        float edgeLine=1.-smoothstep(.004,.026,abs(abs(seam)-.745));
        float opening=(1.-smoothstep(.04,.16,abs(abs(seam)-seal*1.24)))*(1.-seal);
        float gold=clamp(rim*1.4+edgeLine*.34+opening+wave+pulse,0.,1.);
        vec3 c=mix(vec3(.71,.32,.027),vec3(1.,.79,.285),gold);
        c=mix(c,vec3(1.,.94,.55),min(1.,wave+pulse+rimHit));
        float alpha=a*(.028+.57*rim+.145*edgeLine+.24*opening)
                    +(.15+.31*a)*wave+.64*pulse+.25*rimHit;
        gl_FragColor=vec4(c,min(.85,alpha));
        #include <colorspace_fragment>
      }`
  }))
  shell.scale.copy(axes)
  shell.renderOrder=7
  return shell
}

function makeCord(){
  const n=(lead+coils+1)*sides
  const pos=positions(n)
  const rgb=new BufferAttribute(new Float32Array(n*3),3)
  const index:number[]=[]
  const ink=new Color(0x1a171d),braid=new Color(0x4a4140),glint=new Color(0x796444)
  for(let i=0;i<=lead+coils;i++){
    for(let j=0;j<sides;j++){
      const a=i*sides+j, b=i*sides+(j+1)%sides
      const stripe=(j+i)%sides
      const c=stripe===1?glint:stripe===0||stripe===2?braid:ink
      rgb.setXYZ(a,c.r,c.g,c.b)
      if(i<lead+coils)index.push(a,b,a+sides,b,b+sides,a+sides)
    }
  }
  const geom=new BufferGeometry().setIndex(index).setAttribute('position',pos).setAttribute('color',rgb)
  const cord=new Mesh(geom,new MeshBasicMaterial({vertexColors:true,toneMapped:false,side:DoubleSide}))
  cord.renderOrder=8
  cord.frustumCulled=false
  return cord
}

/** Original practice props. Only this trial owns these five reusable meshes;
 * it never grants a block, makes a hit test, or alters the player's material. */
export class GoldTalismanVisual {
  readonly paper=makePaper()
  readonly shell=makeShell()
  readonly threads=makeCord()
  readonly orb=new Mesh(new SphereGeometry(.094,14,10),new MeshBasicMaterial({vertexColors:true,toneMapped:false}))
  readonly fragments=new Mesh(new BufferGeometry().setAttribute('position',positions(12*3)),
    new MeshBasicMaterial({side:DoubleSide,toneMapped:false,transparent:true,depthWrite:false,forceSinglePass:true}))
  readonly contact=new Vector3()

  private result:Contact|null=null
  private readonly pole=new Vector3()
  private readonly target=new Vector3()
  private readonly side=new Vector3()
  private readonly size=new Vector3()
  private readonly tangent=new Vector3()
  private readonly minor=new Vector3()
  private readonly line=Array.from({length:lead+coils+1},()=>new Vector3())

  constructor(root:Group,private palm:Object3D){
    this.paper.name='金漆符纸'
    this.shell.name='金刚符 · 试法余光'
    this.threads.name='黑索'
    this.orb.name='承压圆球'
    this.fragments.name='化散与触身'
    this.fragments.renderOrder=9
    this.fragments.frustumCulled=false
    const normal=this.orb.geometry.getAttribute('normal')
    const rgb=new BufferAttribute(new Float32Array(normal.count*3),3)
    for(let i=0;i<normal.count;i++){
      const k=Math.max(0,normal.getY(i)*.8+normal.getZ(i)*.5-normal.getX(i)*.3)
      const c=.026+k*k*.23+Math.pow(k,20)*.76
      rgb.setXYZ(i,c*.82,c*.98,c*1.04)
    }
    this.orb.geometry.setAttribute('color',rgb)
    for(const mesh of [this.paper,this.shell,this.threads,this.orb,this.fragments]){
      mesh.visible=false
      root.add(mesh)
    }
  }

  write(p:Player,center:Vector3,t:number){
    const reach=rises((t-.65)/.35)
    this.paper.visible=true
    this.paper.material.uniforms.shine.value=rises(t/.58)
    const base=this.palm.localToWorld(this.paper.position.set(-.036,-.064,0))
    // The lower inner corner rides over the open palm; leave the narrow
    // silhouette of the wrist unobscured for the standard chase camera.
    this.side.set(cos(p.yaw),0,sin(p.yaw))
    base.addScaledVector(this.side,.125).addScaledVector(up,.176)
    this.target.set(sin(p.yaw)*.18,.05,-cos(p.yaw)*.18).add(center)
    base.lerp(this.target,reach)
    this.paper.rotation.set(-.12,-p.yaw,-.24+.43*reach,'YXZ')
  }

  hideAttack(){
    this.threads.visible=this.fragments.visible=this.orb.visible=false
    this.result=null
  }

  contactAt(center:Vector3,launch:Vector3,result:Contact){
    this.result=result
    const size=result==='hurt'?body:axes
    const pole=this.direction(launch,center,size)
    this.contact.copy(pole).multiply(size).add(center)
    if(result==='shield')this.shell.material.uniforms.pole.value.copy(pole)
    else{
      // Fragments stay at the incident point even if the player moves.
      this.fragments.position.copy(this.contact)
      this.fragments.rotation.y=Math.atan2(pole.x,pole.z)
      this.fragments.material.color.setHex(result==='broken'?0xffdf8e:0xee774e)
    }
  }

  present(center:Vector3,wear:number,left:number,life:number,elapsed:number){
    this.shell.visible=wear>0
    this.shell.position.copy(center)
    const u=this.shell.material.uniforms
    u.seal.value=rises((life-left)/.22)
    u.age.value=this.result==='shield'?Math.min(1,elapsed):1
    // Front contact may be hidden by the actor from behind. Race along
    // the shell to the silhouette, then dissipate across the near side.
    u.travel.value=u.age.value<.29?1.52*(1-Math.exp(-36*elapsed))+2.3*elapsed:3
    u.a.value=wear>0?(.26+.74*wear)*(.36+.64*rises(left/.75)):0
    this.fragments.visible=(this.result==='broken'||this.result==='hurt')&&elapsed<.27
    if(this.fragments.visible)this.splinters(elapsed/.27,this.result==='broken')
  }

  private direction(launch:Vector3,center:Vector3,size:Vector3){
    const n=this.pole.copy(launch).sub(center).divide(size)
    return n.lengthSq()>.000001?n.normalize():n.set(0,0,-1)
  }

  attack(launch:Vector3,center:Vector3,guarded:boolean,fraction:number,
      linked:number,result:Contact|null,elapsed:number,flight:number){
    // The original test cadence decides the impacts. Animate a leading
    // cord and separate round projectiles; never add a second damage path.
    const release=result==='broken'?1-rises(elapsed/.26):0
    const size=this.size.copy(body).lerp(axes,guarded?1:release)
    const pole=this.direction(launch,center,size)
    const side=this.side.crossVectors(up,pole)
    if(side.lengthSq()<.00001)side.set(1,0,0)
    else side.normalize()
    const target=this.target.copy(pole).multiply(size).add(center)
    const bend=Math.min(1.06,launch.distanceTo(target)*.26)
    this.orb.visible=flight>=0&&flight<1
    if(this.orb.visible){
      this.orb.position.copy(launch).lerp(target,flight).addScaledVector(pole,.095*flight)
        .addScaledVector(side,bend*sin(PI*flight)).addScaledVector(up,.48*sin(PI*flight))
    }

    // Lose the binding at once behind an obstruction. On a late cast do
    // not visually re-bind a newly formed ward until the next real contact.
    this.threads.visible=fraction<1||linked>=0
    if(!this.threads.visible)return
    const span=Math.min(1,fraction)
    const wrap=result==='shield'?rises(linked/.235):release
    const anchor=target.addScaledVector(pole,.055)
    const start=this.line[0].copy(launch)
    if(this.tangent.copy(start).sub(center).divide(size).lengthSq()<1.17)start.copy(anchor)
    // The cord's head advances all the way to the surface first. Before
    // contact, not a single turn is drawn around the actor.
    for(let i=1;i<=lead;i++){
      const s=span*i/lead
      this.line[i].copy(start).lerp(anchor,s)
        .addScaledVector(up,.19*sin(PI*s))
        .addScaledVector(side,-bend*(.93+.12*cos(PI*s*2))*sin(PI*s))
    }
    const begin=Math.atan2(pole.z,pole.x)
    const count=Math.ceil(coils*wrap)
    for(let i=1;i<=count;i++){
      const k=wrap*i/count
      const theta=begin+k*PI*4.46
      const y=pole.y*(1-rises(k/.19))+.37*sin(PI*1.42*k)
      const h=Math.max(-.991,Math.min(.991,y))
      const r=sqrt(1-h*h)
      const s=.055+.008*sin(k*PI*6)
      this.line[lead+i].set((size.x+s)*r*cos(theta),(size.y+s)*h,(size.z+s)*r*sin(theta)).add(center)
    }
    this.extrude(lead+count)
  }

  private extrude(count:number){
    const pos=this.threads.geometry.getAttribute('position')
    const v=this.tangent,b=this.side,c=this.minor
    for(let i=0;i<=count;i++){
      const q=this.line[i]
      v.copy(this.line[Math.min(count,i+1)]).sub(this.line[Math.max(0,i-1)]).normalize()
      if(v.lengthSq()<.001)v.set(0,0,1)
      b.crossVectors(v,up)
      if(b.lengthSq()<.001)b.set(1,0,0)
      else b.normalize()
      c.crossVectors(b,v)
      for(let j=0;j<sides;j++){
        const a=2*PI*j/sides,x=thickness*cos(a),y=thickness*sin(a)
        pos.setXYZ(i*sides+j,q.x+b.x*x+c.x*y,q.y+b.y*x+c.y*y,q.z+b.z*x+c.z*y)
      }
    }
    this.threads.geometry.setDrawRange(0,count*sides*6)
    pos.needsUpdate=true
  }

  private splinters(t:number,broken:boolean){
    const pos=this.fragments.geometry.getAttribute('position')
    for(let i=0;i<12;i++){
      const a=(i+1)*2.3999
      const d=(broken?.99:.62)*(.4+.6*Math.abs(sin(a*4)))*(1-(1-t)**3)
      const x=cos(a)*d,y=sin(a)*d*.76-t*t*.29,z=sin(a*5)*.18*t
      const w=.034*(1-.68*t)
      pos.setXYZ(i*3,x,y,z)
      pos.setXYZ(i*3+1,x+.16*cos(a)*(1-t),y+.16*sin(a)*(1-t),z)
      pos.setXYZ(i*3+2,x-w*sin(a),y+w*cos(a),z)
    }
    this.fragments.material.opacity=1-rises((t-.42)/.58)
    pos.needsUpdate=true
  }
}
