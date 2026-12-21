import {Vector3 as V} from 'three'

/** 第七卷《纵横人界》· 第1139章《神念附灵》，不是下一章《守株待兔》。
 * 授权预览：WebNovel 中文题头 1139 / 页序 1142 (95801500411738242)，
 * Wuxiaworld 英译 Imbuing Spiritual Sense 序 1143。预览核到分手，
 * 中文预览另见入府开禁、议事开头；授权预览没有展示下述完整后段。
 * 同章后段由中文公开转录与英译转录交叉核对：一缕神念寄于已祭炼、
 * 尚未成熟的噬金虫，随鞋入府，潜出简陋禁制，虫归袖、收念后才还原对话。
 * 不直播、不主动攻破禁制。灯、距离、秒数、按键和匿名话意都是演练改编。 */
export type BeetleStage='idle'|'primed'|'outbound'|'riding'|'inside'|'underDoor'|'returning'|'sleeved'|'heard'|'empty'|'missed'
export type BeetleFail='wrong-line'|'late'|'blocked'|'faded'|null
export type BeetleField={
  ground(x:number,z:number):number
  clear(a:V,b:V):boolean
}
export type ShoePose={center:V;half:V;local:V;rest:V;previous:V}
export const beetleTiming=Object.freeze({cross:3.80,enter:6.20,wait:1.80,fade:13.15,row:4.63,half:1.4,launch:11.3})
const T=beetleTiming,flyBack=8.5,bugHalf=.055,epsilon=1e-8
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
const smooth=(n:number)=>{n=clamp(n);return n*n*(3-2*n)}
const {sin,cos,min,max,abs,PI}=Math
const finite=(p:V)=>Number.isFinite(p.x+p.y+p.z)
const v=(x=0,y=0,z=0)=>new V(x,y,z)

/** Relative-motion swept-box test. During the send window the shoes translate
 * with a fixed +X heading; the sole's narrow axis therefore lies along Z.
 * Values come from the actual meshes, not the full actor or a target cone. */
export function sweptSole(from:V,to:V,sole:ShoePose){
  let near=0,far=1
  for(const a of ['x','y','z'] as const){
    const start=from[a]-sole.previous[a],speed=(to[a]-sole.center[a])-start
    const extent=sole.half[a==='x'?'z':a==='z'?'x':'y']+bugHalf
    if(abs(speed)<epsilon){if(abs(start)>extent)return Infinity;continue}
    const lo=(-extent-start)/speed,hi=(extent-start)/speed
    near=max(near,min(lo,hi));far=min(far,max(lo,hi))
    if(far<near)return Infinity
  }
  return near
}

export class AttachedBeetleCore{
  phase:BeetleStage='idle'
  reason:BeetleFail=null
  age=0
  readonly origin:V
  readonly gate:V
  readonly carrier=new V()
  readonly bug=new V()
  readonly shoes:ShoePose[]
  facing=PI/2
  aboard=-1
  lastContactGap=Infinity
  entered=false
  private hasEcho=false
  private distance=0
  private diveAge=0
  private readonly start=new V()
  private readonly castBase=new V()
  private readonly direction=new V()
  private readonly previousHand=new V()
  private readonly hand=new V()
  private readonly probe=new V()
  private readonly delta=new V()
  constructor(entry:V,readonly field:BeetleField,soles:readonly {rest:V,half:V}[]){
    this.origin=entry.clone()
    this.gate=entry.clone().add(v(.22,0,-9.24))
    this.gate.y=field.ground(this.gate.x,this.gate.z)
    this.shoes=soles.map(s=>({rest:s.rest.clone(),half:s.half.clone(),local:s.rest.clone(),center:new V(),previous:new V()}))
    this.reset()
  }
  get done(){return this.phase==='heard'||this.phase==='empty'||this.phase==='missed'}
  get line(){return this.phase==='heard'?'有人想上报，领头人怕惹麻烦，拦了下来。':null}
  get finalWindow(){return this.phase==='inside'&&this.age>=T.enter+T.wait-epsilon}
  get remaining(){return max(0,T.fade-this.age)}
  private walk(){
    // Position is shared by the rendered feet, the bug and the collision path.
    const t=min(this.age,T.enter),u=clamp(t/T.cross),b=clamp((t-T.cross)/(T.enter-T.cross))
    this.carrier.copy(this.origin)
    this.carrier.x+=T.half*(2*u-1)+(this.gate.x-this.origin.x-T.half)*b
    this.carrier.z-=T.row+(this.origin.z-this.gate.z-T.row)*b
    this.carrier.y=this.field.ground(this.carrier.x,this.carrier.z)
    const angle=Math.atan2(this.origin.x+T.half-this.gate.x,this.origin.z-T.row-this.gate.z)
    this.facing=PI*.5+(PI*.5+angle)*smooth(b*6)
    const stride=min(1,t*8,max(0,T.enter-t)*8)
    const s=sin(this.facing),c=cos(this.facing)
    for(let i=0;i<this.shoes.length;i++){
      const foot=this.shoes[i],swing=t*7.8+max(0,t-T.cross)*4+i*PI
      foot.previous.copy(foot.center)
      const local=foot.local.copy(foot.rest)
      local.y+=.045*stride*max(0,sin(swing))
      local.z-=.106*stride*cos(swing)
      foot.center.set(local.x*c+local.z*s,local.y,local.z*c-local.x*s).add(this.carrier)
    }
  }
  reset(){
    this.phase='idle';this.age=0;this.reason=null;this.entered=false;this.aboard=-1
    this.hasEcho=false;this.distance=this.diveAge=0;this.lastContactGap=Infinity
    this.start.setScalar(0);this.castBase.setScalar(0);this.direction.setScalar(0)
    this.previousHand.setScalar(0);this.hand.setScalar(0);this.bug.setScalar(0)
    this.walk()
    for(const foot of this.shoes)foot.previous.copy(foot.center)
  }
  nearOrigin(p:V){return finite(p)&&p.distanceToSquared(this.origin)<=2.1**2}
  prime(p:V,sleeve:V){
    if(this.phase!=='idle'||!this.nearOrigin(p)||!finite(sleeve))return false
    this.bug.copy(sleeve);this.previousHand.copy(sleeve);this.phase='primed'
    return true
  }
  send(p:V,sleeve:V,yaw:number){
    if(this.phase!=='primed'||this.age>=T.cross||!finite(p)||!finite(sleeve)||!Number.isFinite(yaw))return false
    this.castBase.copy(p);this.start.copy(sleeve);this.bug.copy(sleeve)
    this.direction.set(sin(yaw),0,-cos(yaw));this.distance=0
    this.phase='outbound';return true
  }
  recall(){
    if(this.phase!=='inside'&&this.phase!=='riding')return false
    this.aboard=-1
    if(this.phase==='inside'){
      this.start.copy(this.bug);this.diveAge=0;this.phase='underDoor'
    }else this.phase='returning'
    return true
  }
  collect(){
    if(this.phase!=='sleeved')return false
    this.phase=this.hasEcho?'heard':'empty'
    this.hasEcho=false
    return true
  }
  private failed(reason:BeetleFail){
    this.phase='missed';this.reason=reason;this.aboard=-1;this.hasEcho=false;this.entered=false
  }
  private landUnderShoe(){
    const shoe=this.shoes[this.aboard]
    this.bug.copy(shoe.center);this.bug.y-=shoe.half.y
  }
  private sendStep(h:number){
    this.distance+=T.launch*h
    // Initially at the real wrist, then skim the terrain on the original aim
    // axis. No lateral locking, retargeting or late steering after Q.
    const adjust=smooth(this.distance/2.65)
    const target=this.probe.copy(this.castBase).lerp(this.start,1-adjust).addScaledVector(this.direction,this.distance)
    const floor=this.field.ground(target.x,target.z)+.063
    target.y=max(floor,this.start.y+(floor-this.start.y)*adjust)+.12*sin(PI*adjust)
    let first=Infinity,index=-1
    if(this.age<=T.cross+epsilon){
      for(let i=0;i<this.shoes.length;i++){
        const hit=sweptSole(this.bug,target,this.shoes[i])
        if(hit<first){first=hit;index=i}
      }
    }
    if(index>=0)target.lerpVectors(this.bug,target,first)
    if(!this.field.clear(this.bug,target)){this.failed('blocked');return}
    this.bug.copy(target)
    if(index>=0){
      this.aboard=index;this.phase='riding';this.landUnderShoe()
    }else if(this.distance>=7.4||this.age>T.cross+epsilon)this.failed('wrong-line')
  }
  private backStep(h:number){
    const dir=this.delta.subVectors(this.hand,this.bug),d=dir.length()
    const next=this.probe.copy(this.bug).addScaledVector(dir,min(1,flyBack*h/max(epsilon,d)))
    if(!this.field.clear(this.bug,next)){this.failed('blocked');return}
    this.bug.copy(next)
    // First contact with the *current* cuff, never a timer or the player's root.
    const gap=this.bug.distanceTo(this.hand)
    if(gap<=.079&&this.field.clear(this.bug,this.hand)){
      this.lastContactGap=gap;this.bug.copy(this.hand);this.phase='sleeved'
    }
  }
  private step(h:number){
    if(this.phase==='idle'||this.done)return
    if(this.phase==='sleeved'){this.bug.copy(this.hand);return}
    this.age+=h
    if(this.age>=T.fade-epsilon){this.failed('faded');return}
    this.walk()
    if(this.phase==='primed'){
      this.bug.copy(this.hand)
      if(this.age>=T.cross-epsilon)this.failed('late')
    }else if(this.phase==='outbound')this.sendStep(h)
    else if(this.phase==='riding'){
      this.landUnderShoe()
      if(this.age>=T.enter-epsilon&&this.carrier.distanceToSquared(this.gate)<.01){
        this.entered=true;this.phase='inside'
      }
    }else if(this.phase==='inside'){
      // This is private carriage, not a transcript, map marker or observation.
      // Early recall leaves this branch before anything can be accumulated.
      if(this.entered&&this.finalWindow)this.hasEcho=true
    }else if(this.phase==='underDoor'){
      // The only permitted underground segment exits at this specific sill.
      // It grants no pathing/ward ability to the avatar or ordinary sense.
      this.diveAge+=h
      const a=clamp(this.diveAge/.52)
      const exit=this.probe.copy(this.gate);exit.z+=1.02
      exit.y=this.field.ground(exit.x,exit.z)+.23
      this.delta.lerpVectors(this.start,exit,smooth(a));this.delta.y-=.56*sin(a*PI)
      if(!this.field.clear(this.bug,this.delta)){this.failed('blocked');return}
      this.bug.copy(this.delta)
      if(a>=1)this.phase='returning'
    }else if(this.phase==='returning')this.backStep(h)
  }
  tick(dt:number,sleeve:V){
    if(!Number.isFinite(dt)||dt<=0)return
    if(!finite(sleeve)){this.reset();return}
    const span=min(dt,.2),n=Math.ceil(span*120-1e-8)||1
    for(let i=1;i<=n;i++){
      this.hand.lerpVectors(this.previousHand,sleeve,i/n)
      this.step(span/n)
    }
    this.previousHand.copy(sleeve)
  }
}
