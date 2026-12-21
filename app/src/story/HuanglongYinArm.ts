import * as T from 'three';
import {HuanglongYinArmStreaks} from './HuanglongYinArmStreaks';

/** Rw-740 only: the right sleeve rounds out under a dark charge, then
 * releases its tint with the existing hand-bound arc. This is an overlay of
 * the real weighted sleeve, never a bone, hand anchor or combat modifier. */
const {smootherstep:s}=T.MathUtils;
type Cue={stage:string;page:number;elapsed:number};
export function yinArmGain(q:Cue,launchedAge:number,accepted:boolean){
 const {elapsed:t,stage}=q;
 if(q.page!==0||!Number.isFinite(t)||t<0)return 0;
 if(stage==='lotusAim')return s(t,.095,.63);
 if(stage!=='lotusCut'||!accepted||t>=.42||!Number.isFinite(launchedAge))return 0;
 return launchedAge<0?1:1-s(launchedAge,.011,.135);
}
/** Native sleeve bind-height in metres: elbow -0.320, cuff just
 * beyond -0.53. Two long, narrow expansions linked by a restrained elbow
 * valley; the outer mantle, forearm cuff and hand keep their own profiles. */
export function yinSleeveSections(y:number){
 const upper=s(y,-.332,-.264)*(1-s(y,-.158,-.055));
 const joint=1-s(Math.abs(y+.326),.018,.068);
 const fore=s(y,-.549,-.466)*(1-s(y,-.371,-.311));
 return {upper,joint,fore};
}
export function yinSleeveZone(y:number){
 const {upper,joint,fore}=yinSleeveSections(y);
 return Math.min(1,.84*upper+.29*joint+.97*fore);
}
export function yinSleeveExpand(y:number){
 const {upper,joint,fore}=yinSleeveSections(y);
 const fold=.69+.31*s(Math.abs(y+.326),.006,.073);
 return Math.min(.45,(.30*upper+.095*joint+.43*fore)*fold);
}
function inkGeometry(native:T.BufferGeometry){
 const g=native.clone(),base=g.getAttribute('position'),uv=g.getAttribute('uv');
 const p=new T.Float32BufferAttribute(new Float32Array(base.count*3),3);
 const mask=new T.Float32BufferAttribute(new Float32Array(base.count),1);
 const rings=new Map<number,{x:number;z:number;n:number}>();
 for(let i=0;i<base.count;i++){
  const row=uv.getY(i),r=rings.get(row)??{x:0,z:0,n:0};
  // The last angular vertex of each native UV ring closes its seam.
  if(uv.getX(i)<.99999){r.x+=base.getX(i);r.z+=base.getZ(i);r.n++}
  rings.set(row,r);
 }
 for(let i=0;i<base.count;i++){
  const x=base.getX(i),y=base.getY(i),z=base.getZ(i),r=rings.get(uv.getY(i))!;
  const a=r.n?x-r.x/r.n:x,b=r.n?z-r.z/r.n:z;
  const wr=yinSleeveZone(y);
  const pleat=yinSleeveExpand(y)*(.94+.06*Math.cos(3*Math.atan2(b,a)+9*y));
  p.setXYZ(i,x+a*pleat,y,z+b*pleat);
  mask.setX(i,wr);
 }
 g.setAttribute('yinZone',mask);
 // Buffer the corrected full-width normals once; do not touch the native
 // geometry, bind stack or dimensions of the palm/cuff.
 const normalFrame=new T.BufferGeometry();
 normalFrame.setAttribute('position',p);normalFrame.setIndex(g.index);normalFrame.computeVertexNormals();
 g.morphAttributes.position=[p];
 g.morphAttributes.normal=[normalFrame.getAttribute('normal')];
 return g;
}
export class HuanglongYinArm {
 private layer?:T.SkinnedMesh<T.BufferGeometry,T.MeshStandardMaterial>;
 private time={value:0};
 private gain={value:0};
 private centre={value:new T.Vector3()};
 private outward={value:new T.Vector3(1,0,0)};
 private dead=false;
 private gleams?:HuanglongYinArmStreaks;
 private attach(arm:T.Object3D){
  const sleeve=arm.children.find((c):c is T.SkinnedMesh=>c instanceof T.SkinnedMesh&&c.name==='通袖 · 右');
  if(!sleeve||!sleeve.skeleton||!sleeve.geometry.getAttribute('uv'))return;
  const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.88,metalness:0,
   emissive:0xff7767,emissiveIntensity:1,transparent:true,depthTest:true,depthWrite:false,forceSinglePass:true});
  material.customProgramCacheKey=()=> 'hl-yin-arm-r740-segment';
  material.onBeforeCompile=shader=>{
   shader.uniforms.yinClock=this.time;
   shader.uniforms.yinGain=this.gain;
   shader.uniforms.yinCentre=this.centre;
   shader.uniforms.yinOutward=this.outward;
   shader.vertexShader=shader.vertexShader
     .replace('#include <common>','#include <common>\nattribute float yinZone; varying float yinFold; varying vec3 yinRest; varying vec3 yinWorld;')
     .replace('#include <begin_vertex>','#include <begin_vertex>\nyinFold=yinZone; yinRest=position;')
     .replace('#include <skinning_vertex>','#include <skinning_vertex>\nyinWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
   shader.fragmentShader=shader.fragmentShader
     .replace('#include <common>','#include <common>\nuniform float yinClock; uniform float yinGain; uniform vec3 yinCentre, yinOutward; varying float yinFold; varying vec3 yinRest; varying vec3 yinWorld;')
     .replace('#include <color_fragment>',`#include <color_fragment>
      // Prevent the effect from reaching the blue chest panel even when a
      // bend drives sleeve geometry inward. Sleeve material still shows
      // through the tapered ends; the elbow itself keeps its crease.
      float guard=smoothstep(.148,.267,dot(yinWorld-yinCentre,yinOutward));
      float density=smoothstep(.035,.76,yinFold)*guard*smoothstep(.075,.67,yinGain);
      if(density<.025)discard;
      float a=atan(yinRest.z-.011,yinRest.x);
      float y=yinRest.y;
      // A few interrupted longitudinal seams. The angular centre drifts
      // gently with y, but never travels around the arm to make a red ring.
      float drift=.17*sin(12.*y+yinClock*1.6)+.063*sin(y*32.5-yinClock*.77);
      float c0=abs(sin(.5*(a+.64-drift)));
      float c1=abs(sin(.5*(a-1.07+1.2*drift)));
      float c2=abs(sin(.5*(a+2.37+.8*drift)));
      float strand0=(1.-smoothstep(.016,.055,c0))*smoothstep(-.525,-.433,y)*(1.-smoothstep(-.263,-.102,y));
      float strand1=(1.-smoothstep(.011,.039,c1))*smoothstep(-.477,-.394,y)*(1.-smoothstep(-.260,-.190,y));
      float strand2=(1.-smoothstep(.009,.047,c2))*smoothstep(-.391,-.302,y)*(1.-smoothstep(-.196,-.098,y));
      float grain=.55+.45*smoothstep(-.28,.61,sin(31.*y+1.84*cos(a)));
      float ember=(.28*strand0+.31*strand1+.24*strand2)*grain*density;
      diffuseColor.rgb=mix(vec3(.016,.013,.018),vec3(.17,.023,.015),min(.84,ember));
      diffuseColor.a*=density*(.56+.23*min(1.,ember));
     `)
     .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance*=.004+.125*ember;
     `);

  };
  const layer=new T.SkinnedMesh(inkGeometry(sleeve.geometry),material);
  layer.name='阴魔斩 · 右臂聚阴';
  layer.position.copy(sleeve.position);layer.quaternion.copy(sleeve.quaternion);layer.scale.copy(sleeve.scale);
  layer.bindMode=sleeve.bindMode;
  layer.bind(sleeve.skeleton,sleeve.bindMatrix);
  layer.boundingSphere=sleeve.boundingSphere?.clone()??new T.Sphere(new T.Vector3(0,-.25,0),.51);
  layer.boundingSphere.radius+=.13;
  layer.castShadow=false;layer.receiveShadow=sleeve.receiveShadow;
  layer.visible=false;layer.raycast=()=>{};arm.add(layer);this.layer=layer;
 }
 show(arm:T.Object3D,q:Cue,clock:number,launchedAge:number,accepted:boolean,reduced:boolean,camera?:T.Camera){
  if(this.dead)return;
  const gain=yinArmGain(q,launchedAge,accepted);
  if(gain>.09&&!this.layer)this.attach(arm);
  const layer=this.layer;if(!layer)return;
  const active=gain>.09&&Number.isFinite(clock)&&layer.parent===arm;
  layer.visible=active;
  layer.morphTargetInfluences![0]=active?gain:0;
  this.gain.value=active?gain:0;this.time.value=active&&!reduced?clock:0;
  if(active&&arm.parent){
   arm.parent.updateWorldMatrix(true,false);
   this.centre.value.setFromMatrixPosition(arm.parent.matrixWorld);
   this.outward.value.set(1,0,0).transformDirection(arm.parent.matrixWorld);
   if(camera){this.gleams??=new HuanglongYinArmStreaks();this.gleams.draw(arm,camera,gain,this.time.value);}
   else this.gleams?.hide();
  }else this.gleams?.hide();
 }
 hide(){
  this.gleams?.hide();
  if(!this.layer)return;
  this.layer.visible=false;this.layer.morphTargetInfluences![0]=0;this.gain.value=this.time.value=0;
 }
 dispose(){
  if(this.dead)return;this.hide();this.dead=true;this.gleams?.dispose();this.gleams=undefined;
  this.layer?.removeFromParent();this.layer?.geometry.dispose();this.layer?.material.dispose();this.layer=undefined;
 }
}
