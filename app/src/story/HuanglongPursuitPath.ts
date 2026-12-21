import {heldAtEdge,scholarStage,scholarView} from './HuanglongScholarReturn';
import {isClash} from './HuanglongLampClashRules';
import {moonRescueStage,moonRescueMotion,moonRescueView} from './HuanglongMoonRescue';
import {distantHan} from './HuanglongLampClashView';
import {clashPlace,clashView,clashLens} from './HuanglongLampClashView';
import * as T from 'three';
import {v} from './HuanglongPursuitArt';
import type {PursuitControl,PursuitTime} from './HuanglongPursuitRules';
import {isBell} from './HuanglongBellRules';
import {bellLens,bellView} from './HuanglongBellView';
import {lotusAnchors} from './HuanglongLotusAim';

const {smootherstep:s}=T.MathUtils;
const east=v(1,0,0);
const point=(a:T.Vector3,x=0,y=0,z=0)=>a.clone().add(v(x,y,z));
export const site={
 woman:lotusAnchors.wind,
 command:v(-14.78,32.03,-19.5),after:v(-12.82,32.14,-19.88),
 frozen:v(-14.51,34.73,-21.97),lift:v(-13.59,33.69,-21.94),
 edge:v(-12.12,33.12,-16.18),bank:v(-20.68,34.17,-26.33),arrival:v(-16.85,33.60,-24.85),
} as const;

export function placePursuit(q:PursuitTime,c:PursuitControl,start:T.Vector3,h:T.Vector3,w:T.Vector3,velocity:T.Vector3){
 const {stage,elapsed:t}=q,side=c.flank,west=site.woman;
 let aim=west;w.copy(west);h.copy(site.command);velocity.set(0,0,0);
 let visible=true,leVisible=true;
 if(stage==='lotusPursue'){
  h.copy(start).lerp(site.command,s(t,0,.45));h.z-=.18*c.x;
 }else if(stage==='lotusBlink'){
  h.z-=.342*(1-s(t,0,.32))+.23*c.x;
 }else if(stage==='lotusRecoil'){
  if(t<.29){h.z-=.43*side;visible=t<.17}
  else{
   const plunge=s(t,.36,.85),recoil=s(t,1.48,2.46);
   h.copy(west).add(v(2.55-.99*plunge,.1*(1-plunge),-side*(2.17-1.98*plunge)));
   h.lerp(site.after,recoil);h.y+=.83*Math.sin(Math.PI*recoil);
   h.z-=side*.36*Math.sin(Math.PI*recoil);
   if(plunge>0&&plunge<1)velocity.set(-2.4,-.3,2.9*side).multiplyScalar(Math.sin(plunge*Math.PI));
   if(recoil>0&&recoil<1)velocity.set(8,.36,0).multiplyScalar(Math.sin(recoil*Math.PI));
  }
 }else if(stage==='lotusMend')h.copy(site.after);
 else if(stage==='lotusGather'){
  const u=s(t,1.77,3.13);
  h.copy(site.after).add(v(-5.81*Math.sin(u*Math.PI),2.32*u,2.07*Math.sin(2*Math.PI*u)));
  if(t>=3.30){h.copy(site.lift);aim=site.frozen}
  if(t>=4.17){h.copy(site.edge);aim=site.bank}
  visible=!(t>3.17&&t<3.30||t>4.04&&t<4.17);
 }else if(stage==='lotusFlight'){
  // The first bank bends toward the left break, the second turns back.
  const u=c.travel,theta=Math.PI*u;
  h.copy(site.edge).lerp(site.bank,u);
  h.x-=2.16*Math.sin(theta);h.y+=.76*Math.sin(theta);h.z+=1.07*Math.sin(theta);
  w.lerp(site.arrival,u);leVisible=u<.09;
  aim=u>.92?site.arrival:point(h,-.92+.79*u,0,-.38-1.14*u);
 }else{
  h.copy(site.bank);w.copy(site.arrival);aim=w;
  if(stage==='lotusShards'){
   leVisible=t>.84;
   w.addScaledVector(east,1.03*(1-s(t,.84,1.38)));
  }
 }
 if(moonRescueStage(stage)||scholarStage(stage)){
  const m=moonRescueMotion(scholarStage(stage)?heldAtEdge(q):q,distantHan(site.bank,w,side),w);h.copy(m.hero);
  if(m.reached)velocity.copy(m.face).multiplyScalar(m.arrived?.18:.34);
  return {yaw:m.yaw,visible:m.heroVisible,leVisible};
 }
 if(isClash(stage)){visible=clashPlace(stage,t,side,h,w);aim=w}
 const yaw=Math.atan2(aim.x-h.x,h.z-aim.z);
 return {yaw,visible,leVisible};
}

/** The far column of jade fog is behind this photographed subject. Limit
 * only its foreground tint: neither the six breaches nor navigation change. */
export function pursuitLens(q:PursuitTime,previous?:T.Vector3){
 const {stage,elapsed:t}=q;
 if(moonRescueStage(stage)){
  const cut=moonRescueView(q,1.75,true,distantHan(site.bank,site.arrival,1),site.arrival);
  return {subject:cut.focus,subjectRadius:4.63};
 }
 if(scholarStage(stage))return {subject:scholarView(q,1.7,distantHan(site.bank,site.arrival,1),site.arrival).focus,subjectRadius:4.25};
 if(isClash(stage))return clashLens(q,site.bank,site.arrival);
 if(isBell(stage))return bellLens(q,site.bank,site.arrival);
 const shot=(subject:T.Vector3,subjectRadius:number)=>({subject,subjectRadius});
 if(stage==='lotusPursue'||stage==='lotusBlink'||stage==='lotusRecoil'&&t<.29)
  return shot(point(site.command,-4,1.24),7.1);
 if(stage==='lotusRecoil'&&t<1.75)return shot(point(site.woman,1.03,1.14),2.39);
 if(stage==='lotusRecoil'&&t<3.18||stage==='lotusGather'&&t>=1.77&&t<3.27)
  return shot(point(site.woman,5.66,1.41),7.34);
 if(stage==='lotusMend'||stage==='lotusRecoil')return shot(point(site.after,-.13,1.34),1.6);
 if(stage==='lotusGather'){
  if(t<1.77)return shot(point(site.woman,.11,1.36),1.72);
  if(t<4.15)return shot(site.frozen.clone(),3.21);
  return shot(point(site.edge,0,1.1),3.64);
 }
 if(stage==='lotusFlight')return shot(point(previous??site.edge,0,1.29),4.76);
 if(stage==='lotusLamp'||stage==='lotusReturn'&&t>=1.27)
  return shot(point(site.arrival,-.15,1.41),stage==='lotusLamp'?1.72:3.07);
 return shot(point(site.bank,1.89,.79,.64),3.82);
}

export function pursuitView(q:PursuitTime,a:number,reduced:boolean,h:T.Vector3,w:T.Vector3,flank:number){
 const {stage,elapsed:t}=q;
 if(scholarStage(stage))return scholarView(q,a,distantHan(site.bank,w,flank),w);
 if(moonRescueStage(stage))return moonRescueView(q,a,reduced,distantHan(site.bank,w,flank),w);
 if(isClash(stage))return clashView(q,a,reduced,h,w);
 if(isBell(stage))return bellView(q,a,reduced,h,w);
 const n=1-s(a,.49,1.36),pan=reduced?0:s(t,0,1.47);
 const by=(name:string,eye:T.Vector3,focus:T.Vector3,fov:number)=>({
  eye,focus,fov:Math.min(107,fov+Math.max(0,.45-a)*87),blend:1,allowReduced:true,shot:'huanglong-west-'+name
 });
 const combat=(name:string)=>by(name,point(site.command,5.11+3.35*n,2.69+.51*n,5.64-2.77*n),
    point(site.command,-3.47,.49+.41*n,-.23),48+26*n);
 const breast=(name:string)=>by(name,point(site.after,-1.81-.51*n,1.54,.27),
    point(site.after,-.11,1.32,0),37+8*n);
 const facing=stage==='lotusLamp'?-1:1;
 const wick=(name:string)=>by(name,point(w,facing*(1.73+1.04*n),1.56,facing>0?1.10:-.54),
    point(w,facing*.17,1.34,0),37+13*n);
 const ice=(name:string)=>by(name,point(site.bank,1.82,2.81+.54*n,5.88+3.95*n),
   point(site.bank,1.89,.76+.29*n,.64),48+25*n);
 if(stage==='lotusPursue')return by('point',point(site.command,5.64+2.36*n,3.56+.47*n,3.92-1.13*n),
   point(site.command,-3.81,.56+.47*n,-.52),49+26*n);
 if(stage==='lotusBlink')return combat('fork');
 if(stage==='lotusRecoil'){
  if(t<.29)return combat('launch');
  if(t<.71)return by('side-step',point(w,1.43,2.39,-flank*(5.86+2.99*n)),
    point(w,1.27,1.10,-.5*flank),50+16*n);
  if(t<1.75)return by('counter',point(w,.99,1.61+.47*n,-flank*(3.67+2.41*n)),
    point(w,1.06,1.13,.17*flank),42+24*n);
  if(t<3.18)return by('rebound',point(w,7.75,4.84+.58*n,10.29+6.77*n),
    point(w,5.59,.97+.35*n,0),49+25*n);
  return breast('cracked');
 }
 if(stage==='lotusMend')return breast('mending');
 if(stage==='lotusGather'){
  if(t<1.77)return wick('lamp');
  if(t<3.27)return by('recall',v(-13.9,38.42,-9.19+3.31*n),v(-16.76,34.31,-19.41),55+23*n);
  if(t<4.15)return by('grasp',point(site.frozen,2.56,1.09,4.82+2.45*n),point(site.frozen,.56,-.34),47+27*n);
  return by('departure',point(site.edge,5.17,2.88,2.03+2*n),point(site.edge,-.47,1.09,-.21),44+24*n);
 }
 if(stage==='lotusFlight'){
  if(reduced)return by('banks',v(-6.7,40.7,-13.8),v(-16.5,35,-21),61+19*n);
  return by('banking',point(h,4.82+1.52*n,3.4,3.81+1.89*n),point(h,-.89,1.2,-.57),51+22*n);
 }
 if(stage==='lotusShards'||stage==='lotusSweep')return ice('shards');
 if(stage==='lotusReturn'){
  if(t<1.27)return ice('leave');
  return by('revive',point(w,-3.27-.8*n,2.03+.27*pan,3.11+2.92*n),
    point(w,-.51,1.47+.39*n,.04),49+21*n);
 }
 return wick('nascent');
}
