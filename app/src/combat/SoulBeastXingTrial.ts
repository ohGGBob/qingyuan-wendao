import {AdditiveBlending,BufferGeometry,ConeGeometry,CylinderGeometry,DoubleSide,Float32BufferAttribute,Group,LineBasicMaterial,
 LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,SphereGeometry,TorusGeometry,Vector3} from 'three';
import type {Player} from '../types';
import {MountainApeVisual} from './MountainApeVisual';
import {SoulBeastXingCore} from './SoulBeastXingCore';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const sphere=new SphereGeometry(1,16,11),horn=new ConeGeometry(1,1,9),bolt=new CylinderGeometry(1,1,1,9);
const additive=(color:number,opacity:number)=>new MeshBasicMaterial({color,transparent:true,opacity,side:DoubleSide,depthWrite:false,blending:AdditiveBlending});
const shade=(color:number,emissive=0)=>new MeshStandardMaterial({color,emissive,roughness:.84});
const rotor=new TorusGeometry(.62,.027,7,49);
const smoke=new MeshBasicMaterial({color:0x201c26,transparent:true,opacity:.46,depthWrite:false});
export class SoulBeastXingTrial{
 readonly root=new Group();
 readonly rules:SoulBeastXingCore;
 readonly ape=new MountainApeVisual();
 readonly animal=new Group();
 readonly link=new Group();
 readonly disc=new Mesh(new TorusGeometry(.27,.033,10,48),shade(0x342e3d,0x221329));
 readonly beam=new Mesh(bolt,additive(0xe55d64,.69));
 readonly beamSkin=new Mesh(bolt,additive(0xbe283b,.41));
 readonly eyeGem=new Mesh(sphere,additive(0xff573c,.66));
 readonly spines:Mesh<ConeGeometry,MeshStandardMaterial>[]=[];
 readonly horns:Mesh<ConeGeometry,MeshStandardMaterial>[]=[];
 readonly fangs:Mesh<ConeGeometry,MeshStandardMaterial>[]=[];
 readonly shadows=Array.from({length:7},()=>new Group());
 readonly ghost=new Group();
 readonly robed=new Group();
 readonly kirin=new Group();
 readonly arcs:LineSegments<BufferGeometry,LineBasicMaterial>;
 readonly coils=Array.from({length:8},()=>new Mesh(rotor,additive(0xfb6567,.58)));
 private readonly eye=V();
 private readonly focus=V();
 private readonly axis=V(0,1,0);
 private readonly d=V();
 private readonly a=V();
 private readonly b=V();
 private time=0;
 private frameUntil=0;
 private cursor=0;
 constructor(scene:{add:(g:Group)=>unknown},readonly mark:Vector3,private notify:(s:string)=>void,private sound:(s:string,n:number)=>void){
  this.rules=new SoulBeastXingCore(mark,mark.clone().add(V(.38,1.42,-8.13)));
  scene.add(this.root);this.root.add(this.ape.root,this.animal,this.link,this.disc,this.beam,this.beamSkin,this.ghost,...this.shadows);
  this.link.add(...this.coils);this.ghost.add(this.robed,this.kirin);
  this.ape.root.traverse(x=>{
   if(!(x instanceof Mesh))return;
   if(x.material instanceof MeshStandardMaterial){
    const oldLight=x.material.color.r;
    x.material=x.material.clone();
    x.material.color.setRGB(.039+.030*oldLight,.035+.025*oldLight,.052+.036*oldLight);
    x.material.emissive.setHex(0x1a1324);
   }else if(x.material instanceof MeshBasicMaterial){
    const old=x.material;
    x.material=old.clone();x.material.color.setHex(old.color.getHex()===0xbddb7b?0xf44965:0x391325);
   }
  });
  const black=shade(0x272836,0x13111b),bone=shade(0x49414d,0x171525);
  for(const s of [-1,1]){
   const h=new Mesh(horn,bone);h.scale.set(.19,.51,.21);h.position.set(s*.37,.30,-.025);h.rotation.z=s*.39;this.ape.crown.add(h);this.horns.push(h);
   const f=new Mesh(horn,shade(0xada48e,0x281a25));f.scale.set(.039,.154,.041);f.position.set(s*.196,-.072,-.236);
   f.rotation.z=Math.PI+s*.15;this.ape.jaws.add(f);this.fangs.push(f);
  }
  for(let i=0;i<3;i++){
   const spine=new Mesh(horn,bone);spine.position.set((i-1)*.45,2.53+(i%2)*.33,.61);spine.rotation.x=.73;
   spine.scale.set(.16,.77+.20*(i%2),.13);this.ape.spine.add(spine);this.spines.push(spine);
  }
  this.eyeGem.position.set(0,.159,-.425);this.eyeGem.scale.set(.092,.126,.037);this.ape.crown.add(this.eyeGem);
  const mesh=(g:Group,shape:SphereGeometry|CylinderGeometry,material:MeshBasicMaterial|MeshStandardMaterial,x:number,y:number,z:number,sx:number,sy:number,sz:number)=>{
   const o=new Mesh(shape,material);o.position.set(x,y,z);o.scale.set(sx,sy,sz);g.add(o);return o;
  };
  mesh(this.animal,sphere,black,0,.41,.03,.143,.222,.144);
  mesh(this.animal,sphere,bone,0,.60,-.03,.114,.123,.108);
  mesh(this.animal,sphere,black,0,.32,.147,.086,.14,.135);
  for(const k of [-1,1]){
   mesh(this.animal,sphere,black,k*.12,.622,-.026,.047,.066,.043);
   mesh(this.animal,sphere,bone,k*.098,.31,-.073,.046,.14,.051);
   mesh(this.animal,sphere,additive(0xff6e57,.72),k*.046,.611,-.126,.022,.022,.017);
  }
  for(const s of this.shadows){
   mesh(s,new CylinderGeometry(.21,.41,.79,12),smoke,0,.14,0,1,1,.64);
   mesh(s,sphere,smoke,0,.58,-.045,.22,.21,.162);
  }
  mesh(this.robed,new CylinderGeometry(.27,.47,1.04,11),black,0,-.20,0,1,1,.63);
  mesh(this.robed,sphere,smoke,0,.49,-.052,.27,.24,.174);
  mesh(this.kirin,sphere,black,0,-.07,0,.57,.37,.84);
  mesh(this.kirin,sphere,shade(0x322a38),0,.25,-.64,.29,.32,.44);
  for(let i=0;i<4;i++){const leg=new CylinderGeometry(.11,.15,.60,7);mesh(this.kirin,leg,black,(i%2?1:-1)*.40,-.37,i<2?-.48:.48,1,1,1);}
  for(let i=0;i<11;i++){const a=i*2.39;mesh(this.ghost,sphere,smoke,Math.sin(a)*.55,.23*Math.sin(i*6),Math.cos(a)*.49,.46,.44,.41);}
  this.disc.rotation.x=1.26;
  const geom=new BufferGeometry();geom.setAttribute('position',new Float32BufferAttribute(new Float32Array(8*14*6),3));
  this.arcs=new LineSegments(geom,new LineBasicMaterial({color:0xff7770,transparent:true,opacity:.62,depthWrite:false,blending:AdditiveBlending}));
  this.arcs.frustumCulled=false;this.root.add(this.arcs);this.ghost.visible=this.disc.visible=this.animal.visible=this.ape.root.visible=this.link.visible=this.beam.visible=this.beamSkin.visible=this.arcs.visible=false;
  this.shadows.forEach(s=>s.visible=false);
 }
 get promptKey(){
  const r=this.rules;
  return r.phase==='idle'||r.phase==='observed'?'F':r.alerted?'Q':null;
 }
 get cue(){
  switch(this.rules.phase){
   case 'idle':return 'F 入刑兽节选 · 黑袍小影不是真身';
   case 'shadows':return this.rules.alerted?'袖中已经啼鸣，Q 放开灵兽环，不是命令它变刑兽':'先等袖中啼鸣；前方只是黑袍小影';
   case 'stirring':return '乌黑小猴从灵兽环自己跳出';
   case 'black-ape':return '不待韩立催动，啼魂自行涨成黑猿';
   case 'three-eyed':return '头生角，眉间第三目、背三骨刺 · 黑袍小影散';
   case 'red-space':return '红光出自刑兽第三目，不是韩立施法';
   case 'red-chain':return '红柱化链，真困黑气，改变幻形也逃不得';
   case 'spike-hand':return '啼魂伸手抓背后一根骨刺 · 不猜后文结果';
   case 'observed':return '已观其自行识追、锁气。F 重演，不开放这是韩立通用技';
  }
 }
 operate(key:string,p:Player){
  if(key==='F'&&this.rules.set(p.position)){this.cursor=0;this.frameUntil=0;return true}
  if(key==='Q'&&this.rules.openSpiritRing(p.position)){this.frameUntil=this.time+5.9;this.sound('soar',.47);return true}
  if(key==='X'&&this.rules.phase!=='idle'){this.frameUntil=this.time+2.2;return true}
  return false;
 }
 tick(dt:number){
  this.time+=dt;const r=this.rules;r.tick(dt);
  this.ape.root.visible=!['idle','shadows','stirring'].includes(r.phase);
  this.animal.visible=r.phase==='stirring';this.animal.position.copy(r.beast);this.disc.visible=this.animal.visible;this.disc.position.copy(r.ring);this.disc.rotation.z=this.time*1.3;
  this.ape.root.position.copy(r.beast);this.ape.root.scale.setScalar(r.size*.54);
  this.ape.pose(dt,0,r.phase==='black-ape'?Math.min(.40,r.size*.16):0);
  this.ape.root.rotation.y=-.12;
  this.horns.forEach(h=>h.visible=r.changed);this.fangs.forEach(h=>h.visible=r.changed);this.spines.forEach((h,i)=>h.visible=r.changed&&(i!==2||r.spikeLift<.6));
  this.eyeGem.visible=r.changed;this.eyeGem.material.opacity=.39+.43*r.blood;
  for(let i=0;i<7;i++){const s=this.shadows[i];s.visible=r.threats&&r.phase!=='idle';s.position.copy(r.shadowLoc[i]);s.rotation.y=this.time*.64+i*.4;s.scale.setScalar(.63+.16*Math.sin(this.time*3.2+i));}
  this.link.visible=this.ghost.visible=r.revealed;
  this.ghost.position.copy(r.ghost);this.ghost.rotation.y=.51+this.time*.55;
  this.robed.visible=r.shape===1;this.kirin.visible=r.shape===2;
  this.link.position.copy(r.ghost);
  for(let i=0;i<8;i++){
   const c=this.coils[i];c.visible=i<r.loops;c.position.set(0,(i-3.5)*.16,0);
   c.rotation.set(.69+i*.30,this.time*.77+i*.43,Math.sin(i+this.time*4)*.14);
   c.scale.set(1.13+.12*Math.sin(i+this.time*13),1.48,1.31);
  }
  const flightProgress=r.beamTip.distanceTo(r.beamStart)/Math.max(.01,r.ghost.distanceTo(r.beamStart));
  this.beam.visible=this.beamSkin.visible=r.phase==='red-space'&&flightProgress>.04&&(flightProgress<.33||flightProgress>.69);
  if(this.beam.visible){
   this.b.copy(r.beamStart);if(flightProgress>.69)this.b.lerp(r.ghost,.67);
   this.d.copy(r.beamTip).sub(this.b);const len=this.d.length();
   for(const [i,b] of [this.beam,this.beamSkin].entries()){
    b.position.copy(this.b).lerp(r.beamTip,.5);b.quaternion.setFromUnitVectors(this.axis,this.d.normalize());b.scale.set(.045+i*.047,len,.045+i*.047);
   }
  }
  const a=this.arcs.geometry.getAttribute('position');this.arcs.visible=r.revealed&&r.phase!=='observed';
  if(this.arcs.visible){
   for(let i=0;i<8;i++)for(let j=0;j<14;j++)for(let k=0;k<2;k++){
    const theta=(j+k)/14*Math.PI*2+i*.39;
    this.a.set(Math.sin(theta)*(.62+.22*Math.sin(j*1.79+this.time*28)),(i-3.5)*.17+.09*Math.cos(j+this.time*12),Math.cos(theta)*(.65+.09*Math.cos(j*2+this.time*22)));
    this.a.add(r.ghost);a.setXYZ((i*14+j)*2+k,this.a.x,this.a.y,this.a.z);
   }
   a.needsUpdate=true;
  }
  for(;this.cursor<r.events.length;this.cursor++){
   const e=r.events[this.cursor];
   if(e==='sleeve-cry-precedes-ring')this.sound('xing-sleeve-cry',.57);
   if(e==='soul-beast-unbidden-grows-black-ape')this.sound('xing-beast-growl',.62);
   if(e==='red-column-becomes-loop-on-the-actual-hidden-shape')this.sound('xing-red-chain',.59);
   if(e==='red-column-becomes-loop-on-the-actual-hidden-shape')this.notify('红链困住的是黑气实处，不是前方的黑袍影。');
   if(e==='one-back-spine-vanishes-stop-ahead-of-unknown-attack')this.notify('这里只演到啼魂自行取骨刺，未做成韩立能指发的技能。');
  }
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.frameUntil=0;const t=this.frameUntil-this.time;if(t<=0)return null;
  const narrow=aspect<.84;
  if(this.rules.phase==='three-eyed'){
   this.focus.copy(this.rules.beast);this.focus.y+=3.07;
   this.eye.copy(this.focus).add(V(narrow?2.64:3.32,narrow?1.03:1.23,narrow?-7.92:-6.65));
   return {eye:this.eye,focus:this.focus,blend:Math.min(1,t/.23),fov:narrow?67:57,shot:'xing-beast-three-eye-close'};
  }
  this.focus.copy(this.rules.ghost).lerp(p.position,narrow?.46:.35);this.focus.y+=1.17;
  this.eye.copy(this.focus).add(V(narrow?9.26:7.2,narrow?4.91:4.25,4.96));
  return {eye:this.eye,focus:this.focus,blend:Math.min(1,t/.35),fov:narrow?80:63,shot:'red-chain-xing-beast'};
 }
}
