import {Matrix4,MathUtils,Quaternion,Vector3,type Object3D} from 'three';
import type {makeSupportingRole} from './NascentWitnesses';

type Elder=ReturnType<typeof makeSupportingRole>;
export const windBeadRelease=.46;
const {clamp,smootherstep:s}=MathUtils;
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z),q=()=>new Quaternion();
const down=v(0,-1,0),target=v(),near=v(),direction=v(),bend=v(),pole=v();
const rx=v(),ry=v(),rz=v(),elbowAim=q(),armAim=q(),inv=q(),basis=new Matrix4();
type Lease={object:Object3D;before:Quaternion;after:Quaternion};
const keys=new WeakMap<Elder,Lease[]>();
const wave=(t:number,a:number,b:number,c:number,d:number)=>s(t,a,b)*(1-s(t,c,d));

function clear(role:Elder){
 const active=keys.get(role);
 if(active)for(const {object,before,after}of active)
  if(object.quaternion.equals(after))object.quaternion.copy(before);
}

export function resetWindBead(elder:Elder){clear(elder);keys.delete(elder);}

/** Le's own open-palm bead toss. Nothing in the fog, bead trajectory,
 * player's sense, facing or supporting feet is changed by the pose. */
export function poseWindBead(elder:Elder,weight:number,release:number,clock:number){
 clear(elder);
 const w=clamp(Number.isFinite(weight)?weight:0,0,1);
 if(w<=1e-7){keys.delete(elder);return}
 const t=clamp(Number.isFinite(release)?release:-1,-1,1),time=Number.isFinite(clock)?clock:0;
 const {shoulder,elbow}=elder.arms[1];
 let owns=keys.get(elder);
 if(!owns){
  owns=[shoulder,elbow,elder.head].map(object=>({object,before:q(),after:q()}));
  keys.set(elder,owns);
 }
 for(const k of owns)k.before.copy(k.object.quaternion);
 const scoop=wave(t,.019,.18,.24,.40),lift=s(t,.20,.50),ease=s(t,.54,.91);
 target.set(.244+.050*scoop-.061*lift+.028*ease,
  .278+.006*Math.sin(1.57*time)-.058*scoop+.343*lift-.299*ease,
  .286-.075*scoop+.049*lift+.034*ease);
 target.add(shoulder.position).sub(near.set(.198,.47,0));
 near.set(0,-.249,0).applyQuaternion(elbow.quaternion).add(elbow.position)
  .applyQuaternion(shoulder.quaternion).add(shoulder.position).lerp(target,w).sub(shoulder.position);
 direction.copy(near).normalize();
 const a=-elbow.position.y,b=.249,d=clamp(near.length(),Math.abs(a-b)+.001,a+b-.001);
 const along=(d*d+a*a-b*b)/(2*d);
 pole.set(.69,-.93,-.12);
 pole.addScaledVector(direction,-pole.dot(direction)).normalize();
 bend.copy(direction).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
 ry.copy(bend).addScaledVector(direction,-d).normalize();
 rz.set(.12,.85-.18*lift,.42+.25*lift)
 rz.addScaledVector(ry,-rz.dot(ry)).normalize();
 rx.crossVectors(ry,rz).normalize();rz.crossVectors(rx,ry).normalize();
 elbowAim.setFromRotationMatrix(basis.makeBasis(rx,ry,rz));
 armAim.setFromUnitVectors(down,bend.normalize());
 shoulder.quaternion.copy(armAim);
 elbow.quaternion.copy(inv.copy(armAim).invert()).multiply(elbowAim);
 // A short rising glance, not a wider facial redraw or a sense cast.
 elder.head.rotateX(-.095*wave(t,.27,.47,.56,.92)*w);
 for(const k of owns)k.after.copy(k.object.quaternion);
}

export function windBeadPalm(elder:Elder,out:Vector3){
 return elder.arms[1].elbow.localToWorld(out.set(0,-.249,.008));
}

/** Centre of the held solid bead, resting just above the rendered palm.
 * windBeadPalm still reports the true palm centre for actor callers. */
export const heldWindBeadRadius=.055;
export function windBeadCentre(elder:Elder,out:Vector3){
 return elder.arms[1].elbow.localToWorld(out.set(0,-.274,.091));
}
