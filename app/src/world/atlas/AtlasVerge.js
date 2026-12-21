// The first descent is nearly level; from a narrow portrait camera the
// village fields disappear off screen. Break the two exposed road edges
// with grain escaping the furrows, seed heads and low shale. One local,
// opaque, unlit-by-lamps mesh; no effect on path finding or collisions.
import {ATLAS_ROADS,atlasRoadAt} from './AtlasCore.js';
import {meshGround} from './AtlasEastLane.js';

const tau=Math.PI*2;
const lane=ATLAS_ROADS.find(r=>r.id==='east-road');
const bends=lane.points.slice(1).map(([u,v],i)=>{
  const [x,z]=lane.points[i],length=Math.hypot(u-x,v-z);
  return {x,z,length,c:(u-x)/length,s:(v-z)/length};
});
function project(t,v){
  for(const b of bends){
    if(t>b.length){t-=b.length;continue;}
    return [b.x+b.c*t-b.s*v,b.z+b.s*t+b.c*v];
  }
  return lane.points.at(-1).slice(0,2);
}
// Metres from the village, bank, spread along path, seed-head height.
const clusters=[
  [5.4,1,2.5,.78],[8.1,-1,2.4,.69],[12.6,1,3.8,1.08],
  [16.4,-1,3.7,.96],[19.5,1,2.5,.82],[21.9,-1,3.7,.91],
  [26.1,1,4.7,1.17],[29.3,-1,2.1,.69],[33.8,-1,5.1,1.11],
  [36.9,1,4.3,.88],[42.3,-1,4.2,.97],[47.6,1,3.8,1.2],
  [53.9,-1,4.4,1.03],[58.3,1,3.1,.79],
];
export function addYueVerge(T,parent,mobile=false,tileSize=56){
  let seed=13;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const pos=[],col=[],palette=new Map();
  const tint=n=>{
    let c=palette.get(n);if(!c)palette.set(n,c=new T.Color(n));return c;
  };
  function vert([x,y,z],h,f){
    const c=tint(h);
    pos.push(x,y,z);col.push(c.r*f,c.g*f,c.b*f);
  }
  function tri(a,b,c,root,tip=root,k=1){
    vert(a,root,k);vert(b,tip,k);vert(c,tip,k);
  }
  const ground=(x,z)=>meshGround(x,z,tileSize);
  function ears(x,z,size,i){
    const a=rnd()*tau,base=ground(x,z)-.016;
    const leaf=i%4===0?0xadb467:i%3===0?0x8a9e4d:0x839052;
    const blades=mobile?5:8;
    for(let k=0;k<blades;k++){
      const yaw=a+2.39996*k,s=Math.sin(yaw),c=Math.cos(yaw);
      const r=.033+rnd()*.135,h=size*(.17+.33*rnd()),width=.024+.032*rnd();
      const X=x+r*c,Z=z+r*s,b=[X,base,Z],l=.11+.10*rnd();
      const mx=X+l*c*.55,mz=Z+l*s*.55;
      const left=[mx+s*width,base+h*.61,mz-c*width],right=[mx-s*width,base+h*.58,mz+c*width];
      const apex=[X+l*c-.062,base+h,Z+l*s];
      const tone=.82+.36*rnd();
      tri(b,left,right,0x394c2c,leaf,tone);
      tri(left,right,apex,leaf,leaf,tone*1.13);
    }
    if(i%3===1)return;
    const n=mobile?1:2;
    for(let k=0;k<n;k++){
      const dx=rnd()*.25-.215,dz=(rnd()-.5)*.3,h=size*(.45+.28*rnd());
      const tip=[x+dx,base+h,z+dz],swing=dx*.38-.016;
      tri([x,base,z-.013],[x,base,z+.013],tip,0x77894a,0xc4ac64);
      const a=[tip[0]-swing*.6,tip[1]-.071,tip[2]-dz*.21];
      const b=[tip[0]+swing,tip[1]+.109,tip[2]+dz*.33];
      const near=[tip[0]-.008,tip[1],tip[2]-.031],far=[tip[0]+.008,tip[1],tip[2]+.031];
      tri(a,near,far,0xb99957,0xddbf79);tri(near,far,b,0xe1c682,0xf0dcac);
    }
  }
  function shale(x,z,r){
    const ang=rnd()*tau,n=mobile?5:7;
    const colour=rnd()<.4?0xa6a388:0x8b907e;
    const tip=[x-r*.13,ground(x,z)+r*.48,z+r*.16],ring=[],lower=[];
    for(let k=0;k<n;k++){
      const a=k*tau/n+ang,length=r*(.8+.35*rnd());
      const dx=length*Math.cos(a),dz=length*.79*Math.sin(a);
      ring.push([x+dx*.81,ground(x+dx*.81,z+dz*.81)+r*(.22+.23*rnd()),z+dz*.81]);
      lower.push([x+dx,ground(x+dx,z+dz)-.061,z+dz]);
    }
    for(let k=0;k<n;k++){
      const j=(k+1)%n;
      tri(ring[k],tip,ring[j],colour,colour,.92+.18*rnd());
      tri(lower[k],ring[k],lower[j],0x525849,colour,.72);
      tri(lower[j],ring[k],ring[j],0x525849,colour,.9);
    }
  }
  clusters.forEach(([along,side,spread,height],i)=>{
    // Give each clump its own seed so changing quality never moves all the
    // subsequent plants to the opposite side of the field.
    seed=7109+Math.imul(i,128817);
    const count=Math.ceil(spread*(mobile?1.86:2.7));
    for(let j=0;j<count;j++){
      const t=along+spread*((j+rnd())/count-.5),v=lane.width+.5+.82*rnd();
      const [x,z]=project(t,side*v);
      if(atlasRoadAt(x,z).distance>lane.width+.47)ears(x,z,height*(.8+rnd()*.4),j+i);
    }
    if(i%3===0)return;
    for(let j=0;j<(mobile?2:3);j++){
      const r=(.09+.31*rnd())/(1+.41*j);
      const [x,z]=project(along+spread*(.36-.3*j)+.31*rnd(),side*(lane.width+.24+.43*rnd()+r));
      if(atlasRoadAt(x,z).distance>lane.width+r+.17)shale(x,z,r);
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide,emissive:0x354326,emissiveIntensity:.14});
  const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;mesh.name='村道 · 秋穗与页岩';parent.add(mesh);
  return mesh;
}
