import * as T from 'three';
import type {makeSupportingRole} from './NascentWitnesses';

type Actor=ReturnType<typeof makeSupportingRole>;
type Ring=readonly [y:number,width:number,depth:number,gap:number,back:number,accent?:number];

// Open the cowl on local +Z, where the actor looks. Uneven, stitched
// edges leave a slot for the eyes; the heavy outer fold clears both arms.
export function dressHuanglongShade(actor:Actor){
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
  roughness:.78,metalness:.04,emissive:0x11101a,emissiveIntensity:.39});
 const ink=0x211c2b,veil=0x151321,edge=0x72657e,lining=0x393448;
 function cut(name:string,parent:T.Group,rows:Ring[],dye:number,mode:'cowl'|'cloak'|'cover'){
  const points:number[]=[],colors:number[]=[],index:number[]=[],n=56;
  const color=new T.Color();
  for(const [row,[y,w,d,gap,back,accent]] of rows.entries()){
   for(let j=0;j<=n;j++){
    const u=j/n;
    const a=mode==='cover'?(2*u-1)*gap:gap+(2*Math.PI-2*gap)*u;
    const c=Math.cos(a),s=Math.sin(a);
    const fold=mode==='cloak'?.055*Math.cos(17*a+.29*y)+.027*Math.cos(31*a-1.26*y):.017*Math.cos(9*a+y);
    const hem=mode==='cloak'&&y<-.57?.043*Math.cos(9*a+.27)+.024*Math.cos(15*a):0;
    const near=Math.min(j,n-j);
    const drape=mode==='cowl'&&y>.08?.021*s*s:mode==='cover'?.018*Math.abs(s):0;
    points.push(s*w*(1+fold),y+hem+drape,c*d*(1+fold)+back);
    const border=near===0?edge:near===1?lining:dye;
    color.setHex(accent??(mode==='cover'?dye:border));
    color.multiplyScalar(1.02+2.14*fold+.26*Math.sin(3*a+.31));
    colors.push(color.r,color.g,color.b);
    if(row&&j){
     const i=points.length/3-1;
     index.push(i-n-2,i-1,i,i-n-2,i,i-n-1);
    }
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(index);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,material);mesh.name=name;parent.add(mesh);
 }
 cut('墨氅',actor.upper,[
  [-.78,.418,.38,.43,-.116,lining],[-.761,.415,.374,.424,-.113,edge],
  [-.742,.41,.373,.42,-.113],[-.61,.38,.328,.41,-.094],[-.36,.338,.298,.38,-.076],
  [.01,.327,.253,.32,-.061],[.28,.345,.223,.25,-.05],[.437,.325,.202,.213,-.041],
  [.515,.299,.164,.22,-.011,lining],[.53,.285,.163,.22,-.013,edge],
  [.546,.257,.153,.22,-.013,lining],[.604,.148,.135,.25,-.014]
 ],ink,'cloak');
 cut('绀巾',actor.head,[
  [-.199,.195,.189,.34,-.026],[-.116,.161,.182,.51,-.018],[-.054,.153,.17,.604,-.017],
  [.025,.157,.168,.601,-.016],[.083,.155,.17,.404,-.015],[.105,.151,.177,.172,-.012],
  [.113,.149,.181,.001,-.014,lining],[.12,.15,.178,.001,-.015,edge],
  [.13,.15,.176,.001,-.018],[.179,.132,.145,.001,-.026],[.227,.086,.095,.001,-.033],
  [.253,.002,.002,.001,-.028]
 ],ink,'cowl');
 cut('覆面',actor.head,[
  [-.14,.14,.145,1.24,.022],[-.069,.143,.123,1.23,.019],
  [-.032,.143,.119,1.24,.008],[-.02,.143,.12,1.24,.011,lining],
  [-.012,.142,.12,1.23,.013]
 ],veil,'cover');
 const clasp=new T.Mesh(new T.OctahedronGeometry(.041),new T.MeshStandardMaterial({
  color:0x807991,metalness:.53,roughness:.47
 }));
 clasp.position.set(0,.504,.161);clasp.scale.set(.83,1.26,.42);
 actor.upper.add(clasp);
}
