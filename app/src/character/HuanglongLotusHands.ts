import {Matrix4,MathUtils,Quaternion,Vector3,type Object3D} from 'three';
import type {CharacterSculptor} from './CharacterSculptor';

export type LotusHandPhase='blade'|'peak'|'off';
type HandMotion=LotusHandPhase|'swordseal'|'rescue';
export const lotusHandRelease={blade:.32,peak:.52} as const;
const {clamp,smootherstep:s}=MathUtils;
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z),rot=()=>new Quaternion();
const down=v(0,-1,0),goal=v(),wrist=v(),direction=v(),elbow=v(),fore=v(),pole=v();
const x=v(),y=v(),z=v(),mean=v(),roll=new Matrix4(),from=rot(),to=rot(),next=rot(),turn=rot(),inv=rot(),align=rot(),temp=rot();
const keys=new WeakMap<CharacterSculptor,{node:Object3D;before:Quaternion;after:Quaternion}[]>();
const leftKeys=new WeakMap<CharacterSculptor,NonNullable<ReturnType<typeof keys.get>>>();
const wave=(t:number,a:number,b:number,c:number,d:number)=>s(t,a,b)*(1-s(t,c,d));
const finite=(n:number,other=0)=>Number.isFinite(n)?n:other;

function orientation(nx:number,ny:number,nz:number,fx:number,fy:number,fz:number,out:Quaternion){
 // A river right hand's palm points along its local -X. Fingertips
 // run along the local -Y. Profile both rather than Euler-turning
 // the detached mesh around world axes.
 x.set(-nx,-ny,-nz).normalize();
 y.set(-fx,-fy,-fz).addScaledVector(x,fx*x.x+fy*x.y+fz*x.z).normalize();
 z.crossVectors(x,y).normalize();
 y.crossVectors(z,x).normalize();
 return out.setFromRotationMatrix(roll.makeBasis(x,y,z));
}

export function resetLotusDuelHands(hero:CharacterSculptor){
 restoreHand(hero,keys);restoreHand(hero,leftKeys);
}
function restoreHand(hero:CharacterSculptor,map:typeof keys){
 const held=map.get(hero);if(!held)return;
 for(const {node,before,after} of held)if(node.quaternion.equals(after))node.quaternion.copy(before);
 map.delete(hero);
}

/** The only authored arm through the lotus turn. Use release < 0 while
 * waiting. Once legally accepted, release is that move's normalized
 * clock: no resource, damage, input or progression is decided here. */
export function poseLotusDuelHands(hero:CharacterSculptor,phase:LotusHandPhase,weight:number,release:number,clock:number){
 restoreHand(hero,leftKeys);
 poseArm(hero,phase,weight,release,clock,1);
}

export function poseLotusDisperseHands(hero:CharacterSculptor,pull:number,strength:number,clock:number){
 // Two separate wrists, slightly staggered, with neither hand cutting the throat centreline.
 poseArm(hero,'swordseal',strength,pull,clock,1);
 poseArm(hero,'swordseal',strength*.95,clamp(pull-.071,0,1),clock,-1);
}
type SupportFrame={frame:Object3D; inside:Vector3; along:Vector3};
const ribbon=new Matrix4(),inward=v(),alongBelt=v(),nativePole=v(),bendAxis=v();
// Mid-row vertex of the native left palm. Unlike the sword-side hand, its
// contact skin is +X. The previous -X marker was behind the left knuckles.
export const moonSupportPad=(out:Vector3)=>out.set(.020882,-.048338,-.001409);
export function poseMoonRescueHands(hero:CharacterSculptor,waist:Vector3,grip:Vector3,weight:number,clock:number,support?:SupportFrame){
 poseArm(hero,'rescue',weight,0,clock,-1,waist,support);
 poseArm(hero,'rescue',weight,0,clock,1,grip);
}
const catchOffset=v();
function poseArm(hero:CharacterSculptor,phase:HandMotion,weight:number,release:number,clock:number,side:1|-1,world?:Vector3,support?:SupportFrame){
 const a=hero.parts.arms[side===1?1:0],{arm,elbow:joint,hand,fingers}=a,map=side===1?keys:leftKeys;
 let layer=map.get(hero);
 if(layer)for(const {node,before,after} of layer)if(node.quaternion.equals(after))node.quaternion.copy(before);
 const w=clamp(finite(weight),0,1),t=clamp(finite(release,-1),-1,1),time=finite(clock);
 if(w<1e-7||phase==='off'){map.delete(hero);return}
 if(!layer){
  layer=[arm,joint,hand,fingers].map(node=>({node,before:rot(),after:rot()}));
  map.set(hero,layer);
 }
 for(const {node,before} of layer)before.copy(node.quaternion);
 const breath=Math.sin(time*2.11)*.006;
 if(phase==='blade'){
  // The near right elbow first rises beside the face, then draws the
  // half-arc below the eyes. It never crosses the upper chest/neck.
  const raise=wave(t,.012,.17,.20,.43),cut=s(t,.19,.51),follow=s(t,.54,.88);
  goal.set(.338+.089*raise-.210*cut+.042*follow,
   .521+breath+.118*raise-.303*cut+.042*follow,
   -.308+.089*raise-.162*cut+.077*follow);
  orientation(-.71,-.293,-.63,-.14,.75,-.40,to);
  orientation(-.25,-.865,-.362,-.21,-.42,-.72,next);
  to.slerp(next,cut);
  pole.set(.75,-.69,.34+.18*raise);
 }else if(phase==='rescue'){
  orientation(-.48,-.20,-.83,-.08,-.83,-.55,to);
  pole.set(.74,-.82,.21);
 }else if(phase==='swordseal'){
  const out=s(t,.20,.67),press=wave(t,.00,.16,.29,.56);
  goal.set(.118+.204*out,.393+breath+.075*press+.086*out,-.318-.126*out);
  orientation(-.54,.78,-.30,-.05,.60,-.79,to);
  orientation(-.18,.44,-.878,-.17,.69,-.70,next);
  to.slerp(next,out);
  pole.set(.82,-.73,.28);
 }else{
  // One small held object, not a sword or enlarged fist. Forward
  // fingers extend after the toss; the chamber loft is the next scene.
  const draw=wave(t,.018,.24,.30,.55),launch=s(t,.30,.58),returning=s(t,.59,.94);
  goal.set(.278+.081*draw-.081*launch+.116*returning,
   .326+breath-.057*draw+.276*launch-.253*returning,
   -.361+.121*draw-.134*launch+.103*returning);
  orientation(.087,.948,-.32,-.091,.18,-.877,to);
  orientation(-.03,.768,-.607,-.209,.499,-.678,next);
  to.slerp(next,launch*(1-.75*returning));
  pole.set(.66,-.92,.41);
 }
 if(side<0){goal.x*=-1;pole.x*=-1;to.set(to.x,-to.y,-to.z,to.w);}
 if(world&&arm.parent){
  arm.parent.updateWorldMatrix(true,false);
  arm.parent.worldToLocal(goal.copy(world));
  if(support){
   support.frame.updateWorldMatrix(true,false);
   ribbon.copy(arm.parent.matrixWorld).invert().multiply(support.frame.matrixWorld);
   inward.copy(support.inside).transformDirection(ribbon);
   alongBelt.copy(support.along).transformDirection(ribbon);
   orientation(-inward.x,-inward.y,-inward.z,alongBelt.x,alongBelt.y,alongBelt.z,to);
   pole.copy(alongBelt).negate(); // tuck the elbow behind the supporting wrist
   // Six tenths of a millimetre clears the soft pad's proud neighbouring vertices.
   goal.sub(moonSupportPad(catchOffset).applyQuaternion(to)).addScaledVector(inward,-.0006);
  }else goal.sub(catchOffset.set(-.023,-.059,0).applyQuaternion(to));
 }else goal.addScaledVector(arm.position,1).sub(mean.set(.2*side,.438,0));
 // The existing solved wrist is a real point, not a second fixture.
 wrist.copy(hand.position).applyQuaternion(joint.quaternion).add(joint.position)
  .applyQuaternion(arm.quaternion).add(arm.position).lerp(goal,w).sub(arm.position);
 direction.copy(wrist).normalize();
 const aLen=-joint.position.y,bLen=-hand.position.y;
 const length=clamp(wrist.length(),Math.abs(aLen-bLen)+.001,aLen+bLen-.0014);
 const along=(length*length+aLen*aLen-bLen*bLen)/(2*length);
 pole.addScaledVector(direction,-pole.dot(direction)).normalize();
 // Reach with the original bend plane first. Merely blending the wrist
 // endpoint still flips the elbow at the first nonzero contact weight.
 if(support&&w<1){
  nativePole.copy(joint.position).applyQuaternion(arm.quaternion);
  nativePole.addScaledVector(direction,-nativePole.dot(direction));
  if(nativePole.lengthSq()>1e-9){
   nativePole.normalize();
   const swing=Math.atan2(direction.dot(bendAxis.crossVectors(nativePole,pole)),nativePole.dot(pole));
   pole.copy(nativePole).applyAxisAngle(direction,swing*Math.pow(w,.74));
  }
 }
 elbow.copy(direction).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,aLen*aLen-along*along)));
 fore.copy(direction).multiplyScalar(length).sub(elbow).normalize();
 from.copy(arm.quaternion).multiply(joint.quaternion).multiply(hand.quaternion).slerp(to,w);
 y.copy(down).applyQuaternion(from);
 const bend=Math.acos(clamp(y.dot(fore),-1,1));
 // Never bend the wrist back through its native bell cuff; share roll
 // with the forearm while leaving the sampled hand skin stitched.
 if(bend>1.00){
  align.setFromUnitVectors(y,fore);
  from.premultiply(temp.identity().slerp(align,1-1/bend));
  y.copy(down).applyQuaternion(from);
 }
 turn.setFromUnitVectors(y,fore).multiply(from);
 arm.quaternion.setFromUnitVectors(down,elbow.normalize());
 hand.quaternion.copy(turn).invert().multiply(from);
 joint.quaternion.copy(inv.copy(arm.quaternion).invert()).multiply(turn);
 fingers.rotation.z+=(phase==='blade'?-.09*wave(t,.06,.18,.37,.56):phase==='swordseal'?-.15*(1-s(t,.19,.7)):-.14*wave(t,.20,.36,.50,.71))*w*side;
 for(const {node,after} of layer)after.copy(node.quaternion);
}

export function lotusDuelAnchors(hero:CharacterSculptor,palm:Vector3,forearm:Vector3){
 const {elbow,hand}=hero.parts.arms[1];
 hand.localToWorld(palm.set(-.023,-.059,0));
 elbow.localToWorld(forearm.set(0,hand.position.y*.56,0));
}

/** Small peak base on the real right palm's outer face, not its interior.
 * The G emitter and the aiming reference still use lotusDuelAnchors. */
export function lotusPeakSupport(hero:CharacterSculptor,out:Vector3){
 return hero.parts.arms[1].hand.localToWorld(out.set(-.046,-.059,0));
}
