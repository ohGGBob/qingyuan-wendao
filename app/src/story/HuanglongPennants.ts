import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {aimSupportingPalm,makeSupportingRole,poseSupportingRole} from './NascentWitnesses';
import {cloudMark} from './HuanglongGale';

type Actor=ReturnType<typeof makeSupportingRole>;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s}=T.MathUtils;
const up=v(0,1,0);
function staff(){
 const parts:T.BufferGeometry[]=[
  new T.CylinderGeometry(.027,.021,2.17,9),
  new T.CylinderGeometry(.022,.022,1.086,9).rotateZ(Math.PI*.5).translate(0,.91,0),
  new T.SphereGeometry(.08,4,2).scale(.86,1.48,.86).translate(0,1.113,0),
  new T.CylinderGeometry(.045,.034,.073,9).translate(0,-1.066,0)
 ];
 const whole=mergeGeometries(parts);
 for(const p of parts)p.dispose();
 return whole;
}
function silk(){
 return new T.ShaderMaterial({
  uniforms:{time:{value:0},burn:{value:0}},side:T.DoubleSide,
  vertexShader:`
   varying vec2 st;
   uniform float time;
   void main(){
    float tail=1.-uv.y;
    st=uv;vec3 p=position;
    p.z+=.057+.13*tail*sin(7.*tail-time*4.+uv.x*3.);
    p.x+=.077*tail*tail*sin(time*3.5+8.*uv.y);
    p.y+=.095*tail*tail*cos(st.x*18.84955592);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec2 st;
   uniform float time,burn;
   void main(){
    vec2 p=(st-.5)*vec2(1.,1.62);
    float r=length(p);
    float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
    float a=atan(p.y,p.x);
    float stripe=1.-smoothstep(.012,.024,abs(edge-.066));
    float emblem=max(1.-smoothstep(.012,.029,abs(r-.211-.043*cos(5.*a))),1.-smoothstep(.013,.03,abs(r-.302)));
    float flare=1.-smoothstep(.012,.138,abs(p.x+.030*sin(13.*p.y))+.07*abs(p.y));
    vec3 red=mix(vec3(.36,.01,.013),vec3(.96,.08,.014),.5+.35*sin(8.*st.x+7.*st.y+time*3.9));
    vec3 golden=vec3(1.,.73,.29);
    vec3 c=mix(red,golden,max(stripe,max(flare,emblem)));
    c+=burn*.33*vec3(1.,.17,.08)/(1.+4.*r);
    gl_FragColor=vec4(c,1.);
   }`
 });
}
function pillar(){
 return new T.ShaderMaterial({
  uniforms:{time:{value:0},burst:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
   varying vec2 st;
   varying float rim;
   uniform float time;
   void main(){
    st=uv;
    float h=st.y,a=6.2831853*st.x;
    float swirl=sin(4.*a-h*10.+time*4.);
    vec3 p=position;
    p.xz*=.67+.13*swirl+.16*cos(6.*a+h*21.-time*7.);
    p.x+=.125*sin(h*9.+time)*sin(3.14159*h);
    vec4 p0=modelViewMatrix*vec4(p,1.);
    rim=abs(dot(normalize(normalMatrix*normal),normalize(-p0.xyz)));
    gl_Position=projectionMatrix*p0;
   }`,
  fragmentShader:`
   varying vec2 st;
   varying float rim;
   uniform float time,burst;
   void main(){
    float a=st.x*6.2831853;
    float sparks=.5+.27*sin(12.*a-st.y*19.+time*14.)+.19*cos(7.*a+st.y*23.-time*9.);
    float centre=smoothstep(.48,1.,rim-.21*sparks);
    vec3 c=mix(vec3(.94,.073,.019),vec3(1.,.86,.34),centre);
    c+=vec3(.62,.31,.06)*smoothstep(.54,.92,sparks);
    gl_FragColor=vec4(c,burst*(.64+.32*sparks));
   }`
 });
}

export class HuanglongPennants {
 readonly root=new T.Group();
 private readonly pole=staff();
 private readonly brass=new T.MeshStandardMaterial({color:0xdda745,metalness:.58,roughness:.39});
 private readonly panel=new T.PlaneGeometry(.89,1.47,9,19).translate(0,.165,0);
 private readonly cloth=silk();
 private readonly coal=new T.CylinderGeometry(.275,.321,1,23,25,true);
 private readonly heat=pillar();
 private readonly branches=[-1,1].map(side=>{
  const root=new T.Group();root.name=side<0?'赤幡 · 左':'赤幡 · 右';
  root.add(new T.Mesh(this.pole,this.brass),new T.Mesh(this.panel,this.cloth));
  const column=new T.Mesh(this.coal,this.heat);column.name='焰流';
  column.renderOrder=4;
  this.root.add(root,column);
  return {side,root,column,hand:v(),base:v(),target:v(),direction:v()};
 });
 private readonly spark=new T.Mesh(new T.SphereGeometry(1,11,9),
    new T.MeshBasicMaterial({color:0xff3819,toneMapped:false}));
 private readonly from=v();
 private readonly tube=v();
 private readonly tail=new T.Mesh(new T.CylinderGeometry(.079,.009,1,8,1,true),new T.MeshBasicMaterial({
  color:0xff4b26,depthWrite:false,transparent:true,opacity:0,toneMapped:false,side:T.DoubleSide,forceSinglePass:true,
 }));
 private readonly behind=v();
 private readonly lastTip=v();
 private readonly sample=v();
 private readonly gesture=v();
 pair=false;breath=false;
 constructor(parent:T.Group,private reduced:boolean){
  this.root.visible=false;this.spark.name='精气';
  this.tail.name='窟耀 · 赤息尾芒';this.tail.visible=false;this.tail.renderOrder=5;
  this.root.add(this.spark,this.tail);parent.add(this.root);
 }
 // End points are the drawn cylinders' Y extremes, not a mark baked into a HUD.
 // They must meet in front of the current camera, with two distinct flag bases.
 visibleJunction(camera:T.Camera){
  if(!this.pair||this.heat.uniforms.burst.value<.5)return false;
  camera.updateMatrixWorld();
  let first=true;let leftX=0;
  for(const b of this.branches){
   for(let o:T.Object3D|null=b.column;o;o=o.parent)if(!o.visible)return false;
   if(!b.root.visible||!b.root.children[1]?.visible||!this.cloth.visible||!b.column.geometry||!b.column.material.visible)return false;
   const tip=b.column.localToWorld(this.sample.set(0,.5,0));
   if(first)this.lastTip.copy(tip);
   if(tip.distanceToSquared(this.lastTip)>.0025||tip.distanceToSquared(cloudMark)>.0025)return false;
   tip.project(camera);
   if(!(Math.abs(tip.x)<.93&&tip.y>-.42&&tip.y<.88&&Math.abs(tip.z)<1))return false;
   const base=b.column.localToWorld(this.sample.set(0,-.5,0)).project(camera);
   if(!(Math.abs(base.x)<.96&&base.y>-.83&&base.y<.88&&Math.abs(base.z)<1))return false;
   if(first)leftX=base.x;
   else if(Math.abs(base.x-leftX)<.04)return false;
   first=false;
  }
  return !first;
 }
 update(actor:Actor,head:T.Vector3,t:number,clock:number,duel:number,fade:number){
  this.root.visible=true;
  const now=this.reduced?0:clock;
  const rise=s(t,.14,.81),span=s(t,.63,1.13);
  const burn=s(t,.54,.78)*(1-s(t,1.34,1.68));
  const loose=s(duel,.22,.52)*(1-s(duel,.63,1.18));
  const grip=s(t,-.01,.19)*(1-s(t,.55,.99));
  const lift=s(t,.15,.51);
  poseSupportingRole(actor,-1.17,.11+lift*.50,-.074*lift,0,.04,clock);
  this.heat.uniforms.time.value=now;
  this.heat.uniforms.burst.value=this.cloth.uniforms.burn.value=burn;
  this.cloth.uniforms.time.value=now*.72;
  let columns=0;
  for(let i=0;i<2;i++){
   const arm=actor.arms[i],b=this.branches[i],sign=b.side;
   const aim=grip>0?grip:sign>0?loose:0;
   if(aim>0){
    const goal=grip>0?this.gesture.set(-.29,1.12+.46*lift,.117+.291*sign):
      this.gesture.set(-.38,1.17,.046);
    aimSupportingPalm(actor,arm.shoulder,arm.elbow,goal.add(actor.root.position),aim);
   }
   arm.hand?.seal(aim);
   arm.elbow.localToWorld(b.hand.set(0,-.249,.008));
   b.root.position.copy(b.hand).lerp(b.target.set(6.45+sign*1.32,49.32,-29.26+sign*.24),rise);
   b.root.rotation.set(-.12,sign*-.29,-sign*(.29+.017*Math.cos(now*3.4)));
   const size=(.073+.927*rise)*s(t,0,.108)*(1-fade);
   b.root.scale.setScalar(size);b.root.visible=size>.003;
   b.column.visible=span>.004&&burn>.002;
   if(!b.column.visible)continue;
   b.root.localToWorld(b.base.set(0,.24,.08));
   b.target.copy(b.base).lerp(cloudMark,span);
   b.direction.copy(b.target).sub(b.base);
   b.column.scale.set(burn,b.direction.length(),burn);
   b.column.position.copy(b.base).lerp(b.target,.5);
   b.column.quaternion.setFromUnitVectors(up,b.direction.normalize());
   if(b.target.distanceToSquared(cloudMark)<.0001&&b.root.visible)columns++;
  }
  this.pair=columns===2;
  const surge=s(t,1.42,1.98);
  this.spark.visible=surge>0&&surge<1&&Number.isFinite(head.x+head.y+head.z);
  this.breath=false;this.tail.visible=false;
  if(this.spark.visible){
   actor.head.localToWorld(this.from.set(0,-.045,.112));
   this.tube.copy(head).sub(this.from);
   this.spark.position.copy(this.from).lerp(head,surge);
   // A single, tapered afterimage belongs to Ku's red breath (not the silver
   // strike, not a new fireball). Both ends follow actual mouth positions.
   const lag=Math.min(surge,.27)*(1-.50*s(surge,.9,1));
   this.behind.copy(this.from).lerp(head,surge-lag);
   const length=this.behind.distanceTo(this.spark.position);
   if(length>.025){
    this.tail.position.copy(this.behind).lerp(this.spark.position,.5);
    this.tail.quaternion.setFromUnitVectors(up,this.tube.normalize());
    this.tail.scale.set(1,length,1);
    this.tail.material.opacity=.84*Math.sin(Math.PI*surge)**.34;
    this.tail.visible=true;
   }
   const r=.051+.089*Math.sin(Math.PI*surge);
   this.spark.scale.set(r,r*2.55,r);this.spark.quaternion.setFromUnitVectors(up,this.tube.normalize());
   this.breath=surge>.77&&this.spark.position.distanceTo(head)<.59;
  }
 }
}
