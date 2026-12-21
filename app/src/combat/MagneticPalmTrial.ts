import {AdditiveBlending,DoubleSide,Group,Mesh,MeshBasicMaterial,OctahedronGeometry,RingGeometry,Vector3,type Object3D} from 'three'
import {CharacterSculptor} from '../character/CharacterSculptor'
import type {Player} from '../types'
import {MagneticPalmReceipt} from './MagneticPalmReceipt'
import {MagneticPalmVisual} from './MagneticPalmVisual'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const glow=(color:number,opacity:number)=>new MeshBasicMaterial({color,opacity,transparent:true,side:DoubleSide,depthWrite:false,blending:AdditiveBlending})
type Field={ground(x:number,z:number,fromY?:number):number}
export class MagneticPalmTrial{
 readonly root=new Group()
 readonly witness=new CharacterSculptor('houseLady')
 readonly gem:Mesh<OctahedronGeometry,MeshBasicMaterial>
 readonly rules:MagneticPalmReceipt
 readonly visual:MagneticPalmVisual
 readonly anchor:Object3D
 readonly handPoint=V()
 readonly marker:Vector3
 private readonly sat=V()
 private readonly crystalPoint=V()
 private readonly eye=V()
 private readonly focus=V()
 private readonly aim=V()
 private readonly viewRig={eye:this.eye,focus:this.focus,blend:.92,fov:42,shot:'magnetic-palm-witness'}
 private sounds=0
 private viewTime=0
 private pulse=0
 private elapsed=0
 constructor(scene:Object3D,field:Field,mark:Vector3,hero:CharacterSculptor,private readonly sound:(k:string,v:number)=>void,private readonly note:(v:string)=>void){
  this.marker=mark.clone();scene.add(this.root);this.root.name='晶族照掌演练';
  this.root.add(this.witness.root)
  this.sat.set(mark.x+.07,field.ground(mark.x+.07,mark.z-5.43,mark.y+3),mark.z-5.43)
  this.witness.root.position.copy(this.sat)
  this.witness.apply(this.witness.params);this.witness.setExpression('listen','magnetic-palm-test')
  this.gem=new Mesh(new OctahedronGeometry(.053,0),glow(0xb0dded,.88));this.gem.position.set(0,.077,-.107)
  this.gem.scale.set(.53,1,.41);this.witness.parts.head.add(this.gem)
  this.witness.root.updateMatrixWorld(true)
  this.rules=new MagneticPalmReceipt(this.gem.getWorldPosition(V()))
  this.anchor=hero.parts.arms[1].hand
  this.visual=new MagneticPalmVisual(this.root,this.anchor,hero.skin)
  const markRing=new Mesh(new RingGeometry(.55,.571,48),glow(0xaaa886,.46))
  markRing.position.copy(mark).y+=.028;markRing.rotation.x=-Math.PI/2;this.root.add(markRing)
 }
 get activePose(){return this.rules.phase==='offering'||this.rules.phase==='incoming'||this.rules.phase==='held'||this.rules.phase==='observed'}
 get grip(){return this.rules.tight||this.rules.phase==='held'||this.rules.phase==='observed'}
 get nightLevel(){return .43}
 get promptKey(){
  switch(this.rules.phase){
   case 'asking':return 'K';
   case 'offering':return null;
   case 'incoming':return 'X';
   case 'held':return this.rules.age>=.27?'F':null;
   default:return 'F';
  }
 }
 get cue(){
  switch(this.rules.phase){
   case 'idle':return 'F 入试演 · 来客先请韩立亮袖中的一只手。';
   case 'asking':return '面向额前有晶石的来客，按 K 伸出空掌。';
   case 'offering':return '空掌已亮 · 留意来客额前的银闪。';
   case 'incoming':return '银芒来自来客 · 将到掌心时按 X 合指。';
   case 'held':return '掌心确实夹着一枚银针 · F 仔细看手背。';
   case 'observed':return '乌黑掌背浮出银色小山纹。只是受试验手，不授银针或全身不坏 · F 重演。';
   case 'missed':return '银芒未被掌心截住 · 先回亮点、再 F 重演。';
  }
 }
 operate(key:string,p:Player,yaw:number){
  const r=this.rules;
  if(key==='F'&&r.observe()){this.viewTime=2.98;this.sound('palm-mountain-mark',.56);this.note('元磁神山与手相融，手背有银色山记。');return true}
  if(key==='F'&&p.position.distanceTo(this.marker)<2.72&&r.ready(p)){this.sounds=0;this.pulse=0;this.viewTime=.95;return true}
  if(key==='K'&&r.expose(p,yaw)){p.yaw=yaw;this.viewTime=2.85;return true}
  if(key==='X')return r.close();
  return false
 }
 tick(dt:number,p:Player,yaw:number){
  this.elapsed+=dt;this.viewTime=Math.max(0,this.viewTime-dt)
  this.pulse=Math.max(0,this.pulse-dt*3.5);
  this.witness.animateDetail(this.elapsed,.07,p.position.distanceTo(this.sat))
  this.anchor.localToWorld(this.handPoint.set(-.037,-.064,0))
  this.gem.getWorldPosition(this.crystalPoint);
  this.rules.tick(dt,p,this.handPoint,this.crystalPoint)
  for(;this.sounds<this.rules.events.length;this.sounds++){
   const k=this.rules.events[this.sounds]
   if(k==='crystalFlash'){this.pulse=1;this.sound('palm-crystal-needle',.58)}
   else if(k==='actualPalmContact'){this.viewTime=1.45;this.sound('palm-iron-contact',.64)}
   else if(k==='missed'){this.viewTime=0;this.note('空掌没有收到银针');}
  }
  this.gem.material.opacity=.56+.42*this.pulse
  this.gem.scale.set(.53+1.18*this.pulse,1+.84*this.pulse,.41+.29*this.pulse)
  this.visual.update(this.rules,this.anchor,yaw)
 }
 view(aspect:number,interrupt:boolean,p:Player){
  if(interrupt||!this.viewTime)return null;
  const front=this.aim.subVectors(this.sat,p.position).setY(0).normalize();
  const close=this.rules.phase==='observed'||this.rules.phase==='held'
  if(close){
   this.focus.copy(this.handPoint).lerp(p.position.clone().add(V(0,1.51,0)),.38);
   this.eye.copy(p.position).add(V(0,1.64,0)).addScaledVector(front,1.62).add(V(-front.z*.52,0,front.x*.52));
   this.viewRig.shot='silver-mountain-hand';this.viewRig.fov=aspect<.8?68:47;this.viewRig.blend=.98;
  }else{
   this.focus.copy(p.position).lerp(this.sat,aspect<.8?.46:.48).add(V(0,1.55,0));
   this.eye.copy(this.focus).add(V(-front.z,0,front.x).multiplyScalar(aspect<.8?3.45:4.82))
    .addScaledVector(front,aspect<.8?-2.26:-.25).add(V(0,.88,0));
   this.viewRig.shot='crystal-visiting-test';this.viewRig.fov=aspect<.8?68:52;this.viewRig.blend=.89;
  }
  return this.viewRig;
 }
}
