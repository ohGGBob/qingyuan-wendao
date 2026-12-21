import {MathUtils,Vector3} from 'three'
import type {Player} from '../types'
import type {CharacterSculptor} from '../character/CharacterSculptor'
import {WardBedsideSeat} from '../character/WardBedsideSeat'
import type {WardInnRoom} from '../world/harbor/WardInnRoom'
import {innAlone,stillAt,type XiReceipt} from './WardXiRules'

const ease=MathUtils.smootherstep
const pages={
 collect:{title:'客栈 · 独坐',line:'孙二狗三人已走。韩立把两桩约定分开想了一遍。',action:'先想严氏',hold:.66},
 surety:{title:'作保的人',line:'当时只有严氏服下了药。约定办完事，用她的解药换取宝玉。',action:'再想一笔',hold:.79},
 chill:{title:'还差一块玉',line:'孙二狗已服了解毒丹，我身上的寒毒却还在。没有暖阳宝玉，此行便白走了。',action:'再想一笔',hold:.82},
 close:{title:'灯影 · 夜深',line:'要去太南山，先得把墨府的事办完。',action:'歇至明早',hold:.58},
 dawn:{title:'客栈 · 一宿',line:'窗纸暗了下去。再睁眼时，街上已有了早行的脚步声。',action:'起身赴约',hold:3.84},
} as const
type Page=keyof typeof pages
type First='surety'|'chill'
type Witness=Extract<XiReceipt,{part:110}>
/** This is a bridge between days, not another medicine transaction.
 * The player chooses the order of thought, never who received which cure. */
export class XiWatch {
 private first?:First
 private dark=false
 private lit=false
 private closed=false
 private t=0
 private at:Page='collect'
 get page(){return this.at}
 get details(){return pages[this.at]}
 get elapsed(){return this.t}
 get ready(){return !this.closed&&this.t>=this.details.hold}
 get shade(){
  if(this.closed)return 0
  if(this.at==='collect')return .72*ease(this.t,0,.64)
  if(this.at==='dawn')return .88*(1-ease(this.t,1.12,3.59))
  return this.at==='close'?.72+.16*ease(this.t,0,.56):.72
 }
 get blink(){return this.at==='dawn'?ease(this.t,0,.49)*(1-ease(this.t,2.88,3.61)):0}
 get caption(){
  if(this.first&&(this.at==='surety'||this.at==='chill')){
   if(this.at!==this.first)return '理清约定'
   return this.first==='surety'?'再想寒毒':'再想严氏'
  }
  return this.details.action
 }
 step(dt:number,focused:boolean,seated:boolean){
  if(this.closed||!focused||!seated||!Number.isFinite(dt)||dt<=0)return
  this.t=Math.min(this.details.hold,this.t+Math.min(dt,.08))
  if(this.at==='dawn'){
   if(this.shade>.82&&this.blink>.92)this.dark=true
   if(this.dark&&this.shade<.015&&this.blink<.05)this.lit=true
  }
 }
 next(expected:Page,choice?:First):Witness|null{
  if(this.at!==expected||!this.ready)return null
  if(this.at==='collect'){
   if(choice!==undefined&&choice!=='chill'&&choice!=='surety')return null
   this.at=this.first=choice??'surety'
  }else if(choice!==undefined)return null
  else if(this.at==='surety'||this.at==='chill'){
   this.at=this.first!==this.at?'close':this.at==='surety'?'chill':'surety'
  }else if(this.at==='close')this.at='dawn'
  else if(this.first&&this.dark&&this.lit){
   this.closed=true
   return {part:110,alone:true,first:this.first,both:true,nightPassed:true,sunrise:true}
  }
  this.t=0
  return null
 }
}
const element=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{
 const el=document.createElement(tag);el.textContent=text;return el
}
/** Mount only at the final, empty room. A cold reload of the old ending
 * never instantiates a party the player has already sent away. */
export class WardXiWatch {
 private panel=element('section')
 private seat:WardBedsideSeat
 private watch?:XiWatch
 private pose:'free'|'sit'|'think'|'rise'='free'
 private p?:Player
 private age=0
 private sig=''
 private serial=0
 private view={eye:new Vector3(),focus:new Vector3(),fov:44,blend:1,shot:'xi-watch',allowReduced:true}
 private calm=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true
 private meter?:HTMLProgressElement
 constructor(private hero:CharacterSculptor,private room:WardInnRoom,private beat:()=>number,
   private modal:(active:boolean)=>void,private notify:(text:string)=>void,
   private commit:(p:Player,r:Witness)=>boolean){
  this.seat=new WardBedsideSeat(hero,room)
  this.panel.className='qy-story qy-white-wax';this.panel.hidden=true
  this.panel.setAttribute('aria-live','polite');this.panel.setAttribute('aria-label','客栈 · 一宿')
  document.body.append(this.panel)
 }
 get active(){return this.pose!=='free'}
 get shade(){return this.watch?.shade??0}
 private valid(p:Player){return this.beat()===innAlone&&document.hasFocus()&&!document.hidden&&stillAt(p,this.room.bedside,.613)}
 prompt(p:Player){
  return this.active||this.beat()!==innAlone||p.position.distanceToSquared(this.room.bedside)>1.59**2?'':this.valid(p)?'灯下独坐 · 理清约定':'靠床边站稳'
 }
 open(p:Player){
  if(this.active||!this.valid(p))return false
  this.p=p;this.age=0;this.pose='sit';this.watch=new XiWatch()
  p.velocity.set(0,0,0);this.modal(true)
  return true
 }
 private hide(){
  this.panel.hidden=true;this.watch=undefined;this.meter=undefined;this.sig='';this.serial++
  this.panel.dataset.xiWatch='ready'
 }
 cancel(){
  if(!this.active)return
  this.hide();this.pose='free';this.p=undefined;this.age=0
  this.seat.release();this.modal(false)
 }
 update(dt:number,p:Player){
  if(!this.active)return
  const h=Number.isFinite(dt)?MathUtils.clamp(dt,0,.08):0
  this.age+=h
  if(this.pose==='rise'){
   if(this.age>=.54||document.hidden||!document.hasFocus())this.cancel()
   return
  }
  if(!this.watch||this.p!==p||!this.valid(p)){this.cancel();return}
  if(this.pose==='sit'){
   if(this.seat.seated&&this.age>=.8)this.pose='think'
   else if(this.age>2.4){this.cancel();this.notify('床边没有坐稳，请再试。');return}
  }
  if(this.pose==='think'){
   this.watch.step(h,true,this.seat.seated)
   this.paint()
  }
 }
 beforeCloth(){
  if(!this.active||!this.p)return
  const w=this.pose==='rise'?1-ease(this.age,0,.54):ease(this.age,0,.76)
  const dawn=this.watch?.page==='dawn'
  this.seat.apply(this.p,w,dawn&&!this.calm?ease(this.watch!.elapsed,2.82,3.81):0)
  this.hero.setLidClosure((this.watch?.blink??0)*.994)
 }
 next(choice?:First){
  const q=this.watch,p=this.p
  if(!q||!p||this.pose!=='think'||!this.seat.seated||!this.valid(p)||!q.ready)return
  const proof=q.next(q.page,choice)
  if(!proof){this.paint();return}
  const saved=this.commit(p,proof)
  this.hide();this.pose='rise';this.age=0
  this.notify(saved?'次日清晨 · 出客栈，到墨府正门通报':'这一夜没能记下，请在床边再试。')
 }
 private paint(){
  const q=this.watch;if(!q)return
  const sig=q.page+String(q.ready)
  if(this.meter)this.meter.value=q.elapsed/q.details.hold
  if(this.sig===sig)return
  this.sig=sig;const serial=++this.serial
  const bar=element('div');bar.className='qy-story-actions'
  const button=(kind:string,title:string,fn:()=>void)=>{
   const b=element('button',title);b.type='button';b.dataset.watch=kind;b.disabled=!q.ready&&kind!=='pause'
   b.onclick=()=>{if(serial===this.serial&&this.watch===q)fn()};bar.append(b);return b
  }
  const primary=button('next',q.caption,()=>this.next())
  if(q.page==='collect')button('chill','先想寒毒',()=>this.next('chill'))
  button('pause','暂退',()=>this.cancel())
  this.panel.dataset.xiWatch=q.page;this.panel.hidden=false
  this.meter=undefined
  const line=element('p',q.details.line)
  this.panel.replaceChildren(element('small','嘉元城 · 南陵街'),element('h2',q.details.title),line)
  if(q.page==='dawn'){
   const m=this.meter=element('progress')
   m.max=1;m.value=q.elapsed/q.details.hold;m.setAttribute('aria-label','天色转明')
   this.panel.append(m)
  }
  this.panel.append(bar);this.panel.scrollTop=0
  if(q.ready)primary.focus({preventScroll:true})
 }
 camera(){
  if(!this.active)return null
  const portrait=innerWidth/Math.max(1,innerHeight)<.84
  const v=this.view,close=!this.calm&&this.watch?.page==='dawn'
  v.shot=close?'xi-first-light':'xi-watch'
  this.room.group.localToWorld(v.eye.set(close?.62:1.69,close?1.42:1.68,close?-3.75:-3.03))
  this.room.group.localToWorld(v.focus.set(-1.24,portrait?1.035:1.16,-5.19))
  v.fov=portrait?56:close?42:39
  return v
 }
}

