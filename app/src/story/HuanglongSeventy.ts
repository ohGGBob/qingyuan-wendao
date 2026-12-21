import * as T from 'three'
import {bambooBlade} from '../combat/BambooVolley'

/** One visual beat, not a damage resolver. Time is supplied by the owner:
 * age pauses at an input gate; clock may continue with the rest of the scene.
 * Feet, wrists and mouth are world points; no mutation or authored actor pose.
 */
export type SeventyCue = Readonly<{
  age:number;clock:number;han:T.Vector3;left:T.Vector3;right:T.Vector3
  mouth:T.Vector3;lotus:T.Vector3;camera:T.Camera
  stage?:string;elapsed?:number
}>
export type SeventyProof = Readonly<{
  launched:number;merged:boolean;arc:boolean;frost:boolean;flying:boolean
  tipY:number;engulfed:boolean;taken:boolean
}>
const off:SeventyProof=Object.freeze({launched:0,merged:false,arc:false,frost:false,flying:false,tipY:0,engulfed:false,taken:false})
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const up=V(0,1,0)
const tau=Math.PI*2
const valid=(v:T.Vector3)=>Number.isFinite(v.x+v.y+v.z)
const {clamp,smootherstep:s,lerp}=T.MathUtils
const unit=(x:number)=>clamp(x,0,1)
const travel=(age:number)=>s(age,5.9,7.4)
const poseLength=6.5
// Each pair starts at the two cuffs on the same tick, half-circles never
// translate through the actor. End points form four open nine-blade combs
// to each side; the innermost blade is the eventual single surviving spine.
const rows=Array.from({length:72},(_,id)=>{
  const hand=id%2?1:-1,pair=id>>1,row=Math.floor(pair/9),tooth=pair%9
  const az=hand*(.078+tooth*.075+(.5-row%2)*.009)
  const radius=3.31+1.08*row
  const wait=((3-row)*9+tooth)/35
  const start=.26+.56*wait
  return {hand,row,tooth,start,finish:start+.68,
    meet:2.05+.41*((3-row)*9+8-tooth)/35,
    end:Math.min(3.05,2.64+.41*((3-row)*9+8-tooth)/35),
    high:1.01+radius*Math.cos(az),lateral:radius*Math.sin(az),
    outward:.52+.21*row+.06*Math.cos(tooth*2.68),
    tilt:az*.87,span:.59+.05*row}
})
type Row=(typeof rows)[number]

/** Camera remains still on paused inputs and in reduced mode within each
 * of three cuts. The horizontal queue tilts into the depth of a narrow shot
 * instead of squeezing the screen-space width of individual blades. */
export function seventyView(age:number,aspect:number,reduced:boolean,han:T.Vector3,lotus:T.Vector3){
  const ratio=Number.isFinite(aspect)?Math.max(.31,aspect):1.6
  const slim=1-s(ratio,.53,1.46)
  const forward=V().subVectors(lotus,han).setY(0).normalize()
  if(forward.lengthSq()<.9)forward.set(1,0,0)
  const side=V().crossVectors(forward,up)
  const point=(d:number,y:number,r:number)=>han.clone().addScaledVector(forward,d).addScaledVector(side,r).addScaledVector(up,y)
  const shot=(id:string,eye:T.Vector3,focus:T.Vector3,fov:number)=>({
    shot:'huanglong-west-seventy-'+id,eye,focus,fov,blend:1,allowReduced:true,flightLens:true
  })
  const lens=(f:number,cover:number,range:number)=>Math.max(f,360/Math.PI*Math.atan(cover/(ratio*range)))
  if(age<2.89){
    const gather=reduced?0:1-s(age,.06,.63)
    const distance=13.46-2.85*gather
    return shot('sleeves',point(distance,3.36+.42*gather,1.03-.6*gather),point(.73,3.88-1.18*gather,0),lens(56,5.34,12.38))
  }
  if(age<5.90){
    const breath=reduced?0:s(age,3.45,4.36)*(1-s(age,5.26,5.85))
    const angle=.23+.40*slim+.09*breath
    const distance=9.17-1.01*breath
    const focus=point(2.26-.48*breath,2.86-.15*breath,0)
    const eye=focus.clone().addScaledVector(forward,-Math.sin(angle)*distance)
      .addScaledVector(side,Math.cos(angle)*distance).addScaledVector(up,1.27+.71*slim)
    return shot('spine',eye,focus,lens(44,4.30,8.96))
  }
  const u=reduced?.63:travel(age)
  const angle=.20+.76*slim
  const center=han.distanceTo(lotus)*(.41+.21*u)
  const focus=point(center,3.54,0)
  const distance=15.38+1.66*slim
  const eye=focus.clone().addScaledVector(forward,-Math.sin(angle)*distance)
    .addScaledVector(side,Math.cos(angle)*distance).addScaledVector(up,3.52+3.77*slim)
  return shot('flight',eye,focus,lens(41,7.54-1.19*slim,14.90))
}

// The story owner gates the five later stages. Age remains 7.4 through
// them: advancing the chapter-741 clock alone never drops this sword.
const descentBeat=(stage?:string)=>stage==='lotusSiphon'?1:stage==='lotusWicker'?2:
  stage==='lotusBreachTop'?3:stage==='lotusParry'?4:stage==='lotusSilent'?5:0

/** A moving edge of the sphere, not a whole-object fade. The quillons,
 * handle and pommel follow the point, in order. The original indexed leaf is
 * private to this renderer, and is restored exactly when the clock rewinds.
 */
class VanishingLeaf {
  private readonly source:Float32Array
  private last=0
  constructor(private points:T.BufferAttribute){
    this.source=Float32Array.from(points.array)
  }
  pull(u:number){
    if(u===this.last)return
    this.last=u
    const dst=this.points.array,src=this.source
    if(!u)dst.set(src)
    else for(let i=0;i<src.length;i+=3){
      const height=src[i+1]+1.816*u
      const swallowed=s(height,1.215,1.416)
      const keep=1-swallowed
      const x=src[i],z=src[i+2]
      const turn=swallowed*.86
      // The point stays at the sphere even when entire triangles vanish.
      dst[i]=keep*(x*Math.cos(turn)-z*Math.sin(turn))
      dst[i+1]=Math.min(1.416,height)
      dst[i+2]=keep*(x*Math.sin(turn)+z*Math.cos(turn))
    }
    this.points.needsUpdate=true
  }
}

class Stroke {
  rush=0
  into=0
  readonly direction=V()
  readonly side=V()
  readonly tip=V()
  readonly root=V()
  readonly axis=V()
  readonly width=V()
  readonly normal=V()
  readonly guide=V()
  readonly back=V()
  readonly middle=V()

  fix(q:SeventyCue){
    const {age,han,lotus}=q
    this.direction.subVectors(lotus,han).setY(0).normalize()
    this.side.crossVectors(this.direction,up)
    const u=travel(age)
    // A near-horizontal sword held overhead. The far stop is deliberately
    // higher than the violet net and lamp. No strike or outcome belongs here.
    this.tip.copy(han).addScaledVector(this.direction,5.86)
    this.tip.y+=4.90
    this.guide.copy(lotus).y+=5.54
    this.tip.lerp(this.guide,u)
    this.tip.y+=1.32*Math.sin(Math.PI*u)
    const beat=age>=7.4?descentBeat(q.stage):0
    const t=q.elapsed??0
    const pitch0=.157-.29*u+.164*Math.sin(tau*u)
    const turn=beat<2?0:beat===2?s(t,.52,1.74):1
    const pitch=lerp(pitch0,-Math.PI/2,turn)
    // Opening at +3.88; the screen holds at +3.16 before it breaks.
    // All axial positions are relative to the lotus, never the woman.
    if(beat===4){
      const fall=unit((t-.10)/2.30)
      this.tip.y=lotus.y+5.54-2.38*fall*fall-.35*s(t,3.56,4.18)
    }else if(beat===5){
      this.tip.y=lotus.y+2.81-.26*s(t,.02,.46)
    }
    this.rush=beat===5?s(t,.46,.74):0
    this.into=beat===5?s(t,.74,1.38):0
    this.axis.copy(this.direction).multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch))
    this.width.crossVectors(this.side,this.axis).normalize()
    this.normal.crossVectors(this.width,this.axis).normalize()
    this.root.copy(this.tip).addScaledVector(this.axis,-poseLength)
    this.middle.copy(this.root).lerp(this.tip,.5)
    this.back.copy(this.root).lerp(this.tip,.275)
  }
  /** A material point on the eventual single blade (0 = pommel, 1 = tip). */
  on(p:T.Vector3,fraction:number,side=0,depth=0){
    return p.copy(this.root).addScaledVector(this.axis,fraction*poseLength)
      .addScaledVector(this.width,side).addScaledVector(this.normal,depth)
  }
  track(p:T.Vector3,r:Row,age:number,q:SeventyCue){
    const rise=s(age,r.start,r.finish)
    const fold=s(age,r.meet,r.end)
    const cuff=r.hand<0?q.left:q.right
    p.copy(q.han).addScaledVector(this.direction,r.outward).addScaledVector(this.side,r.lateral)
    p.y+=r.high
    if(rise<1){
      p.lerp(cuff,1-rise)
      p.addScaledVector(this.side,.48*r.hand*Math.sin(Math.PI*rise))
      p.addScaledVector(this.direction,.59*Math.sin(Math.PI*rise))
    }
    if(fold>0){
      // The inner rows enter the guard, the outer rows lead toward the tip.
      this.on(this.guide,.4/1.816+.15*r.row+.023*r.tooth)
      p.lerp(this.guide,fold)
      p.y+=.92*Math.sin(Math.PI*fold)
      p.addScaledVector(this.side,.29*r.hand*Math.sin(Math.PI*fold))
    }
    return p
  }
}


/** Match the local West Cut lens (subjectRadius is capped at 7.5). Each
 * centre stays in the existing wind basin; no thinning of global mist. */
export function seventyLens(age:number,han:T.Vector3,lotus:T.Vector3){
  const forward=V().subVectors(lotus,han).setY(0).normalize()
  const side=V().crossVectors(forward,up)
  const subject=han.clone()
  if(age<2.89)subject.lerp(lotus,.50).addScaledVector(up,3.40)
  else if(age<5.9)subject.addScaledVector(forward,5.46).addScaledVector(side,1.85).addScaledVector(up,3.37)
  else subject.addScaledVector(forward,5.90+1.85*travel(age)).addScaledVector(side,3.44).addScaledVector(up,4.37)
  return {subject,subjectRadius:7.5}
}


// The two close shots keep the meeting point above the control panel;
// the initial and final wide shots leave clearance for the full pommel.
function descentView(t:number,aspect:number,reduced:boolean,han:T.Vector3,lotus:T.Vector3,silent:boolean){
  const a=Number.isFinite(aspect)?Math.max(.29,aspect):1.6
  const narrow=1-s(a,.61,1.36)
  const front=V().subVectors(lotus,han).setY(0).normalize()
  if(front.lengthSq()<.9)front.set(1,0,0)
  const side=V().crossVectors(front,up)
  const close=silent?t>=1.15:t>=1.60
  const v=reduced?0:s(t,.21,1.50)
  const focus=lotus.clone()
  const name=(silent?'silent-':'parry-')+(close?'touch':'full')
  const camera=(distance:number,altitude:number,offset:number,span:number,width:number)=>{
    const angle=.42+.16*narrow+.065*v
    focus.y+=offset
    const eye=focus.clone().addScaledVector(side,-distance*Math.cos(angle))
      .addScaledVector(front,-distance*Math.sin(angle)).addScaledVector(up,altitude)
    const fov=360/Math.PI*Math.atan(Math.max(span,width/a)/distance)
    return {shot:'huanglong-west-'+name,eye,focus,fov,blend:1,allowReduced:true,flightLens:true}
  }
  if(!close){
    if(silent)return camera(11.8,2.08,3.76,7.90,2.95)
    return camera(13.56,2.54,4.49,10.67,3.48)
  }
  if(silent)return camera(5.25,1.02,2.76,2.61,1.24)
  return camera(8.07,2.65,2.66,4.51,2.65)
}
export function seventyParryView(elapsed:number,aspect:number,reduced:boolean,han:T.Vector3,lotus:T.Vector3){
  return descentView(elapsed,aspect,reduced,han,lotus,false)
}
export function seventySilentView(elapsed:number,aspect:number,reduced:boolean,han:T.Vector3,lotus:T.Vector3){
  return descentView(elapsed,aspect,reduced,han,lotus,true)
}
export function seventyParryLens(elapsed:number,_han:T.Vector3,lotus:T.Vector3){
  const close=elapsed>=1.60
  return {subject:lotus.clone().addScaledVector(up,close?3.10:5.70),subjectRadius:close?5.5:7.5}
}
export function seventySilentLens(elapsed:number,_han:T.Vector3,lotus:T.Vector3){
  const close=elapsed>=1.15
  return {subject:lotus.clone().addScaledVector(up,close?2.55:4.46),subjectRadius:close?3.47:6.4}
}

function solid(){
  // The same pointed bamboo leaf and forked guard as free combat, including
  // the pommel at -.4 and tip at 1.416. One shared indexed shape, 72 slots.
  const geometry=bambooBlade()
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{time:{value:0},charged:{value:0},frozen:{value:0}},
    vertexShader:/*glsl*/`
      attribute float arrayAlloy;
      varying vec2 st;
      varying float mass;
      void main(){
        mass=arrayAlloy;
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:/*glsl*/`
      uniform float time,charged,frozen;
      varying vec2 st;
      varying float mass;
      float band(float d,float r){
        float edge=min(.06,.55*fwidth(d)+r*.29);
        return 1.-smoothstep(max(0.,r-edge),r+edge+1.e-4,abs(d));
      }
      void main(){
        float x=abs(st.x),y=st.y;
        float rim=smoothstep(.67,.95,x);
        float flash=1.-smoothstep(.01,.22,abs(y-.65-.63*sin(time*1.65+st.x*.22)));
        float center=band(x,.048);
        float knot=band(.061*x+abs(y-.59),.011)+band(.047*x+abs(y-.95),.008);
        vec3 bronze=vec3(.65,.295,.048),gold=vec3(1.18,.821,.264);
        vec3 color=mix(vec3(.002,.035,.042),vec3(.012,.44,.30),smoothstep(-.11,.14,st.x));
        color=mix(color,vec3(.26,1.01,.76),rim*.79+.14*flash);
        color+=vec3(.18,.52,.26)*(knot*.7+center*.89);
        color*=1.-.53*mass*band(x-.36,.036);
        color=mix(color,gold,mass*band(x-.24+.16*y,.016)*(.29+.32*charged));
        if(y<.065){
          float wrap=step(.52,fract((y+.26)*33.+st.x*.27));
          color=mix(vec3(.019,.078,.072),vec3(.005,.022,.026),wrap*.72);
          if(y<-.29||y>-.073)color=mix(bronze,gold,rim*.7+center*.27);
        }
        if(x>1.){
          float brass=smoothstep(.0,.49,x-1.21);
          color=mix(vec3(.066,.074,.03),mix(bronze,gold,brass),.68+.29*flash);
          color=mix(color,vec3(.013,.26,.20),band(x-1.75,.094));
        }
        if(y>.064&&x<1.001){
          color=mix(color,vec3(.081,.556,1.02),frozen*mass*(.17+.58*rim));
          color+=vec3(.32,.64,.44)*mass*flash*(.11+.47*rim);
        }
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.InstancedMesh(geometry,material,72)
  mesh.name='双袖 · 青竹同锋'
  mesh.count=0
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return mesh
}

/** A single buffer of paired vertices: small jade wakes, lightning, the
 * mouth-to-blade filament, the subdued icy coat and the final ink stroke.
 * No camera-facing disk, flash, full-screen overlay, sprite pool or light. */
class Silk {
  private readonly limit=720
  private readonly geometry=new T.BufferGeometry()
  private readonly index=new T.BufferAttribute(new Uint16Array(this.limit*6),1).setUsage(T.DynamicDrawUsage)
  private readonly position=new T.BufferAttribute(new Float32Array(this.limit*6),3).setUsage(T.DynamicDrawUsage)
  private readonly ink=new T.BufferAttribute(new Float32Array(this.limit*8),4).setUsage(T.DynamicDrawUsage)
  private readonly material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    vertexShader:/*glsl*/`
      attribute vec4 ink;
      varying vec4 v;
      void main(){
        v=ink;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:/*glsl*/`
      varying vec4 v;
      void main(){
        float r=abs(v.x);
        float k=v.z;
        float lip=1.-smoothstep(.62,1.,r);
        float core=1.-smoothstep(.018,.34,r);
        vec3 c;
        float a;
        if(k<.5){ // jade leaf trails
          c=mix(vec3(.01,.32,.255),vec3(.53,1.22,.82),core);
          a=lip*(.35+.50*core);
        }else if(k<1.5){ // gold, with a darker orange margin
          c=mix(vec3(.74,.18,.014),vec3(1.92,1.27,.22),1.-smoothstep(.13,.74,r));
          a=lip*(.72+.28*core);
        }else if(k<2.5){ // exhaled blue filament
          c=mix(vec3(.008,.15,.94),vec3(.47,1.01,1.84),core);
          a=lip*(.48+.50*core);
        }else if(k<3.5){ // narrow licking frost
          c=mix(vec3(.026,.31,.96),vec3(.34,.87,1.58),core);
          a=lip*(.44+.46*core);
        }else{ // one cool-green tail, never a second solid blade
          c=mix(vec3(.003,.17,.134),vec3(.015,.79,.48),1.-smoothstep(.1,.86,r));
          c+=vec3(.36,.69,.58)*core;
          a=lip*(.32+.51*core)*smoothstep(0.,.39,v.y);
        }
        gl_FragColor=vec4(c,clamp(v.w*a,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  readonly mesh=new T.Mesh(this.geometry,this.material)
  private readonly last=V()
  private readonly tangent=V()
  private readonly normal=V()
  private readonly eye=V()
  private readonly old=V()
  private pairs=0
  private count=0
  private style=0
  private beginning=0

  constructor(){
    this.geometry.setAttribute('position',this.position)
    this.geometry.setAttribute('ink',this.ink)
    this.geometry.setIndex(this.index)
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=17
    this.mesh.name='金弧 · 凝蓝'
    this.mesh.visible=false
  }
  start(camera:T.Camera){
    this.pairs=this.count=0
    camera.getWorldPosition(this.eye)
  }
  line(style:number,p:T.Vector3){
    this.style=style
    this.beginning=this.pairs
    this.last.copy(p)
    this.old.set(0,0,0)
    this.vertex(p,0,0,0)
  }
  private vertex(p:T.Vector3,w:number,t:number,gain:number){
    if(this.pairs>=this.limit)return
    const id=this.pairs*2
    const {x,y,z}=this.normal
    this.position.setXYZ(id,p.x-w*x,p.y-w*y,p.z-w*z)
    this.position.setXYZ(id+1,p.x+w*x,p.y+w*y,p.z+w*z)
    this.ink.setXYZW(id,-1,t,this.style,gain)
    this.ink.setXYZW(id+1,1,t,this.style,gain)
    if(this.pairs>this.beginning){
      const i=this.count
      const data=this.index.array
      data[i]=id-2;data[i+1]=id-1;data[i+2]=id
      data[i+3]=id;data[i+4]=id-1;data[i+5]=id+1
      this.count+=6
    }
    this.pairs++
  }
  to(p:T.Vector3,w:number,t:number,gain:number){
    this.tangent.subVectors(p,this.last)
    this.normal.subVectors(this.eye,p).cross(this.tangent)
    if(this.normal.lengthSq()<1e-14)this.normal.copy(this.old)
    this.normal.normalize()
    if(this.normal.dot(this.old)<0)this.normal.negate()
    this.old.copy(this.normal)
    this.vertex(p,w,t,gain)
    this.last.copy(p)
  }
  // Gold and frost move toward the same point on the same frame. Preserve
  // the two colours while drawing in their filaments, no second flash.
  gather(tip:T.Vector3,u:number){
    if(u<=0)return
    const k=1-u,c=Math.cos(.98*u),sine=Math.sin(.98*u)
    for(let i=0;i<this.pairs*2;i++){
      const x=this.position.getX(i)-tip.x,y=this.position.getY(i)-tip.y,z=this.position.getZ(i)-tip.z
      const width=k*(.52+.48*k)
      this.position.setXYZ(i,tip.x+(x*c-z*sine)*width,tip.y+y*k,tip.z+(z*c+x*sine)*width)
      this.ink.setW(i,this.ink.getW(i)*(1-.32*u))
    }
  }
  finish(){
    this.geometry.setDrawRange(0,this.count)
    this.mesh.visible=this.count>0
    if(!this.mesh.visible)return
    this.push(this.index,this.count)
    this.push(this.position,this.pairs*6)
    this.push(this.ink,this.pairs*8)
  }
  private push(attr:T.BufferAttribute,units:number){
    attr.clearUpdateRanges()
    attr.addUpdateRange(0,units)
    attr.needsUpdate=true
  }
  dispose(){this.geometry.dispose();this.material.dispose()}
}


export class HuanglongSeventy {
  private readonly node=new T.Group()
  private readonly blades=solid()
  private readonly leaf=new VanishingLeaf(this.blades.geometry.getAttribute('position') as T.BufferAttribute)
  private readonly size=this.blades.geometry.getAttribute('arrayAlloy') as T.InstancedBufferAttribute
  private readonly silk=new Silk()
  private readonly route=new Stroke()
  private readonly matrix=new T.Matrix4()
  private readonly branch=new T.Quaternion()
  private readonly spine=new T.Quaternion()
  private readonly scale=V()
  private readonly origin=V()
  private readonly at=V()
  private readonly ray=V()
  private readonly cross=V()
  private readonly spare=V()
  private readonly seed=V()
  private readonly eye=V()
  private readonly reduced:boolean
  private readonly compact:boolean
  private closed=false

  constructor(parent:T.Group,reduced:boolean,compact:boolean){
    this.reduced=reduced
    this.compact=compact
    this.node.name='七十二锋合一'
    this.node.add(this.blades,this.silk.mesh)
    this.node.visible=false
    parent.add(this.node)
  }
  private drawLeaf(q:SeventyCue,r:Row,only:boolean){
    const {route:f,origin,ray,cross,spare,branch,spine,matrix,scale,blades,silk,at}=this
    const age=q.age
    if(!only&&age>=r.end)return
    const lift=unit((age-r.start)/.16)
    const fold=s(age,r.meet,r.end)
    const preserve=only?1:1-s(fold,.64,1)
    const mass=only?s(age,2.54,3.05):0
    f.track(origin,r,age,q)
    // Entire hilt and tip are part of the same indexed geometry. Never add a
    // 73rd copy: the leading blade grows while the other 71 fold into it.
    const tilt=r.tilt+(.41+r.row*.056)*r.hand*(1-s(age,r.start,r.finish))
    ray.copy(up).multiplyScalar(Math.cos(tilt)).addScaledVector(f.side,Math.sin(tilt))
    cross.crossVectors(ray,f.direction).normalize()
    spare.crossVectors(cross,ray)
    branch.setFromRotationMatrix(matrix.makeBasis(cross,ray,spare)).slerp(spine,fold)
    const length=lerp(r.span*(.16+.84*lift),poseLength,mass)*preserve
    const weight=length/1.816
    scale.set(weight*lerp(1.30,1.10,mass),weight,weight)
    matrix.compose(origin,branch,scale)
    const n=blades.count++
    blades.setMatrixAt(n,matrix)
    this.size.setX(n,mass)
    if(age>=3.05)return
    const moving=age<r.finish+.09?1-s(age,r.finish,r.finish+.09):s(age,r.meet,r.meet+.09)
    if(moving<=.001)return
    const tail=Math.max(r.start,age-(this.reduced?.083:.175))
    const samples=this.compact?4:6
    silk.line(0,f.track(at,r,tail,q))
    for(let k=1;k<=samples;k++){
      const u=k/samples
      f.track(at,r,lerp(tail,age,u),q)
      silk.to(at,.025*u,u,.78*moving*preserve*u)
    }
  }
  private prepare(q:SeventyCue){
    const {age}=q
    if(age>=1.04)return
    const pulse=s(age,0,.23)*(1-s(age,.75,1.03))
    if(pulse<=0)return
    const {silk,route:f,at}=this
    for(let sign=-1;sign<=1;sign+=2){
      const hand=sign<0?q.left:q.right
      const open=age*.93
      for(let j=0;j<=14;j++){
        const x=j/14,u=(.18+.66*x+open)*tau
        at.copy(hand).addScaledVector(f.direction,.047+.06*x).addScaledVector(f.side,.18*sign*Math.cos(u)).addScaledVector(up,.115*Math.sin(u))
        if(!j)silk.line(0,at)
        else silk.to(at,.025*Math.sin(Math.PI*x),x,pulse*.87)
      }
    }
  }
  private arc(time:number,charge:number){
    if(charge<.001)return false
    const {route:f,at,seed,silk}=this
    const segments=this.compact?26:36
    const gain=this.reduced?.84:1
    for(let lane=0;lane<2;lane++){
      const head=.27+.71*charge
      for(let i=0;i<=segments;i++){
        const u=i/segments
        const nick=Math.sin(1.92*i+.46*lane+time*3.34)*Math.cos(4.35*i+time*1.37)
        const a=lane*Math.PI+u*tau*1.67+time*1.13+.29*nick
        const r=.36+.082*Math.sin(u*tau*1.7)-.19*u*u+.102*nick
        f.on(at,lerp(.22,head,u)+.017*nick,r*Math.cos(a),r*Math.sin(a)*.76)
        if(!i)silk.line(1,at)
        else silk.to(at,(.026+.023*Math.sin(Math.PI*u))*(1+.18*nick),u,gain*charge)
      }
      // Short, hooked forks, connected to the same two filaments. Stops
      // follow the blade instead of spinning as a separate magic circle.
      for(let i=5;i<segments-3;i+=this.compact?11:8){
        const u=i/segments
        const nick=Math.sin(1.92*i+.46*lane+time*3.34)*Math.cos(4.35*i+time*1.37)
        const a=lane*Math.PI+u*tau*1.67+time*1.13+.29*nick
        const r=.36+.082*Math.sin(u*tau*1.7)-.19*u*u+.102*nick
        f.on(seed,lerp(.22,head,u)+.017*nick,r*Math.cos(a),r*Math.sin(a)*.76)
        silk.line(1,seed)
        for(let j=1;j<=4;j++){
          const v=j/4
          at.copy(seed).addScaledVector(f.axis,.34*v+.063*Math.sin(j*1.88))
            .addScaledVector(f.width,v*.28*Math.cos(a)+.046*Math.cos(j*2.63))
            .addScaledVector(f.normal,v*.32*Math.sin(a))
          silk.to(at,.026*(1-v*.85),v,gain*charge*(1-.44*v))
        }
      }
    }
    return true
  }
  private plume(q:SeventyCue,time:number,cold:number){
    if(q.age<=4.3)return false
    const {route:f,silk,at}=this
    if(q.age<5.34){
      const head=s(q.age,4.30,4.68),tail=s(q.age,4.92,5.34)
      for(let lane=0;lane<2;lane++){
        silk.line(2,at.copy(q.mouth).lerp(f.back,tail))
        for(let j=1;j<=18;j++){
          const a=j/18,u=lerp(tail,head,a)
          const wide=Math.sin(Math.PI*u)
          const twist=time*2.48+u*tau*1.85+lane*Math.PI
          at.copy(q.mouth).lerp(f.back,u)
           .addScaledVector(f.direction,wide*(.31+.08*Math.cos(twist)))
           .addScaledVector(f.side,wide*.084*Math.sin(twist))
          const width=lane?.047:.095
          silk.to(at,width*(.44+Math.sin(Math.PI*a)*.64),a,(1-tail)*head*.97)
        }
      }
    }
    if(cold<=.001)return false
    const segments=this.compact?18:24
    for(let sign=-1;sign<=1;sign+=2){
      const head=.28+cold*.713
      for(let j=0;j<=segments;j++){
        const u=j/segments,p=lerp(.248,head,u)
        const offset=.207*(1-s(p,.57,1))+.038+.018*Math.sin(13*u+time*2.86)
        f.on(at,p,sign*offset,.036)
        if(!j)silk.line(3,at)
        else silk.to(at,.12*(1.13-.57*u),u,.91*cold)
      }
      // An attached skin, short whorls leaning back toward the hilt.
      const curls=this.compact?10:15
      for(let i=0;i<curls;i++){
        const u=(i+.43)/curls,p=lerp(.28,head,u)
        const offset=.219*(1-s(p,.57,1))+.019
        const bend=.092+.065*Math.sin(1.89*i+time*2.6)
        silk.line(3,f.on(at,p,offset*sign,.03))
        for(let j=1;j<=5;j++){
          const x=j/5
          const w=offset+bend*x+.036*Math.sin(tau*x+.71*i)
          f.on(at,p-.044*x*x,w*sign,.078*Math.sin(x*Math.PI)+.03)
          silk.to(at,.073*(1-x),x,.86*cold)
        }
      }
    }
    return true
  }
  private wake(age:number){
    const u=travel(age)
    if(u<=0)return false
    const {route:f,at,silk}=this
    const gain=s(u,0,.19)*(1-s(u,.84,1))
    if(gain>0){
      for(let i=-1;i<=1;i++){
        const radius=i?.105:.56
        const w=.81-i*.07
        for(let j=0;j<=16;j++){
          const x=j/16
          f.on(at,lerp(-w*gain,.29,x),i*.33*Math.sin(x*Math.PI)+.24*x*(1-x),.11*i)
          if(!j)silk.line(4,at)
          else silk.to(at,radius*(.27+.83*x),x,gain*(1-s(x,.79,1)))
        }
      }
    }
    return true
  }
  update(q:SeventyCue):SeventyProof {
    if(this.closed||!Number.isFinite(q.age+q.clock)||q.age<0||
      (descentBeat(q.stage)>0&&(!Number.isFinite(q.elapsed)||(q.elapsed??0)<0))||!valid(q.han)||!valid(q.lotus)||
      !valid(q.left)||!valid(q.right)||!valid(q.mouth)||!q.camera||
      Math.hypot(q.lotus.x-q.han.x,q.lotus.z-q.han.z)<.1){
      this.hide()
      return off
    }
    q.camera.getWorldPosition(this.eye)
    if(!valid(this.eye)){this.hide();return off}
    const {route,blades,silk}=this
    const {age}=q,time=this.reduced?age:q.clock
    this.node.visible=true
    route.fix(q)
    this.spine.setFromRotationMatrix(this.matrix.makeBasis(route.width,route.axis,route.normal))
    blades.count=0
    silk.start(q.camera)
    this.prepare(q)
    let launched=0
    for(let i=0;i<72;i++){
      const row=rows[i]
      if(age<row.start)continue
      launched++
      this.drawLeaf(q,row,!i)
    }
    const merged=age>=3.05&&launched===72&&blades.count===1
    const gold=s(age,3.05,3.61),cold=s(age,4.68,5.34)
    const engulfed=route.rush===1,taken=route.into===1
    const arc=merged&&!engulfed&&this.arc(time,gold)
    const frost=arc&&this.plume(q,time,cold)
    const flying=frost&&this.wake(age)
    const uniforms=blades.material.uniforms
    uniforms.time.value=time
    uniforms.charged.value=gold*(1-route.rush)
    uniforms.frozen.value=cold*(1-route.rush)
    this.leaf.pull(route.into)
    if(taken)blades.count=0
    silk.gather(route.tip,route.rush)
    blades.visible=blades.count>0
    if(blades.visible){this.size.needsUpdate=true;blades.instanceMatrix.needsUpdate=true}
    silk.finish()
    return {launched,merged:merged&&!taken,arc,frost,flying,
      tipY:merged?route.tip.y-q.lotus.y:0,engulfed,taken}
  }
  hide(){
    this.node.visible=false
    this.leaf.pull(0)
    this.blades.count=0
    this.blades.visible=this.silk.mesh.visible=false
  }
  dispose(){
    if(this.closed)return
    this.closed=true
    this.hide()
    this.node.removeFromParent()
    this.blades.dispose()
    this.blades.geometry.dispose()
    this.blades.material.dispose()
    this.silk.dispose()
  }
}

