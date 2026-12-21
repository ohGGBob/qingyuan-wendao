import {MathUtils,Quaternion,Vector3,type Object3D} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import type {Counter} from '../story/HuanglongLightningRules'

type CuePhase='off'|'holding'|'warning'|'lash'|'recover'|'settling'|'ready'
export type ThunderBodyCue=Readonly<{
 stage:string;phase:CuePhase
 position:Readonly<Vector3>;velocity:Readonly<Vector3>
 side:-1|0|1;attempt:number;lastHit:number;flinch:number
 heat?:number;progress?:number;lean?:number
}>
type LightningPart=Pick<Counter,'stage'|'page'|'elapsed'|'clock'>
const {smootherstep:s,clamp}=MathUtils
const {abs,max,hypot}=Math
const axis=new Vector3(),rot=new Quaternion(),local=new Vector3(),back=new Quaternion()
const finite=(x:number)=>Number.isFinite(x)?x:0
const range=(x:number)=>clamp(finite(x),0,1)
const pulse=(x:number,a:number,b:number,c:number,d:number)=>s(x,a,b)*(1-s(x,c,d))

/** The existing VFX/pouch sampling point, on each rotating hand itself. */
export function thunderPalm(side:number,out:Vector3){
 return out.set(side<0?.023:-.023,-.059,0)
}

/** Rotation on the line that joins wrist centre and true palm centre.
 * Neither the anchor nor bone length changes, including with a scaled hand.
 * Call from the palm owner's freshly solved pose, before recording it. */
export function turnThunderWrist(hand:Object3D,side:number,radians:number){
 if(!Number.isFinite(radians)||abs(radians)<1e-10)return
 thunderPalm(side,axis).multiply(hand.scale)
 if(axis.lengthSq()<1e-12)return
 hand.quaternion.multiply(rot.setFromAxisAngle(axis.normalize(),radians))
}

export function thunderWristAngle(p:number,pressure:number,boost:number){
 if(!Number.isFinite(p+pressure+boost))return 0
 if(boost>=0){
  // An accented pronation at the second Q. It has released completely
  // before the right palm turns up to receive the actual pouch.
  return .208*pulse(boost,.012,.27,1.05,1.94)-.065*pulse(boost,1.09,1.43,1.56,2.03)
 }
 if(pressure>=0){
  // One visible wrist snap, then the counter-rotation as the web takes
  // force. There is no strike landing on Han or new damage signal.
  return -.245*pulse(pressure,.013,.15,.25,.52)+.117*pulse(pressure,.31,.54,.72,1.01)
       +.072*pulse(pressure,1.10,1.62,2.05,2.32)
 }
 if(p<0)return 0
 return .116*pulse(p,.09,.41,.74,1.13)
}

/** Body-only accompaniment for the two canon charges. Feed optional actual
 * movement from the preview, not a fabricated target or guessed input.
 * This layer touches no waist, shoulder, hands, root or resource counters. */
export function poseHuanglongThunderBody(hero:CharacterSculptor,q:LightningPart,cue?:ThunderBodyCue){
 const {stage,elapsed:t}=q
 if(!Number.isFinite(t)||t<0||q.page!==0||!['net','surge','flare'].includes(stage))return
 if(stage==='flare'&&t>=2.12)return
 const phase=cue?.stage===stage?cue.phase:'off'
 const returning=stage==='flare'&&t<.68&&cue?.stage===stage
 const lively=phase==='warning'||phase==='lash'||phase==='recover'||phase==='settling'||returning
 let side=0,fore=0,shift=0
 if(cue&&lively){
  local.set(finite(cue.velocity.x),0,finite(cue.velocity.z))
  hero.root.getWorldQuaternion(back)
  local.applyQuaternion(back.invert())
  const speed=hypot(local.x,local.z)
  shift=s(speed,.12,3.2)
  if(speed>.12){side=local.x/speed*shift;fore=-local.z/speed*shift}
 }
 let warn=0
 if(cue&&phase==='warning')warn=.46*s(range(cue.heat??cue.progress??.24),.18,.89)
 else if(cue&&phase==='lash'){
  // The director hands over the phase before updating its scalar on the
  // exact crossing frame. Keep the previous anticipation on that one frame.
  warn=cue.heat!==undefined&&cue.heat<.98?.46:.46*(1-s(range(cue.progress??0),.02,.93))
 }
 // Show the net jolt as follow-through, not a one-frame hit or HP event.
 const recoilAge=cue&&cue.lastHit>=0&&Number.isFinite(q.clock-cue.lastHit)?q.clock-cue.lastHit:0
 const recoilEase=phase==='recover'?s(recoilAge,.002,.069):1
 const cueTilt=cue?.stage===stage&&lively?range(cue.flinch)*recoilEase:0
 const first=stage==='surge'?pulse(t,.012,.19,.35,.83):0
 const screen=stage==='surge'?pulse(t,1.12,1.72,2.25,2.59):0
 const force=stage==='flare'?pulse(t,.029,.36,1.32,2.09):0
 const set=stage==='net'?pulse(t,.05,.38,.75,1.12):0
 const recoil=max(cueTilt,first)
 const strain=max(force,screen*.63)
 const ready=max(set,warn,screen*.71)
 const aim=(cue?.side??0)*warn*.14
 const tilt=phase==='warning'&&abs(side)<.05?aim:side*.11
 const parts=hero.parts
 parts.head.rotateX(-.118*recoil+.094*strain+.052*ready+.035*fore)
 parts.head.rotateZ(-tilt)
 parts.head.rotateY(.066*side)
 // Showing a new footing is not pinning the feet to the valley below.
 // The character is airborne: lead leg gathers, the other counterbalances.
 for(const {s:legSide,leg,knee,foot} of parts.legs){
  const ahead=legSide>0?1:-1
  const outer=legSide*side
  const tuck=.183*recoil+.112*strain+.104*ready+max(0,outer)*.24
  leg.rotateX(-.103*ready+ahead*(.082*strain+.108*recoil)+.134*fore-.095*outer)
  leg.rotateZ(ahead*(.10*ready+.083*strain+.047*recoil)+.24*side)
  knee.rotateX(-tuck)
  foot.rotateX(.07*ready+.132*recoil+.08*strain+.11*max(0,outer))
  foot.rotateZ(-.154*side+ahead*.058*strain)
 }
}
