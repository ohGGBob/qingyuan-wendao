import {MathUtils, Vector3} from 'three'
import type {Group} from 'three'
import type {CharacterSculptor} from '../character/CharacterSculptor'
import type {WardHem} from '../character/WardVisitorTailoring'
import type {BargainDialogue,BargainRole} from './WardBargainRules'

type Sister='caihuan'|'fengwu'|'yuzhu'
type Stand={a:CharacterSculptor;group:Group;hem:WardHem}
type Lens={eye:Vector3;focus:Vector3;fov:number;shot:string;blend:number;allowReduced:boolean}
const ease=MathUtils.smoothstep
const {sin,cos}=Math
// XZ are relative to the actual west stair foot, not to the player's spawn.
// Begin on different treads; leave a gap in the centre for the run down.
const path:Record<Sister,[number,number,number,number]>={
 caihuan:[-.31,-1.09,-.95,.04],
 fengwu:[.32,-2.13,.02,-.71],
 yuzhu:[-.29,-2.94,1.04,-.55]
}
export function isSister(id:BargainRole):id is Sister{
 return id==='caihuan'||id==='fengwu'||id==='yuzhu'
}
const rise=(z:number)=>.195*Math.max(0,Math.ceil((-.86-z)/.39))

/** The same three actors as in the hall. No player motion or time-of-day edits.
 * Move around the player's actual stop rather than a fixed dummy centre. */
export function stageSister(id:Sister,{group:g,a,hem}:Stand,r:BargainDialogue|undefined,
 foot:Vector3,hero:Vector3,steady:boolean){
 const [x0,z0,xf,zf]=path[id],page=r?.page,t=r?.age??0
 let x=xf,z=zf,speed=0,cycle=0,yaw=0,leaving=false
 if(!r||page==='call'){
  const lag=id==='caihuan'?0:id==='fengwu'?.15:.25
  const q=!r?0:steady?1:ease(t,lag,1.61)
  x=MathUtils.lerp(x0,xf,q);z=MathUtils.lerp(z0,zf,q)
  speed=sin(Math.PI*q);cycle=q*(id==='caihuan'?6:10)
 }else if(page==='circle'&&id==='caihuan'&&!steady){
  const dx=xf+foot.x-hero.x,dz=zf+foot.z-hero.z
  const q=ease(t,.02,2.40),turn=Math.atan2(dx,dz)+2*Math.PI*q
  const radial=MathUtils.lerp(Math.hypot(dx,dz),.89,ease(q,0,.15)*(1-ease(q,.85,1)))
  x=hero.x-foot.x+sin(turn)*radial;z=hero.z-foot.z+cos(turn)*radial
  speed=sin(Math.PI*q)**.5;cycle=q*24
 }else if((page==='look'&&id!=='yuzhu')||page==='uncertain'){
  const lag=id==='fengwu'?0:id==='caihuan'?.18:.25
  const q=steady?1:ease((page==='uncertain'&&id!=='yuzhu'?1.31:0)+t,lag,id==='yuzhu'?1.65:2.78)
  x=MathUtils.lerp(xf,id==='caihuan'?-.46:id==='yuzhu'?.39:.27,ease(q,0,.45))
  z=MathUtils.lerp(zf,id==='fengwu'?-5.34:id==='yuzhu'?-2.84:-4.31,q)
  speed=sin(Math.PI*q);cycle=q*19;leaving=true
 }
 const h=rise(z)
 g.position.set(foot.x+x,foot.y+h+.022*speed*sin(cycle)**2,foot.z+z)
 yaw=Math.atan2(hero.x-g.position.x,hero.z-g.position.z)
 if(leaving)yaw+=(Math.PI-yaw)*(steady?1:ease(t,0,.47))
 if(page==='uncertain'&&id!=='yuzhu')yaw=Math.PI
 if(page==='hush'&&id==='fengwu')yaw-=.55
 if(page==='look'&&id==='yuzhu')yaw-=.19
 g.rotation.y=yaw
 const step=sin(cycle)*speed
 a.parts.chest.rotation.y+=.054*step
 a.parts.chest.rotation.z+=.026*step
 for(const {s,arm} of a.parts.arms)arm.rotation.x+=.22*step*s
 for(const {s,leg,knee,foot:shoe} of a.parts.legs){
  leg.rotation.x=.35*step*s
  knee.rotation.x=-.55*Math.max(0,-step*s)
  shoe.rotation.x=-.26*step*s
 }
 hem.update(a.root.scale.y*.948,0,step,speed)
 if(page==='bow'&&id!=='yuzhu'){
  const delay=id==='caihuan'?.21:0
  const bow=steady?.42:ease(t,delay,.65+delay)*(1-ease(t,.7+delay,1.25+delay))
  a.parts.chest.rotation.x+=.20*bow
  a.parts.head.rotation.x+=.12*bow
  a.followLid(.61*bow)
 }else if(page==='look'&&id==='yuzhu'){
  const settle=steady?1:ease(t,.06,.54)
  a.parts.head.rotation.y+=.19*settle
  a.parts.head.rotation.z-=.077*settle
  a.setEyeLead(.11*settle,.03)
 }else if(page==='request'&&id==='fengwu'){
  const hesitate=steady?.4:ease(t,.01,.46)*(1-ease(t,.46,.97))
  a.parts.head.rotation.x+=.104*hesitate
  a.followLid(.36*hesitate)
 }
}

/** The garden insert looks back at the original medicinal beds, not a skybox.
 * Portrait mode keeps the vertical centre below the faces, clear of the text. */
export function frameFengwu(r:BargainDialogue,s:Lens,actors:Record<Sister,Stand>,offset:Vector3,at:Vector3,tall:boolean,steady:boolean){
 const shot=steady?'stairs':r.current.shot
 const {eye,focus}=s
 s.shot='fengwu-'+shot
 if(shot==='herbs'){
  eye.set(-3.56,.89,-5.58).add(offset)
  focus.set(-4.78,.34,-6.31).add(offset)
  s.fov=tall?65:40
 }else if(shot==='circle'){
  eye.copy(at).add(new Vector3(-1.35,3.68,2.64))
  focus.copy(at).add(new Vector3(.10,tall?.82:.94,-.63))
  s.fov=tall?77:54
 }else if(shot==='caihuan'||shot==='fengwu'||shot==='yuzhu'){
  const subject=actors[shot]
  subject.a.headPoint(focus)
  const side=shot==='caihuan'?.5:shot==='yuzhu'?-.46:-.26
  eye.copy(focus).add(new Vector3(side,.09,1.13))
  focus.y-=tall?.20:.14
  if(!tall)focus.x+=.11
  s.fov=tall?56:38
 }else{
  eye.set(-10.02,tall?1.87:1.74,-28.74).add(offset)
  focus.set(-9.08,tall?1.04:1.21,-32.17).add(offset)
  if(r.page==='uncertain'){eye.y+=.55;focus.y+=.55;focus.z-=1.8}
  s.fov=tall?83:50
 }
 return s
}
