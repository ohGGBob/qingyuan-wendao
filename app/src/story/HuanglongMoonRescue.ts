import * as T from 'three';
import type {PursuitTime} from './HuanglongPursuitRules';
import {captureBasket,moonStand} from './HuanglongLanternCapture';
import {lampVisitor} from './HuanglongSuspendedLamp';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), up=v(0,1,0);
const {smootherstep:s,clamp}=T.MathUtils;
export const moonRescueKey='KeyX';
export const moonRescueAge=3.55, moonCatchAt=.35, moonVanishAt=1.01, moonLandAt=1.34, moonEdgeCut=1.43;
export const moonRescueStage=(s:string)=>s==='lotusMoonRescue'||s==='lotusMoonEdge';
export const rescueGripLength=3.01;

export function moonRescueMotion(q:PursuitTime,start:T.Vector3,w:T.Vector3){
 const act=q.stage==='lotusMoonEdge',t=q.elapsed,age=act?moonRescueAge:Math.min(t,moonRescueAge);
 const front=w.clone().sub(start).setY(0).normalize(),side=v().crossVectors(front,up);
 const rise=s(age,1.45,2.06),fall=s(age,2.07,3.09),split=s(age,2.61,3.17),seize=s(age,2.46,3.19);
 const ma=lampVisitor({...q,stage:'lotusFogGuest',elapsed:1.56},start,w);
 ma.addScaledVector(front,-.37*s(age,.05,.39)).addScaledVector(side,.14*s(age,.01,.44));
 ma.addScaledVector(side,1.28*s(age,.88,1.33)).addScaledVector(up,.48*s(age,.93,1.33));
 const moon=moonStand(w).addScaledVector(side,1.19*rise+.32*fall)
   .addScaledVector(front,.48*rise-.23*fall).addScaledVector(up,1.04*rise-1.12*fall);
 const seenMoon=moonStand(w).addScaledVector(side,1.51).addScaledVector(front,.25).addScaledVector(up,-.08);
 const face=start.clone().sub(seenMoon).setY(0).normalize(),right=v().crossVectors(face,up);
 const initial=moonStand(w), departure=captureBasket(w).add(moon.clone().sub(initial));
 const farHand=captureBasket(w).lerp(start,.34).addScaledVector(up,1.06).addScaledVector(side,.37);
 const basket=departure.lerp(farHand,seize);basket.y+=Math.sin(Math.PI*seize)*.24;
 // One hand breaks from the other: the lamp follows the seized basket,
 // not the rescue arm or the player's inventory.
 const lamp=basket.clone().add(v(0,.092,0));
 const netOrigin=w.clone().addScaledVector(up,3.19);
 const silverFrom=w.clone().addScaledVector(front,3.10).addScaledVector(side,2.52).addScaledVector(up,3.96);
 const netPull=s(age,1.64,2.08);
 const firstHand=silverFrom.clone().lerp(netOrigin,s(age,1.10,1.68)).lerp(farHand.clone().add(v(.10,.43,.04)),split);
 const secondHand=firstHand.clone().lerp(seenMoon.clone().addScaledVector(up,1.66).addScaledVector(face,-.26),split);
 if(act)secondHand.addScaledVector(up,-.81*s(t,moonVanishAt+.14,moonEdgeCut-.012));
 const arrived=act&&t>=moonLandAt,reached=act&&t>=moonCatchAt;
 const edge=w.clone().addScaledVector(side,9.16).addScaledVector(front,-7.62).addScaledVector(up,1.13);
 if(arrived)moon.copy(edge).addScaledVector(up,-.13*s(t,moonLandAt,moonLandAt+.31));
 const behind=moon.clone().addScaledVector(face,-.307).addScaledVector(right,.303).addScaledVector(up,-.066);
 const hero=reached?behind:start.clone();
 const forward=reached?face:moon.clone().sub(start);
 const yaw=Math.atan2(forward.x,-forward.z);
 const waist=moon.clone().addScaledVector(up,.968).addScaledVector(right,.112).addScaledVector(face,-.022);
 const grip=hero.clone().addScaledVector(right,.37).addScaledVector(face,.238).addScaledVector(up,1.06);
 const blade=right.clone().multiplyScalar(.769).addScaledVector(face,.19).addScaledVector(up,.587).normalize();
 const gripWeight=reached?(arrived?1:s(t,moonCatchAt,moonCatchAt+.19)):0;
 return {act,t,age,front,side,ma,maVisible:!act&&age<1.40,moon,seenMoon,face,right,hero,yaw,waist,grip,blade,gripWeight,
  rise,fall,split,seize,basket,lamp,farHand,firstHand,secondHand,netOrigin,netPull,silverFrom,edge,
  reached,arrived,heroVisible:!act||t<.22||(reached&&t<moonVanishAt)||arrived,
  moonVisible:!act||t<moonVanishAt||arrived,catchVisible:reached&&t<moonVanishAt,
  missVisible:act&&t>=moonVanishAt+.19&&t<moonEdgeCut};
}

const facePoint=(p:T.Vector3,height=1.59)=>p.clone().addScaledVector(up,height);
export function moonRescueView(q:PursuitTime,aspect:number,reduced:boolean,start:T.Vector3,w:T.Vector3){
 const m=moonRescueMotion(q,start,w),a=Math.max(.28,aspect),warn=!m.act&&m.age<1.08,edge=m.act&&m.t>=moonEdgeCut;
 const arrival=m.act&&m.t>=moonCatchAt&&m.t<moonVanishAt;
 // Cut closer at the fog edge only. Keep the silver hand, alignment cursor and
 // missed grab on their authored shots, as well as all reduced-motion views.
 const portrait=edge&&!reduced?1-s(a,.49,.88):0;
 const prediction=(tip:boolean)=>m.grip.clone().addScaledVector(m.blade,rescueGripLength*(tip?1.64:-.18));
 const samples=warn?[facePoint(m.ma,1.46),facePoint(m.ma,.64),facePoint(m.moon,1.52),m.basket]:
   edge||arrival?[facePoint(m.hero),facePoint(m.moon,1.50),m.waist,m.grip,prediction(true),prediction(false)]:
   [facePoint(m.seenMoon,1.63),facePoint(m.moon,1.55),facePoint(m.moon,.55),m.basket,m.firstHand,m.secondHand];
 const f=(edge||arrival?m.face:m.front.clone().negate());
 // Move across the outside of Silver Moon, not across Han's outstretched
 // wing or the palm descending in front of her. Sword, hand and body keep
 // their physical trajectories; the same subjects are fitted below.
 const az=edge?-.38-.30*portrait:arrival?-.48:warn?.23:.16;
 const height=edge?-.065-.125*portrait:arrival?-.14:reduced?.10:.14;
 const from=f.clone().multiplyScalar(Math.cos(az)).addScaledVector(m.right,Math.sin(az)).addScaledVector(up,height).normalize();
 const right=v().crossVectors(up,from).normalize(),vertical=v().crossVectors(from,right).normalize();
 const extremes=(dir:T.Vector3)=>samples.map(p=>dir.dot(p));
 const mid=(nums:number[])=>(Math.min(...nums)+Math.max(...nums))*.5;
 const focus=v().addScaledVector(right,mid(extremes(right))).addScaledVector(vertical,mid(extremes(vertical)))
  .addScaledVector(from,mid(extremes(from)));
 // Head and grip stay above the lower control bank. Enough distance keeps
 // the giant sword's full silhouette on both portrait and landscape.
 const wideDistance=(edge||arrival?6.65:warn?4.55:6.30)+(1-s(a,.42,1.43))*(edge||arrival?2.9:2.6);
 if(portrait)focus.lerp(facePoint(m.moon,1.45),.13*portrait);
 const d=T.MathUtils.lerp(wideDistance,4.35,portrait);
 const eye=focus.clone().addScaledVector(from,d);
 let aperture=.22;
 for(const p of samples){
  const r=p.clone().sub(focus),depth=Math.max(1,d-r.dot(from));
  aperture=Math.max(aperture,Math.abs(r.dot(right))/(depth*a*(.79+.06*portrait)),Math.abs(r.dot(vertical))/(depth*.68));
 }
 if(portrait){
  // Both subjects are nearer than the outer sword tip. Truck the fitted camera
  // and target together to leave room for both wing tips without cutting the sword.
  const truck=right.clone().multiplyScalar(.74*portrait).addScaledVector(vertical,-.42*portrait);
  focus.add(truck);eye.add(truck);
 }
 const fov=T.MathUtils.radToDeg(2*Math.atan(aperture*1.18));
 // Before X, don't refit/recentre: the alignment rule unprojects a
 // horizontal cursor separation at the depth of this very point. Orbit the
 // old eye AND look-at about the reticle, transporting its camera triad
 // without roll. This preserves the target's NDC, clip depth, focal length
 // and world-distance test for every stick value and aspect.
 const pre=!m.act?s(m.age,2.44,3.09):(m.t<moonCatchAt?1:0);
 if(pre>0){
  const level=reduced?.10:.14, ang=T.MathUtils.lerp(.16,.15,pre);
  const ray=f.clone().multiplyScalar(Math.cos(ang)).addScaledVector(m.right,Math.sin(ang)).addScaledVector(up,T.MathUtils.lerp(level,.26,pre)).normalize();
  const rx=v().crossVectors(up,ray).normalize(),uy=v().crossVectors(ray,rx);
  const pivot=facePoint(m.moon,.99);
  const transport=(point:T.Vector3)=>{
   const q=point.clone().sub(pivot);
   point.copy(pivot).addScaledVector(rx,q.dot(right)).addScaledVector(uy,q.dot(vertical)).addScaledVector(ray,q.dot(from));
  };
  transport(eye);transport(focus);
 }
 return {eye,focus,fov,shot:edge?'huanglong-moon-fog-edge':arrival?'huanglong-moon-rescue-hold':warn?'huanglong-moon-warning':'huanglong-moon-silver-fork',
  blend:1,allowReduced:true,flightLens:true};
}
