import {BufferAttribute,Vector3,type BufferGeometry,type Vector3Tuple} from 'three';

export type CelNormalProfile=Readonly<{
 /** Centre and semi-axes in head mesh local metres. Face looks along -Z. */
 center:Readonly<Vector3Tuple>;
 radii:Readonly<Vector3Tuple>;
 /** Zero preserves the full sculpt normals, one uses the shell across the face. */
 strength:number;
 /** Optional masked front band. Head/neck are one continuous indexed mesh. */
 isolateWardHead:boolean;
 /** Preserve actual side-wall, malar and jaw plane normals of the main hero. */
 preserveHeroPlanes?:boolean;
}>;

export const wardCelNormalProfile:CelNormalProfile=Object.freeze({
 center:Object.freeze([0,.006,.011] as Vector3Tuple),
 radii:Object.freeze([.080,.113,.091] as Vector3Tuple),
 strength:.985,isolateWardHead:true,
});

export const travelCelNormalProfile:CelNormalProfile=Object.freeze({
 ...wardCelNormalProfile,strength:.89,preserveHeroPlanes:true,
});

const unit=(x:number)=>Math.min(1,Math.max(0,x));
const feather=(a:number,b:number,x:number)=>{const t=unit((x-a)/(b-a));return t*t*(3-2*t)};
const valid=(n:number)=>Number.isFinite(n);

export interface CelNormalField {
  readonly normal:BufferAttribute;
  readonly tangent:BufferAttribute|undefined;
  setEnabled(enabled:boolean):void;
  /** Restore the exact original attributes, safe to call twice. */
  dispose():void;
}

/**
 * Computes an ellipsoid's outward normal field over an unchanged sculpt.
 * Unlike a world-space normal override, all vectors move with the head bone.
 * Use this on the hero's head/neck batch, NOT their eyes, arms or cloth.
 * Retain base normals at the neck opening and let the side silhouette turn
 * gradually into the sculpt's own normal. Tangents are reprojected, not copied.
 * No vertex position, UV, index, material, bone weight or collider changes.
 */
export function installCelFaceNormals(geometry:BufferGeometry,
 profile:CelNormalProfile=wardCelNormalProfile):CelNormalField {
 const position=geometry.getAttribute('position'),base=geometry.getAttribute('normal');
 const uv=geometry.getAttribute('uv'),baseTangent=geometry.getAttribute('tangent');
 if(!position||!base||position.itemSize!==3||base.itemSize!==3||base.count!==position.count)
    throw new TypeError('The cel head needs matching 3D positions and normals.');
 if(profile.isolateWardHead&&(!uv||uv.itemSize<2||uv.count!==position.count))
    throw new TypeError('The wardrobe head batch needs its UV zone channels.');
 const [cx,cy,cz]=profile.center,[rx,ry,rz]=profile.radii;
 if(![cx,cy,cz,rx,ry,rz,profile.strength].every(valid)||Math.min(rx,ry,rz)<=.0001)
    throw new RangeError('The cel face ellipsoid is not finite and positive.');
 const n=new Vector3(),shell=new Vector3(),out=new Vector3(),t=new Vector3(),ref=new Vector3();
 const nn=new Float32Array(3*position.count);
 const hasTangent=!!baseTangent&&baseTangent.itemSize===4&&baseTangent.count===position.count;
 const tt=hasTangent?new Float32Array(4*position.count):undefined;
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
  n.set(base.getX(i),base.getY(i),base.getZ(i));
  if(![n.x,n.y,n.z].every(valid)||n.lengthSq()<1e-12)n.set(0,0,-1);else n.normalize();
  shell.set((x-cx)/(rx*rx),(y-cy)/(ry*ry),(z-cz)/(rz*rz));
  if(![shell.x,shell.y,shell.z].every(valid)||shell.lengthSq()<1e-12)shell.copy(n);else shell.normalize();
  let blend=unit(profile.strength);
  if(profile.isolateWardHead){
   const u=uv.getX(i),v=uv.getY(i);
   // Ward batched heads encode throat in negative U, ear and eyelids in
   // disjoint V zones. Mesh-provided UVs are used only to choose the mask.
   if(v<1.90||v>3.10||u<-.42)blend=0;
   else{
    const upper=feather(-.098,-.061,y);
    // Protect the transition to the ears and back projection, where the
    // authored topology drives outlines and accurate rim response.
    const anterior=1-feather(-.018,.050,z);
    const throat=feather(-.42,-.015,u);
    blend*=upper*anterior*throat;
    if(profile.preserveHeroPlanes){
     // The river relief really projects. Do not pre-flatten the normal
     // which the cel shader will explicitly bring back at the nose.
     const front=1-feather(-.062,-.033,z),ax=Math.abs(x);
     const nose=(1-feather(.009,.023,ax))*feather(-.051,-.038,y)*
       (1-feather(-.003,.012,y));
     const orbit=feather(.013,.021,ax)*(1-feather(.052,.065,ax))*
       feather(-.036,-.021,y)*(1-feather(-.005,.012,y));
     const cheek=feather(.027,.043,ax)*(1-feather(.062,.078,ax))*
       feather(-.063,-.044,y)*(1-feather(-.015,-.003,y));
     const jaw=feather(.032,.055,ax)*feather(-.107,-.091,y)*
       (1-feather(-.050,-.030,y));
     // Let the eye socket and cheek turn into the key; the membrane and
     // lip fold still get broad, coherent illumination. NPCs use none of this.
     blend*=1-front*Math.max(nose,.76*orbit,.77*cheek,.73*jaw);
    }
   }
  }
  if(blend===0&&[base.getX(i),base.getY(i),base.getZ(i)].every(valid)){
   nn[3*i]=base.getX(i);nn[3*i+1]=base.getY(i);nn[3*i+2]=base.getZ(i);
   if(tt&&baseTangent)for(let j=0;j<4;j++)tt[4*i+j]=baseTangent.getComponent(i,j);
   continue;
  }
  // Some rare folds almost reverse the gradient. Keep the interpolated
  // vector well-conditioned without introducing a sign-flipping normal.
  if(n.dot(shell)<-.90&&blend>.001&&blend<.99){
   shell.multiplyScalar(.75).addScaledVector(n,.25).normalize();
  }
  out.copy(n).lerp(shell,blend);
  if(out.lengthSq()<1e-10)out.copy(n);
  out.normalize().toArray(nn,3*i);
  if(tt&&baseTangent){
   t.set(baseTangent.getX(i),baseTangent.getY(i),baseTangent.getZ(i));
   t.addScaledVector(out,-t.dot(out));
   if(![t.x,t.y,t.z].every(valid)||t.lengthSq()<1e-10){
    ref.set(Math.abs(out.x)<.75?1:0,Math.abs(out.x)<.75?0:1,0);
    t.copy(ref).addScaledVector(out,-ref.dot(out));
   }
   t.normalize().toArray(tt,4*i);
   tt[4*i+3]=baseTangent.getW(i)<0?-1:1;
  }
 }
 const normal=new BufferAttribute(nn,3),tangent=tt?new BufferAttribute(tt,4):undefined;
 const earlierSilhouette=geometry.getAttribute('celOutlineNormal');
 let disposed=false;
 const enabled=(apply:boolean)=>{
  if(disposed)return;
  geometry.setAttribute('normal',apply?normal:base);
  // Both operations use outward coordinates, but the backface hull keeps
  // the actual sculpt direction to follow the physical silhouette.
  if(apply)geometry.setAttribute('celOutlineNormal',earlierSilhouette??base);
  else if(earlierSilhouette)geometry.setAttribute('celOutlineNormal',earlierSilhouette);
  else geometry.deleteAttribute('celOutlineNormal');
  if(tangent&&baseTangent)geometry.setAttribute('tangent',apply?tangent:baseTangent);
 };
 enabled(true);
 return {normal,tangent,setEnabled:enabled,dispose(){
  if(disposed)return;
  enabled(false);disposed=true;
 }};
}
