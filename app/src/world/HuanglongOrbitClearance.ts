import * as T from 'three';

interface Span {
 owner:T.Mesh;
 box:T.Box3;
 start:number;
 end:number;
 ids:T.TypedArray|undefined;
 p:T.BufferAttribute|T.InterleavedBufferAttribute;
}

// Hall beams, eaves and crossbars must stay passable underneath. Adding them to
// player colliders would break the route and scripted cuts. Only the central
// summit promenade uses these three extra, post-damping sight probes.
export function createHuanglongOrbitClearance(root:T.Group){
 const spans:Span[]=[];
 const a=new T.Vector3(),b=a.clone(),c=a.clone(),hit=a.clone();
 // walkSummit clamps the path to |x| <= 4.36 and z in [-.22,25].
 // Bound preparation to that strip plus a full camera boom and safety margin.
 const area=new T.Box3(new T.Vector3(-13,24,-9),new T.Vector3(13,34,34));
 // The field's direct batches use world-space positions and double-sided
 // materials. Keep small index windows, not another duplicate of the geometry.
 for(const child of root.children){
  const owner=child as T.Mesh,flag=owner.name==='护阵 · 垂旌';
  if(!owner.isMesh||!(flag||owner.name==='琼台 · 警钟厅与楼阁群'||
   owner.name==='灯火 · 门柱与阵纹'||owner.name==='阵坡 · 风向松'))continue;
  const p=owner.geometry.attributes.position,ids=owner.geometry.index?.array;
  const count=ids?.length??p.count;
  for(let start=0;start<count;start+=36){
   const end=Math.min(start+36,count),box=new T.Box3();
   for(let i=start;i<end;i++)box.expandByPoint(a.fromBufferAttribute(p,ids?ids[i]:i));
   // Cloth updates in place. Cull by the swing envelope but sample live vertices.
   if(flag)box.expandByScalar(1.1);
   if(box.intersectsBox(area))spans.push({owner,box,start,end,ids,p});
  }
 }
 const ray=new T.Ray(),axis=a.clone(),focus=a.clone(),eye=a.clone();
 const sweep=new T.Box3(),scope:Span[]=[],heights=[1.25,1.62,1.16];
 let pressed=false;
 // Fraction of a character-to-camera segment clear of opaque scenery.
 function clearance(feet:T.Vector3,height:number,near:number){
  const origin=ray.origin.copy(feet);origin.y+=height;
  const d=ray.direction.subVectors(eye,origin),len=d.length();
  if(len<=.1)return 1;
  d.multiplyScalar(1/len);
  let gap=len;
  for(const {owner,box,start,end,ids,p} of scope){
   if(!owner.visible||!ray.intersectsBox(box))continue;
   for(let i=start;i<end;i+=3){
    a.fromBufferAttribute(p,ids?ids[i]:i);
    b.fromBufferAttribute(p,ids?ids[i+1]:i+1);
    c.fromBufferAttribute(p,ids?ids[i+2]:i+2);
    if(!ray.intersectTriangle(a,b,c,false,hit))continue;
    const s=hit.distanceTo(origin);
    if(s>.09&&s<len-near&&s<gap)gap=s;
   }
  }
  return gap/len;
 }
 function safeRadius(feet:T.Vector3,direction:T.Vector3,extent:number,near:number){
  eye.copy(focus).addScaledVector(direction,extent);
  sweep.min.copy(feet);sweep.max.copy(feet);
  sweep.min.y+=1.16;sweep.max.y+=1.62;sweep.expandByPoint(eye);
  scope.length=0;
  for(const s of spans)if(sweep.intersectsBox(s.box))scope.push(s);
  if(!scope.length)return extent;
  let clear=1;
  for(const h of heights)clear=Math.min(clear,clearance(feet,h,near));
  return clear<1?Math.max(.66,extent*clear-.205):extent;
 }
 const previous=a.clone(),forecast=a.clone();
 let priorRadius=0;
 return (camera:T.PerspectiveCamera,feet:T.Vector3,snap:boolean,dt:number)=>{
  focus.copy(feet);focus.y+=1.25;
  axis.subVectors(camera.position,focus);
  const radius=axis.length();
  // Respect the controller's near limit and never push into the avatar.
  if(radius<=.66||!root.visible){pressed=false;priorRadius=0;return}
  axis.multiplyScalar(1/radius);
  // A short release margin only after a real obstruction prevents a stationary
  // camera fighting the ordinary follow spring. Never change yaw, lens or FOV.
  let safe=radius;
  // Let existing wall collision finish its own retraction before predicting
  // a turn. Its shortening boom is not evidence that the player is turning.
  if(!snap&&priorRadius>2&&radius>2&&dt>0&&radius>=priorRadius-.45*dt){
   const speed=forecast.subVectors(axis,previous).length()/dt;
   // Fast lateral sweeps across a thin pole can otherwise cut two metres
   // in a single frame. Lead by <= 0.12s only on an actual impending hit.
   if(speed>.28){
    forecast.multiplyScalar(Math.min(.12,.2/speed)/dt).add(axis).normalize();
    const ahead=safeRadius(feet,forecast,radius,camera.near);
    safe=Math.min(safe,Math.max(ahead,priorRadius-21*dt));
   }
  }
  let extent=safe+(!snap&&pressed ? .32 : 0);
  for(let pass=0;pass<3;pass++){
   const r=safeRadius(feet,axis,extent,camera.near);
   if(r>=safe)break;
   safe=r;
   if(safe<=.66)break;
   extent=safe;
  }
  // A temporary glimpse of a distant narrow baluster is preferable to a
  // multi-metre, one-frame camera jump. Resolve short trims and camera
  // cuts immediately; cap large abrupt contractions around distant rails.
  // A fixed threshold (~65% of the 6.66m fully extended boom) avoids
  // switching the limiter on and off as the camera retracts around a post.
  if(!snap&&dt>0&&priorRadius>0&&radius-safe>1&&safe<4.3)
   safe=Math.max(safe,Math.min(radius,priorRadius-Math.min(1.45,1.1+8*dt)));
  previous.copy(axis);priorRadius=safe;
  pressed=safe<radius;
  if(pressed)camera.position.copy(focus).addScaledVector(axis,safe);
 };
}
