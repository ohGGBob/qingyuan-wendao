import {AdditiveBlending,Box3,BoxGeometry,BufferAttribute,BufferGeometry,CylinderGeometry,DoubleSide,Group,InstancedMesh,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,OctahedronGeometry,Ray,TorusGeometry,Vector3,type ColorRepresentation} from 'three'
import type {Collider,Player} from '../types'
type Field={ground(x:number,z:number,y?:number):number;colliders:Collider[]}
type Stage='packed'|'opening'|'docked'|'boarding'|'ride'|'landing'|'landed'|'stowing'|'done'
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const {sin,cos,PI,atan2,hypot,exp}=Math
const c=(n:number)=>Math.min(1,Math.max(0,n))
const ease=(n:number)=>{const a=c(n);return a*a*(3-2*a)}
const damp=(a:number,b:number,k:number,h:number)=>b+(a-b)*exp(-k*h)
const wrap=(a:number)=>atan2(sin(a),cos(a))
const ivory=new MeshStandardMaterial({color:0xe0eee6,roughness:.48,metalness:.21,emissive:0x878375,emissiveIntensity:.28,side:DoubleSide})
const inner=new MeshStandardMaterial({color:0xaabeb5,roughness:.83,metalness:.09,side:DoubleSide})
const lip=new MeshStandardMaterial({color:0x7a8573,metalness:.55,roughness:.43})
const glow=(co:ColorRepresentation,n:number)=>new MeshBasicMaterial({color:co,transparent:true,opacity:n,toneMapped:false,depthWrite:false,blending:AdditiveBlending,side:DoubleSide})
const mesh=(parent:Object3D,g:BufferGeometry,m:MeshStandardMaterial|MeshBasicMaterial,x=0,y=0,z=0)=>{const a=new Mesh(g,m);a.position.set(x,y,z);parent.add(a);return a}
const dims=[[.055,-.08,.24,-1.77],[.329,-.21,.123,-1.42],[.534,-.32,.095,-.85],[.585,-.348,.103,.01],[.534,-.29,.11,.78],[.366,-.20,.19,1.28],[.118,-.078,.27,1.55]]
function hull(){
 const group=new Group(),xyz:number[]=[],idx:number[]=[],N=11
 for(const [w,low,top,z] of dims)for(let j=0;j<N;j++){
  const t=-PI/2+j*PI/(N-1)
  xyz.push(w*sin(t),top+(low-top)*Math.pow(cos(t),.74),z)
 }
 for(let u=0;u<dims.length-1;u++)for(let j=0;j<N-1;j++){
  const i=u*N+j;idx.push(i,i+1,i+N,i+1,i+1+N,i+N)
 }
 const skin=new BufferGeometry();skin.setAttribute('position',new BufferAttribute(new Float32Array(xyz),3));skin.setIndex(idx);skin.computeVertexNormals()
 const sh=mesh(group,skin,ivory);sh.castShadow=true;sh.receiveShadow=true
 const deck=new BufferGeometry(),p:number[]=[],index:number[]=[]
 for(const [w,_y,top,z] of dims){p.push(-w*.94,top-.016,z,w*.94,top-.016,z)}
 for(let j=0;j<dims.length-1;j++){const i=j*2;index.push(i,i+2,i+1,i+1,i+2,i+3)}
 deck.setAttribute('position',new BufferAttribute(new Float32Array(p),3));deck.setIndex(index);deck.computeVertexNormals()
 const floor=mesh(group,deck,inner);floor.castShadow=true;floor.receiveShadow=true
 for(const s of [-1,1])for(let j=0;j<dims.length-1;j++){
  const [w,_y,y,z]=dims[j],[w1,_y1,y1,z1]=dims[j+1],a=v(w*s,y,z),b=v(w1*s,y1,z1),dir=b.clone().sub(a)
  const bar=mesh(group,new CylinderGeometry(.021,.026,dir.length()+.007,6),lip)
  bar.position.copy(a).lerp(b,.5);bar.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize())
 }
 for(let i=0;i<6;i++){
  const a=mesh(group,new BoxGeometry(.94-Math.abs(i-2.5)*.082,.018,.057),lip,0,.101-.003*Math.abs(i-2.4),(i-2.6)*.236)
  a.receiveShadow=true
 }
 const gem=mesh(group,new OctahedronGeometry(.114,1),glow(0xdbfaf2,.78),0,.274,-1.56);gem.scale.z=1.46
 return {group,gem}
}

/** Ch.332: white craft. Ch.375: heavier under the city flight ward; continuing
 * takes additional mana, but Han lands and bags the shrunken vessel to avoid
 * attention. Ch.383: audible, fast flight. The rehearsal geometry is not Kui Xing. */
export class WindSkiffTrial {
 readonly root=new Group()
 readonly ship=hull()
 readonly gate=new Group()
 readonly wake:InstancedMesh<OctahedronGeometry,MeshBasicMaterial>
 readonly center:Vector3
 private readonly ray=new Ray()
 private readonly padded=new Box3()
 private readonly hit=v()
 private readonly dir=v()
 private readonly candidate=v()
 private readonly old=v()
 private readonly seat=v()
 private readonly approach=v()
 private readonly pose=new Object3D()
 private readonly drift=v()
 private readonly wakePos:Vector3[]=Array.from({length:42},()=>v())
 private readonly birth=new Float32Array(42)
 private now=0
 private at=0
 private index=0
 private emit=0
 private phase:Stage='packed'
 private heading=0
 private heightGoal=0
 private raised=false
 private feel=false
 private seatUnder=false
 private boostUntil=0
 private holdUntil=0
 
 private counted=0
 private landedSpeed=0
 private roll=0
 constructor(scene:Object3D,private field:Field,origin:Vector3,private notify:(s:string)=>void,private sound:(key:string,amp?:number)=>void,private wardEnabled=true){
  this.center=origin.clone();scene.add(this.root);this.root.add(this.ship.group,this.gate)
  this.gate.visible=wardEnabled;this.gate.position.copy(origin).add(v(0,0,-8.9))
  for(const s of [-1,1]){
   const post=mesh(this.gate,new CylinderGeometry(.16,.23,1.18,8),inner,s*3.55,.55,0)
   post.castShadow=true
   mesh(this.gate,new OctahedronGeometry(.189,0),glow(0x98d8c6,.69),s*3.55,1.35,0)
  }
  for(let i=0;i<9;i++){
   const m=mesh(this.gate,new TorusGeometry(.097+(i%2)*.014,.013,4,22),glow(0x8dc7bf,.36),-.48*8+i*.96,.19,0)
   m.rotation.x=-PI/2
  }
  const pad=mesh(this.gate,new TorusGeometry(1.10,.026,6,48),glow(0xdecd9e,.52),.38,.039,-5.14);pad.rotation.x=-PI/2
  this.wake=new InstancedMesh(new OctahedronGeometry(1,0),glow(0xd5f9f3,.51),this.wakePos.length)
  this.wake.frustumCulled=false;this.wake.count=0;this.root.add(this.wake)
  this.birth.fill(-30)
  this.ship.group.visible=false
 }
 get state(){return this.phase}
 get piloting(){return ['boarding','ride','landing','landed'].includes(this.state)}
 get enteredWard(){return this.feel}
 get altitude(){return this.ship.group.position.y-this.deckBase(this.ship.group.position)}
 get burden(){return this.feel&&this.zone(this.ship.group.position)&&this.altitude>.22}
 get expended(){return this.counted}
 get pressedLanding(){return this.seatUnder}
 get landSpeed(){return this.landedSpeed}
 get complete(){return this.state==='done'}
 get boosting(){return this.now<this.boostUntil}
 get resisting(){return this.now<this.holdUntil&&this.burden}
 get cue(){
  if(this.state==='packed')return 'F 放出神风舟。此处只演白舟、禁空与收舟，不是魁星城整段。'
  if(this.state==='opening')return '白舟从掌中展开，等船身稳定。'
  if(this.state==='docked')return '靠近白舟按 F 登舟。'
  if(this.state==='boarding')return '脚落到舟板上，随后可操舟。'
  if(this.state==='ride'&&!this.raised)return 'E 起飞，方向键或左侧拖动操舟。'
  if(this.state==='ride'&&this.burden)return '舟身骤重。X 主动落下；E 可耗灵顶住，不是绝对禁飞。'
  if(this.state==='ride')return '用方向移动，Q 短催；过青标禁空线看舟重，再决定是否落地。'
  if(this.state==='landing')return '保持舟头平稳；贴地前不可收舟。'
  if(this.state==='landed')return this.feel&&this.seatUnder?'F 下舟缩回。主动避开了禁空之处的张扬。':'F 下舟收回；要体验禁空，可再起飞过青标。'
  if(this.state==='stowing')return '神风舟已落地，正在收成小舟。'
  return '已落地、收舟 · F8 返回。'
 }
 get promptKey(){
  if(this.state==='packed'||this.state==='docked'||this.state==='landed')return 'F'
  if(this.state==='ride')return !this.raised?'E':this.burden?'X':null
  return null
 }
 private deckBase(at:Vector3){return this.field.ground(at.x,at.z,this.center.y+2.8)+.356}
 get deckHeight(){return this.ship.group.position.y+.096}
 // Only the protagonist's planted-foot solver uses this surface; camera,
 // other characters, walls and normal WorldBuilder terrain are unchanged.
 poseGround(x:number,z:number,y?:number){
  const at=this.ship.group.position
  if(this.state==='landed'&&Math.hypot(x-at.x,z-at.z)<.88)return this.deckHeight
  return this.field.ground(x,z,y)
 }
 private zone(at:Vector3){return this.wardEnabled&&at.z<=this.center.z-8.9}
 interact(p:Player,yaw:number){
  if(p.health<=0)return false
  if(this.state==='packed'&&p.mode==='ground'){
   const where=p.position.clone().add(v(1.28*sin(yaw),0,-1.28*cos(yaw)))
   if(!this.clearHorizontal(p.position.clone().add(v(0,.7,0)),where.clone().add(v(0,.7,0))))return false
   this.phase='opening';this.at=this.now;this.heading=yaw
   this.ship.group.position.copy(where)
   this.ship.group.position.y=this.deckBase(where);this.ship.group.visible=true;this.ship.group.scale.setScalar(.085)
   this.sound('wind-skiff-open',.43);return true
  }
  if(this.state==='docked'&&p.mode==='ground'&&p.position.distanceTo(this.ship.group.position)<2.29){
   this.phase='boarding';this.at=this.now;this.approach.copy(p.position);this.seat.copy(this.ship.group.position).add(v(0,.011,0))
   p.velocity.set(0,0,0);p.mode='fly';return true
  }
  if(this.state==='landed'){
   this.phase='stowing';this.at=this.now
   this.seat.copy(p.position)
   this.approach.copy(this.seat).add(v(cos(this.heading)*.92,0,sin(this.heading)*.92))
   this.approach.y=this.deckBase(this.approach)-.356
   if(!this.clearHorizontal(this.seat.clone().add(v(0,.6,0)),this.approach.clone().add(v(0,.6,0))))this.approach.copy(this.seat).setY(this.deckBase(this.seat)-.356)
   p.mode='ground';p.velocity.set(0,0,0)
   this.sound('wind-skiff-stow',.42);return true
  }
  return false
 }
 takeoff(p:Player){
  if(this.state!=='landed'&&this.state!=='ride')return false
  if(this.zone(this.ship.group.position)){
   if(p.qi<6){
    if(this.state==='landed')this.notify('灵力不足，舟仍停稳。按 F 下舟收回。')
    return false
   }
   this.holdUntil=this.now+2.36
   this.heightGoal=Math.max(1.37,this.altitude)
  }else this.heightGoal=Math.min(4.1,Math.max(2.50,this.heightGoal+.76))
  // A rejected relaunch must leave the deck planted and F available.
  if(this.state==='landed'){this.phase='ride';this.drift.set(0,0,0)}
  p.mode='fly';this.raised=true
  return true
 }
 brake(){
  if(this.state!=='ride'||!this.raised)return false
  this.phase='landing';this.at=this.now;this.heightGoal=0;this.holdUntil=this.boostUntil=0
  this.seatUnder=this.zone(this.ship.group.position)&&this.feel
  return true
 }
 accelerate(){
  if(this.state!=='ride'||this.altitude<.45||this.burden||this.boosting)return false
  this.boostUntil=this.now+1.31;this.sound('wind-skiff-surge',.47);return true
 }
 pause(p:Player){
  this.drift.set(0,0,0);p.velocity.set(0,0,0);this.boostUntil=this.holdUntil=0
 }
 private clearHorizontal(a:Vector3,b:Vector3){
  this.dir.copy(b).sub(a)
  const length=this.dir.length();if(length<.001)return true
  this.ray.set(a,this.dir.multiplyScalar(1/length))
  for(const {box} of this.field.colliders){
   // Keep the hull and rider inside the available aisle; do not collide
   // against the walking surface the vessel already stands above.
   if(box.max.y<a.y-.43||box.min.y>a.y+1.15)continue
   this.padded.copy(box);this.padded.min.x-=.60;this.padded.max.x+=.60;this.padded.min.z-=.66;this.padded.max.z+=.66
   if(this.padded.containsPoint(b)||(!this.padded.containsPoint(a)&&this.ray.intersectBox(this.padded,this.hit)&&this.hit.distanceToSquared(a)<length*length))return false
  }
  return true
 }
 step(dt:number,p:Player,axes:readonly[number,number],yaw:number){
  this.now+=dt
  const age=this.now-this.at
  if(this.state==='opening'){
   this.ship.group.scale.setScalar(.085+.915*ease(age/.66))
   this.ship.group.rotation.y=-this.heading
   if(age>=.66){this.phase='docked';this.ship.group.scale.setScalar(1)}
   return false
  }
  if(this.state==='stowing'){
   p.position.copy(this.seat).lerp(this.approach,ease(age/.36));p.velocity.set(0,0,0)
   this.ship.group.scale.setScalar(1-.94*ease(age/.55))
   if(age>=.55){this.ship.group.visible=false;this.phase=this.seatUnder?'done':'packed';this.notify(this.complete?'飞舟已轻落并缩回。':'已收舟；若要对照禁空，可再出发。')}
   this.updateWake(dt);return true
  }
  if(this.state==='boarding'){
   p.position.copy(this.approach).lerp(this.seat,ease(age/.43));p.position.y+=.082*sin(PI*c(age/.43))
   p.yaw=wrap(p.yaw+wrap(this.heading-p.yaw)*c(dt*14));p.velocity.set(0,0,0)
   if(age>=.43){this.phase='ride';this.raised=false;this.heightGoal=0}
   return true
  }
  if(this.state==='landed'){p.velocity.set(0,0,0);return true}
  if(this.state!=='ride'&&this.state!=='landing'){this.updateWake(dt);return false}
  const at=this.ship.group.position
  this.old.copy(at)
  const landing=this.state==='landing',inside=this.zone(at)
  let gain=1
  if(inside&&this.raised){
   if(!this.feel){this.feel=true;this.sound('wind-skiff-ward',.57);this.notify('进入禁空法阵，舟重与阻力都在增加。')}
   if(this.resisting&&p.qi>.5){
    const x=Math.min(p.qi,dt*11.5);p.qi-=x;this.counted+=x;gain=.76
   }else gain=.31
  }
  const x=axes[0],z=axes[1],amount=Math.min(1,hypot(x,z))
  const speed=(this.boosting?16.7:9.8)*gain*(landing?.59:1)
  const wx=cos(yaw)*x+sin(yaw)*z,wz=sin(yaw)*x-cos(yaw)*z
  const accel=landing?4.9:this.raised?3.28:8.2
  this.drift.x=damp(this.drift.x,this.raised?wx*speed*amount:0,accel,dt)
  this.drift.z=damp(this.drift.z,this.raised?wz*speed*amount:0,accel,dt)
  if(amount>.085&&this.raised){const goal=atan2(wx,-wz);this.heading=wrap(this.heading+wrap(goal-this.heading)*(1-exp(-5.9*dt)))}
  if(this.raised){
   this.candidate.copy(at);this.candidate.x=Math.max(this.center.x-6.1,Math.min(this.center.x+6.1,at.x+this.drift.x*dt))
   if(this.clearHorizontal(at,this.candidate))at.x=this.candidate.x;else this.drift.x=0
   this.candidate.copy(at);this.candidate.z=Math.max(this.center.z-22.7,Math.min(this.center.z+4.2,at.z+this.drift.z*dt))
   if(this.clearHorizontal(at,this.candidate))at.z=this.candidate.z;else this.drift.z=0
  }
  const floor=this.deckBase(at),goal=landing?0:inside&&gain<.5?.43:this.heightGoal
  at.y=damp(at.y,floor+goal,landing?2.35:inside&&gain<.5?2.13:2.48,dt)
  at.y=Math.max(floor,at.y)
  const touching=landing&&at.y-floor<.052
  if(touching){
   this.landedSpeed=hypot(this.drift.x,this.drift.z);at.y=floor;p.mode='ground';this.phase='landed';this.drift.set(0,0,0)
   this.seatUnder=this.seatUnder||this.zone(at)&&this.feel
   this.sound('wind-skiff-touch',.43)
  }
  p.position.copy(at).add(v(0,touching?.096:.013,0))
  p.velocity.copy(at).sub(this.old).multiplyScalar(1/dt)
  p.yaw=wrap(p.yaw+wrap(this.heading-p.yaw)*(1-exp(-8*dt)))
  const side=this.drift.x*cos(this.heading)+this.drift.z*sin(this.heading)
  this.roll=damp(this.roll,Math.max(-.16,Math.min(.16,-side*.03)),6,dt)
  this.ship.group.rotation.set(landing?.032*Math.sin(Math.min(1,age)*PI):.036*sin(this.now*2.4)*(this.altitude>.21?1:0),-this.heading,this.roll,'YXZ')
  this.ship.gem.rotation.y=this.now*1.3
  this.updateWake(dt)
  return true
 }
 private updateWake(dt:number){
  this.emit+=dt
  const speed=hypot(this.drift.x,this.drift.z),origin=this.ship.group.position
  if(this.emit>.035&&this.altitude>.23&&speed>1&&this.state==='ride'){
   this.emit=0
   for(const s of [-1,1]){
    const i=this.index++%this.birth.length,t=this.now*9+i
    this.wakePos[i].copy(origin).add(v(-sin(this.heading)*1.23+s*cos(this.heading)*(.28+.07*sin(t)),-.12,cos(this.heading)*1.23+s*sin(this.heading)*.32))
    this.birth[i]=this.now
   }
  }
  let n=0
  for(let i=0;i<this.birth.length;i++){
   const a=this.now-this.birth[i]
   if(a>.72)continue
   this.pose.position.copy(this.wakePos[i]);this.pose.position.y+=a*.18
   this.pose.rotation.set(.085*sin(a*9),-this.heading,.2*cos(a*16+i))
   const fade=1-a/.72
   this.pose.scale.set(.027*fade,.037*fade,(.16+.33*a)*fade)
   this.pose.updateMatrix();this.wake.setMatrixAt(n++,this.pose.matrix)
  }
  this.wake.count=n;this.wake.instanceMatrix.needsUpdate=true
 }
}
