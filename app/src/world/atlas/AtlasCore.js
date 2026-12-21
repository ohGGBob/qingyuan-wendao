export const ATLAS_BOUNDS = Object.freeze({west:-330,east:310,north:-490,south:333});
export const ATLAS_WATER_LEVEL = 5.25;
const clamp = (v,lo=0,hi=1) => Math.min(hi,Math.max(lo,v));
const smooth = (lo,hi,v) => { const u=clamp((v-lo)/(hi-lo)); return u*u*(3-2*u); };
const mix = (a,b,t) => a + (b-a)*t;
const dist = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const node = (id,label,x,z,y,zone,kind,radius,description) => Object.freeze({
  id,label,x,z,y,zone,kind,radius,description,point:Object.freeze([x,z,y]),
});
export const ATLAS_PLACES = Object.freeze([
  node('home','山边小村',214,-145,11,'镜州东麓','village',22,'土屋、茶畦与竹林围着家门。'),
  node('qingniu','青牛镇',64,-138,10,'镜州南道','town',25,'过木桥入镇。沿北道上太岳山，向西可去七玄门。'),
  node('caixia','彩霞山 · 七玄门',-137,-161,34,'镜州 · 彩霞山','gate',25,'松崖之间可见七玄门山门。'),
  node('shenshou','神手谷',-183,-85,21,'镜州 · 彩霞山','valley',23,'岩壁合抱的药圃和草庐。'),
  node('ridge','松岭驿',-107,33,14,'南下驿道','inn',18,'沿溪转向南行，可望见岚州田畴。'),
  node('jiayuan','嘉元城 · 西市',75,193,8.4,'岚州 · 嘉元城','city',27,'入城后的青石街道，沿河去东市。'),
  node('harbor','嘉元码头',169,221,8.1,'岚州 · 嘉元城','harbor',23,'沿东岸的四条木栈桥，可以下到水边。'),
  node('huangfeng','太岳山 · 黄枫谷外',84,-417,53,'建州 · 太岳山','temple',24,'登上北侧山路，远望太岳山中的枫林与谷门。'),
]);
export const ATLAS_START = ATLAS_PLACES[0];
const byId = new Map(ATLAS_PLACES.map(p=>[p.id,p]));
const point = (x,z,y)=>Object.freeze([x,z,y]);
const edge=(id,a,b,width,via,bridges=[])=>Object.freeze({
  id,a,b,width,bridges:Object.freeze(bridges),
  points:Object.freeze([byId.get(a).point,...via,byId.get(b).point]),
});
export const ATLAS_ROADS = Object.freeze([
  edge('east-road','home','qingniu',4.25,[point(185,-146,10.2),point(160,-138,8.55),point(150,-138,8.55),point(101,-138,8.55),point(92,-138,8.55)],[3]),
  edge('mountain-road','qingniu','caixia',4.1,[point(37,-140,11),point(5,-157,13.4),point(-38,-168,18),point(-76,-156,24.6),point(-105,-154,29.8)]),
  edge('herb-path','caixia','shenshou',3,[point(-157,-144,31.9),point(-177,-123,27),point(-180,-108,24)]),
  edge('south-ridge','caixia','ridge',3.85,[point(-117,-140,29),point(-108,-100,24),point(-118,-57,20),point(-115,-19,16.7)]),
  edge('southern-post','ridge','jiayuan',4.8,[point(-91,58,11.2),point(-62,100,9),point(-22,137,8.45),point(24,163,8.4),point(45,181,8.4)]),
  edge('canal-street','jiayuan','harbor',4.65,[point(100,193,8.4),point(105,193,8.4),point(154,193,8.4),point(166,199,8.2)],[2]),
  edge('taiyue-track','qingniu','huangfeng',3.4,[point(53,-176,14.2),point(35,-215,20.5),point(35,-252,27.6),point(50,-287,33.2),point(68,-323,40.4),point(63,-359,46.4),point(74,-392,50.2)]),
]);
const segs = [];
const adjacency = new Map(ATLAS_PLACES.map(p=>[p.id,[]]));
for (const road of ATLAS_ROADS) {
  let run=0;
  for (let i=1;i<road.points.length;i++) {
    const a=road.points[i-1],b=road.points[i];
    const len=dist(a,b), dx=b[0]-a[0], dz=b[1]-a[1];
    const s=Object.freeze({road,a,b,len,dx,dz,start:run,index:i-1,bridge:road.bridges.includes(i-1)});
    segs.push(s);run+=len;
  }
  adjacency.get(road.a).push({next:road.b,road,cost:run,flip:false});
  adjacency.get(road.b).push({next:road.a,road,cost:run,flip:true});
}
export const ATLAS_BRIDGES = Object.freeze(segs.filter(s=>s.bridge));
const project = (s,x,z) => {
  const u=((x-s.a[0])*s.dx+(z-s.a[1])*s.dz)/(s.len*s.len);
  const t=clamp(u), px=s.a[0]+s.dx*t, pz=s.a[1]+s.dz*t;
  return {s,t,u,px,pz,y:mix(s.a[2],s.b[2],t),distance:Math.hypot(x-px,z-pz)};
};
// Terrain tessellation asks for tens of thousands of nearest points.
// Reject an axis-aligned box only if even its *closest point* cannot win.
// Test the remaining segments in their original order, retaining exact ties.
const limits=segs.map(s=>({
  s,x0:Math.min(s.a[0],s.b[0]),x1:Math.max(s.a[0],s.b[0]),
  z0:Math.min(s.a[1],s.b[1]),z1:Math.max(s.a[1],s.b[1]),
}));
// One broad phase for mesh-building, map and movement. For a cell with
// centre c and radius r, a segment farther than nearest(c)+2r at c
// cannot win inside it (distance to a segment is 1-Lipschitz). Keep
// authored order to retain tie-breaking at shared junctions. The grade
// uses every segment whose expanded footprint touches the cell, not
// merely the nearest one. Outside the atlas use the full lists.
const cellSize=32,bounds=ATLAS_BOUNDS;
const cols=Math.floor((bounds.east-bounds.west)/cellSize)+1;
const rows=Math.floor((bounds.south-bounds.north)/cellSize)+1;
const cells=new Array(cols*rows);
const globalCell={nearest:limits,slopes:limits,towns:ATLAS_PLACES};
function district(x,z){
  if(!(x>=bounds.west&&x<=bounds.east&&z>=bounds.north&&z<=bounds.south))return globalCell;
  const i=Math.floor((x-bounds.west)/cellSize),j=Math.floor((z-bounds.north)/cellSize);
  const k=j*cols+i;
  if(cells[k])return cells[k];
  const left=bounds.west+i*cellSize,top=bounds.north+j*cellSize;
  const cx=left+cellSize*.5,cz=top+cellSize*.5;
  const overlaps=(x0,z0,x1,z1,r)=>x0-r<=left+cellSize&&z0-r<=top+cellSize&&x1+r>=left&&z1+r>=top;
  const d=limits.map(q=>project(q.s,cx,cz).distance);
  const threshold=Math.min(...d)+cellSize*Math.SQRT2+.000001;
  return cells[k]={
    nearest:limits.filter((_,n)=>d[n]<=threshold),
    slopes:limits.filter(q=>overlaps(q.x0,q.z0,q.x1,q.z1,q.s.road.width+9.5)),
    towns:ATLAS_PLACES.filter(p=>overlaps(p.x,p.z,p.x,p.z,p.radius*1.05)),
  };
}
export function atlasRoadAt(x,z) {
  let nearest=null,reach=Infinity;
  for(const box of district(x,z).nearest){
    if(x<box.x0-reach||x>box.x1+reach||z<box.z0-reach||z>box.z1+reach)continue;
    const q=project(box.s,x,z);
    if(!nearest||q.distance<nearest.distance){nearest=q;reach=q.distance;}
  }
  return nearest;
}
export function atlasCanalX(z) {
  // North span at Qingniu and the lower city span are generated from the
  // same continuous canal. The south reach winds through the urban core.
  return 112+17*Math.sin((z-137)*.017)+5.5*Math.sin((z+113)*.039);
}
export function atlasCanalWidth(z){return 9.1+1.4*Math.sin(z*.016)+.7*Math.cos(z*.029);}
export function atlasBridgeAt(x,z){
  for(const s of ATLAS_BRIDGES){
    if(z<Math.min(s.a[1],s.b[1])-s.road.width-.11||z>Math.max(s.a[1],s.b[1])+s.road.width+.11)continue;
    const q=project(s,x,z);
    if(q.u>=0&&q.u<=1&&q.distance<=s.road.width+.1)return q;
  }
  return null;
}
function rawGrade(x,z) {
  const hill=(cx,cz,sx,sz,y)=>y*Math.exp(-(((x-cx)/sx)**2+((z-cz)/sz)**2));
  const rolls=2*Math.sin(x*.028+z*.013)+1.45*Math.sin(z*.038-x*.017)+.46*Math.cos((x+z)*.121);
  const rock=(Math.sin(x*.06)*Math.cos(z*.09)+.32*Math.sin(x*.134-z*.104));
  const peaks=hill(-204,-210,100,80,48)+hill(-240,-105,70,88,37)+hill(-130,-284,59,77,22)+hill(69,-434,116,81,62)+hill(166,-412,100,68,32)+hill(231,-197,56,127,14)+hill(-218,7,110,81,26)+hill(-223,151,77,100,14)+hill(260,108,91,91,8);
  const startEdge=Math.max(0,Math.abs(x+10)-282);
  const ends=startEdge*.37+Math.max(0,-441-z)*.37+Math.max(0,z-298)*.25;
  return Math.max(6.55,8.65+rolls+rock+peaks+ends);
}
export function atlasGroundHeight(x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z))return 7;
  const local=district(x,z);
  // Frequently reused 2 m lattice only. Never quantise or remember a
  // moving player's arbitrary coordinates. At most 256 doubles per cell.
  let slot=-1;
  if(local!==globalCell&&x%2===0&&z%2===0){
    slot=(((z-bounds.north)&31)<<3)+(((x-bounds.west)&31)>>1);
    const value=local.grade?.[slot];
    if(value!==undefined&&value!==0)return value;
  }
  const canalDist=Math.abs(x-atlasCanalX(z)), canalW=atlasCanalWidth(z);
  const dry=smooth(canalW-2,canalW+8.25,canalDist);
  let y=rawGrade(x,z);
  // Hold town plazas and then project the dry road cross-section. All of
  // the underlying collision mesh and map read the exact same surface.
  for(const p of local.towns){
    if(Math.abs(x-p.x)>p.radius*1.05||Math.abs(z-p.z)>p.radius*1.05)continue;
    const d=Math.hypot(x-p.x,z-p.z);
    const a=1-smooth(p.radius*.48,p.radius*1.05,d);
    if(a>0)y=mix(y,p.y,a);
  }
  // Blend adjacent segments at bends and branch junctions. Picking only
  // the closest segment would create small grade jumps when crossing its
  // Voronoi edge (especially along the wider side of the road).
  let weighted=0, weight=0, strongest=0;
  for(const box of local.slopes){
    const q=box.s,reach=q.road.width+9.5;
    if(x<box.x0-reach||x>box.x1+reach||z<box.z0-reach||z>box.z1+reach)continue;
    const hit=project(q,x,z);
    const alpha=1-smooth(q.road.width*.8,reach,hit.distance);
    const w=alpha*alpha*Math.exp(-hit.distance*hit.distance/21);
    weighted+=w*hit.y;weight+=w;strongest=Math.max(alpha,strongest);
  }
  if(weight>0)y=mix(y,weighted/weight,strongest);
  const bed=2.25+.22*Math.sin(z*.086)+.15*Math.cos(x*.093);
  const result=mix(bed,y,dry);
  if(slot>=0)(local.grade??=new Float64Array(256))[slot]=result;
  return result;
}
// Four short, dead-end landing stages, wholly east of the deep channel.
// March shore → water with a limited grade, retaining a level mooring at
// the toe and the actual cross-fall where the final boards meet the bank.
// The terrain under them is unchanged. Mesh and feet share these samples.
const pierSpacing=9.7,pierZ=211,pierStep=.25,pierN=42,pierHalf=1.06;
// The river curves away beyond each mooring. Retain a usable water-side
// landing and enough space behind it for the normal return-to-shore view.
const toeOffsets=[8.45,7.90,7.65,7.45];
export const ATLAS_PIERS=Object.freeze(Array.from({length:4},(_,index)=>{
  const z=pierZ+index*pierSpacing,x=atlasCanalX(z)+toeOffsets[index];
  const near=[],far=[];
  for(let j=pierN;j>=0;j--){
    const u=x+j*pierStep;
    const a=atlasGroundHeight(u,z-pierHalf),b=atlasGroundHeight(u,z+pierHalf);
    const crest=Math.max(a,b,atlasGroundHeight(u,z))+.16;
    const bank=smooth(pierN-9,pierN,j);
    const rest=ATLAS_WATER_LEVEL+.425;
    near[j]=Math.max(rest,mix(crest,a+.075,bank),(near[j+1]??0)-pierStep*.72);
    far[j]=Math.max(rest,mix(crest,b+.075,bank),(far[j+1]??0)-pierStep*.72);
  }
  return Object.freeze({index,x,z,end:x+pierN*pierStep,step:pierStep,half:pierHalf,
    near:Object.freeze(near),far:Object.freeze(far)});
}));
export function atlasPierAt(x,z){
  if(z<pierZ-pierHalf||z>pierZ+3*pierSpacing+pierHalf)return null;
  const p=ATLAS_PIERS[Math.round((z-pierZ)/pierSpacing)];
  return p&&x>=p.x&&x<=p.end&&z>=p.z-p.half&&z<=p.z+p.half?p:null;
}
export function atlasPierHeight(p,x,z){
  const u=clamp((x-p.x)/p.step,0,pierN),i=Math.min(pierN-1,Math.floor(u));
  const v=clamp(.5+(z-p.z)/(2*p.half));
  const a=mix(p.near[i],p.near[i+1],u-i),b=mix(p.far[i],p.far[i+1],u-i);
  return mix(a,b,v);
}
export function atlasWalkHeight(x,z){
  const bridge=atlasBridgeAt(x,z);
  if(bridge)return Math.max(bridge.y,atlasGroundHeight(x,z));
  const pier=atlasPierAt(x,z);
  return pier?atlasPierHeight(pier,x,z):atlasGroundHeight(x,z);
}
export function atlasIsWater(x,z){
  return !atlasBridgeAt(x,z)&&!atlasPierAt(x,z)&&Math.abs(x-atlasCanalX(z))<atlasCanalWidth(z)+6
    &&atlasGroundHeight(x,z)<ATLAS_WATER_LEVEL;
}
export function atlasNearestPlace(x,z) {
  let best=ATLAS_START,d=Infinity;
  for(const p of ATLAS_PLACES){const xz=Math.hypot(x-p.x,z-p.z);if(xz<d){best=p;d=xz;}}
  return {place:best,distance:d};
}
export function atlasArrivingPlace(x,z){
  const p=atlasNearestPlace(x,z);
  return p.distance<=p.place.radius?p.place:null;
}
export function atlasInside(x,z,margin=0){
  const b=ATLAS_BOUNDS;
  return x>=b.west+margin&&x<=b.east-margin&&z>=b.north+margin&&z<=b.south-margin;
}
// Both a direct approach and an obstacle detour must obey the same
// rules. A brief climb up a dry canal embankment is walkable without a
// mantle. Keep the conservative grade threshold on mountain shortcuts.
export function atlasDryApproach(a,b,d){
  const n=Math.max(1,Math.ceil(d/1.4)),step=d/n;
  let h=atlasWalkHeight(a[0],a[1]);
  for(let i=1;i<=n;i++){
    const x=mix(a[0],b[0],i/n),z=mix(a[1],b[1],i/n);
    if(atlasIsWater(x,z))return false;
    const y=atlasWalkHeight(x,z),rise=Math.abs(y-h);
    if(rise>step*.57+.0001){
      if(rise>step*1.18+.0001||Math.abs(x-atlasCanalX(z))>atlasCanalWidth(z)+8)return false;
    }
    h=y;
  }
  return true;
}
// Explore from anywhere without silently moving the character. A plan is
// a drawn walking suggestion only; the player supplies every input.
export function atlasRouteFrom(x,z,targetId){
  if(!Number.isFinite(x)||!Number.isFinite(z)||!byId.has(targetId))return null;
  if(atlasIsWater(x,z))return null;
  // Do not point across a rope or through the canal towards the nearer
  // bridge. Leave a narrow gangway by its open, landward end, then plan
  // the ordinary approach to a road from a point beyond its last board.
  const pier=atlasPierAt(x,z);
  if(pier){
    const shore=atlasRouteFrom(pier.end+.78,pier.z,targetId);
    if(!shore)return null;
    const origin=[x,z,atlasPierHeight(pier,x,z)];
    return {pierExit:true,cost:shore.cost+dist(origin,shore.points[0]),points:[origin,...shore.points]};
  }
  let q=atlasRoadAt(x,z);
  function dryApproach(candidate){
    // A point on the dry bank may be closest to the middle of a deck.
    // Join by the approach instead of directing a walker through a rail
    // or making them double back along the span after rounding its end.
    if(candidate.s.bridge&&candidate.distance>candidate.s.road.width)return false;
    if(candidate.distance<.7)return true;
    return candidate.distance<=160&&atlasDryApproach([x,z],[candidate.px,candidate.pz],candidate.distance);
  }
  if(!dryApproach(q)){
    q=segs.map(s=>project(s,x,z)).filter(v=>v.distance<=160)
      .sort((a,b)=>a.distance-b.distance).find(dryApproach)??null;
  }
  if(!q)return null;
  const road=q.s.road;
  const total=road.points.slice(1).reduce((a,p,i)=>a+dist(road.points[i],p),0);
  const fromStart=q.s.start+q.s.len*q.t, fromEnd=total-fromStart;
  const qpoint=[q.px,q.pz,q.y], startPoint=[x,z,atlasWalkHeight(x,z)];
  const head = [startPoint,qpoint];
  const before=[...head,...road.points.slice(0,q.s.index+1).reverse()];
  const after=[...head,...road.points.slice(q.s.index+1)];
  const paths = new Map([[road.a,{cost:fromStart+q.distance,points:before}],
                       [road.b,{cost:fromEnd+q.distance,points:after}]]);
  const open=new Set(byId.keys());
  while(open.size){
    let best=null,bestCost=Infinity;
    for(const tick of open){const test=paths.get(tick);if(test&&test.cost<bestCost){best=tick;bestCost=test.cost;}}
    if(!best)break;
    const path=paths.get(best);
    if(best===targetId)return path;
    open.delete(best);
    for(const step of adjacency.get(best)){
      if(!open.has(step.next))continue;
      const nextCost=path.cost+step.cost;
      if(nextCost>=(paths.get(step.next)?.cost??Infinity))continue;
      const add=step.flip?[...step.road.points].reverse().slice(1):step.road.points.slice(1);
      paths.set(step.next,{cost:nextCost,points:[...path.points,...add]});
    }
  }
  return null;
}
export function atlasMapXY(x,z,width,height,pad=30){
  const b=ATLAS_BOUNDS;
  const scale=Math.min((width-2*pad)/(b.east-b.west),(height-2*pad)/(b.south-b.north));
  return [(width-(b.east-b.west)*scale)/2+(x-b.west)*scale,
          (height-(b.south-b.north)*scale)/2+(z-b.north)*scale];
}
export const ATLAS_SOURCES=Object.freeze([
  ['第三章《七玄门》','https://www.webnovel.com/book/22305390000123802/95801049434142845'],
  ['第一百章《嘉元城》','https://www.webnovel.com/book/22305390000123802/95801070913026171'],
  ['《凡人必备手册》地理篇','https://www.webnovel.com/book/22305390000123802/9734063480965401']
]);
