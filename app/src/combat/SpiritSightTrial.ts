import type { PracticeControls } from './PracticeControl'
import { AdditiveBlending,Box3,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,Ray,RingGeometry,Vector3 } from 'three'

interface SightPlayer {position:Vector3;qi:number;health:number;mode:string}
interface SightGround {ground(x:number,z:number,fromY?:number):number;colliders:{box:Box3}[]}
const plural=['左侧石','中间石','右侧石'] as const
const aura=new RingGeometry(.73,1,40)
const stone=new OctahedronGeometry(.46,1)
/** Original practice setup for 天眼术, not a recreation of the encounter.
 * The source depicts Han Li seeing his own white qi, not an X-ray. */
export class SpiritSightTrial {
 readonly group=new Group()
 readonly focusStone=1
 readonly stones:Mesh<OctahedronGeometry,MeshStandardMaterial>[]=[]
 readonly signs:Mesh<RingGeometry,MeshBasicMaterial>[]=[]
 readonly breath:Mesh<RingGeometry,MeshBasicMaterial>
 open=false
 passed=false
 private age=0
 private cooldown=0
 private readonly contact=new Vector3()
 private readonly ray=new Ray()
 constructor(parent:Group|import('three').Scene,private world:SightGround,origin:Vector3,private readonly note:(text:string)=>void){
   this.group.name='天眼 · 独立练习'
   parent.add(this.group)
   const rock=new MeshStandardMaterial({color:0x777168,roughness:.86})
   for(const [i,x] of [-2.66,0,2.66].entries()){
    const y=this.world.ground(origin.x+x,origin.z-4.9,origin.y+1)
    const mesh=new Mesh(stone,rock);mesh.scale.set(.83,.62,.79)
    mesh.position.set(origin.x+x,Number.isFinite(y)?y+.37:origin.y+.37,origin.z-4.9)
    mesh.castShadow=mesh.receiveShadow=true;mesh.name=plural[i];this.stones.push(mesh);this.group.add(mesh)
    const signal=this.signal(i===1?0xdaf7ff:0xadcdd6)
    signal.position.copy(mesh.position);signal.position.y+=.15
    signal.scale.setScalar(.57);this.signs.push(signal)
   }
   this.breath=this.signal(0xf7ffff)
   this.breath.rotation.x=-Math.PI*.5
 }
 private signal(color:number){
  const glow=new Mesh(aura,new MeshBasicMaterial({color,transparent:true,depthWrite:false,depthTest:true,blending:AdditiveBlending,side:2,opacity:0}))
  glow.visible=false;this.group.add(glow);return glow
 }
 get cooldownSeconds(){return this.cooldown}
 private target=-1
 private seen=0
 private guidance='走近有白光的练石'
 private unavailable=''
 private readonly eye=new Vector3()
 private readonly offset=new Vector3()
 private readonly front=new Vector3()
 private get pause(){
  if(this.passed)return '观气已毕 · F8 返回'
  return this.cooldown>0?'收术调息中':this.unavailable
 }
 get promptKey():'B'|'F'|null{
  if(!this.open)return this.pause?null:'B'
  return this.target>=0?'F':null
 }
 get cue(){
  if(!this.open)return this.pause||'运起天眼 · 看自身法力白光'
  return this.target<0?this.guidance:'辨认'+plural[this.target]+' · 看有无白光'
 }
 get controls():PracticeControls{
  return {
   B:{name:this.open?'收天眼':'天眼术',reason:this.open?undefined:this.pause||undefined},
   F:{name:this.open&&this.target>=0?'辨'+plural[this.target][0]+'石':'辨石',
      reason:!this.open?this.pause||'先运起天眼':this.target<0?this.guidance:undefined}
  }
 }
 private blocked(p:SightPlayer){
  return p.health<=0?'气血不足':p.mode!=='ground'?'落地后再运天眼':p.qi<4?'法力不足 · F8 重试':''
 }
 private visible(from:Vector3,to:Vector3){
  const delta=this.contact.subVectors(to,from)
  const length=delta.length()
  if(length<.001)return true
  this.ray.set(from,delta.divideScalar(length))
  for(const {box} of this.world.colliders){
   if(box.isEmpty()||box.containsPoint(from))continue
   const t=this.ray.intersectBox(box,this.contact)
   if(t&&from.distanceTo(t)<length-.065)return false
  }
  return true
 }
 toggle(p:SightPlayer){
  if(this.open){this.close();return true}
  this.unavailable=this.blocked(p)
  if(this.pause){this.note(this.pause);return false}
  p.qi-=4;this.open=true;this.age=0;this.note('自身淡白光是法力 · 走近练石');return true
 }
 close(){
   this.open=false;this.age=0;this.cooldown=.49;this.target=-1;this.seen=0
   this.breath.visible=false;for(const s of this.signs)s.visible=false
 }
 // The clue and F must use exactly the same eye, light anchor and cone.
 // Probe again on F, but only a simulation tick may record an observation.
 private look(p:SightPlayer,yaw:number,draw:boolean){
  const eye=this.eye.copy(p.position);eye.y+=1.4
  const front=this.front.set(Math.sin(yaw),0,-Math.cos(yaw))
  let nearest=2.05**2,near=false,aimed=false,mask=0
  this.target=-1
  for(let i=0;i<this.stones.length;i++){
   const a=this.signs[i],range=p.position.distanceToSquared(this.stones[i].position)
   const close=range<2.05**2
   const delta=this.offset.subVectors(a.position,eye).setY(0)
   const faces=delta.lengthSq()<100&&delta.normalize().dot(front)>.49
   const clear=faces&&(close||i===this.focusStone)&&this.visible(eye,a.position)
   if(draw){
    if(clear)mask|=1<<i
    a.visible=i===this.focusStone&&clear
    if(a.visible){a.rotation.y=yaw;a.rotation.z=this.age*.7;a.material.opacity=.61+.17*Math.sin(7*this.age)}
   }
   if(!close)continue
   near=true
   if(faces)aimed=true
   if(clear&&range<nearest){this.target=i;nearest=range}
  }
  if(draw)this.seen=mask
  this.guidance=this.target>=0?'':aimed?'视线被挡 · 换个位置':near?'转身正对近处练石':'走近有白光的练石'
 }
 tick(p:SightPlayer,dt:number,yaw:number){
  if(!Number.isFinite(dt)||dt<=0)return
  this.cooldown=Math.max(0,this.cooldown-dt)
  this.unavailable=this.blocked(p)
  if(!this.open)return
  if(p.health<=0||p.qi<dt*.65||p.mode!=='ground'){this.close();return}
  this.age+=dt;p.qi=Math.max(0,p.qi-dt*.65)
  this.breath.position.copy(p.position);this.breath.position.y+=.88
  this.breath.scale.setScalar(.46+.05*Math.sin(this.age*7.4))
  this.breath.visible=true
  this.breath.material.opacity=.57+.09*Math.sin(this.age*7.4)
  this.look(p,yaw,true)
 }
 inspect(p:SightPlayer,yaw:number){
  if(!this.open||this.passed){this.note(this.pause||'先运起天眼');return false}
  if(p.health<=0||p.mode!=='ground'||p.qi<=0)return false
  this.look(p,yaw,false)
  if(this.target<0){this.note(this.guidance);return false}
  if(!(this.seen&(1<<this.target))){this.note('先看清练石再辨认');return false}
  if(this.target!==this.focusStone){this.note('刚才这块未见白光 · 换一块试试');return false}
  this.passed=true;this.close();this.note('辨见练石白光 · 试演结束，不改正式档');return true
 }
}
