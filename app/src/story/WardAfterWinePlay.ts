import './WardAfterWine.css'
import {Scene,Vector3,type Object3D} from 'three'
import type {Player} from '../types'
import {AfterWineSet} from './WardAfterWineSet'
import {AfterWineRules,type WinePart,type WineProof,type Witness} from './WardAfterWineRules'

function el<K extends keyof HTMLElementTagNameMap>(tag:K,text=''){
 const n=document.createElement(tag);n.textContent=text;return n
}
/** Each part must be approached in the world. Modals freeze the actor in place;
 * closing one, losing focus or failing storage never consumes its checkpoint. */
export class AfterWinePlay{
 private rules?:AfterWineRules
 private room?:AfterWineSet
 private anchor=new Vector3()
 private hero?:Player
 private panel=el('section')
 private readonly note=el('aside')
 private readonly doorShot={eye:new Vector3(-21.12,1.87,-34.67),focus:new Vector3(-23.95,1.55,-35.50),fov:55,blend:1,shot:'after-wine-eaves',allowReduced:true}
 private readonly lampShot={eye:new Vector3(),focus:new Vector3(),fov:47,blend:1,shot:'after-wine-lamp',allowReduced:true}
 private signature=''
 private reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true
 private lastAge=0
 private busy=false
 constructor(private scene:Scene,private modal:(v:boolean)=>void,private notify:(s:string)=>void,
  private cue:(k:string,g:number)=>void,private save:(p:Player,r:WineProof)=>boolean){
  this.panel.className='qy-story qy-white-wax'
  this.panel.setAttribute('aria-label','嘉元城 · 西城旧事');this.panel.setAttribute('aria-live','polite')
  this.note.className='qy-wine-seal'
  this.note.hidden=true;this.note.setAttribute('aria-hidden','true')
  this.note.append(el('small','嘉元城　·　西城'),el('strong','四平帮拜帖'),el('span','帮主　孙二狗'),el('i','四平帮印'))
  this.panel.hidden=true;document.body.append(this.panel,this.note)
 }
 get active(){return !!this.rules}
 get phase(){return this.rules?.page}
 get shade(){const r=this.rules;return r?.page==='night'?Math.min(1,r.age/.8):r?.page==='dawn'?Math.max(0,1-r.age/.85):0}
 private focused(){return document.hasFocus()&&!document.hidden&&!document.querySelector('dialog[open]')}
 open(p:Player,part:WinePart,inn?:Object3D){
  if(this.active||this.busy||!this.focused()||p.health<=0||p.mode!=='ground'||p.velocity.length()>.39)return false
  if(part===96){
   if(!inn)return false
   // The screen, lamp and cup already belong to this inn. Cut away to
   // them for the overnight change, rather than covering a standing actor.
   inn.localToWorld(this.lampShot.eye.set(1.07,1.41,-4.77))
   inn.localToWorld(this.lampShot.focus.set(2.53,1.01,-5.20))
  }
  this.hero=p;this.anchor.copy(p.position);this.rules=new AfterWineRules(part)
  if(part===94){this.room=new AfterWineSet(this.scene);this.room.draw(this.rules)}
  this.lastAge=0;this.modal(true);this.paint()
  return true
 }
 private still(p:Player){return this.focused()&&p===this.hero&&p.mode==='ground'&&p.health>0&&p.position.distanceToSquared(this.anchor)<=.22**2}
 update(dt:number,p:Player){
  const r=this.rules;if(!r)return
  if(!this.still(p)||!Number.isFinite(dt)||dt<0){this.cancel();return}
  r.tick(dt)
  const at=(time:number)=>this.lastAge<time&&r.age>=time
  if(r.page==='lower'&&at(.92)||r.page==='taste'&&at(1.55)||r.page==='toast'&&at(.3))this.cue('ward-wine-ceramic',.27)
  if(r.page==='depart'&&at(2.08)||r.page==='name'&&at(.14))this.cue('ledger-hush',.31)
  if(r.page==='depart'&&at(2.51))this.cue('ward-knock-single',.21)
  if(r.page==='seal'&&at(.11))this.cue('ward-letter',.25)
  if(r.page==='wait'&&at(.36))this.cue('ward-wine-ceramic',.13)
  if(r.page==='quiet'&&(at(.14)||at(.38)))this.cue('ward-knock-single',.10)
  this.lastAge=r.age;this.room?.draw(r);this.paint()
 }
 next(first?:Witness){
  const r=this.rules,p=this.hero
  if(!r||!p||this.busy)return
  if(!this.still(p)){this.cancel();return}
  if(!r.ready)return
  if(r.page==='glance'&&!first)first=document.activeElement===this.panel.querySelector('[data-wine="fan"]')?'fan':'shen'
  const prev=r.page,receipt=r.next(first)
  if(receipt){
   this.busy=true
   try{
    const ok=this.save(p,receipt)
    this.close()
    if(!ok)this.notify('这段未写入。请检查存档或刷新后重试。')
   }finally{this.busy=false}
  }else if(prev!==r.page){this.lastAge=0;this.room?.draw(r);this.paint()}
 }
 private close(){
  this.room?.dispose();this.room=undefined;this.rules=undefined;this.hero=undefined
  this.note.hidden=true;this.panel.hidden=true;this.panel.replaceChildren();this.signature='';this.modal(false)
 }
 cancel(){if(!this.active)return;this.close();this.notify('已停在上一处行记，可以重看。')}
 camera(){
  const r=this.rules;if(!r)return null
  const aspect=innerWidth/Math.max(1,innerHeight)
  if(this.room)return this.room.camera(r.page,aspect,this.reduced)
  if(r.part===96){
   this.lampShot.fov=aspect<.8?69:47
   return this.lampShot
  }
  if(r.part===95&&r.page!=='name'){
   this.doorShot.fov=aspect<.8?72:55
   return this.doorShot
  }
  return null
 }
 private paint(){
  const r=this.rules;if(!r)return
  const sig=r.page+'-'+r.ready;if(this.signature===sig)return
  this.signature=sig
  const row=el('div');row.className='qy-story-actions'
  const button=(key:string,text:string,fn:()=>void,disabled=false)=>{
   const b=el('button',text);b.type='button';b.disabled=disabled;b.dataset.wine=key
   b.onclick=()=>{if(this.rules===r&&this.signature===sig)fn()}
   row.append(b);return b
  }
  let primary:HTMLButtonElement
  if(r.page==='glance'){
   primary=button('shen','先看沈三',()=>this.next('shen'),!r.ready)
   button('fan','先看范沮',()=>this.next('fan'),!r.ready)
  }else primary=button('advance',r.ready?r.action:'稍候',()=>this.next(),!r.ready)
  button('cancel','暂退',()=>this.cancel())
  this.panel.hidden=false
  this.note.hidden=r.page!=='seal'
  this.panel.dataset.page=r.page
  this.panel.replaceChildren(el('small',r.part===94?'潇湘院 · 席间':r.part===95?'潇湘院 · 门外':'嘉元城 · 客栈'),el('h2',r.line.speaker),el('p',r.line.words),row)
  if(r.ready)primary.focus({preventScroll:true})
 }
}
