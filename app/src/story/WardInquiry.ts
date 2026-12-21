import * as T from 'three';
import type {Player} from '../types';

/** An original, short dialogue about the early apprenticeship. The two
 * answers affect its tone, not the documented events or the letter's terms. */
import {wardAnswers as inquiryAnswers,type WardAnswer as InquiryAnswer} from './CanonRules';
type Moment='ready'|'reading'|'question'|'answer'|'footsteps'|'done';
const reply:Record<InquiryAnswer,string>={
 初入山门:'韩立从炼骨崖的事说起，只挑墨师收徒与教医的经过。严氏记住了彩霞山，追问墨师缘何久不归家。',
 为何来访:'韩立先说下山来访的缘由，再提起曾在七玄门跟墨师学医。严氏听完，仍追问她夫君为何不自己回来。',
};
function el<K extends keyof HTMLElementTagNameMap>(tag:K,words:string){
 const w=document.createElement(tag);w.textContent=words;return w;
}
export class WardInquiry {
 private moment:Moment='ready';
 private elapsed=0;
 private answer?:InquiryAnswer;
 private readonly panel=el('section','');
 readonly point:T.Vector3;
 constructor(around:T.Vector3,private readonly modal:(v:boolean)=>void,private readonly sound:(k:string,v:number)=>void,
    private readonly done:(p:Player,answer:InquiryAnswer)=>void){
  this.point=around.clone().add(new T.Vector3(-.67,0,-1.20));
  this.panel.className='qy-story';this.panel.hidden=true;
  this.panel.setAttribute('aria-label','严氏读信问话');
  document.body.append(this.panel);
 }
 get active(){return this.moment!=='ready'&&this.moment!=='done'}
 get snapshot(){return {moment:this.moment,elapsed:this.elapsed,answer:this.answer??null}}
 get reading(){return this.moment==='reading'}
 get readingProgress(){return this.reading?T.MathUtils.lerp(.96,1,Math.min(1,this.elapsed/2.38)):null}
 prompt(p:Player){
  return !this.active&&this.moment!=='done'&&p.mode==='ground'&&p.position.distanceToSquared(this.point)<.76**2&&Math.abs(p.position.y-this.point.y)<.19?'退到一旁，等严氏看信':'';
 }
 interact(p:Player){
  if(!this.prompt(p))return false;
  if(p.velocity.lengthSq()>.72)return true;
  p.velocity.set(0,0,0);this.moment='reading';this.elapsed=0;this.answer=undefined;
  this.modal(true);this.panel.hidden=false;this.render(p);this.sound('ward-letter',.17);return true;
 }
 update(dt:number,p:Player){
  if(!this.active||!Number.isFinite(dt)||dt<=0||document.hidden||!document.hasFocus())return;
  this.elapsed+=Math.min(.1,dt);
  if(this.moment==='reading'&&this.elapsed>=2.38){
    this.moment='question';this.elapsed=0;this.render(p);
  }else if(this.moment==='footsteps'&&this.elapsed>=1.24&&!this.panel.querySelector('button:not(:disabled)')){
    this.render(p);
  }
 }
 cancel(){
  if(!this.active)return;
  this.moment='ready';this.elapsed=0;this.answer=undefined;
  this.panel.hidden=true;this.modal(false);
 }
 select(p:Player,which:InquiryAnswer){
  if(this.moment!=='question'||!inquiryAnswers.includes(which))return;
  this.answer=which;this.moment='answer';this.elapsed=0;this.render(p);
 }
 next(p:Player){
  if(this.moment==='answer'){
   this.moment='footsteps';this.elapsed=0;
   this.sound('ward-approach',.24);this.render(p);
  }else if(this.moment==='footsteps'&&this.elapsed>=1.24&&this.answer){
   this.panel.hidden=true;this.moment='done';this.modal(false);this.done(p,this.answer);
  }
 }
 private render(p:Player){
  const row=el('div','');row.className='qy-story-actions';
  const add=(text:string,go:()=>void,disabled=false)=>{
   const b=el('button',text);b.type='button';b.disabled=disabled;b.onclick=go;row.append(b);
  };
  const reading=this.moment==='reading',asking=this.moment==='question',answer=this.moment==='answer';
  this.panel.replaceChildren(el('small','墨府 · 烛下问话'),el('h2',reading?'看信':asking?'怎么说起':answer?'问及旧事':'廊前有来客'),
   el('p',reading?'严氏把亲笔信展开，彩环隔着肩头望了一眼。韩立退开，等她看完。':
    asking?'严氏看完，先让彩环去请另外几位夫人。趁人尚未到，她问韩立是怎么拜入墨师门下的。':
    answer?reply[this.answer!]:'韩立没有再说墨师的内情。屋外几人沿廊而来，谈话停在门声响起之前。'),row);
  if(reading)add('等她看完',()=>{},true);
  else if(asking)for(const name of inquiryAnswers)add(name,()=>this.select(p,name));
  else if(answer)add('听见廊下脚步',()=>this.next(p));
  else add('先停在此处',()=>this.next(p),this.elapsed<1.24);
  row.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({preventScroll:true});
 }
}
