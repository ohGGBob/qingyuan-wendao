import './sense-status.css'
export type SenseReadout={phase:'idle'|'sweep'|'focus'|'echo'|'verified';title:string;detail:string;secondary?:string;canVerify:boolean;replayReady?:boolean;phaseProgress?:number}
type Command='K'|'F'|'cancel'
const mk=<T extends keyof HTMLElementTagNameMap>(tag:T,name?:string)=>{
 const e=document.createElement(tag);if(name)e.className=name;return e
}
/** A second touch can activate a skill while the first owns movement; it does
 * not produce a native click in Chromium/WebView. Keep click for keyboards. */
function bindSenseButton(node:HTMLButtonElement,run:()=>void,canUse:()=>boolean,intent:()=>number){
 let down:{id:number;x:number;y:number;intent:number}|undefined
 let mouse:{id:number;x:number;y:number;intent:number}|undefined
 let last=-Infinity
 node.addEventListener('pointerdown',e=>{
  e.stopPropagation()
  if(e.pointerType==='touch'&&!down&&canUse()&&!node.hidden&&!node.disabled){
   down={id:e.pointerId,x:e.clientX,y:e.clientY,intent:intent()}
  }else if(e.pointerType!=='touch'&&e.button===0){
   mouse=canUse()&&!node.hidden&&!node.disabled?{id:e.pointerId,x:e.clientX,y:e.clientY,intent:intent()}:undefined
  }
 })
 const forget=(e:PointerEvent)=>{if(down?.id===e.pointerId)down=undefined}
 node.addEventListener('pointercancel',e=>{forget(e);if(mouse?.id===e.pointerId)mouse=undefined})
 node.addEventListener('lostpointercapture',forget)
 node.addEventListener('pointerup',e=>{
  e.stopPropagation()
  if(e.pointerType!=='touch'||down?.id!==e.pointerId)return
  const start=down;down=undefined;last=performance.now()
  // K can change meaning without changing its key label. Require a new
  // touch if the advertised action changed or the panel closed in between.
  if(!canUse()||node.hidden||node.disabled||start.intent!==intent()||Math.hypot(e.clientX-start.x,e.clientY-start.y)>12)return
  if(!node.contains(document.elementFromPoint(e.clientX,e.clientY)))return
  run()
 })
 node.addEventListener('click',e=>{
  e.stopPropagation()
  const source=e as MouseEvent&{pointerType?:string;sourceCapabilities?:{firesTouchEvents?:boolean}}
  if(!canUse()||node.disabled||node.hidden||source.pointerType==='touch'||source.sourceCapabilities?.firesTouchEvents)return
  if(e.detail!==0&&!source.pointerType&&performance.now()-last<420)return
  // Physical clicks must still refer to what the player pressed. Keyboard
  // and accessibility activation (detail 0) deliberately use the current action.
  if(e.detail!==0){
   const start=mouse;mouse=undefined
   if(!start||start.intent!==intent()||Math.hypot(e.clientX-start.x,e.clientY-start.y)>12)return
  }
  run()
 })
}
export class SenseStatusHud{
 readonly root=mk('section','qy-sense-readout')
 private readonly stage=mk('strong','qy-sense-stage')
 private readonly detail=mk('span','qy-sense-detail')
 private readonly secondary=mk('span','qy-sense-second')
 private readonly meter=mk('div','qy-sense-meter')
 private readonly apply=mk('button','qy-sense-button')
 private readonly stop=mk('button','qy-sense-stop')
 private signature=''
 private visibilityEpoch=0
 private applyEpoch=0
 private currentAction=''
 constructor(parent:HTMLElement,trigger:(command:Command)=>void,private readonly omitIdle=false,private readonly nearOnly=false){
  const label=mk('span','qy-sense-prefix');label.textContent='神识'
  const title=mk('header');title.append(label,this.stage);this.root.setAttribute('aria-label','神识状态')
  const body=mk('div','qy-sense-info');body.append(title,this.detail,this.secondary,this.meter)
  this.detail.setAttribute('role','status');this.detail.setAttribute('aria-live','polite');this.detail.setAttribute('aria-atomic','true')
  this.meter.setAttribute('aria-hidden','true');this.secondary.setAttribute('aria-live','polite');this.secondary.setAttribute('aria-atomic','true')
  const controls=mk('div','qy-sense-controls')
  for(const b of [this.stop,this.apply]){b.type='button';controls.append(b)}
  bindSenseButton(this.apply,()=>trigger(this.apply.dataset.cmd==='F'?'F':'K'),()=>!this.root.hidden,()=>this.applyEpoch)
  bindSenseButton(this.stop,()=>trigger('cancel'),()=>!this.root.hidden,()=>this.visibilityEpoch)
  this.stop.textContent='收回';this.stop.setAttribute('aria-label','收回神识')
  this.root.append(body,controls);this.root.hidden=true;parent.append(this.root)
 }
 paint(data:SenseReadout,masked=false){
  this.setHidden(masked||(this.omitIdle&&data.phase==='idle'))
  if(this.root.hidden)return
  const value=Number.isFinite(data.phaseProgress)?Math.max(0,Math.min(1,data.phaseProgress??0)):0
  this.meter.style.transform='scaleX('+value.toFixed(3)+')'
  const s=[data.phase,data.title,data.detail,data.secondary,data.canVerify,data.replayReady].join('|')
  if(s===this.signature)return
  this.signature=s;this.root.dataset.phase=data.phase
  this.stage.textContent=data.title;this.detail.textContent=data.detail
  this.secondary.hidden=!data.secondary;this.secondary.textContent=data.secondary??''
  const action=data.canVerify?'verify':data.replayReady?'replay':data.phase==='verified'?'unavailable':data.phase==='sweep'?'focus':data.phase==='focus'?'widen':'probe'
  if(action!==this.currentAction){this.currentAction=action;this.applyEpoch++}
  this.apply.dataset.cmd=action==='verify'?'F':action==='replay'?'replay':'K'
  this.apply.textContent=({verify:'F  验明',replay:'K  重演',focus:'K  凝识',widen:'K  放宽',probe:'K  探查',unavailable:''})[action]
  if(this.nearOnly&&action!=='verify')this.apply.textContent=this.apply.textContent.replace(/^K\s+/, '')
  this.apply.hidden=action==='unavailable'
  this.stop.hidden=data.phase==='idle'||data.phase==='verified'
 }
 private setHidden(value:boolean){
  if(value&&!this.root.hidden){this.visibilityEpoch++;this.applyEpoch++}
  this.root.hidden=value
 }
 clear(){this.setHidden(true);this.signature=''}
 dispose(){this.setHidden(true);this.root.remove()}
}
