import {MathUtils,Scene,Vector3 as V} from 'three'
import type {Player} from '../types'
import type {WardAudienceRoom} from '../world/harbor/WardAudienceRoom'
import {makeSoloYan} from './WardReturnParley'
import {WardXiFolio} from './WardXiFolio'
import {moBriefing,readyToDepart,isBriefLeaf,type BriefLeaf,type XiReceipt} from './WardXiRules'

type Proof=Extract<XiReceipt,{part:112}>
const ease=MathUtils.smootherstep
const pages={
 open:{who:'严氏',line:'韩公子，庄里的情形和欧阳飞天的事，你想先听哪一桩？',label:'先听山庄',hold:.83},
 house:{who:'独霸山庄',line:'严氏细说了独霸山庄的情形。昨日约定，墨府的对头虽不止一家，韩立只管这一家。',label:'再听其人',hold:1.16},
 man:{who:'欧阳飞天',line:'严氏说起欧阳飞天。韩立想起昨日听到的另一个名字：吴剑鸣是此人的七弟子。',label:'再听山庄',hold:1.18},
 horse:{who:'严氏',line:'马已替公子备好了。',label:'记下两桩事',hold:1.03},
} as const
type Page=keyof typeof pages
export class XiFolioReading{
 private first?:BriefLeaf
 private seen=0
 private closed=false
 private t=0
 private at:Page='open'
 private live=false
 get page(){return this.at}
 get elapsed(){return this.t}
 get leaf(){return isBriefLeaf(this.at)?this.at:undefined}
 get details(){return pages[this.at]}
 get seenBoth(){return this.seen===3}
 get ready(){return !this.closed&&this.live&&this.t>=this.details.hold}
 get spread(){return this.at==='open'?ease(this.t,0,.8):this.at==='horse'?1-ease(this.t,.08,.84):1}
 get label(){return this.leaf&&this.seenBoth?'听她说完':this.details.label}
 step(dt:number,focused:boolean,present:boolean){
  if(this.closed)return
  this.live=focused&&present
  if(!this.live||!Number.isFinite(dt)||dt<=0)return
  this.t=Math.min(this.details.hold,this.t+Math.min(dt,.08))
  if(this.t>=this.details.hold&&this.leaf)this.seen|=this.leaf==='house'?1:2
 }
 next(expected:Page,choice?:BriefLeaf):Proof|null{
  if(!this.ready||expected!==this.at)return null
  if(this.at==='open'){
   if(choice!==undefined&&!isBriefLeaf(choice))return null
   this.at=this.first=choice??'house'
  }else if(this.leaf){
   if(choice!==undefined){
    if(!this.seenBoth||!isBriefLeaf(choice)||choice===this.at)return null
    this.at=choice
   }else this.at=this.seenBoth?'horse':this.at==='house'?'man':'house'
  }else if(this.seenBoth&&this.first&&this.at==='horse'&&choice===undefined){
   this.closed=true
   return {part:112,speaker:'yan',first:this.first,house:true,man:true,horseReady:true}
  }else return null
  this.t=0;this.live=false
  return null
 }
}
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{
 const item=document.createElement(tag);item.textContent=text;return item
}
type Shot={eye:V;focus:V;fov:number;shot:string;blend:number;allowReduced:boolean}
export class WardXiBrief{
 private readonly yan=makeSoloYan()
 readonly folio=new WardXiFolio(this.yan.a)
 readonly mark:V
 private readonly panel=el('section')
 private readonly at=new V()
 private readonly lens:Shot={eye:new V(),focus:new V(),fov:44,shot:'yan-reading',blend:1,allowReduced:true}
 private readonly calm=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true
 private reading?:XiFolioReading
 private player?:Player
 private serial=0
 private sig=''
 private missing=0
 constructor(scene:Scene,private room:WardAudienceRoom,private beat:()=>number,
  private modal:(x:boolean)=>void,private notify:(m:string)=>void,private cue:(k:string,g:number)=>void,
  private commit:(p:Player,r:Proof)=>boolean){
  this.mark=room.markers.audience.clone().add(new V(0,0,1.04))
  const host=this.yan.group
  host.position.copy(room.markers.audience).add(new V(.70,0,-1.98))
  host.rotation.y=-.22;host.visible=false;scene.add(host,this.folio.root)
  this.panel.className='qy-story qy-white-wax';this.panel.hidden=true
  this.panel.setAttribute('aria-live','polite');this.panel.setAttribute('aria-label','墨府花厅 · 问讯')
  document.body.append(this.panel)
 }
 get active(){return !!this.reading}
 private valid(p:Player){
  return this.beat()===moBriefing&&this.room.open&&this.room.contains(p.position)&&
   p.health>0&&p.mode==='ground'&&Number.isFinite(p.position.x+p.position.y+p.position.z)&&
   p.position.distanceToSquared(this.mark)<1.11**2&&Math.abs(p.position.y-this.mark.y)<.22&&
   !document.hidden&&document.hasFocus()&&!document.querySelector('dialog[open]')
 }
 prompt(p:Player,yaw:number){
  if(this.active||!this.valid(p))return ''
  return Math.cos(yaw)>.55?'向严氏问讯':'面向严氏'
 }
 open(p:Player,yaw:number){
  if(this.active||!this.valid(p)||!(Math.cos(yaw)>.55)||!(p.velocity.length()<.41))return false
  this.at.copy(p.position);p.velocity.set(0,0,0);this.player=p
  this.reading=new XiFolioReading();this.modal(true);this.missing=0;this.cue('ward-letter',.18)
  return true
 }
 cancel(){
  if(!this.reading)return
  this.reading=undefined;this.player=undefined;this.serial++;this.sig='';this.panel.hidden=true
  this.folio.release();this.modal(false)
 }
 private steady(p:Player){return p===this.player&&this.valid(p)&&p.position.distanceToSquared(this.at)<.215**2}
 update(dt:number,p:Player,time:number){
  const q=this.reading,actor=this.yan.a
  this.folio.release()
  if(q&&!this.steady(p)){this.cancel();return}
  this.yan.group.visible=(this.beat()===moBriefing||this.beat()===readyToDepart)&&this.room.open&&this.mark.distanceToSquared(p.position)<13**2
  if(!this.yan.group.visible)return
  const talking=q?.leaf===undefined&&!!q
  actor.setExpression(talking?'speak':'listen',q?.page??0)
  actor.animateDetail(time,.028,0)
  const b=actor.parts
  for(const {s,arm,elbow,hand} of b.arms){
   arm.rotation.set(.12,0,-.17*s);elbow.rotation.set(.66,.11*s,-.18*s);hand.rotation.set(-.04,.045*s,.06*s)
  }
  const nod=q&&q.page==='horse'&&!this.calm?.12*Math.sin(Math.PI*ease(q.elapsed,0,.99)):0
  b.head.rotation.x+=nod+(q?.leaf ? .135 : 0)
  b.head.rotation.y+=q?.leaf==='house'?.081:q?.leaf==='man'?-.081:0
  b.head.updateMatrix();actor.skin.uniforms.nape.value.setFromMatrix4(b.head.matrix).invert()
  actor.setEyeLead(q?.leaf==='house'?.07:q?.leaf==='man'?-.07:0,q?.leaf?-.18:0)
  this.yan.group.updateMatrixWorld(true)
  if(!q)return
  const placed=this.folio.pose(this.calm?1:q.spread,q.leaf)
  q.step(dt,true,placed)
  this.missing=placed?0:this.missing+(Number.isFinite(dt)?MathUtils.clamp(dt,0,.08):0)
  if(this.missing>1.5){this.cancel();this.notify('稍候再向严氏问讯。');return}
  this.paint(q)
 }
 next(leaf?:BriefLeaf){
  const q=this.reading,p=this.player
  if(!q||!p||!q.ready||!this.steady(p)||!this.folio.sample.held)return
  const previous=q.page
  const proof=q.next(q.page,leaf)
  if(!proof){
   if(previous!==q.page){this.cue('ward-letter',.16);this.paint(q)}
   return
  }
  const saved=this.commit(p,proof)
  this.cancel()
  this.notify(saved?'已问过严氏 · 墨府的马已备好':'未记下消息，请再问一次。')
 }
 private paint(q:XiFolioReading){
  const sig=q.page+String(q.ready)
  if(this.sig===sig)return
  this.sig=sig;const serial=++this.serial
  const bar=el('div');bar.className='qy-story-actions'
  const add=(key:string,text:string,fn:()=>void)=>{
   const button=el('button',text);button.type='button';button.disabled=key!=='pause'&&!q.ready
   button.dataset.report=key;button.onclick=()=>{if(serial===this.serial&&q===this.reading)fn()};bar.append(button)
   return button
  }
  const next=add('next',q.label,()=>this.next())
  if(q.page==='open')add('man','先问其人',()=>this.next('man'))
  else if(q.leaf&&q.seenBoth){
   const other=q.leaf==='man'?'house':'man'
   add('review',other==='man'?'回看其人':'回看山庄',()=>this.next(other))
  }
  add('pause','暂退',()=>this.cancel())
  this.panel.dataset.xiReport=q.page;this.panel.hidden=false
  this.panel.replaceChildren(el('small','墨府 · 花厅'),el('h2',q.details.who),el('p',q.details.line),bar)
  this.panel.scrollTop=0
  if(q.ready)next.focus({preventScroll:true})
 }
 camera(){
  const q=this.reading
  if(!q)return null
  const view=this.lens,portrait=innerWidth/Math.max(1,innerHeight)<.83
  if(this.calm||!q.leaf){
   const origin=this.yan.group.position
   view.shot='mo-briefing'
   view.eye.set(-.51,1.58,1.69).add(origin)
   view.focus.set(-.037,1.24,.13).add(origin)
   view.fov=portrait?56:43
  }else{
   const hand=this.folio.root,side=q.leaf==='house'?-1:1
   view.shot='mo-briefing-'+q.leaf
   hand.localToWorld(view.eye.set(.096*side,.113,portrait?.93:.722))
   hand.localToWorld(view.focus.set(side*(portrait?.073:.026),portrait?-.008:-.004,0))
   view.fov=portrait?54:37
  }
  return view
 }
}

