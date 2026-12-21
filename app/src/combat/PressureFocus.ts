import {Vector3} from 'three'
import type {MentalRealm} from './MentalArts'
import type {PressureReaction} from './PressureField'

/**
 * User-requested projected-sense pressure, not a claim about novel range.
 * Lease one live subject by opaque id. No hit points, actor physics, aggro,
 * inventory, save, nearest-enemy or normal visibility writes.
 */
export type PressureFocusState='press-down'|'step-back'|'startled'|'resisted'|'warded'|'lost'|'busy'|'invalid'
export type PressureFocusResult=Readonly<{ok:boolean;text:string;state:PressureFocusState}>
/** Optional gesture sink on a live, idle scene actor. A null sample means
 * release immediately; this is neither a second timer nor a health effect. */
export type SurveyPose=(sample:Pick<PressureFocusSample,'down'|'flinch'|'level'>|null)=>void
export type SurveySignature='机关'|'妖异'|'未明'
export interface PressureFocusTarget{
 readonly signature?:SurveySignature
 readonly id:string
 readonly at:Vector3
 readonly realm:MentalRealm
 readonly seal?:'screening'
 readonly favored?:boolean
 readonly live?:boolean
 /** Mechanical or unclassified bodies need not have a human cultivation rank. */
 readonly resists?:boolean
 readonly height?:number
 /** A respawned actor sharing an id is not the same selected target. */
 readonly identity?:object
 readonly surveyPose?:SurveyPose
 /** Private render handle, never included in a marker. */
 readonly surveyVisual?:{visible:boolean}
}
export interface PressureFocusMarker{
 readonly signature?:SurveySignature
 readonly id:string
 readonly at:Vector3
 readonly kind:'open'|'ward'
 readonly height?:number
 readonly pressureable:boolean
 readonly stamp?:symbol
 readonly reaction?:string
}
type Caster=Readonly<{position:Vector3;health:number;mode:string}>
type Outcome='press-down'|'step-back'|'startled'|'resisted'
const response=(t:PressureFocusTarget):Outcome=>t.resists||t.realm==='元婴'?'resisted':t.favored?'step-back':t.realm==='结丹'?'startled':'press-down'
type FocusPhase='coupling'|'bearing'|'releasing'
export interface PressureFocusSample extends PressureReaction{
 readonly id:string
 readonly at:Vector3
 readonly state:Outcome
 readonly phase:FocusPhase
 readonly level:number
 readonly brace:number
}
const states:Record<PressureFocusState,PressureFocusResult>={
 'press-down':{ok:true,state:'press-down',text:'威压落定 · 目标伏地，不能开口'},
 'step-back':{ok:true,state:'step-back',text:'留势 · 同行者只受惊退步'},
 startled:{ok:true,state:'startled',text:'威压触及 · 目标顿住，仍能行动'},
 resisted:{ok:false,state:'resisted',text:'目标抗住 · 未受压制'},
 warded:{ok:false,state:'warded',text:'禁制隔开 · 威压未落到目标'},
 lost:{ok:false,state:'lost',text:'失去目标 · 未转向他人'},
 busy:{ok:false,state:'busy',text:'此道威压尚未散去'},
 invalid:{ok:false,state:'invalid',text:'此刻不能借神识施压'},
}
const markers:Record<Outcome,string>={
 'press-down':'伏地', 'step-back':'退步', startled:'止言', resisted:'抗住',
}
const finite=(v:Vector3)=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z)
const clamp=(n:number)=>Math.min(1,Math.max(0,n))
const smooth=(n:number)=>{const x=clamp(n);return x*x*(3-2*x)}
const end=1.47,release=1.03
const valid=(p:Caster)=>Number.isFinite(p.health)&&p.health>0&&finite(p.position)&&
 (p.mode==='ground'||p.mode==='air'||p.mode==='fly')
class FocusSample implements PressureFocusSample{
 readonly at=new Vector3()
 readonly shift=new Vector3()
 down=0;recoil=0;flinch=0;hush=false;blocked=false;level=0;brace=0
 phase:FocusPhase='coupling'
 age=0
 constructor(readonly id:string,readonly state:Outcome,private readonly favored:boolean,
   readonly identity:object|undefined,at:Vector3){
  this.at.copy(at)
 }
 get protected(){return this.favored}
 get response(){return this.state==='resisted'?'none':this.state}
}
export class PressureFocus{
 private lease:FocusSample|null=null
 private pose?:SurveyPose
 private readonly stamps=new WeakMap<object,symbol>()
 private stamp(identity?:object){
  if(!identity)return
  let id=this.stamps.get(identity)
  if(!id){id=Symbol();this.stamps.set(identity,id)}
  return id
 }
 private result:PressureFocusResult|null=null
 constructor(private readonly actors:()=>readonly PressureFocusTarget[],private readonly realm:MentalRealm='元婴'){}
 get current():PressureFocusSample|null{return this.lease}
 get readout(){return this.result}
 reaction(id:string):PressureFocusSample|undefined{
  return this.lease?.id===id?this.lease:undefined
 }
 private find(id:string){
  // Duplicate ids are an authoring error; never pressure one arbitrarily.
  let found:PressureFocusTarget|undefined
  for(const t of this.actors()){
   if(t.id!==id||t.live===false||!finite(t.at))continue
   if(found)return undefined
   found=t
  }
  return found
 }
 /** Match the exact actor in the last projection. A recycled slot, a
  * newly concealed body or even a changed position needs a new frame. */
 inspectionVisual(id:string,stamp:symbol,at:Vector3,signature?:SurveySignature,height?:number){
  if(this.realm!=='元婴'||!stamp||signature!=='机关'&&signature!=='妖异')return
  const t=this.find(id)
  if(!t?.surveyVisual||t.seal||!t.resists||t.signature!==signature||this.stamp(t.identity)!==stamp)return
  if(t.at.equals(at)&&t.height===height)return t.surveyVisual
 }
 /** Fresh coordinates only. Deliberately expose no real names/ranks/health. */
 targets():readonly PressureFocusMarker[]{
  if(this.realm!=='元婴')return []
  const live=this.actors().filter(t=>t.live!==false&&finite(t.at))
  const count=new Map<string,number>()
  for(const t of live)count.set(t.id,1+(count.get(t.id)??0))
  return live.filter(t=>count.get(t.id)===1).map(t=>({
   id:t.id,at:t.at.clone(),height:t.height,kind:t.seal?'ward':'open',pressureable:!t.seal,stamp:this.stamp(t.identity),
   ...(!t.seal&&t.signature?{signature:t.signature}:{}),
   reaction:this.lease?.id===t.id&&this.lease.identity===t.identity&&!t.seal?markers[this.lease.state]:undefined,
  }))
 }
 selectRemote(id:string,p:Caster):PressureFocusResult{
  if(this.realm!=='元婴'||!valid(p)){this.clear();return this.set('invalid')}
  if(this.lease)return states.busy
  const t=this.find(id)
  if(!t)return this.set('lost')
  if(t.seal)return this.set('warded')
  const state=response(t)
  this.lease=new FocusSample(id,state,!!t.favored,t.identity,t.at)
  if(state==='press-down'||state==='startled')this.pose=t.surveyPose
  return this.set(state)
 }
 tick(dt:number,p:Caster){
  const s=this.lease
  if(!s)return
  if(!valid(p)){this.clear();this.set('invalid');return}
  const t=this.find(s.id)
  if(!t||s.identity!==t.identity){this.release();this.set('lost');return}
  if(t.seal){this.release();this.set('warded');return}
  if(response(t)!==s.state||this.pose&&this.pose!==t.surveyPose){this.release();this.set('lost');return}
  if(!Number.isFinite(dt)||dt<=0)return
  const a=s.age+=dt
  const length=s.state==='resisted'?.58:end
  if(a>=length){this.release();return}
  s.at.copy(t.at)
  const breaking=s.state==='resisted'?.22:release
  s.phase=a>=breaking?'releasing':a<.39?'coupling':'bearing'
  const letGo=1-smooth((a-breaking)/(length-breaking))
  s.level=smooth(a/.32)*letGo
  s.down=s.state==='press-down'?smooth((a-.075)/.315)*letGo:0
  // A first checked step, never a fling. Physical collision/shift, if
  // supported by a rehearsal rig, is chosen separately at that subject.
  s.recoil=s.state==='step-back'?smooth((a-.07)/.305)*letGo:0
  s.hush=s.state==='startled'&&a>=.125&&a<.65
  s.brace=s.state==='resisted'?smooth(a/.09)*(1-smooth((a-.11)/.39)):0
  s.flinch=s.state==='resisted'?.38*s.brace:
   smooth(a/.066)*(1-smooth((a-.08)/.27))*(s.state==='startled'?.82:1)
  this.pose?.(s)
 }
 private release(){
  const pose=this.pose
  this.lease=null;this.pose=undefined;pose?.(null)
 }
 private set(state:PressureFocusState){return this.result=states[state]}
 clear(){this.release();this.result=null}
}

