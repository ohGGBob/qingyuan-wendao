import * as T from 'three';
import {AmberWardFX} from '../combat/AmberWardFX';
import {FoldedSigil,buildRemnants} from '../combat/FoldedSigil';
import {EmberFX,type EmberContact} from '../combat/KindlingFX';
import type {Player} from '../types';
import type {WorldBuilder} from '../world/WorldBuilder';
import type {CanonPlace} from '../world/CanonRegion';
import {CharacterSculptor} from '../character/CharacterSculptor';

export const goldenPlaces:CanonPlace[]=[
 {id:'witnessShell',name:'落日峰 · 死斗场边',actor:'隔场看金光',x:24,z:602},
 {id:'catchTalisman',name:'落日峰 · 灰芒掠过处',actor:'灰芒掠来',x:26,z:598},
 {id:'offerReturn',name:'落日峰 · 金罩前',actor:'金光上人',x:31,z:598},
 {id:'strikeOpening',name:'落日峰 · 金罩前',actor:'金光已散',x:31,z:598},
 {id:'collectSpoils',name:'落日峰 · 死斗场',actor:'符与令牌',x:33,z:598}
];
export const goldenDialogue=[
 '七玄门的护法连番进攻，金罩仍不散。那道看似飞剑的灰光正在场中折返；与其贸然打金罩，不如试试此前练过的驱物术。',
 '灰芒在两掌之间敛去，只剩一张画着小剑的符。暂别拿它对付原主，也不是什么能踩着飞行的法器。',
 '对方拿世家来历压人。你取出剑符，作势归还。等金罩真正散去，他已转头，这时才有火弹的空当。',
 '金光已灭。你没有拿飞剑硬撞金罩，也没有把先前练的御风诀使成飞行之术。',
 '地上的东西只有金罩所用的符、一块有升仙古字的黑令牌，还有一本秦氏族谱。没有现成的护身口诀；令牌究竟能用来做什么，还要去查。'
];
export const goldenButtons=['观察金罩与灰芒','收好剑符','假意递还剑符','走近察看','收起三件遗留物'];
const {clamp,smoothstep}=T.MathUtils;
const point=(x:number,z:number,world:WorldBuilder)=>new T.Vector3(x,world.ground(x,z,world.terrain(x,z)+.6),z);
export class GoldenShell {
 private root=new T.Group();
 private readonly caster:CharacterSculptor;
 private palm?:T.Object3D;
 private onKindle?:(bearing:number)=>void;
 bindPalm(hand:T.Object3D,onKindle?:(bearing:number)=>void){this.palm=hand;this.onKindle=onKindle}
 private readonly ward:AmberWardFX;
 private readonly charm:FoldedSigil;
 private readonly ember:EmberFX;
 private readonly shell:AmberWardFX['shell'];
 private readonly brand:FoldedSigil['brand'];
 private pennants:T.InstancedMesh;
 private glow=new T.PointLight(0xffbd65,0,10);
 private readonly ash:T.Group;
 private readonly relic:T.Group;
 // This transform belongs to the existing sweep test. Rendering must
 // follow it without changing when a shield or opening actually resolves.
 private readonly shot=new T.Group();
 private flight=0;
 private direction=new T.Vector3();
 private hand=new T.Vector3();
 private test=new T.Vector3();
 private at=0;
 private curtain=0;
 private retry=0;
 private cooldown=0;
 private prev=new T.Vector3();
 private windStep=0;
 private last=-1;
 private readonly center:T.Vector3;
 private readonly lane:T.Vector3;
 private readonly impact:T.Vector3;
 private seized=false;
 private struck=false;
 constructor(scene:T.Scene,world:WorldBuilder,private notify:(t:string)=>void,private sound:(k:string,v:number)=>void){
  this.center=point(33,598,world);
  this.impact=this.center.clone().add(new T.Vector3(0,.83,0));
  this.lane=point(26,598,world);
  this.caster=new CharacterSculptor();
  this.caster.apply({...this.caster.params,height:-.9,build:.43,shoulder:.08,chin:.6,hair:1,robe:2,hairColor:'#403439'});
  this.caster.root.name='金光上人';
  this.caster.root.position.copy(this.center);
  this.caster.root.scale.multiplyScalar(.83);
  this.caster.parts.sword.visible=this.caster.parts.sky.visible=this.caster.parts.scabbard.visible=false;
  this.ward=new AmberWardFX(this.root,this.impact);
  this.shell=this.ward.shell;this.ash=this.ward.ash;
  this.charm=new FoldedSigil(this.root);this.brand=this.charm.brand;
  this.ember=new EmberFX(this.root,.72);
  this.pennants=new T.InstancedMesh(new T.CylinderGeometry(.04,.07,2.6,6),new T.MeshStandardMaterial({color:0x554338,roughness:.91}),8);
  const cloth=new T.InstancedMesh(new T.PlaneGeometry(.67,.34),new T.MeshStandardMaterial({color:0x724133,roughness:.87,side:T.DoubleSide}),8);
  const d=new T.Object3D();
  for(let i=0;i<8;i++){
   const x=i<4?21.8:40.9,z=594+(i%4)*2.65;
   const y=point(x,z,world).y;
   d.position.set(x,y+1.3,z);d.updateMatrix();this.pennants.setMatrixAt(i,d.matrix);
   d.position.set(x+.30,y+2.13,z);d.rotation.y=i%2*.19;d.updateMatrix();cloth.setMatrixAt(i,d.matrix);
  }
  this.pennants.castShadow=true;cloth.castShadow=true;
  this.relic=buildRemnants(this.center);
  this.glow.position.copy(this.impact);
  this.root.add(this.caster.root,this.pennants,cloth,this.glow,this.relic);this.root.visible=false;scene.add(this.root);
 }
 get state(){return {seized:this.seized,struck:this.struck,withdrawn:this.curtain>0,wind:this.windStep,shot:this.flight>0}}
 offer(){this.curtain=5;this.retry=0;this.flight=0;this.ward.lower();this.sound('parry',.1);this.notify('金光收了 · 近处按 Q 施火弹')}
 command(p:Player,beat:number){
   if(p.mode!=='ground')return false;
   if(beat===44&&!this.seized&&this.lane.distanceToSquared(p.position)<3.8**2){
    if(this.brand.position.distanceToSquared(p.position.clone().add(new T.Vector3(0,1.18,0)))>3.8**2){this.notify('灰芒还在外侧 · 等它掠近再按 F');return true;}
    this.seized=true;this.charm.catch();this.sound('parry',.19);this.notify('驱物术截下灰光 · 再按 F 收好剑符');
    return true;
   }
   if(beat===46&&!this.struck&&this.center.distanceToSquared(p.position)<3.8**2){
    if(this.curtain===0&&this.retry===0)this.offer();
    else this.notify(this.retry>0?'先稳住气息，再试着递回剑符':'趁金罩散去 · 按 Q');
    return true;
   }
   return false;
 }
 cast(p:Player,yaw:number,beat:number){
   if(beat<44||beat>46||p.mode!=='ground'||this.center.distanceToSquared(p.position)>19**2)return false;
   if(this.flight>0||this.cooldown>0)return true;
   if(this.struck){this.notify('金光已散 · 近前察看');return true;}
   this.cooldown=.45;
   this.shot.position.copy(p.position).add(new T.Vector3(0,1.18,0));
   const reach=this.test.copy(this.impact).sub(this.shot.position);
   const aim=this.direction.set(Math.sin(yaw),0,-Math.cos(yaw));
   if(reach.length()<5.2)aim.copy(reach).normalize();
   else if(aim.dot(reach.clone().normalize())>.80)aim.copy(reach).normalize();
   this.flight=.72;
   const protectedNow=beat<46||this.curtain<=0;
   this.ember.launch(this.shot.position,this.direction,(reach.length()-(protectedNow?1.47:.64))*.049);
   this.onKindle?.(Math.atan2(this.direction.x,-this.direction.z));this.sound('thunder',.25);
   return true;
 }
 update(dt:number,t:number,p:Player,beat:number,breezing:boolean){
  this.root.visible=beat>=43&&beat<=48;if(!this.root.visible)return;
  if(this.last!==beat){
   this.last=beat;this.prev.copy(p.position);this.at=0;this.cooldown=0;
   if(beat===46&&this.curtain<=0)this.retry=0;
  }
  this.at+=dt;this.cooldown=Math.max(0,this.cooldown-dt);this.retry=Math.max(0,this.retry-dt);
  if(beat===45&&breezing&&p.mode==='ground'&&this.center.distanceToSquared(p.position)<20**2){
   const d=Math.hypot(this.prev.x-p.position.x,this.prev.z-p.position.z);
   const closer=Math.hypot(this.prev.x-this.center.x,this.prev.z-this.center.z)-Math.hypot(p.position.x-this.center.x,p.position.z-this.center.z);
   if(d<.53&&closer>0)this.windStep=Math.min(4.5,this.windStep+closer);
  }
  this.prev.copy(p.position);
  const covered=beat<46||beat===46&&!this.struck&&this.curtain<=0;
  this.caster.root.visible=beat<=46&&!this.struck;
  this.caster.root.rotation.y=Math.atan2(p.position.x-this.center.x,p.position.z-this.center.z)+(covered?0:this.ward.turn);
  this.brand.visible=beat===44&&!this.seized;
  const shellLoop=(this.at/3.8)%1;
  this.brand.position.copy(this.impact).lerp(this.lane,smoothstep(shellLoop,.07,.51)*(1-smoothstep(shellLoop,.61,.97)));
  this.brand.position.y+=1.21+.45*Math.sin(this.at*2.1);
  this.brand.rotation.set(.32+t*2.1,t*4.8,.7+t*.5);
  this.charm.update(dt,t,beat===44,this.palm);
  this.relic.visible=beat===47;
  if(this.curtain>0){
   this.curtain=Math.max(0,this.curtain-dt);
   if(this.curtain===0&&!this.struck){this.retry=.50;this.notify('罩已重新合上，靠近按 F 可以再试');}
  }
  let contact:EmberContact|undefined;
  if(this.flight>0){
    this.flight=Math.max(0,this.flight-dt);
    const a=this.hand.copy(this.shot.position).sub(this.impact);
    this.shot.position.addScaledVector(this.direction,dt*16);
    const d=this.test.copy(this.shot.position).sub(this.impact).sub(a);
    const frac=clamp(-a.dot(d)/Math.max(1e-7,d.lengthSq()),0,1);
    if(a.addScaledVector(d,frac).lengthSq()<(covered?1.47:.64)**2){
      this.flight=0;contact=this.ward.touch(this.shot.position,this.direction,covered);
      if(beat===46&&!covered&&!this.struck){
       this.struck=true;this.curtain=0;this.at=0;this.sound('hit',.66);
       this.notify('火弹命中 · 金光散尽');
      }else{
       this.retry=.97;this.sound('guard',.35);this.notify('火弹被金光罩挡住了');
      }
    }
  }
  this.shot.visible=this.flight>0;
  this.ember.track(dt,this.shot.position,this.flight,this.palm,contact);
  this.ward.update(dt,t,covered,this.at,this.struck&&beat===46&&this.at<1.35,this.caster);
  this.caster.animateDetail(t,.15);
  this.glow.intensity=covered?.47+.42*(1-smoothstep(this.ward.sparkAge,.04,.39)):this.ash.visible?.91*(1-clamp(this.at/.619,0,1)):0;
 }
}
