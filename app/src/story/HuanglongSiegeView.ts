import * as T from 'three';
import type {Counter} from './HuanglongLightningRules';

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const {smootherstep:s,lerp}=T.MathUtils;
// Scenic coordinates, not a one-to-one conversion of the original distances.
export const siegeSet={
 ku:v(-1.95,50.54,-63.63), wen:v(6.63,50.41,-64.93),
 rider:v(3.049,52.007,-65.443),
 han:v(-2.42,24,5.18), inward:v(-1.31,24,9.07),
 ma:v(-.96,42.06,20.96), lu:v(1.22,42.02,20.54), guest:v(-.09,42.04,23.14),
 green:[v(-8.6,37.4,7.9),v(-10.3,40.8,16.0),v(-3.7,42.84,25.3),v(-.09,42.04,23.14)],
} as const;

export type SiegeAnchors=Readonly<{hero:T.Vector3;outbound:T.Vector3;rider:T.Vector3}>;

export function siegeView({stage,page,elapsed:t}:Counter,aspect:number,reduced:boolean,p:SiegeAnchors,recalling=false){
 const w=Number.isFinite(aspect)?Math.max(.3,aspect):1.6,n=1-s(w,.45,1.62);
 const shot=(style:string,eye:T.Vector3,focus:T.Vector3,fov:number,minAspect=.41)=>
  ({eye,focus,fov:360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,minAspect/w)),
    shot:'huanglong-siege-'+style,allowReduced:true,blend:1});
 const u=reduced?0:s(t,.33,1.40);
 const {ku,wen,ma,lu,guest}=siegeSet;
 const shift=(a:T.Vector3,x:number,y:number,z:number)=>v(a.x+x,a.y+y,a.z+z);
 if(stage==='siegeTalk'){
  if(page===0){
   // A wide flank reveals the outside power balance without exposing
   // anyone's position in the sealed mist.
   return shot('council-away',v(-6.2-3*n,54.48+2.3*n,-54.1+4.6*n),
    v(2.18,50.12,-64.98),53+25*n,.50);
  }
  if(page===1)return shot('vanguard',shift(ku,.72+.36*n,1.34-.12*u,2.92+.40*n),
    shift(ku,.01,1.24,-.02),41+16*n,.46);
  if(page===2)return shot('rider',shift(p.rider,5.751+.33*n,2.873+.06*n,7.663-.32*n),
    shift(p.rider,.591,-.437,1.393),46+22*n,.47);
  return shot('muster',v(-4.9-1.46*n,60.81+1.45*n,-83.32-3.91*n),
   v(-1.37,50.36,-65.03),46+25*n,.52);
 }
 if(stage==='siegeHear'){
  const au=shift(p.hero,0,1.24,0);
  if(page===0){
   if(recalling)return shot('sword-recall',shift(p.hero,2.30-.47*n,1.89+.31*n,3.34+.39*n),
    shift(p.hero,-.65-.07*n,1.35,.03),46+13*n,.54);
   // Avoid the off-camera fallen lawman. The cut is about what Han finds
   // missing in the new bag, not about killing another target.
   return shot('pouch',shift(p.hero,1.01+.38*n,1.73,2.17+.49*n),shift(p.hero,-.03,1.20,.02),48+12*n,.53);
  }
  if(page===1){
   const eye=shift(p.hero,2.6+1.45*n,2.65+.65*n,5.10+2.1*n);
   return shot('listen',eye,shift(p.hero,.21,1.28,-2.08),52+24*n,.54);
  }
  const travel=reduced?siegeSet.han:p.hero;
  return shot('toward-heart',shift(travel,-2.38-.88*n,2.45+.6*n,-3.82-1.25*n),
   shift(travel,-.11,1.17,reduced?2.36:1.40),49+22*n,.52);
 }
 if(stage==='siegePlan'){
  const center=ma.clone().lerp(lu,.5);
  if(page===0||page===2){
   const wide=page===0;
   return shot(wide?'after-flag':'how-to-hold',shift(center,wide?.60:1.04,wide?3.65+1.2*n:1.78,
     5.55+3.43*n),shift(center,0,wide?-.23:.89,wide?-.51:.10),45+27*n,.6);
  }
  if(page===1){
   // Match on the elder's turn, not a cut to the animal's outline. The
   // silhouette and its coordinates belong only to the spectator view.
   return shot('ma-listens',shift(ma,-.83-.19*n,1.36,2.28+.58*n),shift(ma,-.07,1.37,.06),39+15*n,.43);
  }
  if(page===3&&t<2.22){
   return shot('green-in-mist',v(-3.04-1.91*n,45.21+2*n,29.64+5*n),
    v(lerp(-4.33,-1.42,u),39.4+.15*u,lerp(16.76,21.33,u)),53+32*n,.62);
  }
  const group=center.clone().lerp(guest,.44);
  return shot('three-agree',shift(group,2.53+1.02*n,1.88,4.73+2.65*n),
   shift(group,-.11,1.06,.05),47+22*n,.6);
 }
 return undefined;
}
