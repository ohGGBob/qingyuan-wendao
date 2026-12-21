import {
 AdditiveBlending,BufferGeometry,Color,DoubleSide,Float32BufferAttribute,Group,IcosahedronGeometry,InstancedMesh,LineBasicMaterial,
 LineSegments,Mesh,MeshBasicMaterial,Object3D,PlaneGeometry,RingGeometry,ShaderMaterial,SphereGeometry,Vector3,
} from 'three';
import type {Player} from '../types';
import {DEMO_VEILS,RefinedVajraWardCore} from './RefinedVajraWardCore';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const glow=(color:number,opacity:number)=>new MeshBasicMaterial({color,opacity,transparent:true,side:2,blending:AdditiveBlending,depthWrite:false});
const SHARDS=18;

function mantle(){
 return new ShaderMaterial({
  transparent:true,side:DoubleSide,depthWrite:false,
  uniforms:{uTick:{value:0},uStrength:{value:1},uShock:{value:0}},
  vertexShader:`
   varying vec2 vUv;
   varying vec3 vN;
   varying vec3 vV;
   void main(){
    vUv=uv;
    vec4 p=modelViewMatrix*vec4(position,1.);
    vN=normalize(normalMatrix*normal); vV=normalize(-p.xyz);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform float uTick;
   uniform float uStrength;
   uniform float uShock;
   varying vec2 vUv;
   varying vec3 vN;
   varying vec3 vV;
   void main(){
    vec2 grid=vUv*vec2(13.,9.);
    grid.x+=step(.50,fract(grid.y*.5))*.5;
    vec2 v=abs(fract(grid)-.5);
    float border=max(v.x*.90+v.y*.40,v.y);
    float lattice=smoothstep(.449,.492,border)*(1.-smoothstep(.51,.56,border));
    float ripple=.56+.34*sin(uTick*4.+vUv.y*20.+vUv.x*14.);
    float rim=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.4);
    float tip=max(0.,sin(vUv.y*27.-uTick*2.7))*.12;
    vec3 purple=vec3(.50,.19,.90), gold=vec3(.90,.58,.18), silver=vec3(.77,.81,.89);
    vec3 col=mix(gold,purple,clamp(.24+.53*rim+.16*(1.-ripple),0.,1.));
    col=mix(col,silver,lattice*(.60+.20*rim));
    float alpha=clamp((.055+.48*rim+.15*lattice+.17*uShock+tip)*uStrength,0.,.83);
    gl_FragColor=vec4(col,alpha);
   }`,
 });
}

function veil(){
 return new ShaderMaterial({
  transparent:true,side:DoubleSide,depthWrite:false,
  uniforms:{uTime:{value:0},uDissolve:{value:0}},
  vertexShader:`
   varying vec2 vUv;
   void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   uniform float uTime;
   uniform float uDissolve;
   varying vec2 vUv;
   void main(){
    vec2 p=(vUv-.5)*2.;
    float d=length(p);
    float a=atan(p.y,p.x);
    float edge=smoothstep(.865,.89,d)*(1.-smoothstep(.929,.955,d));
    float bands=.33+.33*cos(a*9.0+d*28.-uTime*1.53);
    float grain=.39+.3*cos(p.x*19.+p.y*29.)+ .21*sin(p.x*38.-p.y*21.);
    float fade=smoothstep(uDissolve*.95,uDissolve*.95+.19,grain);
    vec3 silver=mix(vec3(.27,.32,.39),vec3(.68,.72,.77),edge*.5+.23*bands);
    gl_FragColor=vec4(silver,fade*(edge*.42+(1.-smoothstep(.77,.94,d))*(.12+.24*bands))*(1.-uDissolve));
   }`,
 });
}
export class RefinedVajraWardTrial {
 readonly root=new Group();
 readonly rules:RefinedVajraWardCore;
 readonly cloak:Mesh<SphereGeometry,ShaderMaterial>;
 readonly gray:Mesh<PlaneGeometry,ShaderMaterial>[]=[];
 readonly needles:InstancedMesh;
 readonly tracing:LineSegments<BufferGeometry,LineBasicMaterial>;
 readonly hitFlake:Mesh<RingGeometry,MeshBasicMaterial>;
 private readonly age=Array<number>(DEMO_VEILS).fill(0);
 private readonly object=new Object3D();
 private readonly eye=V();
 private readonly focus=V();
 private readonly tint=new Color();
 private readonly at=V();
 private readonly arcStart=V();
 private readonly arcEnd=V();
 private cursor=0;
 private hitAge=99;
 private boost=0;
 private viewUntil=0;
 private focusStyle:'coat'|'contact'='coat';
 private time=0;

 constructor(scene:{add:(g:Group)=>unknown},readonly origin:Vector3,private notify:(s:string)=>void,private sound:(k:string,v:number)=>void){
  this.rules=new RefinedVajraWardCore(origin.clone().add(V(0,0,-.7)));
  scene.add(this.root);
  const marker=new Mesh(new RingGeometry(1.1,1.145,40),glow(0xd8c380,.64));marker.rotation.x=-Math.PI/2;
  marker.position.copy(this.rules.mark).add(V(0,.063,0));this.root.add(marker);
  const surface=new PlaneGeometry(3.12,3.12,2,2);
  for(let i=0;i<DEMO_VEILS;i++){
   const m=new Mesh(surface,veil());m.position.copy(this.rules.veilCenters[i]);m.renderOrder=8+i;
   this.gray.push(m);this.root.add(m);m.visible=false;
  }
  this.cloak=new Mesh(new SphereGeometry(1,36,23),mantle());
  this.cloak.renderOrder=26;this.root.add(this.cloak);this.cloak.visible=false;
  this.needles=new InstancedMesh(new IcosahedronGeometry(1,0),new MeshBasicMaterial({color:0x171729,toneMapped:false}),SHARDS);
  this.needles.frustumCulled=false;this.needles.visible=false;this.root.add(this.needles);
  const b=new BufferGeometry();b.setAttribute('position',new Float32BufferAttribute(new Float32Array(SHARDS*4*6),3));
  this.tracing=new LineSegments(b,new LineBasicMaterial({color:0x704eaa,transparent:true,opacity:.68,depthWrite:false,blending:AdditiveBlending}));
  this.tracing.frustumCulled=false;this.tracing.visible=false;this.root.add(this.tracing);
  this.hitFlake=new Mesh(new RingGeometry(.12,.27,24),glow(0xe1bbfb,.67));
  this.hitFlake.visible=false;this.root.add(this.hitFlake);
 }
 get promptKey(){
  const r=this.rules;
  if(r.state!=='set'&&r.state!=='arriving')return 'F';
  if(r.state==='arriving')return r.ready?null:'K';
  return r.ready?'X':'K';
 }
 get cue(){
  const r=this.rules;
  switch(r.state){
   case 'idle':return '百脉炼宝诀合梵圣护体 · F 架灰幕';
   case 'set':return r.ready?'X 试黑芒，灰幕挡不住；看贴身紫金与银纹能否反弹。':'X 可直接看灰幕不足；或站稳 K 加双诀护体';
   case 'arriving':return '黑芒逐层穿灰幕 '+r.pierced.filter(Boolean).length+'/12';
   case 'pierced':return '灰幕尽破，试光碰到未护住的身位 · F 重试';
   case 'repelled':return '破幕之后，黑芒实碰贴身护光并被弹开 · F 重试';
   default:return '实际避开了试光 · 没有算作护体反弹 · F 重试';
  }
 }
 operate(key:string,p:Player){
  const r=this.rules;
  if(key==='F'&&r.set(p.position)){
   this.age.fill(0);this.cursor=0;this.hitAge=99;this.boost=0;
   this.sound('soar',.30);return true;
  }
  if(key==='K'&&r.prepare(p.position,p.mode==='ground'&&Math.hypot(p.velocity.x,p.velocity.z)<.75)){
   this.viewUntil=this.time+2.34;this.focusStyle='coat';this.sound('kindle',.54);return true;
  }
  if(key==='X'&&r.send(p.position)){
   this.viewUntil=this.time+2.13;this.focusStyle='contact';this.sound('soar',.49);return true;
  }
  return false;
 }
 tick(dt:number,p:Player){
  this.time+=dt;
  this.hitAge+=dt;
  const r=this.rules,t=this.time;r.tick(dt,p.position);
  for(;this.cursor<r.events.length;this.cursor++){
   const e=r.events[this.cursor];
   if(e==='purple-gold-contact-deflected'){
    this.hitAge=0;this.boost=1;
    this.notify('灰幕均可穿透；紫金身体灵光上的银纹才挡住试芒。');this.sound('land',.67);
   }
   if(e==='unguarded-contact'){this.hitAge=0;this.notify('只架灰幕，试光仍撞上了真实站位。');this.sound('land',.43)}
  }
  this.boost=Math.max(0,this.boost-dt*1.7);
  for(let i=0;i<DEMO_VEILS;i++){
    const m=this.gray[i],broken=r.pierced[i];
    if(broken)this.age[i]+=dt;
    m.visible=r.state!=='idle'&&(!broken||this.age[i]<.48);
    m.material.uniforms.uTime.value=t+i*.17;
    m.material.uniforms.uDissolve.value=broken?Math.min(1,this.age[i]/.46):0;
  }
  this.cloak.position.copy(p.position).add(V(0,.99,0));this.cloak.scale.set(.55,1.12,.53);
  this.cloak.visible=r.ready||this.boost>.035;
  this.cloak.material.uniforms.uTick.value=t;this.cloak.material.uniforms.uStrength.value=Math.max(this.boost,Math.min(1,r.charge*3.4));
  this.cloak.material.uniforms.uShock.value=this.boost;
  this.hitFlake.position.copy(r.position).add(V(0,.04,-.02));
  this.hitFlake.visible=this.hitAge<.31;
  this.hitFlake.rotation.set(.18,.89,t*4);
  this.hitFlake.scale.setScalar(.75+this.hitAge*4.3);
  this.hitFlake.material.opacity=.70*Math.max(0,1-this.hitAge/.31);
  this.hitFlake.material.color.setHex(r.deflections?0xe3b6fd:0xae91db);
  this.needles.visible=r.state==='arriving'||r.state==='repelled'&&this.hitAge<1;
  this.tracing.visible=this.needles.visible;
  if(this.needles.visible)this.gaggle(t);
 }

 private gaggle(t:number){
  const r=this.rules;const hit=r.state==='repelled';
  const v=hit?r.reflection:r.position;
  const d=this.tracing.geometry.getAttribute('position'),phase=hit?this.hitAge:0;
  for(let i=0;i<SHARDS;i++){
   const a=i*2.399+t*9,spread=.11+i*.011+phase*.40;
   this.at.copy(v).add(V(Math.cos(a)*spread,Math.sin(a)*spread*.48,-i*.024));
   const o=this.object;o.position.copy(this.at);
   o.rotation.set(0,0,t*4+i);o.scale.set(.039,.034,.19+(i%4)*.015);o.updateMatrix();
   this.needles.setMatrixAt(i,o.matrix);
   this.needles.setColorAt(i,this.tint.setHex(i%4===0?0x514373:0x26203b));
   this.arcStart.copy(this.at);this.arcEnd.copy(this.arcStart).add(V(.023*Math.sin(i),.032*Math.cos(i),hit?.31:-.41));
   for(let j=0;j<4;j++)for(let k=0;k<2;k++){
    const u=(j+k)/4,offset=.036*Math.sin((j+k)*9.05+t*13+i)*Math.sin(u*Math.PI);
    this.at.copy(this.arcStart).lerp(this.arcEnd,u);this.at.y+=offset;
    d.setXYZ((i*4+j)*2+k,this.at.x,this.at.y,this.at.z);
   }
  }
  this.needles.instanceMatrix.needsUpdate=true;if(this.needles.instanceColor)this.needles.instanceColor.needsUpdate=true;
  d.needsUpdate=true;
 }

 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.viewUntil=0;
  const left=this.viewUntil-this.time;if(left<=0)return null;
  const n=aspect<.85,coat=this.focusStyle==='coat';this.focus.copy(p.position).lerp(this.rules.reach,coat?.09:.30);this.focus.y+=.96;
  this.eye.copy(this.focus).add(coat?V(n?-5.55:-4.55,n?2.28:1.78,2.19):V(n?-7.7:-6.8,n?3.38:2.61,n?4.2:3.4));
  return {focus:this.focus,eye:this.eye,blend:Math.min(1,left/.28),fov:n?77:60,shot:'refined-vajra-ward'};
 }
}
