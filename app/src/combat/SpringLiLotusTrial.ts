import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, IcosahedronGeometry,
  InstancedMesh, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, Object3D, Points, PointsMaterial,
  RingGeometry, Vector3,
} from 'three';
import type {Player} from '../types';
import {SpringLiLotusCore,TRAINING_LOTUS_ANCHORS} from './SpringLiLotusCore';
import {SpringLiLotusVisual} from './SpringLiLotusVisual';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const ray=(c:number,op:number)=>new LineBasicMaterial({color:c,transparent:true,opacity:op,blending:AdditiveBlending,depthWrite:false});
const gl=(c:number,op:number)=>new MeshBasicMaterial({color:c,transparent:true,opacity:op,blending:AdditiveBlending,depthWrite:false,side:2});
const FIRE_PARTS=20;

export class SpringLiLotusTrial {
 readonly root=new Group();
 readonly visuals=new SpringLiLotusVisual();
 readonly rules:SpringLiLotusCore;
 readonly outerRays:LineSegments<BufferGeometry,LineBasicMaterial>;
 readonly outerHeads:InstancedMesh;
 readonly fire:InstancedMesh;
 readonly remnants:Points<BufferGeometry,PointsMaterial>;
 private readonly pose=new Object3D();
 private readonly focus=V();
 private readonly eye=V();
 private readonly temp=V();
 private readonly previous=V();
 private readonly color=new Color();
 private readonly start:Vector3;
 private eventCursor=0;
 private shotUntil=0;
 private shot='seed';
 private time=0;

 constructor(scene:{add:(g:Group)=>unknown},readonly origin:Vector3,
   private notify:(s:string)=>void,private sound:(key:string,volume:number)=>void){
  this.rules=new SpringLiLotusCore(origin.clone().add(V(0,0,-2.9)),3.85);
  this.start=this.rules.center.clone().add(V(-.9,1.3));
  this.root.add(this.visuals.root);scene.add(this.root);
  const geo=new BufferGeometry();geo.setAttribute('position',new Float32BufferAttribute(new Float32Array(TRAINING_LOTUS_ANCHORS*6),3));
  this.outerRays=new LineSegments(geo,ray(0xffefc0,.68));
  this.outerHeads=new InstancedMesh(new IcosahedronGeometry(1,0),gl(0xffe8b9,.83),TRAINING_LOTUS_ANCHORS);
  this.fire=new InstancedMesh(new IcosahedronGeometry(1,1),gl(0xff8551,.54),FIRE_PARTS);
  const salt=new BufferGeometry();salt.setAttribute('position',new Float32BufferAttribute(new Float32Array(TRAINING_LOTUS_ANCHORS*8*3),3));
  this.remnants=new Points(salt,new PointsMaterial({size:.091,color:0xb3ffba,transparent:true,opacity:.76,depthWrite:false,blending:AdditiveBlending}));
  for(const k of [this.outerRays,this.outerHeads,this.fire,this.remnants]){k.visible=false;k.frustumCulled=false;this.root.add(k)}
  const circle=new Mesh(new RingGeometry(1.2,1.245,40),gl(0xc4db9f,.76));
  circle.position.copy(origin);circle.position.y+=.07;circle.rotation.x=-Math.PI/2;this.root.add(circle);
 }

 get promptKey(){
  switch(this.rules.phase){
   case 'idle':case 'held':case 'broken':return 'F';
   case 'ready':return 'Q';
   case 'containment':return 'X';
   case 'pressured':return this.rules.opening<.35?'K':null;
   default:return null;
  }
 }
 get cue(){
  const c=this.rules;
  switch(c.phase){
   case 'idle':return 'F 暗埋练阵剑 · 区分春黎、青蟠和大庚三阵';
   case 'seeding':return '飞剑正在隐入阵位 · 尚未成阵';
   case 'ready':return 'Q 引青剑现形化莲，莲影聚实后相连';
   case 'blooming':return '青色莲影由虚化实，花光逐位连接';
   case 'containment':return '莲光已连成幕 · X 同时试外压与内火';
   case 'pressured':return c.opening>.35?'青莲张瓣转成漩涡 · 只吸外侧天地元气，内火仍撞幕':'等内外冲力切实临阵后 K 转莲瓣 · 不应对会破幕';
   case 'held':return '吸收部分外压，光幕重新凝厚 · F 重试';
   case 'broken':return '未转莲，应对不及，光幕已散 · F 重试';
  }
 }

 operate(key:string,p:Player){
  const s=this.rules;
  if(key==='F'&&s.seed(p.position)){
    this.eventCursor=0;this.sound('soar',.42);return true;
  }
  if(key==='Q'&&s.bloomLotuses(p.position)){
    this.shot='bloom';this.shotUntil=this.time+2.0;this.sound('kindle',.66);return true;
  }
  if(key==='X'&&s.challenge(p.position)){
    this.shot='pressure';this.shotUntil=this.time+3.1;this.sound('soar',.5);return true;
  }
  if(key==='K'&&s.turnPetals(p.position)){
    this.shot='petals';this.shotUntil=this.time+2.6;this.sound('kindle',.58);return true;
  }
  return false;
 }

 tick(dt:number){
  this.time+=dt;const c=this.rules,t=this.time;c.tick(dt);this.visuals.update(c,t);
  const pressured=c.phase==='pressured'||c.phase==='held';
  const rays=this.outerRays.geometry.getAttribute('position'),dust=this.remnants.geometry.getAttribute('position');
  this.outerRays.visible=pressured&&c.phase!=='held';this.outerHeads.visible=this.outerRays.visible;
  this.fire.visible=pressured;this.remnants.visible=pressured&&c.opening>.12;
  for(let i=0;i<TRAINING_LOTUS_ANCHORS;i++){
    const tip=c.outer[i],a=c.outerStart[i],node=c.anchors[i];
    this.previous.copy(tip).lerp(a,.29);
    const drawn=!c.absorbed[i]&&tip.distanceToSquared(a)>.06;
    rays.setXYZ(i*2,tip.x,tip.y,tip.z);
    const b=drawn?this.previous:tip;rays.setXYZ(i*2+1,b.x,b.y,b.z);
    this.pose.position.copy(tip);
    this.pose.scale.setScalar(drawn?.116:.0003);
    this.pose.updateMatrix();this.outerHeads.setMatrixAt(i,this.pose.matrix);
    for(let j=0;j<8;j++){
      const k=i*8+j,ang=t*7+j*Math.PI/4+i*.42,phase=(.21*t+.13*j)%1;
      const spiral=(.21+.65*(1-phase))*c.opening*(c.absorbed[i]?1:.35);
      dust.setXYZ(k,node.x+Math.cos(ang)*spiral,node.y+.08+Math.sin(ang)*spiral,node.z+.32*Math.sin(ang)*spiral);
    }
  }
  rays.needsUpdate=true;dust.needsUpdate=true;this.outerHeads.instanceMatrix.needsUpdate=true;
  if(this.fire.visible){
    for(let i=0;i<FIRE_PARTS;i++){
      const p=i/(FIRE_PARTS-1),spin= p*16+t*19,r=.18+.15*Math.sin(i*.49+t*11);
      this.temp.copy(this.start).lerp(c.incoming,p);
      this.temp.y+=Math.cos(spin)*r;this.temp.z+=Math.sin(spin)*r;
      this.pose.position.copy(this.temp);this.pose.scale.set(.31,.24+.15*p,.24+.14*p);
      this.pose.updateMatrix();this.fire.setMatrixAt(i,this.pose.matrix);
      this.fire.setColorAt(i,this.color.setHex(i%3===0?0xffddb3:0xff8b57));
    }
    this.fire.instanceMatrix.needsUpdate=true;if(this.fire.instanceColor)this.fire.instanceColor.needsUpdate=true;
  }
  for(;this.eventCursor<c.events.length;this.eventCursor++){
    const e=c.events[this.eventCursor];
    if(e==='lotus-shade-linked')this.notify('剑成青莲、莲光相连，阵幕立成。');
    if(e==='fire-hit-shade'){this.notify('内火实触阵幕，外侧元气仍在逼近。');this.sound('land',.32)}
    if(e==='vested-lotus-shade'){this.notify('青涡吸去部分外压，阵光重新稳住。');this.sound('kindle',.38)}
    if(e==='training-shade-failed'){this.notify('外压未卸，演练阵幕被压散。');this.sound('land',.38)}
  }
 }

 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.shotUntil=0;
  const remaining=this.shotUntil-this.time;
  if(remaining<=0)return null;
  const narrow=aspect<.85;
  this.focus.copy(this.rules.center).lerp(p.position,.11);this.focus.y+=.91;
  this.eye.copy(this.focus).add(V(narrow?-11.8:-9.8,narrow?8.6:6.4,narrow?8.2:6.5));
  return {eye:this.eye,focus:this.focus,fov:narrow?79:60,blend:Math.min(1,remaining/.32),shot:'spring-li-'+this.shot};
 }
}
