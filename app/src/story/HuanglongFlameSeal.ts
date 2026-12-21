import {Euler,MathUtils,Quaternion,Vector3,type Object3D} from 'three';
import type {makeSupportingRole} from './NascentWitnesses';

type Actor=ReturnType<typeof makeSupportingRole>;
const {clamp,smootherstep:s}=MathUtils;
const down=new Vector3(0,-1,0),goal=new Vector3(),dir=new Vector3(),pole=new Vector3();
const elbow=new Vector3(),remaining=new Vector3(),aQ=new Quaternion(),bQ=new Quaternion(),inv=new Quaternion();
const sole=new Quaternion(),angles=new Euler();
const solve=(a:Object3D,b:Object3D,w:number,len:number,span:number)=>{
 dir.subVectors(goal,a.position);
 const d=clamp(dir.length(),Math.abs(len-span)+.0005,len+span-.0005);
 dir.normalize();
 pole.addScaledVector(dir,-pole.dot(dir)).normalize();
 const along=(len*len-span*span+d*d)/(2*d);
 elbow.copy(dir).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,len*len-along*along)));
 aQ.setFromUnitVectors(down,remaining.copy(elbow).normalize());
 remaining.copy(dir).multiplyScalar(d).sub(elbow).normalize().applyQuaternion(inv.copy(aQ).invert());
 bQ.setFromUnitVectors(down,remaining);
 a.quaternion.slerp(aQ,w);b.quaternion.slerp(bQ,w);
};

/** Supporting actor only. Ku Yao is already seated on a cloud when this
 * authoring cut opens. Weight varies the seal, never toggles standing up.
 * Apply after the normal witness pose. Keep the fire-serpent and banner anchors and
 * world position with the director. */
export function poseSiegeFlameSeal(actor:Actor,weight:number,clock:number){
 const {hips,upper,head,arms,legs,skirt}=actor;
 const k=Number.isFinite(weight)?clamp(weight,0,1):0;
 const t=Number.isFinite(clock)?clock:0;
 const breath=Math.sin(t*1.87);
 hips.position.set(0,-.533+.003*breath,0);
 hips.rotation.set(0,0,0);
 // This cloak is cut to the two folded legs. poseSupportingRole
 // just applied its generic kneeling scale, so restore the cloth here.
 skirt.scale.set(1,1,1);skirt.position.set(0,0,0);skirt.rotation.set(0,0,0);
 upper.rotation.set(.033-.043*k,0,.013*breath);
 head.rotation.x=-.037-.074*k;
 head.rotation.z=-.012*breath;
 // Separate knee poles and fore/aft offsets let the left shin pass
 // over the right; the soles turn inward rather than facing the camera.
 for(const {side,hip,knee,ankle} of legs){
  goal.set(side<0?.036:-.034,side<0?.614:.741,side<0?.242:.194);
  pole.set(side*.99,-.108,.502);
  solve(hip,knee,1,-knee.position.y,-ankle.position.y);
  sole.setFromEuler(angles.set(side<0?.19:-.07,-side*2.75,side*1.34,'YXZ'));
  aQ.copy(hip.quaternion).multiply(knee.quaternion).invert();
  ankle.quaternion.copy(aQ.multiply(sole));
 }
 for(const {side,shoulder,elbow:forearm,hand} of arms){
  const gather=s(k,.55,1);
  goal.set(side*(.128-.071*gather),.218+.084*gather+side*.006*breath*(1-gather),.239+.037*gather);
  pole.set(side*.80,-1,.21);
  solve(shoulder,forearm,1,-forearm.position.y,.249);
  if(hand){
   // Pinch the paired fingertips, then settle the heel of the hand
   // INSIDE the turned cuff rather than rotating about a naked pivot.
   hand.seal(gather);
   hand.mesh.rotateX(-.465*gather);
   hand.mesh.position.set(-side*.02*gather,-.249+.006*gather,.008+.009*gather);
  }
 }
}
