import {Vector3} from 'three'
import type {SurveySignature} from '../combat/PressureFocus'
import {SurveyOrbit,type SurveyPinch} from '../combat/SurveyOrbit'
import {arrangeSurvey,surveyHeading,type SurveyBounds,type SurveyPoint} from './SurveySignals'
import './nascent-survey.css'

export type SpiritualTrace=Readonly<{
  id:string;at:Vector3;kind:'open'|'ward'|'self';height?:number;label?:string;site?:string;
  pressureable?:boolean;reaction?:string;stamp?:symbol;signature?:SurveySignature
}>
export type SurveyReceipt=Readonly<{ok:boolean;text:string}>
export type SurveyHold=Readonly<{id:string|null;phase:'coupling'|'bearing'|'releasing'|'local';level:number;resisted?:boolean}>
/** Zero samples the old point, positive time advances its lifetime, and a
 * null signal discards it on cancellation outside the open overlay. */
export type SurveyTrail=(dt:number|null)=>Readonly<{x:number;z:number}>|undefined
interface Options{
  trail?:SurveyTrail
  held?:()=>SurveyHold|undefined
  feedback?:(subject:string|null)=>void
  parent:HTMLElement
  edge:number
  terrain:(x:number,z:number)=>number
  roster:()=>readonly SpiritualTrace[]
  pressure:(id:string)=>SurveyReceipt
  body:()=>{at:Vector3;yaw:number}
  requestOpen:()=>void
  onClose:(last:Vector3|null)=>void
  near?:()=>void
}
const element=<K extends keyof HTMLElementTagNameMap>(tag:K,className?:string,text?:string)=>{
  const e=document.createElement(tag);if(className)e.className=className;if(text)e.textContent=text;return e
}
// A button such as 收识 is hidden during pointerup. A synthesized native
// click must not fall through to whatever world HUD control it just uncovered.
// A fresh physical pointerdown (or detail=0 keyboard click) is never blocked.
function suppressTwinClick(touch:PointerEvent){
  const x=touch.clientX,y=touch.clientY
  const remove=()=>{
    clearTimeout(timer)
    window.removeEventListener('click',capture,true)
    window.removeEventListener('pointerdown',remove,true)
  }
  const capture=(click:MouseEvent)=>{
    if(!click.detail||Math.hypot(click.clientX-x,click.clientY-y)>24)return
    click.preventDefault();click.stopImmediatePropagation()
  }
  const timer=window.setTimeout(remove,500)
  window.addEventListener('click',capture,true)
  window.addEventListener('pointerdown',remove,{capture:true,once:true})
}

// WebViews can suppress the synthesized click after a pan/pinch or while a
// second finger is held. Complete an actual stationary touch on pointerup.
function activate(el:HTMLButtonElement,action:()=>void,revision?:()=>number,heldTouch?:()=>void){
  let start:{id:number;x:number;y:number;time:number;revision?:number}|undefined,lastTouch=-Infinity,mouseRevision:number|undefined
  // Enter repeats native clicks, including on the entry focused by 收识.
  // Keep the initial keydown and ordinary assistive clicks native.
  el.addEventListener('keydown',e=>{if(e.repeat&&e.key==='Enter')e.preventDefault()})
  el.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch')lastTouch=performance.now()
    if(!el.disabled&&e.button===0)start={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,revision:revision?.()}
    if(e.pointerType!=='touch'&&e.button===0)mouseRevision=revision?.()
  })
  const cancel=(e:PointerEvent)=>{
    if(start?.id!==e.pointerId)return
    if(e.pointerType==='touch')lastTouch=performance.now()
    else mouseRevision=-1
    start=undefined
  }
  // Moving out and back is still a drag. A pinch, drag or focus loss on
  // the pressure button must never issue a command on the final release.
  el.addEventListener('pointermove',e=>{
    if(start?.id===e.pointerId&&Math.hypot(start.x-e.clientX,start.y-e.clientY)>13)cancel(e)
  })
  el.addEventListener('pointercancel',cancel)
  el.addEventListener('lostpointercapture',cancel)
  el.addEventListener('pointerup',e=>{
    if(e.pointerType==='touch')lastTouch=performance.now()
    if(start?.id!==e.pointerId)return
    const from=start;start=undefined
    if(e.pointerType!=='touch')return
    if(el.disabled||el.hidden||from.revision!==revision?.()||Math.hypot(from.x-e.clientX,from.y-e.clientY)>13||
        !el.contains(document.elementFromPoint(e.clientX,e.clientY)))return
    e.preventDefault();suppressTwinClick(e)
    // Only 切息 opts in. Commit once on a clean release, never on a
    // timer: a drag, rotation or second finger still cancels the hold.
    if(heldTouch&&e.timeStamp-from.time>=500)heldTouch()
    else action()
  })
  el.addEventListener('click',e=>{
    const source=e as MouseEvent&{pointerType?:string;sourceCapabilities?:{firesTouchEvents?:boolean}}
    if(el.disabled||(e.detail!==0&&(mouseRevision!==revision?.()||(source.pointerType==='touch'||source.sourceCapabilities?.firesTouchEvents||
        !source.pointerType&&performance.now()-lastTouch<420))))return
    action()
  })
}
function button(name:string,key:string,action:()=>void,revision?:()=>number,heldTouch?:()=>void){
  const el=element('button','qy-survey-control',name);el.type='button';el.dataset.survey=key;activate(el,action,revision,heldTouch);return el
}
type Mark={node:HTMLButtonElement;trace:SpiritualTrace;visible:boolean;x:number;y:number;handleX?:number;handleY?:number;group:SurveyPoint[];leader:HTMLElement}
type Finger={x:number;y:number;pending?:boolean}
const touchHint='单指拖动 · 双指缩放 · 长按切息回退'
const dist=(a:Finger,b:Finger)=>Math.hypot(a.x-b.x,a.y-b.y)
const setText=(el:HTMLElement,s:string)=>{if(el.textContent!==s)el.textContent=s}

/** Uses projection, not raycast admission: ordinary terrain must never hide a trace. */
export class NascentSurvey {
  private readonly root=element('section','qy-survey')
  readonly entry:HTMLButtonElement
  private readonly launch=element('div','qy-survey-launch')
  readonly orbit:SurveyOrbit
  private readonly marksLayer=element('div','qy-survey-marks')
  private readonly position=element('span','qy-survey-coordinates')
  private readonly statement=element('strong','qy-survey-title','元婴 · 神识巡游')
  private readonly status=element('p','qy-survey-status')
  private readonly target=element('span','qy-survey-target','点选一道灵息')
  private readonly power=element('button','qy-survey-pressure','施加威压 · U')
  private readonly closeButton:HTMLButtonElement
  private readonly rotate:HTMLButtonElement
  private readonly thumb=element('span','qy-survey-meter')
  private readonly overview:HTMLButtonElement
  private readonly follow:HTMLButtonElement
  private readonly next:HTMLButtonElement
  private readonly marks=new Map<string,Mark>()
  private readonly cycle:string[]=[]
  private readonly header=element('header','qy-survey-top')
  private readonly base=element('div','qy-survey-base')
  private readonly measure=new ResizeObserver(()=>{this.dirty=true})
  private dirty=true
  private safeTop=0
  private safeBottom=0
  private readonly pointers=new Map<number,Finger>()
  private readonly ndc=new Vector3()
  private chosen:string|null=null
  private revision=0
  private pressureViewRevision=0
  private readonly gesture=()=>this.revision
  private readonly interrupt=()=>{this.revision++;this.pointers.clear();this.pinch=undefined}
  // A finger on U must not confirm against a newly laid out viewport,
  // even if it rotates back to exactly the same coordinates before release.
  private readonly resized=()=>{if(this.active){this.dirty=true;this.interrupt()}}
  private notice=''
  private noticeActive=false
  private previous?:ReturnType<SurveyTrail>
  private health=false
  private immersive=false
  private turnMode=false
  private dragTurns=false
  private pinch?:SurveyPinch
  private readonly touchHelp=element('span','qy-survey-touch',touchHint)
  private receipt=0
  constructor(private readonly opt:Options){
    this.orbit=new SurveyOrbit(opt.edge,opt.terrain)
    this.entry=button('神识巡游 · K','enter',opt.requestOpen)
    this.entry.classList.add('qy-survey-entry')
    this.entry.setAttribute('aria-keyshortcuts','K')
    const control=(name:string,key:string,action:()=>void)=>button(name,key,action,this.gesture)
    this.closeButton=control('收识回身','exit',()=>this.close())
    this.closeButton.setAttribute('aria-keyshortcuts','Escape K')
    this.overview=control('总览','overview',()=>this.showOverview())
    this.overview.setAttribute('aria-label','全图总览')
    this.overview.setAttribute('aria-keyshortcuts','M')
    this.overview.title='M · 当前地图总览'
    this.next=button('切息','next',()=>this.selectNext(),this.gesture,()=>this.selectNext(true))
    this.next.setAttribute('aria-label','切换灵息')
    this.next.setAttribute('aria-description','点按下一道，长按半秒松开选上一道')
    this.next.setAttribute('aria-keyshortcuts','F Shift+F')
    this.next.title='F 下一道灵息 · Shift + F 上一道'
    this.next.disabled=true
    this.follow=control('循息','follow',()=>this.center())
    this.follow.setAttribute('aria-keyshortcuts','R')
    this.follow.title='R 循息靠近'
    this.follow.disabled=true
    const home=control('归位','home',()=>{const b=opt.body();this.orbit.start(b.at,b.yaw)})
    this.rotate=control('旋转','rotate',()=>{
      this.turnMode=!this.turnMode
      this.touchHelp.textContent=this.turnMode?'旋转中 · 单指转向 · 双指上下升降':touchHint
      this.rotate.setAttribute('aria-pressed',String(this.turnMode))
      this.root.classList.toggle('qy-survey-turn',this.turnMode)
    })
    this.rotate.setAttribute('aria-label','旋转视角')
    this.rotate.setAttribute('aria-pressed','false')
    const near=control('放大','zoom-in',()=>this.zoom(.68))
    const far=control('缩小','zoom-out',()=>this.zoom(1.48))
    const title=element('div','qy-survey-heading')
    const help=element('span','qy-survey-help')
    help.append(element('span','qy-survey-mouse','M 全图总览 · WASD 平移 · 方向键旋转 · E/Q 升降 · 滚轮缩放'),
      this.touchHelp)
    title.append(this.statement,this.position,help)
    this.header.append(title,this.closeButton)
    const controls=element('div','qy-survey-tools');controls.append(this.overview,this.next,this.follow,home,this.rotate,near,far)
    const result=element('div','qy-survey-read')
    this.status.role='status';this.status.setAttribute('aria-live','polite')
    this.power.type='button';this.power.dataset.survey='pressure';this.power.disabled=true
    this.power.setAttribute('aria-keyshortcuts','U');activate(this.power,()=>this.press(),()=>this.revision+this.pressureViewRevision)
    result.append(this.target,this.power,this.status)
    this.base.append(result,controls)
    const reticle=element('div','qy-survey-reticle');reticle.setAttribute('aria-hidden','true')
    this.thumb.setAttribute('aria-hidden','true');reticle.append(this.thumb)
    this.root.setAttribute('aria-label','元婴神识全图视角')
    this.root.hidden=true;this.entry.hidden=true
    this.root.append(reticle,this.marksLayer,this.header,this.base)
    this.measure.observe(this.root);this.measure.observe(this.header);this.measure.observe(this.base)
    this.launch.hidden=true;this.launch.append(this.entry)
    if(opt.near)this.launch.append(button('近察','near',opt.near))
    opt.parent.append(this.launch,this.root)
    window.addEventListener('blur',this.interrupt)
    window.addEventListener('resize',this.resized)
    this.root.addEventListener('contextmenu',e=>e.preventDefault())
    this.root.addEventListener('wheel',e=>{
      if(!this.active)return
      e.preventDefault()
      const factor=Math.exp(Math.min(600,Math.max(-600,e.deltaY))*.00185)
      this.zoom(factor,this.turnMode?undefined:this.mapAnchor({x:e.clientX,y:e.clientY}))
    },{passive:false})
    this.root.addEventListener('pointerdown',e=>this.begin(e))
    this.root.addEventListener('pointermove',e=>this.drag(e))
    // TouchEvent keeps both contacts in one sample even on WebViews which
    // coalesce pointermove or drop a captured secondary pointer.
    this.root.addEventListener('touchstart',e=>{
      if(e.touches.length>1)this.revision++
      this.touchZoom(e,false)
    },{passive:false})
    this.root.addEventListener('touchmove',e=>this.touchZoom(e,true),{passive:false})
    for(const name of ['touchend','touchcancel'] as const)
      this.root.addEventListener(name,e=>{
        if(e.touches.length!==2){
          if(this.pinch)this.pointers.clear()
          this.pinch=undefined
        }
      })
    for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)
      this.root.addEventListener(type,e=>{
        if(type==='lostpointercapture'&&e.target!==this.root&&this.root.hasPointerCapture(e.pointerId))return
        this.pointers.delete(e.pointerId)
      })
    this.root.addEventListener('keydown',e=>{
      if(!this.active||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return
      if(e.code==='Space'&&e.target instanceof HTMLButtonElement){
        e.preventDefault();e.stopPropagation();e.target.click();return
      }
      if(e.key==='+'||e.key==='='){e.preventDefault();this.zoom(.72)}
      if(e.key==='-'){e.preventDefault();this.zoom(1.38)}
    })
  }
  /** A wheel, +/- or zoom button may reframe the chosen trace while a
   * pressure pointer is down. A blocked/zero zoom is not a new view. */
  private zoom(factor:number,anchor?:Finger){
    const before=this.orbit.distance
    if(anchor)this.orbit.zoomAt(factor,anchor.x,anchor.y,innerHeight)
    else this.orbit.zoom(factor)
    if(this.orbit.distance!==before)this.pressureViewRevision++
  }
  get active(){return this.immersive}
  available(enabled:boolean){
    this.health=enabled
    this.entry.hidden=this.launch.hidden=!enabled||this.active
  }
  open(){
    if(this.active||!this.health)return false
    const {at,yaw}=this.opt.body()
    if(![at.x,at.y,at.z].every(Number.isFinite))return false
    this.orbit.start(at,yaw)
    this.orbit.place(innerWidth,innerHeight)
    this.immersive=true;this.entry.hidden=this.launch.hidden=true;this.root.hidden=false
    this.touchHelp.textContent=touchHint
    this.turnMode=false;this.root.classList.remove('qy-survey-turn');this.rotate.setAttribute('aria-pressed','false')
    this.chosen=null;this.notice='';this.noticeActive=false;this.receipt=0;this.dirty=true
    this.previous=this.opt.trail?.(0)
    document.body.classList.add('qy-survey-open')
    this.project()
    this.closeButton.focus({preventScroll:true})
    return true
  }
  close(restoreFocus=true){
    if(!this.active)return
    if(restoreFocus&&this.chosen){this.orbit.place(innerWidth,innerHeight);this.project()}
    const t=restoreFocus&&this.chosen?this.marks.get(this.chosen)?.trace:undefined
    const last=t?.kind==='open'&&t.pressureable?t.at.clone():null
    this.previous=undefined
    this.immersive=false;this.root.hidden=true;this.entry.hidden=this.launch.hidden=!this.health
    this.revision++;this.chosen=null;this.pinch=undefined;this.pointers.clear()
    document.body.classList.remove('qy-survey-open')
    this.root.classList.remove('qy-survey-cast')
    this.opt.onClose(last)
    if(restoreFocus&&!this.entry.hidden)this.entry.focus({preventScroll:true})
  }
  dispose(){
    window.removeEventListener('blur',this.interrupt);window.removeEventListener('resize',this.resized)
    this.measure.disconnect();this.close(false);this.root.remove();this.launch.remove();this.marks.clear()
  }
  private choose(id:string){
    const mark=this.marks.get(id)
    if(!this.active||!mark?.visible)return
    this.revision++;this.chosen=id;this.notice='';this.noticeActive=false;this.receipt=0
    this.root.classList.remove('qy-survey-cast')
    this.project()
  }
  showOverview(){
    if(!this.active)return
    // The same one-shot view as the touch button. A finger still on
    // 施压 must be lifted and pressed again after changing the view.
    this.revision++
    this.orbit.overview()
  }
  /** Explicit cycling never auto-casts or resolves a ward. On a wide map
   * each member remains individually selectable, even when badges coalesce. */
  selectNext(backwards=false){
    if(!this.active)return
    // Follow, overview or a gesture can move the camera before the next
    // frame. Cycle in that view, not the last painted roster.
    this.orbit.place(innerWidth,innerHeight);this.project()
    if(!this.cycle.length)return
    const n=this.cycle.length,i=this.chosen?this.cycle.indexOf(this.chosen):-1
    this.choose(this.cycle[i<0?(backwards?n-1:0):(i+(backwards?-1:1)+n)%n])
  }
  center(){
    const mark=this.chosen?this.marks.get(this.chosen):undefined
    if(!this.active)return
    if(mark?.visible){
      // A press started in the previous camera must be released and retried.
      this.revision++
      const {at,height=1,kind,pressureable}=mark.trace
      this.orbit.setCenter(at.x,at.z)
      this.orbit.pitch=.52;this.orbit.distance=22;this.orbit.elevation=0
      // R is a single framing command, not a follow lock. The 17 m
      // colossus trace used to jump above the screen and lose selection.
      // Keep the old human framing; never infer a height behind a ward.
      if(kind==='open'&&pressureable){
        const lift=at.y+height-(this.opt.terrain(at.x,at.z)+1.4)
        if(lift>3)this.orbit.height(lift)
        if(Number.isFinite(height)&&height>6&&innerWidth>0&&innerHeight>0){
          const half=innerHeight*.5
          const room=Math.max(innerHeight*.14,Math.min(half-this.safeTop,this.safeBottom-half))
          this.orbit.distance=height*Math.max(3.5,1.95*innerHeight/innerWidth,.9*innerHeight/room)
        }
      }
      return
    }
    const clue=!this.chosen&&this.opt.trail?.(0)
    if(!clue||!Number.isFinite(clue.x+clue.z))return
    // Revisit the old coordinates, not the person. Require a fresh tap
    // on a live trace before another pressure command can be admitted.
    this.orbit.setCenter(clue.x,clue.z)
    this.orbit.pitch=.63;this.orbit.distance=32;this.orbit.elevation=0
    this.revision++;this.notice='已到残息旧址 · 重新点选灵息方可施压'
    this.receipt=2.4;this.noticeActive=false
    this.orbit.place(innerWidth,innerHeight)
    this.project()
  }
  /** U can only act on the chosen, currently projected live trace, not on
   * whatever used to occupy that screen space before a zoom/drag. */
  press(){
    if(!this.active||!this.chosen||this.opt.held?.())return
    // A wheel/drag may have changed the orbit since the last frame.
    // Resolve visibility again; never fall back to whichever trace is now near.
    this.orbit.place(innerWidth,innerHeight);this.project()
    const mark=this.chosen?this.marks.get(this.chosen):undefined,live=mark?.trace
    if(!mark?.visible||mark.node.hidden||!live||live.kind!=='open'||!live.pressureable)return
    this.revision++
    const result=this.opt.pressure(live.id)
    this.notice=result.text;this.noticeActive=result.ok;this.receipt=result.ok?3.6:2.3
    this.root.classList.toggle('qy-survey-cast',result.ok)
    this.read()
  }
  step(dt:number,down:(key:string)=>boolean){
    if(!this.active)return
    const h=Math.max(0,Math.min(.065,dt))
    this.previous=this.opt.trail?.(h)
    const a=Number(down('KeyD'))-Number(down('KeyA')),b=Number(down('KeyW'))-Number(down('KeyS'))
    const rapid=down('ShiftLeft')||down('ShiftRight')
    const speed=Math.min(1720,Math.max(21,this.orbit.distance*1.45))*(rapid?2.3:1)
    const diag=a&&b ? .70710678 : 1
    const turn=Number(down('ArrowRight'))-Number(down('ArrowLeft')),tilt=Number(down('ArrowUp'))-Number(down('ArrowDown'))
    const lift=Number(down('KeyE'))-Number(down('KeyQ')),o=this.orbit
    const x=o.focus.x,z=o.focus.z,yaw=o.yaw,pitch=o.pitch,elevation=o.elevation
    o.move(a*speed*h*diag,b*speed*h*diag,rapid?0:h)
    o.turn(turn*h*1.63,tilt*h*1.05)
    o.height(lift*Math.min(210,speed*.52)*h)
    // Only a physical confirmation begun before a real change is stale.
    // Passive camera settling, opposing keys and blocked axes leave it valid.
    if(h>0&&(((a||b)&&(x!==o.focus.x||z!==o.focus.z))||(turn&&yaw!==o.yaw)||
      (tilt&&pitch!==o.pitch)||(lift&&elevation!==o.elevation)))this.pressureViewRevision++
    this.orbit.place(innerWidth,innerHeight,h)
    this.receipt=Math.max(0,this.receipt-h)
    if(!this.receipt)this.root.classList.remove('qy-survey-cast')
    this.project()
  }
  /** An already selected and exposed signal, never the nearest guess.
   * Reference the projected height, so a tall guardian can be framed in full. */
  inspection(){
    if(!this.active||!this.chosen)return
    const mark=this.marks.get(this.chosen)
    if(!mark?.visible||mark.node.hidden)return
    const t=mark.trace
    if(t.kind!=='open'||!t.pressureable||!t.stamp||t.signature!=='机关'&&t.signature!=='妖异')return
    const p=this.orbit.camera.position,h=t.height??1,reach=Math.max(86,Math.min(120,h*7))
    if((p.x-t.at.x)**2+(p.y-t.at.y-h)**2+(p.z-t.at.z)**2<reach*reach)return t
  }
  private display(t:SpiritualTrace){
    if(t.kind==='ward')return '禁制遮掩'
    if(t.kind==='self')return '本体'
    if(!t.signature)return t.label??'修士气息'
    return this.chosen===t.id&&this.inspection()===t?t.signature+'灵息':'未明灵息'
  }
  private hideMark(node:HTMLButtonElement){
    if(!node.hidden){
      node.hidden=true
      node.removeAttribute('aria-label');node.removeAttribute('aria-description')
      setText(node.lastElementChild as HTMLElement,'')
    }
    if(node.getAttribute('aria-pressed')==='true')node.setAttribute('aria-pressed','false')
    if(node.dataset.reaction)node.dataset.reaction=''
  }
  private project(){
    const next=new Set<string>(),c=this.orbit.camera,w=innerWidth,h=innerHeight
    const points:SurveyPoint[]=[],clear:SurveyBounds[]=[]
    // A standing witness can become half as tall during U. Leave the
    // projected body clear, with stable handholds even if F cycles or a
    // pose changes. At normal K distance and overview nothing is lifted.
    const zoom=Math.max(0,Math.min(1,(48-this.orbit.distance)/16))
    const rise=zoom*(18+Math.min(24,h*.23/this.orbit.distance))
    this.cycle.length=0
    if(this.dirty){
      this.safeTop=Math.max(24,this.header.getBoundingClientRect().bottom+25)
      this.safeBottom=Math.min(h-24,this.base.getBoundingClientRect().top-27)
      this.dirty=false
    }
    for(const trace of this.opt.roster()){
      if(next.has(trace.id)||![trace.at.x,trace.at.y,trace.at.z].every(Number.isFinite))continue
      next.add(trace.id)
      let mark=this.marks.get(trace.id)
      if(!mark){
        const node=element('button','qy-survey-signal');node.type='button'
        const spirit=element('i','qy-survey-spirit')
        spirit.setAttribute('aria-hidden','true')
        spirit.innerHTML='<svg viewBox="0 0 20 20" focusable="false"><circle cx="10" cy="5.4" r="2.55"/><path d="M4 15.9 6.6 10l3.4-1 3.4 1 2.6 5.9-2.8-.25-1.15-.9L10 17.2l-2.1-2.45-1.1.9z"/></svg>'
        const leader=element('i','qy-survey-leader')
        leader.setAttribute('aria-hidden','true')
        node.append(leader,spirit,element('span','qy-survey-signal-name'))
        const id=trace.id
        activate(node,()=>{
          const current=this.marks.get(id)
          if(!this.active||!current?.visible||current.node.hidden)return
          const group=current.group
          if(group.length>1&&id===this.chosen){
            const i=group.findIndex(x=>x.id===id)
            this.choose(group[(i+1)%group.length].id)
          }else this.choose(id)
        },this.gesture)
        mark={node,trace,visible:false,x:0,y:0,group:[],leader}
        this.marks.set(trace.id,mark);this.marksLayer.append(node)
      }
      // Same slot is not necessarily the same person after a respawn.
      // A lost/replaced or newly warded subject requires a fresh choice.
      if(mark.trace.stamp!==trace.stamp||mark.trace.kind!==trace.kind||mark.trace.pressureable!==trace.pressureable){
        this.revision++
        if(this.chosen===trace.id){
          this.chosen=null;this.notice='气息有变 · 请重新点选';this.noticeActive=false;this.receipt=1.7
          this.root.classList.remove('qy-survey-cast')
        }
      }
      mark.trace=trace
      this.ndc.copy(trace.at);this.ndc.y+=trace.height??1.0;this.ndc.project(c)
      const x=(this.ndc.x*.5+.5)*w,y=(.5-this.ndc.y*.5)*h
      // Refresh reused HTML markers, then expose only onscreen points to pointer and tab.
      const visible=this.ndc.z>-1&&this.ndc.z<1&&x>=23&&y>=23&&x<=w-23&&y<=h-23
      mark.visible=visible
      if(!visible){this.hideMark(mark.node);continue}
      mark.x=x;mark.y=y
      const lift=trace.kind==='open'&&trace.pressureable?rise:0
      points.push({id:trace.id,kind:trace.kind,x,y:y-lift})
      if(lift>12){
        const foot=this.ndc.copy(trace.at).project(c),xf=(.5+foot.x*.5)*w,yf=(.5-foot.y*.5)*h
        const size=Math.min(52,h/Math.max(6,c.position.distanceTo(trace.at))),gap=14+size*.48
        clear.push({left:Math.min(x,xf)-gap,right:Math.max(x,xf)+gap,top:y-14-size*.14,bottom:Math.max(y,yf)+14+size*.26})
      }
      if(trace.kind==='open'&&trace.pressureable)this.cycle.push(trace.id)
    }
    for(const [id,mark] of this.marks){if(!next.has(id)){mark.node.remove();this.marks.delete(id)}}
    if(this.chosen&&!this.marks.get(this.chosen)?.visible){
      this.revision++;this.chosen=null;this.notice='';this.receipt=0;this.root.classList.remove('qy-survey-cast')
    }
    const body=this.opt.body().at
    // Stable range order separates selection from draw order and zoom.
    const range=(id:string)=>{const at=this.marks.get(id)!.trace.at;return (at.x-body.x)**2+(at.z-body.z)**2}
    this.cycle.sort((a,b)=>range(a)-range(b))
    const enoughRoom=this.safeBottom-this.safeTop>=48
    const bounds={left:24,right:w-24,top:enoughRoom?this.safeTop:24,bottom:enoughRoom?this.safeBottom:h-24}
    const wide=this.orbit.distance>=215
    this.root.classList.toggle('qy-survey-closeup',rise>12)
    for(const h of arrangeSurvey(points,bounds,wide,clear)){
      const head=h.members.find(p=>p.id===this.chosen)??h.members[0]
      const m=this.marks.get(head.id)!,el=m.node,t=m.trace,active=t.id===this.chosen
      m.handleX=h.x;m.handleY=h.y
      for(const p of h.members){
        const part=this.marks.get(p.id)!
        part.group=h.members
        if(part!==m)this.hideMark(part.node)
      }
      if(el.hidden)el.hidden=false
      if(el.dataset.kind!==t.kind)el.dataset.kind=t.kind
      if(el.dataset.reaction!==(t.reaction??''))el.dataset.reaction=t.reaction??''
      if(el.getAttribute('aria-pressed')!==String(active))el.setAttribute('aria-pressed',String(active))
      const caption=this.display(t),size=h.members.length
      if(el.getAttribute('aria-label')!==caption)el.setAttribute('aria-label',caption)
      if(size>1){
        if(el.dataset.count!==String(size))el.dataset.count=String(size)
      }else if(el.dataset.count)delete el.dataset.count
      // Keep the leader pointing at the true coordinate, not at the
      // handle's proposed position; finish just short of the live pose.
      const x=m.x-h.x,y=m.y-h.y,offsetLine=t.kind==='open'&&t.pressureable&&y>0?rise*.26:0
      const length=Math.hypot(x,y)-offsetLine
      if(m.leader.hidden!==(length<14))m.leader.hidden=length<14
      if(length>=14){
        m.leader.style.width=length.toFixed(1)+'px'
        m.leader.style.transform='rotate('+Math.atan2(y,x).toFixed(4)+'rad)'
      }
      const pos='translate3d('+(+h.x.toFixed(1))+'px, '+(+h.y.toFixed(1))+'px, 0px) translate(-50%, -50%)'
      if(el.style.transform!==pos)el.style.transform=pos
      // A named landmark is map information, not the cultivator's name or
      // realm. Keep the settlement legible on the distant north-up survey.
      const name=el.lastElementChild as HTMLElement
      const site=wide&&t.kind==='open'&&t.site&&h.members.every(p=>this.marks.get(p.id)?.trace.site===t.site)?t.site:''
      const dx=t.at.x-body.x,dz=t.at.z-body.z
      const sub=site?site+' · '+surveyHeading(dx,dz)+' '+Math.round(Math.hypot(dx,dz))+' 米':caption
      const side=site&&h.y>bounds.top+26?'above':site?'below':''
      if(el.dataset.site!==side)el.dataset.site=side
      const half=site?65:t.label?60:t.kind==='self'?22:35
      const offset=Math.max(half-h.x,Math.min(0,w-half-h.x))
      const shift=(+offset.toFixed(1))+'px'
      if(name.style.marginLeft!==shift)name.style.marginLeft=shift
      const detail=size>1?sub+'；此处 '+size+' 道，重复点按可切换':''
      if(detail&&el.getAttribute('aria-description')!==detail)el.setAttribute('aria-description',detail)
      if(!detail&&el.hasAttribute('aria-description'))el.removeAttribute('aria-description')
      setText(name,sub)
    }
    const focus=this.orbit.focus
    const heading=['北','东北','东','东南','南','西南','西','西北'][(Math.round(this.orbit.yaw/(Math.PI/4))+8)%8]
    const gap=Math.round(Math.hypot(focus.x-this.opt.body().at.x,focus.z-this.opt.body().at.z))
    const dy=Math.round(this.orbit.elevation)
    const elevation=dy?' · 视点 '+(dy>0?'+':'')+dy+' m':''
    setText(this.position,heading+' ｜ '+Math.round(focus.x)+'，'+Math.round(focus.z)+' ｜ 离本体 '+gap+' m · 镜距 '+Math.round(this.orbit.distance)+' m'+elevation)
    // Announce map edges, not polling changes in screen pixels.
    this.root.dataset.edge=String(Math.max(Math.abs(focus.x),Math.abs(focus.z))>=this.orbit.edge-.01)
    this.thumb.style.transform='rotate('+this.orbit.yaw.toFixed(4)+'rad)'
    this.read()
  }
  private read(){
    const mark=this.chosen?this.marks.get(this.chosen):undefined,t=mark?.trace
    const index=this.chosen?this.cycle.indexOf(this.chosen):-1,n=this.cycle.length
    if(this.next.disabled!==!n)this.next.disabled=!n
    const clue=t?undefined:this.previous
    const canFollow=!!(mark?.visible||clue)
    if(this.follow.disabled===canFollow)this.follow.disabled=!canFollow
    setText(this.follow,clue?'复探':'循息')
    const title=clue?'R 复探上次位置 · 不会自动选人':'R 循息靠近'
    if(this.follow.title!==title)this.follow.title=title
    const held=this.opt.held?.()
    const enabled=!!(mark?.visible&&t?.kind==='open'&&t.pressureable)
    const phase=held?.phase,local=phase==='local',onOther=!!held&&held.id!==this.chosen
    if(this.power.disabled!==(!enabled||!!held))this.power.disabled=!enabled||!!held
    // A rejected attempt also owns a short release interval. It never
    // indicates pressure landing, including after choosing a different mark.
    const pressureText=!held?'施加威压 · U':held.resisted?(onOther?'上一道抗住':'目标抗住'):
      local?'近身施压中':phase==='releasing'?'威势回落':onOther?'正在施压':phase==='coupling'?'威压落下':'威压维持'
    setText(this.power,pressureText)
    if(held){
      this.power.dataset.held=held.resisted?'resisted':phase!
      this.power.style.setProperty('--qy-hold',Math.max(0,Math.min(1,held.level)).toFixed(3))
    }else if(this.power.dataset.held){
      delete this.power.dataset.held
      this.power.style.removeProperty('--qy-hold')
    }
    const at=this.opt.body().at,dx=(t?.at.x??at.x)-at.x,dz=(t?.at.z??at.z)-at.z
    const bearing=t&&t.kind!=='self'?surveyHeading(dx,dz)+' '+Math.round(Math.hypot(dx,dz))+' 米':''
    const count=index>=0?' '+(index+1)+'/'+n:''
    setText(this.target,t?this.display(t)+count:n?n+' 道可选灵息':'此处未见灵息')
    if(!held&&this.opt.held&&this.noticeActive&&this.receipt>0){
      this.notice='威势已散 · 可继续查探'
      this.noticeActive=false
      this.receipt=Math.min(this.receipt,1)
      this.root.classList.remove('qy-survey-cast')
    }
    let result:string
    if(local)result='近身威压尚未散去，稍候再试。'
    else if(onOther)result=held.resisted?'上一道灵息抗住 · 未转向当前目标':'上一道威压未散 · 不会转向其他灵息'
    else if(this.notice&&this.receipt>0)result=this.notice
    else if(t?.kind==='ward')result='看见禁制方位，未能锁定其内气息。'
    else if(t?.kind==='self')result='本体留在原处，收识即可返回。'
    else if(t)result=t.reaction||'距本体 · '+bearing+' · '+(mark&&mark.group.length>1?'再点切换同处灵息':'循息拉近查看')
    else if(clue){
      const x=clue.x-at.x,z=clue.z-at.z
      result='残息 · '+surveyHeading(x,z)+' '+Math.round(Math.hypot(x,z))+' 米 · '+(matchMedia('(pointer: coarse)').matches?'点复探':'R 复探')+'查看旧址'
    }else if(!n)result=matchMedia('(pointer: coarse)').matches?'拖动或切到总览查探其他方位':'按 M 看全图，或拖动查探其他方位'
    else result=matchMedia('(pointer: coarse)').matches?'切息：点按下一道，长按上一道':'点选灵息或按 F 切换 · R 循息 · U 施压'
    setText(this.status,result)
    this.opt.feedback?.(enabled&&this.noticeActive&&held?.id===this.chosen?this.chosen:null)
  }
  private begin(e:PointerEvent){
    if(!this.active||e.button>2)return
    const control=(e.target as HTMLElement).closest('button')
    if(control&&!control.classList.contains('qy-survey-signal'))return
    if(!this.pointers.size)this.dragTurns=e.button===2||this.turnMode
    this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pending:!!control})
    if(!control){this.root.setPointerCapture(e.pointerId);e.preventDefault()}
  }
  /** A 46 px button can have been displaced to avoid another marker.
   * Magnify its real projection, not its padding or a ward behind it.
   * No lookup outside the already visible handles, no target selection. */
  private mapAnchor(p:Finger):Finger{
    if(!this.turnMode&&this.orbit.distance>=215)for(const m of this.marks.values()){
      if(!m.visible||m.node.hidden||m.trace.kind!=='open'||!m.trace.pressureable)continue
      if(m.handleX!==undefined&&m.handleY!==undefined&&Math.hypot(p.x-m.handleX,p.y-m.handleY)<=18)return {x:m.x,y:m.y}
    }
    return p
  }
  private touchZoom(e:TouchEvent,update:boolean){
    if(!this.active||e.touches.length!==2){this.pinch=undefined;return}
    const [a,b]=Array.from(e.touches)
    const now={x:(a.clientX+b.clientX)*.5,y:(a.clientY+b.clientY)*.5,gap:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
    const prev=this.pinch
    this.pinch=update&&prev?this.orbit.twoFingers(prev,now,this.turnMode,innerHeight,this.mapAnchor(prev)):now
    if(e.cancelable)e.preventDefault()
  }
  private drag(e:PointerEvent){
    const a=this.pointers.get(e.pointerId)
    if(!this.active||!a)return
    const b={x:e.clientX,y:e.clientY},dx=b.x-a.x,dy=b.y-a.y
    if(a.pending){
      if(Math.hypot(dx,dy)<=13)return
      this.revision++
      this.root.setPointerCapture(e.pointerId)
    }
    this.pointers.set(e.pointerId,b)
    if(e.pointerType==='touch'&&(this.pointers.size>1||this.pinch))return
    if(this.pointers.size>1){
      const peer=[...this.pointers].find(([id])=>id!==e.pointerId)?.[1]
      if(!peer)return
      const before=dist(a,peer),after=dist(b,peer)
      if(before>6&&after>6)this.orbit.zoom(before/after)
      this.orbit.pan(dx*.5,dy*.5,innerHeight)
    }else if(this.dragTurns)this.orbit.turn(dx*.007,dy*.007)
    else this.orbit.pan(dx,dy,innerHeight)
    e.preventDefault()
  }
}
