import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s}=T.MathUtils;

// Origin is the lowest point of the silk. The first 30 mm lie against
// the hand; do not center this mesh on the wrist or at the drawstring.
export function blackSachet(){
 const parts:T.BufferGeometry[]=[];
 const add=(source:T.BufferGeometry,hex:number)=>{
  const geo=source.index?source.toNonIndexed():source;
  if(source!==geo)source.dispose();
  const point=geo.getAttribute('position'),color=new T.Color(hex);
  const tint=new T.Float32BufferAttribute(new Float32Array(point.count*3),3);
  for(let i=0;i<point.count;i++)tint.setXYZ(i,color.r,color.g,color.b);
  geo.setAttribute('color',tint);geo.deleteAttribute('uv');
  parts.push(geo);
 };
 const profile=[[0,0],[.011,.0005],[.022,.0019],[.034,.0061],[.046,.0147],[.055,.028],
  [.059,.046],[.057,.067],[.048,.087],[.031,.108],[.019,.117],
  [.018,.128],[.023,.139],[.029,.153],[.025,.157],[0,.153]];
 const silk=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48);
 const p=silk.getAttribute('position');
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(x,z);
  const r=1+(.008+.09*s(y,.04,.12))*Math.sin(9*a+28*y);
  p.setXYZ(i,x*r,y,z*r*.86);
 }
 silk.computeVertexNormals();add(silk,0x151825);
 const thread=0xc1a56c;
 for(const [y,r] of [[.119,.0205],[.124,.0201],[.129,.0205],[.151,.0306]]){
  add(new T.TorusGeometry(r,y===.151?.0012:.0027,5,25).rotateX(Math.PI*.5).scale(1,1,.89).translate(0,y,0),thread);
 }
 add(new T.TorusGeometry(.018,.0025,6,30).translate(0,.173,0),thread);
 for(const side of [-1,1]){
  // A jade fastening and fine silk cords on both faces. The mouth
  // stays shut; no contents, token or equipment are shown or granted.
  const drop=[v(.012,.126,side*.016),v(.023,.106,side*.026),
   v(.016,.084,side*.043),v(-.003,.072,side*.051)];
  add(new T.TubeGeometry(new T.CatmullRomCurve3(drop),12,.0019,4,false),thread);
  add(new T.TorusGeometry(.011,.00175,6,20).translate(-.003,.061,.052*side),thread);
  add(new T.SphereGeometry(.008,11,8).scale(1,1,.64).translate(-.003,.061,.053*side),0x719f95);
 }
 const merged=mergeGeometries(parts);
 for(const g of parts)g.dispose();
 const mesh=new T.Mesh(merged,new T.MeshStandardMaterial({vertexColors:true,metalness:.12,roughness:.66}));
 mesh.name='乌色储物袋 · 未启';
 return mesh;
}

export class HuanglongSachet {
 readonly bag=blackSachet();
 private readonly arc;
 private readonly target=v();
 private readonly delta=v();
 private readonly at=v();
 private readonly reach=v();
 private readonly lift=v();
 private readonly turn=v();
 constructor(parent:T.Group,private reduced:boolean){
  const strips=6,parts=36,count=strips*(parts+1)*2;
  const geometry=new T.BufferGeometry(),indices:number[]=[];
  const points=new T.BufferAttribute(new Float32Array(count*3),3);
  geometry.setAttribute('position',points.setUsage(T.DynamicDrawUsage));
  const color=new T.Float32BufferAttribute(new Float32Array(count*4),4);
  geometry.setAttribute('color',color);
  for(let k=0;k<strips;k++)for(let i=0;i<=parts;i++){
   const m=(k*(parts+1)+i)*2;
   const f=i/parts;
   const a=(.19+.81*s(f,0,.77))*(k%2?.55:.98);
   color.setXYZW(m,1,.78,.23,a);
   color.setXYZW(m+1,1,.47,.05,a*.64);
   if(i<parts)indices.push(m,m+1,m+2,m+1,m+3,m+2);
  }
  geometry.setIndex(indices);
  this.arc=new T.Mesh(geometry,new T.MeshBasicMaterial({
   vertexColors:true,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
   toneMapped:false
  }));
  this.arc.frustumCulled=false;
  this.arc.name='电弧 · 卷袋';
  parent.add(this.bag,this.arc);
  this.arc.visible=this.bag.visible=false;
 }
 private locus(out:T.Vector3,t:number){
  out.copy(this.target).lerp(this.reach,t);
  // In the last tenth of travel clear the fingers, then sink into
  // the open palm instead of passing through the fingertip pads.
  out.y+=.46*Math.sin(Math.PI*t)+.028*(1-Math.exp(-110*(1-t)))*s(t,.90,.976);
  return out;
 }
 update(from:T.Vector3,hand:T.Vector3,boost:number){
  this.bag.visible=Number.isFinite(boost)&&boost>1.83;
  if(!this.bag.visible){this.arc.visible=false;return -1}
  const f=s(boost,2.10,3.60);
  this.target.copy(from);this.target.y-=.077;
  this.reach.copy(hand);
  this.locus(this.bag.position,f);
  this.bag.rotation.set(.25*Math.sin(5*f)*(1-f),-.93+1.64*(1-f),-.28*Math.sin(3.14*f));
  this.arc.visible=boost<3.73;
  if(!this.arc.visible)return f;
  const light=s(boost,1.84,2.08)*(1-s(boost,3.32,3.73));
  this.arc.material.opacity=(this.reduced?.69:1)*light;
  this.turn.copy(hand).sub(from).setY(0).normalize();
  this.turn.set(this.turn.z,0,-this.turn.x);
  const points=this.arc.geometry.getAttribute('position');
  for(let k=0;k<6;k++)for(let i=0;i<=36;i++){
   const u=i/36;
   const progress=f<=0?0:f*Math.max(0,1-(1-u)*.83);
   this.locus(this.at,progress);
   const a=boost*(this.reduced?2:8)+u*17.6+2.39996*k;
   const spread=((.31+.17*k/6)*(1-f)+.073)*(.77+.21*Math.sin(21*u+k));
   const jitter=this.reduced?0:.043*(1-f)*Math.sin(127*u-22*k+boost*22);
   this.at.addScaledVector(this.turn,Math.cos(a)*spread+jitter);
   this.at.y+=.087+Math.sin(a)*spread;
   if(!f)this.at.z+=Math.sin(a+1.3*k)*spread*.47;
   const width=(k%2?.018:.009)*(.35+.65*u);
   this.delta.copy(this.turn).multiplyScalar(Math.sin(a)*width);
   this.delta.y=Math.cos(a)*width;
   const j=(k*37+i)*2;
   this.lift.copy(this.at).add(this.delta);
   points.setXYZ(j,this.lift.x,this.lift.y,this.lift.z);
   this.lift.sub(this.delta).sub(this.delta);
   points.setXYZ(j+1,this.lift.x,this.lift.y,this.lift.z);
  }
  points.needsUpdate=true;
  return f;
 }
}
