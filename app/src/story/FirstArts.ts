import * as T from 'three';
import {KindlingFX} from '../combat/KindlingFX';
import {BreezeFX} from '../combat/BreezeFX';
import type {CanonPlace} from '../world/CanonRegion';
import type {WorldBuilder} from '../world/WorldBuilder';
import type {Player} from '../types';
export const artPlaces:CanonPlace[]=[
 {id:'principles',name:'神手谷 · 堂前',actor:'初记修仙铁则',x:43,z:556},
 {id:'recognize',name:'神手谷 · 岩屋',actor:'昔日的张铁',x:50,z:552},
 {id:'quhun',name:'神手谷 · 岩屋',actor:'曲魂',x:50,z:552},
 {id:'returnToClinic',name:'神手谷 · 药堂',actor:'药案',x:45,z:561},
 {id:'fireStudy',name:'神手谷 · 弟子房',actor:'末页口诀',x:54,z:554},
 {id:'fireTrial',name:'神手谷 · 裂石',actor:'试练石',x:57,z:543},
 {id:'treatment',name:'神手谷 · 药堂',actor:'厉飞雨',x:43,z:560},
 {id:'windStudy',name:'神手谷 · 谷口',actor:'御风诀',x:40,z:573},
 {id:'windTrial',name:'神手谷 · 谷口小径',actor:'试走一程',x:40,z:573},
];
export const artsDialogue=[
 '以前你只知道江湖武功，如今才知道修仙者也有不能碰的规矩。夺舍、元神与修为高下，不是寻常高手之间的较量。',
 '眼前高大的身影已经不能说话。你看着相熟的轮廓，想起张铁当初为什么改练象甲功。',
 '往后就叫他曲魂吧。他不会像张铁那样回应，只在你身边安静地等一个指令。',
 '你重新打理谷中药堂，也把墨大夫留下的东西一一收好。别人还不知道谷中发生了什么。',
 '口诀后面还有几样入门法术。先花些工夫读懂，再试火弹术。别把这当成高阶剑诀。',
 '站在裂石附近，按 Q 凝聚一团火光，命中面前的试练石。要是落空，等光散后再试。',
 '后山又有麻烦。把眼前的伤痛处置妥当，别只倚仗刚学会的法术。门中人的困境不是一记火弹能解开的。',
 '御风诀能助你在地面赶路。气息凝住时，脚下更轻，却不是御器飞行。',
 '按 E 起御风诀，再用方向移动一段，然后回这里验看。跳高或站着不走，都不算练成。'
];
export const artsButtons=['记下铁则','查看旧相识','暂唤曲魂','将医书收好','研习火弹术','收起火光','处理伤势','研习御风诀','停步理气'];
const V=T.Vector3;
const windSeconds=3.65,windGoal=6;
export class FirstArts {
 readonly aim=new V(57,0,535.6);
 private readonly source=new V(57,0,543);
 private readonly focus=new V(40,0,573);
 private readonly windPosition=new V();
 private palm?:T.Object3D;
 private onKindle?:(bearing:number)=>void;
 bindPalm(hand:T.Object3D,onKindle?:(bearing:number)=>void){this.palm=hand;this.onKindle=onKindle}
 private readonly ray=new V();
 private readonly eye=new V();
 private readonly spark=new T.Group();
 private readonly stone:KindlingFX['stone'];
 private readonly fx:KindlingFX;
 private readonly wind:BreezeFX;
 private life=0;
 // Presentation only. This timer cannot restart a shot or sign off a hit.
 private missedFor=0;
 private readonly preview=new V();
 private windLeft=0;
 private trail=0;
 private demonstrated=false;
 constructor(scene:T.Scene,world:WorldBuilder,private sound:(k:string,v:number)=>void,private notify:(s:string)=>void,private training=true){
  this.aim.y=world.ground(this.aim.x,this.aim.z)+.73;
  this.source.y=world.ground(this.source.x,this.source.z);this.focus.y=world.ground(this.focus.x,this.focus.z);
  // The original simulated trajectory remains authoritative. Its post-IK
  // presentation observes this locator; it cannot report a hit back.
  this.spark.visible=false;
  this.fx=new KindlingFX(scene,this.aim,this.training);
  this.stone=this.fx.stone;this.wind=new BreezeFX(scene);
 }
 get breeze(){return this.windLeft>0}
 get fireReady(){return this.demonstrated}
 get windReady(){return this.trail>=windGoal}
 get flightActive(){return this.spark.visible}
 get windMeters(){return this.trail}
 private inValley(p:Player){return p.position.distanceToSquared(this.focus)<22**2}
 // Display the remaining effect (not a cooldown). Airborne time still
 // passes but neither the grounding boost nor the ankle trails operate.
 windReadout(p:Player){
  const active=this.breeze&&p.mode==='ground';
  const remaining=this.breeze?(Math.max(1,Math.ceil(this.windLeft*10-1e-8))/10).toFixed(1):'';
  const name=active?'御风中':p.mode!=='ground'?'待落地':'御风诀';
  const reason=active?'御风还剩 '+remaining+' 秒':p.mode!=='ground'?
   (this.breeze?'落地再借风，余 '+remaining+' 秒':'落地后才能御风'):undefined;
  return {active,remaining,name,reason,progress:this.breeze?this.windLeft/windSeconds:1};
 }
 windLesson(p:Player,atMarker:boolean){
  let promptKey:'F'|'E'|null=null,prompt='';
  if(this.windReady&&atMarker){promptKey='F';prompt='已足六米 · 停步理气'}
  else if(this.windReady)prompt='已足六米 · 回谷口';
  else if(!this.inValley(p))prompt='回谷口附近试走';
  else if(p.mode!=='ground')prompt='落地再试走';
  else{
   if(!this.breeze)promptKey='E';
   // Keep a sub-threshold distance below 6.0 even on the last fraction.
   prompt=(this.breeze?'沿路走':'起御风')+' · '+(Math.floor(this.trail*10)/10).toFixed(1)+'/'+windGoal+' 米';
  }
  return {prompt,promptKey};
 }
 private origin(out:T.Vector3,p:Player,yaw:number){
  return out.set(Math.cos(yaw)*.29,1.18,Math.sin(yaw)*.29).add(p.position);
 }
 private assist(origin:T.Vector3){return origin.distanceTo(this.aim)<12}
 /** Only the formal stone exercise uses this prompt. F remains available
  * after a real hit, at the original story marker, never at the flying spark. */
 lessonHint(p:Player,yaw:number,atMarker:boolean){
  const grounded=p.mode==='ground',flying=this.flightActive;
  const Q=flying?{name:'在途',reason:'火弹还在飞行，暂不能再发'}:
   grounded?{name:'火弹术'}:{name:'待落地',reason:'落地后才能发火弹'};
  let promptKey:'F'|'Q'|null=null,prompt='';
  if(this.fireReady&&atMarker){promptKey='F';prompt='已中 · 收起火光'}
  else if(flying)prompt='火弹在途';
  else if(this.fireReady)prompt='已中 · 回裂石收势';
  else if(grounded&&this.assist(this.origin(this.preview,p,yaw))){
   promptKey='Q';prompt=this.missedFor>0?'未中 · 再试练石':'向练石发火弹';
  }else if(this.missedFor>0)prompt='未中练石 · 靠近再试';
  return {prompt,promptKey,practiceControls:{Q}};
 }
 cast(key:string,p:Player,yaw:number,beat:number){
  if(p.mode!=='ground')return;
  if(key==='KeyQ'&&beat>=35&&this.life<=0){
   this.missedFor=0;
   this.origin(this.spark.position,p,yaw);
   if(beat===35&&this.assist(this.spark.position))this.ray.copy(this.aim).sub(this.spark.position).normalize();
   else this.ray.set(Math.sin(yaw),0,-Math.cos(yaw));
   this.life=.92;this.spark.visible=true;
   this.fx.begin(this.spark.position,this.ray,beat===35);this.onKindle?.(Math.atan2(this.ray.x,-this.ray.z));this.sound('thunder',.27);
  }
  if(key==='KeyE'&&beat>=38&&!this.breeze){
   this.windPosition.copy(p.position);this.windLeft=windSeconds;this.wind.begin(p);
   this.sound('dash',.24);
   this.notify('御风诀 · 移步');
  }
 }
 update(dt:number,p:Player,beat:number){
  this.stone.visible=beat===35;
  if(this.missedFor>0)this.missedFor=beat===35?Math.max(0,this.missedFor-dt):0;
  let caught=false;
  if(this.breeze){
   this.windLeft=Math.max(0,this.windLeft-dt);
   if(p.mode==='ground'&&beat===38&&this.inValley(p)){
    const move=Math.hypot(p.position.x-this.windPosition.x,p.position.z-this.windPosition.z);
    // Never count a checkpoint jump, falling or re-entry as running.
    if(move<.55)this.trail+=move;
   }
   this.windPosition.copy(p.position);
  }
  if(this.life>0){
   this.life-=dt;
   this.eye.copy(this.spark.position);this.spark.position.addScaledVector(this.ray,dt*17.5);
   this.eye.sub(this.aim);
   const segment=this.spark.position.clone().sub(this.aim).sub(this.eye);
   const f=segment.lengthSq()>1e-9?T.MathUtils.clamp(-this.eye.dot(segment)/segment.lengthSq(),0,1):0;
   if(beat===35&&this.eye.addScaledVector(segment,f).lengthSq()<.8**2){
    this.life=0;caught=true;this.demonstrated=true;this.notify('火弹术 · 命中试练石');this.sound('hit',.37);
   }else if(beat===35&&this.life<=0)this.missedFor=1.45;
  }
  this.spark.visible=this.life>0;
  this.fx.update(dt,this.spark.position,this.life,this.palm,caught);
  this.wind.update(dt,p,this.windLeft);
 }
}
