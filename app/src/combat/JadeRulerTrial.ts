import {AdditiveBlending,BoxGeometry,CapsuleGeometry,Group,InstancedMesh,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,OctahedronGeometry,PlaneGeometry,Ray,TorusGeometry,Vector3,DynamicDrawUsage,type ColorRepresentation} from 'three'
import type {Player} from '../types'
import {seeing} from './LowArts'
type Field=Parameters<typeof seeing>[2]
type Stage='idle'|'opening'|'formed'|'swarming'|'surge'|'returning'|'done'|'spent'
const N=256
const {sin,cos,PI,sqrt,min,max}=Math
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const front=(yaw:number)=>v(sin(yaw),0,-cos(yaw))
const c=(n:number)=>min(1,max(0,n))
const ease=(n:number)=>{const t=c(n);return t*t*(3-2*t)}
const glow=(color:ColorRepresentation,opacity:number)=>new MeshBasicMaterial({color,opacity,transparent:true,toneMapped:false,blending:AdditiveBlending,depthWrite:false})
const rulerGeo=new BoxGeometry(.037,.221,.022)
const slotGeo=new BoxGeometry(.028,.125,.0025)
const phi=PI*(3-sqrt(5))
/** Chapter 311: the Foundation talisman forms a jade ruler, doubles to
 * hundreds; its wave makes the target flee. Recalled, the same seal returns
 * to the hand rather than claiming a kill. This rehearsal sets the clock. */
export class JadeRulerTrial{
 readonly root=new Group()
 readonly rulers:InstancedMesh<BoxGeometry,MeshStandardMaterial>
 readonly etch:InstancedMesh<BoxGeometry,MeshBasicMaterial>
 readonly target=new Group()
 readonly token=new Group()
 readonly paths=Array.from({length:N},()=>v())
 private readonly velocities=Array.from({length:N},()=>v())
 private readonly scratch=new Object3D()
 private readonly ray=new Ray()
 private readonly segment=v()
 private readonly closest=v()
 private readonly blocked=Array(N).fill(false) as boolean[]
 private readonly dash:Mesh
 private readonly disk:Mesh
 private readonly mark:Mesh
 private readonly original:Vector3
 private clock=0
 private begin=0
 private live:Stage='idle'
 private reserve=1
 private n=0
 private lastCount=0
 private run=false
 private runStart=0
 private p0=v()
 private emptyNoted=false
 constructor(scene:Object3D,private field:Field,origin:Vector3,private hand:Object3D,private notify:(s:string)=>void,private sound:(k:string,volume?:number)=>void){
  scene.add(this.root);this.root.add(this.target,this.token)
  this.original=origin.clone().add(v(.14,0,-7.2));this.target.position.copy(this.original)
  this.rulers=new InstancedMesh(rulerGeo,new MeshStandardMaterial({color:0x399984,roughness:.38,emissive:0x248e67,emissiveIntensity:.66}),N)
  this.etch=new InstancedMesh(slotGeo,glow(0xa8ffbb,.77),N)
  for(const x of [this.rulers,this.etch]){x.frustumCulled=false;x.instanceMatrix.setUsage(DynamicDrawUsage);this.root.add(x);x.count=0}
  const shadow=new Mesh(new CapsuleGeometry(.23,.61,7,9),new MeshStandardMaterial({color:0x51333a,emissive:0x441217,emissiveIntensity:.75,roughness:.88}))
  shadow.position.y=.8;this.target.add(shadow)
  const top=new Mesh(new OctahedronGeometry(.17,0),new MeshStandardMaterial({color:0x86625b,emissive:0x501a16,emissiveIntensity:.65}))
  top.position.y=1.51;this.target.add(top)
  for(const side of [-1,1]){
   const arm=new Mesh(new CapsuleGeometry(.083,.47,5,6),new MeshStandardMaterial({color:0x5d4147,roughness:.9,emissive:0x3d1617,emissiveIntensity:.37}))
   arm.position.set(side*.233,.87,.028);arm.rotation.z=side*.38;this.target.add(arm)
  }
  this.disk=new Mesh(new TorusGeometry(.40,.023,5,32),glow(0xe84749,.75));this.disk.position.y=.098;this.disk.rotation.x=PI/2;this.target.add(this.disk)
  this.dash=new Mesh(new OctahedronGeometry(.25,0),glow(0xf35351,.53));this.dash.position.y=.88;this.target.add(this.dash)
  const paper=new Mesh(new PlaneGeometry(.093,.152),new MeshBasicMaterial({color:0x5bab85,side:2,toneMapped:false}))
  this.token.add(paper)
  this.mark=new Mesh(new BoxGeometry(.013,.114,.005),glow(0xd9ffc8,.92));this.mark.rotation.z=.12;this.mark.position.z=.003;this.token.add(this.mark)
  this.token.visible=this.target.visible=this.dash.visible=false
 }
 get state(){return this.live}
 get remaining(){return this.reserve}
 get count(){return this.n}
 get startled(){return this.run}
 get complete(){return this.live==='done'}
 get cue(){
  if(this.live==='idle')return 'F 取出尚有余威的青玉尺符宝'
  if(this.live==='opening')return '青符从掌边清鸣，凝成一把青玉尺'
  if(this.live==='formed')return 'X 注灵，玉尺倍增；不是复制实体法宝'
  if(this.live==='swarming')return '注灵越久消耗越多 · 面向赤影按 Q，或 F 提前收回'
  if(this.live==='surge')return this.run?'赤影实际避走 · F 趁符宝还剩灵威收回':'尺群奔涌中 · F 可收；未触及赤影'
  if(this.live==='returning')return '尺影沿原势回到手上，重新凝为青符'
  if(this.live==='done')return '青符已还掌，未追击 · F8 返回'
  return '余威耗尽，未能完整收回 · F8 可重演'
 }
 get promptKey(){return this.live==='idle'||(this.live==='surge'&&this.run)?'F':this.live==='formed'?'X':this.live==='swarming'&&this.n>128?'Q':null}
 prepare(p:Player){
  if(this.live!=='idle'||p.mode!=='ground'||p.health<=0)return false
  this.live='opening';this.begin=this.clock;this.token.visible=this.target.visible=true
  this.token.position.copy(this.hand.getWorldPosition(v())).add(v(0,.13,0))
  return true
 }
 charge(p:Player){
  if(this.live!=='formed'||p.mode!=='ground'||p.health<=0||p.qi<5)return false
  p.qi-=5
  this.live='swarming';this.begin=this.clock
  return true
 }
 launch(p:Player,yaw:number){
  if(this.live!=='swarming'||this.n<129||p.mode!=='ground'||p.health<=0)return false
  const destination=this.original.clone().add(v(0,1,0)),eye=p.position.clone().add(v(0,1.08,0)),d=destination.clone().sub(eye)
  if(d.length()>13||d.clone().setY(0).normalize().dot(front(yaw))<.89||!seeing(eye,destination,this.field))return false
  this.live='surge';this.begin=this.clock;this.p0.copy(eye)
  this.paths.forEach((x,i)=>this.velocities[i].copy(x))
  this.blocked.fill(false)
  this.sound('jade-wave',.48)
  return true
 }
 recall(){
  if(this.live!=='swarming'&&this.live!=='surge'&&this.live!=='formed')return false
  this.live='returning';this.begin=this.clock;this.lastCount=this.n||1
  this.paths.forEach((x,i)=>this.velocities[i].copy(x))
  return true
 }
 clear(){
  if(this.live==='swarming'||this.live==='surge'||this.live==='formed')this.recall()
 }
 private clearMove(a:Vector3,b:Vector3){
  this.segment.copy(b).sub(a)
  const l=this.segment.length()
  if(l<1e-7)return true
  this.ray.set(a,this.segment.divideScalar(l))
  for(const {box} of this.field.colliders){
   if(box.containsPoint(b))return false
   if(this.ray.intersectBox(box,this.closest)&&this.closest.distanceToSquared(a)<l*l)return false
  }
  return true
 }
 private draw(i:number,p:Vector3,scale:number,a:number){
  const m=this.scratch
  m.position.copy(p);m.scale.setScalar(scale);m.rotation.set(.16*cos(a*1.9),a,.64*sin(a*1.3));m.updateMatrix()
  this.rulers.setMatrixAt(i,m.matrix)
  m.translateZ(.012*scale);m.updateMatrix();this.etch.setMatrixAt(i,m.matrix)
 }
 update(dt:number,p:Player){
  this.clock+=dt
  const age=this.clock-this.begin,hand=this.hand.getWorldPosition(v()).add(v(0,.15,0))
  this.disk.rotation.z=this.clock*3.2
  if(this.run){
   const away=1-Math.exp(-2.45*(this.clock-this.runStart))
   this.target.position.copy(this.original).add(v(away*5.9,.4*away,-3.5*away))
   this.target.rotation.z=-.22*(1-away);this.target.rotation.y=1.09
   this.dash.visible=away<.985;this.dash.scale.set(.53+away,1,2.3+2*away);this.dash.rotation.y=.92
   if(away>.968)this.target.visible=false
  }
  if(this.live==='opening'||this.live==='done'){
   this.token.position.copy(hand)
   this.token.rotation.set(-.45,this.clock*1.5,.12*cos(this.clock*5.1))
   this.token.scale.setScalar(this.live==='done'?1:1+.33*ease(age/.40))
  }
  if(this.live==='opening'&&age>.5){
   this.token.visible=false;this.live='formed';this.sound('jade-ruler',.43)
  }
  if(this.live==='swarming'||this.live==='surge'){
   this.reserve=Math.max(0,this.reserve-dt*(this.live==='surge'?.137:.082))
   if(this.reserve<=0){
    this.live='spent'
    if(!this.emptyNoted){this.emptyNoted=true;this.notify('这道演练符宝余威耗尽。')}
   }
  }
  if(this.live==='formed'||this.live==='swarming'){
   this.n=this.live==='formed'?1:2**min(8,Math.floor(age/.106)+1)
   for(let i=0;i<this.n;i++){
    const a=i*phi+this.clock*.91,t=i/Math.max(1,this.n-1),h=.31+.78*t,rad=.38+.91*sqrt(t)
    if(this.n===1)this.paths[i].copy(hand)
    else this.paths[i].copy(p.position).add(v(rad*cos(a),h+(i%5)*.116,rad*sin(a)))
    const hi=i>this.n*.5&&this.n>2?ease((age%.106)/.106):1
    this.draw(i,this.paths[i],(.47+.32*(i%7)/7)*hi+(this.n===1?.6:.02),a+.16*sin(this.clock*27+i))
   }
  }else if(this.live==='surge'){
   const a0=this.original.clone().add(v(0,.96,0)),a1=this.p0.clone().lerp(a0,.35)
   for(let i=0;i<this.n;i++){
    const delay=((i*37)%N)/N*.91,f=c((age-delay)/.95),spread=sin(f*PI),a=i*phi
    const goal=this.original.clone().add(v(.43*sin(a),.82+(i%7)*.06,.21*cos(a)))
    const k=this.velocities[i]
    const q=k.clone().lerp(a1,ease(f)*.48).lerp(goal,f).add(v(.92*cos(a)*spread,.71*spread*(.5+.5*sin(a)),0))
    const old=this.paths[i]
    if(f>0&&!this.blocked[i]){if(this.clearMove(old,q))old.copy(q);else this.blocked[i]=true}
    if(!this.run&&f>.48&&old.distanceTo(a0)<1.46){
     this.run=true;this.runStart=this.clock
     this.notify('赤影见尺群将至，先遁走；原著这里没有追杀。')
    }
    this.draw(i,old,this.blocked[i]?.28:.66+.18*(i%11)/11,a*.21)
   }
  }else if(this.live==='returning'){
   const f=c(age/.91)
   this.n=this.lastCount
   for(let i=0;i<this.n;i++){
    const k=c(f*1.27-((i*61)%N)/N*.27)
    const pt=this.velocities[i].clone().lerp(hand,ease(k)).add(v(.22*sin(k*PI)*sin(i*.14+k*PI*2),.46*sin(k*PI),0))
    this.paths[i].copy(pt)
    this.draw(i,pt,.74*(1-k)+.022,this.clock*4+i*.18)
   }
   if(f>=1){this.live='done';this.n=0;this.token.visible=true;this.sound('jade-return',.43)}
  }else this.n=0
  this.rulers.count=this.etch.count=this.n
  this.rulers.instanceMatrix.needsUpdate=this.etch.instanceMatrix.needsUpdate=true
 }
}
