import * as T from 'three';
import {aimSupportingPalm,makeSupportingRole} from './NascentWitnesses';

import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {portraitTone} from './HuanglongWitnessArt';
import {LePalm} from './HuanglongLePalms';
import {leTunic,leShoulder,leSleeve,leSkirt,lePin,leShoe} from './HuanglongLeSilk';
type Knot=readonly [x:number,y:number,z:number];
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {lerp,clamp,smootherstep:s}=T.MathUtils;
const {sin,cos,abs,PI}=Math;
const swatch={coat:0x527d61,cloth:0x365d49,trim:0xcdab6e,skin:0xe5b59f,hair:0x1e1f2b} as const;
const shape=(group:T.Group)=>group.children.find((n):n is T.Mesh<T.BufferGeometry>=>n instanceof T.Mesh)!;
const envelope=(n:T.BufferGeometry)=>{n.computeVertexNormals();n.computeBoundingBox();n.computeBoundingSphere()};

function hairLayer(parent:T.Group,material:T.Material,compact:boolean,long:boolean){
 const p:number[]=[],rgb:number[]=[],ix:number[]=[];
 const dark=new T.Color(0x171722),tone=new T.Color(0x535870),c=new T.Color();
 const tangent=v(),cross=v(),normal=v(),base=v(),rx=v(1,0,0);
 const n=compact?8:10,detail=compact?10:15;
 function lock(guide:readonly Knot[],width:number,depth:number,seed:number){
  const curve=new T.CatmullRomCurve3(guide.map(a=>v(...a)),false,'centripetal');
  const start=p.length/3;
  for(let i=0;i<=detail;i++){
   const t=i/detail;curve.getPoint(t,base);curve.getTangent(t,tangent).normalize();
   cross.copy(rx).addScaledVector(tangent,-tangent.dot(rx)).normalize();normal.crossVectors(tangent,cross).normalize();
   const living=lerp(.78,1,s(t,0,.28))*(1-.998*s(t,long?.61:.48,1));
   for(let j=0;j<n;j++){
    const a=2*PI*j/n;
    const r=living*(1+.041*sin(5*a+3*t+seed)+.028*cos(a*7-8*t+seed));
    const x=width*cos(a)*r,z=depth*sin(a)*r;
    p.push(base.x+x*cross.x+z*normal.x,base.y+x*cross.y+z*normal.y,base.z+x*cross.z+z*normal.z);
    // A thin, cool glint turns with the strands, not a uniform bright bar.
    const glint=(.5+.5*cos(a*3.17-2.24*t+seed))**10*(.32+.68*sin(PI*t)**2);
    const filament=.047+.051*cos(a*7+3*t+seed);
    c.copy(dark).lerp(tone,clamp(.16+.30*glint+filament,0,1));rgb.push(c.r,c.g,c.b);
    if(i===detail)continue;
    const k=start+i*n+j,b=start+i*n+(j+1)%n;
    ix.push(k,b,k+n,b,b+n,k+n);
   }
  }
 }
 if(long){
  for(let i=0;i<5;i++){
   const k=i-2,sign=k<0?-1:1,u=k*.027;
   lock([[u*.65,.711+abs(k)*.007,-.109+abs(k)*.003],
     [u,.518,-.170-.010*abs(k)],[u+.011*sign,.342,-.196+.012*abs(k)],
     [u*1.17+.013,.166+.020*abs(k),-.22-.009*k],
     [u*.79+.018,.038+.035*abs(k),-.229-.008*k]],.023+.002*(2-abs(k)),.009+.001*(2-abs(k)),.67*i);
  }
 }else{
  for(const side of [-1,1]){
   lock([[side*.028,.139,.064],[side*.066,.096,.084],[side*.083,.049,.061],
       [side*.086,.001,.062],[side*.084,-.064,.058],[side*.074,-.123,.068],[side*.082,-.157+(side>0?.038:0),.072]],.009,.0055,side*.77);
   lock([[side*.052,.118,.053],[side*.077,.074,.071],[side*.101,.028,.035],
      [side*.104,-.025,.026],[side*.108,-.086,.017]],.005,.003,1.09+side);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(ix);envelope(g);
 const m=new T.Mesh(g,material);m.name=long?'乐衣 · 后绺':'乐衣 · 鬓边';
 parent.add(m);
}

function replace(mesh:T.Mesh,g:T.BufferGeometry){
 mesh.geometry.dispose();
 mesh.geometry=g;
}

/** A fitted green costume and a balanced hand for the western pass.
 * Keep the existing root, elbows, release sockets and shared material.
 * During the decoy the complete figure fades as one, including fingers. */
export function makeHuanglongLe(name:string,material:T.Material,compact=false){
 return dressedLe(name,material,compact,false);
}

export function makeSeatedLe(name:string,material:T.Material,compact=false){
 return dressedLe(name,material,compact,true);
}

function dressedLe(name:string,material:T.Material,compact:boolean,rider:boolean){
 const le=makeSupportingRole(name,swatch,material,true,false,compact?20:30);
 const skin=portraitTone(name,swatch.skin);
 const head=shape(le.head),pin=lePin();
 const merged=mergeGeometries([head.geometry,pin]);
 if(!merged)throw new Error('Hair pin must use the same attributes as the portrait');
 replace(head,merged);pin.dispose();
 replace(shape(le.upper),leTunic(skin,compact));
 replace(le.skirt,leSkirt(compact,rider));
 if(rider)le.skirt.userData.seatedDrape=true;
 for(const {hip,knee,ankle} of le.legs){
  shape(hip).geometry.scale(.51,1,.71);
  shape(knee).geometry.scale(.72,1,.76);
  replace(shape(ankle),leShoe(compact));
 }
 const palms=le.arms.map(({side,elbow,shoulder})=>{
  replace(shape(shoulder),leShoulder(side,compact));
  replace(shape(elbow),leSleeve(compact));
  return new LePalm(elbow,side,material,skin,compact);
 });
 hairLayer(le.head,material,compact,false);hairLayer(le.upper,material,compact,true);
 return Object.assign(le,{
  posePalms(stage:string,page:number,t:number){
   for(const palm of palms)palm.pose(stage,page,t);
  },
  freeIndexAt(target:T.Vector3,weight:number,tip:T.Vector3,wrist:T.Vector3){
   return palms[0].point(target,weight,tip,wrist);
  }
 });
}

const lap=v();
/** The near arm answers the council; the opposite hand stays low over
 * the raised outer leg. Targets are in the actor's unscaled stage space,
 * matching the witness IK, not world-space socket feedback. */
export function poseSeatedLe(le:ReturnType<typeof makeSupportingRole>,raise:number,clock:number){
 const {shoulder,elbow}=le.arms[1];
 lap.set(.306,1.002+.009*raise,.226)
  .applyQuaternion(le.hips.quaternion).add(le.hips.position)
  .applyQuaternion(le.root.quaternion).add(le.root.position);
 aimSupportingPalm(le,shoulder,elbow,lap,1);
 const near=le.arms[0];
 near.shoulder.rotation.z+=.12*(1-raise);
 near.elbow.rotation.z+=.24+.12*raise;
 near.elbow.rotation.x-=.07+.25*raise+.013*sin(clock*1.69);
}
