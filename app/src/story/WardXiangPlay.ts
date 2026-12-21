import {Group,Scene,Vector3} from 'three'
import type {Player} from '../types'
import type {WardXiangDoor} from '../world/harbor/WardXiangDoor'
import {WardWineTable} from './WardWineTable'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const el=(tag:keyof HTMLElementTagNameMap,text='')=>{const node=document.createElement(tag);node.textContent=text;return node}
export type WardXiangReceipt={halted:true;drank:false}
const actionCaption:Readonly<Record<string,string>>={
 knock:'门外响起叩门声。',
 enter:'无名小厮捧着饭菜和两壶酒进屋。',
 approach:'小厮往桌边走去。',
 serve:'酒壶被端上桌。',
 reach:'钱进伸手去拿酒壶。',
 lift:'钱进抬起酒壶，尚未饮下。',
}
/** Scene view only. Han Li remains at the actual door outside. The separate
 * authored stage is not a walkable room placed through a wall or a teleport. */
export class WardXiangPlay{
 readonly group=new Group()
 readonly table:WardWineTable
 private readonly panel=el('section')
 private readonly staticEye=V()
 private readonly staticFocus=V()
 private readonly tallEye=V()
 private readonly tallFocus=V()
 private readonly reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true
 private sending=false
 private signature=''
 private startedAt?:Vector3
 private p?:Player
 constructor(scene:Scene,readonly door:WardXiangDoor,private modal:(x:boolean)=>void,
  private notify:(x:string)=>void,playCue:(k:string,gain:number)=>void,
  private finish:(p:Player,r:WardXiangReceipt)=>void){
  this.group.name='潇湘院 · 房内镜头布景（非玩家空间）';this.group.position.set(1240,660,980)
  scene.add(this.group);this.group.updateWorldMatrix(true,false)
  this.group.localToWorld(this.staticEye.set(-2.20,1.68,.45));this.group.localToWorld(this.staticFocus.set(.132,1.145,1.06))
  this.group.localToWorld(this.tallEye.set(-1.18,1.655,-2.37));this.group.localToWorld(this.tallFocus.set(.2045,1.154,.4037))
  this.table=new WardWineTable(this.group,{cue:k=>{
   if(k==='knock')playCue('ward-knock-single',.28)
   else if(k==='door')playCue('ward-wood-slide',.24)
   else if(k==='tray'||k==='jugs'||k==='grip')playCue('ward-wine-ceramic',k==='tray'?.34:k==='jugs'?.28:.19)
  }})
  this.panel.className='qy-story qy-white-wax';this.panel.hidden=true;this.panel.setAttribute('aria-label','潇湘院 · 房内情形')
  document.body.append(this.panel)
 }
 get active(){return this.table.active}
 get phase(){return this.table.phase}
 private focused(){return document.hasFocus()&&!document.hidden&&!document.querySelector('dialog[open]')}
 prompt(p:Player,facing:number){return p.mode==='ground'&&this.door.canLook(p.position,facing)?'看潇湘院房内情形':''}
 open(p:Player,facing:number){
  if(this.sending||this.active||p.mode!=='ground'||p.health<=0||p.velocity.length()>.39||!this.door.canLook(p.position,facing)||!this.focused())return false
  if(!this.table.start(true))return false
  this.startedAt=p.position.clone();this.p=p;this.signature='';this.modal(true);this.paint();return true
 }
 next(){
  if(!this.active||!this.focused()||!this.table.canAdvance)return false
  const changed=this.table.advance(true),r=this.table.receipt,p=this.p;
  if(r&&p&&!this.sending){
   this.sending=true;this.panel.hidden=true;this.modal(false);
   this.finish(p,r);return true
  }
  if(changed)this.paint();return changed
 }
 update(dt:number,p:Player){
  if(!this.active)return
  if(!this.focused()||!this.startedAt||p.position.distanceTo(this.startedAt)>.22||p.health<=0||p.mode!=='ground'){this.cancel();return}
  this.table.tick(dt,true);
  if(!this.table.active&&!this.table.receipt){this.panel.hidden=true;this.signature='';this.modal(false);return}
  this.paint()
 }
 cancel(){
  if(!this.active)return false
  this.table.cancel();this.signature='';this.panel.hidden=true;this.modal(false);
  this.notify('已收回视线 · 仍在潇湘院门外');return true
 }
 camera(){
  if(!this.active)return null
  const aspect=innerWidth/Math.max(innerHeight,1);
  if(this.reduced){const tall=aspect<.84;return {eye:tall?this.tallEye:this.staticEye,focus:tall?this.tallFocus:this.staticFocus,blend:1,fov:tall?78:48,shot:'xiang-root-steady',allowReduced:true}}
  return this.table.camera(aspect)
 }
 private paint(){
  const l=this.table.line,ready=this.table.canAdvance,sig=[this.phase,l?.speaker,l?.text,ready].join('|');
  if(sig===this.signature)return;this.signature=sig;
  const row=el('div');row.className='qy-story-actions'
  const next=el('button',ready?'继续':'稍候') as HTMLButtonElement;
  next.type='button';next.dataset.xiang='advance';next.disabled=!ready;next.onclick=()=>this.next()
  const stop=el('button','回到门外') as HTMLButtonElement;stop.type='button';stop.dataset.xiang='cancel';stop.onclick=()=>this.cancel()
  row.append(next,stop)
  this.panel.hidden=false;this.panel.replaceChildren(el('small','嘉元城西 · 潇湘院'),el('h2',l?.speaker??'房内'),el('p',l?.text??actionCaption[this.phase]??''),row)
  if(ready)next.focus({preventScroll:true})
 }
}
