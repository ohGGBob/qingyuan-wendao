import * as T from 'three';
import type {Player} from '../types';
import type {CanonPlace} from '../world/CanonRegion';
import type {JiayuanDock} from '../world/JiaYuanDock';
import {CharacterSculptor} from '../character/CharacterSculptor';
import {DockBodyguardMotion,type DockBodyguardMove} from '../character/DockBodyguardMotion';
import {DockScuffleFX,sampleDockRecoil} from '../combat/DockScuffleFX';

export const laneFirstBeat=60;
export function lanePlaces(dock:JiayuanDock):CanonPlace[]{
 const m=dock.markers.lane;
 return [
  {id:'noticeLane',name:'嘉元城 · 黑水巷',actor:'没看见客栈',x:m.x,z:m.z+.6},
  {id:'signalQuHun',name:'嘉元城 · 黑水巷',actor:'曲魂高大的背影',x:m.x,z:m.z+.6},
  {id:'hearBrokerAfter',name:'黑水巷 · 散开后',actor:'孙二狗',x:m.x+1.12,z:m.z+.55},
  {id:'askAboutMo',name:'旧河埠 · 岸巷相接',actor:'孙二狗',x:m.x+.85,z:m.z+6},
  {id:'hearCityPowers',name:'嘉元城 · 码头口供',actor:'孙二狗',x:m.x+.85,z:m.z+6}
 ];
}
export const laneDialogue=[
 '越往巷里，来往的人越少。两个脚夫放下包袱就走了；这一带根本不是客栈所在。曲魂站到身前，你在这里先看清楚动静。',
 '曲魂挡住头一阵。黑熊从身后扑来，一道剑光过去，巷里再没了第二个人的脚步。孙二狗还活着。韩立收起短剑，转身看他。',
 '孙二狗瞥了眼倒下的黑熊，再没提银子的事。韩立留下他一命，用腐心丸约束他，让他去探城里几个大帮的底细。眼下，他先得找间真正的客栈。',
 '次日，孙二狗来回话。他管的是西城四平帮的码头，帮主是猿臂沈重山，黑熊则是铁拳会的人。各帮势力盘根错节，韩立只让他接着讲几个大帮。惊蛟会的消息，还不宜当真。',
 '孙二狗压低声音。惊蛟会当年在嘉元城说一不二，如今只守南城。主持帮务的已经是严夫人。韩立记得墨大夫离家多年，暂且不动声色。'
];
export const laneButtons=['停步察看','收手问话','让孙二狗打听','记下墨府的线索','先去南陵街看看'];
export const jiayuanIntel=[
 {ask:'先问城里形势',answer:'天霸门占东、兄弟盟据北，惊蛟会和盟友留在南城。西城各小帮平时争斗，外人来夺地盘时却会联手。严夫人接手的，早不是墨居仁留下的全盛局面。'},
 {ask:'先问谁进过墨府',answer:'吴剑鸣一年前就带着遗书和信物报过丧，自称墨居仁的弟子。孙二狗还听说他与墨玉珠定了亲。韩立自己便想借这个身份登门，更不能容暖阳宝玉落到别人手里。'}
] as const;

export class DockLaneEncounter{
 private root=new T.Group();
 private readonly cuePoint:T.Vector3;
 private readonly sentries:CharacterSculptor[]=[];
 private readonly startPos:T.Vector3[]=[];
 private readonly stage:T.Vector3[]=[];
 private readonly exitTimers=[0,0];
 private readonly hitOrigin=new T.Vector3();
 private readonly impactAxis=new T.Vector3(0,0,-1);
 private readonly previewAxis=new T.Vector3();
 private readonly motion:DockBodyguardMotion;
 private readonly fx:DockScuffleFX;
 private readonly dir=new T.Vector3();
 private readonly worldT=new T.Vector3();
 private readonly rear=new CharacterSculptor('dockStrongman');
 private readonly notch=new T.Mesh(new T.PlaneGeometry(1.06,.07),new T.MeshBasicMaterial({color:0xe9e3cd,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
 private readonly rearStart:T.Vector3;
 private readonly rearNear:T.Vector3;
 private rearTime=0;
 private dodged=false;
 private finish=0;
 private readonly lantern=new T.PointLight(0xff9a5b,0,8,2);
 private readonly lanternMat=new T.MeshStandardMaterial({color:0x794635,roughness:.81,emissive:0xef7c39,emissiveIntensity:.28});
 private time=0;
 private last=-1;
 private confirmed=0;
 private incoming=0;
 private elapsed=0;
 private move:DockBodyguardMove='brace';
 private hits=0;
 private started=false;
 constructor(private dock:JiayuanDock,scene:T.Scene,private ally:CharacterSculptor,private sound:(k:string,v:number)=>void,private notify:(s:string)=>void){
  const m=dock.markers.lane;
  this.cuePoint=new T.Vector3(m.x,dock.ground(m.x,m.z+.6,m.y+.55),m.z+.6);
  this.root.name='黑水巷 · 阴影中的拦路者';
  this.motion=new DockBodyguardMotion(ally,dock.ground);
  this.fx=new DockScuffleFX(this.root,dock.ground,(x,z)=>dock.terrain(x,z)<dock.waterLevel?'water':z>dock.markers.shore.z?'wood':'stone');
  for(let i=0;i<2;i++){
   const body=new CharacterSculptor(i?'youth':'traveller');
   const start=this.snap(m.x+(i?1.42:-.93),m.z-(i?3.1:3.8));
   const end=this.snap(m.x+(i?.93:-.66),m.z-(i?1.47:2.046));
   body.root.position.copy(start);body.root.name='黑水巷 · 拦路者'+(i+1);
   this.root.add(body.root);this.sentries.push(body);
   this.startPos.push(start);this.stage.push(end);
  }
  this.rearStart=this.snap(m.x+1.34,m.z+3.18);this.rearNear=this.snap(m.x+.37,m.z+.95);
  this.rear.root.name='黑水巷 · 黑熊';this.rear.root.position.copy(this.rearStart);
  this.notch.visible=false;this.notch.renderOrder=8;
  this.root.add(this.rear.root,this.notch);
  const lightShade=new T.Mesh(new T.CylinderGeometry(.091,.146,.35,8),this.lanternMat);
  const base=this.snap(m.x+2.12,m.z-1.72);
  lightShade.position.copy(base).add(new T.Vector3(0,2.33,0));this.lantern.position.copy(lightShade.position).add(new T.Vector3(-.11,0,.09));
  this.root.add(lightShade,this.lantern);this.root.visible=false;scene.add(this.root);
 }
 get done(){return this.confirmed===2&&this.dodged&&this.finish>.61}
 get checkpoint(){return this.done?3:this.confirmed}
 restoreCheckpoint(phase:number){
  this.motion.cancel();this.fx.reset();this.last=61;this.startAtRest();
  this.confirmed=this.hits=Math.min(phase,2);this.dodged=phase===3;this.finish=this.dodged?.68:0;
  this.rear.root.position.copy(this.rearNear);
 }
 private startAtRest(){
  this.started=false;this.confirmed=0;this.hits=0;this.incoming=0;this.elapsed=0;this.dodged=false;this.finish=0;this.rearTime=0;this.exitTimers.fill(0);
  this.rear.parts.body.rotation.x=0;this.rear.parts.body.position.y=.949;
  for(let i=0;i<this.sentries.length;i++)this.sentries[i].root.position.copy(this.startPos[i]);
 }
 get acting(){return this.motion.active||this.incoming>0}
 get posing(){return this.motion.active}
 get info(){return {done:this.done,active:this.acting,hits:this.hits,opponent:this.confirmed,back:this.confirmed===2&&!this.dodged,dodged:this.dodged}}
 get guardAnchor(){return this.cuePoint.clone().add(new T.Vector3(-.38,0,-1.22))}
 private snap(x:number,z:number){return new T.Vector3(x,this.dock.ground(x,z,this.dock.terrain(x,z)+.45),z)}
 noteDash(p:Player,beat:number){
  if(beat!==61||this.confirmed!==2||this.dodged||this.rearTime<.22||this.rearTime>1.72||p.position.distanceToSquared(this.cuePoint)>4.5**2)return false;
  this.dodged=true;this.finish=0;this.sound('slash',.35);this.notify('罗烟步避过抢袭 · 可以停手问话');
  this.notch.position.copy(this.rear.root.position).add(new T.Vector3(0,.96,0));
  this.notch.rotation.set(.48,.18,-.34);
  return true;
 }
 trySignal(p:Player,beat:number){
  if(beat!==61||this.done||p.mode!=='ground'||p.position.distanceToSquared(this.cuePoint)>3.8**2)return false;
  if(this.confirmed===2){this.notify(this.dodged?'先等巷口安静下来':'注意身后 · 听到脚步后按 Shift');return true;}
  if(this.acting){this.notify('看清曲魂的落脚 · 等这回合结束');return true;}
  const d=this.ally.root.position.distanceToSquared(this.guardAnchor);
  if(d>.055**2){this.notify('曲魂正在沿岸赶来');return true;}
  this.started=true;this.incoming=.50;this.elapsed=0;
  this.move=this.confirmed===0?'brace':'wheel';
  this.notify(this.confirmed===0?'曲魂迈出一步':'曲魂转回巷口，另一人退开');
  return true;
 }
 update(p:Player,beat:number,dt:number){
  const show=beat>=60&&beat<=62;
  this.root.visible=show;
  if(!show)return;
  if(beat!==this.last){
    this.last=beat;this.time=0;
    if(beat===61){this.startAtRest();this.fx.reset();}
  }
  this.time+=dt;this.fx.update(dt);
  this.lantern.intensity=1.46+.10*Math.sin(this.time*4.3);
  this.lanternMat.emissiveIntensity=.54+.08*Math.sin(this.time*3.7);
  if(beat!==61&&this.motion.active)this.motion.cancel();
  const at=Math.min(this.confirmed,1);
  const pending=this.sentries[at]?.root;
  if(this.incoming>0&&pending){
    this.incoming=Math.max(0,this.incoming-dt);
    const a=T.MathUtils.smoothstep(1-this.incoming/.5,0,1);
    pending.position.copy(this.startPos[at]).lerp(this.stage[at],a);
    const y=this.dock.ground(pending.position.x,pending.position.z,pending.position.y+.42);
    pending.position.y=y;
    if(!this.incoming){
       const root=this.ally.root;this.dir.copy(pending.position).sub(root.position);this.dir.y=0;
       if(this.dir.lengthSq()>1e-8)root.rotation.y=Math.atan2(this.dir.x,this.dir.z);
       this.motion.start(this.move);
    }
  }
  if(this.motion.active){
    this.motion.update(dt,this.time);
    for(const e of this.motion.drainEvents()){
      this.fx.cue(e);
      if(e.kind==='contact'&&pending){
        this.hitOrigin.copy(pending.position);this.impactAxis.copy(e.direction);this.impactAxis.y=0;this.impactAxis.normalize();
        this.hits++;this.elapsed=0;this.sound('hit',this.move==='brace'?.46:.27);
      }
    }
  }
  if(this.hits>this.confirmed){
    this.elapsed+=dt;
    const r=sampleDockRecoil(this.elapsed,this.move);
    if(pending){
     this.worldT.copy(this.hitOrigin).addScaledVector(this.impactAxis,r.back*.83);
     this.previewAxis.set(this.impactAxis.z,0,-this.impactAxis.x);
     this.worldT.addScaledVector(this.previewAxis,r.side*.61);
     pending.position.copy(this.snap(this.worldT.x,this.worldT.z));
    }
    if(!this.motion.active&&this.elapsed>.49){this.exitTimers[at]=.15;this.confirmed++;if(this.confirmed===2)this.notify('巷后有脚步 · 准备罗烟步');}
  }
  this.rear.root.visible=beat===61&&this.confirmed===2;
  if(this.rear.root.visible){
   const q=this.rear.root.position;
   if(!this.dodged){
    this.rearTime+=dt;
    if(this.rearTime>2.58){this.rearTime=0;this.notify('先听清脚步，下一次再按 Shift');}
    const step=T.MathUtils.smoothstep(this.rearTime,.15,1.18)*(1-T.MathUtils.smoothstep(this.rearTime,1.8,2.58));
    q.copy(this.rearStart).lerp(this.rearNear,step);
    q.y=this.dock.ground(q.x,q.z,q.y+.35);
    if(this.rearTime>=.32&&this.rearTime-dt<.32)this.sound('step-stone',.64);
    this.rear.root.rotation.y=Math.atan2(p.position.x-q.x,p.position.z-q.z);
   }else{
    this.finish+=dt;
    const fall=T.MathUtils.smoothstep(this.finish,.045,.54);
    // Keep the mesh above the paving through the silhouette's fall.
    this.rear.parts.body.rotation.x=-1.40*fall;
    this.rear.parts.body.position.y=.949*Math.cos(1.40*fall)+.214*fall+.033*Math.sin(Math.PI*fall);
    this.notch.material.opacity=Math.max(0,1-this.finish/.26)*.82;
    this.notch.visible=this.finish<.26;
   }
   this.rear.setExpression('tense');this.rear.animateDetail(this.time,.08,q.distanceTo(p.position));
  }else this.notch.visible=false;
  for(const [i,body] of this.sentries.entries()){
    const q=body.root.position,done=i<this.confirmed||beat===62;
    this.exitTimers[i]=Math.max(0,this.exitTimers[i]-dt);
    body.root.visible=beat!==62&&(!done||this.exitTimers[i]>0);
    if(!body.root.visible)continue;
    if(beat===60||i>at||(!this.started&&beat===61))q.copy(this.startPos[i]);
    body.root.rotation.y=Math.atan2(p.position.x-q.x,p.position.z-q.z);
    body.setExpression('tense');body.animateDetail(this.time,.08,p.position.distanceTo(q));
    if(i===at&&this.hits>this.confirmed){
     const recoil=sampleDockRecoil(this.elapsed,this.move);
     body.parts.chest.rotation.x+=recoil.lean;
     body.parts.chest.rotation.y+=recoil.yaw;
    }
  }
 }
}
