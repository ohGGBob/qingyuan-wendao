import {type Box3,type Object3D,Vector3} from 'three'
import type {Player} from '../types'
import {PLAYER_HEIGHT,PLAYER_RADIUS,playableEdge} from '../engine/BodyContact'
import {ThunderWingsVisual} from './ThunderWingsVisual'
import type {ThunderRecovery} from './ThunderGear'
import {ordinaryWingSweep} from './ThunderWingsRange'

type Terrain = {
  colliders: readonly {box:Box3}[]
  ground(x:number,z:number,y:number):number
  terrain?(x:number,z:number):number
  surface(x:number,z:number):string
  worldEdge?:number
}
type Pool={readonly charges:number;readonly equipped?:boolean;readonly recovery?:ThunderRecovery;spend():boolean}
type Blink=Readonly<{from:Vector3,to:Vector3}>
/** Display-only, in horizontal world metres. A trace is born at commit. */
export type WingTrace=Readonly<{
  startX:number;startZ:number;landX:number;landZ:number;metres:number
  riding:boolean;short:boolean
}>
type Route={to:Vector3;heights:number[]}
// Keep the original 8.8 m minimum and 27.5 cm terrain sampling pitch.
// Extend only when the whole route is safe; a jump is not sword flight.
const {minSteps,stride,groundSteps,swordSteps,priorGroundSteps,priorSwordSteps}=ordinaryWingSweep
const maxSteps=(p:Player)=>p.mode==='fly'?swordSteps:groundSteps
const bearings=['向前','右前','向右','右后','向后','左后','向左','左前']
const inFlight=(p:Player)=>p.mode==='air'||p.mode==='fly'
const canBlink=(p:Player)=>p.health>0&&(p.mode==='ground'||inFlight(p))&&
  Number.isFinite(p.position.x+p.position.y+p.position.z)

/** Equipped Wind-Thunder Wings, not a spell learned at Core Formation.
 * Ch.551 uses existing Devilbane Lightning. Ch.776 describes a sudden
 * unfolding, then silver arcs and a light thunderclap on arrival. Timings,
 * stock, distance and sweep tests are rehearsal rules, not textual figures. */
export class ThunderWings {
  private now=0
  private readyAt=0
  private queuedAt=-1
  private direction=0
  private bearing=''
  private planned=0
  private flash:Blink|null=null
  private arrivedAt=0
  private retry=false
  private trace:WingTrace|undefined
  private traceUntil=0
  private cueUntil=0
  private cue=''
  private disposed=false
  private readonly view:ThunderWingsVisual
  constructor(scene:Object3D,back:Object3D,private field:Terrain,private pool:Pool,private say:(s:string)=>void,
    private ring:()=>void){
    this.view=new ThunderWingsVisual(scene,back)
  }
  get charges(){return this.pool.charges}
  get cooldown(){return Math.max(0,this.readyAt-this.now)}
  get winding(){return this.queuedAt>=0}
  get visible(){return this.view.wings.visible}
  get arrival(){return this.flash?.to.clone()??null}
  get mapTrail(){return this.now<this.traceUntil?this.trace:undefined}
  get warning(){
    if(this.disposed)return null
    if(this.pool.equipped===false)return '未配神雷 · 不能展翅'
    const r=this.pool.recovery
    // The final charge still completed a real blink. Let its brief landing
    // receipt finish before replacing it with the persistent empty-stock hint.
    if(this.charges===0&&this.trace&&this.now<this.cueUntil)return this.cue
    if(this.charges<=0&&!r?.resting)return r?'雷力已尽 · 落地离敌后静息回雷':'雷力已尽 · 重进试演补充'
    if(this.winding)return '展翅 · '+this.bearing+' '+this.planned.toFixed(1)+' 米 · 余雷 '+this.charges
    if(this.retry&&this.cooldown>0)return '收翅中 · '+(Math.ceil(this.cooldown*10)/10).toFixed(1)+' 秒'
    if(this.now<this.cueUntil)return this.cue
    // The ring counts down the blink cooldown. Only show the distinct shared
    // recharge clock at rest, even when a few charges are still available.
    if(r?.resting&&r.charges<r.capacity&&(this.charges===0||this.cooldown<=0))
      return '回雷中 · '+r.charges+'/'+r.capacity+' · '+Math.ceil(r.seconds)+' 秒后 +1'
    return null
  }
  start(p:Player,cameraYaw:number,axes?:readonly [number,number]){
    // Match Physics' camera-relative strafe/forward basis without snapping a
    // thumbstick to eight directions. Only the short textual cue is rounded.
    // Freeze intent, not a stale endpoint: a cast can start during flight.
    const [strafe,forward]=axes??[0,0]
    if(!Number.isFinite(strafe+forward))return false
    const turn=Math.hypot(strafe,forward)>.30?Math.atan2(strafe,forward):0
    const yaw=cameraYaw+turn
    if(this.disposed||this.winding||!Number.isFinite(yaw)||p.health<=0)return false
    if(this.pool.equipped===false||this.charges<=0)return false
    if(this.cooldown>0){this.retry=true;return false}
    // A new attempt replaces a previous history mark even if the way closes.
    this.trace=undefined;this.traceUntil=0
    if(!canBlink(p)){
      this.cue='此刻不能展翅 · 落地再试';this.cueUntil=this.now+1.1
      return false
    }
    const destination=this.route(p,yaw)
    if(!destination){
      this.cue='遁路受阻 · 换向再遁';this.cueUntil=this.now+1.1
      this.view.deny(this.now,p.position,yaw,false)
      this.say('遁路有阻 · 雷力未耗')
      return false
    }
    this.retry=false;this.cueUntil=0
    this.direction=yaw;this.queuedAt=this.now+.135
    this.bearing=bearings[(Math.round(turn*4/Math.PI)+8)%8]
    this.planned=destination.heights.length*stride
    this.view.unfold(this.now,p.position,yaw,Math.sin(turn),destination.heights,stride)
    return true
  }
  // Opening a menu or losing focus is silent. It is not an in-world
  // interruption, and must not wait for another simulation tick to hide.
  cancel(){
    this.queuedAt=-1;this.flash=null;this.retry=false;this.cueUntil=0
    this.trace=undefined;this.traceUntil=0
    this.view.clear()
  }
  reset(){this.cancel();this.readyAt=0}
  dispose(){if(!this.disposed){this.cancel();this.view.dispose();this.disposed=true}}
  tick(dt:number,p:Player):Blink|null{
    if(this.disposed||!Number.isFinite(dt)||dt<0)return null
    this.now+=dt
    if(this.winding&&p.health<=0){this.cancel();return null}
    if(this.trace&&(p.health<=0||this.now>=this.traceUntil))this.trace=undefined
    let result:Blink|null=null
    if(this.winding&&this.now>=this.queuedAt){
      this.queuedAt=-1
      const allowed=canBlink(p)
      const route=allowed?this.route(p,this.direction):null
      if(!route){
        if(p.health>0&&Number.isFinite(p.position.x+p.position.y+p.position.z)){
          this.cue='雷遁中断 · 余雷 '+this.charges;this.cueUntil=this.now+1.1
          this.view.deny(this.now,p.position,this.direction,true)
          this.say(allowed?'去路被截 · 雷力未耗':'已收翅 · 雷力未耗')
        }else this.cancel()
      }else if(!this.pool.spend()){
        // Another action may have used the last shared charge between
        // the press and commit. Do not show a successful leap or a barrier.
        this.view.clear();this.say('雷力已尽 · 风雷翅收回')
      }else{
        const {to,heights}=route,from=p.position.clone()
        const short=heights.length<maxSteps(p),span=heights.length*stride
        this.flash=result={from,to:to.clone()}
        this.trace=Object.freeze({startX:from.x,startZ:from.z,landX:to.x,landZ:to.z,
          metres:span,riding:p.mode==='fly',short})
        this.traceUntil=this.now+2.45
        this.arrivedAt=this.now
        this.readyAt=this.now+1.40
        p.position.copy(to)
        // Stop the run/dodge vector. Airborne gravity is preserved; no
        // damage, invulnerability or replenishment is granted here.
        p.velocity.set(0,inFlight(p)?p.velocity.y:0,0)
        p.yaw=this.direction
        this.view.arrive(this.now,from,to,this.direction,heights,stride,short)
        // Report the *committed* span, not the takeoff estimate or ordinary
        // travel before/after it. Keep the shared Q/T stock toast intact.
        this.cue=this.bearing+' '+span.toFixed(1)+' 米 · '+(short?'提前收翅':'雷遁落定')
        this.cueUntil=this.now+1.06
        this.ring()
        this.say('雷遁落定 · 余雷 '+this.charges)
      }
    }
    if(this.flash&&this.now-this.arrivedAt>.355)this.flash=null
    this.view.draw(this.now,p.position)
    return result
  }
  private route(p:Player,yaw:number):Route|null{
    const origin=p.position,edge=playableEdge(this.field.worldEdge),left=origin.clone(),a=origin.clone()
    if(!Number.isFinite(edge)||Math.abs(origin.x)>edge||Math.abs(origin.z)>edge)return null
    const dx=Math.sin(yaw),dz=-Math.cos(yaw),steps=maxSteps(p),air=inFlight(p),radius=PLAYER_RADIUS
    // Filter once per attempt, not once per sample. Rebuild at release to
    // include drift during the wing beat and any newly introduced obstacles.
    const endX=origin.x+dx*steps*stride,endZ=origin.z+dz*steps*stride
    const minX=Math.min(origin.x,endX)-radius,maxX=Math.max(origin.x,endX)+radius
    const minZ=Math.min(origin.z,endZ)-radius,maxZ=Math.max(origin.z,endZ)+radius
    const nearby=this.field.colliders.filter(({box:b})=>
      b.max.x>=minX&&b.min.x<=maxX&&b.max.z>=minZ&&b.min.z<=maxZ)
    // Hold only heights of already swept samples. Never search on the other
    // side of a wall, ravine or water. Leave up to 1.65 m of stopping room
    // without making a previously valid short hop impossible.
    const heights:number[]=[]
    let steppedOff:Set<Box3>|undefined
    const onTopPlan=(point:Vector3,box:Box3)=>point.x>=box.min.x&&point.x<=box.max.x&&
      point.z>=box.min.z&&point.z<=box.max.z
    const priorSteps=p.mode==='fly'?priorSwordSteps:priorGroundSteps
    const brake=()=>{
      if(heights.length<minSteps)return null
      // Keep an old full-distance landing only once its entire prefix has
      // already passed the sweep. Otherwise brake exactly as before. A new
      // obstruction just past the old cap cannot shorten that safe landing.
      const safePrior=heights.length>=priorSteps?priorSteps:0
      const i=Math.max(minSteps,heights.length-6,safePrior)
      heights.length=i
      return {to:left.set(origin.x+dx*(i*stride),heights[i-1],origin.z+dz*(i*stride)),heights}
    }
    const terrain=this.field.terrain
    for(let i=1;i<=steps;i++){
      const d=i*stride
      a.set(origin.x+dx*d,origin.y,origin.z+dz*d)
      if(Math.abs(a.x)>edge||Math.abs(a.z)>edge)return brake()
      const surface=this.field.ground(a.x,a.z,left.y+.50)
      if(!Number.isFinite(surface))return heights.length>=priorSteps?brake():null
      if(!air){
        if(Math.abs(surface-left.y)>.56||this.field.surface(a.x,a.z)==='water'){
          // Don't stop with the feet already over a drop, even on a minimum hop.
          return heights.length>=minSteps+2?brake():null
        }
        a.y=surface
      }else{
        const land=terrain?.call(this.field,a.x,a.z)??surface
        if(!Number.isFinite(land))return heights.length>=priorSteps?brake():null
        if(Math.max(surface,land)>=a.y-.08)return brake()
      }
      // Swept cylinder bound along the whole segment: thin obstacles may
      // fall between samples and may not be skipped by instantaneous motion.
      const loX=Math.min(left.x,a.x)-radius,hiX=Math.max(left.x,a.x)+radius
      const loZ=Math.min(left.z,a.z)-radius,hiZ=Math.max(left.z,a.z)+radius
      const loY=Math.min(left.y,a.y)+.04,hiY=Math.max(left.y,a.y)+PLAYER_HEIGHT
      for(const {box:b} of nearby){
        if(hiX<=b.min.x||loX>=b.max.x||hiZ<=b.min.z||loZ>=b.max.z||hiY<=b.min.y||loY>=b.max.y)continue
        // The trailing edge of a floor the caster has just left is not a
        // side wall. Keep Physics' ground-step tolerance, and identify the
        // exact support from the last accepted point, not a nearby top.
        if(!air&&a.y<=b.max.y&&b.max.y-Math.min(left.y,a.y)<=.415&&!onTopPlan(a,b)&&
          (steppedOff?.has(b)||Math.abs(left.y-b.max.y)<=.0002&&onTopPlan(left,b))){
          (steppedOff??=new Set()).add(b)
          continue
        }
        return brake()
      }
      heights.push(a.y)
      left.copy(a)
    }
    return {to:left,heights}
  }
}
