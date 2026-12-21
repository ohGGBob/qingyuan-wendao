import {AdditiveBlending,Box3,BoxGeometry,BufferAttribute,BufferGeometry,CylinderGeometry,DoubleSide,Group,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,PointLight,TorusGeometry,Vector3,type ColorRepresentation,type Object3D} from 'three'
import type {Player} from '../types'
import {seeing,makeTrialFigure} from './LowArts'
type Field={colliders:{box:Box3;climbable?:boolean}[];ground(x:number,z:number,y?:number):number}
type State='idle'|'low'|'flicker'|'spent'|'mid'|'ready'|'cross'|'recover'|'arrived'|'lit'|'seal'|'done'
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const {sin,cos,PI,exp}=Math
const c=(n:number)=>Math.min(1,Math.max(0,n))
const glow=(co:ColorRepresentation,opacity:number)=>new MeshBasicMaterial({color:co,opacity,transparent:true,toneMapped:false,depthWrite:false,blending:AdditiveBlending,side:DoubleSide})
const shale=new MeshStandardMaterial({color:0x39434c,roughness:.93,metalness:.04,emissive:0x12151d,emissiveIntensity:.30})
const sealStone=new MeshStandardMaterial({color:0x64717d,roughness:.75,metalness:.10})
const ringStone=new MeshStandardMaterial({color:0x8a775a,roughness:.8,metalness:.25})
function add<G extends BufferGeometry,M extends MeshBasicMaterial|MeshStandardMaterial>(parent:Object3D,geo:G,mat:M,position:Vector3){
 const m=new Mesh(geo,mat);m.position.copy(position);parent.add(m);return m
}
const signs=new OctahedronGeometry(1,0)
function runes(col:ColorRepresentation,radius:number){
 const positions:number[]=[]
 for(let i=0;i<36;i++){
  const a=i*PI/18,f=(i%3===0?1.28:1),r=radius
  const a0=a-.032,a1=a+.038
  positions.push(r*cos(a0),.02,r*sin(a0),(r-.168*f)*cos(a),.02,(r-.168*f)*sin(a))
  positions.push((r-.168*f)*cos(a),.02,(r-.168*f)*sin(a),(r+.071)*cos(a1),.02,(r+.071)*sin(a1))
  if(i%4===0){const a2=a+.137;positions.push(.8*r*cos(a),.02,.8*r*sin(a),.59*r*cos(a2),.02,.59*r*sin(a2))}
 }
 const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(new Float32Array(positions),3))
 return new LineSegments(g,new LineBasicMaterial({color:col,transparent:true,opacity:.35,depthWrite:false,toneMapped:false,blending:AdditiveBlending}))
}
function plinth(scene:Object3D,origin:Vector3,receiving=false){
 const root=new Group();root.position.copy(origin);scene.add(root)
 const stone=add(root,new CylinderGeometry(2.35,2.42,.085,20),receiving?shale:sealStone,v(0,.037,0));stone.receiveShadow=true
 const rings=[]
 for(const r of [.49,1.27,1.98]){
  const ring=add(root,new TorusGeometry(r,r===1.98?.020:.011,5,64),glow(0xf1b96e,.31),v(0,.092,0))
  ring.rotation.x=-PI/2;rings.push(ring)
 }
 const arc=runes(0xe3ac64,1.90);arc.position.y=.094;root.add(arc)
 const nodes=[v(-1.28,.122,-1.14),v(1.28,.122,-1.14),v(1.28,.122,1.14),v(-1.28,.122,1.14)]
 const sockets=nodes.map((n,i)=>{
  const group=new Group();group.position.copy(n);root.add(group)
  const lower=add(group,new BoxGeometry(.46,.21,.45),ringStone,v(0,.08,0));lower.castShadow=true
  const gem=add(group,signs,glow(0xc69f5b,0),v(0,.26,0));gem.scale.set(.138,.223,.16)
  const ring=add(group,new TorusGeometry(.18,.015,4,24),glow(i%2===0?0xf7d29c:0xe0b781,.24),v(0,.191,0));ring.rotation.x=-PI/2
  const corner=add(group,new BoxGeometry(.13,.043,.29),sealStone,v(.12,.18,.10));corner.rotation.y=PI*.17
  return {group,gem,ring,lower,corner,quality:0}
 })
 return {root,stone,arc,rings,sockets}
}
/** #363 tests the restored arrays with low-grade stones and replaces the
 * exhausted stones with mid grade. #364 shows the Great Teleport Token
 * raising pale-green protection, draining spirit power, and Qu Hun breaking
 * the receiving array after arrival. Two rehearsal platforms only. */
export class TransitSealTrial{
 readonly root=new Group()
 readonly near:ReturnType<typeof plinth>
 readonly far:ReturnType<typeof plinth>
 readonly partner:Group
 readonly shadowHall=new Group()
 readonly haze:Mesh<CylinderGeometry,MeshBasicMaterial>
 readonly guard:Mesh<TorusGeometry,MeshBasicMaterial>
 readonly sealCard:Mesh
 private readonly splinters:Mesh[]=[]
 private readonly blade:Mesh
 private readonly star:Mesh<OctahedronGeometry,MeshBasicMaterial>
 private readonly lantern=new PointLight(0xc2e5fb,0,8,1.8)
 private readonly origin:Vector3
 private readonly finish:Vector3
 private readonly tmp=v()
 private readonly footFrom=v()
 private readonly swordFrom=v()
 private readonly bladeTip=v()
 private readonly swordAim=v()
 private readonly up=v(0,1,0)
 private stepValue:State='idle'
 private at=0
 private start=0
 private latest=0
 private exact=0
 private baseQi=0
 private spent=0
 private held=false
 private moved=false
 private checked=false
 private broken=false
 private guardVal=0
 constructor(scene:Object3D,private field:Field,origin:Vector3,private palm:Object3D,private notify:(s:string)=>void,private sound:(key:string,volume?:number)=>void){
  this.origin=origin.clone().add(v(0,0,-4.78));this.origin.y=this.field.ground(this.origin.x,this.origin.z,origin.y+1)
  this.finish=origin.clone().add(v(13.24,0,-9.48));this.finish.y=this.field.ground(this.finish.x,this.finish.z,origin.y+1)
  scene.add(this.root);this.near=plinth(this.root,this.origin);this.far=plinth(this.root,this.finish,true)
  this.shadowHall.position.copy(this.finish);this.root.add(this.shadowHall)
  for(const [size,at] of [[v(5.28,.21,4.92),v(0,3.14,0)],[v(.23,3.10,4.97),v(-2.54,1.51,0)],[v(5.19,3.10,.22),v(0,1.51,-2.43)],[v(.21,3.10,4.97),v(2.56,1.51,0)]]){
   add(this.shadowHall,new BoxGeometry(size.x,size.y,size.z),shale,at)
   this.field.colliders.push({box:new Box3().setFromCenterAndSize(this.finish.clone().add(at),size),climbable:false})
  }
  for(let i=0;i<3;i++){add(this.shadowHall,new BoxGeometry(.65,2.87,.187),shale,v(-1.95+1.95*i,1.41,-2.30))}
  this.partner=makeTrialFigure(0x485459);this.root.add(this.partner)
  this.partner.position.copy(this.finish).add(v(.84,0,-.40));this.partner.visible=false
  this.blade=add(this.partner,new BoxGeometry(.105,1.02,.037),new MeshStandardMaterial({color:0xc1d4d6,metalness:.63,roughness:.38}),v(.29,.86,.14))
  this.blade.rotation.z=-.27;this.blade.visible=false
  this.haze=new Mesh(new CylinderGeometry(2.0,2.1,2.65,34,1,true),glow(0xf5b64b,0));this.root.add(this.haze)
  this.guard=new Mesh(new TorusGeometry(.48,.043,5,48),glow(0x59ebaf,.0));this.root.add(this.guard);this.guard.rotation.x=PI/2
  this.sealCard=add(this.root,new BoxGeometry(.074,.146,.015),glow(0x67cdaa,.91),v());this.sealCard.visible=false
  this.star=add(this.root,signs,glow(0xcce5ff,.89),v());this.star.visible=false
  this.lantern.position.copy(this.finish).add(v(.43,1.37,.24));this.root.add(this.lantern)
  for(let i=0;i<9;i++){const m=add(this.far.root,signs,sealStone,v());m.scale.set(.065,.086,.115);m.visible=false;this.splinters.push(m)}
  this.haze.visible=this.guard.visible=false
 }
 get state(){return this.stepValue}
 get installed(){return this.near.sockets.filter(x=>x.quality>0).length}
 get grade(){return this.near.sockets.map(x=>x.quality)}
 get token(){return this.held}
 get relocated(){return this.moved}
 get powerSpent(){return this.spent}
 get protectedBySeal(){return this.guardVal>0}
 get brokenCorner(){return this.broken}
 get complete(){return this.state==='done'}
 get lockedMovement(){return this.state==='cross'||this.state==='recover'}
 get startPoint(){return this.origin.clone()}
 get endPoint(){return this.finish.clone()}
 get cue(){
  if(this.state==='idle')return '走近石台按 F，试验已修复的古传送阵。'
  if(this.state==='low'||this.state==='mid')return '朝最近亮槽按 F 一一放入'+(this.state==='low'?'低阶灵石':'中阶灵石')+' · '+this.installed+'/4'
  if(this.state==='flicker')return '低阶石只让黄光一闪。还不能判断对面的阵已经毁损。'
  if(this.state==='spent')return this.checked?'X 换中阶灵石到备料袋，再按 F 逐槽装好。':'在任一槽边按 F，查看耗空的低阶灵石。'
  if(this.state==='ready')return !this.held?'Q 持大挪移令后站到台心，才能 X 传送。':'站在台心按 X，两端连通；令牌会消耗少量演练灵力。'
  if(this.state==='cross')return '黄光传送 · 大挪移令青芒抵住压力'
  if(this.state==='recover')return '已经抵达对面的暗屋，先稳住再走。'
  if(this.state==='arrived')return 'F 取月光石，照亮接收阵和曲魂。'
  if(this.state==='lit')return 'X 请曲魂斩断接收阵的一角，不再向原端传回。'
  if(this.state==='seal')return '曲魂实际落剑，接收角失去灵光。'
  return '接收端已断，结束演练 · F8 返回'
 }
 get promptKey(){
  if(['idle','low','mid','arrived'].includes(this.state))return 'F'
  if(this.state==='spent')return this.checked?'X':'F'
  if(this.state==='ready')return this.held?'X':'Q'
  if(this.state==='lit')return 'X'
  return null
 }
 private distance(a:Vector3,b:Vector3){return Math.hypot(a.x-b.x,a.z-b.z)}
 private grounded(p:Player){return p.health>0&&p.mode==='ground'}
 private slot(p:Player,required:number){
  return this.near.sockets.map(s=>({s,d:this.distance(s.group.getWorldPosition(this.tmp),p.position)}))
    .filter(x=>x.s.quality===required&&x.d<1.37).sort((a,b)=>a.d-b.d)[0]?.s
 }
 private paintSlot(s:ReturnType<typeof plinth>['sockets'][0],n:number){
  s.quality=n;s.gem.material.color.setHex(n===2?0xf8c471:n===-1?0x948b80:0xcc9e5c)
  s.gem.material.opacity=n===2?.94:n===-1?.24:n===1?.60:.0
  s.ring.material.opacity=n>0?.58:.27
 }
 interact(p:Player){
  if(!this.grounded(p))return false
  if(this.state==='idle'){
   if(this.distance(p.position,this.origin)>3.0)return false
   this.stepValue='low';return true
  }
  if(this.state==='low'||this.state==='mid'){
   const s=this.slot(p,this.state==='low'?0:-1)
   if(!s)return false
   this.latest=this.at;this.paintSlot(s,this.state==='low'?1:2);this.sound('transit-inlay',.45)
   if(this.installed===4){
    this.start=this.at
    if(this.state==='low'){this.stepValue='flicker';this.sound('transit-flicker',.39)}
    else {this.stepValue='ready';this.sound('transit-link',.46);this.notify('中阶石能稳住阵纹。站到台心前，别忘了大挪移令。')}
   }
   return true
  }
  if(this.state==='spent'&&!this.checked){
   const s=this.slot(p,-1);if(!s)return false
   this.checked=true
   this.notify('低阶灵石已发白、灵气耗空；可以换中阶石，不用先下结论说对阵失效。')
   return true
  }
  if(this.state==='arrived'&&this.distance(p.position,this.finish)<=2.4){
   this.stepValue='lit';this.start=this.at;this.star.visible=true;this.lantern.intensity=4.0
   this.sound('transit-moon',.40);return true
  }
  return false
 }
 prepareToken(p:Player){
  if(this.state!=='ready'||!this.grounded(p)||this.distance(p.position,this.origin)>3.08)return false
  this.held=!this.held;this.sealCard.visible=this.held;return true
 }
 action(p:Player){
  if(!this.grounded(p))return false
  if(this.state==='spent'&&this.checked&&this.distance(p.position,this.origin)<=3.0){this.stepValue='mid';return true}
  if(this.state==='ready'){
   if(!this.held||!this.far.root.visible||p.qi<22||this.distance(p.position,this.origin)>.76||!seeing(this.origin.clone().add(v(0,.8,0)),p.position.clone().add(v(0,.8,0)),this.field))return false
   this.stepValue='cross';this.start=this.at;this.baseQi=p.qi;p.velocity.set(0,0,0)
   this.sound('transit-link',.63);return true
  }
  if(this.state==='lit'&&this.distance(p.position,this.finish)<=2.45){
   this.stepValue='seal';this.start=this.at;this.footFrom.copy(this.partner.position);this.blade.visible=true;return true
  }
  return false
 }
 freeze(p:Player){if(!this.lockedMovement)return false;p.velocity.set(0,0,0);return true}
 tick(dt:number,p:Player){
  this.at+=dt
  const age=this.at-this.start
  if(this.state==='flicker'&&age>.69){
   for(const s of this.near.sockets)this.paintSlot(s,-1)
   this.stepValue='spent';this.start=this.at
  }
  let f=0,g=0
  if(this.state==='flicker')f=.91*sin(PI*c(age/.69))**5
  else if(this.state==='ready')f=.24+.09*sin(this.at*2.2)
  else if(this.state==='cross'){
   f=.94*c(age/.27)
   g=c((age-.08)/.29)*(1-c((age-.86)/.27))
   this.spent=20*c((age-.10)/.84);p.qi=this.baseQi-this.spent
   if(!this.moved&&age>=.87){
    this.moved=true;p.position.copy(this.finish);p.velocity.set(0,0,0)
    this.partner.visible=true
    this.sound('transit-arrive',.61)
   }
   if(age>1.12){this.stepValue='recover';this.start=this.at;this.held=false}
  }else if(this.state==='recover'){
   f=.68*(1-c(age/.78));g=.63*(1-c(age/.55))
   if(age>.85){this.stepValue='arrived';this.start=this.at}
  }
  if(this.state==='seal'){
   const j=this.far.sockets[0],joint=j.group.getWorldPosition(v()).add(v(0,.21,0))
   const walk=c(age/.57),stop=joint.clone().add(v(.71,0,.54)).setY(this.finish.y)
   this.partner.position.copy(this.footFrom).lerp(stop,walk*walk*(3-2*walk))
   this.partner.rotation.y=Math.atan2(joint.x-stop.x,joint.z-stop.z)
   const origin=this.partner.localToWorld(v(.248,.89,.019))
   const f=c((age-.58)/.49)
   // First approach, then a real tip path; the recording never claims a
   // hit while the sword is still a metre away from the receive socket.
   this.swordFrom.copy(origin).add(v(-.20,.91,.08))
   this.bladeTip.copy(this.swordFrom).lerp(joint,f*f)
   this.bladeTip.y+=.35*sin(f*PI)
   this.swordAim.copy(this.bladeTip).sub(origin).normalize()
   this.blade.position.copy(this.partner.worldToLocal(this.bladeTip.clone().addScaledVector(this.swordAim,-.51)))
   this.swordAim.transformDirection(this.partner.matrixWorld.clone().invert())
   this.blade.quaternion.setFromUnitVectors(this.up,this.swordAim)
   if(!this.broken&&f>.76&&this.bladeTip.distanceToSquared(joint)<.17**2){
    this.broken=true;this.exact=this.at;this.paintSlot(j,-1);j.lower.rotation.z=.34;j.corner.position.y=.11
    this.star.material.color.setHex(0xbbddf9);this.sound('transit-break',.54)
   }
   if(age>1.48&&this.broken){this.stepValue='done';this.start=this.at;this.blade.visible=false}
  }
  this.splinters.forEach((m,i)=>{
   const h=this.at-this.exact;m.visible=this.broken&&h<.62
   if(m.visible)m.position.set(-1.25+.47*h*cos(i*2.4),.37+(.65+sin(i*1.4))*h-1.49*h*h,-1.13+.52*h*sin(i*2.4))
  })
  this.guardVal=g
  this.haze.visible=f>.02;this.guard.visible=g>.03
  if(this.haze.visible){
   this.haze.position.copy(this.moved?this.finish:this.origin).add(v(0,1.3,0))
   this.haze.material.opacity=f*.26
   this.haze.scale.setScalar(.91+.10*sin(this.at*13))
  }
  if(this.guard.visible){
   this.guard.position.copy(this.palm.getWorldPosition(v())).lerp(p.position.clone().add(v(0,1.27,0)),.61)
   this.guard.rotation.set(1.3+sin(this.at*9)*.11,this.at*2.13,.12)
   this.guard.material.opacity=.98*g
  }
  this.sealCard.visible=this.held
  if(this.held){this.sealCard.position.copy(this.palm.getWorldPosition(v()));this.sealCard.rotation.set(this.at*.21,this.at,0)}
  if(this.star.visible){this.star.position.copy(this.palm.getWorldPosition(v())).add(v(0,.06,0));this.star.scale.setScalar(.105+.018*sin(this.at*2))}
  const drum=this.at-this.latest
  const light=this.state==='ready'||this.state==='cross'?f+.28:Math.max(.23+f,.23+(1-c(drum/.32))*.24)
  this.near.arc.material.opacity=light
  this.far.arc.material.opacity=this.broken?.07:this.moved?.34+f:.09
  for(const r of this.near.rings)r.material.opacity=light*.77
  for(const r of this.far.rings)r.material.opacity=this.broken?.065:this.moved?.41*f+.23:.11
  this.near.sockets.forEach((m,i)=>{
   m.gem.rotation.y=this.at*(.51+.03*i)
   // An empty socket is the next actionable thing, so it—not a finished
   // inlay—gets the pulse. Spent stones stay white rather than turning off.
   const open=this.state==='low'&&m.quality===0||this.state==='mid'&&m.quality===-1
   m.ring.material.color.setHex(open?0xf6deab:0xd09b60)
   m.ring.material.opacity=open?.58+.22*sin(this.at*4.6+i*.31):m.quality>0?.30:.21
  })
 }
}
