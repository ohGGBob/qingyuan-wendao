import {MathUtils,Vector3} from 'three';
import type {Player} from '../types';
import type {BodyObstacle} from '../engine/BodyContact';
import type {Physics} from '../engine/Physics';
import type {InputManager} from '../engine/InputManager';
import {HL_ROOM} from '../world/HuanglongLodge';

const {mat,landing,door,foot}=HL_ROOM;
type Pin=Readonly<{x:number;y:number;z:number}>;
const yard=(x:number,z:number):Pin=>({x,y:24,z});
const up=[yard(-15.14,23.97),foot,landing,door,mat] as const;
const back=[door,landing,foot,yard(-15.2,24.25),yard(-11.1,25.08),
 yard(-8,26),yard(-1.2,25.9),yard(0,25.2),yard(0,20.8)] as const;
const dist=(a:Pin,b:Pin)=>Math.hypot(b.x-a.x,b.z-a.z);
const v=(x:number,y:number,z:number)=>new Vector3(x,y,z);
const point=(a:Pin)=>v(a.x,a.y,a.z);
export const quietMat=point(mat);
export const councilSeat=point(back[back.length-1]);

/** Only the steering is assisted in this narrow stairwell. Forward effort
 * and stopping are player-controlled. Physics owns every capsule contact,
 * yaw and elevation sample. In particular, x/z over the ground floor must
 * never be interpreted as arrival at the same x/z upstairs. */
export class HuanglongStair {
 private readonly path;
 private n=0;
 get checkpoint(){return this.n}
 get finished(){return this.n===this.path.length}
 get stair(){return this.n===2}
 get room(){return this.returning?this.n<2:this.n>2}
 get remainingMark(){return this.path[Math.min(this.n,this.path.length-1)]}
 constructor(readonly returning:boolean){
  this.path=returning?back:up;
 }
 distance(a:Pin){
  if(this.finished)return 0;
  let length=dist(a,this.path[this.n]);
  for(let i=this.n+1;i<this.path.length;i++)length+=dist(this.path[i-1],this.path[i]);
  return length;
 }
 update(dt:number,p:Player,input:InputManager,physics:Physics,bodies:readonly BodyObstacle[]){
  if(!Number.isFinite(dt)||dt<=0||!(p.health>0)||p.mode!=='ground')return;
  if(this.finished){p.velocity.set(0,0,0);return}
  const [strafe,forward]=input.axes();
  const push=forward>.14?MathUtils.clamp(forward,0,1):0;
  const stick=Math.atan2(strafe,forward),power=Math.max(.01,Math.min(1,Math.hypot(strafe,forward)));
  const speed=this.stair?1.87:this.room?1.98:this.returning?3.34:2.38;
  const a=p.position;
  for(let remaining=Math.min(.08,dt);remaining>1e-7;){
   const h=Math.min(remaining,1/60),target=this.path[this.n];
   const gap=dist(a,target),heading=Math.atan2(target.x-a.x,a.z-target.z);
   // Suppress shift sprints and lateral swipes without replacing InputManager
   // or moving the capsule ourselves. Brake into corners to avoid wall clips.
   const turn=this.n===this.path.length-1;
   const wanted=Math.min(speed,Math.max(.31,gap*(turn?6.1:10)))*push;
   const full=(input.shift&&p.stamina>3?9.8:6.75)*power;
   physics.rehearsalDrag=wanted/full;
   physics.update(h,p,input,heading-stick,0,push?heading:p.yaw,bodies);
   if(p.mode!=='ground')return;
   if(dist(a,target)<(turn?.064:.14)&&Math.abs(a.y-target.y)<.14){
    this.n++;
    if(this.finished){p.velocity.set(0,0,0);break}
   }
   remaining-=h;
  }
 }
}

// Three shots give the door, stairs and upstairs landing independent axes.
// Reduced motion uses a stationary angle per leg, not a tracking camera.
export function stairView(route:HuanglongStair,p:Vector3,aspect:number,reduced:boolean){
 const portrait=aspect<.75;
 const shot=(name:string,eye:Vector3,focus:Vector3,fov:number)=>
  ({eye,focus,fov,shot:'huanglong-stair-'+name,blend:1,allowReduced:true});
 const follow=(name:string,eye:Vector3)=>shot(name,eye,p.clone().add(v(0,1.18,0)),portrait?57:49);
 const x=p.x,y=p.y,z=p.z;
 if(!route.returning){
  if(route.stair)return reduced?shot('rise',v(-20.7,29.90,33.47),v(-20.7,26.88,29.91),57):
    follow('rise',v(-20.7,y+2.18,Math.max(22.64,z-2.48)));
  if(route.room)return reduced?shot('door',v(-12.1,29,31.86),v(-18.9,28.7,32),57):
    follow('door',v(x-2.72,29.13,32));
  return reduced?shot('foot',v(-8.2,26.23,24.42),v(-16.1,25.14,24.4),portrait?80:57):
    follow('foot',v(x+2.8,26.16,Math.max(22.62,z-2.65)));
 }
 if(route.room)return reduced?shot('out',v(-12.1,29,31.86),v(-18.9,28.7,32),57):
   follow('out',v(x+2.72,29.13,32));
 if(route.stair)return reduced?shot('down',v(-20.7,29.90,33.47),v(-20.7,26.88,29.91),57):
   follow('down',v(-20.7,y+2.70,Math.min(33.43,z+2.49)));
 if(route.checkpoint<6)return reduced?shot('court',v(-25.5,26.65,23.77),v(-14.6,25.18,24.8),57):
   follow('court',v(x-2.8,26.16,Math.max(22.62,z-2.65)));
 if(route.checkpoint<8)return reduced?shot('turn',v(-12.22,26.34,25.56),v(-4.54,25.18,26.02),57):
   follow('turn',v(x-3.2,26.1,26.13));
 return reduced?shot('hall',v(0,26.52,29.14),v(0,25.10,22.61),57):
   follow('hall',v(x,26.36,z+3.33));
}
