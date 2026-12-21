import * as T from 'three';
import type {Player} from '../types';
import type {WardInterior,InteriorMark} from '../world/harbor/WardInterior';
import type {CanonPlace} from '../world/CanonRegion';
import type {GardenWay} from './CanonReturn';
import {CharacterSculptor} from '../character/CharacterSculptor';

export const innerFirstBeat=71;
export const wardStreetAfterBeat=87;
export function innerPlaces(inner:WardInterior):CanonPlace[]{
 const point=(key:InteriorMark,id:CanonPlace['id'],name:string,actor:string):CanonPlace=>{
  const {x,y,z}=inner.markers[key];return {id,name,actor,x,y,z};
 };
 return [
   point('herbs','noticeMedicinalBeds','墨府 · 墙内药园','辨一辨药香'),
   point('listen','reachShadow','墨府 · 二层暗廊','靠近亮窗'),
   point('listen','listenAtLattice','墨府 · 窗外阴影','静听屋里说话')
 ];
}
export const innerDialogue=[
 '药圃的气息混在夜花里。韩立认得几味药，却没料到墨府里也有人懂这些。灯还在亮：过池桥直接去，或顺西边月洞门绕；不必去惊动守夜的人。',
 '亮窗在楼上。韩立停在外墙暗处，等步声过去再听。窗纸后亮着灯，这一段只到廊外，不打开屋门。',
 '屋里母女谈的是惊蛟会的暗舵。上月汇上来的钱少了许多，严夫人也说难以直接动五娘手里的人。韩立原先只想找暖阳宝玉，听完才知道，墨府没有看上去那样齐心。'
] as const;
export const innerButtons=['循灯往小楼','屏息听一听','记住暗舵的事'] as const;

export class MoGardenVisit{
 private readonly sentries:CharacterSculptor[];
 private heard=0;
 private route:GardenWay='未记';
 private close=false;
 private readonly bearing=new T.Vector3();
 private readonly root=new T.Group();
 constructor(private readonly inner:WardInterior,scene:T.Scene,private readonly sound:(k:string,v:number)=>void){
  this.root.name='墨府 · 院夜巡影';
  this.sentries=[0,2,4,6,8].map(i=>{
   const body=new CharacterSculptor(i%4===0?'traveller':'broad');
   body.root.position.copy(inner.guardSlots[i]);body.root.rotation.y=(i-3)*.37;
   body.root.name='内园守夜 '+i;this.root.add(body.root);return body;
  });
  scene.add(this.root);
 }
 get ready(){return this.heard>=1.28}
 get approach(){return this.route}
 restore(route:GardenWay){this.route=route;}
 get state(){return {heard:this.heard,ready:this.ready,route:this.route,close:this.close}}
 update(beat:number,dt:number,time:number,p:Player){
  const m=this.inner.markers;
  for(const [i,body] of this.sentries.entries())body.animateDetail(time+i*.73,.04,p.position.distanceTo(body.root.position)+10);
  if((beat===72||beat===73)&&this.route==='未记'&&p.mode==='ground'){
   for(const [name,at] of [['池桥',m.bridge],['西侧月洞门',m.arch],['沿岸凉亭',m.pavilion]] as const){
    if(at.distanceToSquared(p.position)<2.05**2){this.route=name;break;}
   }
  }
  if(beat!==73){this.heard=0;this.close=false;return;}
  this.bearing.copy(p.position).sub(m.listen);
  this.close=p.mode==='ground'&&Math.abs(this.bearing.y)<.24&&this.bearing.lengthSq()<2.12**2&&p.velocity.lengthSq()<.18;
  if(this.close){
   if(this.heard===0)this.sound('ledger-hush',.16);
   this.heard=Math.min(1.28,this.heard+Math.min(.1,dt));
  }else if(!this.ready)this.heard=0;
 }
}
