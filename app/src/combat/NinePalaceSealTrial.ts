import {AdditiveBlending,Group,Mesh,MeshBasicMaterial,RingGeometry,Vector3} from 'three';
import type {Player} from '../types';
import {NinePalaceSealCore} from './NinePalaceSealCore';
import {NinePalaceSealVisual} from './NinePalaceSealVisual';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
export class NinePalaceSealTrial {
 readonly root=new Group();
 readonly visual=new NinePalaceSealVisual();
 readonly rules:NinePalaceSealCore;
 private readonly focus=V();
 private readonly viewEye=V();
 private time=0;
 private viewUntil=0;
 private scene='array';
 private cursor=0;
 private lastChord=-99;
 private readonly exit:Mesh<RingGeometry,MeshBasicMaterial>;

 constructor(stage:{add:(g:Group)=>unknown}, readonly mark:Vector3,private notify:(t:string)=>void,private sound:(k:string,v:number)=>void){
  this.rules=new NinePalaceSealCore(mark.clone().add(V(0,0,-6.6)),mark.clone());
  stage.add(this.root);this.root.add(this.visual.root);
  const symbol=new Mesh(new RingGeometry(1.13,1.19,40),new MeshBasicMaterial({color:0xafc4eb,transparent:true,opacity:.61,side:2,blending:AdditiveBlending,depthWrite:false}));
  symbol.rotation.x=-Math.PI/2;symbol.position.copy(mark).add(V(0,.073,0));
  this.root.add(symbol);
  this.exit=new Mesh(new RingGeometry(1.15,1.24,42),new MeshBasicMaterial({color:0xe1d5a6,transparent:true,opacity:.70,side:2,blending:AdditiveBlending,depthWrite:false}));
  this.exit.rotation.x=-Math.PI/2;this.exit.position.copy(mark).add(V(0,.056,5.05));this.exit.visible=false;this.root.add(this.exit);
 }
 get promptKey(){
  switch(this.rules.state){
   case 'idle':case 'escaped':return 'F';
   case 'orbit':return 'Q';
   case 'array':return 'X';
   case 'hall':return 'K';
   default:return null;
  }
 }
 get cue(){
  const r=this.rules;
  switch(r.state){
   case 'idle':return '九宫天乾符 · F 从袖中释出一套银符';
   case 'orbit':return '一百零八张银符围转 · 面朝青雷云 Q 指送';
   case 'flying':return '银符越过雷云，在上方逐张落阵位';
   case 'array':return '银符已经排齐 · X 引爆成阵，整套符只用一次';
   case 'hall':return '银阵中浮出宫殿虚影 · 稍定后 K 令它慢慢下压';
   case 'descent':return '冥雷兽独角出银弧驱散原有雷云，银殿仍向下落';
   case 'confining':return r.timeGained?'借机拉开了距离 · 冥雷兽仍会自行脱困':'短暂困住冥雷兽 · 朝身后淡金圈方向退开，不要等着补刀';
   case 'escaped':return r.timeGained?'已趁隙抽身。冥雷兽破阵离开 · 回施符圈 F 重演':'停在原处错过脱身时机。没有击杀 · 回施符圈 F 重演';
  }
 }
 private viewHold(shot:string,seconds:number){this.scene=shot;this.viewUntil=this.time+seconds}
 operate(key:string,p:Player,yaw:number){
  const r=this.rules;
  if(key==='F'&&r.release(p.position)){
   this.cursor=0;this.viewHold('papers',1.48);this.sound('soar',.44);return true;
  }
  if(key==='Q'&&r.dispatch(p.position,yaw)){
   this.viewHold('array',2.22);this.sound('soar',.57);return true;
  }
  if(key==='X'&&r.activate(p.position)){
   this.viewHold('hall',2.30);this.sound('kindle',.68);this.lastChord=this.time;return true;
  }
  if(key==='K'&&r.lower(p.position)){
   this.viewHold('descent',2.52);this.sound('soar',.46);return true;
  }
  return false;
 }
 tick(dt:number,p:Player){
  this.time+=dt;
  const r=this.rules;r.tick(dt,p.position);this.visual.update(r,this.time);
  this.exit.visible=r.state==='confining'&&!r.timeGained;
  this.exit.material.opacity=.65+.21*Math.sin(this.time*4.2);
  if(r.state==='hall'&&this.time-this.lastChord>1.11){this.lastChord=this.time;this.sound('kindle',.24);}
  for(;this.cursor<r.events.length;this.cursor++){
   const e=r.events[this.cursor];
   if(e==='108-over-cloud')this.notify('108 张银符已到雷云上空，阵位齐了。');
   if(e==='beast-cleared-thundercloud'){this.notify('银弧源自兽角，冲散的是青雷云，不是你自己的阵。');this.sound('land',.35)}
   if(e==='hall-reached-beast')this.notify('银宫实落到兽身周围，只能留下一小段脱身时间。');
   if(e==='stepped-away-during-confinement')this.notify('你已退开，不需要击倒冥雷兽。');
   if(e==='beast-got-free'){this.notify('冥雷兽已脱困。');this.sound('soar',.40)}
  }
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.viewUntil=0;
  const remaining=this.viewUntil-this.time;
  if(remaining<=0)return null;
  const narrow=aspect<.85,near=this.scene==='papers';
  if(near)this.focus.copy(p.position).add(V(0,1.20,0));
  else{this.focus.copy(this.rules.focus).lerp(p.position,.21);this.focus.y+=this.scene==='descent'?2.08:3.0}
  this.viewEye.copy(this.focus).add(near?(narrow?V(-5.5,2.6,3.1):V(-4.7,2.21,2.9)):(narrow?V(-13.4,8.6,8.1):V(-11.4,7.3,7.0)));
  return {focus:this.focus,eye:this.viewEye,fov:narrow?79:61,blend:Math.min(1,remaining/.28),shot:'nine-palace-'+this.scene};
 }
}
