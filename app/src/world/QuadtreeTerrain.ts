import * as T from 'three';
import { FloatingOrigin } from '../engine/FloatingOrigin';
type Sample=(x:number,z:number)=>number;
type Color=(x:number,z:number,y:number,out:T.Color)=>T.Color;
type Tile={key:string;level:number;edge:number;x:number;z:number;size:number};
export const chunkLimit=108;
const ROOT=4096,HALF=ROOT/2;
const lodStep=[1,2,4,8,16,32,64,128];
const elevationAnchor=(y:number)=>Math.floor(y/8)*8;
const key=(i:number,j:number,l:number)=>j+':'+i+':'+l;
export function terrainTiles(px:number,pz:number,worldEdge:number):Tile[]{
 const want:Tile[]=[];
 const explore=(x:number,z:number,size:number,l:number)=>{
  if(x>=worldEdge||x+size<=-worldEdge||z>=worldEdge||z+size<=-worldEdge)return;
  const dx=Math.max(x-px,0,px-(x+size)),dz=Math.max(z-pz,0,pz-(z+size));
  const d=Math.hypot(dx,dz);
  if(size>64&&d<size*.91&&want.length<chunkLimit-7){
    const c=size/2;
    explore(x,z,c,l-1);explore(x+c,z,c,l-1);explore(x,z+c,c,l-1);explore(x+c,z+c,c,l-1);
  }else{
    const step=lodStep[Math.max(0,Math.min(l,lodStep.length-1))];
    want.push({key:key(x,z,l),level:l,edge:step,x,z,size});
  }
 };
 explore(-HALF,-HALF,ROOT,6);
 return want.sort((a,b)=>Math.hypot(a.x+a.size/2-px,a.z+a.size/2-pz)-Math.hypot(b.x+b.size/2-px,b.z+b.size/2-pz));
}
export class QuadtreeTerrain {
 private readonly group=new T.Group();
 private readonly origin=new FloatingOrigin(512);
 private readonly nodes=new Map<string,T.Mesh>();
 private pending:Tile[]=[];
 private scheduled=false;
 private lastX=Infinity;private lastZ=Infinity;
 private readonly shade=new T.Color();
 constructor(scene:T.Scene,private readonly material:T.Material,private readonly edge:number,private readonly sample:Sample,private readonly tint:Color){
  this.group.name='流式地形 · 地块局部坐标';scene.add(this.group);
 }
 private updatePositions(){
  const o=this.origin.origin;
  // The root restores model coordinates for the existing physics and shadow
  // callers; local vertices never encode the full absolute world coordinate.
  this.group.position.set(o.x,o.y,o.z);
  for(const mesh of this.nodes.values()){
   const a=mesh.userData.anchor as T.Vector3;
   this.origin.local(a,mesh.position);mesh.updateMatrix();
  }
 }
 private add(t:Tile){
  if(this.nodes.has(t.key))return;
  const {x,z,size,level}=t;
  const y0=elevationAnchor(this.sample(x+size/2,z+size/2));
  const n=Math.min(64,Math.max(4,size/t.edge)), border=5.4+level*3.3;
  const pa:number[]=[],co:number[]=[],ix:number[]=[];
  const width=n+1;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const u=i*size/n,v=j*size/n;
   const wx=x+u,wz=z+v,y=this.sample(wx,wz);
   pa.push(u-size*.5,y-y0,v-size*.5);this.tint(wx,wz,y,this.shade).toArray(co,co.length);
   if(i&&j){const a=j*width+i;ix.push(a-width-1,a-1,a-width,a,a-width,a-1)}
  }
  // Cells use the same samples as the physics heightfield. Underside skirts
  // conceal the join when a neighbour has a coarser boundary sample spacing.
  const skirt=(path:number[])=>{
   let last=-1,lastI=-1;
   for(const i of path){
    const ceiling=pa.length/3;
    pa.push(pa[i*3],pa[i*3+1],pa[i*3+2]);
    co.push(co[i*3],co[i*3+1],co[i*3+2]);
    const next=ceiling+1;
    pa.push(pa[i*3],pa[i*3+1]-border,pa[i*3+2]);co.push(co[i*3]*.74,co[i*3+1]*.74,co[i*3+2]*.74);
    if(last>=0)ix.push(lastI,ceiling,last,last,ceiling,next);
    last=next;lastI=ceiling;
   }
  };
  skirt(Array.from({length:width},(_,i)=>i));skirt(Array.from({length:width},(_,i)=>i*width+n));
  skirt(Array.from({length:width},(_,i)=>n*width+n-i));skirt(Array.from({length:width},(_,i)=>(n-i)*width));
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pa,3));g.setAttribute('color',new T.Float32BufferAttribute(co,3));
  g.setIndex(ix);g.computeVertexNormals();
  const normals=g.getAttribute('normal'),normal=new T.Vector3();
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const wx=x+i*size/n,wz=z+j*size/n;
   normal.set(this.sample(wx-2,wz)-this.sample(wx+2,wz),4,this.sample(wx,wz-2)-this.sample(wx,wz+2)).normalize();
   normals.setXYZ(j*width+i,normal.x,normal.y,normal.z);
  }
  g.computeBoundingSphere();
  const mesh=new T.Mesh(g,this.material);
  mesh.name='地块 '+t.level;mesh.userData.anchor=new T.Vector3(x+size*.5,y0,z+size*.5);
  mesh.castShadow=level<=2;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;
  this.origin.local(mesh.userData.anchor,mesh.position);mesh.updateMatrix();
  mesh.visible=this.nodes.size===0;
  this.group.add(mesh);this.nodes.set(t.key,mesh);
 }
 update(player:T.Vector3,start=false){
  if(this.origin.update(player))this.updatePositions();
  if(!start&&Math.hypot(player.x-this.lastX,player.z-this.lastZ)<24)return;
  this.lastX=player.x;this.lastZ=player.z;
  const tiles=terrainTiles(player.x,player.z,this.edge);
  this.pending=tiles.filter(t=>!this.nodes.has(t.key));
  const current=new Set(tiles.map(t=>t.key)),ready=()=>{
   // Keep the old surface while replacements are pending; then retire it.
   for(const [k,m] of this.nodes)if(!current.has(k)){m.geometry.dispose();m.removeFromParent();this.nodes.delete(k)}else m.visible=true;
  };
  if(start){
    this.pending.forEach(t=>this.add(t));this.pending=[];ready();return;
  }
  const stamp=tiles;
  const build=()=>{
   if(this.pending.length===0){this.scheduled=false;ready();return;}
   for(let i=0;i<3&&this.pending.length;i++)this.add(this.pending.shift()!);
   if(this.pending.length)requestAnimationFrame(build);
   else{this.scheduled=false;ready();}
  };
  // Old animation tasks must not retire tiles wanted by a newer request.
  this.prune=()=>{if(!this.pending.length&&stamp===this.desired)ready()};
  this.desired=stamp;
  if(!this.scheduled&&typeof requestAnimationFrame==='function'){
   this.scheduled=true;
   const pulse=()=>{for(let i=0;i<3&&this.pending.length;i++)this.add(this.pending.shift()!);
    if(this.pending.length)requestAnimationFrame(pulse);else{this.scheduled=false;this.prune?.();}
   };
   requestAnimationFrame(pulse);
  }else if(typeof requestAnimationFrame!=='function')build();
 }
 private desired:Tile[]=[];
 private prune?:()=>void;
 stats(){return {tiles:this.nodes.size,pending:this.pending.length,epoch:this.origin.epoch,origin:{...this.origin.origin}};}
}
