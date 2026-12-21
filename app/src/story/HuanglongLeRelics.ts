import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {smootherstep:s,lerp,clamp}=T.MathUtils;
const {sin,cos,PI,abs,exp}=Math;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const up=v(0,1,0);
const finite=(p:T.Vector3)=>p&&Number.isFinite(p.x+p.y+p.z);
const off=(p:T.Vector3)=>p.set(NaN,NaN,NaN);
const band=(x:number,w:number)=>exp(-x*x/(w*w));

type RelicMesh=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
export type LeRelicPose=Readonly<{
 // The actor's chest and visible hand in the parent's stage coordinates.
 torso:T.Vector3;hand:T.Vector3;yaw:number;ribbon:number;ding:number;
 presence:number;clock:number;ribbonSide?:-1|1;
}>;

function woodDing(compact:boolean):RelicMesh{
 const profile=[
  [0,.024],[.033,.024],[.044,.032],[.052,.047],[.055,.071],[.051,.090],
  [.054,.096],[.054,.102],[.045,.103],[.045,.097],[.046,.089],
  [.043,.049],[.023,.041],[0,.041],
 ].map(([r,y])=>new T.Vector2(r,y));
 const bowl=new T.LatheGeometry(profile,compact?19:27);
 const parts:T.BufferGeometry[]=[bowl];
 const lyre=new T.Color(0xd2b578),pith=new T.Color(0x8d7146),hollows=new T.Color(0x705938),line=new T.Color(0xb99a63),c=new T.Color();
 for(let i=0;i<3;i++){
  const a=2*PI*i/3+.17,x=.037*sin(a),z=.037*cos(a);
  const leg=new T.SphereGeometry(1,compact?8:10,compact?5:7);
  leg.scale(.0087,.020,.0094).rotateZ(.24*sin(a)).rotateX(-.24*cos(a)).translate(x,.022,z);
  parts.push(leg);
 }
 for(const side of [-1,1]){
  const ear=new T.CatmullRomCurve3([
   v(side*.047,.081,0),v(side*.060,.086,0),v(side*.069,.104,0),
   v(side*.066,.126,0),v(side*.054,.130,0),v(side*.047,.110,0),v(side*.047,.093,0),
  ]);
  parts.push(new T.TubeGeometry(ear,compact?10:15,.0043,compact?5:7,false));
 }
 const stride=profile.length;
 for(const [k,g] of parts.entries()){
  g.deleteAttribute('uv');const pos=g.getAttribute('position'),colors:number[]=[];
  for(let j=0;j<pos.count;j++){
   const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j),a=Math.atan2(z,x),r=Math.hypot(x,z);
   // Grain twists rather than becoming a repeating set of printed letters.
   const swirls=sin(655*(x*.61+z*.29)+4.2*sin(y*28+5*a));
   const grain=.59+.41*cos(28*a+18*y+.63*sin(11*a+27*y))*(.75+.25*swirls);
   const interior=k===0&&(j%stride>=8);
   c.copy(lyre).lerp(pith,.12+.25*grain+(y<.026?.16:0));
   if(interior)c.lerp(hollows,.44+.24*(1-s(y,.04,.09)));
   else if(k===0){
    const carving=band(y-.067-.0028*sin(8.0*a),.0019)*(.24+.76*(.5+.5*cos(17*a))**4);
    const lip=band(y-.087,.0017)*(.38+.62*(.5+.5*cos(13*a+.27))**3);
    c.lerp(line,carving*.53+lip*.29);
   }
   if(k>0)c.multiplyScalar(.93+.065*swirls);
   if(r<.019&&interior)c.multiplyScalar(.84);
   colors.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 }
 const g=mergeGeometries(parts)!;
 for(const p of parts)p.dispose();
 g.computeBoundingBox();g.computeBoundingSphere();
 const m=new T.MeshStandardMaterial({
  name:'乐上师 · 淡黄灵木',vertexColors:true,roughness:.86,metalness:0,
  emissive:0x382916,emissiveIntensity:.16,transparent:true,opacity:0
 });
 const mesh=new T.Mesh(g,m);mesh.name='乐上师 · 小木鼎';
 return mesh;
}

function silk(samples:number,width:number):RelicMesh{
 const g=new T.BufferGeometry(),indices:number[]=[],colors:number[]=[];
 const ivory=new T.Color(0xf5f0e6),edge=new T.Color(0xe2eef0),tone=new T.Color(0xbacbd0);
 const c=new T.Color();
 for(let i=0;i<=samples;i++){
  const t=i/samples;
  for(let k=0;k<=width;k++){
   const u=k/width,fold=.15+.19*cos(u*2.38*PI+.86*t);
   const sel=abs(u-.5)*2;c.copy(ivory).lerp(edge,.26*sel).lerp(tone,fold);
   colors.push(c.r,c.g,c.b);
   if(i===samples||k===width)continue;
   const a=i*(width+1)+k,b=a+1,j=a+(width+1),l=j+1;
   indices.push(a,b,j,b,l,j);
  }
 }
 const pos=new T.Float32BufferAttribute(new Float32Array((samples+1)*(width+1)*3),3);
 pos.setUsage(T.DynamicDrawUsage);g.setAttribute('position',pos);
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(indices);g.setDrawRange(0,0);
 // The strip is analytically bounded even on the alternate side and does
 // not need to recompute its culling bounds every frame.
 g.boundingBox=new T.Box3(v(-1.14,-.83,-.74),v(1.14,.83,1.07));
 g.boundingSphere=new T.Sphere(v(0,0,.11),1.18);
 const m=new T.MeshStandardMaterial({
  name:'乐上师 · 白缎',vertexColors:true,roughness:.69,metalness:0,
  emissive:0x4c555b,emissiveIntensity:.26,side:T.DoubleSide,
  forceSinglePass:true,transparent:true,opacity:0,depthWrite:false,
 });
 const mesh=new T.Mesh(g,m);mesh.name='乐上师 · 悬缎';
 return mesh;
}

/** Stage art only. Callers own the actor, current move and all gates. There
 * is one wooden vessel and one cloth; neither emits damage or a new actor. */
export class HuanglongLeRelics {
 readonly root=new T.Group();
 private readonly ribbon:RelicMesh;
 private readonly vessel:RelicMesh;
 private readonly rows:number;
 private readonly width:number;
 private readonly path:Float32Array;
 private readonly start=v();
 private readonly direction=v();
 private readonly normal=v();
 private readonly across=v();
 private readonly tip=v();
 private readonly centre=v();
 private cacheT=NaN;
 private cacheSide=0;
 private cacheCount=-1;
 private dead=false;
 constructor(parent:T.Object3D,private readonly reduced:boolean,compact:boolean){
  this.rows=compact?26:44;this.width=compact?4:6;
  this.path=new Float32Array((this.rows+1)*3);
  this.ribbon=silk(this.rows,this.width);
  this.vessel=woodDing(compact);
  this.root.name='乐上师 · 绿衫侧法宝';
  this.root.add(this.ribbon,this.vessel);
  parent.add(this.root);this.hide();
 }
 hide(){
  this.root.visible=this.ribbon.visible=this.vessel.visible=false;
 }
 update(p:LeRelicPose){
  if(this.dead)return;
  if(!finite(p.torso)||!finite(p.hand)||!Number.isFinite(p.yaw+p.clock+p.presence+p.ribbon+p.ding)){
   this.hide();return;
  }
  const body=clamp(p.presence,0,1),strip=clamp(p.ribbon,0,1),jar=clamp(p.ding,0,1);
  if(body<=.02||(strip<.001&&jar<.001)){this.hide();return;}
  const t=this.reduced?0:p.clock,side=p.ribbonSide===1?1:-1;
  this.root.visible=true;this.root.position.copy(p.torso);this.root.rotation.y=p.yaw;
  const count=Math.round(this.rows*s(strip,0,1));
  this.ribbon.visible=count>0;this.vessel.visible=body*s(jar,0,1)>.001;
  if(this.ribbon.visible){
   this.ribbon.material.opacity=.93*body*s(strip,0,.38);
   this.twist(t,side,count);
  }
  if(this.vessel.visible){
   const lift=s(jar,0,1);
   this.vessel.position.copy(p.hand).sub(p.torso).applyAxisAngle(up,-p.yaw);
   // Form outside the bent wrist first, then rest closer to it at full
   // weight. Starting lower tucks the small feet inside the open cuff.
   this.vessel.position.y+=.078+.011*(1-lift)+(this.reduced?0:.005*sin(t*2.93))*lift;
   this.vessel.position.z+=.045+.009*(1-lift);
   this.vessel.rotation.set(-.052*(1-lift),this.reduced?.12:.16+.25*sin(t*.74),.12*(1-lift));
   this.vessel.scale.setScalar(.58+.42*lift);this.vessel.material.opacity=body*lift;
   this.vessel.material.depthWrite=body*lift>.97;
  }
 }
 private twist(clock:number,side:-1|1,count:number){
  if(clock===this.cacheT&&side===this.cacheSide&&count===this.cacheCount)return;
  this.cacheT=clock;this.cacheSide=side;this.cacheCount=count;
  const rows=this.rows,width=this.width,wave=this.reduced?0:clock;
  for(let j=0;j<=rows;j++){
   const u=j/rows,phase=4.08*u-2.41*wave;
   const design=s(u,0,.27)*(1-.38*s(u,.83,1));
   const x=.35+.57*u+.17*sin(PI*u)+.06*design*cos(phase);
   const y=.08+.30*sin(3.6*u+.17)-.31*u+.079*design*sin(phase-1.3);
   const z=-.17+.51*u+.084*design*sin(2.2*phase+1.6);
   const i=3*j;
   this.path[i]=side*x;this.path[i+1]=y;this.path[i+2]=z;
  }
  const g=this.ribbon.geometry,pos=g.getAttribute('position') as T.BufferAttribute;
  for(let j=0;j<=rows;j++){
   const next=Math.min(rows,j+1)*3,prior=Math.max(0,j-1)*3,u=j/rows;
   this.start.fromArray(this.path,3*j);
   this.direction.fromArray(this.path,next).sub(this.normal.fromArray(this.path,prior)).normalize();
   this.across.crossVectors(this.direction,up).normalize();
   this.normal.crossVectors(this.direction,this.across).normalize();
   const sway=.45+1.20*u+(this.reduced?0:.47*sin(10*u-clock*1.85));
   this.across.applyAxisAngle(this.direction,sway);this.normal.crossVectors(this.direction,this.across).normalize();
   const spread=lerp(.044,.082,s(u,.02,.29))*(1-.88*s(u,.72,1));
   for(let k=0;k<=width;k++){
    const w=2*k/width-1,billow=(1-w*w)*spread*(.16+.11*sin(7*u-1.8*wave));
    this.centre.copy(this.start).addScaledVector(this.across,w*spread).addScaledVector(this.normal,billow);
    pos.setXYZ(j*(width+1)+k,this.centre.x,this.centre.y,this.centre.z);
   }
  }
  this.tip.fromArray(this.path,3*count);pos.needsUpdate=true;
  g.computeVertexNormals();g.setDrawRange(0,6*width*count);
 }
 /** World-space anchors are absent whenever the corresponding art is hidden. */
 dingCenter(out:T.Vector3){
  return this.root.visible&&this.vessel.visible?this.vessel.localToWorld(out.set(0,.065,0)):off(out);
 }
 ribbonTip(out:T.Vector3){
  return this.root.visible&&this.ribbon.visible?this.root.localToWorld(out.copy(this.tip)):off(out);
 }
 dispose(){
  if(this.dead)return;
  this.dead=true;this.hide();this.root.removeFromParent();
  this.ribbon.geometry.dispose();this.ribbon.material.dispose();
  this.vessel.geometry.dispose();this.vessel.material.dispose();this.root.clear();
 }
}
