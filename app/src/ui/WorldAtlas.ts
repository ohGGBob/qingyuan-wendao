import { worldPlaces,type Region } from '../data/worldGazetteer';
const NS='http://www.w3.org/2000/svg';
export class WorldAtlas {
 private panel=document.createElement('section');
 private entry=document.createElement('button');
 private region:Region='天南';
 private selected='caixia';
 private isOpen=false;
 private active=false;
 constructor(private readonly root:HTMLElement){
  this.entry.className='qy-world-tab';this.entry.type='button';this.entry.textContent='人界总览';this.entry.hidden=true;
  this.entry.onclick=()=>this.setOpen(!this.isOpen);
  this.panel.className='qy-world-atlas';this.panel.hidden=true;this.panel.setAttribute('aria-label','人界总览');
  (root.querySelector('.ink-safe')??root).append(this.entry,this.panel);
 }
 sync(mapOpen:boolean){
  this.active=mapOpen;this.entry.hidden=!mapOpen;
  if(!mapOpen&&this.isOpen)this.setOpen(false);
 }
 private setOpen(v:boolean){
  this.isOpen=v&&this.active;this.panel.hidden=!this.isOpen;
  this.entry.textContent=this.isOpen?'回到行程图':'人界总览';
  this.root.classList.toggle('ink-world-open',this.isOpen);
  if(this.isOpen)this.render();
 }
 private render(){
  const node=(tag:string,s:string)=>{const e=document.createElement(tag);e.textContent=s;return e;};
  const button=(label:string,cb:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=cb;return b;};
  this.panel.replaceChildren();
  const header=node('header','');header.append(node('h2','人界舆图'),node('small','方位示意 · 不按比例'));
  this.panel.append(header);
  const tabs=node('nav','');
  for(const r of ['天南','乱星海','草原与大晋'] as const){
   const b=button(r,()=>{this.region=r;this.selected=worldPlaces.find(x=>x.region===r)?.id??'';this.render()});
   b.setAttribute('aria-pressed',String(this.region===r));tabs.append(b);
  }
  this.panel.append(tabs);
  const body=node('div','');body.className='qy-world-grid';
  const sketch=node('div','');sketch.className='qy-world-sketch';
  // Shape is a stylized, explicitly unscaled land cue, not a fictional
  // declaration of canonical coastlines.
  const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 260 175');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
  const land=document.createElementNS(NS,'path');
  land.setAttribute('d',this.region==='乱星海'?'M46 74l20-18 14 5 10 23-7 18-30-8z M168 59l21-11 12 15-13 16-22-5z M96 122l26-7 18 16-11 19-26-4z':
    'M13 65l37-28 39 7 31-23 31 12 35-8 27 19 34 9-19 19 9 33-21 12-39 14-20 21-35-11-40 17-22-28-24-6-1-22-18-10z');
  land.setAttribute('fill','#3a5950');land.setAttribute('stroke','#a7a07a');land.setAttribute('stroke-width','1');svg.append(land);sketch.append(svg);
  const places=worldPlaces.filter(p=>p.region===this.region);
  for(const place of places){
   const p=button(place.name,()=>{this.selected=place.id;this.render()});
   p.className='qy-world-pin';p.style.left=place.map[0]*100+'%';p.style.top=place.map[1]*100+'%';
   p.setAttribute('aria-pressed',String(place.id===this.selected));p.title=place.where;sketch.append(p);
  }
  const selected=places.find(x=>x.id===this.selected)??places[0];
  const details=node('article','');details.className='qy-world-details';
  details.append(node('h3',selected.name),node('p',selected.where),node('p',selected.lore),node('small',selected.ready?(selected.id==='jiayuan'?'旧河埠可探索 · 随剧情抵达':'序章部分可探索'):'地理条目 · 尚不可前往'));
  body.append(sketch,details);this.panel.append(body);
 }
}
