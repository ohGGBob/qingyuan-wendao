import * as T from 'three';
import {StoneBatch,type Point} from './HuanglongGeometry';

type Ring=[z:number,y:number,width:number,height:number,x?:number];
type Pin=[x:number,y:number,z:number,width:number,depth:number];
type Colorer=(u:number,v:number,i:number,j:number)=>number;

const {sin,cos,PI,abs}=Math,tau=2*PI;
const ramp=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b);
const skin=0x3b4549,pad=0x30373b,crease=0x313b40,lighter=0x596568,hoof=0x272e32;
const inner=0x3d4145,horn=0x6384a6;

// Volumes are indexed and remain physically opaque; the seated actor is
// posed by the adjacent scene. This mesh is never an actor or a target.
class BeastHull {
 private readonly p:number[]=[];
 private readonly c:number[]=[];
 private readonly ix:number[]=[];
 private readonly dye=new T.Color();
 get vertices(){return this.p.length/3}
 private vertex(p:Point,col:number,light:number){
  const k=this.p.length/3;
  this.dye.setHex(col).multiplyScalar(light);
  this.p.push(...p);this.c.push(this.dye.r,this.dye.g,this.dye.b);
  return k;
 }
 private ringColumn(n:number,count:number,point:(i:number,t:number)=>Point,light:(u:number,v:number,i:number,j:number)=>number,
   dye:Colorer,up:boolean){
  const start=this.p.length/3;
  for(let i=0;i<count;i++)for(let j=0;j<n;j++){
   const t=j*tau/n,u=sin(t),v=cos(t);
   const k=this.vertex(point(i,t),dye(u,v,i,j),light(u,v,i,j));
   if(!i)continue;
   const b=j?k-1:k+n-1;
   if(up)this.ix.push(b-n,b,k-n,k-n,b,k);
   else this.ix.push(b-n,k-n,b,k-n,k,b);
  }
  const last=start+n*(count-1);
  for(let j=1;j<n-1;j++){
   if(up)this.ix.push(start,start+j,start+j+1,last,last+j+1,last+j);
   else this.ix.push(start,start+j+1,start+j,last,last+j,last+j+1);
  }
 }
 length(n:number,rows:Ring[],col:number,style=0){
  const tint=(u:number,v:number,i:number,j:number)=>{
   if(style===1&&v<-.38)return pad;
   if(style===2&&v>.51&&i>0&&i<rows.length-2)return lighter;
   if(style===3&&i===0)return crease;
   if(style===4&&i===0)return 0x455a6a;
   if(style===4&&v>.48)return 0x819bb4;
   return col;
  };
  this.ringColumn(n,rows.length,(i,t)=>{
   const [z,y,w,h,x=0]=rows[i],u=sin(t),v=cos(t);
   // The armor-like folds rely on a continuous neck and hide on the belly.
   const cloth=style===1?1+.022*cos(4*t+i*.64):1;
   const y1=y+h*v-(style===3?.08*abs(u):0);
   return [x+u*w*cloth,y1,z];
  },(u,v,i,j)=>.74+.37*ramp(-.7,.91,v)+.076*sin(1.98*i+.8*j),tint,true);
 }
 vertical(n:number,rows:Pin[],col:number,foot=false){
  this.ringColumn(n,rows.length,(i,t)=>{
   const [x,y,z,rx,rz]=rows[i];return [x+rx*sin(t),y,z+rz*cos(t)];
  },(u,v,i,j)=>.76+.22*ramp(-.22,.93,v)+.05*sin(1.3*i+j),
  (_u,_v,i)=>foot&&i<2?hoof:col,false);
 }
 plate(a:Point,b:Point,c:Point,d:Point,col:number,bri=1){
  const i=this.vertex(a,col,bri*.86);
  this.vertex(b,col,bri*.79);this.vertex(c,col,bri);this.vertex(d,col,bri*.73);
  this.ix.push(i,i+1,i+2,i,i+2,i+3);
 }
 mesh(parent:T.Group,material:T.Material){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
  g.setIndex(this.ix);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const m=new T.Mesh(g,material);m.name='阵外 · 巨犀轮廓';
  m.raycast=()=>{};parent.add(m);return m;
 }
}

export const WAR_BEAST_TOP=4.71;
export type WarBeastLimb=Readonly<{start:number;end:number;side:-1|1;fore:boolean}>;
export function warBeast(parent:T.Group,compact:boolean,material:T.Material,limbs?:WarBeastLimb[]){
 const b=new BeastHull(),n=compact?12:20,r=compact?8:12;
 b.length(n,[[-4.39,2.43,.27,.32],[-4.13,2.51,1.05,1.03],[-3.47,2.55,1.57,1.37],
  [-2.72,2.51,1.91,1.43],[-1.51,2.39,2.06,1.47],[-.37,2.51,2.11,1.68],
  [.64,2.78,2.03,1.83],[1.54,2.86,1.91,1.89],[2.17,2.81,1.78,1.74],[2.78,2.65,1.42,1.35],
  [3.35,2.57,1.17,1.09]],skin,1);
 // Just two skin folds bog down the shoulders, not hard-edged metal armor.
 for(const [z,w,y,h] of [[1.33,1.96,2.86,1.88],[2.12,1.80,2.82,1.75]]){
  b.length(n,[[z-.15,y,w*.997,h*.998],[z,y+.01,w*1.015,h*1.016],
   [z+.13,y,w*.981,h*.988]],crease,3);
 }
 b.length(n,[[2.66,2.69,1.08,.79],[3.09,2.73,1.28,1.04],[3.62,2.59,1.35,1.12],
  [4.14,2.34,1.20,1.01],[4.64,1.97,1.10,.74],[5.05,1.87,.94,.62],[5.34,1.88,.77,.51],[5.46,1.88,.53,.35]],skin,2);
 b.length(r,[[3.30,1.56,1.01,.38],[4.34,1.49,1.07,.36],[4.96,1.47,.94,.28],[5.41,1.50,.59,.196]],pad,2);
 b.length(r,[[4.51,2.61,.54,.30],[4.73,2.60,.50,.34],[4.89,2.58,.42,.288]],crease,3);
 // The only horn: cool stone-blue, with no gold ring and no hostile eye light.
 b.vertical(r,[[0,2.64,4.80,.51,.50],[0,3.00,4.84,.46,.39],
  [.03,3.39,5.02,.34,.29],[.04,3.80,5.24,.22,.22],[.05,4.15,5.37,.14,.135],
  [.04,4.48,5.39,.078,.076],[.023,WAR_BEAST_TOP,5.33,.014,.015]],horn);
 for(const s of [-1,1]){
  // Brow grows out of the skull. Eyes are dark/read only from this angle.
  const x=1.16*s;
  b.length(r,[[3.37,2.54,.16,.20,x],[3.63,2.75,.22,.197,1.10*s],[3.93,2.58,.15,.163,1.09*s]],crease);
  b.plate([1.21*s,2.57,3.68],[1.27*s,2.53,3.83],[1.25*s,2.65,3.89],[1.263*s,2.67,3.69],inner,.63);
  b.plate([.63*s,1.95,5.37],[.79*s,1.96,5.26],[.89*s,1.86,5.25],[.72*s,1.82,5.39],pad,.61);
  b.vertical(r,[[1.02*s,3.34,3.14,.227,.24],[1.26*s,3.78,3.04,.34,.205],
   [1.48*s,4.08,2.87,.28,.16],[1.56*s,4.28,2.77,.127,.091],[1.53*s,4.34,2.76,.022,.027]],skin);
  b.plate([1.24*s,3.76,3.23],[1.07*s,3.64,3.21],[1.55*s,4.18,2.91],[1.675*s,4.02,2.98],inner);
  for(const fore of [true,false]){
   const start=b.vertices;
   const bX=(fore?1.41:1.51)*s,fz=fore?1.98:-2.95;
   const shift=fore?s*.22:-s*.26;
   b.vertical(r,[[bX+.17*s,.04,fz+shift-.29,.61,.62],[bX+.18*s,.28,fz+shift-.30,.638,.62],
    [bX+.14*s,.42,fz+shift-.41,.51,.44],[bX+.084*s,.76,fz+shift-.49,.46,.412],
    [bX,1.18,fz+shift-.45,.49,.484],[bX-.04*s,1.47,fz+shift-.49,.63,.722],
    [bX-.22*s,2.09,fz+shift-.12,.79,.922],[bX-.34*s,2.72,fz+shift+.16,.696,.80]],skin,true);
   // Hooves stay part of the silhouette, with very subdued fore-edge notches.
   if(!compact)for(const offset of [-.29,0,.29]){
    const a=bX+.18*s+offset,w=.132,z=fz+shift+.255;
    b.plate([a-w,.079,z],[a+w,.079,z],[a+w,.232,z-.034],[a-w,.232,z-.034],crease,.73);
   }
   limbs?.push({start,end:b.vertices,side:s as -1|1,fore});
  }
 }
 b.length(r,[[-5.27,.86,.10,.22,.60],[-5.19,1.02,.16,.23,.55],[-5.02,1.32,.144,.19,.42],
  [-4.87,1.78,.135,.14,.31],[-4.57,2.35,.185,.21,.14],[-4.17,2.82,.22,.21,.08]],pad);
 return b.mesh(parent,material);
}

const frame=0x48312b,edge=0x704735,rim=0x81543d,skinHead=0xad8358,hideHead=0x86674c,iron=0x5c554d;
export function warDrum(parent:T.Group,compact:boolean,material:T.Material){
 const b=new StoneBatch(),n=compact?18:28;
 const y=2.59,axis=new T.Vector3(.16,.29,1).normalize();
 const u=new T.Vector3(1,0,0).addScaledVector(axis,-axis.x).normalize(),v=new T.Vector3().crossVectors(axis,u);
 const p=(i:number,r:number,z:number):Point=>new T.Vector3(0,y,0)
  .addScaledVector(axis,z).addScaledVector(u,r*cos(i*tau/n)).addScaledVector(v,r*sin(i*tau/n)).toArray();
 const shell:[number,number,number][]=[[-.79,1.385,edge],[-.66,1.435,rim],[-.32,1.50,frame],
  [.35,1.48,frame],[.64,1.426,edge],[.79,1.42,rim],[.86,1.342,iron]];
 for(let j=0;j<n;j++){
  for(let i=1;i<shell.length;i++){
   const [z0,a,k]=shell[i-1], [z1,d,h]=shell[i];
   b.quad(p(j,a,z0),p(j+1,a,z0),p(j+1,d,z1),p(j,d,z1),h||k,j%2?.71:.82,1.11);
  }
  b.quad(p(j,1.344,.858),p(j+1,1.344,.858),p(j+1,1.161,.872),p(j,1.161,.872),hideHead,1.0,.87);
  b.tri(p(j,1.163,.873),p(j+1,1.163,.873),p(0,0,.887),skinHead,.87,.94,1.12);
  b.tri(p(j+1,1.385,-.79),p(j,1.385,-.79),p(0,0,-.797),hideHead);
  if(j%2===0){
   // The stretched skin is pinned along the frame, not floating around it.
   const a=p(j,1.425,.73),z=p(j,1.348,.876);
   b.beam(a,z,.046,iron,.050,5);
   const q=p(j,1.40,-.73),t=p(j,1.50,0);
   b.beam(z,t,.030,rim,.042,4);b.beam(t,q,.042,rim,.031,4);
  }
 }
 for(const s of [-1,1]){
  const x=s*1.30;
  b.box(x,.13,0,.38,.27,2.94,frame);
  b.beam([x,.19,-1.22],[x*.90,1.83,.46],.16,edge,.142,5);
  b.beam([x,.19,1.24],[x*.88,1.80,-.59],.161,frame,.116,5);
  b.box(x*.88,1.72,-.06,.35,.24,1.43,frame);
  b.box(x,1.03,-.39,.141,.17,.16,iron);
  b.beam([x,.30,.82],[x,.30,-.99],.079,rim,.077,5);
 }
 b.box(0,1.65,0,2.68,.27,.49,edge);
 const mesh=b.finish(parent,'阵外 · 独立鼓架与皮面',material);
 mesh.receiveShadow=false;mesh.raycast=()=>{};return mesh;
}
