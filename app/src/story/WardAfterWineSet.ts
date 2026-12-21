import {CylinderGeometry,Group,MathUtils,Mesh,MeshBasicMaterial,Scene,SphereGeometry,Vector3 as V} from 'three'
import {WineStage} from './WardWineStage'
import {WardWineMotion,wineChamber} from './WardWineMotion'
import type {AfterWineRules,WinePage} from './WardAfterWineRules'

const smooth=MathUtils.smoothstep
const pose=(x:number,y:number,z:number)=>new V(x,y,z)
const qian=pose(.891,1.230,.558),shen=pose(.042,1.25,-1.083),fan=pose(-.928,1.22,-.617)
const girl=pose(1.264,1.184,-.10),head=pose(1,1.211,-.497)
const cupPlace=pose(.138,.838,.656),snackPlace=pose(.018,.897,.592)
function prop(colour:number){return new MeshBasicMaterial({color:colour,toneMapped:false,fog:false})}
const waiterFacing=pose(-.128,1.42,1.046)
const cupOffset=pose(.041,.007,0)
const rear=pose(.04,1.323,2.78)
const broad=pose(.129,1.198,.102)
/** An independent stage. Rebuild the interrupted pose from the real serving
 * rig on load, without replaying or awarding the first chapter. */
export class AfterWineSet{
 readonly stage=new WineStage()
 readonly lady=this.stage.seatJinzhi()
 readonly frame=new Group()
 private readonly m=WardWineMotion.heldStill()
 private readonly still=WardWineMotion.heldStill()
 private readonly cup=new Mesh(new CylinderGeometry(.041,.024,.064,20),prop(0xf3e2b7))
 private readonly tea=new Mesh(new CylinderGeometry(.034,.034,.004,20),prop(0x814122))
 private readonly morsel=new Mesh(new SphereGeometry(.016,9,7),prop(0xd9853b))
 private readonly silver=new Mesh(new SphereGeometry(.032,12,8),prop(0xeeeece))
 private readonly shot={eye:new V(),focus:new V(),fov:42,blend:1,shot:'after-wine',allowReduced:true}
 private readonly dx=new V()
 constructor(scene:Scene){
  this.frame.position.set(1236,646,1004)
  this.frame.name='潇湘院 · 席间生疑'
  scene.add(this.frame);this.frame.add(this.stage.root)
  this.stage.root.add(this.cup,this.morsel,this.silver)
  this.cup.add(this.tea);this.tea.position.y=.031;this.silver.scale.set(1.54,.76,.9)
  this.frame.updateWorldMatrix(true,true)
 }
 draw(r:AfterWineRules){
  const m=this.m,b=this.still,t=r.age,page=r.page,s=this.stage
  s.root.visible=true
  const down=page==='lower'?smooth(t,.14,.92):1
  m.tilt=b.tilt*(1-down)
  const jug=m.jugs[1].copy(b.jugs[1]).lerp(this.dx.copy(b.jugs[0]).setX(.414),down)
  m.drinkHand.copy(jug);m.drinkHand.x-=wineChamber.jugGrip*Math.sin(m.tilt);m.drinkHand.y+=wineChamber.jugGrip*Math.cos(m.tilt)
  const mouth=waiterFacing
  const eating=page==='taste',past=['relax','silver','depart'].includes(page)
  const lift=eating?smooth(t,.16,.77)*(1-smooth(t,1.03,1.55)):0
  const nibble=eating?smooth(t,1.37,1.90)*(1-smooth(t,2.02,2.38)):0
  this.cup.position.copy(cupPlace).lerp(mouth,lift)
  this.cup.position.y+=.071*lift;this.cup.position.x+=.121*lift;this.cup.position.z-=.122*lift
  this.cup.rotation.x=.61*lift
  this.morsel.position.copy(snackPlace).lerp(this.dx.set(-.01,1.475,.92),nibble)
  this.morsel.visible=!past&&(!eating||t<1.924)
  const exit=page==='depart'?smooth(t,.19,2.11):0
  const bow=page==='switch'?.92*smooth(t,0,.47):page==='depart'?.71*(1-smooth(t,.12,.61)):eating?.5*lift+.41*nibble:0
  const steps=exit*5,step=Math.floor(steps),phase=steps-step
  for(let i=0;i<2;i++){
   const f=m.feet[i].copy(b.feet[i]),side=i?1:-1
   const walk=step===5?1:MathUtils.lerp(Math.max(0,step-Number((step+i)%2===0)),Math.min(5,step+Number((step+i)%2===0)),smooth(phase,0,1))/5
   f.z=MathUtils.lerp(f.z,i?3.44:3.26,walk)
   f.y=.063*Math.sin(phase*Math.PI)*Number((step+i)%2===0)
   m.palms[i].copy(b.palms[i]);m.palms[i].x+=side*.055*Math.sin(Math.PI*steps)
  }
  m.waist.copy(b.waist)
  m.waist.z=(m.feet[0].z+m.feet[1].z)*.5
  m.waist.x+=.034*Math.sin(steps*Math.PI)
  m.waist.y+=.018*Math.sin(steps*Math.PI)**2-.041*bow
  m.lean=m.bow=bow
  for(const hand of m.palms)hand.z+=m.waist.z-b.waist.z
  if(eating){
   const right=m.palms[1],left=m.palms[0]
   right.lerp(this.dx.copy(this.cup.position).add(cupOffset),smooth(t,0,.16)*(1-smooth(t,1.55,1.86)))
   left.lerp(this.dx.copy(this.morsel.position).add(this.dx2.set(-.031,.011,-.03)),smooth(t,1.08,1.37)*(1-smooth(t,2.06,2.38)))
  }
  const grant=page==='silver'?smooth(t,.17,.79):page==='depart'?1:0
  this.silver.visible=grant>0
  const receive=page==='silver'?smooth(t,0,.57):page==='depart'?1-smooth(t,0,.53):0
  if(receive)m.palms[1].lerp(this.dx.set(.198,1.12,.83+(m.waist.z-b.waist.z)),receive)
  this.silver.position.copy(head).lerp(m.palms[1],grant)
  this.silver.position.y+=.035+.15*4*grant*(1-grant)
  m.door=page==='depart'?1-smooth(t,2.08,2.53):1
  s.draw(m)
  const stand=page==='lower'?0:page==='ask'?smooth(t,0,.57):page==='relax'?1-smooth(t,0,.5):past?0:1
  // Arms and lower robe live in the seated parent mesh. Keep their
  // endpoints at the rising shoulders, without distorting the face.
  const stretch=1+.32*stand
  s.watcher.seat.scale.y=stretch
  s.watcher.head.position.y=(1.251+.34*stand)/stretch
  s.watcher.head.scale.y=1/stretch
  s.watcher.coat.position.y=(.537+.34*stand)/stretch
  s.watcher.coat.scale.y=(1+.043*stand)/stretch
  s.watcher.head.rotation.set(-.04,page==='verify'||page==='answer'?-.83:page==='fan'?.38:-.336,0)
  s.guest.head.rotation.y=page==='lower'?-1.05:.42
  s.port.head.rotation.y=page==='doubt'?.22:.98
  s.clerk.head.rotation.y=page==='fan'||page==='relax'?-.51:.19
  this.lady.head.rotation.y=page==='answer'?-.92:-.48
  this.lady.head.rotation.x=page==='answer'?-.106:0
  if(page==='switch')s.head.rotation.y=.04
  if(eating)s.head.rotation.y=0
  this.frame.updateWorldMatrix(true,true)
 }
 private readonly dx2=new V()
 camera(page:WinePage,aspect:number,steady:boolean){
  const n=1-smooth(aspect,.50,1.31),shot=this.shot
  let k='wide',fov=44,at=broad
  const eye=shot.eye
  if(steady){eye.set(-2.17,1.87,-.05);at=pose(.04,1.126,.187);fov=51}
  else switch(page){
   case 'lower':eye.set(.42,1.49,1.53);at=qian;fov=40;k='cup';break
   case 'ask':case 'verify':case 'shen':eye.set(-.34,1.53,.17);at=shen;k='shen';fov=42;break
   case 'switch':case 'taste':eye.set(-.66,1.492,-.29);at=waiterFacing;k='server';fov=45;break
   case 'answer':eye.set(.20,1.31,-.49);at=girl;k='lady';fov=42;break
   case 'doubt':case 'silver':eye.set(-.56,1.39,.19);at=head;k='host';fov=40;break
   case 'glance':eye.set(-.27,1.707,.85);at=pose(-.415,1.236,-.835);k='pair';fov=45;break
   case 'fan':case 'test':case 'relax':eye.set(.17,1.40,.025);at=fan;k='clerk';fov=39;break
   case 'depart':eye.set(-1.33,1.60,-.28);at=rear;k='door';fov=49;break
   default:eye.set(-2.08,1.68,.23)
  }
  shot.shot='after-wine-'+k
  shot.focus.copy(at)
  if(k==='shen')shot.focus.y+=.238
  if(k==='cup')shot.focus.y-=.086
  if(k==='server')shot.focus.y-=.138
  if(k==='host'&&page==='silver'){shot.focus.x-=.12;shot.focus.z+=.445}
  if(k==='door'){shot.focus.z-=.54;shot.focus.y-=.105}
  shot.focus.y-=n*.096
  shot.fov=fov+n*(k==='pair'||k==='wide'?37:24)
  this.stage.root.localToWorld(eye);this.stage.root.localToWorld(shot.focus)
  return shot
 }
 dispose(){
  this.stage.dispose();this.frame.removeFromParent()
  for(const a of [this.cup,this.tea,this.silver,this.morsel])a.material.dispose()
 }
}
