import {WarChart745,stations} from '../story/HuanglongWarChart745';
import './war-chart745.css';
import {Hall746Scene} from './Hall746Scene';
const el=<K extends keyof HTMLElementTagNameMap>(k:K,c:string,text='')=>{const n=document.createElement(k);n.className=c;n.textContent=text;return n};
const btn=(c:string,text:string,run:()=>void)=>{const b=el('button',c,text);b.type='button';b.addEventListener('click',run);return b};
const mapArt='<svg viewBox="0 0 600 184" preserveAspectRatio="none" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">'+
 '<g fill="none" stroke="#6d948b" opacity=".30"><path d="M0 109Q34 68 63 78T124 59T186 53M0 118Q40 80 60 86T129 66T189 62M13 133Q49 90 73 98T139 81T190 79M370 14Q411 51 459 47T600 79M397 7Q424 39 459 39T600 63M390 145Q440 110 477 124T599 103M392 153Q439 118 478 131T600 114"/></g>'+
 '<path d="M263 -6Q322 27 290 50T324 96T297 154T314 196" fill="none" stroke="#548a93" opacity=".32" stroke-width="6"/>'+
 '<path d="M263 -6Q322 27 290 50T324 96T297 154T314 196" fill="none" stroke="#b7d2c5" opacity=".45"/>'+
 '<g fill="none" stroke="#7c9588" stroke-width="2" stroke-dasharray="3 5"><path d="M94 121Q153 75 220 85T305 72"/><path d="M305 72Q362 107 409 76T508 61"/></g>'+
 '<g fill="none" stroke="#d9b977" stroke-width="3" stroke-linecap="round"><path class="wc-leg wc-leg1" pathLength="1" d="M94 121Q153 75 220 85T305 72"/><path class="wc-leg wc-leg2" pathLength="1" d="M305 72Q362 107 409 76T508 61"/></g></svg>';
export class WarChart745Panel {
 readonly dialog=el('dialog','wc745');
 readonly state=new WarChart745();
 private tip=el('p','wc-tip');private title=el('h3','wc-sub');private report=el('p','wc-report');private note=el('p','wc-note');private count=el('span','wc-counter');
 private nodes:HTMLButtonElement[]=[];
 private group=el('div','wc-map');
 private fold=btn('wc-fold','合上沙盘',()=>this.close());
 private previous:(()=>HTMLElement)|null=null;
 private readonly mapPage=el('div','wc-page');
 private readonly hall=new Hall746Scene(()=>this.showMap(true));
 private readonly next=btn('wc-next','后来 · 天一城答讯',()=>this.showHall());
 constructor(private change:(open:boolean)=>void){
  const d=this.dialog;d.setAttribute('aria-label','黄龙山战后 · 三地军报');
  const head=el('header','wc-head');const words=el('div','wc-headwords');words.append(el('small','','原著第745章 · 战后纪事'),el('h2','','山河军报'));
  head.append(words,this.fold);
  const context=el('p','wc-desc','镜头离开追遁途中。此图整理日后传回的消息，不代表韩立此时知道，也不补写他如何脱身。');
  this.group.setAttribute('role','group');this.group.setAttribute('aria-label','选择军报对应地点');this.group.innerHTML=mapArt;
  stations.forEach((p,i)=>{const n=btn('wc-node wc-node-'+i,'',()=>this.select(i));
   n.setAttribute('aria-label','查阅'+p.name);n.append(el('span','wc-seal',p.seal),el('span','wc-name',p.name));this.nodes.push(n);this.group.append(n)});
  const rail=el('div','wc-rail');rail.append(el('span','','战事次序示意 · 非方位图'),this.count);
  const packet=el('div','wc-packet');packet.append(this.title,this.report,this.note);
  this.tip.setAttribute('aria-live','polite');this.tip.setAttribute('aria-atomic','true');
  this.next.hidden=true;
  this.mapPage.append(head,context,rail,this.group,this.tip,packet,this.next);
  d.append(this.mapPage,this.hall.panel);
  // Native modal semantics: focus trap, tap activation and Tab/Enter work
  // without global movement bindings. F8 can still open the game's own lab.
  d.addEventListener('cancel',e=>{e.preventDefault();this.close()});
  d.addEventListener('keydown',e=>{if(e.isComposing||e.repeat||e.altKey||e.ctrlKey||e.metaKey||!this.active||this.hall.active)return;
   const number=Number(e.key);if(Number.isInteger(number)&&number>=1&&number<=3){e.preventDefault();this.select(number-1);this.nodes[number-1].focus();return}
   const arrow=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
   if(arrow){e.preventDefault();const n=this.nodes.indexOf(document.activeElement as HTMLButtonElement);this.nodes[(Math.max(0,n)+arrow+3)%3].focus();}
  });
  document.body.append(d);this.paint();
 }
 get active(){return this.dialog.open}
 open(trigger:HTMLElement|(()=>HTMLElement)){
  if(this.active)return;this.showMap(false);this.previous=typeof trigger==='function'?trigger:()=>trigger;this.dialog.showModal();this.change(true);
  this.nodes[this.state.complete ? this.state.pinned : this.state.placed].focus({preventScroll:true});
 }
 close(restore=true){if(!this.active)return;this.dialog.close();const p=this.previous;this.previous=null;this.change(false);if(restore){const target=p?.();if(target?.isConnected&&!target.hidden)target.focus({preventScroll:true});}}
 destroy(){if(this.active)this.close(false);this.dialog.remove();}
 private showMap(focus:boolean){
  this.hall.hide();this.mapPage.hidden=false;
  this.dialog.setAttribute('aria-label','黄龙山战后 · 三地军报');
  if(focus)this.next.focus();
 }
 private showHall(){
  if(!this.active||!this.state.complete)return;
  this.mapPage.hidden=true;this.dialog.scrollTop=0;
  this.dialog.setAttribute('aria-label','天一城 · 吕洛答讯');this.hall.show();
 }
 private select(i:number){if(!this.active)return;this.state.select(i);this.paint();}
 private paint(){
  const q=this.state;this.group.dataset.placed=String(q.placed);
  this.count.textContent=q.placed+' / 3 已归位';this.next.hidden=!q.complete;
  this.nodes.forEach((b,i)=>{b.dataset.filed=String(i<q.placed);b.setAttribute('aria-pressed',String(q.pinned===i));});
  this.tip.textContent=q.message;
  const p=stations[q.pinned];this.title.textContent=p?p.stamp+'　'+p.title:'待落印';
  this.report.textContent=p?p.report:'军报不计胜负，也不写入正篇。';
  this.note.textContent=p?p.note:'点地图上的印记，也可用数字键 1、2、3 选择。';
 }
}

