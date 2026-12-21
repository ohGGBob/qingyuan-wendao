import {AdditiveBlending,BufferGeometry,ConeGeometry,CylinderGeometry,DoubleSide,Float32BufferAttribute,Group,LineBasicMaterial,
 LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,RingGeometry,SphereGeometry,Vector3} from 'three';
import type {Collider,Player} from '../types';
import {YinSoulCocoonCore} from './YinSoulCocoonCore';
type Field={ground(x:number,z:number,y:number):number;colliders:{box:Collider['box']}[];waterLevel?:number};
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z),up=V(0,1,0);
const ball=new SphereGeometry(1,16,13),cloth=new ConeGeometry(1,1,11,2,true),stone=new OctahedronGeometry(1);
const glow=(color:number,opacity:number,add=true)=>new MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:DoubleSide,...(add?{blending:AdditiveBlending}:{})});
const skin=(color:number,emissive=0)=>new MeshStandardMaterial({color,emissive,roughness:.82});
function draw(f:Group,g:SphereGeometry|ConeGeometry|OctahedronGeometry,m:MeshBasicMaterial|MeshStandardMaterial,x:number,y:number,z:number,sx:number,sy:number,sz:number){
 const w=new Mesh(g,m);w.position.set(x,y,z);w.scale.set(sx,sy,sz);f.add(w);return w;
}
export class YinSoulCocoonTrial{
 readonly rules:YinSoulCocoonCore;
 readonly root=new Group();
 readonly ghosts=Array.from({length:9},()=>new Group());
 readonly keeper=new Group();
 readonly beast=new Group();
 readonly husk=new Group();
 readonly gate=new Group();
 readonly braid:LineSegments<BufferGeometry,LineBasicMaterial>;
 readonly bolt=new Mesh(new CylinderGeometry(1,1,1,8),glow(0xf2d070,.83));
 readonly warpRings:Mesh<RingGeometry,MeshBasicMaterial>[]=[];
 private readonly c0=V();
 private readonly c1=V();
 private readonly n=V();
 private readonly eye=V();
 private readonly focus=V();
 private now=0;
 private watch=0;
 private seen=0;
 private art=0;
 private prev='';
 constructor(scene:{add:(g:Group)=>unknown},field:Field,readonly mark:Vector3,private notify:(s:string)=>void,private sound:(s:string,n:number)=>void){
  this.rules=new YinSoulCocoonCore(mark,field);scene.add(this.root);
  this.root.add(this.keeper,this.beast,this.husk,this.gate,this.bolt,...this.ghosts);
  const ghostskin=glow(0x718393,.27),veil=glow(0xb7bbc0,.19),armour=skin(0x3f4b54,0x151822),mask=skin(0x4d535a,0x1e252a),silk=skin(0x302b39,0x0d071a);
  for(const g of this.ghosts){
   draw(g,cloth,ghostskin,0,.09,0,.25,.54,.18);
   draw(g,ball,veil,0,.41,-.051,.10,.13,.089);
   for(const k of [-1,1])draw(g,stone,ghostskin,k*.12,.11,.02,.10,.23,.063);
  }
  draw(this.keeper,ball,armour,0,-.38,0,.45,.48,.30);
  draw(this.keeper,cloth,armour,0,-.83,-.091,.43,1.10,.28);
  draw(this.keeper,ball,mask,0,.11,.025,.19,.24,.17);
  draw(this.keeper,stone,silk,0,.34,.026,.19,.21,.15);
  for(const k of [-1,1]){
   const arm=draw(this.keeper,stone,armour,k*.37,-.36,.014,.15,.34,.14);arm.rotation.z=k*.46;
   draw(this.keeper,ball,glow(0x9dd9c5,.61),k*.061,.13,.155,.031,.020,.017);
  }
  draw(this.beast,ball,armour,0,.37,-.062,.18,.28,.22);
  draw(this.beast,ball,mask,0,.60,-.12,.13,.145,.13);
  draw(this.beast,ball,silk,0,.59,-.228,.081,.077,.047);
  for(const k of [-1,1]){
   draw(this.beast,ball,armour,k*.104,.22,.02,.063,.15,.079);
   draw(this.beast,ball,mask,k*.11,.617,-.09,.049,.056,.045);
  }
  draw(this.husk,ball,silk,0,0,0,.40,.67,.39);
  for(let i=0;i<12;i++){
   const f=new Mesh(new RingGeometry(.351+.019*Math.sin(i*.83),.359+.019*Math.sin(i*.83),30),glow(0x875360,.53));
   f.rotation.x=Math.PI/2+i*.17;f.rotation.z=i*.47;f.position.y=(i-5.5)*.07;this.husk.add(f);
  }
  const markCocoon=draw(this.husk,stone,glow(0xd77d86,.49),0,.04,.385,.13,.19,.062);
  markCocoon.rotation.z=.43;
  const gd=new BufferGeometry();gd.setAttribute('position',new Float32BufferAttribute(new Float32Array(64*6),3));const strip=gd.getAttribute('position');
  for(let i=0;i<64;i++){
   const u=(i%16)/16,ring=Math.floor(i/16),angle=u*Math.PI*2,a2=angle+Math.PI/8;
   const wobble=1.3+.28*Math.sin(i*7.23)+ring*.22;
   strip.setXYZ(i*2,Math.sin(angle)*wobble,Math.cos(angle)*wobble,.05*Math.sin(i));
   strip.setXYZ(i*2+1,Math.sin(a2)*(wobble+.096*Math.cos(i)),Math.cos(a2)*(wobble+.11*Math.sin(i)),.09*Math.cos(i));
  }
  this.gate.add(new LineSegments(gd,new LineBasicMaterial({color:0xa79ac4,opacity:.73,transparent:true,depthWrite:false,blending:AdditiveBlending})));
  this.gate.rotation.y=Math.PI*.52;
  for(let i=0;i<4;i++){const a=new Mesh(new RingGeometry(.52+.19*i,.57+.19*i,48),glow(i%2?0xc4e4ff:0xacdbc9,.39));a.rotation.x=-Math.PI/2;a.visible=false;this.root.add(a);this.warpRings.push(a);}
  const trail=new BufferGeometry();trail.setAttribute('position',new Float32BufferAttribute(new Float32Array(9*9*6),3));
  this.braid=new LineSegments(trail,new LineBasicMaterial({color:0xd9bd76,transparent:true,opacity:.70,depthWrite:false,blending:AdditiveBlending}));
  this.braid.frustumCulled=false;this.root.add(this.braid);
  this.gate.visible=this.bolt.visible=this.braid.visible=this.keeper.visible=this.beast.visible=this.husk.visible=false;this.ghosts.forEach(q=>q.visible=false);
 }
 get nightLevel(){return this.rules.shadowExit?.27:.75;}
 get promptKey(){const r=this.rules;return r.phase==='idle'||r.phase==='escaped'||r.phase==='cocoon'?'F':r.phase==='enclosed'||r.phase==='injured'?'K':r.phase==='tested'?'Q':r.phase==='flanked'?'X':null}
 get cue(){
  const r=this.rules;
  switch(r.phase){
   case 'idle':return 'F 入阴魂空间节选 · 单靠啼魂霞光拿不下凝实鬼王';
   case 'enclosed':return 'K 放啼魂鼻中霞光，先收普通游魂';
   case 'tested':return r.testedStubborn?'鬼王仍凝实。Q 借已有风雷翅遁到侧后':'黄霞吸入普通凶魂，鬼王没有被吸动';
   case 'winding':return '风雷翅检过路，只遁这一段';
   case 'flanked':return '转向鬼王再 X 放已有辟邪神雷：实击才破凝魄';
   case 'thunder':return '看金雷是否真正穿过鬼王所在，不是切镜必命中';
   case 'injured':return '鬼王凝魄已松，K 再让啼魂趁机吸入';
   case 'drawing':return '实被吸入后啼魂才会结黑茧';
   case 'cocoon':return '余凶魂尚在。面向发暗光的壁界 F 用破灭法目带茧离开';
   case 'eye':return '法目击开的是空间界壁，韩立带黑茧脱离';
   case 'escaped':return '带出原本的啼魂黑茧，并未清空全部凶魂 · 回标记重演';
  }
 }
 operate(key:string,p:Player,yaw:number){
  const r=this.rules;
  if(key==='F'&&r.begin(p.position)){this.seen=0;this.prev='';return true}
  if(key==='K'&&r.nose()){this.watch=this.now+2.91;this.sound('kindle',.42);return true}
  if(key==='Q'&&r.wings(p.position)){this.watch=this.now+1.41;this.sound('soar',.39);return true}
  if(key==='X'&&r.lightning(p.position,yaw)){this.watch=this.now+1.4;this.sound('soar',.51);return true}
  if(key==='F'&&r.rupture(p.position,yaw)){this.watch=this.now+1.81;this.sound('land',.55);return true}
  return false;
 }
 tick(dt:number,p:Player){
  this.now+=dt;this.art=Math.max(0,this.art-dt);const r=this.rules,moved=r.tick(dt,p.position);
  const active=r.phase!=='idle';
  if(r.phase!==this.prev){this.prev=r.phase;if(r.phase==='flanked'||r.phase==='escaped')this.art=.48;}
  this.keeper.visible=active&&!r.swallowed;
  this.keeper.position.copy(r.guardian);this.keeper.rotation.y=-Math.atan2(p.position.x-r.guardian.x,r.guardian.z-p.position.z);
  this.keeper.scale.setScalar(r.thunderHit?.91+Math.sin(this.now*14)*.045:1);
  this.beast.visible=active&&!r.swallowed;this.beast.position.copy(r.monkey);
  this.husk.visible=r.heldCocoon;this.husk.position.copy(r.orb);this.husk.rotation.y=.23+this.now*.74;
  for(let i=0;i<9;i++){
   const v=this.ghosts[i],s=r.spirits[i];v.visible=active&&!r.shadowExit&&!s.consumed;
   v.position.copy(s.p);v.rotation.y=1.4+i*.32+this.now*.41;
   if(r.phase==='enclosed')v.position.y+=.15*Math.sin(i+this.now*2);
  }
  this.gate.visible=r.phase==='cocoon'||r.phase==='eye'||r.phase==='escaped'&&this.art>.04;
  this.gate.position.copy(r.rayGoal);this.gate.scale.setScalar(r.cracked?1.14+.08*Math.sin(this.now*24):.88);
  this.bolt.visible=r.phase==='thunder'||r.phase==='eye';
  if(this.bolt.visible){
   this.n.copy(r.boltTip).sub(r.muzzle);const l=this.n.length();
   if(l>.0001)this.bolt.quaternion.setFromUnitVectors(up,this.n.multiplyScalar(1/l));
   this.bolt.position.copy(r.muzzle).lerp(r.boltTip,.5);this.bolt.scale.set(.038,l,.038);
   this.bolt.material.color.setHex(r.phase==='eye'?0x81738d:0xf2d070);
  }
  for(let i=0;i<this.warpRings.length;i++){
   const v=this.warpRings[i];v.visible=this.art>i*.07;v.position.copy(p.position).add(V(0,.10+i*.20,0));
   v.scale.setScalar(1+(i+.76)*(.45-this.art)*.58);v.material.opacity=Math.max(0,(this.art-i*.07)*.72);
  }
  this.braid.visible=r.phase==='tested'||r.phase==='drawing';
  if(this.braid.visible){
   const attr=this.braid.geometry.getAttribute('position');
   for(let i=0;i<9;i++){
    const spirit=r.spirits[i];
    this.c1.copy(r.phase==='drawing'?r.guardian:spirit.p);
    for(let j=0;j<9;j++)for(let k=0;k<2;k++){
     const t=(j+k)/9;this.c0.copy(r.monkey).add(V(0,.59,-.19));
     this.c0.lerp(this.c1,spirit.consumed&&r.phase!=='drawing'?0:t);
     this.c0.x+=.064*Math.sin(j+k+this.now*20+i);this.c0.y+=.15*Math.sin(t*3.14+i+this.now*6);
     attr.setXYZ((i*9+j)*2+k,this.c0.x,this.c0.y,this.c0.z);
    }
   }
   this.braid.material.opacity=.24+r.glow*.39;attr.needsUpdate=true;
  }
  for(;this.seen<r.events.length;this.seen++){
   const e=r.events[this.seen];
   if(e==='six-practice-shadows-reached-not-the-substantial-king')this.notify('普通凶魂已收，鬼王仍凝实，没有被鼻中霞光吸动。');
   if(e==='soul-beast-dark-cocoon-with-living-shadows-unfinished')this.notify('啼魂结黑茧，应带茧离开，不必清空其他凶魂。');
  }
  return moved;
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.watch=0;
  const t=this.watch-this.now;if(t<=0)return null;
  const n=aspect<.84,r=this.rules;this.focus.copy(r.phase==='cocoon'||r.shadowExit?r.orb:r.guardian).lerp(p.position,n?.48:.32);this.focus.y+=.89;
  this.eye.copy(this.focus).add(V(n?9.10:7.51,n?4.93:4.10,4.88));
  return {eye:this.eye,focus:this.focus,blend:Math.min(1,t/.36),fov:n?78:62,shot:'yin-soul-combination'};
 }
}
