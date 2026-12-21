import * as T from 'three';
import {makeHuanglongSilver,SILVER_CLOSED,SILVER_HALL} from './HuanglongSilver';

// 734 only. Until the first contact the hall is the untouched closed 733
// enclosure. The load propagates through a thin surface nap on its front;
// the sealed carrier stays continuous and the wall does not translate.
export const QUIVER_HITS=[
 {at:0,x:-.52,y:25.62,z:SILVER_HALL.front},
 {at:.28,x:0,y:25.62,z:SILVER_HALL.front},
 {at:.56,x:.52,y:25.62,z:SILVER_HALL.front},
] as const;
export const QUIVER_STOP=1.58;
const halfWidth=3.46,halfHeight=1.58;
const fade=(t:number,begin:number,end:number)=>Math.max(0,1-T.MathUtils.smootherstep(t,begin,end));

function impact(p:T.Vector4,age:number,k:number){
 // Snap decimal chapter cues (.82 - .54, etc.) to their intended instant.
 const hit=QUIVER_HITS[k],offset=age-hit.at,t=Math.abs(offset)<1e-10?0:offset;
 const live=t>=0&&t<1.02;
 // x is signed wall distance, y is radial propagation in metres,
 // z is the fading crest and w the short, soft contact light.
 p.set(hit.x,live?.043+2.88*t-.52*t*t:0,
  live?fade(t,.03,1.02)*(.46+.54*Math.exp(-3.7*t)):0,
  live?fade(t,0,.185):0);
}

const vertexShader=/* glsl */`
 uniform vec4 a,b,c;
 varying vec2 pt;
 float bend(vec4 impulse){
  vec2 d=(pt-vec2(impulse.x,0.))*vec2(1.,1.09);
  float q=length(d)-impulse.y;
  float shape=1.-smoothstep(.0,.38,abs(q));
  return impulse.z*shape*(.61+.39*cos(q*17.));
 }
 void main(){
  pt=position.xy;
  float border=1.-smoothstep(1.30,1.56,abs(pt.y));
  float bulge=border*min(1.,bend(a)+bend(b)+bend(c));
  vec3 pos=position;
  #ifdef QUIET
   pos.z-=.004*bulge;
  #else
   pos.z-=.034*bulge;
  #endif
  gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
 }
`;

const fragmentShader=/* glsl */`
 uniform vec4 a,b,c;
 varying vec2 pt;
 float thread(float d,float w){
  float aa=max(.003,fwidth(d)*.62);
  return 1.-smoothstep(max(0.,w-aa),w+aa,abs(d));
 }
 vec3 glint(vec4 hit){
  vec2 d=(pt-vec2(hit.x,0.))*vec2(1.,1.09);
  float r=length(d);
  vec2 n=d/max(.001,r);
  float p=n.x*n.y;
  // Pearl ribbons split and rejoin on the bias of the old silver weave.
  float q=r-hit.y;
  float comb=.65+.35*sin(8.*p+5.*n.y+4.*hit.y);
  q+=min(.043,.17*r)*p*sin(n.y*6.+5.*n.x-5.5*hit.y);
  // A darker lining follows the cool raised edge so the three
  // contacts still read independently over the fire behind the wall.
  float crest=thread(q,.018)*(.53+.47*comb);
  float wake=thread(q+.055+.101*comb,.009)*comb;
  #ifndef SMALL
   wake+=.64*thread(q+.025,.004)*(.52+.48*n.x);
   wake+=.52*thread(q+.104+.145*comb,.005)*(.5+.5*n.y);
  #endif
  float halo=1.-smoothstep(.015,.125,abs(q+.049));
  float core=1.-smoothstep(.0,.196,r);
  float silk=1.-smoothstep(.0,.49,r);
  float slash=thread(d.x+.22*d.y,.009)*(1.-smoothstep(.0,.35,abs(d.y)));
  return vec3(hit.z*(crest+.60*wake),hit.z*halo*halo,
   hit.w*(.68*core+.15*silk+.34*slash));
 }
 void main(){
  vec3 light=glint(a)+glint(b)+glint(c);
  float hem=(1.-smoothstep(1.31,1.57,abs(pt.y)))*(1.-smoothstep(3.17,3.45,abs(pt.x)));
  float opacity=hem*(.73*light.x+.42*light.y+.83*light.z);
  #ifdef QUIET
   opacity*=.50;
  #endif
  float seam=smoothstep(.025,.62,light.x+1.55*light.z);
  vec3 silver=mix(vec3(.018,.09,.154),vec3(.70,.96,1.09),seam);
  gl_FragColor=vec4(silver,min(.84,opacity));
 }
`;

function makeNap(reduced:boolean,compact:boolean){
 const uniforms={
  a:{value:new T.Vector4()},b:{value:new T.Vector4()},c:{value:new T.Vector4()},
 };
 const material=new T.ShaderMaterial({
  name:'银幕 · 受力珠纹',uniforms,vertexShader,fragmentShader,
  transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,forceSinglePass:true,
  toneMapped:false,defines:{...(reduced?{QUIET:1}:{}),...(compact?{SMALL:1}:{})},
 });
 const mesh=new T.Mesh(new T.PlaneGeometry(2*halfWidth,2*halfHeight,
  compact?32:56,compact?14:26),material);
 mesh.name='银幕 · 三处轻颤';
 mesh.position.set(0,QUIVER_HITS[0].y,SILVER_HALL.front-.002);
 mesh.renderOrder=13;
 mesh.visible=false;
 return mesh;
}

export class HuanglongQuiver {
 readonly root:T.Group;
 private readonly field:ReturnType<typeof makeHuanglongSilver>;
 private readonly nap:ReturnType<typeof makeNap>;
 private disposed=false;
 constructor(parent:T.Object3D,reduced:boolean,compact:boolean){
  this.field=makeHuanglongSilver(parent,reduced,compact);
  this.root=this.field.root;
  this.nap=makeNap(reduced,compact);
  this.root.add(this.nap);
  this.update(-1,0);
 }
 get sealed(){return this.field.sealed}
 get vibrating(){return this.sealed&&this.nap.visible}
 exitTear(x:number,y:number,radius:number){this.field.exitTear(x,y,radius)}

 update(age:number,clock:number){
  if(this.disposed)return;
  this.field.update(SILVER_CLOSED,clock);
  const live=Number.isFinite(age)&&age>=0&&age<QUIVER_STOP;
  this.nap.visible=live;
  const {a,b,c}=this.nap.material.uniforms;
  const t=live?age:-1;
  impact(a.value,t,0);impact(b.value,t,1);impact(c.value,t,2);
 }
 dispose(){
  if(this.disposed)return;
  this.disposed=true;
  this.nap.visible=false;
  this.nap.removeFromParent();this.nap.geometry.dispose();this.nap.material.dispose();
  this.field.dispose();
 }
}
