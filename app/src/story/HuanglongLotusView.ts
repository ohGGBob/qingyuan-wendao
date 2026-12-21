import * as T from 'three';

const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const {smootherstep:s}=T.MathUtils;
type Frame={stage:string;page:number;elapsed:number};
export type LotusViewProps=Readonly<{
 hero:T.Vector3;woman:T.Vector3;wind:T.Vector3;palm:T.Vector3;
 pearl:T.Vector3;oldVeil:T.Vector3;peakTop:T.Vector3;insects:T.Vector3;
}>;
const finite=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);
/** Authored Rw-739/740 coverage. Eased movements are disabled by the
 * reduced-motion preference; selection of a new shot is still explicit. */
export function lotusView(q:Frame,aspect:number,reduced:boolean,p:LotusViewProps){
 const a=Number.isFinite(aspect)?Math.max(.31,aspect):1.6,n=1-s(a,.52,1.4);
 const {stage,page,elapsed:t}=q,u=reduced?0:s(t,.12,1.20);
 const by=(id:string,eye:T.Vector3,focus:T.Vector3,fov:number,min=.48)=>
  ({eye,focus,fov:360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,min/a)),
    shot:'huanglong-lotus-'+id,allowReduced:true,blend:1});
 const w=p.woman,h=p.hero;
 const front=w.clone().sub(h).setY(0).normalize(),side=new T.Vector3().crossVectors(front,V(0,1,0));
 const airy=(he:number,di:number,lat:number)=>h.clone().addScaledVector(front,di).addScaledVector(side,lat).add(V(0,he,0));
 if(stage==='lotusEntry'){
  if(page===0){
   const point=finite(p.pearl)?p.pearl.clone().lerp(w.clone().add(V(0,1.1,0)),.27):w.clone().add(V(0,1.24,0));
   return by('bead-release',w.clone().add(V(4.45+1.02*n,2.92+.57*n,4.80+2.49*n)),
    point.lerp(h.clone().add(V(0,2.0,0)),.27+.12*u-.047*n),46+25*n,.55);
  }
  if(page===1){
   return by('insect-cloud',V(-9.84+1.35*n,42.31+.80*n,-9.24+2.63*n),
    V(-16.01,35.22,-21.66),61+22*n,.46);
  }
  // Rain notes say only what these two carried, not that either crafted the lotus.
  return by('ribbon-and-ding',w.clone().add(V(3.45+.87*n,2.02+.53*n,2.33+1.0*n)),
   w.clone().add(V(.12,1.26,.13)),40+19*n,.50);
 }
 if(stage==='lotusLead')return by('white-petal',w.clone().add(V(5.83+2.1*n,3.23+.94*n,4.41+1.34*n)),
  p.oldVeil.clone().add(V(0,.57,0)),48+25*n,.55);
 if(stage==='lotusAim'||stage==='lotusAimPeak'){
  const middle=h.clone().lerp(p.oldVeil,.60).add(V(0,1.10,0));
  return by(stage==='lotusAim'?'sight-line':'aim-peak',airy(3.83+1.03*n,-7.24-2.11*n,1.33),
   middle,52+19*n,.53);
 }
 if(stage==='lotusCut'){
  if(t<.42){
   const where=finite(p.palm)?p.palm.clone().lerp(h.clone().add(V(0,1.40,0)),.41):h.clone().add(V(0,1.40,0));
   return by('right-arm',airy(2.32+.72*n,1.75,3.03+.88*n),where,41+18*n,.52);
  }
  // The sightline and wrist have already established the two fighters.
  // Remain on the same side for the catch, framing the blade between the
  // viewer and Le, with the living flower above her and feet above the HUD.
  const close=reduced?+(t>=.67):s(t,.53,.75),mix=T.MathUtils.lerp;
  const eye=airy(4.62+1.15*n,-4.4-1.95*n,7.44+1.06*n)
   .lerp(V(-14.85+.30*n,35.62+.13*n,-27.15-.08*n),close);
  const contactFocus=p.oldVeil.clone().add(V(.72,.10,.35));
  const aim=h.clone().lerp(p.oldVeil,.70).add(V(0,.75,0)).lerp(contactFocus,close);
  // Use extra horizontal clearance only as the screen becomes unusually
  // narrow. A permanent wide lens on portrait reduced Le to a thumbnail.
  return by('crescent-enters',eye,aim,mix(48+35*n,38.5+13.5*n,close),mix(.56,.445,close));
 }
 if(t<.64){
  const shot=finite(p.palm)?p.palm.clone().lerp(h.clone().add(V(0,1.28,0)),.42):h.clone().add(V(0,1.28,0));
  return by('true-peak-palm',airy(2.02+.43*n,1.52,2.87+.48*n),shot,43+16*n,.51);
 }
 if(t<1.46){
  const f=reduced?1:s(t,.64,1.38),mix=T.MathUtils.lerp;
  return by('peak-rises',V(mix(-3.35,-1.6,f)+1.42*n,mix(37.8,44.75,f)+.45*n,mix(-11.8,2.1,f)+1.9*n),
   V(mix(-15.72,-20.68,f),mix(33.12,43.96,f),mix(-20.28,-22.95,f)),mix(58.8,70.5,f)+16*n,.43);
 }
 if(t<2.14)return by('peak-and-wind',V(-1.6+1.42*n,44.75+.45*n,2.1+1.9*n),
  V(-20.68,43.74,-22.95),69.3+16*n,.43);
 // The establishing shot showed the height. Now keep the rock's lower
 // edge aligned with the old shadow on one side and Le's new visible
 // position on the other; do not track a moving target with the peak.
 const fall=reduced?0:s(t,2.18,2.88),ease=reduced?0:s(t,2.26,3.08);
 const first=reduced?0:(1-n)*(1-s(t,2.35,2.66));
 const eye=V(-15.85+.51*n,37.48+.35*n-.22*fall,-16.88-.34*n).lerp(V(-16.7,34.92,-15.8),first);
 const focus=V(-22.26,36.20-1.59*fall,-22.04).lerp(V(-22.42,33.76,-21.81),first);
 return by('peak-base-two-places',eye,focus,62+30*n-6*ease-13*first,.55);
}
