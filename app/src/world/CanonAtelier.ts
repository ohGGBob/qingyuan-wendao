import * as T from 'three';

export const {sin, cos, PI, abs, max, min, hypot, sqrt, floor, pow} = Math;
export const V=T.Vector3, Q=T.Quaternion, up=new V(0,1,0);
export type XYZ=[number,number,number];
export type GeometryOps={
  terrain(x:number,z:number):number;
  dressingOccupied?(x:number,z:number,footprint:number):boolean;
  slab(x:number,z:number,top:number,w:number,d:number,h:number,col:number):void;
  room(x:number,z:number,y:number,scale:number,facade:number):void;
  gate(x:number,y:number,z:number,w:number,h:number):void;
  tree(x:number,z:number,h:number):void;
};
export const rot=(y=0,x=0,z=0)=>new Q().setFromEuler(new T.Euler(x,y,z,'YXZ'));
export const seedGenerator=(seed:number)=> (a=0,b=1)=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return a+(b-a)*seed/4294967296;
};
// Dense, one-shot painted atlases can opt into a CPU canvas. Thousands of
// paths under a clip/filter can otherwise stall the first WebGL submission,
// even if the resulting texture is not yet visible to the opening camera.
export const texture=(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void,settings?:CanvasRenderingContext2DSettings)=>{
  if(typeof document==='undefined')return null;
  const paper=document.createElement('canvas');paper.width=w;paper.height=h;
  const c=paper.getContext('2d',settings);if(!c)return null;
  paint(c);
  const tex=new T.CanvasTexture(paper);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
};

type Color=number|T.Color;
type Geo=T.BufferGeometry;
type Mat=T.Material;
type Batch={name:string; geo:Geo; mat:Mat; matrices:T.Matrix4[]; tint:T.Color[]; shadow:boolean; range:number};
const id=new Q();
const v=new V();
const tmp=new V();
/** The art is batched by district, never by individual building or plant.
 *  Large silhouettes survive at a distance; tiny ornaments and seed heads do not. */
export class Atelier{
  readonly cube = new T.BoxGeometry();
  readonly pole = new T.CylinderGeometry(.90,1,1,7);
  readonly twig = new T.CylinderGeometry(.44,1,1,6);
  readonly ball = new T.IcosahedronGeometry(1,0);
  readonly mat = new T.MeshLambertMaterial({emissive:0x080604});
  readonly glass = new T.MeshBasicMaterial();
  readonly time={value:0};
  readonly dark={value:0};
  readonly rnd=seedGenerator(871006336);
  private commands=new Map<string,Batch>();
  private visibility:{mesh:T.InstancedMesh; center:T.Vector3; d2:number}[]=[];
  private steps:((t:number,n:number,cam:T.Vector3)=>void)[]=[];
  district='五里沟';
  terrain:(x:number,z:number)=>number;
  constructor(readonly scene:T.Scene,readonly ops:GeometryOps){this.terrain=ops.terrain}
  at(name:string,geo:Geo,mat:Mat,c:Color,x:number,y:number,z:number,w=1,h=1,d=1,q=id,shadow=true,range=0){
    const key=this.district+'|'+geo.id+'|'+mat.id+'|'+Number(shadow)+'|'+range;
    let b=this.commands.get(key);
    if(!b)this.commands.set(key,b={name:this.district+' · '+name,geo,mat,shadow,matrices:[],tint:[],range});
    b.matrices.push(new T.Matrix4().compose(v.set(x,y,z),q,tmp.set(w,h,d)));
    b.tint.push(typeof c==='number'?new T.Color(c):c);
  }
  box(c:Color,x:number,y:number,z:number,w:number,h:number,d:number,q=id,shadow=true,range=0){
    this.at('梁架',this.cube,this.mat,c,x,y,z,w,h,d,q,shadow,range);
  }
  line(a:XYZ,b:XYZ,r:number,c:Color,taper=false,shadow=true,range=0){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=hypot(dx,dy,dz);
    if(l<.001)return;
    const q=new Q().setFromUnitVectors(up,tmp.set(dx/l,dy/l,dz/l));
    this.at('枝干',taper?this.twig:this.pole,this.mat,c,a[0]+dx*.5,a[1]+dy*.5,a[2]+dz*.5,r,l,r,q,shadow,range);
  }
  every(fn:(time:number,n:number,cam:T.Vector3)=>void){this.steps.push(fn)}
  finish(){
    const all=new T.Group();all.name='山居 · 四境人间烟火';this.scene.add(all);
    for(const {geo,mat,name,matrices,tint,shadow,range} of this.commands.values()){
      const m=new T.InstancedMesh(geo,mat,matrices.length);
      for(let i=0;i<matrices.length;i++){m.setMatrixAt(i,matrices[i]);m.setColorAt(i,tint[i])}
      m.matrixAutoUpdate=false;m.name=name;m.castShadow=shadow;m.receiveShadow=!(mat instanceof T.MeshBasicMaterial);
      m.computeBoundingSphere();
      const s=m.boundingSphere!;
      s.radius+=geo.userData.motionExtent??0;
      if(range)this.visibility.push({mesh:m,center:s.center.clone(),d2:(range+s.radius)**2});
      all.add(m);
    }
    this.commands.clear();
    this.scene.userData.canonScenery=(time:number,night:number,cam:T.Vector3)=>{
      this.time.value=time;this.dark.value=night;
      for(const b of this.visibility)b.mesh.visible=cam.distanceToSquared(b.center)<b.d2;
      for(const step of this.steps)step(time,night,cam);
    };
  }
}

