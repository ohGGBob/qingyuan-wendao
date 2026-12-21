import * as T from 'three';
import type {Collider} from '../types';
import {mineral,meadow,spiritDust} from '../shaders/landscape.glsl';
import { QuadtreeTerrain } from './QuadtreeTerrain';
import {buildCanonRegion,canonTerrain,canonSpawn} from './CanonRegion';
import {shadeEscarpment} from './CanonEscarpments';
import {OuterValleys,FERRY_BASIN,carveFerry,outerTrail,pathPaint,ferryRadius} from './OuterValleys';
import {TeaQuarter} from './TeaQuarter';
import {makeJiayuanDock,type JiayuanDock} from './JiaYuanDock';
import type {MoWard} from './harbor/MoWard';
import type {WardInterior} from './harbor/WardInterior';
import {SpiritLake} from '../shaders/water.glsl';
import type {HuanglongField} from './HuanglongField';
import type {AtlasWorldHooks} from './atlas/AtlasWorld';

const {cos,sin,abs,max,min,hypot,floor,PI,pow}=Math;
const V=T.Vector3,Q=T.Quaternion, UP=new V(0,1,0), ZERO=new Q();
const turn=(a:number)=>new Q().setFromAxisAngle(UP,a);
const tilt=(a:number)=>new Q().setFromAxisAngle(new V(1,0,0),a);
const {lerp:mix,clamp}=T.MathUtils;
const soft=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b);
const green=new T.Color(0x49794f),sunlit=new T.Color(0xaabd6e),sand=new T.Color(0xb8ac83),blue=new T.Color(0x386c73);
export const WORLD_EDGE=1400;
export const STORY_LOCATIONS = [
  {id:'tea',name:'青溪镇 · 茶摊',x:-4.8,z:552.8},
  {id:'mill',name:'西麓 · 风磨村',x:-930,z:432},
  {id:'ferry',name:'东岭 · 白石渡',x:920,z:225},
  {id:'watch',name:'北境 · 望烽站',x:60,z:-1055},
] as const;
const N=700,STEP=WORLD_EDGE*2/N,STRIDE=N+1;
const scarlet=0x913426,slate=0x354851,bronze=0x9d7646,pale=0xccc4aa,wood=0x673827;
const warm=new T.Color(3.4,.913,.133),aqua=new T.Color(.29,1.554,1.187);
const camps=[[-42,452,18],[35,245,6],[-213,86,12],[207,-91,14],[0,-292,10],[0,-490,32]];
const outposts=[[6,551,52],[-137,-35,6],[-26,-400,26]];
const blades=[[-3.74,553],[0,510],[118,366],[-242,173],[-102,-65],[264,-176],[49,-351],[-124,-522]];
const crags=[
  [-136,493,54,130],[153,451,73,183],[-187,427,72,147],[118,366,43,103],[-94,319,38,88],
  [-242,173,59,155],[263,228,68,192],[-322,34,77,201],[164,40,43,100],[-102,-65,33,118],
  [-272,-130,65,228],[264,-176,51,184],[-157,-207,61,117],[93,-234,42,126],
  [256,-412,93,203],[49,-351,29,87],[-124,-522,66,229],[163,-534,58,162],[-343,308,72,254],
  [369,113,63,198],[-401,-334,74,215],[432,-291,94,316],[-490,0,91,262]
];
type D = T.BufferGeometry;
type Paint = T.Color|number;
type Chunk={geo:D;mat:T.Material;renderShadow:boolean;matrix:T.Matrix4[];color:T.Color[]};
const hash=(x:number,z:number)=>{
 let a=Math.imul(x|0,375393271)^Math.imul(z|0,668265263);
 a=Math.imul(a^(a>>>13),1274126177);return ((a^(a>>>16))>>>0)/4294967295;
};
function noise(x:number,z:number){
  const i=floor(x),k=floor(z),u=soft(0,1,x-i),v=soft(0,1,z-k);
  return mix(mix(hash(i,k),hash(i+1,k),u),mix(hash(i,k+1),hash(i+1,k+1),u),v);
}
function level(x:number,z:number){
 const a=noise(x*.0085,z*.0085),b=noise(x*.031,z*.029),f=noise(x*.074,z*.076);
 const r=hypot(x,z*1.098)+54*(a-.56)+23*(b-.46);
 // The shallows are traversable. The steeper ridges are part of the same
 // sampled mesh as the camera and foot contacts, including the lone peaks.
 let y=-.512+.251*b+.072*f+soft(292,402,r)*(6+16*a+6*b)+soft(418,707,r)*(12+133*a*a+52*b+8*f);
 y=mix(y,-.396+soft(315,395,z)*14.4,(1-soft(85,194,abs(x)))*soft(290,386,z)*(1-soft(460,559,z)));
 y=mix(y,17.66+soft(493,551,z)*3.6,(1-soft(38,123,abs(x)))*soft(404,449,z)*(1-soft(549,590,z)));
 y=mix(y,51.84+.02*f,soft(537,552,z)*(1-soft(550,628,z))*(1-soft(29,77,abs(x))));
 y=mix(y,8.65+22.9*soft(314,462,-z),soft(274,381,-z)*(1-soft(58,175,abs(x))));
 for(const [u,v,w,h] of crags){
   const dx=abs(x-u),dz=abs(z-v);
   if(dx>w*1.48||dz>w*1.48)continue;
   const q=hypot(dx,dz*.91)/w;
   const t=q*(1+(b-.5)*.237+(f-.5)*.107);
   y=max(y,(h-.5)*pow(max(0,1.-soft(.08,1.23,t)),.673)*(.96+.08*b)-.54);
 }
 for(const [u,v,k] of camps){
   const d=max(abs(x-u),abs(z-v));
   const base=v===-490?58:27;
   if(d<base+22)y=mix(k-.19,y,soft(base,base+22,d));
 }
 // Lower rolling valleys link the original basin to three inhabited outer valleys.
 const outer=soft(650,1060,hypot(x,z*.94));
 const westTrack=outerTrail.west(x),eastTrack=outerTrail.east(x),northTrack=outerTrail.north(z);
 const channel=max((1-soft(34,175,abs(z-westTrack)))*soft(430,720,-x),
   (1-soft(29,150,abs(z-eastTrack)))*soft(460,760,x),
   (1-soft(34,151,abs(x-northTrack)))*soft(530,820,-z));
 const hills=12+79*a*a+68*b+12*f+47*pow(abs(sin(x*.007+z*.008)),3);
 y=mix(y,hills,outer);
 y=mix(y,13+22*a+5*b,channel*.93);
 for(const site of STORY_LOCATIONS.slice(1)){
   const d=hypot(x-site.x,z-site.z);
   if(d<92)y=mix(site.id==='watch'?36:24,y,soft(34,92,d));
 }
 return carveFerry(x,z,y);
}

export type UrbanBlueprint=
 | {area:'mo-ward'; make:(scene:T.Scene)=>MoWard}
 | {area:'mo-interior'; make:(scene:T.Scene)=>WardInterior};

/** Deterministic terrain + sparse walkable surfaces. All dimensions in metres. */
export class WorldBuilder {
  readonly colliders:Collider[]=[];
  readonly spawn=new V(0,52,560);
  readonly bossSite=new V(0,32,-490);
  readonly waterLevel:number=0;
  readonly worldEdge:number=WORLD_EDGE;
  readonly dock?:JiayuanDock;
  readonly ward?:MoWard;
  readonly inner?:WardInterior;
  readonly herbs:T.Vector3[]=[];
  readonly waypoints:T.Vector3[]=[];
  readonly camps=camps.map(([x,z,y])=>new V(x,y,z));
  private height=new Float32Array(STRIDE*STRIDE);
  private grid=new Map<number,T.Box3[]>();
  private time={value:0};
  private seed=71453;
  private viewer=new V();
  private lastFoot=new V();
  private wakeDelay=0;
  private lake?:SpiritLake;
  private tea?:TeaQuarter;
  private stream?:QuadtreeTerrain;
  private valleys?:OuterValleys;
  private cube=new T.BoxGeometry();
  private rod=new T.CylinderGeometry(.89,1,1,7);
  private quad=new T.PlaneGeometry(1,1);
  private torus=new T.TorusGeometry(1,.013,5,60);
  private gem=new T.OctahedronGeometry(1);
  private rock=mineral('ruin');
  private bark=new T.MeshLambertMaterial({emissive:0x100c06});
  private lamps=new T.MeshBasicMaterial();
  private foliage=this.needleMaterial();
  private chunks=new Map<string,Chunk>();
  constructor(private scene:T.Scene,readonly canon=false,readonly region:'mountain'|'jiayuan'|'mo-ward'|'mo-interior'|'gift-hall'|'yue-atlas'|'huanglong'='mountain',urban?:UrbanBlueprint, private atlas?:AtlasWorldHooks|HuanglongField){
    if(region==='huanglong'){
      if(!atlas||!('mist' in atlas))throw new Error('Huanglong field not loaded');
      this.spawn.copy(atlas.spawn);this.waterLevel=atlas.waterLevel;this.worldEdge=atlas.worldEdge;
      this.colliders.push(...atlas.colliders);
      return;
    }
    if(region==='yue-atlas'){
      if(!atlas)throw new Error('Yue roaming assets not loaded');
      this.spawn.copy(atlas.spawn);this.waterLevel=atlas.waterLevel;this.worldEdge=atlas.worldEdge;
      this.colliders.push(...atlas.colliders);
      return;
    }
    if(canon&&region==='gift-hall'){
      this.height.fill(24);this.spawn.set(-930,24,436.06);
      return;
    }
    if(canon&&region==='mo-interior'){
      if(urban?.area!=='mo-interior')throw new Error('Night garden assets not loaded');
      this.inner=urban.make(scene);
      this.spawn.copy(this.inner.spawn);
      this.waterLevel=this.inner.waterLevel;this.worldEdge=this.inner.worldEdge;
      this.colliders.push(...this.inner.colliders);
      return;
    }
    if(canon&&region==='mo-ward'){
      if(urban?.area!=='mo-ward')throw new Error('South ward assets not loaded');
      this.ward=urban.make(scene);
      this.spawn.copy(this.ward.spawn);
      this.waterLevel=this.ward.waterLevel;this.worldEdge=this.ward.worldEdge;
      this.colliders.push(...this.ward.colliders);
      return;
    }
    if(canon&&region==='jiayuan'){
      this.dock=makeJiayuanDock(scene);
      this.spawn.copy(this.dock.spawn);
      this.waterLevel=this.dock.waterLevel;this.worldEdge=this.dock.worldEdge;
      this.colliders.push(...this.dock.colliders);
      return;
    }
    this.makeTerrain();
    if(canon){
      this.spawn.copy(canonSpawn);this.spawn.y=this.terrain(this.spawn.x,this.spawn.z);
      this.stream?.update(this.spawn,true);
      buildCanonRegion({terrain:this.terrain.bind(this),room:this.dwelling.bind(this),slab:this.slab.bind(this),
        gate:this.gate.bind(this),tree:(x,z,h)=>this.pine(x,z,h,false,true),
        dressingOccupied:(x,z,r)=>this.dressingOccupied(x,z,r)},scene);
    }else{
    this.buildPath();
    this.settlements();
    this.tea=new TeaQuarter(scene,(x,z,y)=>this.ground(x,z,y));
    this.valleys=new OuterValleys(scene,{terrain:this.terrain.bind(this),slab:this.slab.bind(this)});
    this.temple();
    this.shrines();
    }
    this.woods();
    this.grass();
    this.lake=new SpiritLake(scene);
    this.flush();
  }
  /** For the render-only verge dressing: keep its footprint away from actual
   * building slabs and solid roots. This query never mutates physics data. */
  private dressingOccupied(x:number,z:number,r:number){
    const y=this.terrain(x,z),p=r+.135;
    return this.colliders.some(({box:b})=>b.min.x<x+p&&b.max.x>x-p&&b.min.z<z+p&&b.max.z>z-p&&
      b.max.y>y+.045&&b.min.y<y+.68);
  }
  private rnd(a=0,b=1){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return a+(b-a)*this.seed/4294967296;
  }
  terrain(x:number,z:number){
    if(this.atlas)return this.atlas.terrain(x,z);
    if(this.inner)return this.inner.terrain(x,z);
    if(this.ward)return this.ward.terrain(x,z);
    if(this.dock)return this.dock.terrain(x,z);
    const u=clamp((x+WORLD_EDGE)/STEP,0,N),v=clamp((z+WORLD_EDGE)/STEP,0,N);
    const i=min(N-1,floor(u)),j=min(N-1,floor(v)),idx=j*STRIDE+i;
    const a=u-i,b=v-j,h=this.height;
    return a+b<=1?h[idx]*(1-a-b)+h[idx+1]*a+h[idx+STRIDE]*b:
      h[idx+STRIDE+1]*(a+b-1)+h[idx+STRIDE]*(1-a)+h[idx+1]*(1-b);
  }
  ground(x:number,z:number,fromY=Infinity){
    if(this.region==='huanglong'&&this.atlas&&'mist' in this.atlas)return this.atlas.ground(x,z,fromY);
    if(this.inner)return this.inner.ground(x,z,fromY);
    if(this.ward)return this.ward.ground(x,z,fromY);
    if(this.dock)return this.dock.ground(x,z,fromY);
    let y=this.terrain(x,z);
    const cells=this.grid.get(floor(x/24)*256+floor(z/24));
    if(cells)for(const b of cells){
      if(x<b.min.x||x>b.max.x||z<b.min.z||z>b.max.z)continue;
      if(b.max.y>y&&b.max.y<=fromY+.0001)y=b.max.y;
    }
    return y;
  }
  /** Register a local, fixed floor in a mountain trial without rebuilding
   * the world. The owner keeps its collision reference and the returned
   * idempotent disposer; the shelf need not cover the entire sector. */
  registerFloor(box:T.Box3):()=>void{
    const {min:a,max:b}=box;
    if(this.region!=='mountain'||!Number.isFinite(a.x+a.y+a.z+b.x+b.y+b.z)||box.isEmpty())return ()=>{};
    const lowX=floor(a.x/24),highX=floor(b.x/24),lowZ=floor(a.z/24),highZ=floor(b.z/24);
    if(highX-lowX>32||highZ-lowZ>32)throw new RangeError('A trial floor must remain local');
    const inserted:number[]=[];
    for(let x=lowX;x<=highX;x++)for(let z=lowZ;z<=highZ;z++){
      const key=x*256+z;
      let list=this.grid.get(key);if(!list)this.grid.set(key,list=[]);
      if(!list.includes(box)){list.push(box);inserted.push(key);}
    }
    return ()=>{
      for(const key of inserted.splice(0)){
        const list=this.grid.get(key);if(!list)continue;
        const index=list.indexOf(box);if(index>=0)list.splice(index,1);
        if(!list.length)this.grid.delete(key);
      }
    }
  }
  surface(x:number,z:number):'water'|'grass'|'stone'{
    if(this.atlas)return this.atlas.surface(x,z);
    if(this.region==='gift-hall')return 'stone';
    if(this.inner)return this.inner.surface(x,z);
    if(this.ward)return this.ward.surface(x,z);
    if(this.dock)return this.dock.surface(x,z);
    const y=this.ground(x,z);
    if(y<.04||!this.canon&&ferryRadius(x,z)<.98&&y<FERRY_BASIN.y+.04)return 'water';
    if(y-this.terrain(x,z)>.021)return 'stone';
    return 'grass';
  }
  ripple(x:number,z:number,strength=1){if(this.inner)this.inner.ripple(x,z,strength);else if(this.ward)this.ward.ripple(x,z,strength);else if(this.dock)this.dock.ripple(x,z,strength);else this.lake?.ripple(x,z,strength)}
  update(dt:number,time:number,playerPos:T.Vector3,camera?:T.Camera,renderer?:T.WebGLRenderer,night?:number,viewFocus=playerPos){
    this.time.value=time;this.viewer.copy(viewFocus);
    if(this.atlas){this.atlas.update(viewFocus.x,viewFocus.z,time,night);return;}
    if(this.region==='gift-hall')return;
    if(this.inner){this.inner.update(time,night??1);return;}
    if(this.ward){this.ward.update(time,night??this.ward.night);return;}
    if(this.dock){this.dock.update(time);return;}
    this.tea?.update(time,viewFocus);
    this.valleys?.update(time,viewFocus);
    this.stream?.update(viewFocus);
    this.wakeDelay-=dt;
    if(playerPos.y<3.2&&playerPos.y>=-1.1&&this.terrain(playerPos.x,playerPos.z)<.01&&this.wakeDelay<=0){
      const d=this.lastFoot.distanceTo(playerPos);
      if(d>.68){
        this.ripple(playerPos.x,playerPos.z,playerPos.y>.04?1.27:.85);
        this.lastFoot.copy(playerPos);this.wakeDelay=.11;
      }
    }
    this.lake?.update(time,camera,renderer);
  }
  private solid(x:number,z:number,w:number,d:number,bottom:number,top:number,climbable=true){
    const box=new T.Box3(new V(x-w*.5,bottom,z-d*.5),new V(x+w*.5,top,z+d*.5));
    this.colliders.push({box,climbable});
    for(let i=floor(box.min.x/24);i<=floor(box.max.x/24);i++)
      for(let j=floor(box.min.z/24);j<=floor(box.max.z/24);j++){
        const k=i*256+j;
        let a=this.grid.get(k);if(!a)this.grid.set(k,a=[]);a.push(box);
      }
  }
  streamStats(){return this.stream?.stats();}
  private makeTerrain(){
    const size=50,h=this.height;
    for(let v=0;v<=N;v++)for(let u=0;u<=N;u++){const x=u*STEP-WORLD_EDGE,z=v*STEP-WORLD_EDGE,y=level(x,z);h[v*STRIDE+u]=this.canon?canonTerrain(x,z,y).height:y;}
    const material=mineral("cliff"),trailColor=new T.Color(0xb1a084);
    if(this.canon)shadeEscarpment(material);
    if(this.canon){
      this.stream=new QuadtreeTerrain(this.scene,material,WORLD_EDGE,this.terrain.bind(this),(x,z,y,out)=>{
        const f=noise(x*.024,z*.024),n=noise(x*.098,z*.098);
        out.copy(green).lerp(sunlit,f*.94).lerp(sand,1-soft(.14,3.1,y)).lerp(blue,soft(48,238,y)*.64);
        if(canonTerrain(x,z,y).path<3.7)out.lerp(trailColor,.81);
        return out.multiplyScalar(.88+.26*n);
      });
    }else for(let vz=0;vz<N;vz+=size)for(let ux=0;ux<N;ux+=size){
      const g=new T.PlaneGeometry(size*STEP,size*STEP,size,size).rotateX(-PI*.5);
      const pos=g.getAttribute('position'),colors=new Float32Array(pos.count*3);
      const n=g.getAttribute('normal');
      for(let b=0;b<=size;b++)for(let a=0;a<=size;a++){
        const u=ux+a,v=vz+b,idx=u+v*STRIDE,i=b*(size+1)+a;
        const x=u*STEP-WORLD_EDGE,z=v*STEP-WORLD_EDGE,y=h[idx];
        pos.setXYZ(i,x,y,z);
        const dx=h[idx-(u>0?1:0)]-h[idx+(u<N?1:0)];
        const dz=h[idx-(v>0?STRIDE:0)]-h[idx+(v<N?STRIDE:0)];
        const d=hypot(dx,2*STEP,dz);n.setXYZ(i,dx/d,2*STEP/d,dz/d);
        const f=noise(x*.024,z*.024),s=noise(x*.098,z*.098);
        const pigment=green.clone().lerp(sunlit,f*.94);
        pigment.lerp(sand,1-soft(.14,3.1,y));
        pigment.lerp(blue,soft(48,238,y)*.64);
        if(this.canon?canonTerrain(x,z,y).path<3.7:pathPaint(x,z))pigment.lerp(trailColor,.81);
        pigment.multiplyScalar(.88+.26*s).toArray(colors,i*3);
      }
      g.setAttribute('color',new T.BufferAttribute(colors,3));g.computeBoundingSphere();
      const tile=new T.Mesh(g,material);tile.castShadow=true;tile.receiveShadow=true;
      tile.matrixAutoUpdate=false;tile.name='黄枫谷 · 山体';this.scene.add(tile);
    }
    // Beyond the playable boundary, a second saw-toothed ridgeline catches the sky.
    for(const layer of [0,1]){
      const pa:number[]=[],ix:number[]=[],co:number[]=[];
      for(let i=0;i<=384;i++){
        const a=2*PI*i/384,s=sin(a),c=cos(a);
        const ridge=noise(s*15.8+layer*3.37,c*15.1),ripple=noise(s*47,c*47);
        const summit=76+105*layer+211*ridge+72*ripple;
        for(let k=0;k<4;k++){
          const r=1480+225*layer+32*k+82*ripple+74*ridge;
          pa.push(s*r,k===0?-160:(k/3)*summit,c*r);
          const col=new T.Color(layer?0x567c8b:0x345e67).multiplyScalar(.68+.44*ridge+.1*k);
          co.push(col.r,col.g,col.b);
          if(k&&i){const j=pa.length/3-1;ix.push(j-5,j-1,j,j-5,j,j-4)}
        }
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pa,3));
      g.setAttribute('color',new T.Float32BufferAttribute(co,3));g.setIndex(ix);
      this.scene.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
    }
  }
  private inst(geo:D,mat:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,tint:Paint,rotation=ZERO,renderShadow=true,cell=''){
    const key=geo.uuid+mat.uuid+renderShadow+cell;
    let batch=this.chunks.get(key);
    if(!batch)this.chunks.set(key,batch={geo,mat,renderShadow,matrix:[],color:[]});
    batch.matrix.push(new T.Matrix4().compose(new V(x,y,z),rotation,new V(w,h,d)));
    batch.color.push(typeof tint==='number'?new T.Color(tint):tint);
  }
  private flush(){
    for(const b of this.chunks.values()){
      const mesh=new T.InstancedMesh(b.geo,b.mat,b.matrix.length);
      b.matrix.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,b.color[i])});
      mesh.castShadow=b.renderShadow;mesh.receiveShadow=b.mat!==this.lamps;
      mesh.computeBoundingSphere();mesh.matrixAutoUpdate=false;
      if(b.mat instanceof T.ShaderMaterial&&b.mat.uniforms.cc)mesh.frustumCulled=false;
      this.scene.add(mesh);
    }
    this.chunks.clear();
  }
  private box(x:number,y:number,z:number,w:number,h:number,d:number,tint:Paint=pale,q=ZERO){
    this.inst(this.cube,this.rock,x,y,z,w,h,d,tint,q);
  }
  private slab(x:number,z:number,top:number,w:number,d:number,h:number,col:Paint=pale){
    if(h<=0)return;
    this.box(x,top-h*.5,z,w,h,d,col);
    this.solid(x,z,w,d,top-h,top,h>.7);
  }
  private beam(a:T.Vector3,b:T.Vector3,r:number,c:Paint,woody=true){
    const delta=b.clone().sub(a),p=a.clone().lerp(b,.5);
    this.inst(woody?this.rod:this.cube,woody?this.bark:this.rock,p.x,p.y,p.z,r,delta.length(),r,c,new Q().setFromUnitVectors(UP,delta.normalize()));
  }
  private lamp(x:number,y:number,z:number,s=1){
    this.box(x,y+.14*s,z,.94*s,.29*s,.94*s,slate);
    this.box(x,y+.73*s,z,.38*s,1.06*s,.38*s,wood);
    this.box(x,y+1.26*s,z,.83*s,.16*s,.83*s,bronze);
    this.inst(this.rod,this.lamps,x,y+1.68*s,z,.324*s,.71*s,.324*s,warm,ZERO,false);
    for(let i=0;i<4;i++)this.box(x+sin(i*PI/2+.785)*.457*s,y+1.68*s,z+cos(i*PI/2+.785)*.457*s,.045*s,.75*s,.045*s,wood);
    this.box(x,y+2.09*s,z,1.12*s,.16*s,1.12*s,slate);
    this.box(x,y+2.24*s,z,.72*s,.16*s,.72*s,bronze);
    this.inst(this.gem,this.rock,x,y+2.43*s,z,.23*s,.32*s,.23*s,slate);
    this.solid(x,z,.74*s,.74*s,y,y+2.25*s);
  }
  private steps(x:number,z:number,y:number,end:number,top:number,w:number,count:number){
    const pitch=(end-z)/count;
    for(let i=0;i<count;i++){
      const yy=mix(y,top,(i+1)/count),zz=z+pitch*(i+.5);
      this.slab(x,zz,yy,w,abs(pitch)+.015,1.16,i%8===0?0x8a8b7c:0xbebbaa);
      if(i%14===5)for(const s of [-1,1]){
        const xx=x+s*(w*.5-.38);
        this.slab(xx,zz,yy+.18,.98,abs(pitch)*1.07,3.51,slate);
        this.lamp(xx,yy+.18,zz,.87);
      }
    }
  }

  private sigil(x:number,y:number,z:number,r:number,col:Paint){
    for(const k of [.68,1])this.inst(this.torus,this.bark,x,y+.017,z,r*k,r*k,.43*r,col,tilt(PI/2),false);
    // The first exchange in the freestanding trial takes place on the
    // south axis. Leave it in stone: solid diamonds there read as a board
    // stuck to the player's shoes. Inlay fine, openwork marks off-axis,
    // batched with the existing masonry and never added to collision.
    const court=!this.canon&&x===camps[0][0]&&z===camps[0][1];
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      if(court){
        const phi=a+PI/8,cs=cos(phi),sn=sin(phi);
        const seam=(u:number,v:number,l:number,w:number,angle=0,tint:Paint=col)=>{
          this.box(x+cs*u+sn*v,y+.012,z-sn*u+cs*v,l,.016,w,tint,turn(phi+angle));
        };
        for(const sign of [-1,1]){
          seam(sign*1.55,r*.84,1.65,.069);
          seam(sign*1.33,r*.84+.197,.91,.048,0,bronze);
          seam(sign*.31,r*.84,.62,.075,sign*PI*.25,bronze);
          for(const side of [-1,1])
            seam(sign*.185,r*.73+side*.185,.525,.072,sign*side*PI*.25);
        }
        seam(0,r*.73,.194,.194,PI*.25,bronze);
        continue;
      }
      this.box(x+sin(a)*r*.84,y+.018,z+cos(a)*r*.84,r*.31,.031,r*.057,col,turn(a));
      this.box(x+sin(a)*r*.59,y+.024,z+cos(a)*r*.59,r*.069,.023,r*.069,col,turn(a+PI/4));
    }
  }
  private dwelling(x:number,z:number,y:number,scale:number,facade:number){
    const w=4.65*scale,d=5.6*scale,h=2.62*scale;
    const body=this.bark;
    const woodbox=(xx:number,yy:number,zz:number,a:number,b:number,c:number,tint:number,q=ZERO)=>
      this.inst(this.cube,body,xx,yy,zz,a,b,c,tint,q);
    this.slab(x,z,y+.18,w+.8,d+.85,.42,0x938477);
    woodbox(x,y+h*.5+.18,z,w,h,d,facade);
    this.solid(x,z,w,d,y+.18,y+h+.18);
    for(const side of [-1,1]){
      for(let j=0;j<9;j++){
        const frac=(j+.5)/9;
        const yy=y+h+.27+(1-frac)*1.28*scale+frac**8*.21*scale;
        woodbox(x+side*(w*.54+.37*scale)*frac,yy,z,w*.097,.16*scale,d+1.42*scale,j%2?0x354349:0x222d35,turn(0).setFromAxisAngle(new V(0,0,1),side*(-.41+.47*frac**6)));
      }
      for(const edge of [-1,1]){
        woodbox(x+side*w*.48,y+h*.5+.18,z+edge*d*.51,.19*scale,h+.25,.19*scale,0x563829);
        woodbox(x,y+h+.05,z+edge*d*.514,w+.23,.22*scale,.21,0x513329);
      }
      const zz=z+side*(d*.5+.06);
      for(const sign of [-1,1]){
        woodbox(x+sign*w*.29,y+1.41*scale,zz,.75*scale,.82*scale,.12,0x583b31);
        woodbox(x+sign*w*.29,y+1.41*scale,zz+side*.07,.58*scale,.64*scale,.08,0xd4a96c);
        for(let b=-1;b<=1;b++)woodbox(x+sign*w*.29+b*.141*scale,y+1.41*scale,zz+side*.14,.047,.67*scale,.06,0x503731);
      }
      woodbox(x,y+1.03*scale,zz,.91*scale,1.78*scale,.16,0x51382e);
      this.inst(this.rod,this.lamps,x+w*.38,y+h*.87,zz+side*.29,.28,.44,.28,warm,ZERO,false);
    }
    woodbox(x,y+h+1.53*scale,z,.29*scale,.26*scale,d+1.63*scale,0x26343b);
  }
  private settlements(){
    const colors=[0xb69370,0xcbb28b,0xb6b4a1,0xb58364,0xc4ad97];
    for(let i=0;i<6;i++)for(const side of [-1,1]){
      const z=529+i*8.4;
      const x=side*(12.25+(i%3)*1.45+(side<0?12:0));
      const floor=this.terrain(x,z);
      const y=z>544?Math.max(51.84,floor+.025):floor+.075;
      this.dwelling(x,z,y,.86+(i%3)*.19,colors[(i+(side+1)*2)%colors.length]);
    }
    for(const side of [-1,1]){
      this.slab(side*6.55,544,52.035,4.5,6.2,.29,0xafa08a);
      this.lamp(side*3.9,51.99,545,.92);
      for(let j=0;j<3;j++){
        this.box(side*(6.15+j*.94),52.59,544,.8,.11,1.48,[0xb35546,0xac8964,0x597471][j]);
      }
    }
    // Street-side flowering trees, built as bark silhouettes and small,
    // layered blossom instances rather than solid pink spheres.
    const blossom=new T.IcosahedronGeometry(1,0);
    const dyes=[0xe7969e,0xffc0b8,0xc77080,0xf4bb9f,0xffdbcc];
    for(const [x,z] of [[-8,555.8],[8.65,551.8],[-9.2,569],[8.82,563.8]]){
      const y=Math.max(51.82,this.terrain(x,z)), a=new V(x,y,z), b=new V(x+.32,y+2.05,z-.11);
      this.beam(a,b,.33,0x54362f);
      for(let j=0;j<9;j++){
        const angle=j*2.399+this.rnd(-.26,.26);
        const p=new V(x+cos(angle)*this.rnd(.59,2.61),y+this.rnd(2.8,4.65),z+sin(angle)*this.rnd(.86,2.45));
        this.beam(b,p,.082,0x613d3b);
        for(let k=0;k<27;k++){
          const r=this.rnd(.13,.29);
          this.inst(blossom,this.bark,p.x+this.rnd(-1.04,1.04),p.y+this.rnd(-.46,.52),p.z+this.rnd(-.91,.91),r*1.31,r*.75,r,dyes[(j+k)%5],turn(k*2.1),false);
        }
      }
    }
    for(const {id,x,z} of STORY_LOCATIONS.slice(1)){
      const y=this.terrain(x,z);
      for(let i=0;i<7;i++){
        const a=i*PI*2/7,px=x+sin(a)*20,pz=z+cos(a)*20;
        this.dwelling(px,pz,this.terrain(px,pz)+.055,1+(i%3)*.17,colors[(i+(id==='watch'?2:0))%5]);
        if(i%2===0)this.pine(x+sin(a)*29,z+cos(a)*29,6+i*.37,id!=='watch',true);
        this.lamp(x+sin(a)*6,y,z+cos(a)*6,.82);
      }
      this.slab(x,z,y+.08,7.7,7.9,.4,0xada58b);
      this.sigil(x,y+.1,z,2.7,id==='watch'?0xb7a57a:0x849c94);
      if(id==='watch')this.gate(x+14,y,z-27,22,15);

    }
  }
  private buildPath(){
    // A carved lookout, framed by two leaning trees. Leave the centre open:
    // it is the player's line of sight across the broken span and the lake.
    this.slab(0,560,52,17,22,3.5,0xc8bca2);
    this.sigil(0,52,560,3.6,0x806947);
    for(const s of [-1,1]){
      this.box(s*5.5,52.01,560,.12,.022,22,bronze);
      this.box(s*5.88,52.011,560,.034,.023,22,bronze);
      this.lamp(s*4.09,52,550,1.12);
      this.lamp(s*7.4,52,568,1.42);
      this.box(s*7.2,52.017,559.9,.125,.034,13,slate);
      for(let j=0;j<5;j++){
        const x=s*7.8,z=554+j*2.94;
        this.slab(x,z,52.81,.5,.5,1.5,slate);
        this.box(x,52.85,z,.6,.11,.6,bronze);
        if(j<4)this.box(x,52.53,z+1.47,.14,.19,2.96,wood);
      }
    }
    this.slab(-14,553,52,11,8,3);
    this.steps(-18,549,52,476,18,5.9,101);
    // Split flying causeway running north; every segment has its own
    // underside so the glider may cross under, land on it or mantle a side.
    for(const [x,z,y,d,w] of [[0,540,52,18,6.1],[0,523,49,12,5.7],[0,510,46,9,6.4],[-1,493,42,11,5],
              [-5,472,37,14,6],[-2,439,32,29,6],[0,393,25,38,6],[0,341,20,22,5.6],
              [4,299,15,23,6.6],[16,272,10,15,5.6],[14,187,10,42,5],[0,112,14,51,6],
              [0,56,19,22,5.6],[0,-14,22,72,6.7],[0,-105,14,56,6.6],[0,-193,9,65,6.3]]){
      this.slab(x,z,y,w,d,1.24);
      this.slab(x,z,y-1.24,w*.75,d*.86,1.03,0x747a72);
      for(const s of [-1,1]){
        this.box(x+s*(w*.5-.22),y+.064,z,.42,.14,d,bronze);
        for(let i=0;i<d-1;i+=4.8){
          const a=x+s*(w*.5-.2),b=z-d*.5+.78+i;
          this.box(a,y+.39,b,.47,.81,.47,slate);
          this.box(a,y+.84,b,.55,.093,.55,bronze);
          if(i===0)this.inst(this.gem,this.lamps,a,y+1.02,b,.12,.14,.12,aqua,ZERO,false);
          if(i+5.8<d)this.box(a,y+.52,b+2.4,.15,.19,4.85,0x7e5645);
        }
      }
      if(d>13&&z<445){
        this.slab(x,z,y-2.27,3.1,4,y+1,0x908f83);
        this.slab(x,z,y-1.37,5.45,d*.39,4.54,slate);
      }
    }
    for(const [x,z,y] of camps){
      const wide=z===-490?116:48;
      this.slab(x,z,y,wide,wide,y+3,z===-490?0xc5c5bc:pale);
      this.sigil(x,y,z,wide*.357,0x8c8071);
      for(const sx of [-1,1])for(const sz of [-1,1]){
        const xx=x+sx*(wide*.5-1.8),zz=z+sz*(wide*.5-1.8);
        this.lamp(xx,y,zz,1.33);
        for(const j of [1,2])this.box(xx-sx*4,y+.007,zz-sz*j,8,.025,.12,slate);
      }
      if(z!==-490&&z!==-292)this.steps(x,z-24,y,z-24-y*2.5,0,7,Math.ceil(y*3.16));
      if(z<300&&z!==-490&&x!==-213)this.steps(x,z+24,y,z+24+y*2.5,0,7,Math.ceil(y*3.16));
    }
    this.steps(0,-317,10,-432,32,15,78);
    // Small outcrop reachable from either the cliffside or the shallow beach.
    for(const [x,z,y] of [[-71,399,21],[-79,399,14],[-87,399,7],[57,279,8],[57,271,15],[57,263,22]]){
      this.slab(x,z,y,8,8,y+1,0x958c79);
      this.box(x,y-.3,z,8.2,.37,8.2,slate);
    }
  }
  private pillar(x:number,z:number,y:number,w:number,h:number,pristine=false){
    const height=pristine?h:h*this.rnd(.58,1.05);
    this.slab(x,z,y+height,w,w,height,0xc7c3b5);
    for(const k of [.023,.089,.9,.978]){
      this.box(x,y+height*k,z,w*1.16,w*.16,w*1.16,k===.089||k===.9?bronze:slate);
    }
    for(const s of [-1,1]){
      this.box(x,y+.51*height,z+s*w*.5,w*.235,.74*height,.105,slate);
      this.box(x,y+.51*height,z+s*w*.51,w*.032,.68*height,.123,bronze);
      this.inst(this.gem,this.lamps,x,y+.796*height,z+s*w*.526,w*.145,w*.31,w*.145,pristine?warm:aqua,ZERO,false);
    }
    // A cap narrower than the column prevents a climbing overhang.
    this.slab(x,z,y+height+.22,w*.71,w*.71,.22,bronze);
  }
  private eaves(x:number,y:number,z:number,w:number,d:number,h:number){
    // Hip-and-gable roof with concave slope and hooked ends in both axes.
    for(const s of [-1,1]){
      let last=0,lastY=y+h;
      for(let k=1;k<=6;k++){
        const t=k/6,next=t*d*.5,nextY=y+h*(1-t)**2;
        const length=hypot(next-last,nextY-lastY);
        const q=tilt(Math.atan2((lastY-nextY)*s,next-last));
        this.box(x,(lastY+nextY)*.5,z+s*(last+next)*.5,w*(.62+.38*t),.23*h,length+.07,0x263e45,q);
        if(k===6)this.box(x,y,z+s*next,w,.128*h,.126*h,bronze);
        last=next;lastY=nextY;
      }
      for(const side of [-1,1]){
        const end=new V(x+side*w*.508,y+.29*h,z+s*d*.52);
        this.beam(new V(x+side*w*.368,y,z+s*d*.446),end,.181*h,bronze,false);
        this.inst(this.gem,this.rock,end.x,end.y+.16*h,end.z,h*.074,h*.22,h*.074,bronze);
        this.inst(this.rod,this.lamps,x+side*w*.419,y-h*.306,z+s*d*.407,.116*h,.4*h,.116*h,warm,ZERO,false);
      }
    }
    this.box(x,y+h,z,w*.691,h*.29,h*.32,bronze);
    this.solid(x,z,w*.86,d*.94,y-h*.13,y+h*.23);
    this.solid(x,z,w*.685,d*.47,y,y+h*1.09);
  }
  private gate(x:number,y:number,z:number,w:number,h:number){
    const r=w*.096;
    for(const s of [-1,1]){
      const xx=x+s*w*.367;
      this.slab(xx,z,y+h,r,r,h,scarlet);
      this.box(xx,y+.075*h,z,r*1.4,h*.15,r*1.4,slate);
      for(const b of [.16,.76,.84,.93])this.box(xx,y+b*h,z,r*1.21,h*.025,r*1.21,bronze);
      this.box(xx,y+.48*h,z+.508*r,.12*r,h*.482,r*.045,bronze);
      this.beam(new V(xx,y+.56*h,z),new V(x+s*w*.22,y+.83*h,z),r*.411,wood,false);
    }
    this.slab(x,z,y+h,w*.97,r*1.23,.17*h,wood);
    this.box(x,y+h*.9,z,w*1.058,h*.033,r*1.61,bronze);
    this.box(x,y+h*.85,z+.87*r,.218*w,.188*h,.21*r,slate);
    this.inst(this.torus,this.lamps,x,y+.85*h,z+r,h*.065,h*.065,h*.065,warm,ZERO,false);
    this.eaves(x,y+h,z,w*1.15,r*3.76,h*.165);
  }
  private temple(){
    for(const [x,z] of [[-42,433],[35,228],[-213,65],[207,-111],[0,-310]]) {
      this.gate(x,this.ground(x,z),z,20,13);
    }
    this.gate(-2,32,432,16,10);
    this.gate(0,22,-24,25,20);
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        this.pillar(s*(65+7*sin(i*2)), -460-30*i,10,11,85+i*8,true);
        this.pillar(s*(77+this.rnd(0,18)), -218-45*i,-1,7.5,92);
      }
      for(const [x,z,y] of [[40,162,43],[79,185,76],[55,59,81],[42,-17,41],[95,-64,54],[65,350,46]])
        this.pillar(s*x,z,-2,6.4,y);
      // Five-tier bell towers on the approach to the stone sanctuary.
      const xx=s*48;
      this.slab(xx,-566,52,31,43,40,0xaba999);
      for(let k=0;k<5;k++){
        const w=26-3*k,y=52+k*12;
        this.slab(xx,-566,y+8.2,w*.73,w*.72,8.2,wood);
        this.eaves(xx,y+8.2,-566,w*1.13,w,4.2);
      }
      this.pillar(s*47,-445,32,5,22,true);
    }
    // The sovereign hall behind the combat arena. A suspended bronze
    // astrolabe frames the automaton; only the terrace itself is solid.
    // Cut a genuine stairwell into the front apron; no solid volume
    // between the lower court and the first step.
    for(const s of [-1,1])this.slab(s*25,-560.5,43,28,25,28,0xcccabc);
    this.slab(0,-585.5,43,78,25,28,0xcccabc);
    this.steps(0,-548,32,-573,43,22,36);
    for(let i=-3;i<=3;i++)if(i!==0)this.pillar(i*11,-573,43,4.55,38,true);
    this.slab(0,-589,81,76,5,38,0x465157);
    this.eaves(0,81,-578,93,42,17);
    for(const [r,d] of [[36,38],[33,34],[21,19]]){
      this.inst(this.torus,this.rock,0,77,-558,r,d,r,bronze);
      this.inst(this.torus,this.lamps,0,77,-557,r*.963,d*.962,r*.43,warm,ZERO,false);
    }
    for(let k=0;k<24;k++){
      const a=PI*k/12;
      this.box(31*sin(a),77+32*cos(a),-556,.66,k%3?2:6,.55,bronze,new Q().setFromAxisAngle(new V(0,0,1),-a));
    }
    for(const [x,z] of [[-94,319],[-187,427],[164,40],[-322,34],[153,451],[-157,-207],[163,-534]]){
      const y=this.terrain(x,z)+1.1;
      this.slab(x,z,y,14,11,9);
      for(const a of [-1,1])for(const b of [-1,1])this.slab(x+a*5.2,z+b*3.7,y+7,.72,.72,7,scarlet);
      this.eaves(x,y+7,z,16,13,3.5);
    }
  }
  private shrines(){
    for(const [x,z,y] of outposts){
      if(y!==52){
        this.slab(x,z,y,18,18,10);
        for(const a of [-1,1])this.lamp(x+7.3*a,y,z-7.3,1.28);
        if(y===6)this.steps(x,z+9,y,z+23,0,6,19);
      }
      this.sigil(x,y,z,2.43,bronze);
      this.waypoints.push(new V(x,y,z));
    }
    for(const [i,[x,z]] of blades.entries()){
      const y=i<2?this.ground(x,z):this.ground(x,z,this.terrain(x,z)+2.01)+.4;
      if(i>=2)this.slab(x,z,y,4.18,4.18,3.5,0x9da083);
      this.herbs.push(new V(x,y,z));
    }
  }

  private needleMaterial(){
    const m=new T.MeshLambertMaterial({side:T.DoubleSide,alphaTest:.51,emissive:0x17100a});
    if(typeof document!=='undefined'){
      const c=document.createElement('canvas');c.width=c.height=192;
      const g=c.getContext('2d');
      if(g){
        // Feathered leaf clusters, no bitmap assets and no alpha sorting.
        for(let i=0;i<485;i++){
          const a=this.rnd(0,PI*2),r=Math.sqrt(this.rnd(0,1));
          const x=96+cos(a)*78*r,y=91+sin(a)*65*r+cos(a*5)*6*r;
          const size=this.rnd(5,14);
          const val=floor(164+this.rnd(40,91)-y*.25);
          g.fillStyle='rgb('+val+','+val+','+val+')';g.beginPath();
          g.moveTo(x,y);g.lineTo(x-5,y+3);g.lineTo(x+size*cos(a),y+size*sin(a)+9);
          g.lineTo(x+4,y+6);g.closePath();g.fill();
        }
        m.map=new T.CanvasTexture(c);
      }
    }
    m.onBeforeCompile=s=>{
      s.uniforms.leafTime=this.time;
      s.vertexShader="uniform float leafTime;\n"+s.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        transformed.x+=.027*sin(1.75*leafTime+dot(instanceMatrix[3].xz,vec2(.4,.21)))*uv.y;
      `);
      s.fragmentShader=s.fragmentShader.replace("#include <opaque_fragment>",`
        outgoingLight+=diffuseColor.rgb*vec3(.42,.48,.32);
        #include <opaque_fragment>
      `);
    };m.customProgramCacheKey=()=>"wind-gold-v2";return m;
  }
  private pine(x:number,z:number,h:number,autumn=false,close=false){
    const y=this.ground(x,z),a=this.rnd(0,PI*2),bend=autumn?.32:.48;
    const p=(r:number,s:number,t:number)=>new V(x+h*(r*cos(a)+t*sin(a)),y+h*s,z+h*(t*cos(a)-r*sin(a)));
    const ankle=p(0,-.04,0),calf=p(-bend*.083,.25,0),elbow=p(bend*.31,.52,-.038),wrist=p(bend*.22,.71,.05),top=p(bend,.93,-.05);
    const tone=autumn?0x5e3321:0x3f302a;
    this.beam(ankle,calf,h*.053,tone);this.beam(calf,elbow,h*.042,tone);
    this.beam(elbow,wrist,h*.029,tone);this.beam(wrist,top,h*.019,tone);
    if(close){
      this.solid(x,z,h*.081,h*.081,y-.1,y+.39*h);
      for(let i=0;i<7;i++)this.beam(p(0,.11,0),p(.143*sin(i),.001,.143*cos(i)),.021*h,tone);
    }
    const count=close?10:5;
    for(let i=0;i<count;i++){
      const dir=i*2.39,phase=i/count;
      const base=i===count-1?top:(phase<.2?calf:phase<.56?elbow:wrist);
      const size=(1-.5*phase)*(autumn?.45:.5);
      const joint=base.clone().add(p(size*cos(dir)*.71,.114,size*sin(dir)*.71).sub(p(0,0,0)));
      const pos=joint.clone().add(p(size*cos(dir)*.39,.051,size*sin(dir)*.39).sub(p(0,0,0)));
      this.beam(base,joint,h*.018,tone);this.beam(joint,pos,h*.011,tone);
      for(let j=0;j<(close?9:3);j++){
        const xx=pos.x+h*this.rnd(-.123,.123),yy=pos.y+h*this.rnd(-.022,.064),zz=pos.z+h*this.rnd(-.12,.12);
        const shade=autumn?[0xaa4724,0xc98b42,0xba6431,0xe0a553,0x8f3924]:[0x1f5345,0x266456,0x357151,0x33594e,0x346847];
        const color=shade[floor(this.rnd(0,shade.length))];
        const q=turn(j*2.39+dir).multiply(tilt(autumn?this.rnd(-1.3,1.3):this.rnd(-1.49,-.52)));
        this.inst(this.quad,this.foliage,xx,yy,zz,h*(close?.37:.56),h*(autumn?.35:.22),1,color,q);
      }
    }
  }
  private isCanonSettlement(x:number,z:number){return this.canon&&x>=-205&&x<=113&&z>=500&&z<=734;}
  private woods(){
    if(!this.canon){
    for(const [x,z,h] of [[-6.69,558,7.8],[8.85,554,8.5],[-15,564,8.7],[14,566,10],[-9,541,8.7],[8,545,9.5],[14,545,13]]){
      this.pine(x,z,h,true,true);
    }
    this.pine(-18,567,11,false,true);
    this.pine(19,548,13,false,true);
    }
    for(const [x,z,r] of crags)for(let j=0;j<6;j++){
      const a=this.rnd(0,PI*2),d=this.rnd(.21,.7)*r;
      const u=x+d*sin(a),v=z+d*cos(a);
      if(!this.isCanonSettlement(u,v)&&this.terrain(u,v)>12&&abs(this.ground(u,v)-this.terrain(u,v))<.1)this.pine(u,v,this.rnd(6,12),j===2);
    }
    for(let i=0;i<485;i++){
      const x=this.rnd(-638,638),z=this.rnd(-668,660);
      if(this.isCanonSettlement(x,z)||this.terrain(x,z)<3||abs(this.ground(x,z)-this.terrain(x,z))>.01||abs(x)<27&&z>519&&z<584)continue;
      this.pine(x,z,this.rnd(6,19),z>407||this.rnd()>.81);
    }
    for(let i=0;i<64;i++){
      const x=(i%2?1:-1)*this.rnd(26,81),z=this.rnd(472,581);
      if(this.isCanonSettlement(x,z)||abs(this.ground(x,z)-this.terrain(x,z))>.01)continue;
      // The rear of the first practice ring is also the retreat lane.
      // Shift only this decorative fringe, not the camera, collision or RNG:
      // skipping those pines would re-roll the rest of the valley.
      const apron=!this.canon&&x>-51&&x<-20&&z>476&&z<499;
      this.pine(apron&&x<-35?x-19:x,apron&&x>=-35?z+19.5:z,this.rnd(6,12),true);
    }
    for(let i=0;i<188;i++){
      const x=this.rnd(-1320,1320),z=this.rnd(-1320,1320);
      if(this.isCanonSettlement(x,z)||hypot(x,z)<775||STORY_LOCATIONS.some(site=>hypot(x-site.x,z-site.z)<42))continue;
      this.pine(x,z,this.rnd(5.5,15),x<0||this.rnd()>.74);
    }
    if(this.canon)return;
    // Falling maple leaves rove independently rather than rotating with the camera.
    const fall=new T.ShaderMaterial({uniforms:{age:this.time},side:T.DoubleSide,
      vertexShader:`
        varying vec3 tint;
        uniform float age;
        void main(){
          vec3 c=instanceMatrix[3].xyz;
          float p=c.x+age*1.7;
          c.x+=sin(p)*.78; c.z+=cos(p*.56)*.64;
          c.y=51.91+mod(c.y-age*(.48+.15*sin(c.z)),8.37);
          tint=instanceColor*smoothstep(51.94,52.36,c.y)*(1.-smoothstep(59.,60.,c.y));
          vec3 delta=mat3(instanceMatrix)*position;
          delta.yz=mat2(cos(p),sin(p),-sin(p),cos(p))*delta.yz;
          gl_Position=projectionMatrix*viewMatrix*vec4(c+delta,1.);
        }`,
      fragmentShader:`varying vec3 tint;void main(){ if(tint.r<.015)discard;gl_FragColor=vec4(tint,1.); }`});
    const petal=new T.BufferGeometry();
    petal.setAttribute('position',new T.Float32BufferAttribute([0,0,-1,.53,0,0,0,.39,1,-.53,0,0],3));
    petal.setIndex([0,1,2,0,2,3]);
    for(let i=0;i<108;i++){
      const s=this.rnd(.029,.077);
      this.inst(petal,fall,this.rnd(-17,18),this.rnd(52,61),this.rnd(539,577),s,s,s,new T.Color(1.14,this.rnd(.13,.58),.063),turn(this.rnd(0,6.28)),false);
    }
  }
  private grass(){
    const pa:number[]=[],ix:number[]=[];
    for(let i=0;i<7;i++){
      const a=i*2.395,dx=cos(a)*.069,dz=sin(a)*.069,x=this.rnd(-.53,.53),z=this.rnd(-.52,.52),h=this.rnd(.6,1.17);
      const j=pa.length/3;
      pa.push(x-dx,0,z-dz,x+dx,0,z+dz,x+.51*dz-dx*.76,.55*h,z+.61*dx-dz*.76,
              x+.51*dz+dx*.76,.55*h,z+.61*dx+dz*.76,x+3.5*dz,h,z+2.1*dx);
      ix.push(j,j+1,j+2,j+2,j+1,j+3,j+2,j+3,j+4);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pa,3));g.setIndex(ix);g.computeVertexNormals();
    const m=meadow(this.time);
    for(let i=0;i<22096;i++){
      const near=i<6063,shore=i>=6063&&i<10000;
      const x=near?this.rnd(-42,42):shore?this.rnd(-84,84):this.rnd(-489,494);
      const z=near?this.rnd(522,585):shore?this.rnd(395,526):this.rnd(-518,516);
      const y=this.terrain(x,z);
      if(this.isCanonSettlement(x,z)||y<.08||this.ground(x,z)>y+.05||abs(this.terrain(x+.5,z+.5)-y)>.61)continue;
      const h=this.rnd(.22,near?.64:1.05),w=h*this.rnd(1.2,2.05);
      const color=new T.Color(0x51833d).lerp(new T.Color(0xd4c878),this.rnd(.13,.87));
      this.inst(g,m,x,y-.057,z,w,h,w,color,turn(this.rnd(0,PI*2)),false,floor((x+800)/260)+'/'+floor((z+800)/260));
    }
    const dust=spiritDust(this.time,this.viewer);
    for(let i=0;i<611;i++){
      const w=this.rnd(.026,.092);
      this.inst(this.quad,dust,this.rnd(0,43),this.rnd(0,19),this.rnd(0,44),w,w,w,i%3?warm:aqua,ZERO,false);
    }
  }
}

