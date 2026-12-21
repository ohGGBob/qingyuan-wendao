import {Vector3 as V,type Object3D,type Scene} from 'three'
import type {Player} from '../types'
import type {WorldBuilder} from '../world/WorldBuilder'
import {PengFeatherArrayRules} from './PengFeatherArrayRules'
import {PengFeatherArrayVisual} from './PengFeatherArrayVisual'
export class PengFeatherArrayTrial{
 readonly rules:PengFeatherArrayRules;readonly visual:PengFeatherArrayVisual;
 private avatar?:Object3D;private time=0;
 private readonly lens={eye:new V(),focus:new V(),shot:'peng-four-wings',fov:65,blend:.91};
 constructor(scene:Scene,world:WorldBuilder,at:V,private readonly say:(s:string)=>void){
  this.rules=new PengFeatherArrayRules(at,world);this.visual=new PengFeatherArrayVisual(scene);
 }
 bindAvatar(avatar:Object3D){this.avatar=avatar;}
 get promptKey(){return this.rules.done?'F':this.rules.phase==='idle'?'K':this.rules.readyToDrop?'X':null;}
 get cue(){
  switch(this.rules.phase){
   case 'idle': return 'K 化四翅鹏 · 推摇杆向前（W）';
   case 'takeoff': return '四翅抬升 · 持续向前飞越山脊';
   case 'pursuit':return this.rules.readyToDrop?'飞过山脊 · X 撒银翎埋旗，不须减速':'追舟未被甩开 · 向前飞，保持在山脊中线';
   case 'falling':return '银翎仍在飞落 · 不必停下 · '+this.rules.landCount+' / '+this.rules.feathers.length;
   case 'armed':return '翎已成旗 · 只等追舟亲自飞入';
   case 'thick':return '入阵才起各色光柱 · 血舟一时涩滞';
   case 'resists':return '追舟已催紫言鼎反制 · 并未被困死 · F 重演';
   case 'missed':return '没有把血舟引入已布好的阵 · F 重演';
  }
 }
 operate(key:string,p:Player){
  if(key==='K'&&this.rules.takeoff(p)){this.say('变身四翅鹏，前飞');return true;}
  if(key==='X'&&this.rules.drop(p,this.visual.emitters())){this.say('银翎落向实地，飞势未减');return true;}
  if(key==='F'&&this.rules.reset(p)){this.say('回到山脊起点重演');return true;}
  return false;
 }
 step(h:number,p:Player,axes:readonly [number,number]){
  this.time+=Math.min(h,.065);
  const prior=this.rules.phase,result=this.rules.step(h,p,axes,document.hasFocus()&&!document.hidden);
  this.visual.apply(this.rules,p.position,p.yaw,this.time);
  if(this.avatar)this.avatar.visible=!this.rules.active;
  if(prior!==this.rules.phase&&(this.rules.phase==='armed'||this.rules.phase==='thick'||this.rules.done))this.say(this.cue);
  return result;
 }
 view(aspect:number,manual:boolean,p:Player){
  const r=this.rules;if(manual||!r.active)return null;
  const slim=aspect<.82,watch=r.phase==='thick'||r.phase==='resists';
  this.lens.shot=watch?'peng-blood-skiff-counter':'peng-four-pinions-from-behind';
  const focus=watch?r.ship:p.position;
  this.lens.eye.copy(focus).add(watch?new V(slim?4.2:8.8,slim?7.95:7.1,slim?9.8:7):new V(slim?2.08:6.2,slim?6.0:4.0,slim?10.3:8.15));
  this.lens.focus.copy(focus).add(new V(0,watch?-1:.14,watch?-.9:slim?-3.65:-5.1));this.lens.fov=slim?65:61;
  return this.lens;
 }
}
