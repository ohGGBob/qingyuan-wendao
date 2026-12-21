// A single continuous sheet. Concentrate the existing tessellation budget
// around both bridges and the moorings; leave no joins between water tiles.
import {
  ATLAS_BOUNDS, ATLAS_BRIDGES, ATLAS_PIERS, ATLAS_WATER_LEVEL,
  atlasCanalWidth, atlasCanalX, atlasGroundHeight,
} from './AtlasCore.js';

const saturate=x=>Math.max(0,Math.min(1,x));
const width=[-1,-.82,-.67,-.50,-.265,0,.265,.50,.67,.82,1];
const level=ATLAS_WATER_LEVEL;
export const YUE_MOORINGS=Object.freeze(ATLAS_PIERS.map(p=>Object.freeze({
  index:p.index,x:atlasCanalX(p.z)+5.9,z:p.z+2.2,yaw:.12,
})));
const moorings=YUE_MOORINGS;
const bands=ATLAS_BRIDGES.map(s=>{
  const r=s.road.width+4.8;
  return [s.a[1]-r,s.a[1]+r];
});
bands.push([moorings[0].z-7,moorings[moorings.length-1].z+7]);
bands.sort((a,b)=>a[0]-b[0]);

function longitudinalRows(){
  const rows=[ATLAS_BOUNDS.north];
  const span=(to,max)=>{
    const from=rows[rows.length-1],n=Math.ceil((to-from)/max);
    for(let i=1;i<=n;i++)rows.push(from+(to-from)*i/n);
  };
  for(const [start,end] of bands){span(start,4.44);span(end,.95);}
  span(ATLAS_BOUNDS.south,4.44);
  return rows;
}

export function makeAtlasCanal(T,material,lamps){
  const pos=[],paint=[],flow=[],moor=[],idx=[];
  const rows=longitudinalRows(),cols=width.length,deep=new T.Color(0x396f73),shallows=new T.Color(0x7f9f85);
  const tint=new T.Color();
  for(const z of rows){
    const x0=atlasCanalX(z),w=atlasCanalWidth(z)+5.6;
    const boat=moorings.find(a=>Math.abs(z-a.z)<4.85);
    let shade=0;
    for(const s of ATLAS_BRIDGES)shade=Math.max(shade,saturate((s.road.width+1.9-Math.abs(z-s.a[1]-.58))/3));
    for(const u of width){
      const x=x0+u*w,depth=level-atlasGroundHeight(x,z);
      const shelf=saturate(.94-depth*.36);
      tint.copy(deep).lerp(shallows,.71*shelf+.12*Math.abs(u));
      pos.push(x,level,z);paint.push(tint.r,tint.g,tint.b);
      // Interpolated bank tint, curve-relative span, overhead shelter and a
      // sparse footprint of real lamp positions. No per-pixel light loop.
      flow.push(depth,x-x0,shade,lamps.sample(x,level,z));
      // The wake vanishes for a row on either side of each change of
      // reference craft; never interpolate between two unrelated hulls.
      if(boat){
        const u=x-boat.x,v=z-boat.z,c=Math.cos(boat.yaw),s=Math.sin(boat.yaw);
        moor.push(c*u-s*v,s*u+c*v,saturate((4.02-Math.abs(v))/1.04));
      }else moor.push(0,0,0);
    }
  }
  for(let i=1;i<rows.length;i++)for(let j=0;j<cols-1;j++){
    const a=(i-1)*cols+j,b=a+cols;
    idx.push(a,b,a+1,a+1,b,b+1);
  }
  const g=new T.BufferGeometry();
  for(const [name,data,count] of [['position',pos,3],['color',paint,3],['qyYueFlow',flow,4],['qyYueMoor',moor,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,count));
  g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,material);
  m.name='乡鲁大运河 · 连续水面';m.receiveShadow=true;
  return m;
}
