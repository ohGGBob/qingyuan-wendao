import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s}=T.MathUtils;
const PI=Math.PI;

// A different pouch in a different scene. The plum black pouch taken
// at the pass stays with the player off-camera. This old ochre satchel
// has neither the jade tie nor the outline of that one.
function oatPouch(){
 const geo:T.BufferGeometry[]=[];
 function add(o:T.BufferGeometry,color:number){
  const g=o.index?o.toNonIndexed():o;
  if(g!==o)o.dispose();
  const xyz=g.getAttribute('position'),c=new T.Color(color);
  const dye=new T.Float32BufferAttribute(new Float32Array(xyz.count*3),3);
  for(let i=0;i<xyz.count;i++)dye.setXYZ(i,c.r,c.g,c.b);
  g.setAttribute('color',dye);
  g.deleteAttribute('uv');geo.push(g);
 }
 const section=[[0,-.135],[.038,-.13],[.062,-.11],[.079,-.07],[.073,-.038],
  [.059,-.017],[.044,.003],[.051,.032],[.065,.063],[.056,.059],[.036,.012],[.028,-.016]];
 const pot=new T.LatheGeometry(section.map(([x,y])=>new T.Vector2(x,y)),40);
 const pos=pot.getAttribute('position');
 for(let j=0;j<pos.count;j++){
  const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j),a=Math.atan2(x,z);
  const fold=1+.068*Math.sin(7*a+8*y)+.024*Math.sin(14*a-19*y);
  pos.setXYZ(j,x*fold,y+.005*Math.sin(a*5)*s(y,.016,.058),z*fold*.85);
 }
 pot.computeVertexNormals();add(pot,0x936745);
 add(new T.CircleGeometry(.039,18).rotateX(-PI/2).translate(0,-.015,0),0x291711);
 for(const [h,r] of [[-.010,.052],[-.003,.050],[.006,.049],[.059,.064]]){
  add(new T.TorusGeometry(r,.0037,5,26).rotateX(PI*.5).scale(1,1,.86).translate(0,h,0),0xe2c59b);
 }
 const mesh=mergeGeometries(geo);
 for(const g of geo)g.dispose();
 return new T.Mesh(mesh,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.91}));
}

// A small column of mist-light with split filament edges. The same shader
// is used for the spill, the green flight and the white doorway, never
// for the real silver wall, which remains completely rigid on contact.
export function shimmer(parent:T.Object3D,tint:number,w:number,h:number,name:string){
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,forceSinglePass:true,side:T.DoubleSide,
  uniforms:{tint:{value:new T.Color(tint)},time:{value:0},amount:{value:0}},
  vertexShader:`
   varying vec2 q;
   void main(){
    vec4 base=modelViewMatrix*vec4(0.,0.,0.,1.);
    base.xy+=position.xy;
    base.z+=.09;
    q=uv*2.-1.;
    gl_Position=projectionMatrix*base;
   }`,
  fragmentShader:`
   varying vec2 q;
   uniform float time,amount;
   uniform vec3 tint;
   void main(){
    float y=q.y,x=q.x;
    float curve=sin(7.*y+time+.49*sin(13.*y-time));
    float edge=abs(x+.074*curve);
    float rim=1.-smoothstep(.0,.14,abs(edge-.31-.19*cos(8.*y+time)));
    float slivers=smoothstep(.24,1.,sin(x*73.+curve*5.-3.*y));
    float a=length(vec2(edge,y*.93));
    float veil=1.-smoothstep(.05,.92,a);
    float core=(1.-smoothstep(.02,.34,edge))*veil;
    vec3 c=mix(tint,vec3(1.),.53*core+.29*rim);
    float alpha=amount*veil*(.47+.4*slivers+.9*core+.5*rim)*(1.-smoothstep(.87,1.,abs(y)));
    gl_FragColor=vec4(c,clamp(alpha,0.,1.));
   }`
 });
 const plane=new T.Mesh(new T.PlaneGeometry(w,h),mat);
 plane.name=name;plane.frustumCulled=false;plane.visible=false;plane.renderOrder=17;
 parent.add(plane);
 return {
  show(point:T.Vector3,t:number,amount:number){
   plane.visible=amount>.001;
   if(!plane.visible)return;
   plane.position.copy(point);mat.uniforms.time.value=t;mat.uniforms.amount.value=amount;
  },
  get live(){return plane.visible},
 };
}

export class HuanglongDecoyProps {
 readonly root=new T.Group();
 readonly satchel=oatPouch();
 readonly rim=v();
 private readonly plume;
 private readonly trinkets:T.Mesh[]=[];
 private readonly ash=v();
 // Final contact heights include the raised summit paving and inlaid
 // bronze. Rotate around the world vertical *after* flattening the rings.
 private readonly destinations=[
  v(-.11,24.059,18.55),v(.29,24.071,18.22),v(.01,24.11,18.31),
  v(.56,24.056,18.26),v(.10,24.056,18.66),v(-.21,24.096,18.06),
  v(.48,24.087,18.68),v(.22,24.096,17.94),
 ];
 constructor(parent:T.Group,private reduced:boolean){
  this.root.name='疑袋 · 零物';
  parent.add(this.root);this.satchel.name='殿中旧囊';
  this.root.add(this.satchel);
  this.plume=shimmer(this.root,0xc3ecff,.91,1.74,'白霞散落');
  const brass=new T.MeshStandardMaterial({color:0x9b7444,roughness:.78,metalness:.19});
  const ash=new T.MeshStandardMaterial({color:0x6e6e75,roughness:.88,metalness:.11});
  const gray=new T.MeshStandardMaterial({color:0x87a9a3,roughness:.66});
  for(let i=0;i<this.destinations.length;i++){
   const ring=i<2;
   const geo=ring?new T.TorusGeometry(.113,.017+.004*i,6,23):
    i===2?new T.CylinderGeometry(.044,.084,.10,9):
    i===3?new T.SphereGeometry(.081,11,6).scale(1,.54,1):
    new T.OctahedronGeometry(.062).scale(1.3,.7,.82);
   const item=new T.Mesh(geo,i>=4?gray:i%2?ash:brass);
   item.name=i>=4?'下品灵石':'粗陋法器';item.visible=false;
   this.trinkets.push(item);this.root.add(item);
  }
 }
 update(t:number,grip:T.Vector3){
  const tilt=s(t,.36,1.06);
  const roll=.19*Math.sin(18*t)*s(t,.73,.97)*(1-s(t,1.64,1.95));
  this.satchel.rotation.set(-.05-Math.PI*tilt,0,.05+roll);
  this.satchel.position.set(-.029,0,.048).applyQuaternion(this.satchel.quaternion).add(grip);
  this.satchel.visible=t<3;
  this.rim.set(0,.067,0).applyQuaternion(this.satchel.quaternion).add(this.satchel.position);
  const light=s(t,.84,1.06)*(1-s(t,1.55,2.23));
  this.ash.copy(this.rim);this.ash.y-=.46;this.ash.z-=.17;
  this.plume.show(this.ash,this.reduced?.32:t*9,light);
  for(let i=0;i<this.trinkets.length;i++){
   const item=this.trinkets[i],start=1+.07*i;
   const fall=T.MathUtils.clamp((t-start)/.54,0,1),bump=T.MathUtils.clamp((t-start-.54)/.28,0,1);
   item.visible=fall>0;
   if(!item.visible)continue;
   item.position.copy(this.rim).lerp(this.destinations[i],fall);
   item.position.y+=.24*Math.sin(PI*fall)+.058*Math.sin(PI*bump)*(1-bump);
   item.rotation.set((i<2?PI/2:.12)+2.7*(1-fall),i*2.34,.38*(1-fall),'YXZ');
  }
 }
 get lit(){return this.plume.live}
 get scattered(){return this.trinkets.every((m,i)=>m.visible&&m.position.distanceToSquared(this.destinations[i])<.000001)}
}
