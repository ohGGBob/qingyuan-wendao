import {
 AdditiveBlending,BoxGeometry,BufferGeometry,CapsuleGeometry,CylinderGeometry,DoubleSide,Float32BufferAttribute,
 Group,IcosahedronGeometry,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,ExtrudeGeometry,Shape,PointLight,
 OctahedronGeometry,RingGeometry,SphereGeometry,Vector3,
} from 'three';
import type {Player} from '../types';
import {EarthPrisonGoldBrickCore} from './EarthPrisonGoldBrickCore';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const glow=(color:number,opacity:number)=>new MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:DoubleSide,blending:AdditiveBlending});
const bronze=new MeshStandardMaterial({color:0x9a6421,metalness:.46,roughness:.60,emissive:0x2d1300});
const gold=new MeshStandardMaterial({color:0xefbf62,metalness:.32,roughness:.51,emissive:0x66411e,emissiveIntensity:.74});
const soil=new MeshStandardMaterial({color:0x715336,roughness:.92});
const stone=new IcosahedronGeometry(1,1),ring=new RingGeometry(.86,.91,50);
const pebble=new OctahedronGeometry(.15);
export class EarthPrisonGoldBrickTrial{
 readonly root=new Group();
 readonly rules:EarthPrisonGoldBrickCore;
 readonly token=new Group();
 readonly earth=new Group();
 readonly dummy=new Group();
 readonly spots:Mesh[]=[];
 readonly plume:Mesh<OctahedronGeometry,MeshBasicMaterial>[]=[];
 readonly luminance=new PointLight(0xffba67,0,6.5,2);
 readonly scars=new Group();
 readonly energy:LineSegments<BufferGeometry,LineBasicMaterial>;
 readonly fall=new Mesh(new RingGeometry(.33,1.43,51,4),glow(0xf7c36c,.44));
 private readonly origin:Vector3;
 private readonly target:Vector3;
 private readonly eye=V();
 private readonly focus=V();
 private time=0;
 private impact=0;
 private spin=0;
 private event=0;
 private watch=0;
 constructor(host:{add:(g:Group)=>unknown},field:{ground(x:number,z:number,y:number):number},origin:Vector3,private note:(s:string)=>void,private sound:(s:string,n:number)=>void){
  this.origin=origin.clone();this.target=origin.clone().add(V(0,0,-8.1));this.target.y=field.ground(this.target.x,this.target.z,origin.y+.51);
  this.rules=new EarthPrisonGoldBrickCore(this.origin,this.target);
  host.add(this.root);this.root.add(this.token,this.earth,this.dummy,this.scars,this.fall,this.luminance);
  const pad=new Mesh(ring,glow(0xedcb90,.38));pad.position.copy(origin).add(V(0,.055,0));pad.rotation.x=-Math.PI/2;this.root.add(pad);
  const stamp=new Shape();
  stamp.moveTo(-.61,-.52);stamp.lineTo(.61,-.52);stamp.lineTo(.61,.52);stamp.lineTo(-.61,.52);stamp.closePath();
  const shape=new ExtrudeGeometry(stamp,{depth:.253,steps:1,bevelEnabled:true,bevelThickness:.031,bevelSize:.033,bevelSegments:2,curveSegments:1});
  shape.translate(0,0,-.1265);shape.rotateX(-Math.PI/2);
  const block=new Mesh(shape,[gold,bronze]);this.token.add(block);
  for(const k of [-1,1]){
   const edge=new Mesh(new BoxGeometry(1.234,.038,1.072),gold);edge.position.y=k*.143;this.token.add(edge);
   const line=new Mesh(new BoxGeometry(.038,.237,1.08),gold);line.position.x=k*.601;this.token.add(line);
  }
  for(let i=0;i<18;i++){
   const north=i%2===0,side=i<9?-1:1,c=(i%9-4)*.118;
   const d=new Mesh(new BoxGeometry(north?.022:.061,.015,north?.071:.018),bronze);
   d.position.set(c,.173,side*.428);d.rotation.y=.26*(i%3-1);this.token.add(d);
  }
  for(const [x,z,s] of [[0,0,.26],[-.355,.255,.105],[.355,-.255,.105],[-.355,-.255,.105],[.355,.255,.105]]){
   const relief=new Mesh(new OctahedronGeometry(1),gold);relief.scale.set(s,.023,s*.75);relief.position.set(x,.172,z);this.token.add(relief);
  }
  for(let i=0;i<13;i++){
   const angle=i*Math.PI*2/13,x=Math.cos(angle),z=Math.sin(angle),rim=new Mesh(stone,soil);
   rim.position.set(x*1.43,.04,z*1.43);rim.scale.set(.24+.11*Math.sin(i),.17+.18*Math.abs(Math.sin(i*.71)),.22);rim.rotation.set(i*.31,angle,i*.27);this.earth.add(rim);
   const column=new Mesh(new CylinderGeometry(.02,.046,1.8,8),glow(0xd9ac5c,.32));
   column.position.set(1.28*x,.89,1.28*z);column.rotation.z=.091*Math.cos(angle);this.earth.add(column);
   const tile=new Mesh(pebble,soil);tile.position.set(x*.79,.01,z*.79);tile.scale.set(1.46,.42,1.25);this.scars.add(tile);this.spots.push(tile);
  }
  const dome=new Mesh(new SphereGeometry(1,27,17,0,Math.PI*2,0,Math.PI*.5),glow(0xefb64d,.15));
  dome.position.set(0,.27,0);dome.scale.set(1.36,2.10,1.36);this.earth.add(dome);
  const trim=new Mesh(new RingGeometry(1.11,1.20,47),glow(0xffd381,.51));trim.rotation.x=-Math.PI/2;trim.position.y=.073;this.earth.add(trim);
  const wood=new MeshStandardMaterial({color:0x766a61,roughness:.87});
  const pole=new Mesh(new CapsuleGeometry(.17,.49,5,11),wood);pole.position.y=.76;this.dummy.add(pole);
  const head=new Mesh(new SphereGeometry(.15,12,9),soil);head.position.y=1.24;this.dummy.add(head);
  const arms=new Mesh(new CylinderGeometry(.075,.075,.70,9),wood);arms.rotation.z=Math.PI/2;arms.position.y=.91;this.dummy.add(arms);
  const stand=new Mesh(stone,wood);stand.position.y=.23;stand.scale.set(.37,.25,.35);this.dummy.add(stand);
  const dry=new Mesh(new CylinderGeometry(.97,.92,.016,29),soil);dry.position.y=.021;this.scars.add(dry);
  const geo=new BufferGeometry();geo.setAttribute('position',new Float32BufferAttribute(new Float32Array(12*8*6),3));
  this.energy=new LineSegments(geo,new LineBasicMaterial({color:0xe9ba78,transparent:true,opacity:.69,depthWrite:false,blending:AdditiveBlending}));this.root.add(this.energy);this.energy.frustumCulled=false;
  for(let i=0;i<22;i++){
   const p=new Mesh(pebble,glow(i%3===0?0xf5c379:0xb78345,.24));p.visible=false;this.root.add(p);this.plume.push(p);
  }
  this.fall.rotation.x=-Math.PI/2;this.energy.visible=this.token.visible=this.fall.visible=this.dummy.visible=this.earth.visible=this.scars.visible=false;
 }
 get promptKey(){
  const r=this.rules;
  return r.phase==='idle'||r.phase==='returned'?'F':r.phase==='staged'?'K':r.phase==='loaded'?'Q':r.phase==='hit'||r.phase==='miss'?'X':null;
 }
 get cue(){
  const r=this.rules;
  if(r.phase==='idle'||r.phase==='returned')return 'F 取金光砖符宝 · 这里用木靶做慢砖与土牢对照';
  if(r.phase==='staged')return r.boxed?'土牢已困住木靶。Q 注灵，备好后再 Q 指落':'先直接 Q 作对照，或 K 先祭土牢符围木靶';
  if(r.phase==='draining')return '砖在不间断抽取试演法力：'+Math.round(r.drain)+'／33。不能提前放';
  if(r.phase==='loaded')return '抽足约三分之一，控制才回来。面朝木靶 Q 指落';
  if(r.phase==='sending'||r.phase==='falling')return '金砖放出后越涨越大，锁定落点直拍，不能追新去处';
  return (r.contact?'木靶未脱牢，砖实落其位':'未设好束缚的木靶已经躲开')+' · X 敛砖归符';
 }
 operate(key:string,p:Player,yaw:number){
  const r=this.rules;
  if(key==='F'&&r.ready(p.position)){this.event=0;this.impact=0;this.watch=0;return true}
  if(key==='K'&&r.cage(p.position)){this.sound('land',.42);return true}
  if(key==='Q'&&r.point(p.position,yaw)){this.watch=this.time+3.51;this.sound(r.phase==='draining'?'kindle':'soar',.51);return true}
  if(key==='X'&&r.recall(p.position)){this.sound('soar',.36);return true}
  return false;
 }
 tick(dt:number,p:Player){
  const r=this.rules;this.time+=dt;this.spin+=dt;r.update(dt);
  this.earth.visible=r.boxed&&r.phase!=='returned'&&r.phase!=='idle';this.earth.position.copy(this.target);
  this.earth.scale.y=.85+.14*r.constraint+.031*Math.sin(this.spin*19);
  this.dummy.visible=r.phase!=='idle';this.dummy.position.copy(r.victim);
  this.dummy.rotation.y=Math.atan2(r.victim.x-p.position.x,r.victim.z-p.position.z);
  this.token.visible=r.phase!=='idle';this.token.position.copy(r.brick);this.token.scale.setScalar(r.scale);
  this.token.rotation.y=r.phase==='draining'||r.phase==='loaded'?this.spin*.97:.12;
  this.scars.visible=r.crater;this.scars.position.copy(r.redline);
  if(r.crater)this.impact+=dt;
  this.fall.visible=r.phase==='falling'||r.crater&&this.impact<.55;
  this.fall.position.copy(r.redline).add(V(0,.095,0));
  this.fall.scale.setScalar(r.crater?1+this.impact*2.4:1.15);
  this.fall.material.opacity=r.crater?Math.max(0,.52-.9*this.impact):.49;
  this.luminance.position.copy(r.brick).add(V(0,.35,0));
  this.luminance.intensity=r.phase==='draining'?2.1+r.drain*.106:r.phase==='falling'||r.phase==='sending'?12.6:r.crater?Math.max(0,8.8-this.impact*20):0;
  for(let i=0;i<this.plume.length;i++){
   const dust=this.plume[i],t=this.impact,angle=i*2.39996;
   dust.visible=r.crater&&t<.72;if(!dust.visible)continue;
   const span=.53+(.81+Math.abs(Math.sin(i*1.5)))*t*3.6;
   dust.position.copy(r.redline).add(V(Math.cos(angle)*span,Math.max(.05,t*(1.54+.66*Math.cos(i*5.1))-t*t*1.94),Math.sin(angle)*span));
   dust.scale.setScalar(.38+.14*Math.sin(i+this.time*7));dust.rotation.set(t*3+i,angle,t*2);
   dust.material.opacity=Math.max(0,.45*(1-t/.72));
  }
  this.energy.visible=r.phase==='draining';
  if(this.energy.visible){
   const attr=this.energy.geometry.getAttribute('position');
   for(let i=0;i<12;i++)for(let j=0;j<8;j++)for(let e=0;e<2;e++){
    const d=(j+e)/8,t=d*3.2+i*.53+this.spin*9.1,radius=(1-d)*(.33+.15*Math.sin(i*7))+.023;
    attr.setXYZ((i*8+j)*2+e,p.position.x+radius*Math.sin(t),p.position.y+.46+(r.brick.y-p.position.y-.46)*d,p.position.z+radius*Math.cos(t)-d*.32);
   }
   attr.needsUpdate=true;
  }
  for(;this.event<r.events.length;this.event++){
   const e=r.events[this.event];
   if(e==='control-returns-after-third-consumed')this.note('一整段抽取结束。现在才能按方向放出金光砖。');
   if(e==='brick-volume-crosses-confined-dummy'||e==='unconfined-dummy-physically-escapes'){this.watch=this.time+1.95;this.sound('land',.64);}
  }
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.watch=0;
  const t=this.watch-this.time;if(t<=0)return null;
  this.focus.copy(this.target).lerp(p.position,this.rules.phase==='draining'?.52:.32);this.focus.y+=this.rules.phase==='sending'?2.08:1.22;
  const n=aspect<.84;this.eye.copy(this.focus).add(V(n?8.7:7.6,n?5.22:4.75,5.01));
  return {focus:this.focus,eye:this.eye,blend:Math.min(1,t/.3),fov:n?79:62,shot:'earth-prison-gold-brick'};
 }
}
