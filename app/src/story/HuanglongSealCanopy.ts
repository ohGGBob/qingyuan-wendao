import * as T from 'three';
import {firstRush} from './HuanglongSealFlow';

const {smootherstep:s,lerp,clamp}=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const UP=v(0,1,0);
export const canopyGlimmer=2.43;
export const canopyShown=2.54;
export const canopyBreath=2.65;
export const canopyImpact=2.80;
const holdUntil=2.91;
export function canopyPitch(t:number){return s(t,2.53,2.72)*(1-s(t,2.87,3.11))}
function altitude(t:number){
 // The actual chart pauses briefly on the outer strike, then descends.
 // This is NOT the later two steerable wards and cannot turn back the diagram.
 return t<holdUntil?lerp(61.65,58.82,s(t,canopyShown,canopyImpact)):lerp(58.82,55.91,s(t,holdUntil,firstRush));
}

function glyphs(){
 const pos:number[]=[],colour:number[]=[];
 const gold=new T.Color(0xffe4a8),blue=new T.Color(0x89eaff),edge=new T.Color(0xc8fcff);
 function quad(ax:number,az:number,bx:number,bz:number,halfWidth:number,c:T.Color){
  const L=Math.hypot(bx-ax,bz-az),dx=halfWidth*(bz-az)/L,dz=halfWidth*(ax-bx)/L;
  pos.push(ax+dx,.017,az+dz,ax-dx,.017,az-dz,bx+dx,.017,bz+dz,
   bx+dx,.017,bz+dz,ax-dx,.017,az-dz,bx-dx,.017,bz-dz);
  for(let i=0;i<6;i++)colour.push(c.r,c.g,c.b);
 }
 const point=(r:number,i:number,n:number)=>[r*Math.cos(i*2*Math.PI/n),r*Math.sin(i*2*Math.PI/n)] as const;
 const line=(a:readonly [number,number],b:readonly [number,number],w:number,c:T.Color)=>quad(...a,...b,w,c);
 for(const [r,n,w,c] of [[.974,8,.013,gold],[.894,8,.006,edge],[.784,8,.004,blue],
   [.395,32,.004,blue],[.347,32,.008,gold],[.209,24,.006,edge]] as const){
  for(let i=0;i<n;i++)line(point(r,i,n),point(r,i+1,n),w,c);
 }
 for(let i=0;i<8;i++){
  const a=(i+.5)*Math.PI/4,c=Math.cos(a),z=Math.sin(a);
  line(point(.422,i,8),point(.830,i,8),.004,blue);
  for(let j=0;j<3;j++){
   const r=.536+.076*j;
   const changed=(i&(1<<j))!==0;
   const hatch=(a:number,b:number)=>quad(c*r-z*a,z*r+c*a,c*r-z*b,z*r+c*b,.011,gold);
   if(changed){hatch(-.112,-.028);hatch(.028,.112)}else hatch(-.112,.112);
  }
 }
 line([-.17,0],[.17,0],.013,gold);line([0,-.146],[0,.146],.007,gold);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colour,3));
 return g;
}
const paper=(colour:number,extra:Partial<T.MeshBasicMaterialParameters>={})=>
 new T.MeshBasicMaterial({color:colour,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
  forceSinglePass:true,...extra});

export class HuanglongSealCanopy {
 readonly root=new T.Group();
 readonly diagram=new T.Group();
 readonly surface=new T.Mesh(new T.CircleGeometry(1,8).rotateX(-Math.PI/2),paper(0x315764));
 readonly ink=new T.Mesh(glyphs(),paper(0xffffff,{vertexColors:true}));
 readonly glimmers=new T.InstancedMesh(new T.CylinderGeometry(.018,.045,1,5,1,true),
  paper(0xffffff,{blending:T.AdditiveBlending}),5);
 readonly beam=new T.Mesh(new T.CylinderGeometry(.144,.237,1,10,1,true),paper(0xff3613));
 readonly core=new T.Mesh(this.beam.geometry,paper(0xffcf83,{blending:T.AdditiveBlending}));
 readonly flare=new T.Mesh(new T.RingGeometry(.68,1,36).rotateX(-Math.PI/2),paper(0xffdd9a));
 readonly impact=v();
 private readonly tip=v();
 private readonly direction=v();
 private readonly mark=new T.Object3D();
 constructor(parent:T.Group,private reduced:boolean){
  this.root.name='730 · 五色霞光落图';this.diagram.name='太玄八卦图 · 卦面';
  this.surface.name='太玄八卦图 · 古绢';this.ink.name='太玄八卦图 · 卦纹';
  this.glimmers.name='五色 · 先落霞丝';this.glimmers.frustumCulled=false;
  this.beam.name='巨蛟 · 首次仰吐赤芒';this.flare.name='赤芒 · 触图';
  this.surface.renderOrder=5;this.ink.renderOrder=7;this.glimmers.renderOrder=5;
  this.beam.renderOrder=6;this.core.renderOrder=6;this.flare.renderOrder=8;
  [0xffdcac,0x92ffe7,0x9dd9ff,0xdbc3ff,0xffb3c9].forEach((colour,i)=>this.glimmers.setColorAt(i,new T.Color(colour)));
  this.diagram.add(this.surface,this.ink);
  this.root.add(this.diagram,this.glimmers,this.beam,this.core,this.flare);
  this.root.visible=false;parent.add(this.root);
 }
 hide(){this.root.visible=this.diagram.visible=this.glimmers.visible=this.beam.visible=this.core.visible=this.flare.visible=false}
 update(t:number,mouth:T.Vector3,fromScroll:boolean,tear:number,ward:number){
  const rooted=fromScroll&&Number.isFinite(t)&&t>=canopyGlimmer&&tear<.93;
  if(!rooted){this.hide();return}
  this.root.visible=true;
  const silhouette=s(t,canopyShown,canopyShown+.14),shrink=s(t,holdUntil,firstRush);
  const rimX=lerp(5.75,5.43,shrink),rimZ=lerp(3.72,3.40,shrink);
  this.diagram.position.set(5,altitude(t),-30);
  this.diagram.scale.set(rimX,1,rimZ);
  this.diagram.rotation.y=(this.reduced?.012:.072)*Math.min(2.5,t-canopyShown);
  this.diagram.visible=silhouette>.001;
  this.surface.material.opacity=(.62-.27*shrink+.08*ward)*silhouette*(1-tear);
  this.ink.material.opacity=.94*silhouette*(1-tear*.85);
  const curtain=s(t,canopyGlimmer,canopyShown+.11)*(1-s(t,canopyImpact,firstRush-.03));
  this.glimmers.visible=curtain>.001;this.glimmers.material.opacity=.83*curtain;
  if(this.glimmers.visible){
   for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5;
    const bottom=61.85-2.9*s(t,canopyGlimmer,canopyImpact)+.25*Math.sin(i);
    const len=1.0+(i%3)*.45+.55*curtain;
    this.mark.position.set(5+Math.cos(a)*3.45,bottom+.5*len,-30+Math.sin(a)*2.19);
    this.mark.scale.set(1,len,1);this.mark.updateMatrix();
    this.glimmers.setMatrixAt(i,this.mark.matrix);
   }
   this.glimmers.instanceMatrix.needsUpdate=true;
  }
  // The thin red strike starts at the drake's animated jaw and ends at the
  // same real world point underneath the diagram used for the contact halo.
  const ray=s(t,canopyBreath,canopyImpact),cool=1-s(t,canopyImpact+.024,holdUntil+.027);
  const energy=ray*cool;
  this.beam.visible=this.core.visible=this.flare.visible=false;
  if(!Number.isFinite(mouth.x+mouth.y+mouth.z))return;
  this.impact.set(clamp(mouth.x+.67,2.03,7.9),this.diagram.position.y-.028,clamp(mouth.z-.21,-31.48,-28.41));
  this.tip.copy(mouth).lerp(this.impact,ray);
  this.direction.copy(this.tip).sub(mouth);
  const length=this.direction.length();
  this.beam.visible=this.core.visible=energy>.008&&length>.025;
  if(this.beam.visible){
   this.beam.position.copy(mouth).lerp(this.tip,.5);
   this.beam.quaternion.setFromUnitVectors(UP,this.direction.normalize());
   this.beam.scale.set(1,length,1);
   this.core.position.copy(this.beam.position);this.core.quaternion.copy(this.beam.quaternion);
   this.core.scale.set(.42,length,.42);
   this.beam.material.opacity=.75*energy;this.core.material.opacity=.88*energy;
  }
  const pulse=s(t,canopyImpact-.001,canopyImpact+.035)*(1-s(t,canopyImpact+.098,firstRush-.016));
  this.flare.visible=this.diagram.visible&&pulse>.003;
  if(this.flare.visible){
   this.flare.position.copy(this.impact);
   this.flare.scale.setScalar(.24+1.06*s(t,canopyImpact,firstRush));
   this.flare.material.opacity=.88*pulse;
  }
 }
 dispose(){
  this.hide();this.root.removeFromParent();this.glimmers.dispose();
  for(const mesh of [this.surface,this.ink,this.glimmers,this.beam,this.flare])mesh.geometry.dispose();
  for(const mesh of [this.surface,this.ink,this.glimmers,this.beam,this.core,this.flare])mesh.material.dispose();
 }
}
