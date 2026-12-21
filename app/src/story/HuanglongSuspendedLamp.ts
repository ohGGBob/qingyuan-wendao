import * as T from 'three';
import type {LotusAimFrame} from './HuanglongLotusAim';
import type {PursuitControl,PursuitTime} from './HuanglongPursuitRules';
import type {Glyphs} from './HuanglongPursuitArt';
import {aimSupportingPalm,type makeSupportingRole} from './NascentWitnesses';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const UP=V(0,1,0),DOWN=V(0,-1,0),{smootherstep:s,clamp,lerp}=T.MathUtils;
export const isSuspendedLamp=(stage:string)=>stage==='lotusWatchLamp'||stage==='lotusFogGuest';
export const lampStep=(q:PursuitTime)=>q.stage==='lotusFogGuest'?1:s(q.elapsed,.23,.98);
export const lampSeat=(q:PursuitTime)=>q.stage==='lotusFogGuest'?1:s(q.elapsed,1.01,1.73);
export const lampHover=(w:T.Vector3)=>w.clone().add(V(0,2.63,0));
export const lampWatchAmount=(x:number)=>s(x,-1.2,1.9);
const approaches=(h:T.Vector3,w:T.Vector3)=>w.clone().sub(h).setY(0).normalize();
export function lampVisitor(q:PursuitTime,h:T.Vector3,w:T.Vector3){
 const forward=approaches(h,w),right=V().crossVectors(forward,UP),u=s(q.elapsed,.29,1.04);
 return w.clone().addScaledVector(forward,lerp(2.94,-2.08,u)).addScaledVector(right,lerp(5.30,3.0,u)).add(V(0,-.19+.07*Math.sin(Math.PI*u),0));
}
export function lampGaze(q:PursuitTime,head:T.Object3D,h:T.Vector3,w:T.Vector3,x:number,le=false){
 if(!isSuspendedLamp(q.stage)||!head.parent)return;
 const towards=lampHover(w).add(V(0,.20,0)),lift=le?0:lampWatchAmount(x);
 const initial=w.clone().add(V(0,1.02,0)).lerp(towards,q.stage==='lotusFogGuest'&&!le?1:lift);
 const turning=q.stage==='lotusFogGuest'?s(q.elapsed,.61,1.29):0;
 initial.lerp(lampVisitor(q,h,w).add(V(0,1.51,0)),turning);
 head.parent.updateWorldMatrix(true,false);
 const local=head.parent.worldToLocal(initial).sub(head.position);
 const front=le?1:-1;
 // +Z for the supporting rig, -Z for the playable rig. Only the head turns.
 const yaw=clamp(Math.atan2(local.x*front,local.z*front),-1.06,1.06);
 const pitch=clamp(Math.atan2(local.y,Math.max(.22,Math.hypot(local.x,local.z)))*-front,-.39,.39);
 const weight=le?turning:1;
 head.rotation.x=lerp(head.rotation.x,pitch,weight);
 head.rotation.y=lerp(head.rotation.y,yaw,weight);
}

type Woman=ReturnType<typeof makeSupportingRole>;
/** The same Le rig settles on the lotus. No face, garment geometry or
 * save-state changes. Fold the existing legs under the shortened drape. */
export function lampSitting(le:Woman,q:PursuitTime,yaw:number){
 const k=lampSeat(q);if(k<=0)return;
 const hips=le.hips;hips.position.y=lerp(hips.position.y,-.704,k);
 hips.position.z=lerp(hips.position.z,-.018,k);
 le.skirt.scale.set(lerp(1,1.59,k),lerp(1,.283,k),lerp(1,2.24,k));
 le.skirt.position.y=lerp(0,.646,k);
 le.upper.rotation.x*=1-.71*k;
 const r=le.legs[0].hip;
 const origin=r.position.y;
 for(const {side,hip,knee,ankle} of le.legs){
  const goal=V(-.13*side,.069+(side>0?.029:0)-(-.704+origin),side>0?.275:.19).sub(V(hip.position.x,0,hip.position.z));
  const a=-knee.position.y,b=-ankle.position.y,dist=goal.length();
  const n=goal.clone().normalize(),out=V(.81*side,-.09,.52);
  out.addScaledVector(n,-out.dot(n)).normalize();
  const d=(dist*dist+a*a-b*b)/(2*dist);
  const leg=n.multiplyScalar(d).addScaledVector(out,Math.sqrt(Math.max(0,a*a-d*d)));
  const thigh=new T.Quaternion().setFromUnitVectors(DOWN,leg.clone().normalize());
  const calf=new T.Quaternion().setFromUnitVectors(DOWN,goal.sub(leg).applyQuaternion(thigh.clone().invert()).normalize());
  const shoe=thigh.clone().multiply(calf).invert().multiply(new T.Quaternion().setFromEuler(new T.Euler(-.14,side*.92,-side*.24)));
  hip.quaternion.slerp(thigh,k);knee.quaternion.slerp(calf,k);ankle.quaternion.slerp(shoe,k);
 }
 for(const arm of le.arms){
  const p=V(.073*arm.side,.66+.04*(arm.side>0?1:0),.315).applyAxisAngle(UP,yaw).add(le.root.position);
  aimSupportingPalm(le,arm.shoulder,arm.elbow,p,.97*k,arm.side);
 }
}

export function lanternView(q:PursuitTime,aspect:number,reduced:boolean,h:T.Vector3,w:T.Vector3){
 const a=Math.max(.32,aspect),f=approaches(h,w),side=V().crossVectors(f,UP),compact=1-s(a,.48,1.35);
 const guest=q.stage==='lotusFogGuest',actorAt=lampVisitor(q,h,w),follow=guest?s(q.elapsed,.22,1.21):0;
 const focus=w.clone().add(V(0,1.44,0))
  .lerp(actorAt.clone().add(V(0,1.40,0)),(guest?.39:0)+.10*follow);
 const d=guest?8.72+3.12*compact:5.08+2.08*compact;
 const eye=focus.clone().addScaledVector(f,-.966*d).addScaledVector(side,-.259*d)
  .addScaledVector(UP,.107*d+(reduced?0:.07*follow));
 const halfH=1.85,halfW=guest?3.32:1.49;
 const fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(halfH,halfW/a)/d));
 return {shot:guest?'huanglong-fog-visitor':'huanglong-han-notices-lamp',eye,focus,fov,blend:1,allowReduced:true,flightLens:true};
}

/** Ambient prop/response, not an attack. The figure is an unmarked contour
 * with no unique costume, weapons, expression, dialogue or inventory. */
export class HuanglongSuspendedLamp {
 readonly root=new T.Group();
 readonly visitor=new T.Group();
 private readonly shade=new T.MeshBasicMaterial({color:0x36514e,transparent:true,opacity:0,depthWrite:false,toneMapped:false});
 private readonly halo=new T.Color(0x95dcaf);
 private readonly white=new T.Color(0xe3f6ef);
 constructor(parent:T.Group,private reduced:boolean){
  const body=new T.Mesh(new T.LatheGeometry([
   new T.Vector2(.22,.16),new T.Vector2(.235,.25),new T.Vector2(.205,.63),new T.Vector2(.181,1.08),
   new T.Vector2(.215,1.36),new T.Vector2(.11,1.51),new T.Vector2(.051,1.535)],12),this.shade);
  const crown=new T.Mesh(new T.SphereGeometry(1,12,10),this.shade);crown.scale.set(.115,.156,.115);crown.position.y=1.648;
  this.visitor.add(body,crown);
  for(const side of [-1,1]){
   const sleeve=new T.Mesh(new T.CapsuleGeometry(.109,.27,3,8),this.shade);
   sleeve.position.set(.242*side,1.211,.052);sleeve.rotation.z=.31*side;this.visitor.add(sleeve);
  }
  this.visitor.name='侧雾 · 未辨来人';this.root.name='悬灯旁 · 远处人影';
  this.root.add(this.visitor);parent.add(this.root);this.hide();
 }
 hide(){this.root.visible=false;this.visitor.visible=false}
 draw(q:PursuitTime,h:T.Vector3,w:T.Vector3,wick:T.Vector3,head:T.Vector3,palms:readonly [T.Vector3,T.Vector3],
  camera:T.Camera,frame:LotusAimFrame,input:PursuitControl,fx:Glyphs,vis:(p:T.Vector3)=>boolean,
  sights:{hanEye:T.Vector3;hanLook:T.Vector3;leLook:T.Vector3}){
  const guest=q.stage==='lotusFogGuest',t=q.elapsed,hang=lampStep(q),k=lampSeat(q);
  this.root.visible=true;
  const floor=w.clone().add(V(0,.31,0)),reply=guest?1:s(t,1.76,2.16);
  const time=this.reduced?0:q.clock,light=.75+.13*Math.cos(time*3.2);
  const cyan=0xaaf2b2,white=0xe5f8f0;
  if(hang>.1){
   fx.point(wick,.17*hang*(.84+.48*reply),cyan,1.2,0,'glow');
   fx.ring(wick.clone().add(V(0,-.055,0)),UP,.10+.22*reply,cyan,.73);
  }
  if(reply>.01){
   for(let i=0;i<3;i++){
    fx.ring(floor.clone().add(V(0,.039*i,0)),UP,.49+(.15+i*.058)*reply,
     i===1?this.halo.getHex():this.white.getHex(),reply*light);
   }
   fx.point(floor,.47*reply,white,.89,0,'glow');
  }
  const started=hang===1&&Math.abs(wick.y-lampHover(w).y-.21)<.045&&vis(wick);
  const seated=k===1&&head.y-w.y<1.04&&vis(head)&&palms.every(vis)&&palms[0].distanceTo(palms[1])<.31;
  const linked=started&&seated&&reply>=.96&&vis(floor);
  const a=lampVisitor(q,h,w),emerge=guest?s(t,.28,1.13):0;
  this.visitor.visible=guest&&emerge>.075;this.visitor.position.copy(a);
  this.visitor.rotation.y=Math.atan2(w.x-a.x,w.z-a.z);
  this.shade.opacity=.18+.53*emerge;
  let silhouette=false;
  if(this.visitor.visible){
   const shoulder=a.clone().add(V(0,1.32,0));
   silhouette=emerge>.92&&vis(shoulder)&&this.shade.opacity>.61;
   for(let i=0;i<4;i++){
    const off=i*.16-(this.reduced?.19:time%1*.15);
    const p=a.clone().add(V(off,1.06+i*.154,.28+i*.06));
    fx.point(p,.32+(.4-.03*i)*emerge,0xa4c4b8,.22,0,'glow');
   }
  }
  let aimed=false;
  if(!guest){
   const target=wick.clone(),cursor=wick.clone().add(V(0,-(1-lampWatchAmount(input.x))*1.43,0));
   const normal=V(0,0,1).applyQuaternion(camera.quaternion);
   const facing=(v:T.Vector3)=>v.addScaledVector(normal,.055);
   const tint=frame.phase==='ready'?0xa6f5db:frame.phase==='settle'?0xffe2ad:0xf2cb94;
   if(hang>.03){
    fx.ring(facing(target.clone()),normal,.22,0xb7ebc4,.63);
    fx.ring(facing(cursor.clone()),normal,.134,tint,.78);
    fx.point(facing(cursor.clone()),.038,tint,.72);
   }
   frame.marker.copy(cursor);frame.target.copy(target);
   aimed=linked&&vis(cursor)&&cursor.distanceToSquared(target)<.033&&q.page===0;
  }
  const person=a.clone().add(V(0,1.51,0));
  const against=(eye:T.Vector3,look:T.Vector3)=>person.clone().sub(eye).normalize().dot(look)>.963;
  const bothTurn=silhouette&&s(t,.61,1.29)>.995&&against(sights.hanEye,sights.hanLook)&&against(head,sights.leLook);
  return {started,seated,linked,silhouette,aimed,bothTurn};
 }
}
