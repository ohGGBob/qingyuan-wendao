import * as T from 'three';
import {HL_ROUTE as r} from '../world/HuanglongLodge';
import type {HuanglongEscortStage} from '../combat/HuanglongEscortSense';

const {clamp,smoothstep:step}=T.MathUtils;
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);

// Positions in the compact mountain, not the measure of the book's roads.
// Do not use the audience's cast order as the order along the path.
type Pin=[number,number];
const track=(delay:number,speed:number,from:number,to:number,...points:Pin[])=>{
 const path=new T.CatmullRomCurve3(points.map(([x,z])=>v(x,0,z)),false,'centripetal');
 const length=path.getLength();
 // Constant-distance stride with a short takeoff and a mirrored brake.
 const ramp=.36,total=length/speed+ramp;
 const start=(seconds:number)=>speed*(seconds<ramp?seconds*seconds/(2*ramp):seconds-ramp*.5);
 return (clock:number)=>{
  const t=clamp(clock-delay,0,total),left=total-t;
  const d=t===total?length:t<total*.5?start(t):length-start(left);
  const u=clamp(d/length,0,1),pos=path.getPointAt(u);
  const tangent=path.getTangentAt(u);
  const blend=(a:number,b:number,k:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
  const heading=Math.atan2(tangent.x,tangent.z);
  const yaw=blend(blend(from,heading,step(t,0,ramp)),to,step(t,total-ramp-.2,total));
  return {pos,yaw,phase:2*Math.PI*d/(1.06*9.15),stride:step(t,0,ramp)*step(left,0,ramp),done:t===total};
 };
};

const z=r.fork.z;
// First file into the rear court. Li takes the outside lane; Chongxu
// crosses *after* her at the fork, Gu follows him rather than heading west.
// Both passages behind the paired hall columns are narrower than they look.
const guides={
 3:[
  track(.14,2.21,1.08,.9,[-2.3,19.2],[-2.32,22.58],[-2.23,z-.78],[-1.96,z-.39]),
  track(1.33,2.88,.9,1.48,[-1.96,z-.39],[-1.84,z+.64],[.15,z+.93],[3.64,z+.58],[6.93,z+.53]),
  track(0,2.42,1.48,Math.PI,[6.93,z+.53],[r.east.x,r.east.z+.48],[10.61,25.3],[r.other.x,r.other.z]),
 ],
 4:[
  track(0,2.53,-1.08,-1.9,[2.3,19.2],[2.62,22.04],[2.51,24.19],[1.67,z+.93],[1.12,z+1.27]),
  track(.05,2.61,-1.9,-1.5,[1.12,z+1.27],[-1.96,z+1.21],[-4.36,z+.67],[-6.74,z+.62]),
  track(.10,2.53,-1.5,1.92,[-6.74,z+.62],[r.west.x,r.west.z+.57],[-10.78,25.23],[-13.35,25.11],[r.lodge.x-.81,r.lodge.z+.49]),
 ],
 6:[
  track(.97,1.7,Math.PI+.35,.8,[1.47,22.30],[1.39,23.61],[1.47,z-.73]),
  track(1.88,2.24,.8,1.58,[1.47,z-.73],[3.32,z-.56],[5.84,z-.56]),
  track(.24,2.24,1.58,1.7,[5.84,z-.56],[r.east.x,r.east.z-.53],[10.36,24.32],[r.other.x-1.31,r.other.z-.4]),
 ],
} as const;
export type GuideIndex=keyof typeof guides;
export function escortGuide(i:GuideIndex,stage:HuanglongEscortStage,time:number){
 const leg=stage==='escort'?0:stage==='split'?1:2;
 const f=guides[i][leg](stage==='question'||stage==='recognized'?20:time);
 return {...f,mask:1<<(i===3?0:i===4?1:2)};
}

export const lodgeLines=[
 ['李姓女修','韩前辈请看。平日里，低阶弟子不能到这边来，楼里最是清静。','听她说'],
 ['李姓女修','还有一事……我许久没见到聂盈师姐了，她可平安？','问起聂盈'],
 ['韩立','听你这么称呼，想来你们交情不浅？','细听来由'],
 ['李姓女修','若不是当年聂师姐引荐，我也拜不进化刀坞。','端详眉眼'],
] as const;

// Shot positions are tied to the two actual actors, not the centre of
// the door. The player may stop at any point inside the conversation arc.
export function escortView(stage:HuanglongEscortStage,aspect:number,player:T.Vector3,
  guide:T.Vector3,elapsed:number,page:number,reduced:boolean){
 const compact=1-step(aspect,.57,1.32);
 const shot=(tag:string,eye:T.Vector3,focus:T.Vector3,fov:number)=>
   ({eye,focus,fov,shot:'huanglong-escort-'+tag,blend:1,allowReduced:true});
 if(stage==='split'){
  // Reverse toward the hall rather than staring into the blank rear wall.
  // The first angle holds the crossing; a second, lower angle picks up
  // the westbound guide. The reduced-motion version is one locked frame.
  if(!reduced&&elapsed>2.83){
   const k=step(elapsed,2.83,4.94);
   return shot('west',v(-2.79-.88*k,player.y+1.87,30.28-.51*k),
    v(-5.59-1.08*k,player.y+1.16,z+.54),43+24*compact);
  }
  const x=reduced?0:-.95+1.52*step(elapsed,.17,2.8);
  const eye=v(x,player.y+2.52,31.31);
  return shot('fork',eye,v(.09,player.y+1.18,z-.72),55+44*compact);
 }
 if(stage==='lodge'){
  // The ordinary right-shoulder offset parks the camera behind the
  // eastern pillar. Move the walking lens to the inside of the lane.
  const bend=step(-player.x,9.45,13.56);
  const eye=player.clone().add(v(3.76,2.12,0));
  eye.z=T.MathUtils.lerp(Math.max(25.70,player.z+1.62),Math.max(22.68,player.z-1.55),bend);
  const focus=player.clone().add(v(-.64,1.04,0));
  return shot('follow',eye,focus,48+13*compact);
 }
 const d=guide.clone().sub(player).setY(0).normalize();
 if(stage==='recognized'||page===2){
  const focus=player.clone().add(v(0,1.44,0));
  // Orbit the actual line of sight. A fixed position can get behind
  // the player or put the guide over the face at the edge of the trigger.
  const radius=Math.hypot(1.53+compact*.27,1.21+compact*.32);
  const eye=focus.clone().add(v((.76*d.x-.65*d.z)*radius,.13,(.76*d.z+.65*d.x)*radius));
  return shot('recognition',eye,focus,31+9*compact);
 }
 // The meeting arc is not a single mark. Keep the line joining
 // both speakers perpendicular to the lens even at the western edge.
 const mid=player.clone().lerp(guide,.5),distance=aspect<.75?3.66:2.91;
 const eye=mid.clone().add(v(-d.z*distance,1.61,d.x*distance));
 eye.x=Math.max(-17.42-2.55*step(eye.z,22.25,22.52),eye.x);
 const actual=Math.hypot(eye.x-mid.x,eye.z-mid.z);
 const extent=Math.hypot(player.x-guide.x,player.z-guide.z);
 const focus=mid.clone().add(v(0,1.2,0));
 const fov=clamp(2*T.MathUtils.radToDeg(Math.atan((.54*extent+.385)/Math.max(.22,aspect*actual)))+7,44,104);
 return shot(page===0?'porch':'news',eye,focus,fov);
}
