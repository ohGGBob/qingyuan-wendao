import {AdditiveBlending,Group,Mesh,MeshBasicMaterial,RingGeometry,Vector3} from 'three';
import type {Player} from '../types';
import {MountainApeVisual} from './MountainApeVisual';
import {ThoughtChainCore} from './ThoughtChainCore';
import {ThoughtChainVisual} from './ThoughtChainVisual';
const A=(x=0,y=0,z=0)=>new Vector3(x,y,z);
export class ThoughtChainTrial{
 readonly root=new Group();
 readonly rules:ThoughtChainCore;
 readonly visual=new ThoughtChainVisual();
 readonly hero=new MountainApeVisual();
 readonly extraHands:{root:Group;wrist:Group;sign:number;tier:number}[]=[];
 private readonly eye=A();
 private readonly focus=A();
 private now=0;private follow=0;private read=0;
 constructor(scene:{add:(g:Group)=>unknown},readonly mark:Vector3,private notify:(x:string)=>void,private sound:(x:string,n:number)=>void,private speed=1){
  this.rules=new ThoughtChainCore(mark,mark.clone().add(A(0,0,-7.6)));
  scene.add(this.root);this.root.add(this.hero.root,this.visual.root);
  this.hero.root.visible=false;this.hero.root.scale.setScalar(.86);
  for(const tier of [1,2])for(const arm of this.hero.arms){
   const root=arm.shoulder.clone(true);this.hero.spine.add(root);
   const wrist=root.children.find(x=>x.type==='Group') as Group;
   root.position.add(A(arm.sign*(.17+.16*tier),-.21*tier,.36*tier));
   root.scale.setScalar(.88-.06*tier);this.extraHands.push({root,wrist,sign:arm.sign,tier});
  }
  const ring=new Mesh(new RingGeometry(1.51,1.58,56),new MeshBasicMaterial({color:0xaaa4e1,transparent:true,opacity:.49,depthWrite:false,blending:AdditiveBlending,side:2}));
  ring.position.copy(mark).add(A(0,.11,0));ring.rotation.x=-Math.PI/2;this.root.add(ring);
 }
 get hideAvatar(){return this.hero.root.visible;}
 get promptKey(){
  const r=this.rules;
  return ['idle','finished','escaped'].includes(r.phase)?'F':r.phase==='confrontation'&&!r.cast?'Q':r.phase==='silver-held'&&!r.tightened?'K':null;
 }
 get cue(){
  const r=this.rules;
  if(r.phase==='idle')return 'F 进入六臂巨猿受敌的演练 · 只演神念之链片刻';
  if(r.phase==='confrontation')return r.cast?'半实半虚的银链正延展':r.clock<.25?'面朝虫母，先站定凝神':'现在 Q 出神念之链，别让虫母提前走脱';
  if(r.phase==='silver-held')return r.tightened?'短暂束缚 · 虫母另两首正在恢复':'K 六手掐诀勒紧银链，不会伤掉虫母气血';
  if(r.phase==='black-melt')return '虫母黑焰卷来，银链正在熔 · 天雷非韩立所放';
  if(r.phase==='escaped')return '虫母先脱困 · F 回到这一瞬做收紧对照';
  return '何康天罚雷先落到受缚虫母 · 胜负后文不演 · F 重来';
 }
 operate(key:string,p:Player,yaw:number){
  const r=this.rules;
  if(key==='F'&&p.mode==='ground'&&r.begin(p.position)){this.read=0;this.follow=this.now+4.1/this.speed;return true}
  if(key==='Q'&&r.bind(p.position,yaw)){this.follow=this.now+2.9/this.speed;this.sound('soar',.49);return true}
  if(key==='K'&&r.tighten(p.position)){this.sound('kindle',.49);return true}
  if(key==='X'&&r.phase!=='idle'){this.follow=this.now+1.66;return true}
  return false;
 }
 tick(dt:number,p:Player){
  this.now+=dt;const r=this.rules;
  r.tick(dt*this.speed,p.position);this.visual.update(r,this.now,dt);
  // Can still see the transformed protagonist when comparing the two outcomes.
  this.hero.root.visible=r.phase!=='idle';this.hero.root.position.copy(p.position);this.hero.root.rotation.y=-p.yaw;
  const energy=r.contact?Math.min(.89,.25+r.tension*.73):r.cast&&r.phase==='confrontation'?.37:0;
  this.hero.pose(dt,p.velocity.length(),energy);
  for(const w of this.extraHands){
   w.root.rotation.z=w.sign*(.70+.29*w.tier+.19*energy);
   w.root.rotation.x=-.23-energy*.80+.12*w.tier;
   w.wrist.rotation.x=-.31-energy*.68;
  }
  for(;this.read<r.events.length;this.read++){
   const e=r.events[this.read];
   if(e==='silver-links-really-tight-around-body')this.notify('神念之链缚住，仍困不住她太久。');
   if(e==='black-flame-melts-silver-chain')this.sound('kindle',.41);
   if(e==='partner-bolt-real-intersection-stop-excerpt'){this.sound('land',.66);this.notify('何康的五色刑罚之雷已落。神念之链不是这道雷。');}
  }
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.follow=0;
  const t=this.follow-this.now;if(t<=0)return null;
  const n=aspect<.82;
  this.focus.copy(this.rules.body).lerp(p.position,.38);this.focus.y+=1.63;
  this.eye.copy(this.focus).add(A(n?9.68:8.35,n?4.45:4.11,4.65));
  return {eye:this.eye,focus:this.focus,blend:Math.min(1,t/.39),fov:n?78:63,shot:'thought-chain-hold'};
 }
}
