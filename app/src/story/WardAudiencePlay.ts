import * as T from 'three';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import {WardTokenMotion} from '../character/WardTokenMotion';
import type {WardAudienceRoom} from '../world/harbor/WardAudienceRoom';
import type {Player} from '../types';
import {AudienceProps,ringPierce,handoffMark} from './AudienceProps';
import {WardAudienceRules,type AudiencePoint,type AudienceStep} from './WardAudienceRules';

type PairPhase='idle'|'inspect'|'match'|'letter';
interface PairedCast{
 root:T.Group;
 update(dt:number,time:number,phase:PairPhase,distance?:number,progress?:number):void;
}
const map:Partial<Record<AudienceStep,readonly [AudiencePoint,string]>>={
 consider:['sill','向亮窗投出纹龙戒'],
 'ring-known':['door','走到暗门前'],
 'at-door':['door','轻叩两下，报明来意'],
 invited:['threshold','走入室内'],
 compare:['seat','施礼，看两枚戒指'],
 letter:['seat','双手递上墨师的信'],
};
export const audienceDescriptions={
 opening:'韩立在窗外听明白了：墨家也知道吴剑鸣的身份有疑。接下来要取暖阳宝玉，他得先表明来意。',
 admitted:'室内准许入内。跨过门槛，等严夫人将两枚戒指合验。',
 handed:'戒纹对上，亲笔信递到严夫人手中。韩立退半步，等待她看信。'
} as const;
const sm=T.MathUtils.smoothstep;
export class WardAudiencePlay {
 private run:WardAudienceRules;
 private readonly props:AudienceProps;
 private readonly hand=new T.Vector3();
 private readonly cut={eye:new T.Vector3(),focus:new T.Vector3(),blend:0,fov:55};
 private readonly motion:WardTokenMotion;
 private readonly mark=new T.Mesh(new T.RingGeometry(.135,.154,40).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xd7a86a,transparent:true,opacity:.23,depthWrite:false}));

 private tossed=false;
 private knocked=false;
 private paper=false;
 constructor(readonly room:WardAudienceRoom,hero:CharacterSculptor,scene:T.Scene,private readonly sound:(s:string,gain:number)=>void,
     private readonly pair:PairedCast,bookmark:unknown,private readonly notify:(s:string)=>void){
  this.run=new WardAudienceRules(bookmark);
  this.props=new AudienceProps(scene,room.markers,sound);
  this.pair.root.position.copy(room.markers.chair);
  this.pair.root.rotation.y=0;scene.add(this.pair.root);
  this.motion=new WardTokenMotion(hero,room.markers);
  this.mark.name='客礼落脚点';this.mark.visible=false;scene.add(this.mark);
  this.place();
 }
 get state(){return this.run.state}
 get bookmark(){return this.run.bookmark}
 get playing(){return this.run.quietLock}
 private socket(point:AudiencePoint,step=this.run.state.step){
  const m=this.room.markers;
  return point==='sill'?m.sill:point==='threshold'?m.inside:point==='seat'?(step==='letter'?m.give:m.audience):m.door;
 }
 get objective(){
  const s=map[this.run.state.step];
  return s?{label:s[1],point:this.socket(s[0])}:null;
 }
 private closeEnough(p:Player){
  const info=map[this.run.state.step];if(!info||p.mode!=='ground')return false;
  const at=this.socket(info[0]);
  const phase=this.state.step;
  const radius=phase==='at-door'||phase==='letter'?.25:phase==='consider'?.40:.52;
  return Math.abs(p.position.y-at.y)<.16&&p.position.distanceToSquared(at)<radius**2;
 }
 prompt(p:Player){return this.closeEnough(p)?this.objective?.label??'':'';}
 interact(p:Player){
  const info=map[this.run.state.step];
  if(!info||!this.closeEnough(p))return false;
  if(!this.run.tryInteract(info[0],p.velocity.lengthSq()<.22)){this.notify('先站稳，再行动');return true;}
  if(this.playing){
   p.velocity.set(0,0,0);this.tossed=this.knocked=this.paper=false;
  }
  return true;
 }
 camera(){
  if(!this.playing)return null;
  const {step,seconds}=this.state,shots=this.room.shots;
  const preset=step==='ring-travel'?shots.signal:step==='answering'?shots.knock:step==='handover'?shots.letter:shots.rings;
  this.cut.eye.copy(preset.eye);this.cut.focus.copy(preset.focus);
  this.cut.blend=.85*sm(seconds,.03,.46);this.cut.fov=preset.fov;
  if(step==='answering'&&seconds>1.18){
   const turn=sm(seconds,1.18,2.3)*.18;
   this.cut.focus.lerp(shots.welcome.focus,turn);
  }
  return this.cut;
 }
 pose(dt=0){
  if(!this.playing)return false;
  const {step,seconds}=this.state;
  const center=this.motion.update(step,seconds+(!document.hidden&&document.hasFocus()?Math.min(.1,dt):0));
  if(center)this.hand.copy(center);
  return center!==null;
 }
 afterCloth(){this.motion.afterCloth();}
 private place(){
  const {step,seconds}=this.state;
  this.room.setOpen(this.run.canEnterRoom,step==='invited');
  this.room.setPierced(step==='ring-travel'?seconds>=.12+ringPierce:step!=='consider');
 }
 cancel(){if(this.run.cancel()){this.motion.cancel();this.props.hide();this.place();}}
 update(dt:number,t:number,p:Player,focused=true,readCue:number|null=null){
  const step=this.state.step;
  this.run.update(dt,focused);
  const {step:current,seconds}=this.state;
  this.place();
  this.room.update(t);
  const target=this.objective;
  this.mark.visible=!!target&&p.position.distanceToSquared(target.point)<5**2;
  if(target&&this.mark.visible){
    this.mark.position.copy(target.point);this.mark.position.y+=.014;
    this.mark.material.opacity=(this.closeEnough(p)?.53:.22)+.047*Math.sin(t*3.3);
  }
  const f=this.run.progress;
  const phase:PairPhase=current==='handover'||current==='delivered'?'letter':current==='compare-rings'||current==='letter'?'match':current==='answering'||this.run.canEnterRoom?'inspect':'idle';
  const u=current==='answering'||current==='compare-rings'||current==='handover'?f:readCue??1;
  this.pair.update(dt,t,phase,p.position.distanceTo(this.pair.root.position),u);
  if(current==='ring-travel'){
   if(seconds<.12){
    this.props.ringStart(this.hand);
    this.props.animateRing(0);
   }else{
    if(!this.tossed){this.tossed=true;this.props.ringStart(this.motion.update(current,.12)??this.hand);this.motion.update(current,seconds);}
    this.props.animateRing(seconds-.12);
   }
  }else if(current==='answering'&&seconds>=.1&&!this.knocked){
   this.knocked=true;this.sound('ward-knock',.28);
  }else if(current==='handover'){
   this.props.animateLetter(this.hand,f);
   if(f>=handoffMark&&!this.paper){this.paper=true;this.sound('ward-letter',.22);}
  }
  if(step!==current){
   this.motion.cancel();this.props.hide();
   if(current==='ring-known')this.notify('屋里认出了纹龙戒');
   if(current==='invited')this.notify('门开了 · 走进屋里');
   if(current==='letter')this.notify('两枚戒指的纹样贴合了');
   if(current==='delivered')this.notify('严夫人接过书信');
  }
 }
}
