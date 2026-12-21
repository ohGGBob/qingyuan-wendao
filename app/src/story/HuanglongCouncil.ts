import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeSupportingRole,poseSupportingRole} from './NascentWitnesses';

// The returning party is not the later seven lights. No outsider is
// identified by name solely on the basis of a stoop and a pale face.
type Actor=ReturnType<typeof makeSupportingRole>;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const s=T.MathUtils.smootherstep;
const places=[
  [.98,16.30], [-2.30,18.06],[-2.30,19.13],[2.30,17.76],[2.30,20.39],
  [-1.05,16.02],[1.05,17.37],[-1.05,17.37],[2.30,19.03],[-2.30,20.39],
] as const;

const tint=(geo:T.BufferGeometry,hex:number)=>{
 const colour=new T.Color(hex),count=geo.getAttribute('position').count;
 const out=new T.BufferAttribute(new Float32Array(3*count),3);
 for(let i=0;i<count;i++)out.setXYZ(i,colour.r,colour.g,colour.b);
 geo.deleteAttribute('uv');
 geo.setAttribute('color',out);return geo;
};
const bead=(x:number,y:number,z:number,w:number,h:number,d:number,hex:number)=>
 tint(new T.SphereGeometry(1,9,7).scale(w,h,d).translate(x,y,z),hex);
const thread=(p:T.Vector3[],rad:number,hex:number)=>
 tint(new T.TubeGeometry(new T.CatmullRomCurve3(p),Math.max(9,2*p.length),rad,6),hex);
function add(node:T.Object3D,name:string,pieces:T.BufferGeometry[],m:T.Material){
 const merged=mergeGeometries(pieces);
 for(const g of pieces)g.dispose();
 const mesh=new T.Mesh(merged,m);
 mesh.name=name;
 node.add(mesh);
 return mesh;
}

// These details live only on the two supporting performers, not on the
// common witness rig or the hero. One additional batch per attachment.
export function dressGuide(who:Actor,m:T.Material){
 const ink=0x231d26,brass=0xe9be83,stone=0x67b7a6,silk=0xb57983;
 const top=[
  thread([v(-.17,.16,-.021),v(-.042,.153,-.039),v(.12,.144,-.065)],.005,brass),
  bead(-.169,.16,-.021,.014,.012,.013,stone),
  thread([v(-.163,.154,-.022),v(-.159,.098,-.034),v(-.163,.07,-.028)],.0019,brass),
  bead(-.163,.064,-.028,.006,.011,.006,stone),
 ];
 const upper:T.BufferGeometry[]=[];
 for(const side of [-1,1]){
  top.push(
   thread([v(.063*side,.155,.013),v(.095*side,.086,.038),v(.096*side,.012,.052),v(.103*side,-.092,.051),v(.08*side,-.174,.06)],.008,ink),
   thread([v(.108*side,-.025,-.014),v(.111*side,-.057,-.012)],.002,brass),
   bead(.111*side,-.059,-.012,.006,.012,.006,stone),
   bead(.04*side,.029,.098,.0021,.0021,.0019,0xf8f9f8),
  );
  for(let i=0;i<6;i++){
   const t=i*Math.PI/3;
   top.push(bead(.131*side+.016*Math.cos(t),.146+.013*Math.sin(t),.013,.012,.009,.011,silk));
  }
  top.push(bead(.131*side,.146,.02,.008,.008,.008,brass));
  upper.push(
   thread([v(.145*side,.49,.087),v(.159*side,.339,.044),v(.134*side,.13,.036),v(.107*side,.089,.067)],.0036,brass),
   thread([v(.049*side,.094,.114),v(.093*side,.011,.116),v(.143*side,-.083,.062)],.006,silk),
  );
 }
 for(let j=0;j<5;j++){
  const x=(j-2)*.022;
  top.push(thread([v(x,.136,-.058),v(.87*x,.056,-.12),v(.93*x,-.17,-.143),v(x+.022,-.35,-.139),
    v(x*1.39+.008,-.45-.018*Math.sin(j),-.162)],.011,ink));
 }
 upper.push(bead(.039,.062,.137,.021,.021,.007,stone),
  thread([v(.036,.01,.134),v(.035,-.082,.142),v(.041,-.19,.138)],.0038,brass),
  bead(.041,-.194,.138,.017,.025,.008,stone));
 add(who.head,'珠簪与鬓发',top,m);add(who.upper,'流苏与玉佩',upper,m);
 // The rebuilt portrait already has a neutral mouth. Only the two
 // corners respond when she turns, not an extra line across the lips.
 const corners=[-1,1].map(sign=>{
  const p:number[]=[],ix:number[]=[];
  for(let i=0;i<=12;i++){
   const t=i/12,x=sign*(.0159+.00915*t);
   const z=.0933-.00143*t-.00267*t*t;
   const y=.0004+.00278*t*t-.00014*Math.sin(Math.PI*t);
   const width=.00012+.00081*Math.sin(Math.PI*t);
   p.push(x,y-width,z,x,y+width,z);
   if(!i)continue;
   const j=2*i;
   if(sign>0)ix.push(j-2,j,j-1,j-1,j,j+1);
   else ix.push(j-2,j-1,j,j-1,j+1,j);
  }
  const patch=new T.BufferGeometry();
  patch.setAttribute('position',new T.Float32BufferAttribute(p,3));
  patch.setIndex(ix);patch.computeVertexNormals();return tint(patch,0x813f48);
 });
 const smile=add(who.head,'见故人微笑',corners,m);
 smile.position.y=-.058;
 smile.visible=false;
 return smile;
}
export function dressBrocade(who:Actor,m:T.Material){
 const pieces:T.BufferGeometry[]=[];
 for(const k of [-1,1])for(let j=0;j<4;j++){
  const y=.12+j*.081;
  const x=k*(.068+.005*j);
  pieces.push(thread([v(x-.021,y,.111),v(x,y+.018,.115),v(x+.022,y,.11),v(x,y-.018,.115),v(x-.021,y,.111)],.003,0xd2ae73));
 }
 add(who.upper,'锦袍 · 暗纹',pieces,m);
}

export function councilMember(who:Actor,index:number,at:T.Vector3,stage:string,page:number,t:number,clock:number,
  floor:(x:number,z:number)=>number,smile:T.Mesh){
 const [x,z]=places[index];
 const focused=stage==='council';
 const turn=index===4?(focused?page<2?0:s(t,0,.54):s(23.9-at.z,0,3.1)):0;
 const tilt=index===7?.23:index===4?-.02:0;
 const facing=Math.atan2(-x,16.74-z);
 const pg=index===4&&focused&&page===2;
 const front=Math.atan2(at.x-x,at.z-z);
 const yaw=facing+Math.atan2(Math.sin(front-facing),Math.cos(front-facing))*turn*.71;
 who.root.visible=true;who.root.position.set(x,floor(x,z),z);
 poseSupportingRole(who,yaw,index===7?-.16:0,tilt,0,0,clock+.43*index);
 if(index===7){
  who.upper.rotation.x+=.213;who.head.rotation.x-=.113;
 }
 if(index===4){
  who.head.rotation.y+=turn*.315;
  who.head.rotation.x+=pg?.092*Math.sin(Math.PI*s(t,.22,1.24)):0;
  smile.visible=pg&&t>.27;
  if(smile.visible){
   const lift=s(t,.27,.77);
   smile.scale.set(.942+.058*lift,.18+.82*lift,1);
  }
 }
 return Number.isFinite(who.root.position.y)&&Math.abs(who.root.position.y-24)<.19?1<<index:0;
}
export function councilView(aspect:number,page:number,position:T.Vector3){
 const compact=1-s(aspect,.52,1.25);
 const shot=(name:string,eye:T.Vector3,focus:T.Vector3,fov:number)=>
  ({eye,focus,fov,shot:'huanglong-council-'+name,allowReduced:true,blend:1});
 if(page===0)return shot('group',v(.24,27.37,23.88),v(0,25.1,18.39),54+50*compact);
 if(page===1)return shot('brocade',v(1.37,25.49,19.64),v(-.98,25.27,16.96),37+28*compact);
 const aim=v(2.30,25.36,20.39),offset=position.clone().sub(aim).setY(0).normalize();
 return shot('greeting',aim.clone().add(v(offset.x*1.69,.17,-.72+offset.z)),aim,30+12*compact);
}
