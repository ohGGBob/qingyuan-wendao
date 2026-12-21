import {BufferAttribute,Group,Matrix4,Mesh,Object3D,Quaternion,Vector3} from 'three';
import type {makeSupportingRole} from './NascentWitnesses';

type Rider=ReturnType<typeof makeSupportingRole>;
type Leg=Rider['legs'][number];
type Deck=(x:number,z:number)=>number;
type Projected={p:Vector3;q:Vector3;r:Vector3;ux:number;uz:number;vx:number;vz:number;d:number;
 minx:number;maxx:number;minz:number;maxz:number};
type Seated={id:string;y:number;leg:Quaternion[][];skirt:Float32Array};
const memo=new WeakMap<Rider,{rest:Float32Array;fit?:Seated}>();
const DOWN=new Vector3(0,-1,0);
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const {min,max,abs,sqrt}=Math;
const clamp=(x:number,a=0,b=1)=>min(b,max(a,x));
const smooth=(x:number)=>{x=clamp(x);return x*x*(3-2*x)};

// Use the highest intersection of the actual visible beast triangles. The
// mobile and full mesh do not have the same saddle area: a frozen y-offset
// missed the small rider's shoes by over five centimetres. Cached below;
// this sampler never participates in combat picking or world collisions.
function deck(mesh:Mesh):Deck{
 const g=mesh.geometry,a=g.getAttribute('position'),points=[];
 for(let i=0;i<a.count;i++)points.push(v().fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld));
 const ids=g.index?.array??points.map((_,i)=>i);
 const tri:Projected[]=[];
 for(let i=0;i+2<ids.length;i+=3){
  const p=points[ids[i]],q=points[ids[i+1]],r=points[ids[i+2]];
  const ux=q.x-p.x,uz=q.z-p.z,vx=r.x-p.x,vz=r.z-p.z,d=ux*vz-uz*vx;
  if(abs(d)<1e-11)continue;
  tri.push({p,q,r,ux,uz,vx,vz,d,minx:min(p.x,q.x,r.x),maxx:max(p.x,q.x,r.x),minz:min(p.z,q.z,r.z),maxz:max(p.z,q.z,r.z)});
 }
 return (x,z)=>{
  let best=-Infinity;
  for(const {p,q,r,ux,uz,vx,vz,d,minx,maxx,minz,maxz} of tri){
   if(x<minx-1e-7||x>maxx+1e-7||z<minz-1e-7||z>maxz+1e-7)continue;
   const X=x-p.x,Z=z-p.z,u=(X*vz-Z*vx)/d,w=(ux*Z-uz*X)/d;
   if(u>=-1e-7&&w>=-1e-7&&u+w<=1+1e-7)
    best=max(best,p.y+u*(q.y-p.y)+w*(r.y-p.y));
  }
  return best;
 };
}

function footPose(root:Group,hip:Group,leg:Leg,saddle:Vector3,ground:Deck,index:number){
 const right=index===1, turn=root.getWorldQuaternion(new Quaternion());
 // Both knees rest to the near side, with the farther foot staggered back.
 // Split the angles instead of crossing the shins below the gown.
 const anchor=v(right?.50:.27,0,right?-.074:.192).applyQuaternion(turn).add(saddle);
 const h=ground(anchor.x,anchor.z);
 if(!Number.isFinite(h))return [];
 anchor.y=h+.065;
 const d=.031,gradX=(ground(anchor.x+d,anchor.z)-ground(anchor.x-d,anchor.z))/(2*d),
 gradZ=(ground(anchor.x,anchor.z+d)-ground(anchor.x,anchor.z-d))/(2*d);
 if(!Number.isFinite(gradX+gradZ))return [];
 const normal=v(-gradX,1,-gradZ).normalize();
 const forward=v(right?.83:.62,0,1).applyQuaternion(turn);
 forward.addScaledVector(normal,-forward.dot(normal)).normalize();
 const side=v().crossVectors(normal,forward).normalize();
 const shoe=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side,normal,forward));
 const scale=root.getWorldScale(v());
 const point=v(),place=new Matrix4().compose(anchor,shoe,scale);
 let clear=Infinity;
 for(const child of leg.ankle.children){
  if(!(child instanceof Mesh))continue;
  const a=child.geometry.getAttribute('position');
  child.updateMatrix();
  for(let i=0;i<a.count;i++){
   point.fromBufferAttribute(a,i).applyMatrix4(child.matrix).applyMatrix4(place);
   const bed=ground(point.x,point.z);if(Number.isFinite(bed))clear=min(clear,point.y-bed);
  }
 }
 if(!Number.isFinite(clear))return [];
 anchor.y+=.010-clear;
 const goal=hip.worldToLocal(anchor).sub(leg.hip.position);
 const a=-leg.knee.position.y,b=-leg.ankle.position.y,distance=goal.length();
 if(distance>a+b-.001||distance<abs(a-b)+.01)return [];
 const axis=goal.clone().normalize();
 const kneeGuide=v(right?.41:.31,.29,1);
 kneeGuide.addScaledVector(axis,-axis.dot(kneeGuide)).normalize();
 const line=(distance*distance+a*a-b*b)/(2*distance);
 const knee=axis.multiplyScalar(line).addScaledVector(kneeGuide,sqrt(max(0,a*a-line*line)));
 const upper=new Quaternion().setFromUnitVectors(DOWN,knee.clone().normalize());
 const low=new Quaternion().setFromUnitVectors(DOWN,goal.sub(knee).applyQuaternion(upper.clone().invert()).normalize());
 const lowerWorld=hip.getWorldQuaternion(new Quaternion()).multiply(upper).multiply(low);
 return [upper,low,lowerWorld.invert().multiply(shoe)];
}

function fitRobe(rider:Rider,rest:Float32Array,ground:Deck){
 const a=Float32Array.from(rest),point=v(),local=v();
 const hips=rider.hips;
 for(let i=0;i<a.length;i+=3){
  const x=rest[i],y=rest[i+1],z=rest[i+2],t=clamp((.883-y)/.762);
  // Keep the waist pattern unmodified. The lower brocade fans over the
  // outer thigh and gathers back around the haunch instead of funneling
  // vertically through the animal.
  const spread=smooth(t);
  if(rider.skirt.userData.seatedDrape===true)local.set(x,y,z);
  else local.set(x*(1+.06*sin(t*3.14))+.256*spread,
     y+spread*(.39+.073*sin(11*z+1.2*t))+.018*t*sin(22*x-13*z),
     z*(1+.33*spread)+.216*spread);
  hips.localToWorld(point.copy(local));
  const bed=ground(point.x,point.z);
  if(Number.isFinite(bed)){
   const hem=.009+.008*(1-t);
   if(point.y<bed+hem){
    point.y=bed+hem;hips.worldToLocal(local.copy(point));
   }
  }
  local.toArray(a,i);
 }
 return a;
}
const {sin}=Math;

function apply(rider:Rider,frame:Seated){
 rider.root.position.y=frame.y;
 rider.legs.forEach(({hip,knee,ankle},i)=>{
  const [a,b,c]=frame.leg[i];hip.quaternion.copy(a);knee.quaternion.copy(b);ankle.quaternion.copy(c);
 });
 rider.skirt.scale.set(1,1,1);rider.skirt.position.set(0,0,0);
 const g=rider.skirt.geometry,a=g.getAttribute('position') as BufferAttribute;
 if(a.array!==frame.skirt){
  g.setAttribute('position',new BufferAttribute(frame.skirt,3));
  g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();
 }
 rider.root.updateMatrixWorld(true);
}

/** Scenic contact for the single green rider only, after poseSupportingRole.
 * Leaves head, elbows, gait code, plot cues, beast and camera untouched. */
export function seatSiegeRider(rider:Rider,saddle:Vector3,beast?:Object3D){
 if(!(beast instanceof Mesh)||!Number.isFinite(saddle.x+saddle.y+saddle.z))return false;
 beast.updateWorldMatrix(true,false);
 const {root,hips}=rider;
 root.updateWorldMatrix(true,true);
 let entry=memo.get(rider);
 if(!entry){
  entry={rest:Float32Array.from(rider.skirt.geometry.getAttribute('position').array)};
  memo.set(rider,entry);
 }
 const id=[beast.geometry.uuid,...beast.matrixWorld.elements,saddle.x,saddle.y,saddle.z,
  root.position.x,root.position.z,root.rotation.y,root.scale.x,root.scale.y,root.scale.z,
  hips.position.x,hips.position.y,hips.position.z].join('|');
 if(entry.fit?.id===id){apply(rider,entry.fit);return true}
 const ground=deck(beast),pelvis=hips.localToWorld(v(0,.80,0));
 const bed=ground(pelvis.x,pelvis.z);
 if(!Number.isFinite(bed))return false;
 const oldY=root.position.y, point=root.getWorldPosition(v());
 point.y+=bed+.158-pelvis.y;
 root.position.y=root.parent?root.parent.worldToLocal(point).y:point.y;
 root.updateWorldMatrix(true,true);
 const leg=rider.legs.map((l,i)=>footPose(root,hips,l,saddle,ground,i));
 if(leg.some(x=>x.length!==3)){
  root.position.y=oldY;root.updateWorldMatrix(true,true);return false;
 }
 const frame={id,y:root.position.y,leg,skirt:fitRobe(rider,entry.rest,ground)};
 entry.fit=frame;
 apply(rider,frame);
 return true;
}
