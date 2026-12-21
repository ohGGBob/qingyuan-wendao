import {BoxGeometry,Group,Mesh,MeshStandardMaterial,Object3D,Ray,Vector3} from 'three'
import type {Player} from '../types'
import type {seeing} from './LowArts'
import {ThreeFlamesArt} from './ThreeFlamesArt'
type Field={ground(x:number,z:number,y?:number):number;colliders:Parameters<typeof seeing>[2]['colliders']}
type State='off'|'chase'|'flight'|'between'|'shot'|'done'
const {cos,sin,min,max,abs,sqrt}=Math
const v=()=>new Vector3()
const up=new Vector3(0,1,0)
const sat=(n:number)=>min(1,max(0,n))
// Distances, dodge, mana and timing are for this isolated practice, not novel statistics.
const BEAK=.235,SHIELD=.68,NET=.445,FRONT=.79,BACK=.31,WEAVE=.31
const step=1/120
/** #1026: the red bead retreats and breaks sideways. A pursuing phoenix must
 * physically catch it. #1060: the strong pearl goes straight through the fire
 * shield. Only a separate, correctly positioned Sky Vessel net can catch it. */
export class ThreeFlamesTrial {
 readonly root=new Group()
 private readonly art=new ThreeFlamesArt(this.root)
 readonly bird=this.art.bird
 readonly target=this.art.target
 readonly shield=this.art.shield
 readonly shot=this.art.shot
 readonly fan=this.art.fan
 readonly net=this.art.loom
 private readonly from=v()
 private readonly launch=v()
 private readonly stand=v()
 private readonly pLast=v()
 private readonly current=v()
 private readonly source=v()
 private readonly dir=v()
 private readonly velocity=v()
 private readonly aim=v()
 private readonly contact=v()
 private readonly before=v()
 private readonly next=v()
 private readonly a=v()
 private readonly b=v()
 private readonly rel=v()
 private readonly ray=new Ray()
 private readonly wallHit=v()
 private yaw=0
 private time=0
 private spawnAt=0
 private guardAt=-10
 private caughtAt=-10
 private progress:State='off'
 private hit=false
 private stopped=false
 private cracked=false
 private caught=false
 private shotAge=0
 private shotStrong=false
 private dodge=1
 private turn=0
 private message=''
 private messageUntil=0
 constructor(scene:Object3D,private field:Field,private origin:Vector3,private say:(s:string)=>void,private sound:(s:string,n?:number)=>void,private hand?:Object3D){
  scene.add(this.root);this.pLast.copy(origin)
  this.stand.copy(origin);this.stand.z-=6.75
  this.stand.y=field.ground(this.stand.x,this.stand.z,origin.y+.8)
  const foot=new Mesh(new BoxGeometry(.57,.3,.54),new MeshStandardMaterial({color:0x635447,roughness:.849}))
  foot.position.copy(this.stand).addScaledVector(up,.15);foot.castShadow=true;this.root.add(foot)
  ;(hand??this.root).add(this.fan)
  if(hand){this.fan.position.set(.01,-.04,.055);this.fan.rotation.set(.16,.41,-.9)}
 }
 get state(){return this.progress}
 get phoenixHit(){return this.hit}
 get shieldHeld(){return this.stopped}
 get shieldBroken(){return this.cracked}
 get silkCaught(){return this.caught}
 get activeShield(){return !this.cracked&&this.time-this.guardAt<1.45}
 get complete(){return this.hit&&this.stopped&&this.cracked&&this.caught}
 get cue(){
  if(this.complete)return '火盾碎，虚天鼎青丝截住强白珠 · F8 返回'
  if(this.progress==='off')return 'F 持三焰扇，请陪练放出移动珠靶'
  if(this.time<this.messageUntil&&this.message)return this.message
  if(this.progress==='chase')return '朝红珠按 X，火凤会跟着它转向'
  if(this.progress==='flight')return '火凤紧追变向的红珠，碰到掩体便散'
  if(this.progress==='shot'){
   if(this.cracked)return '火盾已碎，白珠仍在飞！'
   if(this.activeShield)return this.shotStrong?
    (this.time-this.guardAt<WEAVE?'三色盾在前，虚天鼎正在结网':'盾在前，青丝在后，守住来路'):'守住来路，等练习珠碰到盾面'
   return this.shotStrong?'强白珠将至，尽早按 Y，给鼎留出结网时间':'普通练习珠将至，面向它按 Y 凝火盾'
  }
  return this.stopped?'F 请陪练发强白珠，尽早按 Y 同时祭鼎':'F 请陪练发普通珠，Y 凝三色火盾'
 }
 private hint(s:string){this.message=s;this.messageUntil=this.time+1.16;this.say(s)}
 /** Distance fraction of the first world obstruction. A fast projectile must
  * not pass through a thin box or report a later contact on the same tick. */
 private wall(start:Vector3,end:Vector3){
  const ray=this.ray;ray.origin.copy(start);ray.direction.subVectors(end,start)
  const length=ray.direction.length()
  if(length>1e-7)ray.direction.divideScalar(length)
  let fraction=Infinity
  for(const {box} of this.field.colliders){
   if(box.containsPoint(start))return 0
   if(length>1e-7&&ray.intersectBox(box,this.wallHit)){
    const distance=start.distanceTo(this.wallHit)
    if(distance<=length)fraction=min(fraction,distance/length)
   }
  }
  return fraction
 }
 prepare(p:Player){
  if(p.health<=0||p.mode!=='ground'||p.position.distanceTo(this.origin)>11)return false
  if(this.progress==='off'){
   this.progress=this.hit?'between':'chase';this.fan.visible=true
   this.target.visible=!this.hit;this.moveTarget(0);this.messageUntil=0;return true
  }
  if(this.progress!=='between'||this.complete)return false
  this.from.copy(this.stand).addScaledVector(up,1.29)
  this.launch.copy(p.position).addScaledVector(up,1.23)
  if(this.from.distanceTo(this.launch)<1.15||this.wall(this.from,this.launch)<=1)return false
  this.shot.position.copy(this.from)
  this.shotStrong=this.stopped;this.shotAge=0;this.cracked=false
  this.art.launch(this.shotStrong,this.aim.subVectors(this.launch,this.from))
  this.shot.visible=true;this.progress='shot';this.messageUntil=0
  this.sound('censer-wake',.22);return true
 }
 cast(p:Player,yaw:number){
  if(this.progress!=='chase'||p.qi<12||p.health<=0||p.mode!=='ground')return false
  const dir=this.dir.set(sin(yaw),0,-cos(yaw)),eye=this.a.copy(p.position).addScaledVector(up,1.19)
  const d=this.aim.subVectors(this.target.position,eye)
  if(d.length()>11||d.normalize().dot(dir)<.5||this.wall(eye,this.target.position)<=1)return false
  const src=this.hand?this.hand.getWorldPosition(this.source):this.source.copy(eye)
  src.addScaledVector(dir,this.hand ? .19 : .53)
  if(this.wall(eye,src)<=1||this.wall(src,this.target.position)<=1)return false
  this.dodge=this.target.position.x>=this.stand.x?-1:1
  p.qi-=12;this.bird.position.copy(src);this.bird.visible=true
  this.spawnAt=this.time;this.progress='flight';this.turn=0;this.messageUntil=0
  this.velocity.copy(dir);this.art.phoenix(0,dir,0);this.sound('three-flames-phoenix',.57);return true
 }
 defend(p:Player,yaw:number){
  if((this.progress!=='shot'&&this.progress!=='between')||this.activeShield||(this.cracked&&this.progress==='shot')||p.qi<8||p.mode!=='ground'||p.health<=0)return false
  p.qi-=8;this.cracked=false;this.guardAt=this.time;this.yaw=yaw;this.messageUntil=0
  this.dir.set(sin(yaw),0,-cos(yaw))
  this.sound('three-flames-shield',.35);return true
 }
 pause(){
  this.art.hide()
  if(!this.complete)this.cracked=false
  this.progress=this.complete?'done':'off';this.guardAt=-10;this.caughtAt=-10;this.messageUntil=0
 }
 private moveTarget(age:number){
  const u=sat(age/.89),slip=sin(Math.PI*u)**2
  this.target.position.set(1.2*sin(this.time*1.35)+this.dodge*1.98*slip,1.32+.24*cos(this.time*2.1)+.29*slip,.44*sin(this.time*1.07)-.71*slip).add(this.stand)
  this.target.rotation.y=this.time*.96
 }
 /** Sweep a point against a moving sphere in relative space. */
 private chase(dt:number){
  const at=this.bird.position,life=this.time-this.spawnAt
  const old=this.before.copy(this.target.position)
  this.moveTarget(life)
  const d=this.aim.subVectors(this.target.position,at)
  // Lift clear of the hand, bank on the turn, then dive into the actual target.
  d.y+=max(0,1-life/.94)*min(3.48,d.length()*.68)
  const stepDist=min(d.length(),dt*(4.75+life*2.25))
  d.normalize()
  this.turn+=((this.velocity.z*d.x-this.velocity.x*d.z)*19-this.turn)*(1-Math.exp(-dt*13))
  this.velocity.copy(d)
  const next=this.next.copy(at).addScaledVector(d,stepDist)
  const a=this.a.subVectors(at,old),delta=this.b.subVectors(next,this.target.position).sub(a)
  const length2=delta.lengthSq(),proj=a.dot(delta),c=a.lengthSq()-BEAK*BEAK,det=proj*proj-length2*c
  let touch=Infinity
  if(c<=0)touch=0
  else if(length2>1e-12&&proj<0&&det>=0)touch=(-proj-sqrt(det))/length2
  const wall=this.wall(at,next)
  if(wall<=min(1,touch)||life>3.2){
   at.lerp(next,min(1,wall));this.art.impact(this.time,at,0,'wall')
   this.bird.visible=false;this.progress='chase';this.hint('火凤被挡或散去，换站位再试。');return
  }
  if(touch<=1){
   at.lerp(next,touch);this.target.position.lerpVectors(old,this.target.position,touch)
   this.hit=true;this.progress='between';this.bird.visible=this.target.visible=false
   this.art.impact(this.time,at,0,'bird');this.sound('hit',.27);this.say('火凤追上移动珠靶，接触才散。')
  }else at.copy(next)
 }
 /** Swept front-to-back crossing in the moving defender's frame. Moving out
  * of the path or offering the edge/back of the disk must not count. */
 private crossing(point:Vector3,next:Vector3,depth:number,radius:number){
  const a=this.a.subVectors(point,this.pLast),b=this.b.subVectors(next,this.current)
  a.y-=1.24;b.y-=1.24
  const start=a.dot(this.dir)-depth,end=b.dot(this.dir)-depth
  if(start<0||end>0||start-end<1e-8)return Infinity
  const f=start/(start-end)
  this.rel.lerpVectors(a,b,f).addScaledVector(this.dir,-depth)
  return this.rel.lengthSq()<=radius*radius?f:Infinity
 }
 private advanceShot(dt:number){
  const point=this.shot.position,next=this.next
  this.shotAge+=dt
  const f=sat(this.shotAge/(this.shotStrong?1.09:1.31))
  next.lerpVectors(this.from,this.launch,f)
  const wall=this.wall(point,next)
  if(this.activeShield){
   const cross=this.crossing(point,next,FRONT,SHIELD)
   if(cross<wall){
    this.contact.lerpVectors(point,next,cross)
    this.art.impact(this.time,this.contact,this.yaw,this.shotStrong?'break':'block')
    if(!this.shotStrong){
     this.stopped=true;this.sound('parry',.32);this.say('普通练习珠在盾面散开。')
     point.copy(this.contact);this.resolveShot();return
    }
    this.cracked=true;this.sound('hit',.4);this.say('火盾一击而溃，白珠未停！')
   }
  }
  if(this.cracked){
   const cross=this.crossing(point,next,BACK,NET)
   if(cross<wall&&this.time-dt*(1-cross)-this.guardAt>=WEAVE){
    point.lerp(next,cross);this.caught=true;this.caughtAt=this.time
    this.net.position.copy(point);this.sound('three-flames-shield',.24);this.say('虚天鼎青丝结网，截住了穿盾的白珠。')
    this.resolveShot();return
   }
  }
  if(wall<=1){
   point.lerp(next,wall);this.hint('来珠被掩体截住，不算挡珠。F 再试');this.resolveShot();return
  }
  point.copy(next)
  if(f>=1){
   this.hint(!this.cracked?'珠子绕过盾面，正对来路再按 Y。F 再试':this.time-this.guardAt<WEAVE+.07?'盾已破，青丝没来得及结网。F 再试，提早按 Y':'盾已破，白珠擦过青丝网。F 再试，守住中线')
   this.resolveShot()
  }
 }
 private resolveShot(){
  this.shot.visible=false;this.guardAt=-10;this.progress=this.complete?'done':'between'
 }
 update(dt:number,p:Player,yaw:number){
  if(!Number.isFinite(dt)||dt<=0)return
  dt=min(dt,5)
  if(p.health<=0||p.mode!=='ground'){this.pause();this.pLast.copy(p.position);return}
  const start=this.source.copy(this.pLast)
  // A long frame is divided only while something is airborne.
  const count=this.progress==='flight'||this.progress==='shot'?min(600,Math.ceil(dt/step)):1
  const h=dt/count
  for(let n=1;n<=count;n++){
   this.time+=h;this.current.lerpVectors(start,p.position,n/count)
   if(this.progress==='flight')this.chase(h)
   else if(this.progress==='chase')this.moveTarget(0)
   if(this.progress==='shot')this.advanceShot(h)
   this.pLast.copy(this.current)
  }
  if(this.fan.visible&&!this.hand){
   this.fan.position.copy(p.position).addScaledVector(up,1.02)
   this.fan.position.x+=.37*cos(yaw)+.35*sin(yaw);this.fan.position.z+=.37*sin(yaw)-.35*cos(yaw)
   this.fan.rotation.set(.88,-yaw,-.45)
  }
  if(this.bird.visible)this.art.phoenix(this.time-this.spawnAt,this.velocity,max(-.53,min(.53,this.turn)))
  if(this.shot.visible)this.art.stream(this.shotAge)
  this.shield.visible=this.activeShield
  if(this.shield.visible){
   this.shield.position.copy(p.position).addScaledVector(up,1.24).addScaledVector(this.dir,FRONT)
   this.shield.rotation.y=-this.yaw;this.art.ward(this.time,this.time-this.guardAt)
  }
  const trapped=this.time-this.caughtAt
  this.net.visible=trapped<1.24||(this.shot.visible&&this.shotStrong&&(this.activeShield||this.cracked))
  if(this.net.visible){
   if(!this.caught)this.net.position.copy(p.position).addScaledVector(up,1.24).addScaledVector(this.dir,BACK)
   this.net.rotation.y=-this.yaw;this.art.weave(this.time,this.time-this.guardAt,this.caught?trapped:-1)
  }
  this.art.updateImpact(this.time)
 }
}
