import * as T from 'three';
import {inBlue,inBlack} from './HuanglongComet';
import type {Counter} from './HuanglongLightningRules';

const clamp=T.MathUtils.clamp;
const roundIntro=.42;
export const blackDuelSecondSight=3.04;
const w=2.52,d=1.51;
const netDir=inBlack.clone().sub(inBlue).normalize();
const rimDir=netDir.clone().cross(new T.Vector3(0,1,0));
const lateral=netDir.clone().multiplyScalar(.75).addScaledVector(rimDir,.66).normalize();
const forward=netDir.clone().multiplyScalar(.66).addScaledVector(rimDir,-.75).normalize();
const signed=(x:number): -1|1=>x<0?-1:1;
const firstLane=(x:number,danger:number)=>Math.abs(x)>1.00&&Math.abs(x-danger)>.76;
export type BlackDuelPhase='off'|'holding'|'warning'|'lash'|'recover'|'settling'|'ready';
export type BlackDuelFrame={
 stage:string; phase:BlackDuelPhase; position:T.Vector3; velocity:T.Vector3;
 guarded:boolean; tightReady:boolean; side:-1|0|1; lastHit:number; attempt:number;
 lateral:number; depth:number; danger:number; heat:number; flinch:number; lean:number; progress:number;
};

/** Input interpretation for the optional play adaptation, not a new move
 * or backstory. All displacement is confined to the air near the two existing
 * palms; the enemy remains in the original fixed net. */
export class BlackDuelMotion {
 readonly frame:BlackDuelFrame={stage:'',phase:'off',position:inBlue.clone(),velocity:new T.Vector3(),
  guarded:false,tightReady:false,side:0,lastHit:-1,attempt:0,lateral:0,depth:0,
  danger:0,heat:0,flinch:0,lean:0,progress:0};
 private vx=0;private vz=0;
 private seq=0;private age=0;private steady=0;
 private passed=false;private flareX=0;private flareZ=0;
 private secondAllowed=false;
 private secondOrigin=0;
 private clock=-1;
 private elapsed=-1;
 private begin(stage:string){
  const f=this.frame,from=f.stage,current=f.lateral;
  const next=stage==='surge'&&from==='net'&&f.guarded;
  const release=stage==='flare'&&from==='surge'&&f.tightReady;
  this.seq=stage==='net'?1:next?2:0;
  f.stage=stage;f.phase=this.seq?'holding':'off';f.lastHit=-1;f.attempt=0;
  this.age=this.steady=this.vx=this.vz=0;this.passed=false;this.secondAllowed=false;
  this.secondOrigin=next?current:0;
  f.side=next?signed(-current):0;f.guarded=f.tightReady=false;
  this.flareX=release?current:0;this.flareZ=release?f.depth:0;
  if(!next&&!release)f.lateral=f.depth=0;
  f.danger=f.lateral;f.heat=f.lean=f.flinch=f.progress=0;f.velocity.set(0,0,0);
  this.place();
 }
 private place(){
  const f=this.frame;
  f.position.copy(inBlue).addScaledVector(lateral,f.lateral).addScaledVector(forward,f.depth);
 }
 private warn(){
  const f=this.frame;
  f.danger=this.seq===2?this.secondOrigin:f.lateral;f.attempt++;
  this.age=this.steady=0;this.passed=false;f.phase='warning';
 }
 private lane(){
  const f=this.frame;
  return this.seq===2? f.lateral*f.side>1.00&&Math.abs(f.lateral-f.danger)>1.20
   : firstLane(f.lateral,f.danger);
 }
 // A repeat warning can land so close to an edge that continuing
 // outwards never clears its gap. Give only an inward steering cue in
 // this case. Use the same physical rule, not the painted guide lanes.
 firstRetry(q:Counter){
  const f=this.frame,age=q.clock-this.clock,beat=q.elapsed-this.elapsed;
  if(this.seq!==1||f.stage!=='net'||q.stage!==f.stage||q.page!==0||f.phase!=='warning'||f.attempt<2||
    !Number.isFinite(age+beat)||age<0||age>=.081||beat<0||beat>=.081)return;
  const out=signed(f.danger);
  if(firstLane(w*out,f.danger))return;
  // Small finite-step release drift stays below the integrated drag
  // bound. Don't ask to stop if that coast crosses out of a safe strip.
  const x=f.lateral+this.vx/16,z=f.depth+this.vz/16;
  const stop=x/Math.max(1,Math.hypot(x/w,z/d));
  const release=firstLane(f.lateral,f.danger)&&firstLane(stop,f.danger)&&f.lateral*stop>0;
  return {side:signed(-out),release};
 }
 // Read-only HUD receipt. Use the same physical lane check as the
 // rebound, not the wider visual lane label or the prior cast's position.
 surgeFooting(q:Counter){
  const f=this.frame,age=q.clock-this.clock,beat=q.elapsed-this.elapsed;
  if(this.seq!==2||f.stage!=='surge'||q.stage!==f.stage||q.page!==0||
    !Number.isFinite(age+beat)||age<0||age>=.081||beat<0||beat>=.081||(f.side!==-1&&f.side!==1))return;
  return {side:f.side,onSide:this.lane()};
 }
 private pressed(ax:number,az:number){return Math.hypot(ax,az)>.13}
 private step(h:number,ax:number,az:number,clock:number){
  const f=this.frame;
  const oldX=f.lateral,oldZ=f.depth;
  const recovery=f.phase==='recover';
  this.vx+=(3.22*ax*(recovery?.44:1)-this.vx)*(1-Math.exp(-h*(ax?11:16)));
  this.vz+=(2.27*az*(recovery?.49:1)-this.vz)*(1-Math.exp(-h*(az?11:16)));
  let x=oldX+this.vx*h,z=oldZ+this.vz*h;
  const r=Math.hypot(x/w,z/d);
  if(r>1){x/=r;z/=r}
  f.lateral=x;f.depth=z;
  const ux=(x-oldX)/h,uz=(z-oldZ)/h;
  f.velocity.copy(lateral).multiplyScalar(ux).addScaledVector(forward,uz);
  this.age+=h;
  const warnTime=this.seq===2?1.66:1.18;
  const speed=Math.hypot(ux,uz);
  f.lean=clamp(ux/3.22,-1,1);
  f.heat=f.phase==='warning'?.18+.75*clamp(this.age/warnTime,0,1):f.phase==='lash'?1:0;
  f.flinch=recovery?Math.max(0,1-this.age/.48):0;
  f.progress=clamp(this.age/(f.phase==='warning'?warnTime:f.phase==='lash'?.23:f.phase==='recover'?.48:.20),0,1);
  if(f.phase==='warning'&&this.age>=warnTime){f.phase='lash';this.age=0;this.passed=this.lane()}
  if(f.phase==='lash'){
   this.passed&&=this.lane();
   if(this.age>=.23){
    this.age=0;
    if(this.passed){f.phase='settling';this.steady=0}
    else{f.phase='recover';f.lastHit=clock;f.flinch=1;this.steady=0}
   }
  }
  if(f.phase==='recover'&&this.age>=.48){f.flinch=0;this.warn()}
  if(f.phase==='settling'||f.phase==='ready'){
   if(!this.lane()){this.warn()}
   else if(speed>.24||this.pressed(ax,az)){
    this.steady=0;f.phase='settling';
   }else{
    this.steady+=h;
    if(this.steady>=.20)f.phase='ready';
   }
  }
  f.guarded=this.seq===1&&f.phase==='ready';
  f.tightReady=this.seq===2&&f.phase==='ready';
 }
 update(q:Counter,dt:number,axes:readonly [number,number],shielded=false):BlackDuelFrame{
  const f=this.frame;
  if(!Number.isFinite(q.clock+q.elapsed)||q.elapsed<0||q.clock<0||q.page!==0||q.clock+.00001<this.clock||
     q.stage===f.stage&&q.elapsed+.00001<this.elapsed){
   this.begin('');this.clock=this.elapsed=-1;return f;
  }
  const stage=q.stage;
  const fresh=q.clock>this.clock+.000001||f.stage!==stage;
  this.clock=q.clock;this.elapsed=q.elapsed;
  if(f.stage!==stage)this.begin(stage);
  const h=Number.isFinite(dt)?clamp(dt,0,.08):0;
  if(stage==='flare'){
   const blend=1-T.MathUtils.smootherstep(q.elapsed,0,.65);
   const oldX=f.lateral,oldZ=f.depth;
   f.lateral=this.flareX*blend;f.depth=this.flareZ*blend;
   if(h>0)f.velocity.copy(lateral).multiplyScalar((f.lateral-oldX)/h).addScaledVector(forward,(f.depth-oldZ)/h);
   this.place();
   return f;
  }
  if(!fresh||!h||!this.seq)return f;
  this.secondAllowed ||= shielded;
  if(f.phase==='holding'){
   if(q.elapsed<(this.seq===1?roundIntro:blackDuelSecondSight)||this.seq===2&&!this.secondAllowed)return f;
   this.warn();
  }
  let x=Number.isFinite(axes[0])?clamp(axes[0],-1,1):0,z=Number.isFinite(axes[1])?clamp(axes[1],-1,1):0;
  const mag=Math.max(1,Math.hypot(x,z));x/=mag;z/=mag;
  for(let left=h;left>1e-7;){const slice=Math.min(left,1/60);left-=slice;this.step(slice,x,z,q.clock-left)}
  this.place();
  return f;
 }
}

export const blackDuelLimits={width:w,depth:d,origin:inBlue.clone(),right:lateral.clone(),forward:forward.clone(),openAt:roundIntro,secondAt:blackDuelSecondSight};

export function blackDuelView(q:Counter,aspect:number,position:T.Vector3,reduced:boolean){
 const safeAspect=clamp(Number.isFinite(aspect)?aspect:1.6,.29,3.7);
 const narrow=1-T.MathUtils.smootherstep(safeAspect,.50,1.22);
 const focus=inBlue.clone().addScaledVector(netDir,2.72);
 const move=position.clone().sub(inBlue);
 focus.addScaledVector(lateral,.21+(reduced?.38:.49)*move.dot(lateral));
 focus.addScaledVector(forward,(reduced?.14:.25)*move.dot(forward));
 focus.y+=1.06;
 const fov=43+25*narrow;
 const distance=Math.max(10.25,5.94/(safeAspect*Math.tan(fov*Math.PI/360)));
 const eye=focus.clone().addScaledVector(forward,-distance);
 eye.y+=1.88+1.24*narrow;
 return {eye,focus,fov,shot:'huanglong-bolt-live-'+q.stage,blend:1,allowReduced:true};
}


const guideVertex=/* glsl */`
 varying vec2 at;
 void main(){
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  at=(uv-.5)*vec2(5.76,3.52);
 }`;
const guideFragment=/* glsl */`
 uniform float lineAt, side, heat, brace, shake, opacity;
 varying vec2 at;
 void main(){
  float q=length(at/vec2(2.52,1.51));
  float rim=smoothstep(.935,.985,q)*(1.-smoothstep(.994,1.021,q));
  float trim=max(.16,smoothstep(.995,1.035,abs(at.x)));
  float gap=abs(at.x-lineAt);
  float lane=(1.-smoothstep(.54,.86,gap))*(1.-smoothstep(.83,.99,q));
  float edge=smoothstep(.59,.64,gap)*(1.-smoothstep(.69,.76,gap));
  float permitted=step(-.003,at.x*side);
  float safe=smoothstep(.98,1.24,abs(at.x))*(1.-smoothstep(.91,1.,q))*permitted;
  vec2 p=vec2(abs(at.x)-1.78,at.y);
  float mark=1.-smoothstep(.046,.083,abs(abs(p.y)*.41+p.x-.21));
  mark*=1.-smoothstep(.23,.34,abs(p.y));
  float b=clamp(max(heat,shake),0.,1.);
  float cold=(.17+.21*brace)*safe+(.21+.33*brace)*safe*mark+.095*rim*trim;
  float warm=(.32*lane+.29*edge*(1.-smoothstep(.90,1.02,q)))*b;
  vec3 jade=mix(vec3(.17,.60,.54),vec3(.47,.96,.81),brace);
  vec3 amber=mix(vec3(.57,.31,.083),vec3(1.,.66,.25),b);
  gl_FragColor=vec4(mix(jade,amber,warm/max(.001,cold+warm)),min(.74,cold+warm)*opacity);
 }`;
const waveVertex=/* glsl */`
 uniform vec3 a,b,handA,handB;
 uniform float travel,heat,detail,waveTime;
 varying vec3 brush;
 void main(){
  bool second=position.z>.5;
  vec3 start=second?b:a;
  vec3 end=second?handB:handA;
  float t=position.x;
  vec3 p=mix(start,end,t);
  float braid=t*23.+waveTime*8.+(second?2.:0.);
  p.y+=sin(3.14159*t)*(sin(braid)*.079*detail+(second?.13:-.16));
  p.x+=sin(3.14159*t)*cos(braid)*.058*detail;
  vec4 eye=modelViewMatrix*vec4(p,1.);
  vec3 d=mat3(modelViewMatrix)*(end-start);
  vec2 dir=d.xy*(-eye.z)+d.z*eye.xy;
  vec2 n=vec2(-dir.y,dir.x)*inversesqrt(max(1.e-12,dot(dir,dir)));
  float front=1.-smoothstep(.016,.185,abs(t-travel));
  eye.xy+=n*position.y*(.041+.074*front);
  brush=vec3(position.y,front,heat);
  gl_Position=projectionMatrix*eye;
 }`;
const waveFragment=/* glsl */`
 varying vec3 brush;
 void main(){
  float edge=1.-smoothstep(.17,1.,abs(brush.x));
  float core=pow(edge,2.);
  vec3 gold=mix(vec3(.91,.26,.037),vec3(1.,.82,.36),core);
  gl_FragColor=vec4(gold,brush.y*brush.z*edge*.77);
 }`;

function coloredGuide(){
 const g=new T.BufferGeometry();
 const points=[] as number[];
 const a=inBlue.clone().add(new T.Vector3(0,.027,0));
 for(const [x,z] of [[-2.88,-1.76],[2.88,-1.76],[-2.88,1.76],[2.88,1.76]]){
  const p=a.clone().addScaledVector(lateral,x).addScaledVector(forward,z);
  points.push(p.x,p.y,p.z);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));
 g.setIndex([0,2,1,2,3,1]);
 const material=new T.ShaderMaterial({name:'黄龙山 · 引弧站位示意',side:T.DoubleSide,forceSinglePass:true,
  transparent:true,depthWrite:false,toneMapped:false,vertexShader:guideVertex,fragmentShader:guideFragment,
  uniforms:{lineAt:{value:0},side:{value:0},heat:{value:0},brace:{value:0},shake:{value:0},opacity:{value:1}}
 });
 return new T.Mesh(g,material);
}

function returnWave(steps:number){
 const g=new T.BufferGeometry(),points=[] as number[],tri=[] as number[];
 for(let arc=0;arc<2;arc++)for(let i=0;i<=steps;i++){
  const k=points.length/3;
  points.push(i/steps,-1,arc,i/steps,1,arc);
  if(i<steps)tri.push(k,k+2,k+1,k+2,k+3,k+1);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(tri);
 const p=()=>new T.Vector3();
 const material=new T.ShaderMaterial({
  name:'黄龙山 · 金弧回震',side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
  toneMapped:false,vertexShader:waveVertex,fragmentShader:waveFragment,
  uniforms:{a:{value:p()},b:{value:p()},handA:{value:p()},handB:{value:p()},
    heat:{value:0},travel:{value:0},detail:{value:1},waveTime:{value:0}}
 });
 const mesh=new T.Mesh(g,material);
 mesh.frustumCulled=false;
 return mesh;
}

/** Two local overlays, both depth tested. Gold feedback stays attached to the
 * existing hand→knot arc. No new enemy attack or free combat reward. */
export class HuanglongBlackDuel extends BlackDuelMotion {
 private readonly guides=coloredGuide();
 private readonly wave;
 private dead=false;
 constructor(parent:T.Object3D,private reduced:boolean,compact:boolean){
  super();this.wave=returnWave(compact||reduced?14:24);
  this.guides.renderOrder=21;this.wave.renderOrder=32;
  this.guides.visible=this.wave.visible=false;
  parent.add(this.guides,this.wave);
 }
 render(first:T.Vector3,second:T.Vector3,knotA:T.Vector3,knotB:T.Vector3,clock:number){
  if(this.dead)return;
  const f=this.frame;
  const showing=f.phase!=='holding'&&f.phase!=='off'&&Number.isFinite(clock+f.lateral+f.depth);
  const u=this.guides.material.uniforms, v=this.wave.material.uniforms;
  this.guides.visible=showing;
  u.lineAt.value=f.danger;
  u.side.value=f.side;
  u.heat.value=f.heat;
  u.brace.value=f.phase==='ready'?1:f.phase==='settling'?.45:.08;
  u.shake.value=f.flinch;
  u.opacity.value=this.reduced?.94:1;
  this.wave.visible=showing&&(f.heat>.01||f.flinch>.05)&&
   Number.isFinite(first.lengthSq()+second.lengthSq()+knotA.lengthSq()+knotB.lengthSq());
  if(this.wave.visible){
   v.a.value.copy(knotA);v.b.value.copy(knotB);v.handA.value.copy(first);v.handB.value.copy(second);
   v.waveTime.value=this.reduced?0:clock;
   v.detail.value=this.reduced?.45:1;
   v.travel.value=f.phase==='recover'?1-.35*f.flinch:f.phase==='lash'?.41+.52*f.progress:.06+.31*f.heat;
   v.heat.value=f.phase==='recover'?.78*f.flinch:f.heat;
  }
 }
 dispose(){
  if(this.dead)return;
  this.dead=true;
  for(const mesh of [this.wave,this.guides]){
   mesh.visible=false;mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();
  }
 }
}
