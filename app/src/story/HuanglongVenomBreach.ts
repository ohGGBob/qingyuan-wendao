import * as T from 'three';
import {SILVER_HALL} from '../world/HuanglongSilver';
export const venomAt=Object.freeze({windup:.73,spit:.91,hit:1.36,kick:1.63,claw:2.035});
export const stainPoint=new T.Vector3(-.29,25.56,SILVER_HALL.front);
const s=T.MathUtils.smootherstep;
const V=()=>new T.Vector3();
const up=new T.Vector3(0,1,0);

// Two effects with world anchors: one dark liquid stream from the actual
// mouth, one flat corroded spot on the existing front leaf. Never fill the
// opening with paint after the claw has torn it.
const fragment=/* glsl */`
 varying vec2 uvp;
 uniform float spread,hole,alpha,bruise;
 void main(){
  vec2 d=(uvp-.5)*2.85*vec2(1.,.67);
  float a=atan(d.y,d.x+.000001);
  float r=length(d);
  float edge=r-spread*(1.+.114*cos(5.*a)+.047*sin(13.*a));
  float rough=sin(42.*d.x+31.*d.y+2.*a)*sin(28.*d.y-33.*d.x);
  float grain=.034*rough*smoothstep(.11,.36,r);
  float skin=(1.-smoothstep(-.042,.05,edge+grain));
  float holeEdge=r-hole*(1.+.088*cos(7.*a)+.041*sin(17.*a));
  float outside=hole>.001?smoothstep(.026,.075,holeEdge):1.;
  float rim=(1.-smoothstep(.0,.083,abs(edge+grain)));
  float dry=.2+.44*rim+.065*rough;
  vec3 c=mix(vec3(.031,.013,.049),vec3(.25,.10,.33),dry);
  c+=vec3(.37,.42,.33)*bruise*rim;
  gl_FragColor=vec4(c,alpha*skin*outside*(.92+.06*rough));
 }`;
const vertex=/* glsl */`
 varying vec2 uvp;
 void main(){uvp=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;

export class HuanglongVenomBreach{
 readonly root=new T.Group();
 private readonly patch:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>;
 private readonly stream:T.InstancedMesh<T.CylinderGeometry,T.MeshBasicMaterial>;
 private readonly d=new T.Object3D();
 private readonly a=V();private readonly b=V();private readonly ray=V();
 private readonly color=new T.Color();
 private stamp=-1;private hit=-1;private torn=-1;
 readonly proof={airborne:false,stained:false,struck:false,gap:0,mouth:V(),head:V(),nail:V()};
 constructor(parent:T.Object3D,private readonly reduced:boolean,compact:boolean){
  this.root.name='毒蚀 · 先染银幕再破壁';parent.add(this.root);
  const u={spread:{value:0},hole:{value:0},alpha:{value:0},bruise:{value:0}};
  const paint=new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment,
   transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,depthTest:true,toneMapped:false});
  this.patch=new T.Mesh(new T.PlaneGeometry(2.85,2.85),paint);this.patch.name='银幕 · 紫黑浸痕';
  this.patch.position.copy(stainPoint);this.patch.position.z-=.004;this.patch.renderOrder=14;
  const liquid=new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false,toneMapped:false});
  this.stream=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,6,1),liquid,compact?16:24);
  this.stream.name='蛇口 · 首道毒涎';this.stream.renderOrder=15;this.stream.frustumCulled=false;
  for(let i=0;i<this.stream.count;i++)this.stream.setColorAt(i,this.color.setHex(i%4===1?0x824cac:i%3===0?0x411d5a:0x25142c));
  this.root.add(this.stream,this.patch);this.hide();
 }
 hide(){
  this.root.visible=false;this.stream.visible=false;this.patch.visible=false;
  this.stamp=this.hit=this.torn=-1;
  Object.assign(this.proof,{airborne:false,stained:false,struck:false,gap:0});
 }
 update(t:number,mouth:T.Vector3,nail:T.Vector3,present:boolean){
  if(!present||!Number.isFinite(t+mouth.x+mouth.y+mouth.z)||t<venomAt.windup){this.hide();return 0}
  if(t<this.stamp){this.hide()}
  this.stamp=t;this.root.visible=true;
  const f=this.proof;f.mouth.copy(mouth);f.nail.copy(nail);
  const trail=s(t,venomAt.spit,venomAt.hit),close=s(t,venomAt.hit+.075,venomAt.kick);
  f.head.copy(mouth).lerp(stainPoint,trail);
  if(trail===1&&mouth.z>stainPoint.z+.22&&this.hit<0)this.hit=t;
  const spread=this.hit<0?0:s(t-this.hit,0,.43)*.98;
  if(this.torn<0&&spread>.55&&t>=venomAt.claw&&nail.z<=stainPoint.z+.013&&nail.z>=stainPoint.z-.31&&
     Math.hypot(nail.x-stainPoint.x,(nail.y-stainPoint.y)*.67)<spread*.839)this.torn=t;
  const hole=this.torn<0?0:.94*s(t-this.torn,0,.15)*(1-s(t,3.91,4.68));
  f.airborne=trail>0&&close<1;f.stained=spread>.01;f.struck=this.torn>=0;f.gap=hole;
  this.stream.visible=f.airborne;
  if(f.airborne){
   // The tip can never pass the wall. Vary the thickness around the
   // actual stream, not the point of contact used to open the stain.
   const mark=(u:number,i:number,out:T.Vector3)=>{
    const k=close+u*(1-close),x=trail*k;
    const a=2.39996*(i%3)+10*x,env=Math.sin(Math.PI*x)*(.024+.036*(i%3));
    out.copy(mouth).lerp(stainPoint,x);
    out.x+=Math.cos(a)*env;out.y+=.105*Math.sin(Math.PI*x)+Math.sin(a)*env;
   };
   this.stream.material.opacity=.86*(1-.48*close);
   for(let i=0;i<this.stream.count;i++){
    const parts=this.stream.count/2,index=i%parts,seg=i<parts?0:1;
    mark(index/parts,seg,this.a);mark((index+1)/parts,seg,this.b);
    this.ray.subVectors(this.b,this.a);const len=this.ray.length();
    const w=(seg?.032:.071)*(.72+.28*Math.sin((index+.5)/parts*Math.PI));
    this.d.position.copy(this.a).lerp(this.b,.5);
    this.d.position.x+=seg*.046*Math.sin((index+.1)/parts*Math.PI);
    this.d.scale.set(w,len+.004,w);this.d.quaternion.setFromUnitVectors(up,this.ray.normalize());
    this.d.updateMatrix();this.stream.setMatrixAt(i,this.d.matrix);
   }
   this.stream.instanceMatrix.needsUpdate=true;
  }
  const u=this.patch.material.uniforms;
  const alpha=(this.reduced?.87:.95)*s(spread,.0,.28)*(1-s(t,2.67,3.94));
  this.patch.visible=alpha>.004;
  u.spread.value=spread;u.hole.value=hole;u.alpha.value=alpha;
  u.bruise.value=this.torn<0?0:1-s(t-this.torn,0,.27);
  return hole;
 }
 dispose(){
  this.hide();this.root.removeFromParent();
  this.patch.geometry.dispose();this.patch.material.dispose();
  this.stream.geometry.dispose();this.stream.material.dispose();this.stream.dispose();
 }
}
