import * as T from 'three';
import type {PursuitControl,PursuitTime} from './HuanglongPursuitRules';
const {smootherstep:s}=T.MathUtils;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

export function gatheredSpine(h:T.Vector3,w:T.Vector3){
 const towards=w.clone().sub(h).setY(0).normalize();
 if(towards.lengthSq()<.9)towards.set(1,0,0);
 const axis=V().crossVectors(towards,V(0,1,0)).multiplyScalar(.93)
  .addScaledVector(towards,.25).add(V(0,.20,0)).normalize();
 return {anchor:h.clone().addScaledVector(towards,1.94).add(V(0,2.67,0)),axis,towards};
}
// The live cursor controls different spatial channels. The legal release in
// each prior stage, not an elapsed timer, is what starts its successor held.
export function returnMotion(q:PursuitTime,c:PursuitControl){
 const {stage,elapsed:t}=q;
 // Visual travel must finish by the inner edge of the existing .30
 // positional release window, not demand that a touch reach the clamp.
 const positive=s(c.x,0,1.59),negative=s(-c.x,0,1.59);
 switch(stage){
  case 'lotusFragrance':return {lift:positive,guide:0,pull:0,fold:0};
  case 'lotusAmber':return {lift:1,guide:0,pull:0,fold:0};
  case 'lotusEcho':return {lift:1,guide:positive,pull:0,fold:0};
  case 'lotusCall':return {lift:1,guide:1,pull:negative,fold:0};
  case 'lotusWeld':return {lift:1,guide:1,pull:1,fold:s(t,.12,1.88)};
  case 'lotusAbsent':case 'lotusColdHands':case 'lotusBindBreath':case 'lotusVioletBird':return {lift:1,guide:1,pull:1,fold:1};
  default:return {lift:0,guide:0,pull:0,fold:0};
 }
}
