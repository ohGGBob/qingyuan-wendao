import {AdditiveBlending,Group,Mesh,MeshBasicMaterial,RingGeometry,Vector3} from 'three';
import type {Player} from '../types';
import {GoldBeetleTrioCore} from './GoldBeetleTrioCore';
import {GoldBeetleTrioVisual} from './GoldBeetleTrioVisual';
import {NinePalaceSealVisual} from './NinePalaceSealVisual';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);

export class GoldBeetleTrioTrial{
 readonly root=new Group();
 readonly rules:GoldBeetleTrioCore;
 readonly visual=new GoldBeetleTrioVisual();
 readonly formerBeast=new NinePalaceSealVisual();
 private readonly focus=V();
 private readonly eye=V();
 private time=0;
 private followUntil=0;
 private cursor=0;
 constructor(scene:{add:(g:Group)=>unknown},readonly origin:Vector3,private notify:(s:string)=>void,private sound:(s:string,v:number)=>void){
  this.rules=new GoldBeetleTrioCore(origin,origin.clone().add(V(0,0,-7.65)));
  this.root.add(this.visual.root,this.formerBeast.creature);scene.add(this.root);
  const rim=new Mesh(new RingGeometry(1.24,1.31,48),new MeshBasicMaterial({color:0xbca66a,transparent:true,opacity:.55,depthWrite:false,blending:AdditiveBlending,side:2}));
  rim.rotation.x=-Math.PI/2;rim.position.copy(origin).add(V(0,.068,0));this.root.add(rim);
  this.formerBeast.creature.rotation.y=.12;
  this.formerBeast.creature.position.copy(this.rules.beast).add(V(0,1.21,0));
 }
 get promptKey(){
  const s=this.rules.stage;
  return s==='idle'||s==='done'?'F':s==='ready'?'Q':null;
 }
 get cue(){
  switch(this.rules.stage){
   case 'idle':return '三只成熟噬金虫 · F 备虫，不带出金童';
   case 'ready':return '面朝前方冥雷兽，Q 放出三朵金花';
   case 'trailing':return '三只各自飞近 · 尚未和雷弧接触';
   case 'silver-split':return '银弧从兽口分三路，实在碰虫后看状态';
   case 'claw-counter':return '金虫仍活。兽抬爪出三道青芒 · 不算杀掉金虫';
   case 'white-pull':return '银霞回卷，虫被实拉到兽口，不是自动伤害';
   case 'inside':return '噬金虫被吞住 · 等兽自己逼出';
   case 'spitting':return '兽逼出三虫。不写作韩立击杀了冥雷兽';
   case 'done':return '三虫都还在。这里只对照控虫和兽的应对 · F 再开';
  }
 }
 operate(key:string,p:Player,yaw:number){
  if(key==='F'&&this.rules.begin(p.position)){
    this.followUntil=0;this.cursor=0;this.sound('soar',.39);return true;
  }
  if(key==='Q'&&this.rules.send(p.position,yaw)){
    this.followUntil=this.time+2.41;this.sound('kindle',.45);return true;
  }
  if(key==='X'&&this.rules.stage!=='ready'&&this.rules.stage!=='idle'){
    this.followUntil=this.time+1.92;return true;
  }
  return false;
 }
 tick(dt:number){
  this.time+=dt;const r=this.rules,t=this.time;r.tick(dt);
  this.visual.update(r,t);
  const creature=this.formerBeast.creature;
  creature.position.copy(r.beast).add(V(0,1.20+(r.stage==='spitting'?.13*Math.sin(t*22):0),0));
  creature.rotation.x=r.stage==='white-pull'?.11:r.stage==='spitting'?-.14:0;
  const paw=r.stage==='claw-counter'?Math.max(0,Math.sin(t*12))*.52:0;
  this.formerBeast.legs.forEach((v,i)=>{v.rotation.x=.07*Math.sin(t*5+i)+(i===1?paw:0)});
  for(;this.cursor<r.events.length;this.cursor++){
    const v=r.events[this.cursor];
    if(v==='all-three-live-and-enlarge')this.notify('三道银弧确实碰虫，三虫未死，反而都增大。');
    if(v==='beast-rolls-silver-mouth-light')this.sound('soar',.47);
    if(v==='swallowed-not-killed')this.notify('兽将三虫吞入，胜负还没定。');
    if(v==='beast-forces-beetles-out'){this.followUntil=this.time+1.71;this.sound('land',.41)}
  }
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.followUntil=0;
  const rest=this.followUntil-this.time;if(rest<=0)return null;
  const narrow=aspect<.85;
  this.focus.copy(this.rules.beast).lerp(p.position,.34);this.focus.y+=1.14;
  this.eye.copy(this.focus).add(V(narrow?8.45:7.24,narrow?4.3:3.68,4.37));
  return {focus:this.focus,eye:this.eye,blend:Math.min(1,rest/.27),fov:narrow?77:60,shot:'gold-beetle-trio'};
 }
}
