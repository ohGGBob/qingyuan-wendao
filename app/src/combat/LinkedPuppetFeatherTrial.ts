import {
 AdditiveBlending,BoxGeometry,BufferGeometry,CapsuleGeometry,Color,CylinderGeometry,DoubleSide,Float32BufferAttribute,FogExp2,
 Group,HemisphereLight,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,PerspectiveCamera,
 PlaneGeometry,PointLight,Points,PointsMaterial,RingGeometry,Scene,ShaderMaterial,SphereGeometry,Vector3,
} from 'three';
import type {Player} from '../types';
import {LinkedPuppetFeatherCore} from './LinkedPuppetFeatherCore';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const mesh=(g:Group,shape:CapsuleGeometry|OctahedronGeometry|BoxGeometry|SphereGeometry|CylinderGeometry,color:number,x:number,y:number,z:number)=>{
 const o=new Mesh(shape,new MeshStandardMaterial({color,roughness:.52,metalness:.21}));o.position.set(x,y,z);g.add(o);return o
};
const shine=(color:number,opacity:number)=>new MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:DoubleSide,blending:AdditiveBlending});
function makePuppet(){
 const g=new Group(),arm=new Group();
 const chest=mesh(g,new SphereGeometry(1,14,12),0x8199a4,0,.18,-.018);chest.scale.set(.205,.26,.13);
 const coat=mesh(g,new CylinderGeometry(.15,.22,.64,10,3,true),0x436470,0,-.15,.036);coat.scale.z=.66;
 const belt=mesh(g,new CylinderGeometry(.165,.167,.072,12),0x304e62,0,-.015,-.004);belt.scale.z=.71;
 for(const s of [-1,1]){
  const shoulder=mesh(g,new SphereGeometry(1,12,9),0xa9c7d4,s*.158,.275,.008);shoulder.scale.set(.125,.104,.138);
  const fold=mesh(g,new CylinderGeometry(.021,.036,.53,7),0x6b8594,s*.13,-.18,.143);fold.rotation.z=s*.065;
 }
 const collar=mesh(g,new CylinderGeometry(.11,.14,.072,12),0xabc4ca,0,.385,-.015);collar.scale.z=.81;
 const head=mesh(g,new SphereGeometry(.14,14,10),0xc7d4d4,0,.51,-.02);head.scale.y=1.18;
 const cap=mesh(g,new SphereGeometry(.149,14,10,0,Math.PI*2,0,Math.PI*.65),0x344457,0,.535,.021);cap.scale.set(1,.83,.92);
 for(const s of [-1,1]){
  const pivot=s===1?arm:new Group();pivot.position.set(s*.238,.30,-.015);g.add(pivot);
  mesh(pivot,new CapsuleGeometry(.053,.26,4,9),0x7797a8,0,-.173,.022);
  mesh(pivot,new SphereGeometry(.047,8,6),0xc4cdcc,0,-.354,-.005);
  mesh(g,new CapsuleGeometry(.072,.36,4,9),0x566f79,s*.103,-.48,.02);
  mesh(g,new BoxGeometry(.13,.08,.23),0x778899,s*.109,-.721,-.044);
  const eye=new Mesh(new BoxGeometry(.042,.014,.013),shine(0xc7a6ff,.91));
  eye.position.set(s*.041,.528,-.149);g.add(eye);
 }
 return {g,arm};
}
export class LinkedPuppetFeatherTrial{
 readonly rules:LinkedPuppetFeatherCore;
 readonly root=new Group();
 readonly scene=new Scene();
 readonly camera=new PerspectiveCamera(65,1,.075,70);
 readonly surface=makePuppet();
 readonly diving=makePuppet();
 readonly feather=new Group();
 readonly blinkGlow=new Mesh(new RingGeometry(.35,.40,36),shine(0x9fe6be,.88));
 readonly plane:ShaderMaterial;
 readonly pulse:PointLight;
 private readonly look=V();
 private readonly relative=V();
 private readonly drawLine=V();
 private readonly horizon=V();
 private down=false;
 private elapsed=0;
 private cursor=0;
 private grabbed=0;
 constructor(host:{add:(g:Group)=>unknown},readonly mark:Vector3,private notify:(s:string)=>void,private sound:(s:string,n:number)=>void){
  this.rules=new LinkedPuppetFeatherCore(mark);
  host.add(this.root);this.root.add(this.surface.g);this.surface.g.visible=false;
  const pad=new Mesh(new RingGeometry(1.01,1.08,46),shine(0x93bcb3,.64));pad.position.copy(mark).add(V(0,.09,0));pad.rotation.x=-Math.PI/2;this.root.add(pad);
  this.scene.background=new Color(0x102c40);this.scene.fog=new FogExp2(0x102c40,.060);
  this.scene.add(new HemisphereLight(0xb4f0fb,0x304953,2.26));
  const sunlight=new PointLight(0xa6ecdc,67,30,1.6);sunlight.position.set(5,3,-8.5);this.scene.add(sunlight);
  this.pulse=new PointLight(0x85ffc0,5.7,5.2,2);
  this.scene.add(this.pulse,this.feather,this.diving.g,this.blinkGlow);
  for(let i=0;i<12;i++){
   const u=i/11,s=Math.sin(u*Math.PI),y=u*1.34-.65;
   const leaf=new Mesh(new OctahedronGeometry(1),shine(0x84efaa,.5+.28*s));
   leaf.scale.set(.091+s*.095,.115,.044+s*.017);leaf.position.set(.18*u*u,y,.035*Math.sin(u*4));leaf.rotation.z=.18+.21*Math.sin(u*3);this.feather.add(leaf);
   for(const k of [-1,1]){
    const l=new Mesh(new BoxGeometry(.02,.207,.018),shine(k<0?0x93ffc2:0x38bf87,.64+.24*s));
    l.position.set(.16*u*u+k*s*.105,y-.052,k*.029);l.rotation.z=k*(.36+.69*s);this.feather.add(l)
   }
  }
  const haze=new Mesh(new RingGeometry(.42,.51,48),shine(0x5bf0ab,.072));haze.rotation.z=.55;this.feather.add(haze);
  this.plane=new ShaderMaterial({
   uniforms:{t:{value:0},bottom:{value:1}},
   vertexShader:'varying vec2 v; varying vec3 camPos; void main(){v=uv*41.;vec4 P=modelViewMatrix*vec4(position,1.);camPos=P.xyz;gl_Position=projectionMatrix*P;}',
   fragmentShader:`uniform float t,bottom;varying vec2 v;varying vec3 camPos;
    void main(){float d=length(camPos);vec2 p=v; float a=sin(p.x*2.3+.7*sin(p.y*1.6+t*.7)+t*.9);
    float b=sin(p.y*2.2+.8*sin(p.x*1.5-t*.53)-t*.71);
    float c=pow(1.-clamp(abs(a+b)*.66,0.,1.),5.);
    float ripple=.5+.24*sin(p.x*16.+p.y*9.+sin(p.x*3.4+t*.021)*1.7)+.15*sin(p.x*19.-p.y*15.2);
    float sand=fract(sin(dot(floor(v*22.),vec2(12.9898,78.233)))*43758.5453);
    vec3 base=mix(vec3(.005,.035,.063),vec3(.014,.047,.053),bottom);
    vec3 lit=base+ripple*vec3(.009,.016,.015)+c*vec3(.024,.071,.069)*(1.+(1.-bottom)*1.8);
    lit+=bottom*(sand-.48)*vec3(.008,.012,.011);
    lit=mix(lit,vec3(.00518,.02518,.05127),smoothstep(3.,23.,d));
    gl_FragColor=vec4(lit,1.);
    #include <colorspace_fragment>
    }`,side:DoubleSide,toneMapped:false
  });
  for(const isFloor of [true,false]){
   const m=this.plane.clone();m.uniforms=this.plane.uniforms; // the clock is shared
   m.uniforms={t:this.plane.uniforms.t,bottom:{value:isFloor?1:0}};
   const layer=new Mesh(new PlaneGeometry(72,77),m);layer.rotation.x=-Math.PI/2;layer.position.set(0,isFloor?-5.77:1.70,-10.1);
   this.scene.add(layer);
  }
  const grains=new Float32Array(166*3);
  for(let i=0;i<166;i++){grains[i*3]=Math.sin(i*18.832)*10;grains[i*3+1]=-2.3+Math.sin(i*39.29)*3.05;grains[i*3+2]=-11+Math.cos(i*70.114)*13;}
  const partic=new BufferGeometry();partic.setAttribute('position',new Float32BufferAttribute(grains,3));
  this.scene.add(new Points(partic,new PointsMaterial({color:0xa1bed0,size:.024,opacity:.56,transparent:true,depthWrite:false})));
  this.blinkGlow.visible=false;
 }
 get ownsView(){return ['linked','blink','observed'].includes(this.rules.phase)}
 get promptKey(){const r=this.rules;return r.phase==='idle'||r.phase==='released'?'F':r.phase==='summoned'||r.phase==='linked'&&!r.landed?'K':r.phase==='linked'?'Q':r.phase==='observed'?'X':null}
 get cue(){
  const r=this.rules;
  if(r.phase==='idle'||r.phase==='released')return 'F 放出人形傀儡 · 本体不能随傀儡入海';
  if(r.phase==='summoned')return 'K 联通傀儡分神，手和镜头切到傀儡';
  if(r.phase==='linked'&&!r.landed)return this.down?'正在下潜 · 摇杆／WASD 控制傀儡，不移动本体':'再按 K 开始下潜，摇杆／WASD 控制；X 断开返回';
  if(r.phase==='linked')return '傀儡视野 · 靠近青羽并面向它 Q 伸手；本体仍在上方';
  if(r.phase==='blink')return '指尖刚触及光，羽在原处消失了';
  return '青羽在远处重新浮现，手里仍空 · X 收回视角和操控';
 }
 operate(key:string,p:Player,yaw:number){
  const r=this.rules;
  if(key==='F'&&p.mode==='ground'&&r.summon(p.position)){this.down=false;this.cursor=0;this.grabbed=0;this.sound('soar',.42);return true}
  if(key==='K'&&r.link(p.position)){p.velocity.set(0,0,0);return true}
  if(key==='K'&&this.ownsView){this.down=!this.down;return true}
  if(key==='Q'&&r.grasp(yaw)){this.grabbed=.72;this.sound('kindle',.45);return true}
  if(key==='X'&&r.release()){this.down=false;this.sound('land',.32);return true}
  return false;
 }
 tick(dt:number,p:Player,axes:readonly[number,number],yaw:number){
  const r=this.rules;
  this.elapsed+=dt;this.grabbed=Math.max(0,this.grabbed-dt);this.plane.uniforms.t.value=this.elapsed;
  const target=r.center.y-3.25;
  const vertical=this.down?Math.max(-1,Math.min(.85,(target-r.remote.y)*1.7)):0;
  r.tick(dt,[axes[0],axes[1],vertical],yaw,p.position);
  this.surface.g.visible=r.phase==='summoned';
  if(this.surface.g.visible){this.surface.g.position.copy(r.remote);this.surface.g.rotation.y=-yaw}
  this.diving.g.position.copy(r.remote).sub(this.mark);this.diving.g.rotation.y=-yaw;
  this.diving.g.rotation.x=.11-.25*r.velocity.y-.085*Math.sin(this.elapsed*4);
  this.diving.arm.rotation.x=this.grabbed>0?.37+1.2*Math.sin(Math.PI*this.grabbed/.72):.17+.36*Math.sin(this.elapsed*6);
  this.feather.position.copy(r.feather).sub(this.mark);
  this.feather.rotation.set(.18*Math.sin(this.elapsed*2),this.elapsed*.83,Math.sin(this.elapsed*1.3)*.63);
  this.feather.visible=r.landed&&r.phase!=='blink'&&this.ownsView;
  this.pulse.position.copy(this.feather.position);this.pulse.intensity=this.feather.visible?7.1+1.1*Math.sin(this.elapsed*5):0;
  this.blinkGlow.visible=r.phase==='blink';
  if(this.blinkGlow.visible){this.blinkGlow.position.copy(r.trace).sub(this.mark);this.blinkGlow.scale.setScalar(1.02+3.9*(.72-this.grabbed));this.blinkGlow.material.opacity=.85*this.grabbed;}
  for(;this.cursor<r.events.length;this.cursor++){
   const e=r.events[this.cursor];
   if(e==='fingertips-contact-then-feather-shifts')this.notify('傀儡指尖已触到青光，手却没有抓住。');
   if(e==='feather-outside-reach-no-inventory')this.notify('青羽在别处现身，不是韩立或傀儡施了遁术。');
  }
 }
 view(width:number,height:number,yaw:number){
  const narrow=width/Math.max(1,height)<.86,r=this.rules;
  this.relative.copy(r.cameraPoint).sub(this.mark);
  this.look.copy(this.relative).add(this.drawLine.set(Math.sin(yaw)*1.32,r.landed?-.32:.16,-Math.cos(yaw)*1.32));
  this.camera.position.copy(this.relative).add(this.horizon.set(-Math.sin(yaw)*4.45+(narrow?.65:1.28),narrow?1.55:1.96,Math.cos(yaw)*4.45));
  this.camera.aspect=width/Math.max(1,height);this.camera.fov=narrow?74:60;
  this.camera.updateProjectionMatrix();this.camera.lookAt(this.look);
  return {scene:this.scene,camera:this.camera};
 }
}
