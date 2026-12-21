import * as T from 'three';
import type {PursuitTime} from './HuanglongPursuitRules';
import {bladeAge,isAfterSwallow,isSwordReturn,isPairedFire,type ClashStage} from './HuanglongLampClashRules';
import {seventyView,seventyParryView,seventySilentView,seventyLens,seventyParryLens,seventySilentLens} from './HuanglongSeventy';
import {isSuspendedLamp,lanternView,lampHover} from './HuanglongSuspendedLamp';
import {captureStage,captureView,captureFocus,moonStand} from './HuanglongLanternCapture';
import {gatheredSpine} from './HuanglongSwordReturnFlow';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0),s=T.MathUtils.smootherstep;
const against=(h:T.Vector3,w:T.Vector3)=>h.clone().sub(w).setY(0).normalize();
export {moonStand};
export function distantHan(h:T.Vector3,w:T.Vector3,side:number){
 const retreat=against(h,w),lateral=V().crossVectors(retreat,UP);
 return w.clone().addScaledVector(retreat,12.15).addScaledVector(lateral,1.4*side).addScaledVector(UP,.47);
}
export function clashPlace(stage:ClashStage,t:number,side:number,h:T.Vector3,w:T.Vector3){
 if(stage==='lotusEscape')return true;
 const far=distantHan(h,w,side);
 if(stage==='lotusShroud'&&t<.30)return t<.10;
 h.copy(far);
 return !(stage==='lotusShroud'||stage==='lotusFire'||stage==='lotusReturnFire'&&t<.38);
}
export function clashLens(q:PursuitTime,bank:T.Vector3,w:T.Vector3){
 const h=distantHan(bank,w,1),stage=q.stage as ClashStage,t=q.elapsed;
 if(captureStage(stage))return {subject:captureFocus(q,w),subjectRadius:4.23};
 if(isSuspendedLamp(stage))return {subject:lampHover(w).addScaledVector(UP,-.92),subjectRadius:stage==='lotusFogGuest'?5.70:2.96};
 if(stage==='lotusParry')return seventyParryLens(t,h,w);
 if(stage==='lotusSilent')return seventySilentLens(t,h,w);
 if(isPairedFire(stage)){
  const lands=stage==='lotusVioletBird'&&t>=1.16;
  return {subject:pairedSubject(h,w,lands),subjectRadius:lands?5.26:2.47};
 }
 if(isSwordReturn(stage)){
  const fromMoon=stage==='lotusAbsent'&&t<1.10;
  const subject=returnSubject(stage,fromMoon,h,w);
  return {subject,subjectRadius:stage==='lotusCall'?7.22:stage==='lotusWeld'||stage==='lotusAbsent'&&!fromMoon?5.2:4.21};
 }
 if(isAfterSwallow(stage)){
  const m=afterSubject(stage,h,w);
  return {subject:m,subjectRadius:stage==='lotusScald'?2.15:stage==='lotusReseal'?5.15:7.22};
 }
 if(['lotusRouse','lotusFuse','lotusCoat','lotusPounce'].includes(stage))return seventyLens(bladeAge(stage,t),h,w);
 const m=moonStand(w),target=stage==='lotusWicker'?m:w;
 return {subject:target.clone().addScaledVector(UP,stage==='lotusBreachTop'?2.7:1.48),subjectRadius:stage==='lotusEscape'?2.5:5.8};
}
function pairedSubject(h:T.Vector3,w:T.Vector3,lands:boolean){
 const {anchor,axis,towards}=gatheredSpine(h,w);
 return lands?anchor.addScaledVector(axis,.53).addScaledVector(UP,-.28):
  h.clone().addScaledVector(towards,.15).addScaledVector(UP,1.35);
}
function returnSubject(stage:ClashStage,fromMoon:boolean,h:T.Vector3,w:T.Vector3){
 const moon=moonStand(w);
 if(fromMoon)return moon.clone().lerp(w,.21).addScaledVector(UP,1.18);
 if(stage==='lotusFragrance')return moon.clone().lerp(w,.44).addScaledVector(UP,1.83);
 if(stage==='lotusAmber')return w.clone().addScaledVector(UP,1.42);
 if(stage==='lotusEcho')return moon.clone().lerp(w,.58).addScaledVector(UP,1.75);
 const {anchor,axis}=gatheredSpine(h,w);
 if(stage==='lotusCall')return anchor.lerp(w.clone().addScaledVector(UP,3.09),.33);
 return anchor.addScaledVector(axis,.61).addScaledVector(UP,-.47);
}
function afterSubject(stage:ClashStage,h:T.Vector3,w:T.Vector3){
 const f=against(w,h);
 if(stage==='lotusScald')return h.clone().addScaledVector(f,.13).addScaledVector(UP,1.34);
 if(stage==='lotusReseal')return w.clone().lerp(moonStand(w),.42).addScaledVector(UP,1.99);
 return w.clone().addScaledVector(f,stage==='lotusEndure'?-1.58:-2.92)
  .addScaledVector(UP,stage==='lotusEndure'?2.43:3.49);
}
export function clashView(q:PursuitTime,aspect:number,reduced:boolean,h:T.Vector3,w:T.Vector3){
 const stage=q.stage as ClashStage,t=q.elapsed,moon=moonStand(w),a=Math.max(.3,aspect);
 if(captureStage(stage))return captureView(q,a,reduced,h,w);
 if(isSuspendedLamp(stage))return lanternView(q,a,reduced,h,w);
 if(stage==='lotusParry')return seventyParryView(t,a,reduced,h,w);
 if(stage==='lotusSilent')return seventySilentView(t,a,reduced,h,w);
 if(isPairedFire(stage)){
  const lands=stage==='lotusVioletBird'&&t>=1.16,focus=pairedSubject(h,w,lands);
  const f=against(w,h),side=V().crossVectors(f,UP),n=1-s(a,.52,1.42),radius=lands?8.58+2.94*n:3.35+.61*n;
  const eye=focus.clone().addScaledVector(f,(lands?.963:.967)*radius)
   .addScaledVector(side,(lands?-.27:.25)*radius).addScaledVector(UP,(lands?.18:.137)*radius);
  const halfH=lands?2.22:1.06,halfW=lands?4.78:.92;
  const fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(halfH,halfW/a)/radius));
  return {shot:'huanglong-west-'+(lands?'paired-flame-sword':'paired-flame-palms'),eye,focus,fov,blend:1,allowReduced:true,flightLens:true};
 }
 if(isSwordReturn(stage)){
  const fromMoon=stage==='lotusAbsent'&&t<1.10,focus=returnSubject(stage,fromMoon,h,w);
  const f=against(w,h),r=V().crossVectors(f,UP),n=1-s(a,.52,1.42),call=stage==='lotusCall';
  const sword=stage==='lotusWeld'||stage==='lotusAbsent'&&!fromMoon,
   amber=stage==='lotusAmber',echo=stage==='lotusEcho',wind=stage==='lotusFragrance';
  const distance=sword?8.55+3.07*n:call?13.14+3.92*n:amber?4.12+1.86*n:6.56+1.72*n;
  const az=sword?-.27:call?.56:wind?-.56:echo?-.38:-.49;
  const sign=call?-1:1, eye=focus.clone().addScaledVector(f,sign*Math.cos(az)*distance)
   .addScaledVector(r,Math.sin(az)*distance).addScaledVector(UP,(sword?.16:amber?.20:.28)*distance);
  const halfH=sword?2.28:call?3.8:amber?1.58:2.35,halfW=sword?4.69:call?6.61:amber?1.72:3.35;
  const fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(halfH,halfW/a)/distance));
  return {shot:'huanglong-west-return-'+(fromMoon?'empty-patch':stage),eye,focus,fov,blend:1,allowReduced:true,flightLens:true};
 }
 if(isAfterSwallow(stage)){
  const focus=afterSubject(stage,h,w),f=against(w,h),r=V().crossVectors(f,UP),n=1-s(a,.54,1.47);
  const close=stage==='lotusScald',seal=stage==='lotusReseal',lotus=stage==='lotusEndure';
  // Keep screen height comfortable, and gain distance rather than using
  // an extreme lens for the two wide formations on portrait devices.
  const distance=close?3.13+.59*n:seal?7.65+1.43*n:lotus?13.44+3.60*n:13.80+3.87*n;
  const az=close?.31:seal?-.42:lotus?.63:.55+.16*n;
  const fSign=close||seal?1:-1;
  const eye=focus.clone().addScaledVector(f,fSign*Math.cos(az)*distance)
    .addScaledVector(r,Math.sin(az)*distance).addScaledVector(UP,(close?.14:seal?.29:.26)*distance);
  const halfH=close?1.10:seal?2.80:lotus?3.97:3.95,halfW=close?.92:seal?3.36:lotus?5.03:6.7;
  const fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(halfH,halfW/a)/distance));
  return {shot:'huanglong-west-reseal-'+stage,eye,focus,fov,blend:1,allowReduced:true,flightLens:true};
 }
 if(['lotusRouse','lotusFuse','lotusCoat','lotusPounce'].includes(stage))return seventyView(bladeAge(stage,t),a,reduced,h,w);
 const frame=(name:string,subject:T.Vector3,height:number,range:number,halfH:number,halfW:number,az:number,tilt=.20)=>{
   const focus=subject.clone().addScaledVector(UP,height),eye=focus.clone().add(V(range*Math.sin(az),tilt*range,range*Math.cos(az)));
   return {shot:'huanglong-west-lamp-'+name,eye,focus,fov:T.MathUtils.radToDeg(2*Math.atan(Math.max(halfH,halfW/a)/range)),blend:1,allowReduced:true,flightLens:true};
 };
 if(stage==='lotusEscape'){
  // Give the bud a readable beat before cutting to the real feather rig.
  // Both the gust and the wings are diegetic. Don't fly the camera through Le.
  if(t<.82)return frame('wisp',w,1.39,2.84,1.03,.82,-1.8,.16);
  return frame('opening-wings',h,1.14,4.90,1.78,2.95,Math.atan2(h.x-w.x,h.z-w.z)+.25,.15);
 }
 if(stage==='lotusWicker'){
  const narrow=1-s(a,.49,1.30);
  // The net is now a measured distance before her. Leave room around
  // the source ember on portrait without altering the field of play.
  return frame('basket',moon.clone().lerp(w,.088*narrow),.99,3.6,1.52,1.10+.21*narrow,-.39,.19);
 }
 if(stage==='lotusBreachTop')return frame('open-roof',w,3.05,8.94,4.73,3.08,.52,.33);
 if(stage==='lotusSiphon'){
  // Keep the absorption shot until its fire has nearly gone, then follow
  // the actual pulled net rather than pushing the cursor off the portrait.
  const pull=s(t,1.59,1.91),subject=w.clone().lerp(moon,.48*pull);
  // Only the narrow moving guard view needs a slightly tighter lens.
  // Bias the framing back toward the original net so its left rim stays
  // visible as the hand comes into focus. Turn the existing view just enough
  // to retain the distant caster and sword. Keep the following basket cut.
  const near=reduced?0:(1-s(a,.49,.75))*s(t,1.36,1.91);
  if(near)subject.lerp(w,.16*near);
  return frame('siphon',subject,1.76-.21*pull,6.72,3.15,(2.48+.47*pull)*(1-.086*near),.58-.24*pull+.30*near,.31);
 }
 if(stage==='lotusShroud'&&t<.31)return frame('escape',h,.90,5.5,2.09,2.15,1.3,.25);
 const middle=w.clone().lerp(moon,.39);
 return frame(stage==='lotusFire'?'emerge':stage==='lotusReturnFire'?'jade-fire':'weave',middle,1.42,6.83,2.96,3.29,.28,.19+(reduced?0:.035*s(t,0,1.33)));
}
