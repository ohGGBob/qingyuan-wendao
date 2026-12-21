import * as T from 'three';
import type {MapMarker,Player} from '../types';
import type {CanonPlace} from '../world/CanonRegion';
import type {JiayuanDock} from '../world/JiaYuanDock';
import { CharacterSculptor } from '../character/CharacterSculptor';
import { SkeletonAnimator } from '../character/SkeletonAnimator';
import {distantActor} from '../character/NPCProxy';
import {portraits} from '../character/PortraitPerformance';

export const dockDeparture:CanonPlace={id:'charterDock',name:'五里沟 · 村外官道',actor:'前往岚州',x:-144,z:692};
export const dockFirstBeat=55;
export function arrivalPlaces(dock:JiayuanDock):CanonPlace[]{
 const turn=dock.markers.turn;
 const x=turn.x,z=turn.z;
 return [
   {id:'moorBoat',name:'嘉元城 · 旧河埠',actor:'踏上旧木埠',x,z},
   {id:'meetDockhands',name:'嘉元城 · 岸边',actor:'孙二狗',x:x-1.19,z:z-4.64},
   {id:'hearRivals',name:'嘉元城 · 岸边',actor:'黑熊',x:x+2.94,z:z-4.42}
 ];
}
export const dockDialogue=[
 '离家至今已三个月。先往东南陆行，到了岚州才换小舟，顺流十余日，终于抵达墨大夫信里的嘉元城。叫曲魂跟紧，先找处落脚。',
 '远处是乡鲁大运河，脚下却只几排旧木板。方才靠岸，船夫提醒过：到了这一带，行李再少也要雇本埠的脚夫。初来乍到，不必为几文钱跟人起争执。',
 '孙二狗收回目光，看向另一座竹棚。四平帮昨日接过活，今天轮到铁拳会。两边虽不对付，对着客商仍守着约定。',
 '黑熊招了招手，一名脚夫朝曲魂的包袱走去。韩立只说先找客栈，没提墨家，也没说包袱里是什么。'
];
export const dockButtons=['与曲魂同舟入嘉元','上岸看看','听一听岸边动静','把两拨人记下'];

export class JiaYuanArrival{
 private seen=[false,false];
 private readonly links:T.Vector3[];
 private readonly escort=new CharacterSculptor('coveredPorter');
 private readonly stepper:SkeletonAnimator;
 private readonly escortRoute:T.Vector3[];
 private readonly extras:{mesh:T.Mesh;turn:number;side:number}[]=[];
 private readonly d=new T.Vector3();
 private readonly v=new T.Vector3();
 private target=1;
 private t=0;
 private gait:Player|null=null;
 constructor(private dock:JiayuanDock,scene:T.Scene){
  this.links=[dock.markers.landing,dock.markers.turn];
  const {bow,landing,turn,shore}=dock.markers;
  const deck=bow.clone().add(new T.Vector3(-2.32,0,.76));
  deck.y=dock.ground(deck.x,deck.z,bow.y+.35);
  this.escortRoute=[deck,bow.clone(),landing.clone(),turn.clone(),shore.clone(),shore.clone().add(new T.Vector3(-2.85,0,-.5))];
  this.escortRoute.at(-1)!.y=dock.ground(this.escortRoute.at(-1)!.x,this.escortRoute.at(-1)!.z,shore.y+.35);
  this.escort.root.name='嘉元城 · 曲魂';
  this.escort.root.position.copy(deck);scene.add(this.escort.root);
  this.stepper=new SkeletonAnimator(this.escort,(x,z,y)=>dock.ground(x,z,y));
  const caps=[[-4.29,-.27,'traveller',-.47,.98],[-5.41,-.94,'broad',.54,1.02],[4.67,-.50,'broad',.65,1.06],[5.73,-1.02,'youth',-.34,.96]] as const;
  for(const [dx,dz,role,turn,scale] of caps){
   const mesh=distantActor(role,portraits[role]),x=shore.x+dx,z=shore.z+dz;
   mesh.position.set(x,dock.ground(x,z,shore.y+.23),z);mesh.scale.setScalar(scale);
   mesh.name=dx<0?'四平帮 · 候活的脚夫':'铁拳会 · 候活的脚夫';
   mesh.rotation.y=(dx<0?-.68:.68)+Math.PI+turn;
   this.extras.push({mesh,turn,side:Math.sign(dx)});scene.add(mesh);
  }
 }
 guardPost(beat:number,alley?:T.Vector3){
  if(beat>=60&&beat<=62)return alley;
  if(beat<63)return undefined;
  const lane=this.dock.markers.lane;
  const x=lane.x-1.15,z=lane.z+5.76;
  return new T.Vector3(x,this.dock.ground(x,z,lane.y+.32),z);
 }
 get bodyguard(){return this.escort}
 get landingCount(){return Number(this.seen[0])+Number(this.seen[1])}
 restoreLanding(progress:number,here?:T.Vector3){
   this.seen=[progress>=1,progress>=2];
   // Restore his nearby role on return without replaying the crossing or
   // moving the player at all.
   if(progress>0){this.target=progress+1;this.escort.root.position.copy(here??this.escortRoute[this.target-1]);if(here)this.target=this.escortRoute.length;}
 }
 update(p:Player,beat:number,dt:number,stopGait=false,anchor?:T.Vector3){
   this.t+=dt;
   // Mood only: the groups turn toward a new arrival without crowding the
   // narrow boards. These silhouettes never intercept interaction or paths.
   for(const [j,{mesh,turn,side}] of this.extras.entries()){
    mesh.visible=beat<59||j%2===1;
    const watching=beat<=58?T.MathUtils.smoothstep(this.t,.11+j*.08,.86+j*.12):0;
    const angle=Math.atan2(p.position.x-mesh.position.x,p.position.z-mesh.position.z);
    const rest=(side<0?-.68:.68)+turn;
    mesh.rotation.y=Math.PI+rest+watching*.83*Math.atan2(Math.sin(angle-rest),Math.cos(angle-rest))+.055*Math.sin(this.t*1.2+j);
   }
   const i=this.landingCount;
   if(beat===dockFirstBeat&&p.mode==='ground'&&i<this.links.length&&p.position.distanceToSquared(this.links[i])<1.62**2)this.seen[i]=true;
   const bow=this.dock.markers.bow,landing=this.dock.markers.landing,turn=this.dock.markers.turn;
   let allow=0;
   if(beat>dockFirstBeat)allow=5;
   else if(this.landingCount>=2&&p.position.z<turn.z-1.18)allow=3;
   else if(this.landingCount>=1&&p.position.z<landing.z-1.24)allow=2;
   else if(p.position.z<bow.z-1.62)allow=1;
   const q=this.escort.root.position;
   const post=this.guardPost(beat,anchor);
   const visitingAlley=!!post&&p.position.distanceToSquared(post)<22**2;
   const dest=visitingAlley?post:this.escortRoute[this.target];
   this.v.set(0,0,0);
   if(dest&&!stopGait&&(visitingAlley||this.target<=allow)){
    this.d.copy(dest).sub(q);this.d.y=0;const distance=this.d.length(),advance=dt*2.22;
    if(distance<=advance+1e-4){q.copy(dest);if(!visitingAlley)this.target++}
    else{
      this.d.multiplyScalar(1/distance);this.v.copy(this.d).multiplyScalar(2.22);
      q.addScaledVector(this.d,advance);
      q.y=this.dock.ground(q.x,q.z,Math.max(q.y,dest.y)+.25);
    }
   }
   if(stopGait)return;
   if(!this.gait)this.gait={...p,position:q,velocity:this.v};
   const gait=this.gait;const moving=this.v.lengthSq()>1e-5;
   gait.mode='ground';
   if(moving)gait.yaw=Math.atan2(this.v.x,-this.v.z);
   this.escort.root.rotation.y=Math.PI-gait.yaw;
   const distance=q.distanceTo(p.position);
   this.escort.animateDetail(this.t,.07,distance);
   if(distance<34)this.stepper.update(dt,gait,null,this.t,false);
 }
 get markers():MapMarker[]{
   const i=this.landingCount;
   if(i>=this.links.length)return [];
   const p=this.links[i];
   return [{id:'dock-walk-'+i,label:i===0?'船头跳板':'河埠转角',kind:'story',x:p.x,z:p.z}];
 }
}
