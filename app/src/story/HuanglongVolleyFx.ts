import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BREACH_RADIUS} from '../world/HuanglongBreach';

export type HuanglongVolleyMode='off'|'horizon'|'formation'|'link'|'launch'|'aftermath';
export type HuanglongVolleyState=Readonly<{
 mode:HuanglongVolleyMode;age:number;clock:number;banners?:readonly T.Vector3[];
}>;
export type HuanglongVolleyCounts=Readonly<{formed:number;lit:number;launched:number;impacts:number}>;

export const volleyOut=[.56,.72,.88,1.04,1.20,1.36] as const;
export const volleyGround=[1.43,1.65,1.87,2.09,2.31,2.53] as const;
const merge=[.74,.81,.88,.95,1.02,1.10] as const;
const hills=[21,21.026315689,21.710525513,22.5,23.289474487,23.973684311] as const;
const hillZ=[-29,-24,-19,-14,-9,-4] as const;
const hit=hills.map((y,i)=>new T.Vector3(3.8,y+.028,hillZ[i]));
const stars=[
 [-10.8,55.30,-64.0,1.35],[-6.1,56.45,-65.5,1.25],[-2.25,54.38,-63.3,1.45],
 [2.38,56.16,-65.0,1.44],[7.10,55.2,-64.6,1.49],[11.81,55.8,-63.9,1.32],
 [-17.40,59.43,-66.9,1.05],[-13.8,60.48,-66.4,.99],[-9.38,59.92,-66.8,1.02],
 [-4.89,60.31,-68.4,1.07],[.69,60.65,-66.5,1.19],[5.02,60.06,-67.2,1.15],
 [10.42,59.79,-68.55,1.04],[14.65,60.36,-66.48,1.01],[17.7,58.91,-65.93,.91],
 [-16.28,54.27,-62.66,1.08],[-12.4,54.45,-68.0,.99],[-7.92,53.2,-63.31,1.04],
 [-3.9,57.86,-69.84,1.04],[.86,53.41,-62.00,1.32],[5.04,53.44,-61.81,1.06],
 [9.80,53.76,-61.57,1.12],[14.35,54.04,-61.32,1.06],[17.76,55.78,-61.96,.94],
] as const;
const max=stars.length,p=()=>new T.Vector3();
const sky=stars.map(([x,y,z])=>new T.Vector3(x,y,z));
const links=merge.map((_,i)=>{
 const a=i*Math.PI/3;
 return new T.Vector3(2.8*Math.cos(a),50.89+.083*Math.sin(a),-61+2.8*Math.sin(a));
});
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(a:number,b:number,t:number)=>T.MathUtils.smoothstep(t,a,b);
const finite=(a:T.Vector3|undefined):a is T.Vector3=>!!a&&Number.isFinite(a.x+a.y+a.z);
const hide=(v:T.Vector3)=>v.set(NaN,NaN,NaN);

const sphereVertex=/* glsl */`
 attribute vec4 kindle;
 varying vec3 flow;
 varying vec3 n;
 varying vec3 viewRay;
 varying vec4 heat;
 void main(){
  vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*eye;
  flow=position;heat=kindle;
  n=normalMatrix*mat3(instanceMatrix)*normal;
  viewRay=-eye.xyz;
 }`;
const sphereFragment=/* glsl */`
 uniform float t;
 varying vec3 flow;
 varying vec3 n;
 varying vec3 viewRay;
 varying vec4 heat;
 void main(){
  vec3 p=normalize(flow);
  // Turn each knot of flame about a different axis. A common screen
  // wave made the twenty-four embers look like copies of the same bead.
  float seed=heat.y*6.2831853;
  float time=.61*t+seed;
  float tilt=seed*2.38+.31*time;
  p.xz=mat2(cos(time),-sin(time),sin(time),cos(time))*p.xz;
  p.xy=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*p.xy;
  vec3 cell=p*3.75+vec3(seed,seed*3.6,-seed*2.);
  vec3 twist=sin(cell.zxy*1.29+1.12*cos(cell.yzx-.76*time)+time);
  vec3 fold=cell+1.11*twist;
  float cloud=dot(sin(fold+cos(fold.yzx*1.4+time)),vec3(.40,.31,.29));
  float slag=dot(sin(2.61*fold.zxy-time+2.4*twist),cos(2.08*fold+time))*.333;
  float fine=sin(dot(vec3(15.,-7.,5.),p)+4.5*slag-1.84*time);
  float fissure=abs(cloud+.21*slag+.046*fine);
  float seam=1.-smoothstep(.022,.10+min(.083,.22*fwidth(fissure)),fissure);
  float hot=1.-smoothstep(.03,.43,fissure);
  float face=clamp(dot(normalize(n),normalize(viewRay)),0.,1.);
  float limb=1.-smoothstep(.02,.48,face);
  float fed=smoothstep(.03,.48,heat.w);
  float glow=clamp(.28*heat.z+.72*fed,0.,1.);
  vec3 body=mix(vec3(.062,.004,.003),vec3(.49,.034,.004),.62+.36*cloud);
  body+=hot*vec3(.37,.073,.005)+seam*vec3(.34,.22,.022);
  body+=glow*(.17+.81*hot)*vec3(.66,.35,.051);
  body+=glow*seam*vec3(.11,.21,.12);
  body=mix(body,vec3(.86,.17,.009)+fed*vec3(.35,.28,.08),limb*.89);
  // Fade only the plunging cores near the mist, not the whole skyline.
  float lost=smoothstep(1.67,2.,heat.w);
  if(heat.x<.01)discard;
  gl_FragColor=vec4(body*(.65+.35*heat.x),1.-.52*lost);
 }`;
const haloVertex=/* glsl */`
 attribute vec4 kindle;
 varying vec2 uv2;
 varying vec4 heat;
 void main(){
  vec4 eye=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
  float r=length(instanceMatrix[0].xyz)*(1.49+.13*kindle.z);
  eye.xy+=position.xy*r;
  uv2=uv*2.-1.;heat=kindle;
  gl_Position=projectionMatrix*eye;
 }`;
const haloFragment=/* glsl */`
 uniform float t;
 varying vec2 uv2;
 varying vec4 heat;
 void main(){
  float a=atan(uv2.y,uv2.x+1.e-6);
  float d=length(uv2);
  float fed=smoothstep(.04,.46,heat.w);
  float id=heat.y*6.2831853;
  float time=t*(.71+.31*fed)+id;
  float curl=a+.22*sin(3.*a+time)+.78*(d-.58);
  float flare=.5+.5*cos(11.*curl-1.69*time+sin(7.*a+id));
  float split=.5+.5*sin(23.*a-2.24*time+sin(4.*a+.74*time));
  float flame=.60+.033*split+.11*flare+.079*fed;
  float torch=1.-smoothstep(flame-.078,flame+.115,d);
  float seam=1.-smoothstep(.002,.027,abs(d-.697-.047*sin(6.*a+time)));
  float edge=1.-smoothstep(.56,.78,d);
  float sparks=smoothstep(.94,.99,flare)*smoothstep(.63,.91,split);
  float air=1.-smoothstep(.81,1.,d);
  float fire=air*(.21*torch+.33*edge+.18*sparks+fed*(.33*torch+.35*seam+.27*sparks));
  vec3 c=mix(vec3(.51,.032,.004),vec3(1.16,.31,.016),edge);
  c+=fed*vec3(.17,.27,.055)*max(edge,seam);
  gl_FragColor=vec4(c,min(.95,fire)*heat.x*(1.-.79*smoothstep(1.68,2.,heat.w)));
 }`;
const bannerVertex=/* glsl */`
 attribute vec3 filamentDir;
 attribute vec4 emberData;
 varying vec4 stroke;
 varying float along;
 attribute float phase;
 void main(){
  vec4 eye=modelViewMatrix*vec4(position,1.);
  vec3 d=mat3(modelViewMatrix)*filamentDir;
  vec2 dv=d.xy*(-eye.z)+d.z*eye.xy;
  vec2 dir=vec2(-dv.y,dv.x)*inversesqrt(max(1.e-10,dot(dv,dv)));
  eye.xy+=dir*emberData.x*max(emberData.y,-eye.z*.00048);
  gl_Position=projectionMatrix*eye;
  stroke=emberData;along=phase;
 }`;
const bannerFragment=/* glsl */`
 uniform float t;
 varying vec4 stroke;
 varying float along;
 void main(){
  float a=abs(stroke.x);
  float curl=sin(along*17.-t*6.8+stroke.x*3.5);
  float core=1.-smoothstep(.06,.32+.047*curl,a);
  float sheath=1.-smoothstep(.24,.96,a);
  float redSeam=1.-smoothstep(.035,.16,abs(a-.53-.095*curl));
  float forward=pow(max(0.,.5+.5*cos(along*18.-t*8.)),5.);
  float flare=clamp(core+.42*redSeam,0.,1.);
  vec3 red=mix(vec3(.22,.005,.004),vec3(1.22,.11,.012),flare);
  red+=vec3(.19,.26,.07)*forward*core;
  vec3 fall=mix(vec3(.39,.033,.003),vec3(1.21,.46,.035),core);
  fall+=vec3(.21,.21,.034)*redSeam;
  float veil=mix(.59+.33*sheath,.39+.25*sheath,stroke.w);
  float alpha=(sheath*veil+.48*core+.32*redSeam)*stroke.z;
  gl_FragColor=vec4(mix(red,fall,stroke.w),min(.98,alpha));
 }`;
// A shallow wreath of cinders at the foot of each existing column.
// Draw the foot and the column with one instance: no seventh impact,
// no change to terrain, fog, selection, height checks, or shot timing.
function columnShape(low:boolean){
 const n=low?11:18;
 const gust=new T.CircleGeometry(1,n*2).rotateX(-Math.PI/2).translate(0,-.5,0);
 const fire=new T.CylinderGeometry(1,1,1,n,low?5:9,true);
 const geometry=mergeGeometries([gust,fire],false);
 gust.dispose();fire.dispose();
 return geometry;
}
const shaftVertex=/* glsl */`
 attribute vec4 ignite;
 uniform float t;
 varying vec3 w;
 varying vec3 n;
 varying vec3 v;
 varying vec4 fuse;
 varying float foot;
 void main(){
  vec3 q=position;
  float a=position.y+.5;
  foot=step(.50,normal.y);
  if(foot>.5){
   // The six warming feet fit inside the local breach radius. Keep the
   // shallow heat shimmer above the rise of this stretch of the ridge.
   float span=${BREACH_RADIUS.toFixed(3)}*.925*ignite.z;
   q.xz*=span/max(.01,length(instanceMatrix[0].xyz));
   q.y+=(.024+.169*span)/max(.01,length(instanceMatrix[1].xyz));
  }else{
   float flow=6.2*a-1.7*t+ignite.w;
   float whorl=sin(3.*atan(q.z,q.x)+flow);
   float heft=.73+.32*cos(4.8*a-.53)+.083*cos(14.*a+.1);
   q.xz*=heft*(1.+.21*whorl);
   q.x+=.19*a*sin(a*8.+t*.92+ignite.w);
   q.z+=.13*a*cos(a*8.1-t*.71+ignite.w);
  }
  vec4 eye=modelViewMatrix*instanceMatrix*vec4(q,1.);
  gl_Position=projectionMatrix*eye;
  v=-eye.xyz;n=normalMatrix*mat3(instanceMatrix)*normal;
  w=vec3(position.x,a,position.z);fuse=ignite;
 }`;
const shaftFragment=/* glsl */`
 uniform float t;
 varying vec3 w;
 varying vec3 n;
 varying vec3 v;
 varying vec4 fuse;
 varying float foot;
 void main(){
  float y=w.y;
  float a=atan(w.z,w.x+1.e-6);
  float time=t+.43*fuse.w;
  if(foot>.5){
   float d=length(w.xz);
   float curl=5.*a-.86*time+2.7*d+.97*sin(3.*a+.43*time);
   float noise=.49+.27*sin(curl)+.18*cos(13.*a+.7*time-6.2*d);
   float front=d+.026*sin(curl)+.013*cos(15.*a+time)+.012*sin(3.*a+2.1*time);
   float lip=1.-smoothstep(.009,.086,abs(front-.866));
   float trough=1.-smoothstep(.095,.23,abs(front-.773));
   float heat=1.-smoothstep(.21,.91,d);
   float flecks=pow(max(0.,sin(27.*a+.85*time+d*7.)),5.);
   float split=smoothstep(.28,.88,noise);
   float edge=lip*(.38+.62*split);
   float trace=pow(max(0.,cos(7.*a+.85*time-d*12.)),6.);
   float breath=(1.-smoothstep(.1,.95,fuse.z))*(.24+.76*noise);
   // A few yellow-green fragments are swallowed at first contact.
   // Leave the actual floor visible after the initial wave passes.
   vec3 c=mix(vec3(.019,.005,.003),vec3(.145,.022,.008),split);
   c+=vec3(1.32,.35,.015)*edge;
   c+=vec3(.34,.073,.004)*trace*heat;
   c+=vec3(.56,.14,.012)*flecks*split*smoothstep(.48,.89,d);
   c=mix(c,vec3(.78,.88,.095),breath*flecks);
   float alpha=.19*heat+.19*trace*heat+.86*trough+.11*flecks*split+.18*breath;
   alpha*=sqrt(fuse.x)*(1.-smoothstep(.91,1.,d));
   gl_FragColor=vec4(c,min(alpha,.91));
   return;
  }
  // A vivid narrow inner plume against darker, torn red tongues. Vary
  // the curl per impact; never ask the global sky exposure for contrast.
  float roll=sin(5.*a+13.*y-4.*time)+.47*cos(9.*a-22.*y+6.*time);
  float twist=.54+.39*sin(5.*a+19.*y-5.1*time+1.35*roll);
  float storm=.50+.31*sin(12.*a-12.*y+8.*time+2.1*twist)+.16*cos(27.*a+28.*y-9.1*time);
  float spine=smoothstep(.43,.88,twist)*(.45+.55*storm);
  float facing=abs(dot(normalize(n),normalize(v)));
  float tip=1.-smoothstep(.58,1.03,y+.095*roll-.11*storm);
  float base=smoothstep(.001,.042,y)*exp(-2.02*y);
  float shade=smoothstep(.20,.80,.31*storm+.78*spine+.19*base+.24*facing);
  vec3 c=mix(vec3(.13,.006,.002),vec3(1.28,.27,.007),shade);
  c+=vec3(.38,.61,.14)*smoothstep(.46,.89,spine+.14*base);
  float opening=1.-smoothstep(.20,.74,fuse.y);
  c+=vec3(.28,.28,.095)*base*opening;
  float coat=(.38*spine+.34*storm+.56)*(.88+.12*facing);
  // At nadir the torn shell is seen end-on: let the flame thin so
  // the rim of the breach and its floor read through the open column.
  float nadir=smoothstep(.81,.99,viewMatrix[1].z);
  float alpha=(coat+.27*base)*tip*fuse.x*(1.-.75*nadir);
  gl_FragColor=vec4(c,min(.98,alpha));
 }`;

type HeatMesh=T.InstancedMesh<T.BufferGeometry,T.ShaderMaterial>;
function hot(g:T.BufferGeometry,capacity:number,name:string,vertexShader:string,fragmentShader:string,attribute:string,transparent:boolean){
 const ar=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
 g.setAttribute(attribute,ar);
 const material=new T.ShaderMaterial({name,uniforms:{t:{value:0}},vertexShader,fragmentShader,
  transparent,depthWrite:!transparent,depthTest:true,toneMapped:false,forceSinglePass:true,side:transparent?T.DoubleSide:T.FrontSide});
 const mesh=new T.InstancedMesh(g,material,capacity);
 mesh.count=0;mesh.name=name;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 return {mesh,ar};
}
function streams(res:number){
 const geometry=new T.BufferGeometry(),capacity=res*12,index:number[]=[];
 const buffer=(key:string,size:number)=>{
  const a=new T.BufferAttribute(new Float32Array(capacity*size*2),size).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute(key,a);return a;
 };
 const at=buffer('position',3),filamentDir=buffer('filamentDir',3),emberData=buffer('emberData',4),phase=buffer('phase',1);
 for(let i=0;i<12;i++)for(let k=0;k<res-1;k++){
  const a=(i*res+k)*2;
  index.push(a,a+1,a+2,a+2,a+1,a+3);
 }
 geometry.setIndex(index);geometry.setDrawRange(0,0);
 const mat=new T.ShaderMaterial({name:'六火幡 · 赤线流焰',uniforms:{t:{value:0}},depthTest:true,depthWrite:false,
  transparent:true,toneMapped:false,forceSinglePass:true,side:T.DoubleSide,vertexShader:bannerVertex,fragmentShader:bannerFragment});
 const mesh=new T.Mesh(geometry,mat);mesh.frustumCulled=false;
 return {mesh,at,filamentDir,emberData,phase,geometry};
}

/** Adapted scale only: 24 standing in for “dozens”, six of those
 * fed after formation. Real touches are exposed for the matte only.
 * No scene-wide light, damage, inventory or script state. */
export class HuanglongVolleyFx {
 private readonly sun;
 private readonly halo;
 private readonly shaft;
 private readonly ribbon;
 private readonly centers=Array.from({length:max},p);
 private readonly weight=new Float32Array(max);
 private readonly active=new Uint8Array(6);
 // The camera cut resets page age. Ground heat follows the first
 // rendered impact instead, just like the mist in HuanglongBreach.
 // This is a visual clock only, never a contact or progress witness.
 private readonly heatAt=new Float64Array(6).fill(NaN);
 private readonly tops=Array.from({length:6},p);
 private mask=0;
 private readonly mat=new T.Matrix4();
 private readonly angle=new T.Quaternion();
 private readonly scale=p();
 private readonly point=p();private readonly n=p();private readonly d=p();
 private readonly head=p();
 private readonly segments:number;
 private readonly radii:number[];
 private readonly radiusBase:number;
 private readonly counts={formed:0,lit:0,launched:0,impacts:0};
 private dead=false;private curves=0;
 constructor(parent:T.Object3D,private reduced:boolean,compact:boolean){
  const low=compact||reduced;this.segments=low?12:20;
  const g=new T.IcosahedronGeometry(1,low?1:2);
  g.computeBoundingBox();
  this.radiusBase=-(g.boundingBox?.min.y??-1);
  this.sun=hot(g,max,'天际 · 炽阳',sphereVertex,sphereFragment,'kindle',false);
  // Composite flame surfaces after the transparent mist sheet (16).
  // Keep real geometry depth tests/writes so an intervening peak or a
  // nearer globe still hides the far flame and its camera-facing corona.
  this.sun.mesh.material.transparent=true;
  this.sun.mesh.renderOrder=28;
  this.halo=hot(new T.PlaneGeometry(2,2),max,'炽阳 · 焰冠',haloVertex,haloFragment,'kindle',true);
  this.shaft=hot(columnShape(low),6,'六触 · 火柱',shaftVertex,shaftFragment,'ignite',true);
  this.ribbon=streams(this.segments);
  this.radii=stars.map(item=>item[3]);
  this.halo.mesh.renderOrder=29;this.shaft.mesh.renderOrder=31;this.ribbon.mesh.renderOrder=32;
  parent.add(this.sun.mesh,this.halo.mesh,this.shaft.mesh,this.ribbon.mesh);
  this.hideAll();
 }
 private hideAll(){
  const c=this.counts;
  c.formed=c.lit=c.launched=c.impacts=0;
  this.active.fill(0);this.weight.fill(0);this.mask=0;
  for(const node of this.centers)hide(node);
  for(const node of this.tops)hide(node);
  for(const v of [this.sun,this.halo,this.shaft]){v.mesh.count=0;v.mesh.visible=false}
  this.ribbon.mesh.visible=false;this.ribbon.geometry.setDrawRange(0,0);
 }
 private trajectory(out:T.Vector3,i:number,u:number,heat:number){
  const src=sky[i],end=hit[i],s=clamp(u);
  const along=s*(.82+.18*s);
  const fall=s**1.33;
  const final=this.radii[i]*(1+.092*heat)*this.radiusBase;
  out.lerpVectors(src,end,along);
  out.x+=Math.sin(Math.PI*s)*.46*Math.sin(i*2.31+.4);
  out.y=T.MathUtils.lerp(src.y,end.y+final,fall);
  return out;
 }
 private corium(body:HeatMesh,num:number,center:T.Vector3,r:number,by:number){
  this.mat.compose(center,this.angle,this.scale.set(r,r*by,r));body.setMatrixAt(num,this.mat);
 }
 private stripe(i:number,from:T.Vector3,to:T.Vector3,advance:number,alpha:number,clock:number,ember:boolean,current=0){
  if(alpha<.012||advance<=.005||this.curves>=12)return;
  const res=this.segments,m=this.ribbon;
  const tail=ember?Math.min(current,.24+.11*(1-current)):0;
  const fixedClock=this.reduced?0:clock;
  for(let k=0;k<res;k++){
   const f=k/(res-1),along=f*advance,near=Math.min(1,(k+1)/(res-1))*advance;
   if(ember){
    this.trajectory(this.point,i,current-tail*(1-f),1);
    this.trajectory(this.n,i,current-tail*(1-Math.min(1,(k+1)/(res-1))),1);
    if(k===res-1)this.trajectory(this.n,i,current-Math.min(current,.009),1);
   }else{
    const ripple=(n:number)=>Math.sin(Math.PI*n)*(.039+.054*(this.reduced?.15:1)*Math.sin(16.*n-i*.71+fixedClock*2.2));
    this.point.lerpVectors(from,to,along);this.point.y+=ripple(along);
    this.n.lerpVectors(from,to,near);this.n.y+=ripple(near);
    if(k===res-1)this.n.subVectors(from,to).multiplyScalar(.005).add(this.point);
   }
   this.d.subVectors(this.n,this.point);
   // The very last tangent was sampled backwards, twisting only the
   // last quad. Keep both endpoints fixed and face the head forwards.
   if(k===res-1)this.d.negate();
   if(this.d.lengthSq()<1e-9)this.d.subVectors(to,from);
   this.d.normalize();
   const taper=ember?.12+.88*f**1.22:1-.43*f;
   const span=(ember?.89:.187)*taper*(this.reduced?.88:1);
   const light=ember?alpha*(.06+.94*smooth(0,.74,f))*(1-.17*smooth(.91,1.,f)):alpha*(.74+.23*Math.sin(Math.PI*f));
   const idx=(this.curves*res+k)*2;
   for(let j=0;j<2;j++){
    const idx2=idx+j;
    m.at.setXYZ(idx2,this.point.x,this.point.y,this.point.z);
    m.filamentDir.setXYZ(idx2,this.d.x,this.d.y,this.d.z);
    m.emberData.setXYZW(idx2,j?1:-1,span,light,ember?1:0);
    m.phase.setX(idx2,along);
   }
  }
  this.curves++;
 }
 update({mode,age,clock,banners}:HuanglongVolleyState):HuanglongVolleyCounts{
  this.hideAll();
  const state=this.counts;
  if(this.dead||mode==='off'||!(age>=0)||!Number.isFinite(age+clock)){
   this.heatAt.fill(NaN);return state;
  }
  const during=mode==='launch'||mode==='aftermath';
  const known=mode==='horizon'||mode==='formation'||mode==='link'||during;
  if(!known){this.heatAt.fill(NaN);return state}
  const t=mode==='aftermath'?2.55+age:age;
  const driveT=this.reduced?.38:clock;
  this.curves=0;
  for(let i=0;i<max;i++){
   const held=i<6;
   const leave=held?volleyOut[i]:Infinity,arrive=held?volleyGround[i]:Infinity;
   const link=held?(during?1:mode==='link'?smooth(merge[i]-.24,merge[i]+.13,t):0):0;
   const flying=held&&during&&t>leave;
   const impacted=flying&&t>=arrive;
   if(held){
    if(during||mode==='link'&&t>=merge[i])state.lit++;
    if(flying)state.launched++;
    if(impacted){
     if(!(this.heatAt[i]<=clock))this.heatAt[i]=clock;
     this.active[i]=1;state.impacts++;
    }else this.heatAt[i]=NaN;
   }
   if(impacted)continue;
   const progress=held?smooth(.074+i*.018,.94+i*.026,age):smooth(.10+i*.015,1.02+i*.024,age);
   const light=mode==='horizon'?progress:1;
   if(light<.025)continue;
   const loc=this.centers[i];
   const detail=mode==='horizon'?.33+.67*light:1;
   const pulse=link*(this.reduced?1:.92+.08*Math.sin(7*clock+i));
   const r=this.radii[i]*detail*(1+.092*(flying?1:pulse));
   let by=1;
   if(flying){
    const u=clamp((t-leave)/(arrive-leave));
    this.trajectory(loc,i,u,1);
    by=1+.20*Math.sin(Math.PI*u);
    this.stripe(i,sky[i],hit[i],1,.95*smooth(0,.10,u),clock,true,u);
   }else{
    loc.copy(sky[i]);
    // No abrupt displacement between the held and airborne segments.
    const calm=during?1-smooth(leave-.15,leave,t):1;
    if(!this.reduced&&held)loc.y+=.11*Math.sin(clock*.92+i*1.71)*calm;
    if(!this.reduced&&!held)loc.y+=.076*Math.sin(clock*.65+i*1.4);
   }
   const slot=state.formed++;
   this.weight[i]=light;
   this.corium(this.sun.mesh,slot,loc,r,by);
   this.corium(this.halo.mesh,slot,loc,r,by);
   const tint=(i*.6180339887)%1;
   const energy=(flying?.85:pulse);
   // A full corona belongs to a real link, not to any of the eighteen
   // resting embers. Do not show a linked emblem before its own merge.
   const seal=held?(flying?1+clamp((t-leave)/(arrive-leave)):during?.50:mode==='link'?.50*smooth(merge[i],merge[i]+.135,t):0):0;
   this.sun.ar.setXYZW(slot,light,tint,energy,seal);
   this.halo.ar.setXYZW(slot,light,tint,energy,seal);
  }
  if(mode==='link'||mode==='launch')for(let i=0;i<6;i++){
   const a=banners?.[i];
   const from=finite(a)?a:links[i];
   const end=this.centers[i];
   const reaches=mode==='link'?smooth(.17+i*.025,merge[i],t):1;
   const power=mode==='link'?smooth(.12+i*.020,.39+i*.02,t):1-smooth(volleyOut[i]-.16,volleyOut[i],t);
   if(finite(end))this.stripe(i,from,end,reaches,.89*power,clock,false);
  }
  let stalks=0;
  if(during)for(let i=0;i<6;i++){
   if(!this.active[i])continue;
   const elapsed=t-volleyGround[i];
   const raise=smooth(.0,.50,elapsed),decay=1-smooth(.58,3.66,elapsed);
   const flare=(.38+.62*smooth(0,.105,elapsed))*decay;
   if(flare<.022)continue;
   const h=(.18+raise*(12.4+2.3*Math.sin(i*1.78+.55)))*(.85+.15*decay);
   const r=(.71+.24*smooth(0,.16,elapsed))*(.90+.18*decay);
   const locus=this.head.copy(hit[i]);locus.y+=h*.5;
   this.corium(this.shaft.mesh,stalks,locus,r,h/r);
   const crest=T.MathUtils.smootherstep(clock-this.heatAt[i],.055,.60);
   this.shaft.ar.setXYZW(stalks,flare,Math.min(elapsed,4),crest,i*1.7);
   if(h>=.60&&flare>.10){this.tops[i].copy(hit[i]);this.tops[i].y+=h;this.mask|=1<<i;}
   stalks++;
  }
  for(const [layer,count] of [[this.sun,state.formed],[this.halo,state.formed],[this.shaft,stalks]] as const){
   layer.mesh.count=count;layer.mesh.visible=count>0;
   layer.mesh.material.uniforms.t.value=driveT;
   layer.ar.needsUpdate=layer.mesh.instanceMatrix.needsUpdate=true;
  }
  const m=this.ribbon;
  m.mesh.visible=this.curves>0;
  m.geometry.setDrawRange(0,this.curves*(this.segments-1)*6);
  m.mesh.material.uniforms.t.value=driveT;
  m.at.needsUpdate=m.emberData.needsUpdate=m.filamentDir.needsUpdate=m.phase.needsUpdate=true;
  return state;
 }
 center(i:number,out:T.Vector3){
  return Number.isInteger(i)&&i>=0&&i<max&&this.weight[i]>.024?out.copy(this.centers[i]):hide(out);
 }
 impact(i:number,out:T.Vector3){
  return Number.isInteger(i)&&i>=0&&i<6&&this.active[i]?out.copy(hit[i]):hide(out);
 }
 /** Actual rendered column since sufficient height, not a timer-only hole. */
 pillar(i:number,out:T.Vector3){
  return Number.isInteger(i)&&i>=0&&i<6&&(this.mask&(1<<i))?out.copy(this.tops[i]):hide(out);
 }
 get pillarMask(){return this.mask}
 dispose(){
  if(this.dead)return;
  this.dead=true;this.hideAll();
  for(const mesh of [this.sun.mesh,this.halo.mesh,this.shaft.mesh,this.ribbon.mesh]){
   mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();
  }
 }
}
