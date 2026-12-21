import {
 AdditiveBlending,BoxGeometry,CylinderGeometry,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,
 RingGeometry,Vector3,type Object3D,
} from 'three';
import type {Player} from '../types';
import {LightningRiteCore} from './LightningRiteCore';
import {LightningRiteVisual} from './LightningRiteVisual';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const glow=(color:number,opacity:number)=>new MeshBasicMaterial({color,transparent:true,opacity,blending:AdditiveBlending,side:2,depthWrite:false});

export class LightningRiteTrial {
 readonly root=new Group();
 readonly rules:LightningRiteCore;
 readonly visual=new LightningRiteVisual();
 private readonly palm=V();
 private readonly focus=V();
 private readonly eye=V();
 private readonly near=V();
 private t=0;
 private watchUntil=0;
 private shot='prepare';
 private eventsSeen=0;
 private earlyPing=-Infinity;
 private readonly quiet=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches??false;
 private readonly field:Mesh<RingGeometry,MeshBasicMaterial>;
 private readonly slots:Mesh<CylinderGeometry,MeshStandardMaterial>[]=[];

 constructor(scene:{add:(g:Group)=>unknown},readonly origin:Vector3,
   private readonly hand:Object3D,private notify:(s:string)=>void,private sound:(s:string,v:number)=>void){
  this.rules=new LightningRiteCore(origin,origin.clone().add(V(0,0,-7.6)));
  scene.add(this.root);this.root.add(this.visual.root);
  const circ=new Mesh(new RingGeometry(1.32,1.38,50),glow(0xc5bc7a,.55));
  circ.position.copy(origin).add(V(0,.06,0));circ.rotation.x=-Math.PI/2;this.root.add(circ);
  const side=new MeshStandardMaterial({color:0x3b5056,metalness:.26,roughness:.61,emissive:0x162327,emissiveIntensity:.41});
  const shape=new CylinderGeometry(.094,.15,1.63,7);
  for(const sign of [-1,1]){
    const peg=new Mesh(shape,side);peg.position.copy(this.rules.focal).add(V(sign*1.76,.74,0));this.root.add(peg);this.slots.push(peg);
    const top=new Mesh(new BoxGeometry(.225,.12,.23),glow(sign===-1?0x90b6b0:0xc8a58e,.57));
    top.position.copy(peg.position).add(V(0,.81,0));this.root.add(top);
  }
  this.field=new Mesh(new RingGeometry(1.53,1.69,40),glow(0x89b4a9,.48));
  this.field.position.copy(this.rules.focal).add(V(0,.1,0));this.field.rotation.x=-Math.PI/2;this.root.add(this.field);
 }
 get promptKey(){
  const s=this.rules;
  if(s.phase==='idle'||s.phase==='verified'||s.phase==='missed')return 'F';
  if(s.phase==='waiting')return 'K';
  if(s.phase==='palm'&&s.availability>0)return 'Q';
  return null;
 }
 get cue(){
  const s=this.rules;
  switch(s.phase){
    case 'idle':return '祭雷术前段 · 进石圈按 F 整备';
    case 'waiting':return '站稳按 K 聚雷 · 离地走动会散功';
    case 'net':return s.weave<.62?'金弧织网 · 保持不动':'收网凝球 · 等同伴就位';
    case 'palm':return s.availability>0
      ?'朝黑丝按 Q · 余 '+(Math.ceil(s.availability*10)/10).toFixed(1)+' 秒'+(s.fadeAtSignal?'，当心迟到':'')
      :'先托稳雷球 · 同伴就位 '+s.received+'/2';
    case 'released':return '金雷破丝 · '+s.resolved+'/5';
    case 'verified':return '五丝尽断 · 5/5 · F 复试';
    case 'missed':return s.reserve===2?'信号已过，未放雷 · F 重来':'断丝 '+s.resolved+'/5 · '+(s.signalCut?'出手迟了':'对准阵心')+' · F 复试';
  }
 }
 private viewHold(which:string,dt:number){this.shot=which;this.watchUntil=this.t+dt}
 operate(key:string,p:Player,yaw:number){
  const s=this.rules,ground=p.mode==='ground',speed=Math.hypot(p.velocity.x,p.velocity.z);
  if(key==='F'&&s.begin(p.position)){
    this.watchUntil=0;this.earlyPing=-Infinity;this.eventsSeen=0;this.sound('soar',.31);
    this.visual.update(s,this.t,p.position);return true;
  }
  if(key==='K'&&s.channel(p.position,ground,speed)){
    this.viewHold('prepare',2.34);this.sound('kindle',.42);return true;
  }
  if(key==='Q'){
    if(s.release(p.position,yaw,this.hand.getWorldPosition(this.palm),ground,speed)){
      this.viewHold('release',1.28);this.sound('kindle',.73);return true;
    }
    if((s.phase==='net'||s.phase==='palm')&&this.t-this.earlyPing>.7){
      this.notify('还没到放雷时机，等两侧阵标亮起。');this.earlyPing=this.t;
    }
  }
  return false;
 }
 tick(dt:number,p:Player){
  if(!Number.isFinite(dt)||dt<=0)return;
  this.t+=dt;
  const s=this.rules,joint=this.hand.getWorldPosition(this.palm);
  s.tick(dt,p.position,p.mode==='ground',Math.hypot(p.velocity.x,p.velocity.z),joint);
  this.palm.copy(s.palm);
  this.visual.update(s,this.t,p.position);
  this.field.material.opacity=s.availability>0?.79+.14*Math.sin(this.t*5.1):.33;
  for(;this.eventsSeen<s.events.length;this.eventsSeen++){
   const e=s.events[this.eventsSeen];
   if(e==='cast-broken'){this.watchUntil=0;this.notify('聚雷中断，未耗雷力。站稳再按 K。');}
   if(e==='held-golden-sphere'&&s.phase==='palm'){this.viewHold('hold',1.42);this.notify('托住金球，等两侧阵标亮起。');this.sound('kindle',.29);}
   if(e==='allied-open'&&s.availability>0){this.notify('两侧齐了，朝黑丝按 Q！');this.sound('kindle',.49);}
   if(e==='opening-closed'){this.watchUntil=0;this.notify('信号已过，未放雷。按 F 复试。');}
   if(e==='thread-band-cleared'){this.notify('五丝尽断 · 5/5');this.sound('hit',.37);}
   if(e==='missed-thread-band')this.notify(this.cue);
  }
 }
 view(aspect:number,p:Player,interrupt:boolean){
   if(interrupt||this.quiet)this.watchUntil=0;
   const remain=this.watchUntil-this.t;if(remain<=0)return null;
   const n=aspect<.85,fire=this.shot==='release';
   this.focus.copy(p.position);
   if(fire)this.focus.lerp(this.rules.focal,.39);
   this.focus.y+=.92;
   // Stay on the launch side of the field. Reversing the camera here
   // hides the two signals and tempts players to turn away from the target.
   if(this.shot==='hold'){
     const u=this.rules.opportunity;
     this.focus.lerp(this.palm,.21).lerp(this.rules.focal,.26*u);
     this.near.set(n?-1.95:-2.53,n?1.70:1.38,n?4.92:3.71);
   }else this.near.set(n?-2.38:-3.45,n?2.49:1.85,fire?(n?6.62:5.01):4.25);
   this.eye.copy(this.focus).add(this.near);
   return {focus:this.focus,eye:this.eye,fov:n?76:59,blend:Math.min(1,remain/.24),shot:'lightning-rite-'+this.shot};
 }
}
