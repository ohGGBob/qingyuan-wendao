import * as T from 'three'
import type {Player,MapMarker} from '../types'
import type {WorldBuilder} from '../world/WorldBuilder'
import type {CharacterSculptor} from '../character/CharacterSculptor'
import {SkeletonAnimator} from '../character/SkeletonAnimator'
import {CenserReef,shore,landing,wing} from './CenserReef'

/**
 * Bilibili PGC ss28747: E116 ep785555, acquisition ep833839; E119
 * ep785558, shore at 186/218 s; the accompanying clip ep835699 makes
 * the limit explicit. This is an original tactile interpretation, not
 * a copy of camera shots, dialogue, the vessel's design or a full episode.
 * In particular, a successful input does NOT mean a successful opening.
 */
type Ground=Pick<WorldBuilder,'terrain'|'ground'|'colliders'|'registerFloor'>
type Step=Pick<Player,'mode'|'position'>
type Edge=-1|1
type Phase='approach'|'inspect'|'trace'|'opposite'|'test'|'resonance'|'settling'|'sealed'|'done'
const {PI,sin,cos,atan2,hypot,abs}=Math
const {smootherstep:ramp,clamp}=T.MathUtils
const vec=()=>new T.Vector3()
const path=(p:T.Vector3,q:T.Vector3)=>hypot(p.x-q.x,p.z-q.z)
const tideThreshold=.68
const sides:readonly Edge[]=[-1,1]
const spots={front:landing,left:wing(-1),right:wing(1)}
const edgeAt=(side:Edge)=>side===-1?spots.left:spots.right
const sideName=(side:Edge)=>side===-1?'西':'东'
const front=spots.front
const labels=['靠近岸边大鼎','沿任意一侧绕行','走到另一侧','在鼎侧试探','鼎盖未开']

/** A grounded observation path rather than a series of dialogue boxes.
 * The two edges can be visited in either order and by either arc. An
 * interrupted leg can be restarted from the last confirmed position.
 * No storage, currency or learned skills are exposed to this state. */
export class CenserWalk{
  private step=0
  private first:Edge|0=0
  private opened=false
  private retreat=-1
  private clock=0
  private broken=false
  private travel=0
  private last=vec()
  private still=false
  private checked=false
  private resetAt=front
  private latestSpot=front
  private ringCount=0
  private readonly start:T.Vector3
  constructor(private readonly land:Ground){
    const x=shore.x,z=shore.z+11.72
    this.start=new T.Vector3(x,land.terrain(x,z),z)
    this.last.copy(this.start)
    this.resetAt=this.start
  }
  entry(){return this.start.clone()}
  get beat(){return this.step}
  get edge(){return this.first}
  get active(){return this.opened}
  get interrupted(){return this.broken}
  get finished(){return this.step===4}
  get held(){return this.clock}
  get release(){return this.retreat}
  get tries(){return this.ringCount}
  get phase():Phase{
    if(this.step===0)return this.opened?'inspect':'approach'
    if(this.step===1)return 'trace'
    if(this.step===2)return 'opposite'
    if(this.step===3){
      if(!this.opened)return 'test'
      if(this.retreat<0)return 'resonance'
      return this.retreat<1.04?'settling':'sealed'
    }
    return 'done'
  }
  get pressure(){
    return this.phase==='resonance' ? sin(PI*Math.max(0,this.clock-.23)/3.4)**2 :
      this.retreat>=0 ? 1-ramp(this.retreat,0,.97) : 0
  }
  get ready(){
    return this.phase==='inspect'&&this.clock>=.82 ||
      this.phase==='resonance'&&this.pressure>=tideThreshold ||
      this.phase==='sealed'
  }
  get action(){
    return this.step===0?'察看岸边大鼎':this.step===3?'试探鼎盖':''
  }
  get hint(){
    if(this.broken)return '先回到上一处落脚点'
    if(this.step===2&&this.first)return '绕至'+sideName(this.first===-1?1:-1)+'侧，察看另一只鼎耳'
    return labels[this.step]
  }
  targets():T.Vector3[]{
    if(this.broken)return [this.resetAt]
    if(this.step===0)return [front]
    if(this.step===1)return [spots.left,spots.right]
    if(this.step===2&&this.first)return [edgeAt(this.first===-1?1:-1)]
    if(this.step===3)return [this.latestSpot]
    return []
  }
  private grounded(p:Step){
    const a=p.position
    return p.mode==='ground' && Number.isFinite(a.x+a.y+a.z) &&
      abs(this.land.ground(a.x,a.z,a.y+.08)-a.y)<.055
  }
  private eligible(p:Step){
    if(!this.grounded(p)||this.broken||!this.checked||p.position.distanceToSquared(this.last)>.003)return false
    if(abs(p.position.y-shore.y)>.035)return false
    return this.step===0 ? path(p.position,front)<1.14 && this.travel>6.8 :
      this.step===3 && path(p.position,this.latestSpot)<1.12
  }
  near(p:Step){return !this.opened&&!this.finished&&this.eligible(p)}
  begin(p:Step){
    if(!this.near(p))return false
    this.opened=true;this.clock=0;this.retreat=-1
    return true
  }
  cancel(){
    this.opened=false;this.clock=0;this.retreat=-1
  }
  confirm(p:Step){
    if(!this.opened||!this.ready||!this.eligible(p))return false
    if(this.phase==='inspect'){
      this.step=1;this.resetAt=front;this.travel=0
    }else if(this.phase==='resonance'){
      this.retreat=0;this.ringCount++;return true
    }else if(this.phase==='sealed')this.step=4
    else return false
    this.cancel()
    return true
  }
  observe(p:Step,dt:number){
    if(!Number.isFinite(dt)||dt<0||this.finished)return
    if(this.opened){
      // No holding F, waiting in a map or navigating a menu can confirm.
      if(!this.eligible(p)){this.cancel();return}
      this.clock+=Math.min(.1,dt)
      if(this.retreat>=0)this.retreat+=Math.min(.1,dt)
      return
    }
    const a=p.position
    if(!Number.isFinite(a.x+a.y+a.z)){
      this.checked=this.still=false;this.broken=true;return
    }
    const d=path(this.last,a),cap=Math.min(dt,.11)+1/90
    const gap=d>10.15*cap+.045 || abs(a.y-this.last.y)>20*cap+.06
    const onGround=this.grounded(p)
    this.last.copy(a)
    if(gap||p.mode==='fly'||p.mode==='plunge'){this.broken=true;this.travel=0}
    const stride=onGround&&this.still&&d>.00001&&!gap
    this.still=onGround;this.checked=true
    if(this.broken){
      if(onGround&&!gap&&path(a,this.resetAt)<1&&abs(a.y-this.resetAt.y)<.6)this.broken=false
      return
    }
    if(!stride)return
    if(this.step===0){this.travel+=d;return}
    if(this.step!==1&&this.step!==2)return
    // A voluntary detour doesn't erase a discovered side. Returning to
    // the shelf is enough; jumping over the lid is not a survey.
    if(abs(a.y-shore.y)>.035||path(a,shore)>4.48)return
    this.travel+=d
    for(const s of sides){
      if(s===this.first||path(a,edgeAt(s))>.93||this.travel<(this.first?2.9:1.66))continue
      this.resetAt=this.latestSpot=edgeAt(s)
      if(!this.first)this.first=s
      this.step++;this.travel=0
      break
    }
  }
}

const design=`
body:has(>.reef-sheet:not([hidden])) :is(.ink-note,.ink-interact){visibility:hidden}
.qy-story.reef-sheet{background:linear-gradient(110deg,#0e242df5,#122b34ee 70%,#223338ed);border:1px solid #c6af7b80;box-shadow:0 10px 36px #08142066;line-height:1.5}
.qy-story.reef-sheet:not(.journal){width:min(580px,93vw);display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.32em .8em;align-items:center;padding:12px 17px;bottom:max(4vh,env(safe-area-inset-bottom))}
.qy-story.reef-sheet:not(.journal) small{grid-area:1 / 1;letter-spacing:.12em}
.qy-story.reef-sheet:not(.journal) p{grid-area:2 / 1;margin:0;letter-spacing:.036em}
.qy-story.reef-sheet:not(.journal) .qy-story-actions{grid-area:1/2/4/3}
.qy-story.reef-sheet .qy-story-actions button{min-height:42px;min-width:6em;background:#59655c50;color:#ffe1a0;touch-action:manipulation}
.qy-story.reef-sheet .qy-story-actions button:disabled{color:#bac4c1;background:none;border-color:#b3b49458;cursor:default}
.reef-tide{grid-area:3 / 1;height:8px;margin:.3em .55em .12em .14em;position:relative;background:linear-gradient(90deg,#8ac9d04d 68%,#f5b857af 68%);border-radius:.15em}
.reef-tide::before{content:'';position:absolute;inset:-1px 32% -1px auto;width:2px;background:#ffce70}
.reef-tide i{position:absolute;top:50%;width:10px;height:10px;transform:translate(-50%,-50%) rotate(45deg);background:#cbf9ff;box-shadow:0 0 6px #a4ffff}
@media(max-width:580px){.qy-story.reef-sheet:not(.journal){padding:8px 11px;gap:5px;font-size:14px}.qy-story.reef-sheet:not(.journal) .qy-story-actions{grid-area:1/2}.qy-story.reef-sheet:not(.journal) p{grid-area:2/1/3/3}.reef-tide{grid-area:3/1/4/3}}
@media(max-height:420px){.qy-story.reef-sheet:not(.journal){padding:6px 12px;font-size:13px;line-height:1.3}.qy-story.reef-sheet .qy-story-actions button{min-height:36px}}
`

/** Standalone, per-trial surface for the existing episode host. */
export class Episode119 {
  readonly id='e119-censer'
  readonly title='第119集片段 · 岸边试鼎'
  private readonly walk:CenserWalk
  private readonly reef:CenserReef
  private actor?:CharacterSculptor
  private animation?:SkeletonAnimator
  private visitor?:Player
  private time=0
  private journal=false
  private hidden=false
  private ended=false
  private panel?:HTMLElement
  private style?:HTMLStyleElement
  private key?:HTMLButtonElement
  private button?:HTMLButtonElement
  private needle?:HTMLElement
  private drawn=''
  private readonly shot={eye:vec(),focus:vec(),fov:46,blend:1,shot:'shore'}
  private readonly turnQ=new T.Quaternion()
  private readonly handSpot=vec()
  constructor(scene:T.Scene,private readonly world:Ground,private readonly onModal:(active:boolean)=>void,
    private readonly notify:(s:string)=>void,private readonly sound?:(tone:'wake'|'ebb')=>void){
    this.walk=new CenserWalk(world)
    this.reef=new CenserReef(world)
    scene.add(this.reef.root)
    if(typeof document!=='undefined'){
      this.style=document.createElement('style');this.style.textContent=design;document.head.append(this.style)
      this.panel=document.createElement('section');this.panel.hidden=true
      this.panel.className='qy-story reef-sheet'
      this.panel.setAttribute('role','dialog');this.panel.setAttribute('aria-label','岸边试鼎')
      document.body.append(this.panel)
      const safe=document.querySelector('.ink-hud .ink-safe')
      if(safe){
        this.key=document.createElement('button');this.key.type='button'
        this.key.className='qy-journal-key';this.key.textContent='潮记 · J'
        this.key.onclick=()=>{if(!this.hidden&&!this.active)this.toggleJournal()}
        safe.append(this.key)
      }
    }
    this.signs()
  }
  get active(){return !!this.visitor||this.journal}
  get canFinish(){return this.journal||this.walk.ready}
  get snapshot(){
    const w=this.walk
    return {fixture:this.id,beat:w.beat,phase:w.phase,finished:w.finished,active:this.active,
      journal:this.journal,canFinish:this.canFinish,held:w.held,power:w.pressure,first:w.edge,
      interrupted:w.interrupted,seen:Math.max(0,Math.min(w.beat-1,2)),releases:w.tries,
      sealed:this.reef.sealed,awards:0}
  }
  bindActor(actor:CharacterSculptor){
    this.actor=actor;this.animation=new SkeletonAnimator(actor,(x,z,y)=>this.world.ground(x,z,y))
  }
  entryPoint(){return this.walk.entry()}
  markers():MapMarker[]{
    if(this.ended||this.walk.finished)return []
    // On the global map the physical diameter is smaller than one label.
    const targets=this.walk.targets(),a=targets.length===2?shore:targets[0]
    return [{id:this.id+'-'+this.walk.beat,kind:'story',x:a.x,z:a.z,label:this.walk.hint}]
  }
  prompt(p:Player){return !this.active&&!this.ended&&this.walk.near(p)?this.walk.action:''}
  interact(p:Player){
    if(this.ended||this.active||!this.walk.begin(p))return false
    this.visitor=p;p.velocity.set(0,0,0);this.animation?.resetContacts()
    this.onModal(true);this.draw();this.signs()
    return true
  }
  next(){
    if(this.journal){this.close();return}
    const p=this.visitor
    if(!p||!this.walk.confirm(p))return
    if(this.walk.active){
      this.sound?.('ebb');this.draw();return
    }
    this.close()
    this.notify(this.walk.finished?'鼎盖仍未开启。按 F8 可回试游行卷。':'先看一只鼎耳，再绕到另一边。左右皆可。')
  }
  close(){
    if(!this.active)return
    if(this.visitor&&this.actor){
      this.actor.root.rotation.y=PI-this.visitor.yaw
      this.animation?.resetContacts()
      this.animation?.update(0,this.visitor,null,this.time,false,true)
    }
    this.walk.cancel();this.journal=false;this.visitor=undefined
    if(this.panel)this.panel.hidden=true
    this.drawn='';this.button=undefined;this.needle=undefined
    this.onModal(false);this.signs()
  }
  toggleJournal(){
    if(this.ended)return
    if(this.active){this.close();return}
    this.journal=true;this.onModal(true);this.draw();this.signs()
  }
  private draw(){
    const panel=this.panel
    if(!panel)return
    const w=this.walk
    const el=(tag:string,word:string)=>{const n=document.createElement(tag);n.textContent=word;return n}
    const row=el('div','');row.className='qy-story-actions'
    panel.classList.toggle('journal',this.journal)
    this.drawn=w.phase;this.needle=undefined
    if(this.journal){
      panel.replaceChildren(el('small','星海飞驰 43　·　动画第 119 话选段'),el('h2','岸边试鼎'),
        el('p',w.finished?'鼎已经在手，鼎盖仍然合着。按 F8 返回，不改变主线。':'眼下：'+w.hint+'。'),
        el('p','走到鼎前按 F 察看。沿着石滩绕行，让两侧的鼎耳依次亮起，先绕哪边都行。再按 F 试探，看准金线收力。错过可等下一波。'),
        el('small','取材于岸边察看虚天鼎一节。石滩、鼎纹、绕行与收力均为交互设计，未涵盖整集。'),row)
    }else{
      const head=el('small',w.phase==='inspect'?'海风里　·　看鼎':w.phase==='sealed'?'余波　·　收手':'沿口　·　试探')
      const text=w.phase==='inspect'?'这只鼎已在手中。鼎盖贴得太紧，先绕到两侧看看。':
        w.phase==='resonance'?'等青光越过金线，按 F 收力。错过就等下一波。':
        w.phase==='settling'?'青光绕过鼎沿，又被反推回来。':'潮水又退了一回。鼎在手里，盖却连一丝缝也没露。'
      panel.replaceChildren(head,el('p',text))
      if(w.phase==='resonance'){
        const bar=el('div','');bar.className='reef-tide';bar.setAttribute('aria-hidden','true')
        this.needle=el('i','');bar.append(this.needle);panel.append(bar)
      }
      panel.append(row)
    }
    this.button=document.createElement('button');this.button.type='button'
    this.button.onclick=()=>this.next();row.append(this.button)
    panel.hidden=false;panel.scrollTop=0;this.paintButton()
  }
  private paintButton(){
    if(!this.button)return
    if(this.drawn!==this.walk.phase){this.draw();return}
    const phase=this.walk.phase
    this.button.disabled=!this.canFinish
    const caption=this.journal?'收起潮记':phase==='inspect'?'绕鼎察看':phase==='settling'?'余波未尽':
      phase==='sealed'?'结束本段':this.canFinish?'F · 收力':'待潮起'
    if(this.button.textContent!==caption)this.button.textContent=caption
    if(this.needle)this.needle.style.left=(100*this.walk.pressure).toFixed(2)+'%'
  }
  private signs(){
    if(this.ended)return
    const skip=this.active||this.hidden
    this.reef.guide(skip?[]:this.walk.targets())
    if(this.key)this.key.hidden=skip
  }
  hideButton(hide:boolean){
    if(this.hidden!==hide){this.hidden=hide;this.signs()}
  }
  update(time:number,p:Player,dt:number){
    if(this.ended||!Number.isFinite(time)||!Number.isFinite(dt)||dt<0)return
    const w=this.walk,previous=w.beat,lost=w.interrupted
    if(!this.journal){
      if(this.visitor&&this.visitor!==p)this.close()
      w.observe(p,dt)
      if(this.visitor&&!w.active)this.close()
      if(this.visitor)this.paintButton()
      if(this.time<=.5&&time>.5&&w.beat===0&&!this.active)this.notify('下到石滩，靠近鼎前按 F。按 J 看潮记。')
      if(lost!==w.interrupted){
        this.notify(w.interrupted?'脚步断了，请回到上一处落脚点。':'脚步已接上。');this.signs()
      }else if(previous!==w.beat){
        if(w.beat===2||w.beat===3){
          this.sound?.('wake')
          this.notify(w.beat===2?w.hint:'两边都看清了。站在这一侧按 F 试探。')
        }
        this.signs()
      }
    }
    this.time=time
    this.reef.animate(time,w.beat,w.edge,w.pressure,w.release)
  }
  subject(){return null}
  poseBreath(dt:number,time:number){
    const a=this.actor,p=this.visitor,w=this.walk
    if(!a||!p||!this.animation)return
    const y=atan2(shore.x-p.position.x,p.position.z-shore.z)
    const s=ramp(w.held,0,.48)
    a.root.position.copy(p.position)
    a.root.rotation.y=PI-p.yaw-s*atan2(sin(y-p.yaw),cos(y-p.yaw))
    this.animation.update(dt,p,null,time,false,true)
    const reach=s*(w.release<0?1:1-ramp(w.release,.15,.92))
    const twist=w.release<0?0:sin(w.release*PI*3)*Math.exp(-w.release*4.1)
    const {arms,head,chest}=a.parts
    const focus=w.phase==='inspect'?.13:1
    head.rotation.x-=s*.074
    chest.rotation.x+=-.16*s+.071*twist;chest.rotation.y+=.08*reach
    head.updateMatrix()
    a.skin.uniforms.nape.value.setFromMatrix4(head.matrix).invert()
    a.setEyeLead(0,-.12*s)
    for(const {s:side,arm,elbow,hand,fingers} of arms){
      const r=reach*focus*(side>0?1:.66)
      // Body faces local -Z under the rig's internal pi-radian base.
      this.turnQ.setFromAxisAngle(TX,.72+.27*w.pressure-.25*twist)
      arm.quaternion.slerp(this.turnQ,r)
      this.turnQ.setFromAxisAngle(TX,1.18+.09*w.pressure)
      elbow.quaternion.slerp(this.turnQ,r)
      this.turnQ.setFromAxisAngle(TZ,side*1.23)
      hand.quaternion.slerp(this.turnQ,r)
      fingers.rotation.z+=r*(side*.083-fingers.rotation.z)
    }
  }
  afterBreathCloth(){
    const actor=this.actor
    if(actor&&this.visitor&&this.walk.phase==='resonance'){
      actor.parts.arms[1].hand.getWorldPosition(this.handSpot)
      this.reef.palm(this.handSpot,this.walk.pressure*ramp(this.walk.held,.19,.62))
    }else this.reef.palm(null,0)
  }
  stageView(){
    if(!this.visitor)return null
    const p=this.visitor.position
    const n=atan2(p.x-shore.x,p.z-shore.z),a=sin(n),b=cos(n)
    // Whichever ear was approached second, keep the open water behind it.
    const bias=this.walk.edge===-1?-1:1
    const lens=this.shot
    const k=ramp(this.walk.held,0,1.1)
    const width=typeof innerWidth==='undefined'?1.77:innerWidth/Math.max(1,innerHeight)
    const far=clamp(1.18/width,1,2.75)
    const r=3.32*far-.31*k,drift=(3.98+.22*k)*far*bias
    lens.focus.set(shore.x+.44*(p.x-shore.x),shore.y+1.04,shore.z+.44*(p.z-shore.z))
    lens.eye.set(shore.x+a*r+b*drift,shore.y+2.35+.28*k,shore.z+b*r-a*drift)
    lens.shot=this.walk.beat===0?'shore-read':'shore-touch'
    lens.fov=47+Math.min(13,Math.max(0,1.07-width)*17)
    return lens
  }
  dispose(){
    if(this.ended)return
    this.close();this.ended=true;this.reef.dispose()
    this.panel?.remove();this.style?.remove();this.key?.remove()
  }
}
const TX=new T.Vector3(1,0,0),TZ=new T.Vector3(0,0,1)
