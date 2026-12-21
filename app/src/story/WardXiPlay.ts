import {MathUtils, Scene} from 'three'
import type {Player} from '../types'
import type {CharacterSculptor} from '../character/CharacterSculptor'
import {WardBedsideSeat} from '../character/WardBedsideSeat'
import {WardXiCast} from './WardXiCast'
import {WardXiHandoff} from './WardXiHandoff'
import {landmarkInk} from './WardXiInk'
import type {WardXiDoor} from './WardXiDoor'
import {XiQuestion,backOnSouthStreet,questionWitness,lastQuestion,mountainKnown,debtsPaid,stillAt,type XiReceipt,type XiChoice} from './WardXiRules'

function el<K extends keyof HTMLElementTagNameMap>(tag:K,copy=''){
 const elem=document.createElement(tag);elem.textContent=copy;return elem
}
type Pose='free'|'nod'|'sit'|'speak'|'rise'
/** Owns a single room sequence. The player still has to cross the doorway
 * and approach the real bed; no cut, dialogue or ability moves their feet. */
export class WardXiPlay {
 private readonly panel=el('section')
 readonly cast:WardXiCast
 readonly handoff:WardXiHandoff
 private readonly seat:WardBedsideSeat
 private readonly steady=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true
 private previous=''
 private pose:Pose='free'
 private question?:XiQuestion
 private p?:Player
 private age=0
 private readyForDoor=false
 private voice=0
 private generation=0
 constructor(scene:Scene,readonly door:WardXiDoor,private readonly hero:CharacterSculptor,private readonly beat:()=>number,
  private readonly modal:(active:boolean)=>void,private readonly notify:(text:string)=>void,private readonly playCue:(k:string,v:number)=>void,
  private readonly commit:(p:Player,r:XiReceipt)=>boolean){
  this.seat=new WardBedsideSeat(hero,door.room)
  this.cast=new WardXiCast(scene,door.room,beat()>=questionWitness)
  this.handoff=new WardXiHandoff(hero,this.cast,door.room)
  this.panel.className='qy-story qy-white-wax';this.panel.hidden=true
  this.panel.setAttribute('aria-label','客栈 · 来人');this.panel.setAttribute('aria-live','polite')
  this.panel.dataset.xiPlay='ready';document.body.append(this.panel)
 }
 get active(){return this.pose!=='free'}
 private focus(){return document.hasFocus()&&!document.hidden}
 private chapter(){
  const b=this.beat()
  return b===questionWitness||b===lastQuestion||b===mountainKnown||b===debtsPaid?b:null
 }
 private byBed(p:Player){return stillAt(p,this.door.room.bedside,.613)}
 prompt(p:Player){
  if(this.active)return ''
  if(this.beat()===backOnSouthStreet&&this.door.entry(p))
   return this.door.opened?'走进自己房中':'点头招呼 · 推开房门'
  if(this.chapter()&&p.position.distanceToSquared(this.door.room.bedside)<1.58**2)
   return !this.byBed(p)?'靠床边站稳':!this.cast.settled?'等他们就位':this.beat()===debtsPaid?'托付曲魂':this.beat()===mountainKnown?'兑现许诺':this.beat()===lastQuestion?'等席铁牛开口':'坐下问话'
  return ''
 }
 open(p:Player){
  if(this.active||!this.focus()||!this.prompt(p))return false
  if(this.beat()===backOnSouthStreet){
   if(this.door.opened)return false
   if(p.velocity.lengthSq()>.39**2){this.notify('在客栈房门前停步');return false}
   this.pose='nod';this.readyForDoor=false
   this.playCue('ward-knock',.19)
  }else if(this.chapter()&&this.byBed(p)&&this.cast.settled){
   this.question=new XiQuestion(this.chapter()!)
   this.pose='sit'
  }else return false
  this.p=p;this.age=0;this.previous=''
  p.velocity.set(0,0,0);this.modal(true)
  return true
 }
 cross(p:Player,dt:number,free:boolean){
  if(this.beat()!==backOnSouthStreet||!this.readyForDoor||!this.door.stepIn(p,dt,free&&this.focus()))return
  if(this.commit(p,{part:105,metOutside:true,walkedIn:true})){
   this.readyForDoor=false
   this.notify('到床边坐下 · 等他们跟进来')
  }else{
   this.door.inward.reset()
   this.notify('未能保存，先退出屋门，再走进来。')
  }
 }
 private valid(){
  if(!this.p||!this.focus())return false
  if(this.pose==='nod')return this.beat()===backOnSouthStreet&&this.door.entry(this.p)
  return this.byBed(this.p)&&this.chapter()===this.question?.part
 }
 private hide(){
  this.panel.hidden=true;this.previous='';this.panel.dataset.xiPlay='ready'
  this.question=undefined;this.generation++;this.voice=0;this.hero.setVocalPose(0)
 }
 private leave(){
  this.hide();this.handoff.clear();this.seat.release()
  this.age=0;this.p=undefined;this.pose='free'
  this.modal(false)
 }
 cancel(){
  if(!this.active)return
  if(this.pose==='nod'){this.door.set(0);this.readyForDoor=false}
  this.leave()
 }
 update(dt:number,p:Player,time:number){
  if(this.active&&this.pose!=='rise'&&!this.valid()){this.cancel();return}
  const h=this.focus()&&Number.isFinite(dt)?MathUtils.clamp(dt,0,.08):0
  if(this.active)this.age+=h
  const age=this.age
  let nod=0
  if(this.pose==='nod'){
   nod=MathUtils.smoothstep(age,0,.25)*(1-MathUtils.smoothstep(age,.28,.62))
   this.door.set(MathUtils.smoothstep(age,.26,1.19))
   if(age>=1.28){
    this.door.set(1);this.readyForDoor=true
    this.leave();this.notify('孙二狗在等你 · 向前走进屋')
   }
  }else if(this.pose==='sit'){
   if(this.seat.seated&&age>=.8){
    this.pose='speak'
   }else if(age>2.4){this.cancel();this.notify('没坐稳，请在床边停步再试。')}
  }else if(this.pose==='rise'&&(age>.54||!this.focus()))this.leave()
  if(this.question&&this.pose==='speak'){
   this.question.step(h,this.focus(),this.seat.seated)
   this.paint()
  }
  if(p.position.distanceToSquared(this.door.room.doorway)<22**2||this.active)
   this.cast.update(p,h,time,this.beat()>=questionWitness,this.pose==='speak'?this.question:undefined,nod)
 }
 beforeCloth(){
  if(!this.p||!this.active)return
  this.handoff.clear()
  if(this.pose==='nod'){
   this.hero.setLidClosure(.55*MathUtils.smoothstep(this.age,.04,.24)*(1-MathUtils.smoothstep(this.age,.25,.58)))
   return
  }
  const w=this.pose==='rise'?1-MathUtils.smoothstep(this.age,0,.54):Math.min(1,this.age/.78)
  this.seat.apply(this.p,w,1)
  const q=this.pose==='speak'?this.question:undefined,t=q?.elapsed??0
  this.handoff.apply(q)
  this.voice=q?.line.who==='韩立'?(.12+.32*Math.sin(31*t)**2)*(1-MathUtils.smoothstep(t,.67,1.1)):0
  this.hero.setVocalPose(this.voice)
 }
 next(choice?:XiChoice){
  const q=this.question,p=this.p
  if(this.pose!=='speak'||!q||!p||!this.seat.seated||!this.cast.ready||!this.valid()||!q.ready)return
  const proof=q.next(q.page,choice)
  if(proof){
   const saved=this.commit(p,proof)
   if(saved&&proof.part===109)this.cast.finish()
   this.hide();this.age=0;this.pose='rise'
   this.notify(!saved?'没能记下这段话，请稍后再试。':proof.part===109?'曲魂留托 · 房里只剩自己':proof.part===108?'已兑现许诺 · 曲魂还在一旁':proof.part===107?'太南山在广贵城西，谷的位置仍不明。':'已追问时间和地点 · 等席铁牛回想')
   return
  }
  this.paint()
 }
 private paint(){
  const q=this.question;if(!q)return
  const sig=q.page+String(q.ready);if(this.previous===sig)return
  this.previous=sig
  const token=++this.generation
  const row=el('div');row.className='qy-story-actions'
  const button=(label:string,kind:string,run:()=>void)=>{
   const b=el('button',label);b.type='button';b.dataset.xi=kind;b.disabled=kind!=='pause'&&!q.ready
   b.onclick=()=>{if(this.generation===token&&this.question===q)run()}
   row.append(b);return b
  }
  const first=button(q.caption,'next',()=>this.next())
  if(q.page==='place')button('先辨寺','temple',()=>this.next('temple'))
  if(q.page==='offer')button('留意孙二狗','broker',()=>this.next('broker'))
  button('暂退','pause',()=>this.cancel())
  this.panel.dataset.xiPlay=q.page;this.panel.hidden=false
  const ink=landmarkInk(q)
  this.panel.replaceChildren(el('small',ink?'岚州 · 心中所绘':'嘉元城 · 客栈'),el('h2',q.line.who),el('p',q.line.text),...(ink?[ink]:[]),row)
  this.panel.scrollTop=0
  if(q.ready)first.focus({preventScroll:true})
 }
 camera(){return this.active?this.cast.camera(this.pose==='speak'?this.question:undefined,this.pose==='nod',this.steady):null}
}
