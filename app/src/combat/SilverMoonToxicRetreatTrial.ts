import {AdditiveBlending,CapsuleGeometry,ConeGeometry,CylinderGeometry,DoubleSide,Group,Mesh,MeshBasicMaterial,
 MeshStandardMaterial,OctahedronGeometry,RingGeometry,SphereGeometry,Vector3,DodecahedronGeometry,PointLight,type BufferGeometry,type Material} from 'three';
import type {Collider,Player} from '../types';
import {SilverMoonToxicRetreatCore} from './SilverMoonToxicRetreatCore';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
type Field={colliders:Collider[];ground(x:number,z:number,y:number):number;waterLevel?:number};
const ball=new SphereGeometry(1,16,11),cone=new ConeGeometry(1,1,8),gem=new OctahedronGeometry(1),soft=new CapsuleGeometry(1,2,4,8);
const gl=(c:number,n:number,add=true)=>new MeshBasicMaterial({color:c,opacity:n,transparent:true,depthWrite:false,side:DoubleSide,...(add?{blending:AdditiveBlending}:{})});
const solid=(c:number,e:number=0)=>new MeshStandardMaterial({color:c,roughness:.84,emissive:e});
const m=<G extends BufferGeometry,M extends Material>(g:Group,geo:G,mat:M,x:number,y:number,z:number,a:number,b:number,c:number)=>{
 const o=new Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(a,b,c);g.add(o);return o;
};
function canid(fairy:boolean){
 const g=new Group(),leg:Array<Group>=[],tail=new Group(),ears:Group[]=[];
 const ivory=fairy?solid(0xe3aa52,0x554627):solid(0xe6e1db,0x1d222c);
 const softShade=fairy?solid(0xe1bd73,0x5a4218):solid(0xa9a8b7,0x101728);
 const pale=fairy?solid(0xf1d087,0x5d4a2a):solid(0xf1EEE8,0x25272e);
 const dark=fairy?solid(0x89613a,0x2b1f11):solid(0x464554);
 m(g,ball,ivory,0,.333,.043,.205,.235,.393);
 m(g,ball,pale,0,.383,-.268,.176,.234,.231);
 m(g,ball,ivory,0,.491,-.352,.149,.141,.179);
 m(g,ball,pale,0,.439,-.488,.098,.094,.152);
 m(g,ball,dark,0,.435,-.615,.049,.040,.030);
 for(const s of [-1,1]){
  const e=new Group();e.position.set(s*.092,.589,-.336);g.add(e);ears.push(e);
  m(e,cone,ivory,0,.064,0,.073,.183,.059);
  const streak=m(e,gem,softShade,0,.067,-.024,.041,.079,.032);streak.rotation.z=s*.10;
  m(g,ball,dark,s*.107,.511,-.464,.034,.028,.030);
  m(g,ball,fairy?gl(0xede3a1,.91):gl(0xc7a6c7,.65),s*.111,.518,-.480,.013,.008,.009);
  for(const fore of [-1,1]){
   const a=new Group();g.add(a);leg.push(a);
   a.position.set(s*.109,.266,fore*.215);
   m(a,ball,softShade,0,-.067,.025,.067,.121,.069);
   m(a,ball,ivory,0,-.178,-.014,.046,.091,.062);
   m(a,ball,dark,0,-.245,-.038,.056,.037,.074);
  }
 }
 tail.position.set(0,.385,.368);g.add(tail);
 for(let i=0;i<8;i++){
  const t=i/7,y=t*.52-t*t*.41,z=t*.63;
  m(tail,ball,i>4?pale:ivory,Math.sin(t*1.76)*.108,y,z,.111-.066*t,.134-.064*t,.142-.028*t);
 }
 return {g,leg,tail,ears};
}
export class SilverMoonToxicRetreatTrial{
 readonly root=new Group();
 readonly rules:SilverMoonToxicRetreatCore;
 readonly fox=canid(false);
 readonly wolf=canid(true);
 readonly corpse=new Group();
 readonly miasma=new Group();
 readonly transport=new Group();
 readonly grotto=new Group();
 readonly dusk=new PointLight(0xe9c483,5.2,10,1.7);
 readonly swarm:Mesh<SphereGeometry,MeshStandardMaterial>[]=[];
 readonly cloud:Mesh<OctahedronGeometry,MeshBasicMaterial>[]=[];
 private readonly pupGlow=gl(0xffd489,.62);
 private readonly focus=V();
 private readonly eye=V();
 private time=0;
 private seen=0;
 private follow=0;
 private nearby=false;
 private bank=0;
 constructor(scene:{add:(g:Group)=>unknown},field:Field,readonly mark:Vector3,private notify:(s:string)=>void,private sound:(s:string,n:number)=>void){
  const enemy=mark.clone().add(V(0,0,-7.31));enemy.y=field.ground(enemy.x,enemy.z,mark.y+.8);
  this.rules=new SilverMoonToxicRetreatCore(mark,enemy,field);
  scene.add(this.root);this.root.add(this.fox.g,this.wolf.g,this.corpse,this.miasma,this.transport,this.grotto);
  this.corpse.position.copy(enemy);this.miasma.position.copy(enemy);
  // Rehearsal cue on the far and left sides, not a change to the underlying
  // world or an extra terrain blocker on the actual exit.
  const slate=solid(0x58625f,0x121a1d),lichen=solid(0x667263,0x10181b),rough=new DodecahedronGeometry(1,1);
  for(let i=0;i<15;i++){
   const side=i<9?-1:1,x=mark.x+(side<0?-5.77+Math.sin(i*4)*.42:(i-11.5)*1.09),z=mark.z+(side<0?-10.6+i*1.62:-12.9+.71*Math.sin(i*6.2));
   const y=field.ground(x,z,mark.y+2);
   const b=new Mesh(rough,i%3===0?lichen:slate);b.position.set(x,y+.98+Math.abs(Math.sin(i*1.7))*.66,z);
   b.scale.set(.81+Math.abs(Math.sin(i))*.72,1.17+(i%4)*.37,.79+.67*Math.abs(Math.cos(i*1.77)));
   b.rotation.set(.14*i,.31+i*1.47,.12*Math.sin(i*3.4));this.grotto.add(b);
  }
  this.dusk.position.copy(enemy).add(V(-1.12,1.85,1.54));this.grotto.add(this.dusk);
  const mud=solid(0x494735,0x141d16),hair=solid(0x455d46,0x192a1a),vest=solid(0x3c3f38,0x090e13);
  m(this.corpse,soft,vest,0,.90,.0,.266,.319,.176);
  m(this.corpse,ball,mud,0,1.57,-.012,.145,.169,.134);
  for(let i=0;i<15;i++){
   const t=i*.46,o=m(this.corpse,cone,hair,Math.sin(t)*.137,1.57+.14*Math.sin(t+.9),Math.cos(t)*.124,.052,.42,.057);o.rotation.set(Math.sin(t)*.76,t,Math.cos(t)*.65);
  }
  for(const s of [-1,1]){
   const arm=m(this.corpse,soft,hair,s*.281,1.05,.036,.103,.22,.109);arm.rotation.z=s*.38;
   m(this.corpse,ball,mud,s*.117,.31,0,.092,.264,.103);
   m(this.corpse,ball,gl(0xaaa052,.71),s*.052,1.597,.128,.027,.013,.014);
  }
  for(let i=0;i<12;i++){
   const p=m(this.root,ball,solid(0xbca16a,0x614f2d),0,0,0,.079,.058,.12);p.visible=false;this.swarm.push(p);
  }
  for(let i=0;i<28;i++){
   const p=m(this.miasma,gem,gl(i%3?0x93b886:0xaedaa1,.14),0,0,0,.071,.113,.068);p.visible=false;this.cloud.push(p);
  }
  for(let i=0;i<6;i++){
   const ring=new Mesh(new RingGeometry(.50+i*.12,.556+i*.12,48),this.pupGlow);
   ring.rotation.x=-Math.PI/2;ring.position.y=.07+i*.21;this.transport.add(ring);
  }
  const pad=new Mesh(new RingGeometry(1.08,1.14,51),gl(0xacba98,.41));
  pad.rotation.x=-Math.PI/2;pad.position.copy(mark).add(V(0,.071,0));this.root.add(pad);
  this.fox.g.visible=this.wolf.g.visible=this.transport.visible=false;
 }
 get hideAvatar(){return this.rules.concealed}
 get nightLevel(){return this.rules.left?.23:.68;}
 get promptKey(){
  const r=this.rules;
  return r.phase==='idle'||r.phase==='outside'?'F':r.phase==='ready'?'Q':r.phase==='swarm'&&r.lost>0?'X':r.phase==='withdrawn'&&this.nearby?'K':null;
 }
 get cue(){
  const r=this.rules;
  if(r.phase==='idle')return 'F 入石室段演练 · 银月在白狐身中';
  if(r.phase==='ready')return '面向尸魈 Q 放尚未成熟的三色虫，只试其能否啃噬';
  if(r.phase==='swarm')return r.lost>0?'沾了尸毒已有虫壳转青 · X 尽早召回幸存虫':'等实际接近 · 未见接触前不能验尸毒';
  if(r.phase==='retreating')return '幸存虫真正回袋，变青落下的不会复活';
  if(r.phase==='withdrawn')return this.nearby?'尸魈未灭 · 按 K 请银月护送离室':'先回到白狐身边，再请银月护行';
  if(r.phase==='yellow-wolf')return '黄狼正在合罩 · 留在白狐身边，走开即撤';
  if(r.phase==='earth')return '黄光护住一人一狐 · 银月带你遁出石室';
  return '黄狼带两者到出口 · 损失 '+r.lost+'／回袋 '+r.recalled+' 为演练数量 · 回标记处可重演';
 }
 operate(key:string,p:Player,yaw:number){
  const r=this.rules;
  if(key==='F'&&r.start(p.position)){this.seen=0;this.follow=0;this.bank=0;return true}
  if(key==='Q'&&r.release(p.position,yaw)){this.follow=this.time+3.18;this.sound('kindle',.44);return true}
  if(key==='X'&&r.recall(p.position)){this.sound('soar',.35);return true}
  if(key==='K'&&r.askLeave(p.position)){this.follow=this.time+2.5;this.sound('land',.47);return true}
  if(key==='K'&&r.phase==='withdrawn')this.notify('离白狐太远 · 回到她身边再按 K');
  return false;
 }
 tick(dt:number,p:Player){
  const r=this.rules;this.time+=dt;const moved=r.tick(dt,p.position);
  this.nearby=r.nearFox(p.position);
  const active=r.phase!=='idle';
  this.fox.g.visible=active&&!r.concealed;this.fox.g.position.copy(r.fox);this.fox.g.rotation.y=.22;
  this.wolf.g.position.copy(r.wolf);this.wolf.g.visible=r.phase==='yellow-wolf'||r.phase==='earth';
  this.wolf.g.rotation.y=-.44;this.wolf.g.scale.setScalar(1.19);
  for(const [idx,a] of [this.fox,this.wolf].entries()){
   a.tail.rotation.z=.13*Math.sin(this.time*(3.5+idx))+Math.sin(this.time*7)*.065;
   a.ears.forEach((e,i)=>{e.rotation.z=(i===0?-1:1)*(.16+.11*Math.sin(this.time*2.6+i))});
   if(idx===1)a.leg.forEach((e,i)=>{e.rotation.x=Math.sin(this.time*12+(i%2)*Math.PI)*.29});
  }
  this.corpse.visible=active;
  this.dusk.intensity=r.left?1.3:4.9+.9*Math.sin(this.time*12)+.31*Math.sin(this.time*6.1);
  this.corpse.rotation.y=.12+.10*Math.sin(this.time*1.2);
  this.transport.visible=r.phase==='earth'||r.phase==='yellow-wolf'||moved||this.bank>0;
  if(moved){this.bank=.48;this.follow=this.time+1.42;this.sound('soar',.53)}
  this.bank=Math.max(0,this.bank-dt);
  this.transport.position.copy(r.left?r.hole:r.origin);
  this.transport.rotation.y=this.time*3.03;
  this.pupGlow.opacity=r.concealed?.52:r.left?.66*this.bank:.32;
  for(let i=0;i<this.swarm.length;i++){
   const mesh=this.swarm[i],q=r.insects[i];mesh.visible=q.state!=='bag';
   mesh.position.copy(q.at);mesh.rotation.set(0,this.time*18+i,.11*i);mesh.scale.set(.079,.058,.12);
   mesh.material.color.setHex(q.state==='poisoned'?0x4a9451:i%3===0?0xd2ae66:i%3===1?0xa8a0a2:0x6c5545);
   mesh.material.emissive.setHex(q.state==='poisoned'?0x1f3e27:0x4f3211);
  }
  for(let i=0;i<this.cloud.length;i++){
   const v=this.cloud[i],angle=i*2.39996+this.time*.28,radius=.41+.42*Math.sin(i*.81+this.time*.75);
   v.visible=active&&r.touches.length>0&&!r.left;v.position.set(Math.sin(angle)*radius,.48+.91*(.5+.5*Math.sin(i+this.time*2.1)),Math.cos(angle)*radius);
  }
  for(;this.seen<r.events.length;this.seen++){
   const e=r.events[this.seen];
   if(e==='some-immature-insects-turn-green-from-contact')this.notify('尸毒真实接触后，部分三色未成熟虫壳变青，及时召回。');
   if(e==='left-fox-before-escort'||e==='left-escort-circle'){
    this.follow=0;this.notify(e==='left-fox-before-escort'?'离开了白狐，黄光已散 · 靠近后再按 K':'走出了黄光，护行已撤 · 再按 K 请银月');
   }
   if(e==='earth-exit-blocked-or-party-moved'||e==='cave-exit-ceases-to-be-clear'){
    this.follow=0;this.notify('出口受阻 · 一人一狐仍在室内，待出口安全后再请银月');
   }
  }
  return moved;
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt&&!this.hideAvatar)this.follow=0;
  const left=this.follow-this.time;if(left<=0)return null;
  const n=aspect<.82,grouped=this.rules.phase==='yellow-wolf'||this.rules.phase==='earth';
  this.focus.copy(this.rules.left?this.rules.hole:grouped?this.rules.origin:this.rules.toxic)
   .lerp(p.position,n?.54:.37);
  if(grouped)this.focus.add(V(-.15,0,-.24));
  this.focus.y+=grouped?.68:.86;
  this.eye.copy(this.focus).add(V(grouped?(n?4.97:5.67):(n?8.38:7.12),grouped?2.82:(n?4.25:3.97),grouped?3.41:4.27));
  return {eye:this.eye,focus:this.focus,blend:Math.min(1,left/.27),fov:n?78:61,shot:'silver-moon-toxic-retreat'};
 }
}

// The same local white-fox model can be staged without constructing the cave trial.
export {canid as makeSilverMoonCanid};
