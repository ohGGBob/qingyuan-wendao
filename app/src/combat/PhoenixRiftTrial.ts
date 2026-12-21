import {AdditiveBlending,Group,Mesh,MeshBasicMaterial,RingGeometry,Vector3} from 'three';
import type {Collider,Player} from '../types';
import {PLAYER_HEIGHT,PLAYER_RADIUS} from '../engine/BodyContact';
import {PhoenixRiftCore} from './PhoenixRiftCore';
import {PhoenixRiftVisual} from './PhoenixRiftVisual';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
type Field={ground(x:number,z:number,guess:number):number;colliders:Collider[];waterLevel?:number};
const glow=(c:number,op:number)=>new MeshBasicMaterial({color:c,opacity:op,transparent:true,depthWrite:false,side:2,blending:AdditiveBlending});

export function riftSpaceClear(field:Field,p:Readonly<Vector3>){
 const radius=PLAYER_RADIUS+.035;
 if(!Number.isFinite(p.x+p.y+p.z)||p.y<(field.waterLevel??-Infinity)-.04)return false;
 for(const {box} of field.colliders){
  if(p.y>=box.max.y-.038||p.y+PLAYER_HEIGHT<=box.min.y+.012)continue;
  const nearestX=Math.min(box.max.x,Math.max(box.min.x,p.x)),nearestZ=Math.min(box.max.z,Math.max(box.min.z,p.z));
  if(Math.hypot(p.x-nearestX,p.z-nearestZ)<radius)return false;
 }
 return true;
}

/** Drill exits are bounded open patches, not permission to traverse wall slabs. */
export function riftCorridorClear(field:Field,from:Vector3,dest:Vector3){
 if(!riftSpaceClear(field,dest)||from.distanceTo(dest)>10.5)return false;
 const n=Math.max(1,Math.ceil(Math.hypot(from.x-dest.x,from.z-dest.z)/.22)),sample=new Vector3();
 let prior=from.y;
 for(let j=1;j<=n;j++){
  sample.lerpVectors(from,dest,j/n);
  const expected=sample.y,ground=field.ground(sample.x,sample.z,expected+.92);
  if(!Number.isFinite(ground)||Math.abs(ground-expected)>1.06||Math.abs(ground-prior)>.81)return false;
  sample.y=ground;prior=ground;
  if(!riftSpaceClear(field,sample))return false;
 }
 return Math.abs(prior-dest.y)<.11;
}

export class PhoenixRiftTrial{
 readonly root=new Group();
 readonly rules:PhoenixRiftCore;
 readonly visual=new PhoenixRiftVisual();
 readonly launchRing:Mesh<RingGeometry,MeshBasicMaterial>;
 readonly exits:Mesh<RingGeometry,MeshBasicMaterial>[]=[];
 private readonly focus=V();
 private readonly eye=V();
 private t=0;
 private viewUntil=0;
 private cueIndex=0;
 private viewId='change';

 constructor(scene:{add:(g:Group)=>unknown},readonly field:Field,readonly mark:Vector3,private notify:(a:string)=>void,private sound:(s:string,v:number)=>void){
  this.rules=new PhoenixRiftCore(mark,(x,z,y)=>field.ground(x,z,y),p=>riftSpaceClear(field,p));
  scene.add(this.root);this.root.add(this.visual.root);
  this.launchRing=new Mesh(new RingGeometry(1.51,1.57,60),glow(0x9bbaa9,.52));
  this.launchRing.position.copy(mark).add(V(0,.057,0));this.launchRing.rotation.x=-Math.PI/2;this.root.add(this.launchRing);
  for(const x of this.rules.exits){
    const m=new Mesh(new RingGeometry(1.12,1.19,44),glow(0xb8a3c7,.60));m.rotation.x=-Math.PI/2;
    m.position.copy(x).add(V(0,.071,0));this.root.add(m);this.exits.push(m);
  }
 }
 get hideAvatar(){const r=this.rules;return r.hidden||r.changed>=.22;}
 get promptKey(){
  switch(this.rules.state){
    case 'waiting':case 'safe':case 'struck':case 'walked-out':return 'F';
    case 'ready':return 'K';
    case 'phoenix':return this.rules.assault?'Q':'X';
    default:return null;
  }
 }
 get cue(){
  const r=this.rules;
  switch(r.state){
   case 'waiting':return '五色彩凤破空 · F 起试演，不沿用涅槃圣体';
   case 'ready':return '站稳 K 卷身化五色彩凤，X 令虚掌来击作对照';
   case 'taking-form':return '卷身变凤，立定别移动';
   case 'phoenix':return r.assault?'两掌已来 · 面朝前方出口 Q 扇翅，注意动作有前摇':'X 试引虚掌，只能向预设空地破出';
   case 'wingbeat':return '翅已振，未隐没前仍在原处';
   case 'space':return '形入虚空 · 仍要等出口确为空地才会落脚';
   case 'returning':return '在另一处显出五彩祥光，化回人形';
   case 'safe':return r.avoidedByRift?'旧地挨掌、人在出口。真元有耗 · 回初处 F 重演':'已经回身，未计作破空避掌 · F 重演';
   case 'walked-out':return '只是实步离开，并未破空 · 回原圈 F 重演';
   case 'struck':return '原处真碰到了或出口被堵 · F 重演';
  }
 }

 private watch(id:string,sec:number){this.viewId=id;this.viewUntil=this.t+sec;}
 operate(key:string,p:Player,yaw:number){
  const r=this.rules;
  if(key==='F'&&r.begin(p.position)){
   this.cueIndex=0;this.sound('soar',.32);return true;
  }
  if(key==='K'&&r.transform(p.position,p.mode==='ground')){
   this.watch('change',1.62);this.sound('kindle',.42);return true;
  }
  if(key==='X'&&r.threat()){
   this.watch('impact',1.80);this.sound('soar',.52);return true;
  }
  if(key==='Q'&&r.wingbeat(p.position,yaw)){
   this.watch('ripple',2.12);this.sound('soar',.62);return true;
  }
  return false;
 }

 tick(dt:number,p:Player){
  this.t+=dt;
  const r=this.rules, prior=p.position.clone();
  r.tick(dt,p.position,p.mode==='ground',Math.hypot(p.velocity.x,p.velocity.z),dest=>{
   if(!riftCorridorClear(this.field,r.launch,dest))return false;
   p.position.copy(dest);p.velocity.set(0,0,0);p.mode='ground';return true;
  });
  this.visual.update(r,this.t,p.position,p.yaw);
  const pulse=r.assault&&!r.impact?.53+.31*Math.sin(this.t*12):.45;
  this.launchRing.material.opacity=pulse;
  for(let i=0;i<this.exits.length;i++){
   const m=this.exits[i],d=riftSpaceClear(this.field,r.exits[i]);
   m.material.opacity=(.63+.17*Math.sin(this.t*4+i))*(d?1:.35);
  }
  for(;this.cueIndex<r.events.length;this.cueIndex++){
   const e=r.events[this.cueIndex];
   if(e==='five-color-phoenix')this.notify('已变为自己所化彩凤，不是离手飞出去的火影。');
   if(e==='vanished-after-flap')this.notify('彩凤已隐入虚空。');
   if(e==='palms-strike-old-place')this.sound('land',.52);
   if(e==='emerged-at-clear-exit')this.notify('彩光落在另一处，正在收回人形。');
   if(e==='landing-no-longer-clear')this.notify('出口受阻，这一跳不会把你送进障碍。');
  }
  return prior.distanceToSquared(p.position)>1;
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.viewUntil=0;
  const remain=this.viewUntil-this.t;if(remain<=0)return null;
  const narrow=aspect<.84,wide=this.viewId!=='change';this.focus.copy(p.position);this.focus.y+=.79;
  if(wide&&this.rules.pathDistance>1)this.focus.copy(this.rules.launch).lerp(this.rules.land,.39).add(V(0,1.14,0));
  this.eye.copy(this.focus).add(wide?V(narrow?12.6:10.6,narrow?8.5:7.25,4.4):V(narrow?7.2:6.9,narrow?3.86:3.23,3.77));
  return {focus:this.focus,eye:this.eye,blend:Math.min(1,remain/.3),fov:wide?(narrow?79:63):(narrow?69:55),shot:'phoenix-rift-'+this.viewId};
 }
}
