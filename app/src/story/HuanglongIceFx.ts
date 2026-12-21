import * as T from 'three';
import {iceAt} from './HuanglongIceRules';
const v=()=>new T.Vector3();
const s=T.MathUtils.smootherstep;

function brush(compact:boolean){
 const strips=compact?5:8,sections=compact?22:34;
 const pos:number[]=[],ids:number[]=[];
 for(let kind=0;kind<4;kind++)for(let k=0;k<strips;k++){
  for(let j=0;j<=sections;j++){
   const i=pos.length/3,t=j/sections;
   pos.push(t,-1,k,t,1,k);ids.push(kind,kind);
  }
 }
 const idx:number[]=[];
 for(let i=0;i<pos.length/3;i+=2)if(i%(2*(sections+1)))idx.push(i-2,i-1,i,i-1,i+1,i);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('cue',new T.Float32BufferAttribute(ids,1));g.setIndex(idx);
 return g;
}
const vert=/* glsl */`
attribute float cue;
uniform vec3 mouth,tail,cold,hot,hit,heart;
uniform vec4 phase;
uniform vec4 amount;
uniform float reduced,arcTime;
varying vec4 ink;
const float PI=3.14159265;
void main(){
 float u=position.x,i=position.z,a=2.3999632*i;
 vec3 p;
 float width,weight;
 if(cue<.5){
  float t=u*phase.x;
  p=mix(mouth,tail,t);
  float turn=a+t*4.15+(1.-reduced)*phase.x*3.;
  p.xy+=vec2(cos(turn),sin(turn))*(.031+.14*t)*t;
  p.y+=.11*sin(PI*t);
  width=(.037+.051*t)*(.21+.79*sin(PI*u));
  weight=amount.x;
 }else if(cue<1.5){
  vec3 end=mix(cold,hit,.74)+vec3(.105*cos(a),.305+.082*sin(a),.102*sin(a));
  p=mix(cold,end,u);
  p.xz+=vec2(cos(a+u*4.1),sin(a+u*4.1))*.105*sin(PI*u);
  width=.082*pow(1.-u,1.14)*(.72+.28*cos(a));
  weight=amount.y;
 }else if(cue<2.5){
  float t=u*phase.y;
  p=mix(hot,hit,t);
  if(reduced>.5){
   // Keep one readable main stroke and at most two static filaments.
   // The original envelope still gates the cast and all three strands.
   width=(i<.5?.049:.012)*(.70+.30*sin(PI*u));
   weight=amount.z*(i<.5?1.:i<2.5?.40:0.);
  }else{
   float j=sin(PI*t)*(.045+.012*i);
   float f=sin(47.12*t+3.17*i+(1.-reduced)*31.*arcTime)+.42*sin(81.5*t-2.5*i);
   p.xy+=j*f*vec2(cos(a),sin(a));
   p.y+=.072*sin(PI*t);
   width=(i<.5?.035:.009)*(.53+.47*sin(PI*u));
   weight=amount.z*(i<.5?1.:.58);
  }
 }else{
  float ang=2.*PI*u;
  float r=phase.w;
  vec3 c=vec3(r*cos(ang),r*sin(ang),.075*sin(8.*ang+a));
  float A=1.23*sin(a),B=.623*a;
  c.yz=mat2(cos(A),-sin(A),sin(A),cos(A))*c.yz;
  c.xz=mat2(cos(B),-sin(B),sin(B),cos(B))*c.xz;
  p=heart+c; width=.018*(.73+.27*cos(5.*ang+a));weight=amount.w;
 }
 vec4 eye=modelViewMatrix*vec4(p,1.);
 vec3 tangent=cue<.5?tail-mouth:cue<1.5?vec3(.13,1.,.21):cue<2.5?hit-hot:vec3(-sin(u*2.*PI),cos(u*2.*PI),.32);
 vec2 a2=(mat3(modelViewMatrix)*tangent).xy;
 vec2 side=vec2(-a2.y,a2.x)*inversesqrt(max(.00001,dot(a2,a2)));
 if(cue>1.5&&cue<2.5&&reduced>.5){
  float t=u*phase.y,bow=max(0.,sin(PI*t));
  // Bow only the route between the anchors around the frozen shell.
  // Both ends stay attached; use ordinary depth testing even at contact.
  float fan=i<.5?0.:i<1.5?.054:-.054;
  float zig=.041*sin(31.4159265*t+.71*i)+.016*sin(50.2654824*t+1.31*i)+fan;
  eye.xy+=side*(bow*zig);
  eye.y+=.13*bow;
  eye.z+=.36*bow;
 }
 eye.xy+=side*(position.y*width);
 ink=vec4(u,position.y,cue,weight);
 gl_Position=projectionMatrix*eye;
}`;
const frag=/* glsl */`
varying vec4 ink;
uniform vec4 phase;
uniform float reduced;
void main(){
 float y=abs(ink.y),t=ink.x,k=ink.z;
 float fine=1.-smoothstep(.07,.27,y);
 float soft=1.-smoothstep(.08,1.,y);
 float taper=smoothstep(.0,.18,t)*(1.-smoothstep(.73,1.,t));
 vec3 c;
 float f,alphaCap=.89;
 if(k<.5){
  c=mix(vec3(.031,.019,.059),vec3(.20,.088,.31),fine);
  c=mix(c,vec3(.38,.73,.94),phase.z*.99);
  f=(.52*soft+.38*fine)*(.34+.66*taper);
 }else if(k<1.5){
  c=mix(vec3(.055,.29,.73),vec3(.56,.88,1.17),fine);
  f=(.45*soft+.58*fine)*(.59+.41*taper);
 }else if(reduced>.5){
  // Amber edge against white ice, a pale core against the dark ground.
  // No additive glow, screen flash, or enlargement of the capture net.
  float line=1.-smoothstep(.46,.84,y);
  float core=1.-smoothstep(.17,.43,y);
  c=mix(vec3(.31,.139,.032),vec3(.92,.58,.17),line);
  c=mix(c,vec3(.99,.86,.51),.92*core);
  f=(.27*soft+.52*line+.66*core)*(k<2.5?1.:.87);
  alphaCap=k<2.5?.83:.70;
 }else{
  c=mix(vec3(.62,.244,.023),vec3(1.28,.95,.49),fine);
  f=.43*soft+.73*fine;
 }
 gl_FragColor=vec4(c,min(alphaCap,f*ink.w));
}`;

export class HuanglongIceFx{
 readonly root=new T.Group();
 private readonly mesh;
 private readonly chips;
 private readonly core;
 private readonly tmp=new T.Object3D();
 private readonly matrix=new T.Matrix4();
 arcAt=0;
 iceAt=0;
 wrapped=false;
 captured=false;
 constructor(parent:T.Group,private readonly reduced:boolean,compact:boolean){
  this.root.name='附灵蛇怪 · 乾蓝冰焰与辟邪神雷';
  parent.add(this.root);
  const uniforms={
   mouth:{value:v()},tail:{value:v()},cold:{value:v()},hot:{value:v()},
   hit:{value:v()},heart:{value:v()},phase:{value:new T.Vector4()},amount:{value:new T.Vector4()},
   arcTime:{value:0},reduced:{value:reduced?1:0}
  };
  const m=new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:frag,side:T.DoubleSide,
   depthTest:true,depthWrite:false,transparent:true,forceSinglePass:true,toneMapped:false});
  this.mesh=new T.Mesh(brush(compact),m);this.mesh.frustumCulled=false;this.mesh.renderOrder=26;
  this.mesh.name='紫墨毒丝 · 蓝焰 · 金弧';
  this.chips=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
   new T.MeshStandardMaterial({vertexColors:false,color:0xbde8ff,emissive:0x265072,metalness:.12,roughness:.34}),compact?21:34);
  this.chips.name='破冰 · 有棱碎片';
  this.chips.instanceMatrix.setUsage(T.DynamicDrawUsage);this.chips.frustumCulled=false;
  this.core=new T.Mesh(new T.IcosahedronGeometry(1,1),
   new T.MeshBasicMaterial({color:0x322645,toneMapped:false}));
  this.core.name='被困元婴 · 暗影';this.core.renderOrder=25;
  this.root.add(this.mesh,this.chips,this.core);
  this.root.visible=false;
 }
 update(t:number,arc:number,mouth:T.Vector3,nape:T.Vector3,cold:T.Vector3,hot:T.Vector3,frost:number){
  const {mesh,chips,core,tmp}=this,u=mesh.material.uniforms,m=this.reduced?.54:1;
  const venom=s(t,iceAt.spit,iceAt.spit+.43);
  const capped=venom*(1-s(arc,.38,.69));
  const glow=s(t,2.85,3.12)*(1-s(arc,.19,.70));
  this.arcAt=s(arc,.085,.29);
  this.iceAt=frost;
  const hit=s(arc,.26,.38)*(1-s(arc,.45,.62));
  const web=s(arc,.40,.71)*(1-.59*s(arc,.99,1.44));
  u.arcTime.value=Math.max(0,arc);
  this.wrapped=web>.28;
  u.phase.value.set(venom,this.arcAt,frost,.365-.216*s(arc,.69,1.15));
  u.amount.value.set(capped*.91,glow*m,(s(arc,.11,.23)*(1-s(arc,.37,.59))+.32*hit)*m,web*m);
  u.mouth.value.copy(mouth);
  u.tail.value.set(mouth.x-.128,mouth.y-.31,mouth.z-1.24);
  u.cold.value.copy(cold);u.hot.value.copy(hot);u.hit.value.copy(nape);
  const heart=u.heart.value.copy(nape);
  heart.y-=.38*(1-s(arc,.39,.73));
  heart.x+=.238*s(arc,.43,.69);heart.y+=.093*s(arc,.62,1.15);
  core.visible=arc>=.52;
  core.position.copy(heart);
  const scale=(.101-.033*s(arc,.88,1.25))*s(arc,.48,.60);
  core.scale.set(scale*.76,scale*1.44,scale*.77);
  core.rotation.set(-.20,1.04,.81);
  const age=arc-.43;
  chips.visible=age>=0&&age<.91;
  if(chips.visible){
   const count=chips.instanceMatrix.count,fade=1-s(age,.42,.91);
   for(let i=0;i<count;i++){
    const a=i*2.3999632,seed=((i*1013+376)%1429)/1429,z=(i%13)/12;
    const push=(.39+.48*seed)*age*(this.reduced?.54:1);
    tmp.position.set(nape.x+Math.cos(a)*(.12+.15*seed+push),
      nape.y+.282-.92*z+age*(.49+.36*Math.sin(a))-.69*age**2,
      nape.z+Math.sin(a)*(.12+.18*seed+push));
    const size=(.039+.053*seed)*fade*s(age,0,.06);
    tmp.scale.set(size*(.57+.18*seed),size*(1.07+.43*seed),size*(.62+.32*z));
    tmp.rotation.set(a+.72*age,seed*6.283-.74*age,1.19*a);
    tmp.updateMatrix();chips.setMatrixAt(i,this.matrix.copy(tmp.matrix));
   }
   chips.instanceMatrix.needsUpdate=true;
  }
  mesh.visible=u.amount.value.lengthSq()>1e-8;
  this.root.visible=mesh.visible||chips.visible||core.visible;
  // The following 735 tableau owns the actual dissolution. End this
  // beat with the wisp still captured, never kill it twice across a cut.
  this.captured=arc>=iceAt.spent&&core.visible&&mesh.visible&&!chips.visible;
 }
 dispose(){
  this.root.removeFromParent();
  for(const m of [this.mesh,this.chips,this.core]){m.geometry.dispose();m.material.dispose()}
  this.chips.dispose();
 }
}
