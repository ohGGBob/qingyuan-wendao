import {HuanglongHall746,hallExcerpt} from '../story/HuanglongHall746';
import './hall746.css';
const node=<K extends keyof HTMLElementTagNameMap>(tag:K,c:string,t='')=>{
 const n=document.createElement(tag);n.className=c;n.textContent=t;return n;
};
const button=(c:string,t:string,run:()=>void)=>{
 const b=node('button',c,t);b.type='button';b.addEventListener('click',run);return b;
};
const hallSky='<svg viewBox="0 0 558 116" preserveAspectRatio="xMidYMid slice" focusable="false" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">'+
 '<path fill="#304d4c" d="M0 70 94 39l44 16 82-42 51 25 32-12 70 29 53-42 132 54v52H0z"/>'+
 '<path fill="#385550" d="m0 88 74-26 57 21 103-33 66 25 33-18 106 35 64-40 55 36v32H0z"/>'+
 '<path fill="#1c3238" d="m0 103 83-30 82 24 63-20 47 17 107-31 66 31 110-27v51H0z"/>'+
 '<path fill="none" stroke="#9ab1a4" stroke-opacity=".5" d="m0 89 74-27 57 21 103-33 66 25 33-18 106 35 64-40 55 36"/>'+
 '<path fill="#101f22" d="M0 0h558v15H0zm16 0h13v116H16zM90 0h7v116h-7zM460 0h7v116h-7zM527 0h13v116h-13zM0 111h558v6H0z"/>'+
 '<path fill="none" stroke="#bda26d" stroke-opacity=".65" d="M28 16h502M96 4v107m366 0V4m66 12v94M17 16v94"/></svg>';
/** A modal subview, not a second modal. The parent still closes/restores focus
 * once; no global input listeners, camera or game save references. */
export class Hall746Scene {
 readonly panel=node('section','hc746');
 readonly state=new HuanglongHall746();
 private readonly speaker=node('p','hc-speaker');
 private readonly question=node('p','hc-question');
 private readonly caution=node('p','hc-caution');
 private readonly replies=node('ol','hc-replies');
 private readonly heading=node('h3','hc-title','天一城 · 吕洛应询');
 private readonly reaction=node('aside','hc-reaction');
 private readonly cue=node('p','hc-cue');
 private readonly look=node('details','hc-look');
 private readonly memory=node('p','hc-memory');
 private readonly step=node('span','hc-progress');
 private readonly pair=node('div','hc-options');
 private readonly picks=[0,1].map(i=>button('hc-pick','',()=>this.answer(i)));
 private readonly back:HTMLButtonElement;
 private readonly repeat=button('hc-repeat','重答这场问讯',()=>{this.state.reset();this.paint();this.heading.focus();});
 private readonly source=node('a','hc-source','正版小说第746章公开试读');
 constructor(back:()=>void){
  const scene=this.panel;scene.hidden=true;scene.setAttribute('aria-label','天一城 · 吕洛答讯');
  const head=node('header','hc-head'),left=node('div','hc-headwords');
  this.heading.tabIndex=-1;
  this.back=button('hc-back','返回沙盘',back);
  left.append(node('small','hc-overline','小说选段 · 第746章'),this.heading);head.append(left,this.back);
  const art=node('div','hc-art');art.innerHTML=hallSky;
  const cap=node('span','hc-cap','比黄龙山交手更晚 · 游戏原创厅景');art.append(cap);
  const intro=node('p','hc-intro','军报之后，换到吕洛的位置。只答他当时知道的事；韩立不在此堂。');
  this.reaction.setAttribute('aria-label','吕洛第二答后的席间反应');
  this.look.append(node('summary','hc-glance','回看席间：徐长景道贺'),this.memory);
  this.reaction.append(this.cue,this.look);
  this.replies.setAttribute('aria-label','吕洛已经说过的话');
  this.step.setAttribute('aria-live','polite');
  this.caution.setAttribute('aria-live','polite');this.caution.setAttribute('aria-atomic','true');
  this.pair.setAttribute('role','group');this.pair.setAttribute('aria-label','选择吕洛的回应');
  this.pair.append(...this.picks);
  const end=node('footer','hc-foot');this.source.href=hallExcerpt;this.source.target='_blank';this.source.rel='noopener noreferrer';
  end.append(this.repeat,this.source);
  scene.append(head,art,intro,this.step,this.replies,this.speaker,this.question,this.pair,this.caution,end);
  this.paint();
 }
 show(){this.panel.hidden=false;this.paint();this.heading.focus({preventScroll:true});}
 hide(){this.panel.hidden=true;}
 get active(){return !this.panel.hidden}
 private answer(i:number){
  if(!this.active)return;
  const allowed=this.state.answer(i);
  this.paint();
  if(allowed){
   // Focus stays within this view; the newly asked question is read
   // instead of keeping focus on a reused reply with a different text.
   // Read the closing line too: a second Enter must not restart three answers.
   // Replay stays the next visible button for an intentional Tab/activation.
   this.question.focus();
  }
 }
 private paint(){
  const q=this.state,current=q.current;
  this.panel.dataset.answered=String(q.count);
  this.step.textContent=q.complete?'三问已答 · 此段到此为止':'第 '+(q.count+1)+' / 3 问';
  const spoken=q.replies.map(line=>node('li','hc-record',line));
  // The room reacts to the second reply, before the elder's question and the third reply.
  // Keep that beat with its own line whether reading live or revisiting the completed record.
  spoken[1]?.append(this.reaction);
  this.replies.replaceChildren(...spoken);
  this.replies.hidden=q.count===0;
  const beat=q.roomBeat;
  this.reaction.hidden=!beat;
  if(!beat)this.look.open=false;
  this.cue.textContent=beat?.cue??'';
  this.memory.textContent=beat?.memory??'';
  this.speaker.textContent=current?.speaker??'此处不是追逐结局';
  this.question.textContent=current?.question??'落云宗仍未收到韩立的回讯。此处只到三问，不演他何时、如何归来。';
  this.question.tabIndex=-1;
  this.pair.hidden=q.complete;
  this.picks.forEach((b,i)=>{b.textContent=current?.picks[i]??'';b.disabled=q.complete});
  this.caution.textContent=q.feedback;
  this.caution.hidden=!q.feedback;
  this.repeat.hidden=!q.complete;
 }
}
