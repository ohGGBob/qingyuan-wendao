import {
 Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group, LineBasicMaterial,
 LineSegments, Mesh, MeshBasicMaterial, ShaderMaterial, Vector3
} from 'three'

const N=24,THREADS=6,FLAKES=10,TURN=2*Math.PI
const UP=new Vector3(0,1,0)
const position=(n:number)=>new BufferAttribute(new Float32Array(n*3),3).setUsage(DynamicDrawUsage)
const mesh=(a:BufferAttribute)=>new BufferGeometry().setAttribute('position',a)
const rise=(v:number)=>v<=0?0:v>=1?1:v*v*(3-2*v)
const {sin,cos}=Math

/** Two soft sheets of ochre wash share a single draw. Tapered folds leave
 * visible gaps rather than adding up to a white beam on a light courtyard. */
function makeWash(){
 const n=(N+1)*2
 const shape=mesh(position(n*2))
 const uv=new BufferAttribute(new Float32Array(n*4),2)
 const index:number[]=[]
 for(let j=0;j<2;j++)for(let i=0;i<=N;i++){
  const a=j*n+i*2
  uv.setXY(a,i/N,-1);uv.setXY(a+1,i/N,1)
  if(i<N)index.push(a,a+1,a+2,a+2,a+1,a+3)
 }
 shape.setIndex(index).setAttribute('uv',uv)
 return new Mesh(shape,new ShaderMaterial({
  transparent:true,side:DoubleSide,forceSinglePass:true,depthWrite:false,toneMapped:false,
  uniforms:{power:{value:0},phase:{value:0}},
  vertexShader:`varying vec2 at;
   void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 at;uniform float power;uniform float phase;
   void main(){
    float w=abs(at.y);
    float grain=.5+.5*cos(18.*at.x+3.*at.y+phase);
    float silk=pow(max(0.,cos(12.*at.y+.63*sin(9.*at.x+phase))),5.);
    float alpha=(1.-smoothstep(.1,1.,w))*(.19+.18*grain+.27*silk);
    vec3 c=mix(vec3(.49,.19,.016),vec3(.99,.69,.16),grain*.48+silk*.49);
    gl_FragColor=vec4(c,power*alpha);
    #include <colorspace_fragment>
   }`
 }))
}

/** Presentation only. No target acquisition, capture or damage here. All
 * positions are world-space and depth-tested, including the warm-up. */
export class SoulBeastVisual {
 private readonly line=position(N*THREADS*2)
 private readonly flakes=position(FLAKES*6)
 readonly tether=new LineSegments(mesh(this.line),new LineBasicMaterial({
  toneMapped:false,vertexColors:true,transparent:true,depthWrite:false
 }))
 readonly wash=makeWash()
 readonly flecks=new Mesh(mesh(this.flakes),new MeshBasicMaterial({
  side:DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,vertexColors:true,toneMapped:false
 }))
 private readonly forward=new Vector3()
 private readonly side=new Vector3()
 private readonly up=new Vector3()
 private readonly base=new Vector3()
 private readonly point=new Vector3()
 private readonly last=new Vector3()
 private readonly end=new Vector3()
 private readonly axis=new Vector3()
 private readonly half=new Vector3()
 private readonly ochre=new Color(0xcd8426)
 private readonly straw=new Color(0xffdd7e)
 private readonly green=new Color(0x94efb2)

 constructor(root:Group,private readonly stone:Box3){
  const tint=new BufferAttribute(new Float32Array(this.line.count*3),3)
  for(let i=0;i<tint.count;i++){
   const c=Math.floor(i/(N*2))%2?this.straw:this.ochre
   tint.setXYZ(i,c.r,c.g,c.b)
  }
  this.tether.geometry.setAttribute('color',tint)
  this.flecks.geometry.setAttribute('color',position(FLAKES*6))
  this.wash.name='啼魂 · 土黄霞光'
  this.tether.name='啼魂 · 细丝'
  this.flecks.name='啼魂 · 光屑流向'
  for(const [i,m] of [this.wash,this.tether,this.flecks].entries()){
   m.frustumCulled=false;m.renderOrder=6+i;m.visible=false;root.add(m)
  }
 }

 clear(){
  this.tether.visible=this.wash.visible=this.flecks.visible=false
  this.wash.material.uniforms.power.value=0
 }

 // An ordered breath starts locally. No strand reaches the target yet.
 lift(nose:Vector3,target:Vector3,t:number){
  this.clear()
  this.forward.subVectors(target,nose)
  this.side.crossVectors(this.forward,UP).normalize()
  if(this.side.lengthSq()<.001)this.side.set(1,0,0)
  this.up.crossVectors(this.side,this.forward).normalize()
  this.inhale(nose,t,false)
 }

 // Empty straw: a short outward fan only. No coils or returning green motes.
 pass(nose:Vector3,target:Vector3,t:number){
  const length=nose.distanceTo(target)
  const travel=(1+.42/Math.max(.64,length))*rise(t/.34)
  this.end.copy(nose).lerp(target,travel)
  this.stream(nose,this.end,-t*10,1-rise((t-.38)/.62),false,t)
 }

 draw(nose:Vector3,knot:Vector3,progress:number,hold:number){
  if(nose.distanceToSquared(knot)<.028||hold>=0){
   this.clear()
   this.inhale(nose,rise((hold+.11)/.23),true)
   return
  }
  this.stream(nose,knot,progress*16,1,true,progress)
 }

 private stream(a:Vector3,b:Vector3,phase:number,power:number,bound:boolean,t:number){
  const delta=this.forward.subVectors(b,a),length=delta.length()
  if(length<.006||power<.008){this.clear();return}
  const side=this.side.crossVectors(delta,UP)
  if(side.lengthSq()<.000001)side.set(1,0,0)
  else side.normalize()
  const up=this.up.crossVectors(side,delta).normalize()
  const size=rise(length/.93)
  const fill=this.wash.geometry.getAttribute('position')
  const strands=bound?THREADS:3
  for(let i=0;i<=N;i++){
   const u=i/N,s=sin(u*Math.PI)
   const core=this.base.copy(a).addScaledVector(delta,u)
   // Suppress lateral curls where the verified centre line just grazes
   // the screen. Never draw through a blocker to advertise a hidden ghost.
   const clearance=rise(this.stone.distanceToPoint(core)/.42)
   const r=size*clearance
   const width=(.016+.096*s+u*(bound?.068:.23))*r
   const twist=phase*.5+u*7
   core.addScaledVector(side,.13*r*s).addScaledVector(up,.07*r*s)
   for(let j=0;j<2;j++){
    const k=(j*(N+1)+i)*2
    const dir=twist+j*Math.PI*.5
    this.half.copy(side).multiplyScalar(width*cos(dir)).addScaledVector(up,width*sin(dir))
    for(let d=0;d<2;d++){
     const p=this.point.copy(core).addScaledVector(this.half,d?1:-1)
     fill.setXYZ(k+d,p.x,p.y,p.z)
    }
   }
   for(let j=0;j<strands;j++){
    const curl=bound?rise((u-.66)/.34):0
    const angle=TURN*j/strands+twist+curl*2.35
    const rim=(.105*s+u*(bound?.034+.20*curl:.28))*r
    const p=this.point.copy(core).addScaledVector(side,rim*cos(angle)).addScaledVector(up,rim*sin(angle))
    const at=(j*N+i)*2
    if(i>0)this.line.setXYZ(at-1,p.x,p.y,p.z)
    if(i<N)this.line.setXYZ(at,p.x,p.y,p.z)
   }
  }
  fill.needsUpdate=this.line.needsUpdate=true
  this.tether.geometry.setDrawRange(0,strands*N*2)
  this.tether.material.opacity=power*(bound?.88:.64)
  this.wash.material.uniforms.phase.value=phase
  this.wash.material.uniforms.power.value=power
  this.tether.visible=this.wash.visible=true

  // Positive phase carries captured light back to the muzzle. Straw
  // receives only the outward ochre current, with no inbound event.
  const count=bound?FLAKES:5
  for(let j=0;j<count;j++){
   const u=((j*.618+(bound?-1.32:1)*t)%1+1)%1
   const s=sin(u*Math.PI)
   const p=this.point.copy(a).addScaledVector(delta,u)
   const r=size*rise(this.stone.distanceToPoint(p)/.42)
   p.addScaledVector(side,r*s*(.13+.11*cos(phase+1.8*j))).addScaledVector(up,r*s*(.07+.09*sin(phase+1.8*j)))
   this.axis.copy(delta).setLength((.045+.073*s)*size)
   this.half.copy(j%2?side:up).multiplyScalar(.028*size)
   this.dash(j,p,bound&&j%3===0?this.green:this.straw)
  }
  this.showDashes(count,power)
 }

 private inhale(nose:Vector3,t:number,green:boolean){
  // The muzzle is on the far side of the animal in the chase camera.
  // Gather small flecks in from both cheeks, not through the animal.
  const r=(green?.40:.26)*(1-rise(t))+.25
  for(let j=0;j<FLAKES;j++){
   const a=(j%2?0:Math.PI)+(Math.floor(j/2)-2)*.34+(t-.5)*.57
   const pulse=r*(1+.083*sin(a*6+t*4))
   const p=this.point.copy(nose).addScaledVector(this.side,pulse*cos(a)).addScaledVector(this.up,.10+pulse*sin(a))
   this.axis.copy(this.side).multiplyScalar(.064*cos(a)).addScaledVector(this.up,.064*sin(a))
   this.half.copy(this.side).multiplyScalar(-.018*sin(a)).addScaledVector(this.up,.018*cos(a))
   this.dash(j,p,green&&j%2?this.green:this.straw)
  }
  this.showDashes(FLAKES,green?1-rise(t):.4+t*.47)
 }

 private dash(index:number,p:Vector3,col:Color){
  const c=this.flecks.geometry.getAttribute('color')
  for(let j=0;j<6;j++){
   const i=index*6+j
   const v=this.last.copy(p)
   if(j%3===0)v.addScaledVector(this.axis,1)
   else if(j%3===1)v.addScaledVector(this.half,j<3?1:-1)
   else v.addScaledVector(this.axis,-1)
   this.flakes.setXYZ(i,v.x,v.y,v.z)
   c.setXYZ(i,col.r,col.g,col.b)
  }
 }
 private showDashes(n:number,opacity:number){
  this.flecks.geometry.setDrawRange(0,n*6)
  this.flecks.geometry.getAttribute('color').needsUpdate=this.flakes.needsUpdate=true
  this.flecks.material.opacity=opacity
  this.flecks.visible=opacity>.01
 }
}
