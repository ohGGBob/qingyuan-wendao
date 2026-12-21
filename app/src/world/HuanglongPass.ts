import {gateSeal} from './HuanglongGateSeal';
import {StoneBatch,seeded,type Point} from './HuanglongGeometry';

type Grade=(x:number,z:number)=>number;
const {PI,cos,sin,abs,pow,sign}=Math;
const tau=PI*2;
const slate=0x31454a,stone=0x838679,bronze=0xb69157,brass=0xccaa6a,jade=0x437269;
const dark=0x253933,cedar=0x483b30;

// The courtyard is traversed in both directions. Two slim weathered metal
// seams join the existing round inlays rather than painting a one-way arrow.
// Outside the seal each piece follows one metre of the actual terrain grid.
// There are no changes to the fitted ground, floor edge or actors' foot IK.
function road(b:StoneBatch,ground:Grade,low:boolean){
 for(const s of [-1,1]){
  const p=(x:number,z:number,h=.017):Point=>[s*x,ground(s*x,z)+h,z];
  // Cut the end pieces to meet the bronze outer edges of the medallions.
  for(const [z,centre,radius,direction] of [[-3,gateSeal.z,gateSeal.lip,-1],[5,gateSeal.z,gateSeal.lip,1],[14,18,3.92,-1]]){
   const arc=(x:number,h=.017)=>p(x,centre+direction*Math.sqrt(radius*radius-x*x-.44),h);
   b.quad(p(1.87,z),p(2.13,z),arc(2.13),arc(1.87),slate,.92,.88);
   for(const x of [1.89,2.081]){
    b.quad(p(x,z,.020),p(x+.029,z,.020),arc(x+.029,.020),arc(x,.020),bronze,1.06,.91);
   }
  }
  for(let z=-27;z<14;z++){
   if(z>=-3&&z<5)continue;
   const a=z+.014,c=z+.986;
   b.quad(p(1.87,a),p(2.13,a),p(2.13,c),p(1.87,c),slate,.88,.92);
   for(const x of [1.89,2.081]){
    b.quad(p(x,a,.020),p(x+.029,a,.020),p(x+.029,c,.020),p(x,c,.020),bronze,.9,1.06);
   }
   if((z+27)%3===0){
    const q=(x:number,d:number)=>p(2+x,z+.5+d,.022);
    b.quad(q(0,-.44),q(.14,0),q(0,.44),q(-.14,0),brass);
    const r=(x:number,d:number)=>p(2+x,z+.5+d,.024);
    b.quad(r(0,-.28),r(.084,0),r(0,.28),r(-.084,0),jade);
   }
   if(z>-5)continue;
   // Stone sill and recessed water slots within the existing handrail.
   const a0=p(5.7,z,-.06),a1=p(5.7,z+1,-.06),h0=p(5.7,z,.18),h1=p(5.7,z+1,.18);
   b.quad(a0,a1,h1,h0,slate,.55,.94);
   b.quad(h0,h1,p(6.06,z+1,.18),p(6.06,z,.18),stone);
   b.quad(p(6.06,z,.18),p(6.06,z+1,.18),p(6.06,z+1,-.05),p(6.06,z,-.05),slate,1,.75);
   for(const end of z===-27?[z]:z===-5?[z+1]:[]){
    b.quad(p(5.7,end,-.06),p(6.06,end,-.06),p(6.06,end,.18),p(5.7,end,.18),slate,.63,1);
   }
   if(!low){
    b.quad(p(5.694,z+.13,.038),p(5.694,z+.87,.038),p(5.694,z+.87,.126),p(5.694,z+.13,.126),stone,.62,.83);
   }
  }
 }
}

// Basal fragments follow the same height field as the apron. They nest
// in the verge beyond the rails; the west turn at z = -4.92 stays open.
function verge(b:StoneBatch,ground:Grade,low:boolean){
 for(const side of [-1,1]){
  const rnd=seeded(side<0?1839:605),n=low?5:7;
  for(let i=0;i<(low?6:9);i++){
   const x=side*(6.84+rnd()*1.61),z=-6.87-i*.84-.61*rnd();
   const size=.25+.74*rnd(),h=size*(.26+.46*rnd()),phase=rnd()*tau;
   const point=(j:number,r:number,y:number):Point=>{
    const a=phase+j*tau/n,dx=x+r*size*cos(a),dz=z+r*size*sin(a)*1.21;
    return [dx,ground(dx,dz)+y,dz];
   };
   const top=point(0,.18,h),base:Point[]=[],edge:Point[]=[];
   const rock=[0x565d56,0x776d5b,0x666d62,0x545249][i%4];
   for(let j=0;j<n;j++){
    const r=.64+.41*rnd();
    base.push(point(j,r,-.16));
    edge.push(point(j,r*.78,h*(.44+.39*rnd())));
   }
   for(let j=0;j<n;j++){
    const k=(j+1)%n;
    b.quad(base[j],base[k],edge[k],edge[j],rock,.51,.88);
    b.tri(edge[j],edge[k],top,j%3===1?0x73785a:rock,.94,.88,1.14);
   }
  }
 }
}

// Four split metal cups cradle the ward lights. They sit on the old stone
// posts, never across the camera or the physical ten-metre opening.
function ward(b:StoneBatch,ground:Grade,low:boolean){
 for(const s of [-1,1])for(const z of [9.5,3,-2]){
  const x=s*6.31,y=ground(x,z)+(z===3?4.28:2.34)+.21;
  b.pillar(x,y,z,.31,.405,.089,slate,8,false);
  b.pillar(x,y+.089,z,.425,.417,.054,brass,8);
  for(let k=0;k<4;k++){
   const a=k*PI*.5+PI*.25;
   const q=(r:number,t:number,h:number):Point=>[x+r*cos(a+t),y+h,z+r*sin(a+t)];
   const l=q(.405,-.60,.135),r=q(.405,.60,.135),c=q(.485,0,.33),tip=q(.452,0,.58);
   b.tri(l,r,c,bronze,.67,.79,1.04);
   b.tri(l,c,tip,bronze,.83,1.02,1.16);b.tri(c,r,tip,brass,.91,.69,1.08);
   if(!low)b.tri(q(.452,-.184,.26),q(.452,.184,.26),q(.487,0,.405),jade);
   // A tapered bracket carries the bowl into its dark, narrow foot.
   b.tri(q(.544,-.26,-.26),q(.544,.26,-.26),q(.34,0,-1.49),bronze,.9,1.06,.62);
  }
 }
}

// A crooked leader and split, windward sprays. A handful of overlapping
// needle fans break each nearby silhouette; no billboard faces the camera.
// Spare distant needles first on both detail levels.
function juniper(b:StoneBatch,base:Point,h:number,angle:number,seed:number,low:boolean,near=false){
 const rnd=seeded(seed),dx=cos(angle),dz=sin(angle);
 const q=(u:number,y:number,d:number):Point=>[base[0]+h*(u*dx-d*dz),base[1]+y*h,base[2]+h*(d*dx+u*dz)];
 const spine=[q(0,-.06,0),q(-.021,.24,.014),q(.097,.46,.009),q(.077,.70,-.035),q(.243,.92,-.02)];
 for(let j=0;j<4;j++)b.beam(spine[j],spine[j+1],(.049-j*.010)*h,cedar,(.039-j*.010)*h,low?4:5);
 const n=near?(low?9:11):(low?5:7),count=near?(low?4:5):2;
 for(let k=0;k<6;k++){
  const node=spine[Math.min(4,1+(k>>1)+(k===5?1:0))],side=k%2?1:-1;
  const len=(.36-.038*k)*(.76+rnd()*.41);
  const height=.366+.103*k+.061*rnd(),d=.19*sin(1.98*k-.4);
  const elbow=q(.13+side*len*.49,height-.091,d*.69);
  const tip=q(.16+side*len,height,d);
  b.beam(node,elbow,.020*h,cedar,.012*h,4);
  b.beam(elbow,tip,.013*h,cedar,.005*h,4);
  for(let j=0;j<count;j++){
   const scale=near?1.12:1;
   const radius=(.17+.067*rnd())*h*scale*(1-j*.112);
   const w=side*h*([0,-.09,.147,.071,-.15][j]+.036*rnd()),veer=(rnd()-.5)*radius+h*[0,-.04,.04,-.13,.10][j];
   const x=tip[0]+w*dx-veer*dz,y=tip[1]+h*([.028,.086,.020,.053,.005][j]+.016*rnd()),z=tip[2]+w*dz+veer*dx;
   const high:Point=[x+.066*h*dx,y+radius*(.56+rnd()*.17),z+.066*h*dz];
   const lowPoint:Point=[x,y-.29*radius,z];
   const edge=Array.from({length:n},(_,a):Point=>{
    const phi=tau*a/n+j*.4,r=radius*(.46+.48*rnd()+.22*(a%2));
    return [x+r*cos(phi),y+radius*((rnd()-.45)*.43+.15*cos(phi+angle)),z+r*sin(phi)*.87];
   });
   const leaf=[0x44624b,0x617754,0x57714e][(2*k+j)%3];
   for(let i=0;i<n;i++){
    const l=edge[i],r=edge[(i+1)%n];
    b.tri(l,r,high,leaf,.86,.93,1.31);
    b.tri(r,l,lowPoint,dark,.93,.99,.69);
    if(near&&i%2===1){
     const needle:Point=[x+1.31*(l[0]-x),l[1]+(.29*rnd()-.16)*radius,z+1.31*(l[2]-z)];
     b.tri(l,needle,r,leaf,.76,1.12,.98);
    }
   }
  }
 }
}

// The cliff faces are packed faulted slabs, not rings of separate cones.
// Elevations are authored in world space so that the same split skyline
// frames both thunder and the reverse shot from the seven flight trails.
type Spur=readonly [x:number,z:number,crown:number,width:number,depth:number,heading:number,seed:number];
const spurs:readonly Spur[]=[
 [-49.8,12.2,54.1,8.4,8.1,.43,120],[-41.3,2.5,41.8,6.3,7.6,.36,455],
 [-54.2,-2.8,48.0,7.1,10.8,.47,348],[-52.8,-39.8,50.7,7.3,10.5,.05,977],
 [-55.1,-49.2,57.1,6.8,8.6,.14,896],[-46.4,-51.8,46.6,5.6,7.4,.39,810],
 [46.8,-47.8,48.8,9.8,8.8,.14,129],[40.1,-56.4,54.8,7.3,9.9,-.22,324],
 [34.4,-61.4,43.0,6.3,7.0,-.38,750],[53.6,-36.2,44.3,8.0,12.4,.15,721],
 // Two frames of the valley opening viewed from the gate. The chasm
 // between them is left intact for the wings and the seven rising lights.
 [-23.8,-48.2,35.7,6.8,7.9,-.31,781],[-27.8,-55.3,40.2,7.7,8.6,-.42,722],
 [19.7,-48.4,32.6,5.2,8.7,.10,623],[25.4,-55.2,39.1,7.5,8.7,.12,557],
 // Lower eastern spur beyond the occupied frontage of the courtyard.
 [43.7,14.8,42.1,8.0,10.3,.59,404],[48.0,24.3,49.5,8.3,10.7,.65,884],
];

type RockFace=readonly [a:Point,b:Point,c:Point];
function spur(b:StoneBatch,raw:Spur,ground:Grade,low:boolean,housing?:RockFace[]):Point{
 const [x,z,top,w,d,a,seed]=raw,rng=seeded(seed*761),c=cos(a),s=sin(a);
 const n=low?9:13;
 const square=(v:number)=>sign(v)*pow(abs(v),.63);
 const columns=Array.from({length:n},(_,i)=>{
  const th=tau*(i+.32*rng())/n;
  const reach=.78+.28*rng();
  const shade=.72+.25*rng()+.074*sin(th*3.1);
  return {u:square(cos(th))*reach,v:square(sin(th))*reach,split:rng()-.5,shade,grain:rng()};
 });
 const levels=low?[0,.34,.61,.77,.91,1]:[0,.34,.54,.61,.77,.81,.91,1];
 // Keep every lookout and tree anchored in the same place at either LOD.
 const lean=.28*sin(seed*1.145),slip=.22*cos(seed*.72),phase=seed*.04;
 const point=(j:number,t:number):Point=>{
  const {u,v,split}=columns[j];
  const width=1.03-.29*t-.37*t*t-.086*(t>=.81?1:0)+.08*sin(phase+t*7.8);
  const flank=width*(1+.13*sin(j*1.64+t*2.6)+.17*split);
  const bend=t*(1-t)*.21;
  const dx=w*(flank*u+t*lean+bend),dz=d*(flank*v+t*slip-bend*.38);
  const xx=x+dx*c-dz*s,zz=z+dx*s+dz*c;
  const floor=ground(x,z)-1.1;
  const y=floor+t*(top-floor)+(split*3.37+sin(j*.97+phase)*.78)*t;
  return [xx,t===0?Math.min(y,ground(xx,zz)-.78):y,zz];
 };
 const colours=[0x4a5c5b,0x5a6861,0x60706a,0x546564,0x66706a,0x465656];
 let prev=columns.map((_,j)=>point(j,0));
 for(let i=1;i<levels.length;i++){
  const t=levels[i],row=columns.map((_,j)=>point(j,t));
  for(let j=0;j<n;j++){
   const next=(j+1)%n,{shade,grain}=columns[j],ink=colours[Math.floor(grain*colours.length)];
   const tone=(t===.81||t===1)&&grain>.72?0x69735a:ink;
   const light=.68+.30*t;
   b.quad(prev[j],prev[next],row[next],row[j],tone,shade*light,shade*(light+.077));
   if(housing&&t>=.61)housing.push([prev[j],prev[next],row[next]],[prev[j],row[next],row[j]]);
  }
  prev=row;
 }
 const cap:Point=[x+w*lean*c-d*slip*s,top+.48,z+w*lean*s+d*slip*c];
 for(let j=0;j<n;j++){
  const next=(j+1)%n;
  b.tri(prev[j],prev[next],cap,0x536457,.74,.86,1.05);
  housing?.push([prev[j],prev[next],cap]);
 }
 return cap;
}

// Top of the very mesh the support belongs to, not the walkable height
// field well below. Side/eave projections are never a source of contact.
function rockTop(shell:readonly RockFace[],x:number,z:number){
 let height=-Infinity;
 for(const [a,b,c] of shell){
  const bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2],d=bx*cz-bz*cx;
  if(abs(d)<.00001)continue;
  const qx=x-a[0],qz=z-a[2],u=(qx*cz-qz*cx)/d,v=(bx*qz-bz*qx)/d;
  if(u>=-.000001&&v>=-.000001&&u+v<=1.000001)
   height=Math.max(height,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));
 }
 return height;
}
function lookoutBearing(decor:StoneBatch,[x,y,z]:Point,low:boolean,shell:readonly RockFace[]){
 const n=low?10:12,rim=2.135,phase=.22;
 const joints=[-1.11,-.682,-.629,-.184,-.130,.236,.294];
 const shape:Array<{base:Point;cap:Point;angle:number;}>=[];
 for(let i=0;i<n;i++){
  const a=i*tau/n+phase,dx=cos(a),dz=sin(a),width=1+.045*cos(i*1.63+.4);
  let base:Point|undefined;
  for(const r of [1.95,1.78,1.57,1.31,1.05,.82]){
   const bx=x+r*width*dx,bz=z+r*width*dz,h=rockTop(shell,bx,bz);
   if(Number.isFinite(h)&&h>y-4.5){base=[bx,Math.min(y-1.41,h-.22),bz];break}
  }
  if(!base)return false;
  shape.push({base,cap:[x+rim*dx,y+.294,z+rim*dz],angle:a});
 }
 const stoneBands=[0x55594e,0x687068,0x434840,0x777a69,0x52564b,0x858573,0xa7a38b];
 const station=(j:number,k:number):Point=>{
  const {base,cap,angle}=shape[j%n];
  if(k===0)return base;
  const index=k-1, nd=j%n,
   t=[.18,.45,.35,.70,.58,.91,1][index],
   edge=k>=6?.075:0,shift=edge+.052*sin(nd*1.98+k*.62),
   ramp=(a:number,b:number)=>a+(b-a)*t;
  // Dressed courses stay level above the first irregular buried footing.
  // The top posts and floor are still the same original objects.
  return [ramp(base[0],cap[0])+shift*cos(angle),y+joints[index],ramp(base[2],cap[2])+shift*sin(angle)];
 };
 for(let j=0;j<n;j++)for(let k=1;k<=joints.length;k++){
  const light=.81+.13*cos((j+.1)*tau/n-.47)+.082*sin(j*1.53);
  decor.quad(station(j,k-1),station(j+1,k-1),station(j+1,k),station(j,k),
   stoneBands[k-1],light,light*(k===7?1.18:1.02));
 }
 return true;
}
function lookout(b:StoneBatch,[x,y,z]:Point,low:boolean,housing?:readonly RockFace[]){
 // A weather-worn, open-sided watch shelter is a scale cue high on the
 // outer shoulder, not a quest destination, beacon effect or new gate.
 if(!housing||!lookoutBearing(b,[x,y,z],low,housing))b.pillar(x,y-1.91,z,2.54,2.12,2.20,0x565e58,8);
 b.pillar(x,y+.28,z,2.21,2.16,.24,stone,8);
 const p=(i:number,r:number,h:number):Point=>[x+r*cos(i*PI/3),y+h,z+r*sin(i*PI/3)];
 for(let i=0;i<6;i++){
  const j=i+1,u=p(i,1.53,.46);
  b.pillar(u[0],u[1],u[2],.11,.09,2.26,0x653f2a,low?4:6,false);
  b.beam(p(i,1.53,2.56),p(j,1.53,2.56),.154,0x614934,.154,4);
  if(!low)b.beam(p(i,1.54,1.04),p(j,1.54,1.04),.065,bronze,.065,4);
  const corner=p(i,2.65,2.99),mid=p(i+.5,2.22,2.72),next=p(j,2.65,2.99);
  const r=p(i,1.24,3.17),t=p(i+.5,1.06,3.05),q=p(j,1.24,3.17);
  b.quad(corner,mid,t,r,slate);b.quad(mid,next,q,t,0x3b5150);
  b.tri(r,t,p(0,0,4.36),0x3b5150,.72,.91,1.12);
  b.tri(t,q,p(0,0,4.36),slate,.76,.84,1.1);
  b.beam(corner,mid,.070,bronze,.073,4);b.beam(mid,next,.073,bronze,.070,4);
  b.beam(corner,p(i,2.89,3.32),.09,bronze,.032,4);
 }
 b.pillar(x,y+4.19,z,.17,.026,.67,bronze,6);
}

export function addHuanglongPass(stone:StoneBatch,details:StoneBatch,ground:Grade,low:boolean){
 road(details,ground,low);
 ward(details,ground,low);
 verge(stone,ground,low);
 for(const [x,z,h,angle,seed] of [
  [-8.34,-7.63,3.43,-1.20,742],[8.02,-6.62,3.91,1.07,761],
  [-8.03,-10.1,2.22,-1.14,720],[8.4,-9.52,2.43,.65,786],
 ]){
  juniper(details,[x,ground(x,z),z],h,angle,seed,low,h>3);
 }
 for(const raw of spurs){
  const seed=raw[6],housing=seed===455?[] as RockFace[]:undefined;
  const cap=spur(stone,raw,ground,low,housing);
  if(seed===455||seed===129)lookout(details,cap,low,housing);
  else if(seed!==348&&seed!==810&&seed!==721&&seed!==722&&seed!==557)
    juniper(details,cap,2.94+seed%4*.31,seed*.034,seed,low);
 }
}

