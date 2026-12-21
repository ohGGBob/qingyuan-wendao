import * as T from 'three';
import {StoneBatch,type Point} from './HuanglongGeometry';
import {SIEGE_BEAST} from './HuanglongSiegeVista';
import {WAR_BEAST_TOP,warBeast,type WarBeastLimb} from './HuanglongWarAssets';

// Reuse the exterior giant without changing S1 or adding a selectable foe.
// Change to compact-map scale only inside the original mist, so the same
// figure stands inside the *first existing* hole, without modifying fog.
export const BEAST_RUSH_SITE={
 start:SIEGE_BEAST,stop:{x:3.8,z:-29.05},scaleXZ:.365,scaleY:.46,
 crest:[.023,WAR_BEAST_TOP,5.33],hornBase:[.009,2.99,4.84],
 brow:[0,3.71,3.62],muzzle:[0,1.88,5.46],roofGap:3.29,
} as const;
export type BeastRushMode='off'|'collar'|'march'|'brace';
export type BeastRushPoint='hornBase'|'hornTip'|'brow'|'cross'|'muzzle'|'origin'|'leftFlank'|'rightFlank'|'chest';
export type BeastRushCue=Readonly<{mode:BeastRushMode;progress:number;clock:number;ring?:number;brace?:number}>;
const {clamp,lerp,smoothstep:s,smootherstep:ss}=T.MathUtils;
const {atan,exp,sin,cos,tan,PI}=Math;
const unit=(x:number|undefined)=>typeof x==='number'&&Number.isFinite(x)?clamp(x,0,1):0;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const rise=(n:number,a:number,b:number,c:number,d:number)=>s(n,a,b)*(1-s(n,c,d));
const {stop,start}=BEAST_RUSH_SITE;
const length=stop.z-start.z,turnRate=tan(start.yaw);
const slide=(d:number)=>d<.115?d*d/.23:d>.83?.0575+.715+(d-.83)-(d-.83)**2/.34:d-.0575;
const fullSlide=slide(1);
type Height=(x:number,z:number)=>number;

export function beastRushRoute(mode:BeastRushMode,progress:number,terrain:Height,reduced=false){
 const u=mode==='march'?unit(progress):mode==='brace'?1:0;
 const distance=length*slide(u)/fullSlide;
 const z=start.z+distance;
 const a=(1-exp(-turnRate*distance))/(1-exp(-turnRate*length));
 const x=lerp(start.x,stop.x,a);
 // The front AND trailing hooves have entered the jade ellipsoid at
 // this depth. Finish before the nose reaches the first optical hole.
 const pack=slide(clamp((z+39.60)/5.30,0,1))/fullSlide,xz=lerp(1,BEAST_RUSH_SITE.scaleXZ,pack),yScale=lerp(1,BEAST_RUSH_SITE.scaleY,pack);
 const turned=atan(turnRate*exp(-turnRate*distance));
 const yaw=u>.9999?0:turned*(1-s(u,.66,.92));
 const touchdown=ss(u,.21,.76),dip=.145*rise(u,.045,.245,.49,.697)*(reduced?.45:1);
 const y=lerp(start.y,terrain(x,z)-.04*yScale,touchdown);
 return {u,distance,x,y,z,yaw,xz,yScale,dip,touchdown,exposed:z<=-49||z>=-32.4};
}

// Indexed hide remains unchanged. New black guard plates are local geometry
// with very dark satin edges, not glows and not a collision layer.
function armor(parent:T.Group,material:T.Material,compact:boolean){
 const b=new StoneBatch();
 const rows=[[-3.28,2.56,1.69,1.385],[-2.37,2.47,2.02,1.468],[-1.11,2.39,2.10,1.56],
  [.23,2.68,2.10,1.80],[1.33,2.87,2.03,1.94],[2.26,2.78,1.79,1.70]] as const;
 for(const side of [-1,1])for(let i=0;i<rows.length-1;i++){
  const [z,y,w,h]=rows[i],end=rows[i+1];
  const lower=i%3===0?1.56:1.46;
  const p=(r:number,q:number,l:number):Point=>{
   const a=lerp(.24+(i%2)*.054,lower,r);
   const xx=(lerp(w,end[2],q)+l+.066)*sin(a);
   const yy=lerp(y,end[1],q)+(lerp(h,end[3],q)+l+.065)*cos(a);
   return [side*xx,yy,lerp(z,end[0],q)+.17*r*sin(i*.72+r*.77)];
  };
  const steps=compact?3:6;
  for(let t=0;t<steps;t++){
   const l=t/steps,u=(t+1)/steps;
   for(let f=0;f<2;f++){
    const e=f===0?.08:.47,g=f===0?.47:.967;
    const a=p(l,e,.014),c=p(u,e,.014),d=p(u,g,.013),f0=p(l,g,.013);
    b.quad(a,c,d,f0,i%2?0x232a2d:0x2b3133,.84,1.1);
   }
   b.quad(p(l,.867,.033),p(u,.867,.033),p(u,.946,.036),p(l,.946,.036),
     i%3===0?0x464747:0x3c4141,.78,1.06);
  }
 }
 const m=b.finish(parent,'闯阵 · 乌甲叠片',material);
 m.castShadow=false;m.receiveShadow=false;m.raycast=()=>{};
 return m;
}

// A shallow puff below the paws follows exterior departure only. It cannot
// clear or clip the optical volume and owns no global fog/collider state.
function rushingCloud(parent:T.Group,compact:boolean){
 const g=new T.PlaneGeometry(12.8,12,compact?8:15,compact?4:7);
 g.rotateX(-PI/2);
 const pos=g.attributes.position;
 for(let i=0;i<pos.count;i++){
  const [x,z]=[pos.getX(i),pos.getZ(i)];pos.setY(i,.13*sin(z*.82)+.11*cos(x*.91+z*.63));
 }
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,
  uniforms:{strength:{value:0},tide:{value:0}},
  vertexShader:`
   varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
   varying vec2 p;uniform float strength,tide;
   void main(){
    float f=1.-smoothstep(.18,1.04,length(vec2(p.x,p.y*1.12))+
     .10*sin(14.*p.x-6.*p.y+tide*.6)+.077*sin(8.*p.y-8.*p.x-tide));
    float w=.48+.26*sin(7.*p.x+8.*p.y-tide*.84)+.18*cos(p.x*17.+p.y*12.+tide*.61);
    vec3 sky=mix(vec3(.14,.28,.36),vec3(.39,.56,.63),f);
    gl_FragColor=vec4(sky,strength*f*(.16+.38*w));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }
  `});
 const m=new T.Mesh(g,material);
 m.name='闯阵 · 起步蓝云';m.raycast=()=>{};m.renderOrder=3;
 parent.add(m);
 return m;
}

export class HuanglongBeastRush{
 readonly root=new T.Group();
 private readonly form=new T.Group();
 private readonly limbs:WarBeastLimb[]=[];
 private readonly material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x212122,emissiveIntensity:.43});
 private readonly beast;
 private readonly plates;
 private readonly cloud;
 private readonly ring;
 private readonly eyes:[T.Mesh<T.SphereGeometry,T.MeshBasicMaterial>,T.Mesh<T.SphereGeometry,T.MeshBasicMaterial>];
 private readonly rest:Float32Array;
 private readonly flank:[T.Vector3,T.Vector3];
 private readonly chest=v();
 private readonly readAnchor=v();
 private readonly readRing=v();
 private lastStride=NaN;
 private dead=false;
 private active=false;

 constructor(parent:T.Object3D,private terrain:Height,private reduced:boolean,compact:boolean){
  this.root.name='破阵 · 巨犀踏雾';this.root.visible=false;this.root.add(this.form);parent.add(this.root);
  this.beast=warBeast(this.form,compact,this.material,this.limbs);
  this.beast.name='巨犀 · 可落足主网格';
  this.beast.geometry.boundingBox?.expandByScalar(1.05);
  this.beast.geometry.boundingSphere!.radius+=1.05;
  this.rest=Float32Array.from(this.beast.geometry.getAttribute('position').array);
  this.plates=armor(this.form,this.material,compact);
  const nearest=(m:T.Mesh,at:T.Vector3)=>{
   const point=v(),result=v();
   let best=Infinity;
   const p=m.geometry.getAttribute('position');
   for(let i=0;i<p.count;i++){
    point.fromBufferAttribute(p,i);const d=point.distanceToSquared(at);
    if(d<best){result.copy(point);best=d;}
   }
   return result;
  };
  this.flank=[nearest(this.plates,v(-1.91,3.18,1.51)),nearest(this.plates,v(1.91,3.18,1.51))];
  this.chest.copy(nearest(this.beast,v(0,1.22,4.91)));
  const metal=new T.MeshLambertMaterial({color:0xd6a332,emissive:0xe78e18,emissiveIntensity:.62,side:T.FrontSide});
  this.ring=new T.Mesh(new T.TorusGeometry(.514,.061,compact?6:10,compact?30:58),metal);
  this.ring.name='闯阵 · 约束独角的金圈';
  this.ring.position.set(...BEAST_RUSH_SITE.hornBase);
  this.ring.quaternion.setFromUnitVectors(v(0,0,1),v(.05,.965,.24).normalize());
  this.ring.raycast=()=>{};this.form.add(this.ring);
  const glass=new T.SphereGeometry(1,compact?6:10,compact?4:6);
  const red=new T.MeshBasicMaterial({color:0x5b846a,toneMapped:false});
  const eye=(sign:number)=>{
   const mesh=new T.Mesh(glass,red);
   mesh.name='巨犀 · 眼色变更';mesh.position.set(1.271*sign,2.619,3.791);
   mesh.scale.set(.022,.057,.106);mesh.rotation.y=-sign*.31;
   mesh.raycast=()=>{};this.form.add(mesh);
   return mesh;
  };
  this.eyes=[eye(-1),eye(1)];this.cloud=rushingCloud(this.root,compact);
 }

 private stride(r:ReturnType<typeof beastRushRoute>,mode:BeastRushMode,brace:number){
  const balance=mode==='march'?rise(r.u,.565,.755,.953,.999):0;
  const strideCode=r.distance+brace*.001;
  if(this.lastStride===strideCode)return;
  this.lastStride=strideCode;
  const p=this.beast.geometry.getAttribute('position'),cycle=.96,duty=.67;
  for(const limb of this.limbs){
   // The planted part of the gait retreats along the local spine at the
   // same slope as the center advances. Only the lifted hoof swings forward.
   const offset=(limb.fore?.0:.48)+(limb.side<0?.13:.63);
   const phi=(r.distance/cycle+offset)%1,down=phi<duty;
   const f=clamp((phi-duty)/(1-duty),0,1);
   const amp=duty*cycle/(2*r.xz);
   const side=down?amp*(1-2*phi/duty):lerp(-amp,amp,ss(f,0,1));
   const h=down?0:(this.reduced?.23:.38)*sin(PI*f)**1.21/r.yScale;
   for(let i=limb.start;i<limb.end;i++){
    const x=this.rest[i*3],y=this.rest[3*i+1],z=this.rest[3*i+2];
    const w=1-s(y,.42,2.54);
    const give=(limb.fore?.093:.039)*brace*s(y,.18,1.36)*(1-s(y,1.59,2.7));
    p.setXYZ(i,x,y+w*h*balance-give,z+w*side*balance);
   }
  }
  p.needsUpdate=true;
  this.beast.geometry.computeVertexNormals();
 }

 update(cue:BeastRushCue){
  if(this.dead)return;
  if(cue.mode==='off'||!['collar','march','brace'].includes(cue.mode)||!Number.isFinite(cue.progress+cue.clock)){
   this.root.visible=this.active=false;return;
  }
  this.root.visible=this.active=true;
  const storyLock=cue.mode!=='collar',ring=storyLock?1:unit(cue.ring);
  const charge=storyLock?1:s(ring,.70,.97),braced=cue.mode==='brace'?unit(cue.brace):0;
  const r=beastRushRoute(cue.mode,cue.progress,this.terrain,this.reduced);
  const tilt=braced*(this.reduced?.028:.047);
  // Keep the braced front hooves above terrain without an invented fall.
  this.form.position.set(r.x,r.y+sin(tilt)*2.88*r.xz,r.z);
  this.form.scale.set(r.xz,r.yScale,r.xz);
  this.form.rotation.set(r.dip+tilt,r.yaw,0,'YXZ');
  this.ring.visible=ring>.76;
  this.ring.scale.setScalar(lerp(1.76,.994,s(ring,.76,1)));
  this.ring.material.emissiveIntensity=.59+.51*charge;
  this.eyes[0].material.color.setRGB(.142+.82*charge,.239*(1-charge)+.012,.162*(1-charge)+.016);
  this.cloud.visible=r.u<.39&&cue.mode!=='brace';
  this.cloud.position.set(r.x,r.y-.37,r.z-.65);
  this.cloud.material.uniforms.strength.value=(1-ss(r.u,.13,.39))*.87;
  this.cloud.material.uniforms.tide.value=this.reduced?.12:cue.clock*.57;
  this.stride(r,cue.mode,braced);
  this.root.updateMatrixWorld(true);
 }

 private localAnchor(name:BeastRushPoint,out:T.Vector3){
  const a=BEAST_RUSH_SITE;
  if(name==='origin')return out.set(0,0,0);
  if(name==='hornTip')return out.set(...a.crest);
  if(name==='hornBase')return out.set(...a.hornBase);
  if(name==='muzzle')return out.set(...a.muzzle);
  if(name==='leftFlank'||name==='rightFlank')return out.copy(this.flank[name==='leftFlank'?0:1]);
  if(name==='chest')return out.copy(this.chest);
  return out.set(...a.brow);
 }
 // Not a target registry: anchor positions exist only in this active shot.
 point(name:BeastRushPoint,out:T.Vector3){
  if(!this.active||this.dead)return out.set(NaN,NaN,NaN);
  this.form.localToWorld(this.localAnchor(name,out));
  if(name==='cross')out.y+=BEAST_RUSH_SITE.roofGap;
  return out;
 }
 // A rush scene may ask for an intended *future* surface anchor, for an
 // outside stationary array emitter. Unlike point(), this does not seek
 // the visible pose or alter the actual mesh.
 routePoint(name:BeastRushPoint,progress:number,out:T.Vector3){
  if(!this.active||this.dead||!Number.isFinite(progress))return out.set(NaN,NaN,NaN);
  const r=beastRushRoute('march',progress,this.terrain,this.reduced);
  this.localAnchor(name,out);
  out.set(out.x*r.xz,out.y*r.yScale,out.z*r.xz)
   .applyEuler(new T.Euler(r.dip,r.yaw,0,'YXZ'));
  out.x+=r.x;out.y+=r.y;out.z+=r.z;
  if(name==='cross')out.y+=BEAST_RUSH_SITE.roofGap;
  return out;
 }

 get ringFitted(){
  if(!this.active||this.dead||!this.ring.visible||Math.abs(this.ring.scale.x-.994)>.002)return false;
  return this.ring.getWorldPosition(this.readRing).distanceToSquared(this.point('hornBase',this.readAnchor))<1e-7;
 }
 get atFirstGap(){
  if(!this.active||this.dead)return false;
  const at=this.point('origin',this.readAnchor);
  return Math.hypot(at.x-stop.x,at.z-stop.z)<.035&&
   at.y>=this.terrain(at.x,at.z)-.023&&at.y<this.terrain(at.x,at.z)+.09&&Math.abs(this.form.rotation.y)<.065;
 }
 dispose(){
  if(this.dead)return;
  this.dead=true;this.active=this.root.visible=false;this.root.removeFromParent();this.root.clear();
  this.beast.geometry.dispose();this.plates.geometry.dispose();this.material.dispose();
  this.ring.geometry.dispose();this.ring.material.dispose();
  this.eyes[0].geometry.dispose();this.eyes[0].material.dispose();
  this.cloud.geometry.dispose();this.cloud.material.dispose();
 }
}
