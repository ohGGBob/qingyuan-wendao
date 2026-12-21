import type {Vector3} from 'three'
import type {ThunderRecovery} from '../combat/ThunderGear'
import {ordinaryWingHint} from '../combat/ThunderWingsRange'
import {SharedThunderMeter} from './SharedThunderMeter'
import './nascent-arsenal-hud.css'

const groups=[
 {id:'sense',name:'探查',hint:'K 外放巡游，近处可凝识；有验明提示时 F 先验明。',keys:['K']},
 {id:'ward',name:'控场',hint:'U 放收近身威压，Z 护体，V 用三十六口真剑定在阵位，引敌穿丝。',keys:['U','Z','V']},
 {id:'sword',name:'剑雷',hint:'G 剑芒，F 满灵力分批放出七十二剑追敌，Y 分光，Q 神雷。阵成时不可同时分光或列剑；Q 与 T 共用雷力。',keys:['G','F','Y','Q']},
 {id:'move',name:'身法',hint:'E 御剑或收剑，T 雷遁：'+ordinaryWingHint+'；与 Q 共雷，离敌落地可回。',keys:['E','T']},
] as const
const headings=['北','东北','东','东南','南','西南','西','西北']
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string)=>{const node=document.createElement(tag);node.className=cls;return node}
type Residue={at:Readonly<{x:number;z:number}>;left:number}
const intersects=(a:DOMRect,b:DOMRect)=>a.right>b.left-4&&a.left<b.right+4&&a.bottom>b.top-4&&a.top<b.bottom+4
const boxes=(nodes:NodeListOf<Element>)=>Array.from(nodes,n=>n.getBoundingClientRect()).filter(b=>b.width>0&&b.height>0)

function clearVitalLane(root:HTMLElement,strip:HTMLElement,body:HTMLElement){
 const fit=()=>{
  root.classList.remove('qy-arsenal-vitals-left','qy-arsenal-vitals-up')
  body.style.removeProperty('--qy-vital-lift')
  const hot=boxes(strip.querySelectorAll('.qy-arsenal-group button,.qy-arsenal-group button small,.qy-arsenal-group-name'))
  const vitals=()=>boxes(body.querySelectorAll(':scope > *'))
  const overlapping=(list:readonly DOMRect[])=>hot.filter(t=>list.some(b=>intersects(t,b)))
  if(!overlapping(vitals()).length)return
  // Reuse the existing lower-left health slot if it fits. Keep the horizon
  // and both bars at their old height. Ordinarily this resolves 1024x620.
  root.classList.add('qy-arsenal-vitals-left')
  if(!overlapping(vitals()).length)return
  root.classList.remove('qy-arsenal-vitals-left')
  const b=vitals()
  if(!overlapping(b).length)return
  // Clear the whole column, not just the lower rows currently intersected:
  // lifting a bar into the header would obscure the hotkey category.
  const crowded=hot.filter(t=>b.some(v=>t.right>v.left-4&&t.left<v.right+4))
  const lift=Math.ceil(Math.max(...b.map(v=>v.bottom))-Math.min(...crowded.map(v=>v.top))+8)
  if(lift>0){body.style.setProperty('--qy-vital-lift',lift+'px');root.classList.add('qy-arsenal-vitals-up')}
 }
 // HUD and strip resize without gameplay polling; placement changes do not
 // resize the measured boxes, so moving the bars does not loop observers.
 const observer=new ResizeObserver(fit)
 observer.observe(root);observer.observe(strip)
 window.addEventListener('pagehide',e=>{if(!e.persisted)observer.disconnect()})
 fit()
}

/** Presentation only. Reuse the original buttons, listeners and cool-down rings.
 * The return clue holds a position sample, never an actor or lockable id. */
export class NascentArsenalHud{
 private readonly receipt=el('div','qy-arsenal-residue')
 private readonly compass=el('i','qy-arsenal-bearing')
 private readonly words=el('span','qy-arsenal-words')
 private residue?:Residue
 private thunder?:SharedThunderMeter
 constructor(root:HTMLElement){
  const strip=root.querySelector<HTMLElement>('.ink-strip'),safe=root.querySelector<HTMLElement>('.ink-safe')
  if(!strip||!safe)return
  const buttons=new Map([...strip.querySelectorAll<HTMLButtonElement>('.ink-rune')].map(b=>[b.dataset.rune,b]))
  if(!groups.every(g=>g.keys.every(k=>buttons.has(k))))return
  const lanes=[el('div','qy-arsenal-row'),el('div','qy-arsenal-row')]
  groups.forEach((g,i)=>{
   const section=el('section','qy-arsenal-group'),label=el('span','qy-arsenal-group-name')
   section.dataset.arsenalGroup=g.id;section.setAttribute('role','group');section.setAttribute('aria-label',g.name+'：'+g.hint)
   label.textContent=g.name;label.title=g.hint;label.setAttribute('aria-hidden','true')
   if(g.id==='sword')this.thunder=new SharedThunderMeter(label)
   section.append(label,...g.keys.map(k=>buttons.get(k)!));lanes[Math.floor(i/2)].append(section)
  })
  strip.classList.add('qy-arsenal-rail');strip.append(...lanes)
  const bars=root.querySelector<HTMLElement>('.ink-body');if(bars)clearVitalLane(root,strip,bars)
  this.receipt.hidden=true;this.receipt.setAttribute('aria-label','上次点选的灵息方位')
  this.compass.setAttribute('aria-hidden','true')
  this.receipt.append(this.compass,this.words);safe.append(this.receipt)
 }
 remember(at:Vector3|null){
  this.residue=at&&[at.x,at.z].every(Number.isFinite)?{at:{x:at.x,z:at.z},left:12}:undefined
  if(!this.residue)this.receipt.hidden=true
 }
 /** Share the SAME twelve-second clock between ordinary play and the
  * detached view. No identity or live target is carried across a close. */
 surveyTrail(dt:number|null){
  if(dt===null){this.remember(null);return}
  const r=this.residue
  if(!r)return
  if(Number.isFinite(dt))r.left-=Math.max(0,Math.min(.065,dt))
  if(r.left<=1e-8){this.remember(null);return}
  return r.at
 }
 update(dt:number,body:Vector3,cameraYaw:number,masked:boolean,pool:ThunderRecovery|undefined,onGround:boolean){
  this.thunder?.update(pool,onGround)
  const r=this.residue
  if(!r||!Number.isFinite(body.x+body.z+cameraYaw)||masked){this.receipt.hidden=true;return}
  if(!this.surveyTrail(dt))return
  const dx=r.at.x-body.x,dz=r.at.z-body.z,bearing=Math.atan2(dx,-dz)
  const distance=Math.round(Math.hypot(dx,dz))
  const text='残息 · '+(distance<2?'就在近旁':headings[(Math.round(bearing/(Math.PI/4))+8)%8]+' '+distance+' 米')+' · K 可再探'
  if(this.words.textContent!==text)this.words.textContent=text
  this.compass.style.transform='rotate('+(bearing-cameraYaw).toFixed(3)+'rad)'
  this.receipt.hidden=false
 }
}
