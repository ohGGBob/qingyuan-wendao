import * as T from 'three';
import type {WardControl} from './HuanglongWardRules';

const {sin,cos}=Math;
const s=T.MathUtils.smootherstep;

/**
 * The exposed half remains available to all three companies. This single
 * translucent silk surface folds over the *rear* crest, not across their
 * paths. A reading aid for Ma, not a wall or a second physical fog.
 */
export class HuanglongWard{
 private readonly geometry=new T.PlaneGeometry(1,1,64,14);
 private readonly surface=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{t:{value:0},lift:{value:0},drape:{value:0}},
  vertexShader:`varying vec2 tex;
   void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`varying vec2 tex;
   uniform float t, lift, drape;
   float line(float d,float width){return 1.-smoothstep(width,width+max(fwidth(d),.001),abs(d));}
   void main(){
    float a=tex.x*2.-1., x=abs(a), y=tex.y, u=x*19.-y*3.;
    float weave=.50+.26*cos(u+t)+.15*sin(1.86*u-.7*t)+.09*cos(4.9*u+.21*t);
    float fine=.89+.11*cos(100.*a-10.*y);
    float crest=line(1.-y,.018)+.44*line(.923-y,.007);
    float hem=line(y,.015)+.52*line(.055-y,.005);
    float cloud=y-.34-.08*sin(u*.68+t*.4)-.048*cos(1.6*u+t*.21);
    float veins=line(cloud,.007)+.56*line(cloud-.042,.004);
    float kite=abs(a)*2.7+abs(y-.64)*.84;
    float badge=line(kite-.163,.011)+.6*line(kite-.111,.006);
    float gold=(.30+.64*lift)*crest+(.1+.84*drape)*hem+.80*badge;
    float edge=1.-smoothstep(.84,1.,x);
    float life=.74+.26*weave;
    vec3 fabric=mix(vec3(.013,.074,.115),vec3(.085,.46,.49),weave)*fine;
    vec3 color=fabric+vec3(.21,.40,.37)*veins*life+gold*vec3(1.45,1.03,.41);
    float a0=.17+.09*lift+.084*weave+.14*veins+.47*gold;
    gl_FragColor=vec4(color,clamp(a0*edge,0.,.95));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 private readonly silk=new T.Mesh(this.geometry,this.surface);
 private readonly mark=new T.Vector3();
 private readonly check=new T.Vector3();
 private valid=false;
 constructor(parent:T.Group,private readonly reduced:boolean){
  const m=this.silk;
  m.name='匿天旗 · 遮掩后峰';m.frustumCulled=false;m.visible=false;m.renderOrder=1;
  (this.geometry.attributes.position as T.BufferAttribute).setUsage(T.DynamicDrawUsage);parent.add(m);
 }
 hide(){this.silk.visible=this.valid=false}
 draw(w:WardControl,a:T.Vector3,b:T.Vector3,clock:number){
  if(!Number.isFinite(a.x+a.y+a.z+b.x+b.y+b.z+clock)||a.distanceToSquared(b)<25){this.hide();return}
  const t=this.reduced?0:(clock%2000)*1.48;
  const lift=s(w.upper,0,1),drape=s(w.hem,0,1);
  const u=this.surface.uniforms;u.t.value=t;u.lift.value=lift;u.drape.value=drape;
  const pos=this.geometry.attributes.position,uv=this.geometry.attributes.uv;
  const gust=T.MathUtils.clamp((a.z+b.z+88)/96,0,1);
  const spread=17+lift*9;
  // Keep the gold hem above the burnt eaves and behind the scouting lights.
  // Sag/gravity increases toward both free ends; the crown stays taut.
  for(let i=0;i<pos.count;i++){
   const x=uv.getX(i)*2-1, y=uv.getY(i), k=x*x;
   const ripple=.67*sin(7*x+.74*t+2.5*y)+.32*cos(16*x-.58*t-3*y);
   const peak=33.4+lift*9.6-k*(2.2+4.6*lift)-1.8*drape;
   const hem=29.1+lift*6.2-7.2*drape-1.54*k;
   const high=T.MathUtils.lerp(hem,peak,y)+.56*ripple-.6*k*(1-y);
   const z=7.1+13*y*(1-.61*k)+ripple*1.42-.71*k+gust*.92;
   pos.setXYZ(i,spread*x*(1-.09*y),high,z);
  }
  pos.needsUpdate=true;
  this.mark.fromBufferAttribute(pos,65*5+32);
  this.silk.visible=this.valid=true;
 }
 seen(camera:T.Camera){
  if(!this.valid||!this.silk.visible||!this.silk.parent?.visible||!this.surface.visible)return false;
  const p=this.check.copy(this.mark).applyMatrix4(this.silk.matrixWorld).project(camera);
  return Math.abs(p.x)<.94&&Math.abs(p.y)<.85&&p.z>-1&&p.z<1;
 }
 dispose(){
  this.hide();this.silk.removeFromParent();this.geometry.dispose();this.surface.dispose();
 }
}

/** A pair of incomplete wavefronts follow Ma's head only. No coordinates,
 * compass heading or enemy marker are passed to the rear scene. Geometry
 * and material ownership stays with the scene's normal dispose traversal. */
export class WardListening{
 private readonly root=new T.Group();
 private readonly rings=[0,1].map(i=>{
  const g=new T.TorusGeometry(1,i?.009:.013,5,72,4.94);
  const m=new T.MeshBasicMaterial({color:i?0xffdfa0:0xb7fff8,transparent:true,
   opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const arc=new T.Mesh(g,m);
  arc.rotation.x=1.21;arc.rotation.z=.64+Math.PI*i;
  this.root.add(arc);return arc;
 });
 constructor(parent:T.Group,private readonly reduced:boolean){
  this.root.name='后峰 · 探神识';this.root.visible=false;parent.add(this.root);
 }
 update(head:T.Object3D,elapsed:number){
  const active=elapsed>=.19&&elapsed<1.51;
  this.root.visible=active;if(!active)return;
  head.getWorldPosition(this.root.position);this.root.parent!.worldToLocal(this.root.position);
  this.root.position.y+=.025;
  for(let i=0;i<2;i++){
   const arc=this.rings[i],age=s(elapsed,.19+.17*i,1.32+.17*i);
   const r=this.reduced?.41-.08*i:.24+.79*age;
   arc.scale.set(r,r,r);arc.position.y=(i?-.09:.075)+.04*age;
   arc.material.opacity=(this.reduced?.32:.66)*s(age,0,.16)*(1-s(age,.41,1));
  }
 }
}
