import {Box3, Ray, Vector3} from 'three'
import {pressureResponse, type MentalRealm, type Presence, type PressureResponse} from './MentalArts'

/**
 * A non-damaging rehearsal of the encounter in 第680章《誓言与选择》.
 * Nearby weak witnesses fold, a protected companion merely recoils, and it
 * takes a *look* to interrupt a 丹 cultivator. Not an AOE silence status.
 * Radii, timing, rehearsal walls, input and completion are staging choices.
 *
 * Pure presentation outputs: it neither moves nor edits a player/Presence.
 * Always animate shift relative to the unmodified witness origin, never add
 * the previous frame's offset to it. Use shift.copy() only on the renderer.
 */
type Caster = {position: Vector3; health: number; mode: string; yaw?: number}
type World = {colliders: readonly {box: Box3}[]; ground?:(x:number,z:number,fromY?:number)=>number}
export type PressurePhase = 'idle'|'rising'|'holding'|'falling'
export interface PressureReaction {
  readonly response: PressureResponse
  readonly down: number
  readonly recoil: number
  readonly flinch: number
  readonly hush: boolean
  readonly protected: boolean
  readonly blocked: boolean
  readonly attending?:number
  readonly shift: Vector3
}
const rise=.46, reach=12, autoClose=3.4, decay=.42
const glanceTime=.145, glanceEnd=glanceTime+.54, glanceCos=Math.cos(Math.PI/13)
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const ease=(x:number)=>{const u=clamp(x);return u*u*(3-2*u)}
const finite=(p:Vector3)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)
const valid=(p:Caster)=>p.mode==='ground'&&Number.isFinite(p.health)&&p.health>0&&finite(p.position)
class Reaction implements PressureReaction {
  response:PressureResponse='none'
  down=0; recoil=0; flinch=0; attending=0; hush=false; protected=false; blocked=false
  readonly shift=new Vector3()
  readonly step=new Vector3()
  age=0; sink=0; retreat=0; glance=0; looked=false; revision=0; contact=0
  readonly releaseShift=new Vector3()
  releaseDown=0; releaseRecoil=0; releaseFlinch=0; releaseAttention=0
  release(){
    this.releaseShift.copy(this.shift)
    this.releaseDown=this.down; this.releaseRecoil=this.recoil; this.releaseFlinch=this.flinch;this.releaseAttention=this.attending
    this.response='none';this.hush=this.blocked=false
  }
  recover(t:number){
    const stand=1-ease(t/.37), returnStep=1-ease(t/decay)
    this.down=this.releaseDown*stand
    this.recoil=this.releaseRecoil*returnStep
    this.flinch=this.releaseFlinch*(1-ease(t/.13))
    this.attending=this.releaseAttention*stand
    this.shift.copy(this.releaseShift).multiplyScalar(returnStep)
  }
  clear(){this.release();this.recover(decay);this.protected=false}
}
export class PressureField {
  private stage:PressurePhase='idle'
  private earned=false
  private retry=''
  private age=0
  private releaseAge=0
  private releaseLevel=0
  private releaseRadius=0
  private revision=0
  private readonly tracks=new Map<string,Reaction>()
  private readonly none=new Reaction()
  private readonly from=new Vector3()
  private readonly delta=new Vector3()
  private readonly hit=new Vector3()
  private readonly ray=new Ray()
  private readonly box=new Box3()
  private eligible=false
  private hasCore=false
  private stoppedSpeech=false
  private didLook=false
  constructor(readonly realm:MentalRealm,private readonly world?:World,
    private readonly options:{repeatable?:boolean}={}){}
  get phase(){return this.stage}
  get active(){return this.stage==='rising'||this.stage==='holding'}
  get completed(){return this.earned}
  get readyToReplay(){return this.stage==='idle'&&this.earned&&!this.options.repeatable}
  get witnessed(){return this.eligible}
  get level(){return this.active?ease(this.age/rise):this.stage==='falling'?this.releaseLevel*(1-ease(this.releaseAge/decay)):0}
  get radius(){return this.active?reach*clamp(this.age/rise):this.stage==='falling'?this.releaseRadius*(1-ease(this.releaseAge/decay)):0}
  private get near(){
    for(const t of this.tracks.values())if(t.response==='press-down')return true
    return false
  }
  get cue(){
    if(this.stage==='falling')return this.earned?'威压已收 · 众人缓过气来':this.retry||'灵息回落 · 稍候再放'
    if(!this.active)return this.readyToReplay?'灵压已收 · U 重演／F8 返回':this.retry||'放威压 · 等低阶伏稳再收'
    // A glance can stop speech before anyone has settled, even beyond the
    // near group. Only offer a successful withdrawal on the real criterion.
    if(!this.eligible){
      if(this.stoppedSpeech)return this.near?'结丹止言 · 等低阶伏稳':'结丹止言 · 仍需走近低阶'
      return this.age<rise||this.near?'等低阶伏稳 · 早收不计':'低阶未伏 · 走近些再收'
    }
    if(autoClose-this.age<=.85)return '灵压将散 · 立即收势'
    if(this.stoppedSpeech)return '低阶伏稳 · 结丹止言 · 可收'
    if(this.hasCore&&!this.didLook)return '低阶伏稳 · 可收，也可看向结丹'
    return '低阶伏稳 · 可收势'
  }
  /** Borrowed read-only view; not a gameplay status attached to the actor. */
  reaction(id:string):PressureReaction{return this.tracks.get(id)??this.none}

  toggle(p:Caster,people:readonly Presence[],yaw=p.yaw??0){
    if(this.realm!=='元婴'||!valid(p)){this.cancel();return false}
    if(this.active){
      // A stale reaction must not award a rehearsal if the caster just left.
      this.sample(p,people,yaw,0)
      this.withdraw(this.eligible)
      return true
    }
    if(this.stage==='falling'||(this.earned&&!this.options.repeatable))return false
    this.retry='';this.earned=false; this.age=0;this.stage='rising'
    this.eligible=this.hasCore=this.didLook=this.stoppedSpeech=false
    return true
  }
  /** Practice-only restart: preserve the successful receipt until a fresh, valid cast. */
  replay(p:Caster,people:readonly Presence[],yaw=p.yaw??0){
    if(!this.readyToReplay||this.realm!=='元婴'||!valid(p))return false
    this.earned=false
    return this.toggle(p,people,yaw)
  }
  tick(p:Caster,dt:number,people:readonly Presence[],yaw=p.yaw??0){
    if(!this.active&&this.stage!=='falling')return
    if(!valid(p)){this.cancel();return}
    if(!(dt>0)||!Number.isFinite(dt))return
    if(this.active){
      const h=Math.min(dt,autoClose-this.age)
      this.age+=h
      if(this.age>=rise)this.stage='holding'
      this.sample(p,people,yaw,h)
      if(this.age+1e-8<autoClose)return
      this.withdraw(false,true)
      dt-=h
    }
    this.releaseAge+=dt
    if(this.releaseAge+1e-8>=decay){this.settle();return}
    for(const track of this.tracks.values())track.recover(this.releaseAge)
  }
  /** Blur, losing footing or leaving the scene must not complete a rehearsal. */
  cancel(){this.retry='';this.settle()}
  private settle(){
    this.stage='idle';this.age=this.releaseAge=this.releaseLevel=this.releaseRadius=0
    this.eligible=this.hasCore=this.didLook=this.stoppedSpeech=false
    for(const v of this.tracks.values())v.clear()
    this.tracks.clear()
  }
  reset(){this.cancel();this.earned=false}
  private withdraw(earned:boolean,timedOut=false){
    this.retry=earned||this.options.repeatable?'':!this.near&&this.age>=rise?'低阶未伏 · 走近再试':
      timedOut?'已自行消散 · 需主动收势':'收势过早 · 等低阶伏稳'
    this.releaseLevel=this.level;this.releaseRadius=this.radius
    this.stage='falling';this.releaseAge=0;this.earned=earned
    this.eligible=this.stoppedSpeech=false
    for(const track of this.tracks.values())track.release()
  }

  // Visible rehearsal witnesses only. A solid obstruction suppresses the
  // performance on its far side; this is not a claim that ordinary masonry
  // canonically nullifies supernatural pressure.
  private obstructed(a:Vector3,b:Vector3){
    const obstacles=this.world?.colliders
    if(!obstacles?.length)return false
    const d=this.delta.subVectors(b,a).length()
    if(d<1e-6)return false
    this.from.copy(a);this.from.y+=1.42
    this.ray.set(this.from,this.delta.multiplyScalar(1/d))
    for(const {box} of obstacles){
      if(box.max.y<Math.min(a.y,b.y)+1.42||box.min.y>Math.max(a.y,b.y)+1.42)continue
      if(box.containsPoint(this.from))return true
      if(this.ray.intersectBox(box,this.hit)&&this.hit.distanceToSquared(this.from)<d*d-1e-6)return true
    }
    return false
  }
  /** Clip the visual retreat to actual footing; this never moves an actor. */
  retreatOffset(out:Vector3,from:Vector3,w:Presence){
    const dir=out.subVectors(w.place,from).setY(0)
    if(dir.lengthSq()<.00001){dir.set(0,0,0);return}
    dir.normalize()
    let travel=w.favored?.58:.49
    this.from.copy(w.place);this.from.y+=.61
    this.ray.set(this.from,dir)
    for(const {box} of this.world?.colliders??[]){
      if(box.max.y<w.place.y+.09||box.min.y>w.place.y+1.57)continue
      this.box.copy(box);this.box.min.x-=.2;this.box.max.x+=.2;this.box.min.z-=.2;this.box.max.z+=.2
      this.box.min.y=w.place.y;this.box.max.y=w.place.y+1.58
      if(this.box.containsPoint(this.from)){travel=0;break}
      if(this.ray.intersectBox(this.box,this.hit))travel=Math.min(travel,Math.max(0,this.hit.distanceTo(this.from)-.012))
    }
    if(this.world?.ground&&travel>0){
      const y=this.world.ground(w.place.x+dir.x*travel,w.place.z+dir.z*travel,w.place.y+.5)
      if(!Number.isFinite(y)||Math.abs(y-w.place.y)>.22)travel=0
      else dir.y=(y-w.place.y)/travel
    }
    dir.multiplyScalar(travel)
  }
  private sample(p:Caster,people:readonly Presence[],yaw:number,h:number){
    const current=++this.revision
    this.eligible=this.hasCore=this.stoppedSpeech=false
    const aheadX=Math.sin(yaw),aheadZ=-Math.cos(yaw)
    let best=glanceCos, nearest=Infinity, glancing:Reaction|undefined
    for(const w of people){
      let t=this.tracks.get(w.id)
      if(t?.revision===current)continue
      if(!t){t=new Reaction();this.tracks.set(w.id,t)}
      t.revision=current;t.protected=!!w.favored
      const d=finite(w.place)?p.position.distanceTo(w.place):Infinity
      const prev=t.response
      const reached=!w.concealed&&d<=this.radius
      t.blocked=reached&&(w.seal==='screening'||this.obstructed(p.position,w.place))
      const response=reached&&!t.blocked?pressureResponse(this.realm,d,w):'none'
      // A bystander can notice spiritual pressure without being immobilized.
      t.attending=reached&&!t.blocked?ease((this.age-d*rise/reach)/.25):0
      // Account for only the part of a frame exposed to the moving front.
      const exposure=response==='none'?0:Math.min(h,Math.max(0,this.age-d*rise/reach))
      if(response!==prev){
        t.age=0
        if(response==='step-back')this.retreatOffset(t.step,p.position,w)
      }
      t.response=response;t.age+=exposure;t.contact=exposure
      t.sink=clamp(t.sink+(response==='press-down'?exposure/.305:-h/.335))
      t.retreat=clamp(t.retreat+(response==='step-back'?exposure/.275:-h/.31))
      t.down=ease(t.sink);t.recoil=ease(t.retreat)
      t.shift.copy(t.step).multiplyScalar(t.recoil)
      t.flinch=response==='none'?0:ease(t.age/.085)*(1-ease((t.age-.085)/.23))
      if(response==='press-down'&&this.age>=.55&&t.age>=.28&&t.down>.93)this.eligible=true
      if(response!=='startled')continue
      this.hasCore=true
      const dx=w.place.x-p.position.x,dz=w.place.z-p.position.z
      const alignment=(dx*aheadX+dz*aheadZ)/Math.max(1e-6,Math.hypot(dx,dz))
      if(alignment>best||(alignment===best&&d<nearest)){best=alignment;nearest=d;glancing=t}
    }
    for(const [id,t] of this.tracks){
      if(t.revision!==current){t.clear();this.tracks.delete(id);continue}
      if(t===glancing&&t.response==='startled'){
        t.glance+=t.contact
        if(!t.looked&&t.glance>=glanceTime){this.didLook=true;t.looked=true}
        t.hush=t.looked&&t.glance<glanceEnd
        if(t.hush){
          this.stoppedSpeech=true
          t.flinch=Math.max(t.flinch,.64*(1-ease((t.glance-glanceTime)/.32)))
        }
      }else{
        // Turning away doesn't accumulate a look or repeatedly stun the same
        // actor via camera flicks. No silence is written to any real NPC.
        t.glance=t.looked?glanceEnd:0;t.hush=false
      }
    }
  }
}
