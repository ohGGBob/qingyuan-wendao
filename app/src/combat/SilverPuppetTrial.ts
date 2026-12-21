import {AdditiveBlending,BoxGeometry,CapsuleGeometry,DoubleSide,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,RingGeometry,SphereGeometry,TorusGeometry,Vector3,type Object3D} from 'three'
import type {Player} from '../types'
import {seeing} from './LowArts'
type Field={ground(x:number,z:number,y?:number):number;colliders:Parameters<typeof seeing>[2]['colliders']}
type Bolt={mesh:Mesh;to:Vector3;velocity:Vector3;age:number}
type Incoming={start:Vector3;goal:Vector3;age:number;strong:boolean;pressing:number}
const {atan2,sin,cos,min,max,PI,exp}=Math
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const u=v(0,1,0)
const c=(x:number)=>max(0,min(1,x))
const hard=(color:number,emissive=0)=>new MeshStandardMaterial({color,emissive,emissiveIntensity:.43,roughness:.44,metalness:.49})
const shine=(color:number,opacity=.84)=>new MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false,blending:AdditiveBlending,side:DoubleSide})
const fromYaw=(a:number)=>v(sin(a),0,-cos(a))
const boltShape=new OctahedronGeometry(1,0)
/** #1109 stone replacement; #1068 attack issues from the puppet;
 * #968 its silver shield forms a much larger separate shield. The small
 * fixtures and costs below are designed rehearsal terms, not canon stats. */
export class SilverPuppetTrial{
 readonly root=new Group()
 readonly puppet=new Group()
 readonly bow=new Group()
 readonly shield=new Group()
 readonly stone:Mesh<OctahedronGeometry,MeshStandardMaterial>
 readonly seal=new Group()
 readonly hand=new Group()
 readonly otherArm=new Group()
 readonly pulse:Mesh<OctahedronGeometry,MeshBasicMaterial>
 readonly portal:Vector3
 readonly stand:Vector3
 private mount:Group
 private outbound:Bolt[]=[]
 private inbound:Incoming|null=null
 private current=.09
 private spare=1
 private at=0
 private switching=0
 private shootAt=0
 private shadeUntil=0
 private blinkUntil=0
 private seenBolts=0
 private seenWard=0
 private bent=false
 private flex=0
 private readonly stonePosition=v(.084,1.105,-.169)
 private readonly parts:Mesh[]=[]
 private lastShot=-10
 constructor(scene:Object3D,private field:Field,private origin:Vector3,private note:(s:string)=>void,private sound:(s:string,n?:number)=>void){
  scene.add(this.root);this.root.add(this.puppet,this.seal,this.shield)
  this.stand=origin.clone().add(v(-2.26,0,-1.62));this.stand.y=field.ground(this.stand.x,this.stand.z,origin.y+.8)
  this.portal=origin.clone().add(v(-2.26,0,-7.28));this.portal.y=field.ground(this.portal.x,this.portal.z,origin.y+.8)
  const cloth=hard(0x3c545c),edge=hard(0x93a9af),shade=hard(0x303d49),face=hard(0x889ea3)
  const meshAt=(g:Object3D,geo:BoxGeometry|SphereGeometry|OctahedronGeometry|CapsuleGeometry,mat:MeshStandardMaterial,x:number,y:number,z:number)=>{
   const m=new Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;g.add(m);return m
  }
  this.puppet.position.copy(this.stand)
  meshAt(this.puppet,new BoxGeometry(.38,.44,.22),cloth,0,1.11,.0)
  const apron=meshAt(this.puppet,new OctahedronGeometry(1,0),cloth,0,.76,0);apron.scale.set(.243,.334,.157)
  const head=meshAt(this.puppet,new SphereGeometry(1,14,9),face,0,1.58,-.019);head.scale.set(.112,.147,.106)
  const top=meshAt(this.puppet,new OctahedronGeometry(1,1),shade,0,1.701,.003);top.scale.set(.127,.099,.137)
  for(const s of [-1,1]){
   meshAt(this.puppet,new BoxGeometry(.039,.012,.009),hard(0x658494,0x65b3c0),s*.041,1.591,-.119)
   meshAt(this.puppet,new CapsuleGeometry(.085,.464,4,8),edge,s*.105,.36,.013)
   meshAt(this.puppet,new BoxGeometry(.145,.119,.29),shade,s*.112,.093,-.052)
   const arm=s<0?this.hand:this.otherArm;arm.position.set(s*.262,1.26,.012)
   meshAt(arm,new CapsuleGeometry(.07,.366,4,9),cloth,0,-.235,0)
   meshAt(arm,new SphereGeometry(.06,9,7),face,0,-.448,-.031);this.puppet.add(arm)
  }
  this.mount=new Group();this.mount.position.copy(this.stonePosition);this.puppet.add(this.mount)
  const socket=new Mesh(new TorusGeometry(.083,.019,6,21),edge);socket.position.z=.010;this.mount.add(socket)
  this.stone=new Mesh(new OctahedronGeometry(.062,0),hard(0x58776b,0x55a77d));this.mount.add(this.stone)
  this.bow.position.set(0,-.475,-.055);this.hand.add(this.bow)
  for(let i=0;i<9;i++){
   const a=(i-4)*.236,m=new Mesh(new BoxGeometry(.044,.1,.05),hard(0xba6547,0x6b1f1b))
   m.position.set(0,.38*sin(a),-.39*cos(a)+.39);m.rotation.x=a;this.bow.add(m);this.parts.push(m)
  }
  this.bow.visible=false
  const membrane=new Mesh(new RingGeometry(0,.47,30,3),shine(0xb5c7cd,.11));this.shield.add(membrane)
  for(let i=0;i<3;i++){
   const shell=new Mesh(new RingGeometry(.58-.11*i,.64-.11*i,45),shine(0xcbdde1,.62-i*.12))
   shell.rotation.z=PI*i/23;this.shield.add(shell)
  }
  this.seal.position.copy(this.portal).add(v(0,1.28,0))
  const gem=new Mesh(new OctahedronGeometry(.25,0),shine(0x88bebf,.95))
  const track=new Mesh(new TorusGeometry(.36,.026,6,22),shine(0x7cb9b7,.77))
  this.seal.add(gem,track);this.parts.push(track)
  const block=new Mesh(new BoxGeometry(.53,.42,.47),cloth);block.position.copy(this.portal).y+=.21;this.root.add(block)
  this.pulse=new Mesh(boltShape,shine(0xa4c999,.97));this.pulse.scale.set(.122,.15,.23);this.root.add(this.pulse)
  this.pulse.visible=this.shield.visible=false
 }
 get energy(){return this.current}
 get cores(){return this.spare}
 get replacing(){return this.switching>0}
 get shots(){return this.seenBolts}
 get stops(){return this.seenWard}
 get shieldFlex(){return this.flex}
 get overpowered(){return this.bent}
 get activeShield(){return this.shadeUntil>this.at}
 get volleyActive(){return this.shootAt>0||this.outbound.length>0}
 get complete(){return this.seenBolts>=1&&this.seenWard>=1}
 get cue(){
  if(this.inbound?.pressing!==undefined&&this.inbound.pressing>=0)return '强绿光压出凹形，光盾撑不住这次压力'
  if(this.bent)return '元罡盾挡普通来光，遇强绿束受压不支 · F8 返回'
  if(this.inbound?.strong)return '强绿束将至 · Y 再试元罡盾'
  if(this.complete)return this.current>=.27?'两术完成 · 可再按 F 对照强绿束，仍耗同一灵石':'两术完成 · 灵石不足以再对照强束，F8 返回'
  if(this.replacing)return '翠石换入，傀儡灵光渐复'
  if(this.spare===1)return '走近傀儡按 F 换灵石；旧石不足以施术'
  if(this.volleyActive)return '傀儡自己张弓，火矢实际飞到同一片靶面'
  if(this.inbound)return '朝傀儡催 Y 元罡盾；等练器青芒真正触盾'
  if(this.seenBolts)return 'F 让练器向傀儡发光弹 · Y 催元罡盾'
  return '对准练习靶按 X 令傀儡催弓 · 待机只微耗'
 }
 get promptKey(){return this.bent||this.replacing||this.volleyActive||this.inbound&&this.inbound.pressing>=0?null:this.inbound?'Y':this.complete&&this.current<.27?null:this.spare||this.seenBolts?'F':'X'}
 private can(p:Player){return p.health>0&&p.mode==='ground'&&p.position.distanceTo(this.stand)<10.8}
 private eye(p:Player){return p.position.clone().addScaledVector(u,1.27)}
 private line(p:Player,yaw:number,t:Vector3){
  const e=this.eye(p),d=t.clone().sub(e)
  return d.length()<13&&d.normalize().dot(fromYaw(yaw))>=.80&&seeing(e,t,this.field)
 }
 interact(p:Player){
  if(!this.can(p)||this.bent||this.complete&&this.current<.27||this.replacing||this.inbound||this.volleyActive)return false
  if(this.spare===1){
   if(p.position.distanceTo(this.stand)>1.64){this.note('要走近傀儡，不能远处换石。');return false}
   this.spare=0;this.switching=this.at+.54;this.sound('censer-wake',.32);return true
  }
  const start=this.portal.clone().add(v(0,1.24,0)),end=this.stand.clone().add(v(0,1.19,0))
  if(!seeing(start,end,this.field))return false
  const strong=this.seenWard>0
  if(strong){this.shadeUntil=0;this.shield.visible=false;this.note('前一层演练盾已收，准备强束对照。')}
  this.inbound={start,goal:end,age:0,strong,pressing:-1}
  this.pulse.material.color.set(strong?0x6be28f:0xa4c999)
  this.pulse.scale.set(strong?.19:.122,strong?.19:.15,strong?.34:.23)
  this.pulse.visible=true;this.pulse.position.copy(start)
  return true
 }
 command(p:Player,yaw:number){
  if(!this.can(p)||this.complete||this.replacing||this.volleyActive||this.inbound||this.activeShield||this.current<.37)return false
  if(!this.line(p,yaw,this.seal.position)||!seeing(this.stand.clone().add(v(0,1.3,0)),this.seal.position,this.field))return false
  this.current-=.37;this.shootAt=this.at+.21;this.lastShot=this.at;this.sound('censer-wake',.24);return true
 }
 guard(p:Player){
  if(!this.can(p)||!this.inbound||this.activeShield||this.current<.27)return false
  this.current-=.27;this.shadeUntil=this.at+1.40;this.sound('three-flames-shield',.30);return true
 }
 clear(){
  for(const b of this.outbound)b.mesh.removeFromParent()
  this.outbound=[];this.shootAt=0;this.inbound=null;this.shadeUntil=0;this.shield.visible=this.pulse.visible=this.bow.visible=false
  this.switching=0;this.lastShot=-10;this.flex=0
  if(!this.spare&&this.current<.15){this.current=.09;this.spare=1;this.seenBolts=this.seenWard=0}
 }
 update(dt:number){
  this.at+=dt
  if(this.switching&&this.at>=this.switching){this.switching=0;this.current=1;this.note('翠色高阶灵石已换入。')}
  this.current=max(0,this.current-dt*(this.replacing?0:.0032))
  const turn=this.at*3.2
  this.seal.position.set(this.portal.x+.108*sin(turn),this.portal.y+1.28+.12*cos(turn*.72),this.portal.z)
  this.seal.rotation.y=.18*sin(turn)
  this.stone.rotation.y=this.at*(this.current>.18?.89:.12)
  this.stone.material.emissiveIntensity=.09+.85*this.current
  this.stone.scale.setScalar(this.replacing?.41+.48*sin(this.at*24)**2:1)
  const span=this.at-this.lastShot,drawing=span<.52,raise=drawing?c(span/.19):0
  this.hand.rotation.x=(this.hand.rotation.x+ (1.13*raise-this.hand.rotation.x)*min(1,dt*17))
  this.otherArm.rotation.z+=(this.activeShield?.82:-.03)*min(1,dt*12)-this.otherArm.rotation.z*min(1,dt*12)
  this.bow.visible=drawing
  for(const [i,b] of this.parts.slice(0,9).entries())b.rotation.x=(i-4)*(.236+.029*raise)
  if(this.shootAt&&this.at>=this.shootAt){
   const start=this.bow.getWorldPosition(v()),to=this.seal.position.clone();this.shootAt=0
   for(let i=0;i<3;i++){
    const from=start.clone().add(v((i-1)*.096,(i-1)*.075,.014*i))
    const m=new Mesh(boltShape,shine(i===1?0xffd477:0xf88041,.89))
    m.position.copy(from);m.scale.set(.045,.043,.205)
    const vel=to.clone().add(v((i-1)*.054,0,0)).sub(from).normalize().multiplyScalar(17.1)
    m.rotation.set(.2,-atan2(vel.x,-vel.z),.064*(i-1));this.outbound.push({mesh:m,to,velocity:vel,age:0});this.root.add(m)
   }
   this.sound('silver-bow',.32)
  }
  for(let i=this.outbound.length-1;i>=0;i--){
   const a=this.outbound[i],old=a.mesh.position.clone();a.age+=dt
   const cur=a.mesh.position.addScaledVector(a.velocity,dt)
   const hit=cur.distanceTo(this.seal.position)<.37
   if(hit&&seeing(old,cur,this.field)){
    if(this.at-this.blinkUntil>.01){this.seenBolts++;this.blinkUntil=this.at+.12;this.note('火矢由傀儡发出，实际触到练靶。')}
   }
   if(hit||a.age>1.14||!seeing(old,cur,this.field)){
    a.mesh.removeFromParent();(a.mesh.material as MeshBasicMaterial).dispose();this.outbound.splice(i,1)
   }
  }
  this.shield.visible=this.activeShield
  this.flex*=exp(-dt*6.5)
  if(this.shield.visible){
   this.shield.position.copy(this.stand).add(v(0,1.16,-.54))
   this.shield.scale.setScalar(.94+.054*sin(this.at*8))
   for(const [i,s] of this.shield.children.entries()){
    s.rotation.z=this.at*(i%2?1:-1)*1.98
    if(s instanceof Mesh){
     const a=s.geometry.getAttribute('position')
     for(let j=0;j<a.count;j++){
      const rr=Math.hypot(a.getX(j),a.getY(j))/.64
      a.setZ(j,max(0,1-rr**2)*this.flex*.44)
     }
     a.needsUpdate=true;s.geometry.computeBoundingSphere()
    }
   }
  }
  const d=this.inbound
  if(d){
   if(d.pressing>=0){
    d.pressing+=dt
    this.flex=c(d.pressing/.30)*.93
    this.pulse.position.copy(this.shield.position).add(v(0,.036,this.flex*.32))
    if(d.pressing>.34){
     this.bent=true;this.inbound=null;this.shadeUntil=0;this.pulse.visible=false;this.shield.visible=false
     this.note('强绿束在盾面压出凹形；试演停止，未把盾当作无敌。');this.sound('hit',.40)
    }
    return
   }
   d.age+=dt;const f=c(d.age/(d.strong?1.06:1.19)),old=this.pulse.position.clone()
   this.pulse.position.copy(d.start).lerp(d.goal,f)
   const cur=this.pulse.position
   if(this.activeShield&&old.z<=this.shield.position.z&&cur.z>=this.shield.position.z&&Math.abs(cur.y-this.shield.position.y)<.5){
    if(d.strong){d.pressing=0;this.sound('hit',.23)}
    else {this.seenWard++;this.inbound=null;this.sound('parry',.37);this.note('练器的光弹确实撞上银色光盾。')}
   }else if(f>=1){this.inbound=null;this.note('来光已到，没能在这次让元罡盾挡住。')}
   this.pulse.visible=!!this.inbound
  }
 }
}
