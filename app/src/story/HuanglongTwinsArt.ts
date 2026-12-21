import * as T from 'three';
import {makeSupportingRole} from './NascentWitnesses';

export type HuanglongTwinSide='left'|'right';
type Actor=ReturnType<typeof makeSupportingRole>;
const {lerp,smootherstep:s}=T.MathUtils;
const {abs,sin,cos,PI,exp}=Math;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const gaussian=(x:number,w:number)=>exp(-x*x/(w*w));
const fabric={
 left:{coat:0x627983,cloth:0x3d5864,trim:0xa6b4b8,skin:0xbd9680,hair:0x2a2628},
 right:{coat:0x475e7a,cloth:0x2c405e,trim:0x93a7b7,skin:0xbb947f,hair:0x2a2628},
} as const;

function component(group:T.Object3D){
 return group.children.find((n):n is T.Mesh<T.BufferGeometry>=>n instanceof T.Mesh)!;
}
function face(actor:Actor){
 // Keep the same oblique eye line and cheeks on both siblings. The head
 // group, eye pivot, jaw position, hair hue and lip anchor do not change.
 const g=component(actor.head).geometry;
 const p=g.getAttribute('position') as T.BufferAttribute;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const front=s(z,.062,.101);
  const nose=.0064*front*gaussian(x,.021)*gaussian(y-.006,.032);
  const cheek=.0051*front*gaussian(abs(x)-.064,.021)*gaussian(y+.023,.042);
  const mandibular=1+.055*gaussian(y+.096,.020)*s(abs(x),.027,.067);
  p.setXYZ(i,x*mandibular,y,z+nose+cheek);
 }
 p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();
}
function sleeves(actor:Actor,side:HuanglongTwinSide){
 const pale=new T.Color(fabric[side].trim),c=new T.Color();
 for(const [armIndex,{shoulder,elbow}] of actor.arms.entries()){
  for(const [i,n] of [shoulder,elbow].entries()){
   const g=component(n).geometry,p=g.getAttribute('position') as T.BufferAttribute;
   const colour=g.getAttribute('color') as T.BufferAttribute;
   for(let k=0;k<p.count;k++){
    const [r,gg,b]=[colour.getX(k),colour.getY(k),colour.getZ(k)];
    // Both uniforms are cool while every original wrist/thumb/palm is
    // warm. Never infer a finger's position from its combined draw range.
    if(!(b>r*1.13&&gg>r*1.10))continue;
    const [x,y,z]=[p.getX(k),p.getY(k),p.getZ(k)];
    const scale=1-(i?.091*s(y,-.231,-.185)*(1-s(y,-.104,-.015)):.043*s(y,-.283,-.217)*(1-s(y,-.035,.021)));
    p.setXYZ(k,x*scale,y,z*scale);
    const outside=armIndex===0?-x:x;
    const cuff=i?gaussian(y+.204,.0085)*s(outside,.016,.055):0;
    const shoulderSeam=i?0:gaussian(y+.041,.017)*s(z,.028,.062)*s(outside,.008,.065);
    const scaleTone=.955+.072*cos(56*x+7*y);
    c.setRGB(r*scaleTone,gg*scaleTone,b*scaleTone)
     .lerp(pale,(side==='left'?.31:.42)*cuff+.18*shoulderSeam);
    colour.setXYZ(k,c.r,c.g,c.b);
   }
   p.needsUpdate=colour.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();
  }
 }
}
function borders(actor:Actor,side:HuanglongTwinSide,mat:T.Material,compact:boolean){
 const torso=component(actor.upper),shellMaterial=new T.MeshBasicMaterial({side:T.DoubleSide});
 const probe=new T.Mesh(torso.geometry,shellMaterial),ray=new T.Raycaster();
 // This temporary primitive shares the real tunic buffer, never attaches
 // to the actor. Catch the outer fabric in torso coordinates, not world.
 const proj=(x:number,y:number,raise:number)=>{
  ray.set(v(x,y,-.35),v(0,0,1));ray.near=0;ray.far=.70;
  const hits=ray.intersectObject(probe,false);
  return (hits[0]?.point.z??-.107)-raise;
 };
 const grey=new T.Color(fabric[side].trim),trim=new T.Color(fabric[side].coat),
  band=trim.clone().lerp(grey,side==='left'?.35:.53);
 const pts:number[]=[],colors:number[]=[],indices:number[]=[];
 const c=new T.Color();
 function ribbon(rows:number,centre:(t:number)=>[x:number,y:number,width:number]){
  const n=5,k0=pts.length/3;
  for(let i=0;i<=rows;i++){
   const t=i/rows,[x,y,width]=centre(t);
   const ease=s(t,0,.13)*(1-s(t,.89,1));
   for(let k=0;k<n;k++){
    const u=k/4,wx=width*(.21+.79*ease)*(u-.5);
    const raise=(k===1||k===3)?.0027:.00205;
    pts.push(x+wx,y,proj(x+wx,y,raise));
    c.copy(k===0||k===4?trim:band).lerp(grey,((k===1||k===3)?.22:.04)*ease);
    c.multiplyScalar(.89+.11*cos(t*5.1+(side==='left'?0:.65)));
    colors.push(c.r,c.g,c.b);
    if(i===rows||k===n-1)continue;
    const o=k0+i*n+k,b=o+1,j=o+n,l=b+n;
    indices.push(o,b,l,o,l,j);
   }
  }
 }
 // Keep the underlying tunic's fitted crossed lapels. New front ribbons
 // cross its raised seam and can break into floating pixels on a bend.
 // The single narrow back stitch is cloth artwork, not an insignia.
 const n=compact?19:33,sign=side==='left'?-1:1;
 ribbon(n,t=>[sign*lerp(.052,.137,t),lerp(.482,.309,t),.0135+.008*sin(PI*t)]);
 shellMaterial.dispose();
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
 const m=new T.Mesh(g,mat);
 m.name='慕容 · 窄袖罩缝';
 actor.upper.add(m);
}

/**
 * Dress the pair for a short view outside the fog. The reference confirms
 * similar faces but not exact dress, colours or fighting stance; the two
 * coat values and diagonal stitch are original staging choices.
 * Only the caller chooses position, attachment and story timing.
 */
export function makeHuanglongTwin(side:HuanglongTwinSide,material:T.Material,compact=false){
 const actor=makeSupportingRole('慕容兄弟 · '+(side==='left'?'左':'右'),fabric[side],material,false,false,compact?26:36);
 face(actor);sleeves(actor,side);borders(actor,side,material,compact);
 return actor;
}
