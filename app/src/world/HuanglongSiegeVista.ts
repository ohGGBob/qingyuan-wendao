import * as T from 'three';
import {warBeast,warDrum} from './HuanglongWarAssets';
import type {WindBasinCue} from './HuanglongWindBasin';

export type SiegeView='off'|'outside'|'heard'|'rear';
export type SiegeWorldCue=Readonly<{mode:SiegeView;age:number;clock:number;night?:number}>;
export type SiegeMistCue=Readonly<{view?:Exclude<SiegeView,'off'>|'breach'|'wind';wind?:WindBasinCue;roll?:number;aura?:number;age?:number;breaches?:readonly number[];subject?:T.Vector3;subjectRadius?:number;firstWristDepthOnly?:true}>;

// Staging coordinates in the compressed game map, not novel distances.
// +Z faces the mountain; both positions are genuinely beyond the veil.
export const SIEGE_BEAST={x:2.8,y:47.4,z:-66,yaw:.42} as const;
export const SIEGE_DRUM={x:-7.8,y:46,z:-63.2,yaw:.53} as const;
export const SIEGE_SEAT=[0,4.607,.61] as const;
export const SIEGE_RHYTHM={drum:[.36,.72,1.02,1.33],pressure:.59,roar:1.64,roll:1.8,settled:3.03} as const;

const {smootherstep:s,clamp}=T.MathUtils;
const finite=(x:number)=>Number.isFinite(x);
const envelope=(x:number,a:number,b:number,c:number,d:number)=>s(x,a,b)*(1-s(x,c,d));

// This is a sheet of cues, not a source of chapter progression. A locked,
// paused frame can be repeated safely; a replay of the exterior never
// triggers the subsequent rumble. Times are game staging, not captions.
export function siegeWorldSample(mode:SiegeView,age:number,reduced:boolean){
 const valid=finite(age)&&age>=0;
 const hear=valid&&mode==='heard';
 const outside=valid&&mode==='outside';
 const drum=hear&&age>=SIEGE_RHYTHM.drum[0];
 const aura=hear&&age>=SIEGE_RHYTHM.pressure;
 const roar=hear&&age>=SIEGE_RHYTHM.roar;
 const rolled=hear&&age>=SIEGE_RHYTHM.roll;
 const pressure=hear?envelope(age,.59,.89,1.66,2.13):0;
 const roll=hear?envelope(age,1.80,2.11,2.35,SIEGE_RHYTHM.settled)*(reduced?.37:1):0;
 return {outside,drum,aura,roar,rolled,pressure,roll};
}
const absent=siegeWorldSample('off',0,false);

// Two shallow sheets and two curled fronts, in one depth-tested bank.
// Wide cloud beneath the beast and a smaller shelf under the drum stand.
// No screen-space sprite, depth modification, or visibility through mist.
function blueShelf(parent:T.Group,compact:boolean){
 const pos:number[]=[],uv:number[]=[],ix:number[]=[],tone:number[]=[];
 const n=compact?18:30,row=compact?6:11;
 const layer=(x:number,y:number,z:number,hx:number,dz:number,strength:number,j:number)=>{
  const from=pos.length/3;
  for(let i=0;i<=row;i++)for(let k=0;k<=n;k++){
   const a=i/row,b=k/n,t=2*b-1,u=2*a-1;
   const roll=Math.cos(3.16*t+.51*j)*.29+Math.sin(6.26*t+.81*j)*.17;
   const h=(.62-.62*t*t)*(.88-.28*u*u)+roll+s(u,-.3,.8)*j*.097;
   pos.push(x+t*hx+(j%2?.32:-.24)*s(u,-1,1),y+h,z+u*dz);
   uv.push(b,a);tone.push(strength);
   if(i&&k){
    const l=from+(n+1)*i+k;
    ix.push(l-n-2,l-1,l,l-n-2,l,l-n-1);
   }
  }
 };
 const b=SIEGE_BEAST,d=SIEGE_DRUM;
 layer(b.x,b.y-.65,b.z,7.85,8.60,.59,0);
 layer(b.x+.5,b.y-.41,b.z-.66,7.05,7.32,.41,1);
 layer(d.x-.22,d.y-.45,d.z-.45,3.15,2.83,.47,2);
 layer(d.x+.12,d.y-.21,d.z-.09,2.51,2.38,.33,3);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('density',new T.Float32BufferAttribute(tone,1));
 g.setIndex(ix);g.computeBoundingSphere();
 const material=new T.ShaderMaterial({
  name:'阵外 · 冷蓝雾脚',transparent:true,side:T.DoubleSide,depthTest:true,depthWrite:false,
  uniforms:{tide:{value:0},night:{value:0}},
  vertexShader:`
   attribute float density;
   varying vec2 st;
   varying vec3 wp;
   varying float depth;
   void main(){
    st=uv;
    wp=(modelMatrix*vec4(position,1.)).xyz;
    depth=density;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }
  `,
  fragmentShader:`
   uniform float tide,night;
   varying vec2 st;
   varying vec3 wp;
   varying float depth;
   void main(){
    vec2 inCloud=st*2.-1.;
    float r=length(inCloud*vec2(.97,.92));
    float edge=1.-smoothstep(.31,.965,r);
    float lobe=sin(wp.x*.93+wp.z*.62+tide*1.7)
              +.51*sin(wp.x*1.63-wp.z*.83+tide*.94)
              +.34*sin(wp.x*3.7+wp.z*1.46-tide*.68);
    float bend=.5+.5*sin(wp.z*1.18+.93*sin(wp.x*2.16+tide*.3)+tide*1.35);
    float soft=smoothstep(-.72,.71,lobe+.21);
    float w=pow(edge,1.50)*depth*(.24+.52*soft+.24*bend);
    if(w<.006)discard;
    vec3 colour=mix(vec3(.073,.17,.25),vec3(.39,.62,.71),soft*(.45+.27*bend));
    gl_FragColor=vec4(colour*(1.-night*.42),w);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }
  `,
 });
 const m=new T.Mesh(g,material);m.name='阵外 · 云脚';m.renderOrder=15;
 m.raycast=()=>{};parent.add(m);
 return {m,update(clock:number,night:number){
  material.uniforms.tide.value=clock;material.uniforms.night.value=night;
 },dispose(){m.removeFromParent();g.dispose();material.dispose()}};
}

function exterior(compact:boolean){
 const root=new T.Group();
 root.name='阵外镜头 · 巨犀与鼓台';
 root.visible=false;
 const beastBase=new T.Group(),drumBase=new T.Group();
 beastBase.position.set(SIEGE_BEAST.x,SIEGE_BEAST.y,SIEGE_BEAST.z);beastBase.rotation.y=SIEGE_BEAST.yaw;
 drumBase.position.set(SIEGE_DRUM.x,SIEGE_DRUM.y,SIEGE_DRUM.z);drumBase.rotation.y=SIEGE_DRUM.yaw;
 root.add(beastBase,drumBase);
 const material=new T.MeshStandardMaterial({name:'阵外 · 暗色皮革与旧木',roughness:.97,metalness:.015,vertexColors:true});
 const beast=warBeast(beastBase,compact,material),drum=warDrum(drumBase,compact,material);
 const shelf=blueShelf(root,compact);
 return {root,beastBase,beast,drum,shelf,dispose(){
  beast.geometry.dispose();drum.geometry.dispose();material.dispose();shelf.dispose();root.removeFromParent();root.clear();
 }};
}

export class HuanglongSiegeVista{
 readonly root=new T.Group();
 private vista?:ReturnType<typeof exterior>;
 private dead=false;
 private out=false;
 constructor(parent:T.Object3D,private reduced:boolean,private compact:boolean){
  this.root.name='黄龙山 · 重围外景';
  this.root.visible=false;
  parent.add(this.root);
 }
 update({mode,age,clock,night=0}:SiegeWorldCue){
  const sample=this.dead?absent:siegeWorldSample(mode,age,this.reduced);
  this.out=sample.outside;
  this.root.visible=this.out;
  if(this.out){
   if(!this.vista){this.vista=exterior(this.compact);this.root.add(this.vista.root);}
   const v=this.vista;
   v.root.visible=true;
   v.drum.visible=age>=15;
   v.shelf.update(this.reduced||!finite(clock)?0:clock,finite(night)?clamp(night,0,1):0);
  }else if(this.vista){
   this.vista.root.visible=false;
  }
  return {...sample,beast:this.out&&!!this.vista?.beast.visible};
 }
 // No world location is exposed to an inner camera or scripted selection.
 saddle(out:T.Vector3){
  if(!this.out||!this.vista)return out.set(NaN,NaN,NaN);
  return this.vista.beastBase.localToWorld(out.set(...SIEGE_SEAT));
 }
 hide(){
  this.out=false;
  this.root.visible=false;
  if(this.vista)this.vista.root.visible=false;
 }
 dispose(){
  if(this.dead)return;
  this.hide();this.dead=true;this.vista?.dispose();this.vista=undefined;
  this.root.removeFromParent();this.root.clear();
 }
}
