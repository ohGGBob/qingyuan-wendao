import {Vector3 as V,type Object3D,type Scene} from 'three';
import type {Player} from '../types';
import type {WorldBuilder} from '../world/WorldBuilder';
import {PeacockSilkRules} from './PeacockSilkRules';
import {PeacockSilkVisual} from './PeacockSilkVisual';
const clone=(p:V)=>p.clone();
export class PeacockSilkTrial{
 readonly rules:PeacockSilkRules;readonly visuals:PeacockSilkVisual;
 private avatar?:Object3D;
 private readonly home:V;
 private readonly lens={eye:new V(),focus:new V(),shot:'peacock-first-light',fov:57,blend:.83};
 private elapsed=0;
 constructor(scene:Scene,world:WorldBuilder,entry:V,private readonly say:(s:string)=>void){
  const dest=clone(entry).add(new V(0,0,-15.1));
  dest.y=world.ground(dest.x,dest.z,entry.y+1.8);
  this.home=clone(entry);this.rules=new PeacockSilkRules(dest);this.visuals=new PeacockSilkVisual(scene);
 }
 bindAvatar(avatar:Object3D){this.avatar=avatar;}
 private player?:Player;
 private previousCue='';
 private yaw=0;
 private get gate(){return this.rules.cueAt(this.player?.position??this.home,this.yaw,this.player?.mode)}
 get promptKey(){
  const key=this.gate;
  return key==='F'||key==='K'||key==='Q'||key==='X'?key:null;
 }
 private returnHint(){
  // Project the vector to the fixed Q origin into the same input axes as Physics.
  const p=this.player?.position??this.home,o=this.rules.origin;
  const dx=o.x-p.x,dz=o.z-p.z,s=Math.sin(this.yaw),c=Math.cos(this.yaw);
  const right=dx*c+dz*s,forward=dx*s-dz*c;
  if(Math.hypot(right,forward)<.05)return '回到起手处的地面，再凝丝';
  const direction=Math.abs(right)>Math.abs(forward)?right>0?'右推或轻点 D':'左推或轻点 A':forward>0?'前推或轻点 W':'后推或轻点 S';
  return direction+' · 回到起手位再凝丝';
 }
 get cue(){
  const r=this.rules;
  switch(this.gate){
   case 'ground':return '先落到地面，再向对方孔雀出招';
   case 'range':return '回山坳与对方孔雀相对，留出卷浪的距离';
   case 'unfurl':return '孔雀正在展翅 · 等待光浪就绪';
   case 'turn':return '翎箭已断 · 光丝正在回转';
   case 'aim':return '转动镜头，对准对方孔雀再出招';
   case 'origin':return this.returnHint();
   case 'late':return '箭已逼近，来不及凝丝了';
  }
  switch(r.phase){
   case 'human':return '五色孔雀 · K 化形（正对山坳里的五光圣禽）';
   case 'feathered':return '对准圣禽 · Q 抖翅卷起五色光浪';
   case 'wave':return '圣禽出箭 · 看五色浪是否挡得住';
   case 'perforated':return '光浪已穿 · X 凝细光丝，迎上余箭';
   case 'filaments':return '逐一实触缠断 · 已截 '+r.cutCount+' / '+r.seedCount;
   case 'turnBack':return '箭已截尽 · X 再试缠束圣禽';
   case 'binding':return '光丝回射 · 察对面护体霞光';
   case 'absorbed':return '护体霞光吞没光丝 · 没有束住圣禽 · F 重演';
   case 'missed':return r.leftOrigin?'离起手位太远 · F 重演':'没能及时截箭 · F 重演';
  }
 }
 operate(key:string,p:Player,yaw:number){
  this.player=p;this.yaw=yaw;
  const r=this.rules;
  if(key==='F'&&r.reset()){this.say('重新演练 · 五色孔雀');return true;}
  if(key==='K'&&r.transform(p.position,p.mode)){this.say('既已炼化真血 · 五色孔雀');return true;}
  if(key==='Q'&&r.cast(p.position,yaw,p.mode)){this.say('五色光浪离翼');return true;}
  if(key==='X'&&r.threads(p.position,yaw)){this.say(r.phase==='binding'?'光丝转向圣禽':'细丝迎箭 · 实触才断');return true;}
  const wantsSilk=(key==='X'||key==='F')&&(r.phase==='turnBack'||r.phase==='perforated');
  if(wantsSilk||key==='Q'&&r.phase==='feathered')this.say(this.cue);
  return false;
 }
 tick(dt:number,p:Player,yaw:number){
  this.player=p;this.yaw=yaw;
  const r=this.rules;this.elapsed+=Math.min(dt,.09);
  r.tick(dt,p.position,document.hasFocus()&&!document.hidden);
  this.visuals.update(r,p.position,yaw,this.elapsed);
  if(this.avatar)this.avatar.visible=r.phase==='human'||r.phase==='missed';
  // Replace the transient note as soon as its instruction changes. Without
  // this, the old 'press X' notification lingers over a recovery prompt.
  const guide=r.phase==='perforated'||r.phase==='turnBack'||r.done||
    r.phase==='feathered'&&this.gate!=='unfurl';
  const cue=guide?this.cue:'';
  if(cue&&cue!==this.previousCue)this.say(cue);
  this.previousCue=cue;
 }
 view(aspect:number,manual:boolean,p:Player){
  if(manual||this.rules.phase==='human'||this.rules.phase==='missed')return null;
  const r=this.rules;
  const d=r.distance?r.axis:new V(0,0,-1),side=r.distance?r.side:new V(1,0,0);
  const widened=aspect<.84;
  this.lens.eye.copy(p.position).addScaledVector(side,widened?5.85:8.25).addScaledVector(d,widened?-9.55:-1.6);
  this.lens.eye.y+=widened?8.20:4.12;
  this.lens.focus.copy(p.position).addScaledVector(d,widened?7.8:5.7);this.lens.focus.y+=1.64;
  this.lens.shot=r.phase==='absorbed'?'peacock-radiance-absorbs':'peacock-five-color-duel';
  this.lens.fov=widened?62:66;return this.lens;
 }
}
