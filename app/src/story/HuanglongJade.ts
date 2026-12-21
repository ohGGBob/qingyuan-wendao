import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {makeSupportingRole} from './NascentWitnesses'

type Role=ReturnType<typeof makeSupportingRole>
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {smootherstep:s,clamp}=T.MathUtils
const {sin,cos,PI}=Math
const WALL=V(0,25.28,14.22)
const DOWN=V(0,-1,0),UP=V(0,1,0)

// A pierced, chamfered white jade slip. No lettering or readable contents.
function tablet(compact:boolean){
  const shape=new T.Shape()
  shape.moveTo(-.034,-.087)
  shape.lineTo(.034,-.087);shape.lineTo(.034,.071)
  shape.quadraticCurveTo(.034,.088,.015,.088)
  shape.lineTo(-.015,.088);shape.quadraticCurveTo(-.034,.088,-.034,.071)
  shape.closePath()
  const hole=new T.Path()
  hole.absarc(0,.069,.005,0,2*PI,true)
  shape.holes.push(hole)
  const parts:T.BufferGeometry[]=[]
  function append(g:T.BufferGeometry,c:number){
    const patch=g.index?g.toNonIndexed():g
    if(g!==patch)g.dispose()
    patch.deleteAttribute('uv')
    const count=patch.getAttribute('position').count,tint=new T.Color(c)
    const colour=new T.BufferAttribute(new Float32Array(count*3),3)
    for(let i=0;i<count;i++)colour.setXYZ(i,tint.r,tint.g,tint.b)
    patch.setAttribute('color',colour)
    parts.push(patch)
  }
  append(new T.ExtrudeGeometry(shape,{
    depth:.010,bevelSegments:compact?1:3,bevelThickness:.0028,
    bevelSize:.0019,curveSegments:compact?6:12
  }).translate(0,0,-.005),0xe8ffed)
  const ring=(x:number,y:number,r:number,m:number,c:number)=>{
    append(new T.TorusGeometry(r,m,5,compact?14:24).translate(x,y,.0084),c)
  }
  ring(0,.069,.0065,.0014,0x927441)
  ring(0,.023,.019,.0017,0x94c6b0)
  ring(0,.023,.013,.0011,0xc5a677)
  for(const side of [-1,1]){
    append(new T.BoxGeometry(.0022,.127,.0014).translate(.028*side,.001,.0081),0x7db7a4)
    append(new T.BoxGeometry(.054,.0025,.0014).translate(0,.055*side,.0081),0xa88d59)
  }
  append(new T.BoxGeometry(.010,.010,.002).rotateZ(.785).translate(0,.023,.0082),0x568580)
  const fused=mergeGeometries(parts)
  for(const p of parts)p.dispose()
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.27,metalness:.08,emissive:0x2c3a34})
  const object=new T.Mesh(fused,mat)
  object.name='抬手 · 白玉简'
  return object
}

// Palm light, single white streak, tip glint and the short answer on the veil
// share a draw. The first three face the viewer, the fourth lies on the wall.
function whiteStroke(){
  const arrays:number[]=[],indices:number[]=[]
  for(let i=0;i<4;i++){
    for(let j=0;j<4;j++)arrays.push(j&1?1:-1,j&2?1:-1,i)
    const k=i*4
    indices.push(k,k+1,k+2,k+1,k+2,k+3)
  }
  const geom=new T.BufferGeometry()
  geom.setIndex(indices)
  geom.setAttribute('position',new T.Float32BufferAttribute(arrays,3))
  const material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,depthTest:true,
    forceSinglePass:true,toneMapped:false,
    uniforms:{
      origin:{value:V()},head:{value:V()},tail:{value:V()},wall:{value:WALL.clone()},
      strength:{value:new T.Vector4()},radius:{value:0}
    },
    vertexShader:`
      uniform vec3 origin,head,tail,wall;
      uniform float radius;
      uniform vec4 strength;
      varying vec4 q;
      void main(){
        vec2 uv=position.xy;
        float kind=position.z;
        vec4 point=modelViewMatrix*vec4(head,1.);
        float alpha=strength.z;
        if(kind<.5){
          point=modelViewMatrix*vec4(origin,1.);
          point.xy+=uv*.177;
          alpha=strength.x;
        }else if(kind<1.5){
          vec4 back=modelViewMatrix*vec4(tail,1.);
          vec2 line=point.xy*(-back.z)+point.z*back.xy;
          vec2 ortho=vec2(-line.y,line.x)*inversesqrt(max(1.e-10,dot(line,line)));
          float f=.5+.5*uv.x;
          point=mix(back,point,f);
          point.xy+=ortho*uv.y*(.014+.080*f);
          alpha=strength.y;
        }else if(kind<2.5){
          point.xy+=uv*.135;
        }else{
          point=modelViewMatrix*vec4(wall+vec3(uv*radius,-.003),1.);
          alpha=strength.w;
        }
        q=vec4(uv,kind,alpha);
        gl_Position=projectionMatrix*point;
      }`,
    fragmentShader:`
      varying vec4 q;
      void main(){
        vec2 p=q.xy;
        float r=length(p);
        float alpha=0.,hot=0.;
        if(q.z>.5 && q.z<1.5){
          float x=abs(p.y);
          float soft=min(.28,fwidth(x)*.34);
          hot=1.-smoothstep(.062,.24+soft,x);
          alpha=smoothstep(-1.,-.31,p.x)*(.65*hot+.56*(1.-smoothstep(.04,.98,x)));
        }else if(q.z>2.5){
          float aa=min(.15,fwidth(r)*.73);
          float h=1.-smoothstep(.012,.057+aa,abs(r-.788));
          float inner=1.-smoothstep(.008,.032+aa,abs(r-.626));
          hot=h+.56*inner;
          alpha=.75*h+.56*inner+.26*(1.-smoothstep(.04,.91,r));
        }else{
          float a=abs(p.x*p.y);
          float star=(1.-smoothstep(.004,.041,a))*(1.-smoothstep(.06,.93,r));
          hot=1.-smoothstep(.082,.30,r);
          alpha=hot+.52*star+.44*(1.-smoothstep(.14,.91,r));
        }
        vec3 colour=mix(vec3(.46,.68,.83),vec3(1.28,1.34,1.38),min(1.,hot));
        gl_FragColor=vec4(colour,min(1.,alpha)*q.w);
      }`
  })
  const mesh=new T.Mesh(geom,material)
  mesh.renderOrder=24
  mesh.frustumCulled=false
  mesh.name='掐诀 · 白光触幕'
  return mesh
}

/** Update immediately after posing the supporting actor. Only its arms are
 * offset. No actor materials, persistent state, camera, controls or veil writes. */
export class HuanglongJade {
  private readonly slip
  private readonly fingers
  private readonly light=whiteStroke()
  private readonly left=V()
  private readonly right=V()
  private readonly tipPosition=V()
  private readonly aim=V()
  private readonly bend=V()
  private readonly hand=V()
  private readonly delta=V()
  private readonly point=V()
  private readonly to=V()
  private readonly mid=V()
  private readonly scale=V()
  private readonly span=V()
  private readonly rotation=new T.Quaternion()
  private readonly arm=new T.Quaternion()
  private readonly forearm=new T.Quaternion()
  private readonly matrix=new T.Matrix4()
  private raised=false
  private released=false
  private contact=false
  private disposed=false
  constructor(private readonly parent:T.Object3D,private readonly reduced:boolean,compact:boolean){
    this.slip=tablet(compact)
    this.fingers=new T.InstancedMesh(new T.SphereGeometry(1,compact?7:10,compact?5:7),
      new T.MeshStandardMaterial({color:0xb98967,roughness:.76}),24)
    this.fingers.name='指势 · 持简与合诀'
    this.fingers.frustumCulled=false
    this.fingers.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.clear()
    parent.add(this.slip,this.fingers,this.light)
  }
  get shown(){return this.raised}
  get sent(){return this.released}
  get touched(){return this.contact}
  tip(out:T.Vector3){return out.copy(this.tipPosition)}
  private clear(){
    this.raised=this.released=this.contact=false
    this.slip.visible=this.fingers.visible=this.light.visible=false
    this.fingers.count=0
    this.tipPosition.set(0,0,0)
  }
  // Mirrored poles keep the elbow on its own side. The palm target is in
  // torso-local space; the light's origin is measured from the posed palms.
  private reach(a:Role['arms'][number],x:number,y:number,z:number,mix:number){
    const {shoulder,elbow,side}=a
    const dir=this.aim.set(x,y,z).sub(shoulder.position)
    const d=clamp(dir.length(),.10,.521)
    dir.normalize()
    const k=(d*d+.276**2-.252**2)/(2*d)
    const pole=this.bend.set(.72*side,-1,-.32)
    pole.addScaledVector(dir,-pole.dot(dir)).normalize()
    const joint=this.delta.copy(dir).multiplyScalar(k).addScaledVector(pole,Math.sqrt(Math.max(0,.276**2-k*k)))
    this.arm.setFromUnitVectors(DOWN,this.hand.copy(joint).normalize())
    this.hand.copy(dir).multiplyScalar(d).sub(joint).normalize()
      .applyQuaternion(this.rotation.copy(this.arm).invert())
    this.forearm.setFromUnitVectors(DOWN,this.hand)
    shoulder.quaternion.slerp(this.arm,mix)
    elbow.quaternion.slerp(this.forearm,mix)
  }
  private palm(a:Role['arms'][number],out:T.Vector3){
    return this.parent.worldToLocal(a.elbow.localToWorld(out.set(0,-.255,.008)))
  }
  private knuckle(a:T.Vector3,b:T.Vector3,r:number){
    const span=this.span.copy(b).sub(a)
    const half=span.length()*.5
    this.rotation.setFromUnitVectors(UP,span.normalize())
    this.mid.copy(a).lerp(b,.5)
    this.scale.set(r,half+r*.68,r)
    this.matrix.compose(this.mid,this.rotation,this.scale)
    this.fingers.setMatrixAt(this.fingers.count++,this.matrix)
  }
  private display(lu:Role,lift:number,clock:number){
    const hand=lu.arms[0],mix=s(lift,0,1)
    const sway=this.reduced?0:s(lift,.68,.98)*sin(clock*10.5)
    this.reach(hand,-.163+.024*sway,.35+.009*sway,.316-.013*sway,mix)
    this.palm(hand,this.right)
    const slip=this.slip
    slip.visible=true
    this.raised=lift>=.82
    slip.rotation.set(.062-.12*mix,lu.root.rotation.y-.048+.20*sway,-.42*(1-mix)+.108*sway,'YXZ')
    // Grip is 58 mm below the perforation-side centre, not at the top.
    slip.position.copy(this.right).add(this.delta.set(0,.058,.029).applyQuaternion(slip.quaternion))
    slip.updateMatrix()
    const a=this.point,b=this.to
    for(let k=0;k<3;k++){
      const y=-.079+.018*k
      a.set(.020,y,-.025).applyMatrix4(slip.matrix)
      b.set(.037,y+.002,.009).applyMatrix4(slip.matrix)
      this.knuckle(a,b,.010)
      a.set(.024+.003*k,y+.003,.014).applyMatrix4(slip.matrix)
      this.knuckle(a,b,.0088)
    }
    a.set(-.023,-.077,-.020).applyMatrix4(slip.matrix)
    b.set(-.035,-.065,.010).applyMatrix4(slip.matrix)
    this.knuckle(a,b,.014)
    a.set(-.005,-.044,.017).applyMatrix4(slip.matrix)
    this.knuckle(a,b,.0125)
  }
  private sign(lu:Role,t:number){
    const rise=s(t,0,.39),settle=1-s(t,1.17,1.74)
    const squeeze=s(t,.32,.52)
    const cast=s(t,.51,.64)*(1-s(t,.85,1.48))
    for(const a of lu.arms){
      const k=a.side
      this.reach(a,k*(.120-.044*squeeze+.01*cast),
        .302-.023*squeeze+.026*cast+.007*k,
        .293+.087*cast+.008*k,rise*settle)
    }
    this.palm(lu.arms[0],this.right)
    this.palm(lu.arms[1],this.left)
    const center=this.light.material.uniforms.origin.value
    center.copy(this.left).lerp(this.right,.5)
    this.delta.set(0,.081-.025*cast,.054+.026*cast).applyQuaternion(lu.root.quaternion)
    center.add(this.delta)
    const amount=s(t,.22,.46)*(1-s(t,1.11,1.46))
    if(amount<=.015)return
    for(const side of [-1,1]){
      const base=side>0?this.left:this.right
      for(let i=0;i<4;i++){
        const a=this.point.copy(base)
        this.delta.set(-.013*side+.013*side*i,.014-i*.005,.021).applyQuaternion(lu.root.quaternion)
        a.add(this.delta)
        const b=this.to.copy(base)
        const leading=i<2
        this.delta.set(side*(leading?-.044+.018*i:.019*(i-2)),
          leading?.101-.016*i-.034*cast:.007,(leading?.054+.031*cast:.041)+.004*i)
          .applyQuaternion(lu.root.quaternion)
        b.add(this.delta)
        b.lerp(a,1-amount)
        this.knuckle(a,b,(i===0?.011:.009)*amount)
      }
      const a=this.point.copy(base),b=this.to.copy(base)
      a.add(this.delta.set(-.013*side,-.008,.013).applyQuaternion(lu.root.quaternion))
      b.add(this.delta.set(-.050*side,.026,.052).applyQuaternion(lu.root.quaternion))
      b.lerp(a,1-amount)
      this.knuckle(a,b,.014*amount)
    }
  }
  update(lu:Role,lift:number,age:number,clock:number){
    if(this.disposed)return
    this.clear()
    if(!Number.isFinite(age+lift+clock))return
    if(age<0){
      if(lift<=0)return
      this.display(lu,clamp(lift,0,1),clock)
    }else{
      this.released=age>=.64
      this.contact=age>=1.16
      if(age>=1.48)this.tipPosition.copy(WALL)
      if(age>=1.74)return
      this.sign(lu,age)
      const u=this.light.material.uniforms
      const from=u.origin.value
      const flight=clamp((age-.64)/.52,0,1)
      const along=flight*(.61+.39*flight)
      const tail=clamp((age-.81)/.49,0,1)
      const flash=s(age,1.16,1.48)
      if(this.contact)this.tipPosition.copy(WALL)
      else this.tipPosition.lerpVectors(from,WALL,along)
      u.head.value.copy(this.tipPosition)
      u.tail.value.lerpVectors(from,WALL,tail*(.61+.39*tail))
      const power=this.reduced?.70:1
      u.strength.value.set(
        power*s(age,.29,.61)*(1-s(age,.64,.82)),
        s(age,.64,.69)*(1-s(age,1.16,1.30)),
        s(age,.55,.64)*(1-flash)*power,
        this.contact?(1-flash)*power:0
      )
      u.radius.value=.066+.43*Math.sqrt(flash)
      this.light.visible=age>.29&&age<1.48
    }
    this.fingers.visible=this.fingers.count>0
    if(this.fingers.visible)this.fingers.instanceMatrix.needsUpdate=true
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true
    this.clear()
    for(const mesh of [this.light,this.slip,this.fingers]){
      mesh.removeFromParent()
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    this.fingers.dispose()
  }
}
