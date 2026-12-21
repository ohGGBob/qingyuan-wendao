import * as T from 'three';
import type {Player} from '../types';
import type {CanonPlace} from '../world/CanonRegion';
import type {WorldBuilder} from '../world/WorldBuilder';
import {CharacterSculptor} from '../character/CharacterSculptor';

export const homePlaces:CanonPlace[]=[
 {id:'duelAftermath',name:'落日峰 · 场边',actor:'厉飞雨',x:26,z:598},
 {id:'privateTrade',name:'落日峰 · 堂外僻静处',actor:'王绝楚',x:25,z:603},
 {id:'takeRoadHome',name:'彩霞山 · 下山道',actor:'山外的旧路',x:-1,z:591},
 {id:'hearWedding',name:'五里沟 · 村口',actor:'院里传来的乐声',x:-145,z:690},
 {id:'watchWedding',name:'五里沟 · 树边',actor:'远望韩家院门',x:-153,z:683},
 {id:'watchWedding',name:'五里沟 · 篱侧',actor:'远望韩家院门',x:-151,z:686},
 {id:'leaveVillageQuietly',name:'五里沟 · 村口',actor:'独自离开',x:-145,z:690},
];
export const homeDialogue=[
 '野狼帮的主力终于散去。医术和刚学会的几种法术救了急，可当众出手之后，门内对你的态度也不再和从前一样。',
 '你避开众人的会面，先私下见了王门主。你即将离开彩霞山。留下丹药，也托他照应厉飞雨和三叔，谷里的是非不再是你的归处。',
 '离家多年，许多旧路还认得。书中回村走了数日；这里先跨过熟悉的山路，把脚步放慢些。',
 '村道上几乎不见人。院子那边传来喜乐，门口却挂着韩家的红绸。你不往人群里挤，先找个能看见院门的安静位置。',
 '小妹的花车动了。人群里，爹的腰弯了，娘的头发白了。你站在树边看了很久，没有走进去打断他们。',
 '走出村口，你还是回头望了片刻。此去不是归家，而是按墨大夫留下的线索去岚州。原著到嘉元城历经三个月，这里不会用几步山路冒充那一段旅程。'
];
export const homeButtons=['去见王门主','收好行囊','踏上下山道','到树边看看','目送花车','转身离村'];

type XYZ=[number,number,number];
const {sin,cos,PI,pow}=Math,TAU=2*PI;
const C={timber:0x673728,oil:0x42231c,carved:0x994e2b,lacquer:0xb1281e,fold:0x862321,
 silk:0xdf3028,petal:0xf95731,vermilion:0xd23323,thread:0xeaa35a,brass:0xc98034,trim:0xf9cb70};

// Batch the stationary lattice, silk and eaves separately from moving parts.
// No new geometry when the player turns, pauses or revisits the road.
class CourtProps{
 private box=new T.BoxGeometry();
 private bead=new T.SphereGeometry(.5,12,8);
 private rod=new T.CylinderGeometry(1,1,1,7);
 private instances=new Map<T.BufferGeometry,Array<[T.Matrix4,number]>>();
 private positions:number[]=[];
 private tint:number[]=[];
 private faces:number[]=[];
 private add(shape:T.BufferGeometry,colour:number,p:XYZ,s:XYZ,q=new T.Quaternion()){
  const list=this.instances.get(shape)??[];
  list.push([new T.Matrix4().compose(new T.Vector3(...p),q,new T.Vector3(...s)),colour]);
  this.instances.set(shape,list);
 }
 timber(p:XYZ,s:XYZ,c:number){this.add(this.box,c,p,s)}
 sphere(p:XYZ,s:XYZ,c:number){this.add(this.bead,c,p,s)}
 cord(a:XYZ,b:XYZ,r:number,c:number){
  const d=new T.Vector3(...b).sub(new T.Vector3(...a)),len=d.length();
  if(len<1e-6)return;
  const mid:XYZ=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
  this.add(this.rod,c,mid,[r,len,r],new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
 }
 silk(n:number,m:number,c:number,surface:(u:number,v:number)=>XYZ){
  const tint=new T.Color(c),base=this.positions.length/3;
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   this.positions.push(...surface(i/n,j/m));this.tint.push(tint.r,tint.g,tint.b);
   const k=base+j*(n+1)+i;
   if(i<n&&j<m)this.faces.push(k,k+n+1,k+1,k+n+1,k+n+2,k+1);
  }
 }
 finish(root:T.Object3D){
  const light={roughness:.78,metalness:.027,emissive:0x230806};
  const material=new T.MeshStandardMaterial(light);
  for(const [geometry,list] of this.instances){
   const mesh=new T.InstancedMesh(geometry,material,list.length);
   list.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(c))});
   mesh.castShadow=mesh.receiveShadow=true;
   root.add(mesh);
  }
  if(!this.faces.length)return;
  const cloth=new T.BufferGeometry();
  cloth.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
  cloth.setAttribute('color',new T.Float32BufferAttribute(this.tint,3));
  cloth.setIndex(this.faces);cloth.computeVertexNormals();
  const pleat=new T.Mesh(cloth,new T.MeshStandardMaterial({...light,side:T.DoubleSide,emissive:0x560e08,vertexColors:true}));
  pleat.castShadow=pleat.receiveShadow=true;root.add(pleat);
 }
}
// The shaft endpoints, in the carriage frame. Sample the same line to
// determine where the fingers close; the porter's base faces +Z.
const shaft=(side:number,u:number):XYZ=>[side*(.39-.103*u),.558+.303*u,.56+1.47*u];
const holds=[new T.Vector3(...shaft(1,.875)),new T.Vector3(...shaft(-1,.875))];
function lacqueredCabin(root:T.Group){
 const form=new CourtProps();
 form.timber([0,.59,0],[1.31,.17,1.89],C.lacquer);
 form.timber([0,.673,0],[1.36,.044,1.94],C.thread);
 form.timber([0,.50,0],[1.33,.059,1.92],C.carved);
 form.cord([-.78,.445,0],[.78,.445,0],.07,C.oil);
 // Deliberately low rail: from the path the folded veil is silhouetted
 // against the open far side, above the spoke wheel and not buried in a roof.
 for(const s of [-1,1]){
  form.timber([s*.58,.757,0],[.061,.156,1.78],C.fold);
  form.timber([s*.59,.841,0],[.086,.037,1.83],C.thread);
  for(let i=0;i<11;i++){
   const z=-.79+i*.158;
   form.cord([s*.618,.701,z],[s*.618,.819,z+.068],.012,C.brass);
   form.cord([s*.618,.819,z+.068],[s*.618,.701,z+.136],.012,C.brass);
  }
  form.cord(shaft(s,0),shaft(s,1),.041,C.timber);
  form.cord([s*.303,.831,1.88],[s*.279,.872,2.06],.048,C.brass);
  for(const j of [-1,1]){
   form.timber([s*.595,1.355,j*.837],[.081,1.42,.087],C.lacquer);
   for(const y of [.909,1.37,1.983])form.timber([s*.595,y,j*.837],[.104,.05,.102],C.brass);
   const drape=(u:number,v:number):XYZ=>[
    s*(.631+.033*sin(u*22+v)*(1-.72*sin(PI*v))+.036*v),2.025-v*1.178,
    j*(.894-u*(.478-.366*sin(PI*v))+.022*sin(v*8))];
   form.silk(20,14,j>0?C.silk:C.vermilion,drape);
   form.silk(2,14,C.thread,(u,v)=>{const p=drape(.953+.047*u,v);p[0]+=.006*s;return p});
   form.sphere([s*.687,1.443,j*.788],[.104,.086,.134],C.thread);
   const x=.715*s,z=.947*j;
   form.cord([x,2.03,z],[x,1.794,z],.011,C.thread);
   form.sphere([x,1.791,z],[.085,.083,.085],C.thread);
   form.silk(12,4,C.petal,(u,v)=>[x+(.022+.034*v)*cos(TAU*u),1.782-.205*v,z+(.022+.034*v)*sin(TAU*u)]);
  }
  form.silk(44,4,C.fold,(u,v)=>[s*.781,2.056-v*(.106+.068*sin(PI*3*u)**2),1.79*(u-.5)]);
  for(const h of [0,.055]){
   form.silk(44,2,h?C.silk:C.thread,(u,v)=>[s*(.792+.022*sin(u*6*PI)),2.042-.149*sin(PI*3*u)**2+h-(h?.061:.021)*v,1.80*(u-.5)]);
  }
  for(const z of [-.839,.839,0]){
   for(let i=0;i<9;i++){
    const a=i*TAU/9;
    form.sphere([s*.822,1.971+.094*cos(a),z+.094*sin(a)],[.11,.106,.107],i%3?C.silk:C.petal);
   }
   form.sphere([s*.871,1.971,z],[.104,.147,.147],C.thread);
  }
 }
 // A hipped, fabric-covered roof. Rounded shoulders and lifted corners
 // break the straight silhouette, with only two narrow brass fillets.
 const canopy=(u:number,v:number):XYZ=>{
  const a=u*TAU;
  const sq=(t:number)=>Math.sign(t)*pow(Math.abs(t),.43);
  const ripple=sin(8*a)**2*.021;
  return [sq(cos(a))*.846*v,2.526-.515*pow(v,.61)+v*v*(.045+.103*sin(2*a)**4+ripple),sq(sin(a))*1.079*v];
 };
 form.silk(72,15,C.silk,canopy);
 for(const h of [.018,.095])form.silk(72,2,h<.03?C.thread:C.lacquer,(u,v)=>{
  const p=canopy(u,1);p[1]-=h*v;if(h<.03){p[0]*=1.005;p[2]*=1.005}return p;
 });
 for(let i=0;i<8;i++)form.silk(1,13,C.thread,(u,v)=>{
  const p=canopy(i/8+(u-.5)*.003,v);p[1]+=.007;return p;
 });
 form.sphere([0,2.508,0],[.185,.12,.185],C.brass);
 form.sphere([0,2.599,0],[.105,.137,.105],C.thread);
 form.finish(root);
}
function foldedVeil(root:T.Group){
 const fabric=new CourtProps();
 // Seated figure under a folded veil, hands resting on the near knee.
 fabric.silk(36,13,C.vermilion,(u,v)=>{
  const a=u*TAU,k=.139+.189*v+.021*sin(7*a)*v;
  return [k*cos(a),1.49-.792*v,.08+.076*v+(.11+.214*v)*sin(a)];
 });
 for(const s of [-1,1]){
  fabric.sphere([s*.16,1.257,.158],[.205,.414,.215],C.fold);
  fabric.cord([s*.162,1.131,.183],[s*.103,1.036,.395],.091,C.silk);
  fabric.cord([s*.125,1.07,.319],[s*.116,1.056,.353],.094,C.thread);
  fabric.sphere([s*.061,1.038,.417],[.13,.079,.125],C.trim);
 }
 const veil=(u:number,v:number):XYZ=>{
  const a=u*TAU,k=.139+.112*v*v+.011*sin(7*a)*v;
  return [cos(a)*k,1.766-.436*v-.071*v*sin(a)+.042*cos(4*a)*v*v,.062+sin(a)*k-.055*v];
 };
 fabric.sphere([0,1.719,.062],[.30,.227,.30],C.silk);
 fabric.silk(64,16,C.petal,veil);
 fabric.silk(64,1,C.trim,(u,v)=>{const p=veil(u,1);p[1]-=.022*v;return p});
 // Bias the embroidery along the radial, rather than towards the camera.
 // The stitched edge then remains visible from both sides of the lane.
 fabric.silk(64,1,C.thread,(u,v)=>{
  const k=.852+.04*v+.05*cos(8*TAU*u),p=veil(u,k),z=.062-.055*k;
  p[0]*=1.037;p[2]=z+(p[2]-z)*1.037;return p
 });
 fabric.finish(root);
}
function wheels(){
 const r=.445,form=new CourtProps(),pair=new T.Group();
 // Both sides rotate in one local frame round the common wooden axle.
 for(const s of [-1,1]){
  const x=s*.717;
  for(let k=0;k<28;k++){
   const a=k*TAU/28,b=(k+1)*TAU/28;
   form.cord([x,.407*sin(a),.407*cos(a)],[x,.407*sin(b),.407*cos(b)],.038,C.timber);
   form.cord([x+s*.011,.369*sin(a),.369*cos(a)],[x+s*.011,.369*sin(b),.369*cos(b)],.014,C.brass);
  }
  for(let k=0;k<12;k++){
   const a=TAU*k/12;
   form.cord([x,0,0],[x,.386*sin(a),.386*cos(a)],.018,C.carved);
   form.sphere([x+s*.038,.405*sin(a),.405*cos(a)],[.027,.031,.031],C.thread);
  }
  form.cord([x-.073,0,0],[x+.073,0,0],.094,C.oil);
  form.sphere([x+s*.079,0,0],[.061,.139,.139],C.brass);
 }
 form.finish(pair);pair.position.y=r;pair.name='花车 · 双轮';
 return pair;
}
function festivalLine(root:T.Group,ground:(x:number,z:number)=>number){
 const beams=new CourtProps();
 const paper=new T.MeshStandardMaterial({vertexColors:true,emissive:0xd34214,emissiveIntensity:.45,roughness:.8});
 const lamp=new T.SphereGeometry(1,24,14),uv=lamp.attributes.uv;
 const tint:number[]=[],rim=new T.Color(0x902017),core=new T.Color(0xff7e2e),shade=new T.Color();
 for(let i=0;i<uv.count;i++){
  const glow=pow(Math.max(0,sin(PI*uv.getY(i))),.67)*(.64+.36*sin(12*PI*uv.getX(i))**2);
  shade.lerpColors(rim,core,glow);
  tint.push(shade.r,shade.g,shade.b);
 }
 lamp.setAttribute('color',new T.Float32BufferAttribute(tint,3));
 const lights=new T.InstancedMesh(lamp,paper,13);
 const sag=(u:number):XYZ=>[-156.43+12.26*u,ground(-156.43+12.26*u,678.4)+3.45-.503*sin(PI*u),678.72-u*.78];
 for(const k of [0,1]){
  const [x,y,z]=sag(k);
  beams.cord([x,y-3.54,z],[x,y+.154,z],.054,C.timber);
  beams.sphere([x,y+.168,z],[.111,.118,.113],C.thread);
  for(let j=0;j<5;j++)beams.sphere([x+.132*sin(j*TAU/5),y+.125*cos(j*TAU/5),z+.082],[.186,.189,.154],C.silk);
  beams.sphere([x,y,z+.145],[.183,.181,.133],C.thread);
  beams.silk(3,14,C.silk,(u,v)=>[x+.225*(u-.5)+.067*sin(v*5)*v,y-1.63*v,z+.083+.061*cos(v*11)]);
 }
 for(let i=0;i<26;i++)beams.cord(sag(i/26),sag((i+1)/26),.015,C.timber);
 for(let i=0;i<13;i++){
  const [x,y,z]=sag((i+1)/14);
  const drop=.361+.087*(i%2);
  const mid=y-drop;
  beams.cord([x,y,z],[x,mid-.354,z],.008,C.brass);
  lights.setMatrixAt(i,new T.Matrix4().makeScale(.142,.208,.142).setPosition(x,mid,z));
  for(const k of [-1,1])beams.cord([x,mid+k*.151,z],[x,mid+k*.187,z],.107,C.thread);
  beams.cord([x,mid-.292,z],[x,mid-.407,z],.021,C.silk);
 }
 root.add(lights);beams.finish(root);
}
// Piecewise-quadratic ease with a constant walking speed through the middle.
// Derivative is zero at both ends, so waiting for F doesn't slide the wheels.
function routeEase(v:number){
 const t=T.MathUtils.clamp(v,0,1),b=.144;
 return (t<b?t*t/(2*b):t>1-b?1-b-(1-t)**2/(2*b):t-b*.5)/(1-b);
}

export class HomewardRoad{
 private readonly group=new T.Group();
 private readonly wagon=new T.Group();
 private readonly bride=new T.Group();
 private readonly family:CharacterSculptor[]=[];
 private look=0;
 private last=-1;
 private since=0;
 private song=0;
 private phrase=0;
 private ground:(x:number,z:number)=>number;
 private readonly axle=wheels();
 private readonly ribbons:T.Mesh<T.PlaneGeometry>[]=[];
 private readonly point=new T.Vector3();
 private readonly tangent=new T.Vector3();
 private readonly grip=new T.Vector3();
 private readonly path=new T.CatmullRomCurve3([
  new T.Vector3(-153.76,0,681.36),new T.Vector3(-151.81,0,681.31),
  new T.Vector3(-149.49,0,680.85),new T.Vector3(-145.56,0,679.69),new T.Vector3(-140.44,0,678.68),
 ]);
 private readonly roadLength=this.path.getLength();
 private travelled=0;
 private speed=0;
 private time=0;
 constructor(scene:T.Scene,world:WorldBuilder,private sound:(k:string,v:number)=>void){
  this.ground=(x,z)=>world.ground(x,z,world.terrain(x,z)+.42);
  this.group.name='五里沟 · 回村远望小妹出嫁';
  this.wagon.name='村路 · 喜车';
  lacqueredCabin(this.wagon);foldedVeil(this.bride);festivalLine(this.group,this.ground);
  this.wagon.add(this.axle,this.bride);
  const silk=new T.MeshStandardMaterial({color:C.silk,emissive:0x480705,roughness:.83,side:T.DoubleSide});
  for(const side of [-1,1]){
   const tail=new T.Mesh(new T.PlaneGeometry(.109,1,2,15),silk);
   tail.name='后檐红绸';tail.position.set(side*.644,1.936,-.886);
   const positions=tail.geometry.attributes.position;
   if(positions instanceof T.BufferAttribute)positions.setUsage(T.DynamicDrawUsage);
   tail.geometry.boundingSphere=new T.Sphere(new T.Vector3(0,-.6,-.5),1);
   this.ribbons.push(tail);this.wagon.add(tail);
  }
  const cast=[
   ['father',-155.91,680.04],['traveller',-154.73,679.67],['broad',-151.9,681.36],
   ['traveller',-152.14,677.48],['youth',-151.36,677.89]
  ] as const;
  for(const [i,[role,x,z]] of cast.entries()){
   const guest=new CharacterSculptor(role);
   if(i===1)Object.assign(guest.params,{width:.38,chin:-.36,hair:1,hairColor:'#d2d0c1',shoulder:-.7,height:-.84,build:-.32,brow:-.36,tilt:-.38});
   guest.parts.satchel.visible=false;
   guest.root.position.set(x,this.ground(x,z),z);
   guest.root.name=i===0?'婚礼 · 年迈的父亲':i===1?'婚礼 · 白发的母亲':i===2?'村路 · 引车人':'婚礼 · 村人剪影';
   this.family.push(guest);this.group.add(guest.root);
  }
  this.group.add(this.wagon);this.group.visible=false;
  scene.add(this.group);
 }
 private procession(dt:number,p:Player,beat:number){
  const t=this.time+=dt;
  // Follow the lane *in front* of the two lookouts. Keep the route clear of
  // the east house, orchard stakes and gate; both bystanders stay off it.
  const stop=4.18;
  const length=beat<52?0:beat===52?stop*routeEase(this.look/1.56):
   stop+(this.roadLength-stop)*routeEase(this.since/4.5);
  const u=length/this.roadLength;
  const {x,z}=this.path.getPointAt(u,this.point);
  const dir=this.path.getTangentAt(u,this.tangent);
  const yaw=Math.atan2(dir.x,dir.z);
  this.speed=T.MathUtils.damp(this.speed,Math.min(3.6,Math.abs(length-this.travelled)/Math.max(.001,dt)),17,dt);
  this.travelled=length;
  this.wagon.position.set(x,this.ground(x,z),z);this.wagon.rotation.y=yaw;
  this.axle.rotation.x=length/.445;
  this.bride.rotation.y=.025*sin(1.7*t)+.034*sin(length*3.2);
  this.bride.position.y=.0038*sin(t*2.31)+.003*this.speed*sin(length*6.8);
  for(const [j,tail] of this.ribbons.entries()){
   const a=tail.geometry.attributes.position;
   for(let i=0;i<a.count;i++){
    const u=(i%3)/2-.5,v=Math.floor(i/3)/15,theta=v*7-3.44*t+j*2;
    a.setXYZ(i,.125*u+.12*v*sin(theta*.79),
       -v*(.988-.09*this.speed)+v*(.089*sin(theta)+.109*u),
       -.047-.563*v*v-.047*v*this.speed+.081*v*cos(theta));
   }
   a.needsUpdate=true;tail.geometry.computeVertexNormals();
  }
  for(const [i,guest] of this.family.entries()){
   const root=guest.root,{head,chest,arms,legs,body}=guest.parts;
   if(i===2){
    root.visible=this.wagon.visible;
    root.position.copy(this.wagon.position).addScaledVector(dir,1.76);
    root.position.y=this.ground(root.position.x,root.position.z);
    root.rotation.y=yaw;
   }
   const dist=root.position.distanceTo(p.position);
   guest.animateDetail(t+i*.73,.09,dist);
   if(!guest.parts.base.visible)continue;
   if(i===2){
    // The draw poles and the porter's feet move with travelled distance,
    // never with wall time. Both feet settle if the observer lingers.
    const step=stop/5,phase=length/step+.5,h=phase%1;
    const weight=T.MathUtils.smoothstep(Math.min(length,Math.abs(length-stop)),0,.38);
    chest.rotation.x=-.112-.16*weight;
    body.position.y=.947-weight*(.008+.112*cos(PI*h)**2);
    for(const {leg,knee,foot,fan,s} of legs){
     // The supporting boot moves back at exactly one metre per metre of
     // travel. A cubic returns the free foot with matching end velocities.
     const swing=(s>0)!==Boolean(Math.floor(phase)%2);
     const bump=swing?weight*16*h*h*(1-h)*(1-h):0;
     const f=swing?2*h*h*(3-2*h)-h-.5:.5-h;
     const fore=weight*step*f/root.scale.x,drop=body.position.y-.067-.164*bump;
     const a=-knee.position.y,b=-foot.position.y;
     const bend=Math.acos(T.MathUtils.clamp((fore*fore+drop*drop-a*a-b*b)/(2*a*b),-.9999,.9999));
     leg.rotation.x=Math.atan2(fore,drop)+Math.atan2(b*sin(bend),a+b*cos(bend));
     knee.rotation.x=-bend;
     foot.rotation.x=bend-leg.rotation.x-.319*bump*cos(PI*h);
     fan.rotation.x=.42*leg.rotation.x;
    }
    // Solve the two links in chest space, with elbows trailing the wrists.
    // Chest breathing and the shaft rising over a bump do not break contact.
    for(const {arm,elbow,hand,fingers,s} of arms){
     const v=chest.worldToLocal(this.wagon.localToWorld(this.grip.copy(holds[(s+1)/2]))).sub(arm.position);
     const tilt=.54;
     v.x+=s*.039;v.y+=.064*cos(tilt);v.z+=.064*sin(tilt);
     const a=-elbow.position.y,b=-hand.position.y;
     const bend=Math.acos(T.MathUtils.clamp((v.lengthSq()-a*a-b*b)/(2*a*b),-.999,.999));
     arm.rotation.set(Math.atan2(-v.z,-v.y),0,Math.atan2(v.x,Math.hypot(v.y,v.z)));
     arm.rotateX(-Math.atan2(b*sin(bend),a+b*cos(bend)));
     elbow.rotation.set(bend,0,0);
     hand.quaternion.copy(arm.quaternion).multiply(elbow.quaternion).invert();
     hand.rotateX(tilt);fingers.rotation.z=-s*1.057;
    }
    continue;
   }
   const target=Math.atan2(x-root.position.x,z-root.position.z);
   const resting=i<2?.857:.182;
   const turn=Math.atan2(sin(target-resting),cos(target-resting));
   root.rotation.y=resting+turn*.32;head.rotation.y+=turn*.529;
   const lift=T.MathUtils.smootherstep(length,.14,2.69)*(1-T.MathUtils.smootherstep(length,4.57,8.16));
   if(i===0){
    chest.rotation.x-=.224+.037*lift;
    head.rotation.x+=.097-.047*lift;
    for(const {arm,elbow,s} of arms){
     arm.rotation.x+=.041+.119*lift;
     elbow.rotation.x+=s<0?.336:.17;
    }
   }else if(i===1){
    guest.skin.uniforms.age.value=.83;
    chest.rotation.x-=.036;
    for(const {arm,elbow,hand,s} of arms){
     const raise=s<0?lift*(1-.42*T.MathUtils.smootherstep(this.look,1.61,2.67))*(.98+.02*sin(t*3.27)):0;
     arm.rotation.x=.296+.438*raise+.012*sin(t*1.93);
     elbow.rotation.set(1.076+.852*raise,0,-s*(.673-.521*raise));
     hand.rotation.z=-.126*raise;
    }
   }
  }
 }
 get witnessed(){return this.look>=1.56}
 get viewSeconds(){return this.look}
 update(dt:number,t:number,p:Player,beat:number){
  this.group.visible=beat>=51&&beat<=53;
  if(!this.group.visible)return;
  if(this.last!==beat){this.last=beat;this.since=0;if(beat===52)this.look=0}
  this.since+=dt;
  const audience=p.mode==='ground'&&homePlaces.some(a=>a.id==='watchWedding'&&Math.hypot(a.x-p.position.x,a.z-p.position.z)<3.8);
  if(beat===52&&audience)this.look+=dt;
  const fraction=beat<52?0:beat===52?T.MathUtils.clamp((this.look-.35)/2.8,0,.54):.54+T.MathUtils.clamp(this.since/4.5,0,1)*.46;
  this.wagon.visible=beat!==53||fraction<.98;
  this.procession(dt,p,beat);
  const dist=Math.hypot(-155.6-p.position.x,681.7-p.position.z);
  if(dist<33&&this.wagon.visible){
   this.song-=dt;
   if(this.song<=0){
    const rhythm=[.58,.31,.36,.96], cue=this.phrase++%rhythm.length;
    this.song=rhythm[cue];
    this.sound('wedding-'+cue,T.MathUtils.lerp(.24,.015,(dist/33)**.62));
   }
  }else this.song=0;
 }
}
