import {
 AdditiveBlending,CylinderGeometry,DoubleSide,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,
 Object3D,OctahedronGeometry,RingGeometry,SphereGeometry,Vector3,
} from 'three';
import type {Collider,Player} from '../types';
import {VoidEyeGhostCore} from './VoidEyeGhostCore';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const round=new SphereGeometry(1,15,10);
const axis=V(0,1,0);
const material=(color:number,opacity:number)=>new MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:DoubleSide});
const mist=(color:number,opacity:number)=>{const m=material(color,opacity);m.blending=AdditiveBlending;return m};
const solid=(color:number)=>new MeshStandardMaterial({color,roughness:.74});
function spectralWoman(faint:boolean){
 const group=new Group(),cloth=faint?mist(0xa3bcd7,.27):solid(0xe5e7e2),shade=faint?mist(0xb9cddd,.18):solid(0xcdb8b0);
 const m=(geo:CylinderGeometry|SphereGeometry|OctahedronGeometry,use:MeshBasicMaterial|MeshStandardMaterial,x:number,y:number,z:number)=>{
  const o=new Mesh(geo,use);o.position.set(x,y,z);group.add(o);return o;
 };
 const skirt=m(new CylinderGeometry(.18,.44,1.02,13,3,true),cloth,0,.50,0);skirt.scale.z=.68;
 const bodice=m(round,cloth,0,1.22,-.014);bodice.scale.set(.221,.27,.145);
 const hood=m(round,cloth,0,1.63,.037);hood.scale.set(.148,.19,.139);
 const visage=m(round,shade,0,1.62,-.051);visage.scale.set(.091,.13,.076);
 const hair=m(round,faint?shade:solid(0x252333),.092,1.57,-.05);hair.scale.set(.034,.215,.036);
 const bangs=m(round,faint?shade:solid(0x272431),-.037,1.70,-.088);bangs.scale.set(.093,.058,.036);bangs.rotation.z=-.29;
 const outer=m(new CylinderGeometry(.098,.171,.148,14,2,true),faint?shade:solid(0xb7b3b8),0,1.38,.050);outer.scale.z=.84;
 for(let i=0;i<3;i++){
  const lining=m(new OctahedronGeometry(1),faint?shade:solid(0xbfc3c4),-.14+i*.14,.68+(i%2)*.039,-.192);
  lining.scale.set(.026,.37,.022);lining.rotation.z=(i-1)*.15;
 }
 for(const k of [-1,1]){
  const sleeve=m(new CylinderGeometry(.082,.147,.51,10,2,true),cloth,k*.25,1.073,.023);sleeve.rotation.z=k*.233;sleeve.scale.z=.72;
  const ribbon=m(new OctahedronGeometry(1),faint?shade:solid(0xababbc),k*.105,.76,.157);ribbon.scale.set(.024,.30,.016);ribbon.rotation.z=.08*k;
 }
 return group;
}
export class VoidEyeGhostTrial{
 readonly root=new Group();
 readonly rules:VoidEyeGhostCore;
 readonly mirages=Array.from({length:7},()=>spectralWoman(true));
 readonly whiteRobe=spectralWoman(false);
 readonly crown=new Group();
 readonly beam=new Mesh(new CylinderGeometry(1,1,1,10),material(0x140b24,.95));
 readonly rim=new Mesh(new CylinderGeometry(1,1,1,10),mist(0x837aa3,.33));
 readonly displacement=new Group();
 readonly centreBead=new Mesh(new OctahedronGeometry(.092),mist(0xccc0eb,.45));
 private readonly eye=V();
 private readonly focus=V();
 private readonly dir=V();
 private readonly headPoint=V();
 private gone=0;private now=0;private cursor=0;private flash=0;
 constructor(scene:{add:(g:Group)=>unknown},field:{colliders:Collider[]},readonly origin:Vector3,head:Object3D,private notify:(s:string)=>void,private sound:(s:string,n:number)=>void){
  this.rules=new VoidEyeGhostCore(origin,field.colliders);
  scene.add(this.root);this.root.add(...this.mirages,this.whiteRobe,this.displacement,this.beam,this.rim,this.centreBead);
  this.crown.position.set(0,.061,-.095);head.add(this.crown);
  const surround=new Mesh(round,solid(0x5a3847));surround.scale.set(.018,.029,.006);this.crown.add(surround);
  const eye=new Mesh(round,solid(0x160e25));eye.scale.set(.013,.022,.0077);eye.position.z=-.005;this.crown.add(eye);
  const wet=new Mesh(round,mist(0xd8c4e8,.67));wet.scale.set(.004,.006,.003);wet.position.set(-.003,.006,-.012);this.crown.add(wet);this.crown.visible=false;
  for(let i=0;i<3;i++){
   const ring=new Mesh(new RingGeometry(.67,.72,56),i===1?material(0x2b1839,.53):mist(0x8491b3,.33));
   ring.rotation.x=.63+i*.31;ring.rotation.z=i*.42;this.displacement.add(ring)
  }
  this.whiteRobe.visible=this.beam.visible=this.rim.visible=this.displacement.visible=this.centreBead.visible=false;
  this.mirages.forEach(x=>x.visible=false);
  const floor=new Mesh(new RingGeometry(1.1,1.16,48),mist(0xacb3ce,.38));
  floor.position.copy(origin).add(V(0,.065,0));floor.rotation.x=-Math.PI/2;this.root.add(floor);
 }
 get promptKey(){
  const p=this.rules.phase;
  return p==='idle'||p==='gone'||p==='revealed'?'F':p==='decoys'?'K':p==='sensed'?'Q':null;
 }
 get cue(){
  const s=this.rules;
  if(s.phase==='idle')return 'F 入局 · 白影和真身不是同一靶';
  if(s.phase==='decoys')return '前面白影一散又分。X 试散白影，K 用神念寻身后异常';
  if(s.phase==='sensed')return '身后有一处异常。转身朝它 Q 开破灭法目 · 余 '+s.charges+' 次';
  if(s.phase==='black-ray')return '眉间法目出一道乌光，只能触及实际射线所过';
  if(s.phase==='gone')return '没有逼出真身 · F 重来';
  return '白袍真身被逼出，袍子无损，神念也没看穿她 · F 对照';
 }
 operate(key:string,p:Player,yaw:number){
  const r=this.rules;
  if(key==='F'&&r.start(p.position)){this.cursor=0;this.flash=0;this.gone=0;return true}
  if(key==='K'&&r.sense(p.position)){this.sound('soar',.33);return true}
  if(key==='X'&&r.disperse(p.position,yaw)){this.sound('kindle',.27);return true}
  if(key==='Q'&&r.cast(p.position,yaw)){p.yaw=yaw;this.flash=.37;this.sound('kindle',.52);return true}
  return false;
 }
 tick(dt:number,p:Player){
  const r=this.rules;this.now+=dt;this.flash=Math.max(0,this.flash-dt);r.tick(dt);
  for(let i=0;i<this.mirages.length;i++){
   const v=this.mirages[i],d=r.decoys[i];
   v.visible=d.alive&&!['idle','revealed','gone'].includes(r.phase);
   v.position.copy(d.p);v.position.y+=.17+.18*Math.sin(this.now*6+i);
   v.rotation.y=Math.PI+i*.20+.19*Math.sin(this.now*2+i);
  }
  this.whiteRobe.visible=r.bodyFound;this.whiteRobe.position.copy(r.at);this.whiteRobe.rotation.y=Math.atan2(r.at.x-p.position.x,r.at.z-p.position.z);
  this.crown.visible=this.flash>0;r.bodyFound?this.gone+=dt:this.gone=0;
  if(this.flash>0)this.crown.getWorldPosition(this.headPoint);else this.headPoint.copy(r.beamOrigin);
  const span=this.dir.copy(r.beamTip).sub(this.headPoint).length();
  for(const [i,m] of [this.beam,this.rim].entries()){
   m.visible=(r.phase==='black-ray'||this.gone<.126&&r.bodyFound)&&span>.08;
   m.position.copy(this.headPoint).lerp(r.beamTip,.50);
   if(span>.001)m.quaternion.setFromUnitVectors(axis,this.dir.normalize());m.scale.set(i?.077:.036,span,i?.077:.036);
  }
  this.displacement.visible=r.rippled||r.bodyFound&&this.gone<.49;
  this.displacement.position.copy(r.locus);
  this.displacement.rotation.y=.6+this.now*4;
  this.displacement.scale.setScalar(.88+this.gone*2.6);
  this.centreBead.visible=r.phase==='sensed'&&r.pureSense;
  this.centreBead.position.copy(p.position).add(V(Math.sin(r.cueBearing)*1.04,1.63,-Math.cos(r.cueBearing)*1.04));
  this.centreBead.scale.setScalar(.85+.18*Math.sin(this.now*9));
  for(;this.cursor<r.events.length;this.cursor++){
   const e=r.events[this.cursor];
   if(e==='black-distortion-then-one-unharmed-white-robe'){this.sound('land',.54);this.notify('乌光击中空处后，一位白袍真身跌出，白影不再分生。');}
   if(e==='thought-feels-behind-without-seeing-through-robe')this.notify('先感到身后异动，还看不见真身。');
  }
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt||!this.rules.bodyFound||this.gone>2.1)return null;
  const narrow=aspect<.84;
  this.focus.copy(this.rules.form).lerp(p.position,narrow?.51:.37);this.focus.y+=1.12;
  this.eye.copy(this.focus).add(V(narrow?10.27:7.30,narrow?4.83:3.98,narrow?-4.73:-4.54));
  return {eye:this.eye,focus:this.focus,blend:Math.min(1,(2.1-this.gone)/.31),fov:narrow?77:62,shot:'void-eye-robe-reveal'};
 }
}
