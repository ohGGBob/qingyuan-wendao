import * as T from 'three';
import type {Glyphs} from './HuanglongPursuitArt';
import type {LotusAimFrame} from './HuanglongLotusAim';
import type {PursuitTime} from './HuanglongPursuitRules';
import {lampHover,lampVisitor,lampSitting} from './HuanglongSuspendedLamp';
import {aimSupportingPalm,type makeSupportingRole} from './NascentWitnesses';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0);
const {smootherstep:s,clamp,lerp}=T.MathUtils;
const visible=(camera:T.Camera,p:T.Vector3,xb=.98,yb=.96)=>{
 const a=p.clone().project(camera);return Number.isFinite(a.x+a.y+a.z)&&Math.abs(a.x)<xb&&Math.abs(a.y)<yb&&Math.abs(a.z)<1;
};
export const captureStage=(stage:string)=>stage==='lotusLampTaken'||stage==='lotusLampHeld';
export const captureAge=(q:PursuitTime)=>q.stage==='lotusLampHeld'?2.85:Math.min(2.85,q.elapsed);
export const capturePhases=(t:number)=>({
 split:s(t,.13,.45),out:s(t,.41,.84),back:s(t,.92,1.39),hide:s(t,1.36,1.85),
 shock:s(t,1.39,1.56),fan:s(t,1.49,1.79)*(1-s(t,2.00,2.34)),
 curtain:s(t,1.76,2.02),moon:s(t,2.11,2.58),focus:s(t,1.96,2.58)
});
export const moonStand=(w:T.Vector3)=>w.clone().add(V(2.92,-.16,.91));
const axis=(h:T.Vector3,w:T.Vector3)=>w.clone().sub(h).setY(0).normalize();
const crown=(w:T.Vector3)=>w.clone().add(V(.16,3.80,.05));
const leYaw=(w:T.Vector3,moon:T.Vector3)=>Math.atan2(w.x-moon.x,w.z-moon.z);
export function captureBasket(w:T.Vector3){
 const moon=moonStand(w);
 return moon.clone().add(V(-.28,1.16,.35).applyAxisAngle(UP,leYaw(w,moon)));
}
export const captureEyeTarget=(w:T.Vector3)=>captureBasket(w).add(V(0,.214,0));
const centre=(w:T.Vector3)=>captureBasket(w).add(V(0,.092,0));
export function captureLampBody(q:PursuitTime,w:T.Vector3){
 const p=capturePhases(captureAge(q));
 const north=crown(w).add(V(-.10,-.10,-.08));
 const lifted=lampHover(w),u=p.back;
 const origin=lifted.lerp(north,u);
 origin.x+=.43*Math.sin(Math.PI*u);origin.z-=.28*Math.sin(Math.PI*u);
 // Lamp remains in the one existing Mesh. Only while obscured behind the
 // divided crown does it move from the return point to the basket's cup.
 return origin.lerp(centre(w),p.hide);
}
const fromGuest=(q:PursuitTime)=>({...q,stage:'lotusFogGuest',elapsed:1.56});
const gazeAmount=(x:number)=>s(x,-.66,1.89);
export function captureGaze(q:PursuitTime,head:T.Object3D,h:T.Vector3,w:T.Vector3,x:number,le=false){
 if(!head.parent)return;
 const time=captureAge(q),end=captureEyeTarget(w),a=capturePhases(time);
 const guest=lampVisitor(fromGuest(q),h,w).add(V(0,1.51,0)),here=lampHover(w).add(V(0,.12,0));
 const look=le?guest.lerp(here,a.shock).lerp(moonStand(w).add(V(0,1.4,0)),a.moon*.62):
  guest.lerp(end,q.stage==='lotusLampHeld'?1:gazeAmount(x));
 head.parent.updateWorldMatrix(true,false);
 const local=head.parent.worldToLocal(look).sub(head.position),z=le?1:-1;
 head.rotation.y=clamp(Math.atan2(z*local.x,z*local.z),-1.06,1.06);
 head.rotation.x=clamp(Math.atan2(local.y,Math.max(.22,Math.hypot(local.x,local.z)))*-z,-.43,.43);
}

type Le=ReturnType<typeof makeSupportingRole>;
export function captureLePose(le:Le,q:PursuitTime,h:T.Vector3,w:T.Vector3,yaw:number){
 const t=captureAge(q),a=capturePhases(t);
 lampSitting(le,fromGuest(q),yaw);
 captureGaze(q,le.head,h,w,0,true);
 le.upper.rotation.x+=.072*a.shock*(1-a.moon)-.105*a.fan;
 for(const arm of le.arms){
  const f=arm.side;
  const p=V(f*lerp(.073,.39,a.fan),lerp(.69,1.04,a.fan),lerp(.315,.51,a.fan))
   .applyAxisAngle(UP,yaw).add(le.root.position);
  aimSupportingPalm(le,arm.shoulder,arm.elbow,p,.97,f);
 }
}

export function captureFocus(q:PursuitTime,w:T.Vector3){
 return w.clone().add(V(0,2.19,0)).lerp(moonStand(w).add(V(-.32,1.26,.05)),capturePhases(captureAge(q)).focus);
}
export function captureView(q:PursuitTime,a:number,reduced:boolean,h:T.Vector3,w:T.Vector3){
 const t=captureAge(q),aSafe=Math.max(.31,a),p=capturePhases(t),c=1-s(aSafe,.49,1.43);
 const f=axis(h,w),side=V().crossVectors(f,UP),focus=captureFocus(q,w);
 const d=lerp(8.72+2.28*c,3.89+1.38*c,p.focus),az=lerp(-.32,-.44,p.focus);
 const eye=focus.clone().addScaledVector(f,-Math.cos(az)*d).addScaledVector(side,Math.sin(az)*d)
  .addScaledVector(UP,(.100+.025*p.focus)*d+(reduced?0:.08*(1-p.focus)));
 const halfH=lerp(2.13,1.26,p.focus),halfW=lerp(3.86,1.29,p.focus);
 return {shot:'huanglong-moon-catches-lamp',eye,focus,fov:T.MathUtils.radToDeg(2*Math.atan(Math.max(halfH,halfW/aSafe)/d)),
  blend:1,allowReduced:true,flightLens:true};
}

const pale=0xf2f8f3,plum=0xb282df,silver=0xdbe7f6;
export function captureDraw(q:PursuitTime,fx:Glyphs,w:T.Vector3,camera:T.Camera,
 lamp:T.Vector3,wick:T.Vector3,palms:readonly [T.Vector3,T.Vector3],netOn:boolean,lotusOn:boolean,
 basket:boolean,moonEye:T.Vector3,moonPalm:T.Vector3,hanEye:T.Vector3,hanForward:T.Vector3,
 frame:LotusAimFrame,cursorX:number){
 const t=captureAge(q),a=capturePhases(t),gate=crown(w),old=lampHover(w),orbit=captureLampBody(q,w);
 const bearing=wick.clone().sub(old).setY(0),impact=w.clone().add(V(.14,2.24,.06)),flare=V(.18,0,.03);
 const basketAt=captureBasket(w),target=captureEyeTarget(w);
 const inView=(v:T.Vector3)=>visible(camera,v);
 const course=(age:number)=>{
  const k=capturePhases(age),c=gate.clone().lerp(old.clone().add(V(0,.20,0)).add(bearing),k.out);
  c.add(V(.34*Math.sin(Math.PI*k.out),0,-.18*Math.sin(Math.PI*k.out)));
  if(age>.86)c.lerp(captureLampBody({...q,stage:'lotusLampTaken',elapsed:age},w).add(V(0,.16,0)),s(age,.86,.93));
  return c;
 };
 const glow=course(t),fading=1-s(t,1.41,1.55);
 if(a.split>.03&&a.curtain<.98){
  for(const side of [-1,1])for(let i=0;i<6;i++){
   const gap=.51+.31*a.split,pt=gate.clone().add(V(side*(gap+.11*i),-.08+.09*Math.sin(i*1.93),-.44+.11*i));
   fx.point(pt,.34+.05*i,plum,.26+.15*(1-a.curtain),0,'glow');
  }
 }
 if(t>.42&&fading>.012){
  let prev=course(Math.max(.41,t-.20));
  for(let i=1;i<=13;i++){
   const u=i/13,n=course(Math.max(.41,t-.20+.20*u));
   fx.ray(prev,n,(.025+.071*u)*fading,i%4?pale:silver);prev=n;
  }
  fx.point(glow,.13*fading,pale,.99,0,'glow');
  fx.point(glow,.042*fading,pale,1.12);
 }
 if(a.fan>.02){
  for(const [n,hand] of palms.entries())for(let i=0;i<8;i++){
   const u=i/7,b=impact.clone().add(V((u-.5)*.56, .06*Math.sin(Math.PI*u),.06*(n?1:-1)));
   const mid=hand.clone().lerp(b,.55).add(V((u-.5)*.48,-.12, -.11));
   fx.ray(hand,mid,.017*a.fan,pale);fx.ray(mid,b,.022*a.fan,silver);
  }
  for(let i=0;i<6;i++){
   const alpha=2*Math.PI*i/6,base=w.clone().add(V(.44*Math.cos(alpha),.31,.44*Math.sin(alpha)));
   fx.ray(base,impact.clone().add(V(.21*Math.cos(alpha),-.14,.19*Math.sin(alpha))),.019*a.fan,pale);
  }
 }
 if(a.curtain>.55&&a.fan>.35)
  fx.ring(impact.clone().add(flare),V(.18,.16,1).normalize(),.38*a.fan,plum,.69*a.fan);
 if(basket&&a.moon>.47){
  const current=lamp.clone().add(V(0,.10,0));
  for(let i=0;i<3;i++){
   fx.ring(current.clone().add(V(0,-.081+.067*i,0)),UP,.16+.047*(i===1?1:0),pale,.82);
  }
  // Keep the original bronze surface visible through three narrow light hoops.
  fx.point(current,.109,pale,.38,0,'glow');
 }
 // A single visible cursor is a look reticle; nothing in the prop trajectory
 // depends on the input. Use the camera's own horizontal axis, not world X.
 let aligned=false;
 if(q.stage==='lotusLampTaken'&&a.moon>.50){
  const side=V(1,0,0).applyQuaternion(camera.quaternion),normal=V(0,0,1).applyQuaternion(camera.quaternion);
  const full=target.clone().addScaledVector(side,-.99);
  const targetNdc=target.clone().project(camera),leftNdc=full.project(camera);
  const span=.99*clamp((targetNdc.x+.72)/Math.max(.001,targetNdc.x-leftNdc.x),.24,1);
  // On narrow phones the *wrong-side* reticle must also remain visible,
  // so a player can undo it. This does not alter the input or head gate.
  const aim=target.clone().addScaledVector(side,-span*(1-gazeAmount(cursorX)));
  const tint=frame.phase==='ready'?0xafede6:frame.phase==='settle'?0xffedbb:0xe6cdac;
  fx.ring(target.clone().addScaledVector(normal,.047),normal,.119,0xa2d8d6,.76);
  fx.ring(aim.clone().addScaledVector(normal,.075),normal,.075,tint,.91);
  frame.marker.copy(aim);frame.target.copy(target);
  aligned=aim.distanceTo(target)<.085&&visible(camera,aim,.86,.64)&&visible(camera,target,.86,.64)&&
   hanForward.dot(target.clone().sub(hanEye).normalize())>.987;
 }
 const split=a.split>.86&&a.out<.99&&inView(gate)&&netOn;
 const engulf=t>=.835&&t<.99&&glow.distanceTo(wick)<.18&&inView(wick)&&lamp.distanceTo(old)<.17;
 const dart=t>1.26&&t<1.49&&a.back>.92&&glow.distanceTo(gate)<.49&&inView(glow)&&lamp.distanceTo(orbit)<.032;
 const replied=t>1.55&&t<1.91&&a.fan>.57&&lotusOn&&palms[0].distanceTo(palms[1])>.36&&palms.every(inView);
 const blocked=t>1.83&&t<2.14&&a.curtain>.75&&a.fan>.41&&netOn&&inView(impact);
 const contained=a.moon>.98&&basket&&lamp.distanceTo(centre(w))<.017&&inView(lamp)&&
   inView(moonEye)&&moonPalm.distanceTo(basketAt.clone().add(V(0,.03,0)))<.19&&visible(camera,target,.86,.64);
 return {split,engulf,dart,replied,blocked,contained,aligned:aligned&&contained};
}
