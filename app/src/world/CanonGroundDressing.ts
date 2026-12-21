import * as T from 'three';
import {type Atelier, rot} from './CanonAtelier';
import type {Footprint} from './CanonHouses';

type XYZ=[number,number,number];
type XZ=readonly [number,number];
type PathMetric=(x:number,z:number)=>number;
type Kind='fern'|'rush'|'tussock'|'bloom'|'shale'|'riverStone';
type Style='valley'|'ridge'|'waterEdge'|'village';
type District='五里沟'|'青牛镇'|'彩霞山'|'神手谷';
type Site={
 readonly id:string; readonly style:Style; readonly district:District;
 readonly x:number; readonly z:number; readonly radius:XZ; readonly angle?:number;
 readonly count?:number; readonly size?:number; readonly trail?:readonly XZ[];
 readonly clearance?:number;
};
type Sampler={height:(x:number,z:number)=>number;excluded?:(x:number,z:number,r:number,site:Site)=>boolean};
type Placement={id:string;kind:Kind;x:number;y:number;z:number;height:number;footprint:number;sx:number;sz:number;yaw:number;tint:number};
type Preset=[Kind,number,number,number,number,number];

// Terrain dressing sampler. Its only inputs are authored sites and read-only
// terrain queries. The sampler never mutates the scene, collider or player.
const terrainPresets: Record<Style,readonly Preset[]> = Object.freeze({
 valley: [['fern', .51, .18, .52, .21, 0.55], ['tussock', .37, .16, .53, .23, .67], ['riverStone', .12, .075, .265,.13,.78]],
 ridge: [['shale', .47, .093, .56, .2, .8], ['tussock', .36, .13, .38, .19, .68], ['fern', .17, .13, .32, .14, .55]],
 waterEdge: [['rush', .39, .19, .60, .22, .45], ['riverStone', .21, .075, .25, .12, .69], ['bloom', .40, .18, .42, .18, .43]],
 village: [['tussock', .53, .15, .41, .18, .52], ['riverStone', .18, .045, .16, .09, .68], ['bloom', .29, .15, .39, .14, .49]],
});
const finite = Number.isFinite;
const clamp = (v:number, a:number, b:number) => Math.max(a, Math.min(b, v));
const mix = (a:number,b:number,t:number)=>a+(b-a)*t;
const fnv = (value:string) => {
 let fx=2166136261;
 for (const c of value) fx=Math.imul(fx ^ c.charCodeAt(0),16777619);
 return fx >>> 0;
};
const makeRand = (seed:number) => {
 let a=seed>>>0;
 return () => {
  a=(a+0x6d2b79f5)>>>0;
  let x=Math.imul(a ^ (a>>>15),a|1);
  x^=x + Math.imul(x^(x>>>7),x|61);
  return ((x^(x>>>14))>>>0)*2.3283064365386963e-10;
 };
};
const roadClearance = (x:number,z:number,points:readonly XZ[]) => {
 let m=Infinity;
 for (let i=0;i<points.length-1;i++){
  const a=points[i], b=points[i+1];
  const dx=b[0]-a[0], dz=b[1]-a[1], l=dx*dx+dz*dz;
  const t=l>1e-9 ? clamp(((x-a[0])*dx+(z-a[1])*dz)/l,0,1) : 0;
  m=Math.min(m, Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t));
 }
 return m;
};
export function planDetails(sites:readonly Site[], query:Sampler, limits:{total?:number;perSite?:number}={}):Placement[] {
 const total=clamp(Math.floor(limits.total??900),0,2000), perSite=clamp(Math.floor(limits.perSite??82),0,220);
 if (!finite(total) || !finite(perSite) || total===0 || perSite===0) return [];
 const sorted=[...sites].sort((a,b)=>a.id>b.id?1:a.id<b.id?-1:0), out:Placement[]=[], occ=new Map<string,Placement[]>(), size=.72;
 const forbidden = (x:number,z:number,r:number,s:Site) => !!query.excluded?.(x,z,r,s);
 const at=(x:number,z:number)=>query.height(x,z);
 const collide = (x:number,z:number,r:number) => {
  const ix=Math.floor(x/size), iz=Math.floor(z/size);
  for (let a=ix-2;a<=ix+2;a++) for (let b=iz-2;b<=iz+2;b++) {
   for (const q of occ.get(a+':'+b)??[]) {
    if ((x-q.x)**2+(z-q.z)**2 < (r+q.footprint)**2) return true;
   }
  }
  return false;
 };
 for (const s of sorted) {
  if (out.length>=total) break;
  const preset=terrainPresets[s.style], [u,v]=s.radius;
  if (!preset || !finite(u) || !finite(v) || u<=0.5 || v<=0.5 || !finite(s.angle??0)) continue;
  const rand = makeRand(fnv(s.id)), target=clamp(Math.floor(s.count??perSite),0,perSite);
  if (!finite(target)) continue;
  const angle=s.angle??0, sin=Math.sin(angle), cos=Math.cos(angle), route=s.trail??[], clearance=clamp(s.clearance??.8,0,4);
  let accepted=0;
  for (let i=0;i<target*8 && accepted<target && out.length<total;i++) {
   const offset=(i%3)*2.094395 + (rand()-.5)*1.96;
   const density=rand()*.96+.04;
   const d=Math.sqrt(density);
   const xo=Math.cos(offset)*d*u, zo=Math.sin(offset)*d*v;
   const stripe=s.style==='ridge'?.43+.48*Math.abs(Math.cos(xo*1.77+s.z)):1;
   const x=s.x+xo*cos-zo*sin*stripe,z=s.z+xo*sin+zo*cos*stripe;
   if (!finite(x)||!finite(z)) continue;
   const p=rand(), char=p<preset[0][1]?preset[0]:p<preset[0][1]+preset[1][1]?preset[1]:preset[2];
   const [kind, , min,max,rRatio,sMax]=char;
   const h=mix(min,max,rand()**1.75)*clamp(s.size??1,.8,1.42);
   const bound=kind==='shale'?1.08:kind==='riverStone'?1.02:kind==='fern'?.89:.72;
   const footprint=clamp(h*Math.max(.56+rRatio,bound),.07,.64);
   if (route.length>1 && roadClearance(x,z,route)<clearance+footprint) continue;
   if (forbidden(x,z,footprint,s)||collide(x,z,footprint)) continue;
   const y=at(x,z), e=at(x+.19,z), w=at(x-.19,z), n=at(x,z+.19), st=at(x,z-.19);
   if (![y,e,w,n,st].every(finite)) continue;
   const sx=(e-w)/.38, sz=(n-st)/.38, slope=Math.hypot(sx,sz);
   if (slope>sMax) continue;
   const cut=Math.max(Math.abs(e-y),Math.abs(w-y),Math.abs(n-y),Math.abs(st-y));
   if (cut>.05+h*.32) continue; // stairs/cliffs/terrain tears, not a smoother proxy
   const q={id:s.id,kind,x,y,z,height:h,footprint,sx,sz,yaw:rand()*Math.PI*2,tint:rand()*.58+(1-density)*.42};
   const key=Math.floor(x/size)+':'+Math.floor(z/size);
   const old=occ.get(key);
   if (old) old.push(q);else occ.set(key,[q]);
   out.push(q);accepted++;
  }
 }
 return out;
}

const palette:Readonly<Record<Kind,readonly number[]>>=Object.freeze({
 rush:[0x4b643e,0x879450,0xccad72,0x625648],
 fern:[0x2b4738,0x56865d,0x86a76e,0xadb881],
 tussock:[0x514b32,0x6f754b,0xa2a370,0xc3b68b],
 bloom:[0x3e5b3b,0x83a369,0xdcceaa,0xffeac3],
 shale:[0x69776c,0x9caa9a,0xb1bcab,0xd5d1bb],
 riverStone:[0x77867a,0x9ea99b,0xc2c4ab,0xd9d6bd],
});
const tau=Math.PI*2;
const add=(a:XYZ,b:XYZ):XYZ=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sc=(a:XYZ,s:number):XYZ=>[a[0]*s,a[1]*s,a[2]*s];
const diff=(a:XYZ,b:XYZ):XYZ=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const lerp=(a:XYZ,b:XYZ,t:number):XYZ=>add(sc(a,1-t),sc(b,t));
const dir=(angle:number):XYZ=>[Math.cos(angle),0,Math.sin(angle)];
const blackFloor=-.045;
export function scenicMesh(kind:Kind, fallback=false){
 const pos:number[]=[], tone:number[]=[];
 const t=(a:XYZ,b:XYZ,c:XYZ,u:number,v:number,w:number)=>{pos.push(...a,...b,...c);tone.push(u,v,w);};
 const quad=(a:XYZ,b:XYZ,c:XYZ,d:XYZ,x:number,y:number,z:number,w:number)=>{t(a,b,c,x,y,z);t(a,c,d,x,z,w);};
 // Upturned and tapered leaf, with a folded 3-D centerline.
 function blade(root:XYZ,mid:XYZ,tip:XYZ,width:number,angle:number,index:number,bright=.18){
  const side=sc(dir(angle+Math.PI/2),width), ridge=add(mid,[0,width*.24,0]);
  const left=add(mid,side),right=diff(mid,side);
  t(root,left,ridge,index,index+.33,index+.57+bright);
  t(root,ridge,right,index,index+.57+bright,index+.09);
  t(left,tip,ridge,index+.33,index+.89+bright,index+.57+bright);
  t(right,ridge,tip,index+.09,index+.57+bright,index+.89+bright);
 }
 if(kind==='fern'){
  const n=fallback?4:6;
  for(let i=0;i<n;i++){
   const angle=i*tau/n+(i%2)*.25, d=dir(angle), base=sc(d,.015+(i%3)*.006);
   const right=dir(angle+Math.PI/2), tall=.71+(i%3)*.09;
   const curve=(u:number)=>add(base,add(sc(d,(.52+(i%2)*.12)*u*u),[0,blackFloor+tall*(u-.17*u*u),0]));
   const steps=fallback?3:4;
   for(let j=0;j<steps;j++){
    const a=curve(j/steps), b=curve((j+1)/steps);
    quad(add(a,sc(right,.009)),diff(a,sc(right,.009)),diff(b,sc(right,.008)),add(b,sc(right,.008)),.78,.65,.87,1.08);
   }
   for(let j=1;j<steps+1;j++){
    const r=(j+.45)/(steps+1.08), a=curve(r);
    for(const s of [-1,1]){
     const d1=dir(angle+s*(1.31-.28*r)), length=(.22+(j===2 ? .051 : 0))*(1.16-r);
     const b=add(a,add(sc(d1,length*.55),[0,.058,0]));
     const c=add(a,add(sc(d1,length),[0,.065-.033*r,0]));
     blade(a,b,c,.047*(1.24-r),angle+s*(1.31-.28*r),.89+.57*r,.23);
    }
   }
  }
 }else if(kind==='tussock'||kind==='rush'){
  const n=fallback?5:7;
  for(let i=0;i<n;i++){
   const angle=i*2.39996323+.28, d=dir(angle), x=sc(d,.055+.015*(i%4));
   const rush=kind==='rush', tall=(rush?.68:.52)+(i%4)*.12;
   const base=add(x,[0,blackFloor,0]), tip=add(x,add(sc(d,(rush?.29:.5)*(1.4-tall)),[0,tall,0]));
   blade(base,add(lerp(base,tip,.52),sc(d,-.045)),tip,(rush?.021:.033)*(1+.34*(i%2)),angle,.28+i*.14,.18);
   if(rush&&!fallback&&i%3===1){
    const stalk=add(tip,[0,.056,0]), s=dir(angle+Math.PI/2), b=add(tip,[0,.155,0]);
    const l=sc(s,.025);
    t(diff(stalk,l),add(stalk,l),b,2.31,2.66,2.35);
    t(add(stalk,sc(d,.026)),diff(stalk,sc(d,.021)),b,2.25,2.65,2.35);
   }
  }
 }else if(kind==='bloom'){
  const n=fallback?2:3;
  for(let i=0;i<n;i++){
   const d=dir(i*2.399963), off=sc(d,(i+.55)*.091), base=add(off,[0,blackFloor,0]);
   const q=add(off,add(sc(d,.05),[0,.58+i*.13,0])), side=sc(dir(i*2.399963+Math.PI/2),.016);
   quad(diff(base,side),add(base,side),add(q,side),diff(q,side),.7,1.0,1.5,1.2);
   quad(diff(base,sc(d,.016)),add(base,sc(d,.016)),add(q,sc(d,.016)),diff(q,sc(d,.016)),.7,1.0,1.5,1.2);
   for(const a of [-.9,1]) {
    const v=dir(i*2.399963+a), l=add(lerp(base,q,.34),sc(v,.15));
    blade(lerp(base,q,.17),l,add(l,add(sc(v,.09),[0,.031,0])),.05,i*2.399963+a,.7);
   }
   for(let j=0;j<5;j++){
    const a=j*tau/5+i*.39, d=dir(a), side=dir(a+Math.PI/2);
    const l=add(q,add(sc(d,.062),sc(side,.034))), r=add(q,add(sc(d,.062),sc(side,-.034)));
    const tip=add(q,add(sc(d,.115),[0,.033,0]));
    t(q,l,tip,2.15,2.82,2.94);t(q,tip,r,2.15,2.94,2.63);
   }
  }
 }else{
  const n=fallback?6:8;
  const isRock = kind==='riverStone';
  const ring=(j:number,i:number):XYZ=>{
   const a=i*tau/n, shape=1+Math.sin(i*2.7)*.11+Math.cos(i*2.39996)*.073;
   const span=isRock?[.62,.79,.62,.26][j]:[.62,.84,.70,.59][j];
   const y=(isRock?[blackFloor,.29,.66,.88]:[blackFloor,.16,.46,.63])[j]+(j?Math.sin(i*2.39996+j*.71)*(isRock?.047:.092):0);
   return [Math.cos(a)*shape*span+(.029*j),y,Math.sin(a)*shape*span*(isRock?.83:.62)+.045*j];
  };
  for(let j=0;j<3;j++)for(let i=0;i<n;i++){
   const a=ring(j,i),b=ring(j,(i+1)%n), c=ring(j+1,(i+1)%n), d=ring(j+1,i);
   const band=(isRock?[.23,.69,1.31]:[.34,.59,1.25])[j]+(i%3)*.13;
   // reversed from the ring progression to face outward.
   quad(b,a,d,c,band+.05,band,band+.67,band+.53);
  }
  for(let i=0;i<n;i++) t(ring(3,(i+1)%n),ring(3,i),[.13,isRock?.96:.69,.12],2.05+(i%3)*.1,2.24,2.65);
 }
 return {pos,tone};
}

// Authored verges, rather than a world-wide random furniture pass.
export const canonGroundSites:readonly Site[]=[
 {id:'01-farm-east',district:'五里沟',style:'village',x:-146.95,z:688.3,radius:[1.55,5.8],angle:-.21,count:42,size:1.26},
 {id:'02-farm-corner',district:'五里沟',style:'village',x:-154.15,z:680.8,radius:[2.05,3.2],angle:.13,count:36,size:1.32},
 {id:'03-willow-road',district:'五里沟',style:'valley',x:-136.48,z:678.2,radius:[5.1,2.3],angle:.32,count:36,size:1.25},
 {id:'04-dry-runnel',district:'五里沟',style:'ridge',x:-124.21,z:670.22,radius:[4.7,1.93],angle:.47,count:29,size:1.21},
 {id:'05-market-foot',district:'青牛镇',style:'village',x:-105.7,z:670.06,radius:[5.2,2.12],angle:.12,count:42,size:1.19},
 {id:'06-inn-verge',district:'青牛镇',style:'ridge',x:-89.47,z:663.6,radius:[4.1,2.17],angle:.18,count:31,size:1.19},
 {id:'07-tea-verge',district:'青牛镇',style:'village',x:-72.08,z:657.45,radius:[4.9,2.65],angle:-.18,count:43,size:1.24},
 {id:'08-cliff-shoulder',district:'彩霞山',style:'ridge',x:-17.8,z:617.46,radius:[3.3,6.0],angle:-.23,count:35,size:1.31},
 {id:'09-cliff-facing',district:'彩霞山',style:'ridge',x:-4.63,z:618.2,radius:[2.57,4.4],angle:-.2,count:36,size:1.34},
 {id:'10-ledge-foot',district:'彩霞山',style:'ridge',x:-12.48,z:598.58,radius:[2.1,4.9],angle:-.31,count:30,size:1.33},
 {id:'11-cliff-outlook',district:'彩霞山',style:'ridge',x:3.81,z:589.8,radius:[4.3,2.42],angle:-.28,count:29,size:1.29},
 {id:'12-vale-banks',district:'神手谷',style:'valley',x:25.56,z:576.4,radius:[5.2,2.71],angle:-.1,count:42,size:1.34},
 {id:'13-valley-crossing',district:'神手谷',style:'valley',x:43.33,z:567.28,radius:[4.64,2.1],angle:.24,count:45,size:1.25},
 {id:'14-herb-wall',district:'神手谷',style:'waterEdge',x:59.39,z:578.97,radius:[5.3,1.67],angle:.04,count:38,size:1.34},
 {id:'15-medicine-door',district:'神手谷',style:'valley',x:61.78,z:550.56,radius:[3.8,2.15],angle:.28,count:33,size:1.28},
];
const bounds:readonly Footprint[]=[
 [-158.7,688.45,3.7,3.33],     // tended rows and fence
 [-155.05,690.1,.31,5.1],[-147.61,690.1,.36,5.1],[-145.34,690.04,.85,.74],
 [22,599,6.93,7.61],[37,548,3.89,3.97], // exercise stones and outer verge
 [61,573,5.65,3.76],[65.78,573.12,.55,3.46], // medicine beds and lattice
 [-6.31,607,6.58,1.83],[12.36,577.65,5.27,1.59], // main gates
 [-84,654,2.1,2.65],[-12,624,2.02,2.02],[-1,591,2.1,2.1],
 [45,561,1.9,1.84],[54,554,1.68,1.69],
];
export const canonDressingCaps=Object.freeze({
 desktop:{total:560,perSite:46,range:53,replacementGap:.63},
 compact:{total:315,perSite:21,range:38,replacementGap:.55},
});
export function planCanonGroundDetails(terrain:Atelier['terrain'],path:PathMetric,buildings:readonly Footprint[],compact:boolean,occupied?:(x:number,z:number,r:number)=>boolean):Placement[] {
 const params=compact?canonDressingCaps.compact:canonDressingCaps.desktop;
 const structures=[...buildings,...bounds];
 return planDetails(canonGroundSites,{height:terrain,excluded:(x,z,r,site)=>{
  if(terrain(x,z)<.15||occupied?.(x,z,r))return true;
  const width=site.district==='青牛镇'?2.54:site.district==='彩霞山'?2.08:1.58;
  if(path(x,z)<width+r+.15)return true;
  return structures.some(([u,v,w,d])=>Math.abs(x-u)<w+r+.21&&Math.abs(z-v)<d+r+.21);
 }},params);
}
function addGeom(kind:Kind,compact:boolean){
 const {pos,tone}=scenicMesh(kind,compact),geo=new T.BufferGeometry();
 const tint=palette[kind].map(c=>new T.Color(c)), rgb:number[]=[], c=new T.Color();
 for(const index of tone){
  const k=clamp(Math.floor(index),0,tint.length-1);
  c.lerpColors(tint[k],tint[Math.min(k+1,tint.length-1)],clamp(index-k,0,1));
  rgb.push(c.r,c.g,c.b);
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.computeVertexNormals();geo.computeBoundingSphere();
 geo.name='地表叶片或断层色';
 geo.userData.motionExtent=.095;
 return geo;
}
const kindNames:Record<Kind,string>={fern:'根生曲蕨',rush:'垂尖灯芯草',tussock:'针叶簇',bloom:'浅色地花',shale:'风化叠片',riverStone:'圆砾砾脉'};
const districtTint:Record<District,T.Color[]>={
 五里沟:[new T.Color(0xf8edca),new T.Color(0xffe8bb)],
 青牛镇:[new T.Color(0xdce2c2),new T.Color(0xedcb99)],
 彩霞山:[new T.Color(0xdedfd0),new T.Color(0xe3ddce)],
 神手谷:[new T.Color(0xe3eddf),new T.Color(0xe4ecc7)],
};
export const useSmallScenicDressing=()=>typeof window!=='undefined'&&(
 (window.matchMedia?.('(pointer:coarse)').matches??false)||(window.innerWidth>0&&window.innerWidth<620)
);
/** Build view-only meshes; no new ground, shade lights, pick targets or obstacles.
 * Returns a mask centered on verified new geometry. Otherwise identical
 * existing billboards are retired only where there is a replacement. */
export function addCanonGroundDetails(a:Atelier,path:PathMetric,buildings:readonly Footprint[]){
 const compact=useSmallScenicDressing();
 const cog=compact?canonDressingCaps.compact:canonDressingCaps.desktop;
 const reduce=typeof window!=='undefined'&&(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false);
 const next=planCanonGroundDetails(a.terrain,path,buildings,compact,a.ops.dressingOccupied);
 const sites=new Map(canonGroundSites.map(s=>[s.id,s]));
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 const stone=new T.MeshLambertMaterial({vertexColors:true,emissive:0x697c72,emissiveIntensity:.058});
 if(!reduce){
  material.onBeforeCompile=s=>{
   s.uniforms.scenicTime=a.time;
   const breezeShader=[
    '#include <begin_vertex>',
    '#ifdef USE_INSTANCING',
    'vec2 root=instanceMatrix[3].xz;',
    'float bend=max(0.,transformed.y);',
    'float pulse=sin(dot(root,vec2(.48,.34))+scenicTime*1.19);',
    'transformed.x+=bend*bend*pulse*.074;',
    'transformed.z+=bend*bend*sin((root.x-root.y)*.28+scenicTime*.83)*.034;',
    '#endif'
   ].join('\n');
   s.vertexShader='uniform float scenicTime;\n'+s.vertexShader.replace('#include <begin_vertex>',breezeShader);
  };
  material.customProgramCacheKey=()=> 'local-verge-volume-rooted-v1';
 }
 const geos=new Map<Kind,T.BufferGeometry>();
 const slopeBase=new T.Vector3(0,1,0),normal=new T.Vector3();
 const meshTint=new T.Color(), oDistrict=a.district;
 const cells=new Map<string,Placement[]>();
 for(const q of next){
  const s=sites.get(q.id)!;
  if(!geos.has(q.kind))geos.set(q.kind,addGeom(q.kind,compact));
  const geo=geos.get(q.kind)!;
  const rock=q.kind==='shale'||q.kind==='riverStone';
  const qrot=rot(q.kind==='shale'?(s.angle??0)+Math.PI*.5+.48*(q.tint-.5):q.yaw);
  if(rock)qrot.premultiply(new T.Quaternion().setFromUnitVectors(slopeBase,normal.set(-q.sx,1,-q.sz).normalize()));
  const [p,l]=districtTint[s.district];
  const shade=meshTint.lerpColors(p,l,q.tint).multiplyScalar(.88+.21*q.tint).clone();
  a.district=s.district;
  // Rock follows the local surface plane, roots are partly below terrain.
  const wide=rock?q.height*(.87+.13*q.tint):q.height*(.76+.16*q.tint);
  const height=rock?q.height*(q.kind==='shale'?.83:.71+.22*q.tint):q.height;
  a.at('近景·'+kindNames[q.kind],geo,rock?stone:material,shade,q.x,q.y-(rock?.014:.019),q.z,wide,height,wide,qrot,false,cog.range);
  const key=Math.floor(q.x)+':'+Math.floor(q.z), list=cells.get(key);
  if(list)list.push(q);else cells.set(key,[q]);
 }
 a.district=oDistrict;
 return {
  placed:next,
  covers(x:number,z:number) {
   const a=Math.floor(x), b=Math.floor(z);
   for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
    const list=cells.get(i+':'+j);
    if(list?.some(q=>Math.hypot(x-q.x,z-q.z)<Math.min(cog.replacementGap,q.footprint+.23)))return true;
   }
   return false;
  },
 };
}
