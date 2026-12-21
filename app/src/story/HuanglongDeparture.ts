import * as T from 'three';
import type {HuanglongSite} from './HuanglongRules';

type Pin=[number,number];
const {PI}=Math;
const {smoothstep:s}=T.MathUtils;
const point=([x,z]:Pin)=>new T.Vector3(x,0,z);

/** Stage blocking for the west stair, not chapter distances. The arc at
 * each corner is inscribed in the corridor; no spline overshoot at the
 * narrow gap between the ward post and the west watchtower. */
function track(pins:Pin[]){
 const path=new T.CurvePath<T.Vector3>();
 let a=point(pins[0]);
 for(let i=1;i<pins.length-1;i++){
  const prev=point(pins[i-1]),p=point(pins[i]),next=point(pins[i+1]);
  const cut=Math.min(.48,p.distanceTo(prev)*.22,p.distanceTo(next)*.22);
  const b=p.clone().addScaledVector(prev.sub(p).normalize(),cut);
  const c=p.clone().addScaledVector(next.sub(p).normalize(),cut);
  path.add(new T.LineCurve3(a,b));
  path.add(new T.QuadraticBezierCurve3(b,p,c));
  a=c;
 }
 path.add(new T.LineCurve3(a,point(pins.at(-1)!)));
 return path;
}
const west:Pin[]=[[-3.5,8],[-4,1],[-5.2,.30],[-8.14,.30],[-8.14,-4.92],[-11,-4.92]];
const routes=[
 {role:5,wait:.18,face:Math.PI-.35,track:track([[-1.47,22.30],[-3.67,20.94],[-3.67,17.23],[-3.32,15.3],[-2.30,13.8],...west])},
 {role:1,wait:2.82,face:1.08,track:track([[-2.3,17.20],[-2.3,13.8],...west])},
 {role:2,wait:2.16,face:-1.08,track:track([[2.3,17.20],[2.71,14.94],[2.26,13.42],[-2.51,12.46],...west])},
];
export const westCover=point(west.at(-1)!);

/** A three-person file. Ma goes first; the opposite twin starts to cross
 * while the near twin turns. Tangents drive feet as well as the camera. */
export function departurePose(index:number,time:number){
 const info=routes[index];
 const t=Math.max(0,time-info.wait),accel=.52,speed=3.56;
 const length=info.track.getLength();
 const distance=Math.min(length,speed*(t>=accel?t-.5*accel:.5*t*t/accel));
 const at=(d:number)=>info.track.getPoint(T.MathUtils.clamp(d/length,0,1));
 const pos=at(distance),tangent=at(distance+.33).sub(at(distance-.19));
 const angle=Math.atan2(tangent.x,tangent.z);
 const turn=Math.atan2(Math.sin(angle-info.face),Math.cos(angle-info.face));
 const front=info.face+turn*s(time,info.wait-.17,info.wait+.42);
 const stride=s(t,0,accel);
 return {role:info.role,pos,front,stride,distance,length,done:distance===length,
  phase:distance*PI*2/(1.18*9.15)+.34*index};
}
export function departureView(elapsed:number,aspect:number,marks:HuanglongSite,reduced:boolean){
 const small=1-s(aspect,.78,1.32),origin=marks.gate;
 const mix=(wide:number,tall:number)=>T.MathUtils.lerp(wide,tall,small);
 const lens=(shot:string,x:number,y:number,z:number,tx:number,ty:number,tz:number,fov:number)=>({
  eye:origin.clone().add(new T.Vector3(x,y,z)),focus:origin.clone().add(new T.Vector3(tx,ty,tz)),
  shot:'huanglong-outbound-'+shot,blend:1,allowReduced:true,fov,
 });
 const start=reduced?0:s(elapsed,0,3.6);
 // Pull back along the colonnade on portrait devices. The far twin
 // needs a wider approach; do not widen the original landscape shot.
 if(elapsed<3.6)return lens('hall',mix(-.27,-1.14),3.05,mix(26.96-.73*start,30.46-.63*start),
  mix(-1.43,-1.29),1.28,18.23-start*2.42,mix(48,70));
 const travel=reduced?.55:s(elapsed,3.6,6.08);
 if(elapsed<6.08)return lens('stair',mix(.19,-5.13),mix(1.96,2.34),mix(1.44-2.92*travel,-.65-1.87*travel),
  mix(-2.9-.39*travel,-.66-3.05*travel),mix(1.04,1.02),mix(12.45-7.58*travel,12.45-5.58*travel),mix(35,54));
 const end=reduced?.55:s(elapsed,6.08,10.16);
 return lens('gate',mix(.92,-.4),mix(3.1,3.18),mix(8.54,12.88),
  mix(-4.43-3.76*end,-5.68-1.58*end),mix(1.04,.43),1.27-3.15*end,mix(41,58));
}
