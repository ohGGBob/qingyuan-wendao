import * as T from 'three';

export type TwinRay=Readonly<{from:T.Vector3;tip:T.Vector3;via?:T.Vector3;gain?:number}>;
export type TwinPair=Readonly<{
 mode:'off'|'flight'|'join'|'strike';age:number;clock:number;
 silver:readonly [TwinRay,TwinRay];intercept?:readonly [TwinRay,TwinRay];
 crown?:T.Vector3;contact?:T.Vector3;clearY?:number;
}>;
export type TwinProof=Readonly<{silver:number;intercepts:number;joined:boolean;struck:boolean;clear:boolean}>;

const blank=()=>new T.Vector3();
const finite=(p:T.Vector3|undefined):p is T.Vector3=>!!p&&Number.isFinite(p.x+p.y+p.z);
const absent=(p:T.Vector3)=>p.set(NaN,NaN,NaN);
const smooth=(from:number,to:number,time:number)=>T.MathUtils.smoothstep(time,from,to);
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const silverLength=1.76;
const flight=0,red=1,blue=2,thunder=3;

const bladeVert=/* glsl */`
 attribute vec4 sigil;
 attribute vec3 facet;
 varying vec3 metal;
 varying vec3 alloy;
 varying vec4 mark;
 void main(){
  vec3 p=position;
  p.x*=sigil.y;
  alloy=position;
  metal=facet;
  mark=sigil;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
 }`;
const bladeFrag=/* glsl */`
 varying vec3 metal;
 varying vec3 alloy;
 varying vec4 mark;
 void main(){
  float len=-alloy.z;
  // The two silver inlays pull the reflection towards their meeting point.
  // Keep the engraved dark planes: pale mist + bloom used to erase the beaks.
  float spine=metal.x;
  float band=1.-smoothstep(.018,.080,abs(fract(.61*len+.55*mark.z)-.55));
  float cue=mark.w*(1.-smoothstep(.0,.67,len));
  vec3 steel=mix(vec3(.008,.026,.074),vec3(.64,.87,.99),spine);
  steel+=vec3(.08,.14,.20)*metal.y;
  vec3 brass=mix(vec3(.096,.036,.005),vec3(.97,.56,.13),spine);
  vec3 shade=mix(steel,brass,metal.z);
  shade+=spine*vec3(.32,.42,.52)*(.45*band+cue);
  gl_FragColor=vec4(shade,mark.x);
 }`;
const ribbonVert=/* glsl */`
 attribute vec3 turn;
 attribute vec4 ribbon;
 attribute float along;
 varying vec4 stroke;
 varying float s;
 void main(){
  vec4 eye=modelViewMatrix*vec4(position,1.);
  vec3 d=mat3(modelViewMatrix)*turn;
  vec2 a=d.xy*(-eye.z)+d.z*eye.xy;
  vec2 n=vec2(-a.y,a.x)*inversesqrt(max(1.e-13,dot(a,a)));
  eye.xy+=n*ribbon.x*max(-eye.z*.00054,ribbon.y);
  stroke=ribbon;s=along;
  gl_Position=projectionMatrix*eye;
 }`;
const ribbonFrag=/* glsl */`
 uniform float time;
 varying vec4 stroke;
 varying float s;
 void main(){
  float h=abs(stroke.x);
  float edge=1.-smoothstep(.53,1.,h);
  float core=1.-smoothstep(.06,.24+min(.09,.35*fwidth(stroke.x)),h);
  float wake=1.-smoothstep(.035,.155,abs(h-(.64+.087*sin(9.*s+3.*time))));
  // Broad coloured shoulders, narrow travelling seams. No white interceptor.
  float front=smoothstep(.63,.96,s);
  float tick=pow(.5+.5*cos(18.*s-7.*time),4.);
  vec3 tint,shine;
  if(stroke.w<.5){
   tint=vec3(.015,.12,.28);shine=vec3(.58,.90,1.);
  }else if(stroke.w<1.5){
   tint=vec3(.45,.011,.013);shine=vec3(1.03,.20,.039);
  }else if(stroke.w<2.5){
   tint=vec3(.013,.071,.35);shine=vec3(.048,.39,1.10);
  }else{
   tint=vec3(.024,.084,.38);shine=vec3(.71,.93,1.23);
  }
  float bolt=step(2.5,stroke.w);
  vec3 shade=mix(tint,shine,min(1.,.13+.22*front+.17*tick+core*.70+wake*.52));
  shade+=shine*core*(.32*bolt+.21*front);
  float alpha=edge*(.47+.39*front+.26*core+.31*wake);
  gl_FragColor=vec4(shade,stroke.z*min(1.,alpha));
 }`;
const flashVert=/* glsl */`
 attribute vec4 spark;
 varying vec2 glyph;
 varying vec4 flare;
 void main(){
  vec4 eye=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
  eye.xy+=position.xy*length(instanceMatrix[0].xyz);
  gl_Position=projectionMatrix*eye;
  glyph=uv*2.-1.;flare=spark;
 }`;
const flashFrag=/* glsl */`
 varying vec2 glyph;
 varying vec4 flare;
 void main(){
  float t=length(glyph),a=atan(glyph.y,glyph.x)+flare.y;
  float star=pow(abs(cos(a*2.)),14.)*exp(-3.3*t);
  star+=.25*pow(abs(cos(a*4.+.28)),9.)*exp(-4.2*t);
  float ray=(.059+1.18*star+.85*exp(-13.*t))*(1.-smoothstep(.21,1.,t));
  vec3 paint=mix(vec3(.14,.41,.93),vec3(1.08,1.32,1.6),exp(-4.*t));
  gl_FragColor=vec4(paint,ray*flare.x);
 }`;

// An imagined silhouette, not a physical weapon rig. There are no blade
// vertices beyond the tip (local z=0): the following strike is light only.
function ghostShape(){
 // One instanced, mirrored relief. The curved wing is separate from the
 // spine to leave a slit of sky between them. Relief rises only in +Y so
 // the original crown clearance bound still covers every vertex.
 const pos:number[]=[],metal:number[]=[],idx:number[]=[];
 type Station=[length:number,left:number,crest:number,right:number,rise:number];
 function ridge(rows:Station[],inlay=false){
  const first=pos.length/3;
  const section=[0,.12,.36,.48,.52,.87,1];
  const light=inlay?[.05,.56,.76,1.,.88,.29,.05]:[.01,.16,.88,1.,.26,.06,.012];
  const depth=[0,.22,.65,1,1,.28,0];
  const n=section.length;
  for(const [row,[l,x0,x1,x2,rise]] of rows.entries()){
   for(let c=0;c<n;c++){
    const v=section[c]*2;
    const x=v<=1?T.MathUtils.lerp(x0,x1,v):T.MathUtils.lerp(x1,x2,v-1);
    pos.push(x,rise*depth[c],-l);
    metal.push(light[c],c===5?.32:0,inlay?1:0);
    if(!row||!c)continue;
    const i=first+n*row+c;
    idx.push(i-n-1,i-n,i-1,i-1,i-n,i);
   }
  }
 }
 ridge([[0,0,0,0,0],[.30,-.116,-.006,.119,.092],[.48,-.117,0,.101,.124],
  [.65,-.093,0,.159,.104],[.71,-.070,0,.078,.095],[.84,-.059,0,.061,.071],
  [1.47,-.046,0,.042,.058],[1.61,-.086,-.009,.069,.052],[silverLength,-.027,-.027,-.027,0]]);
 ridge([[.255,-.111,-.108,-.105,.011],[.354,-.238,-.157,-.085,.060],
  [.505,-.339,-.210,-.096,.104],[.652,-.427,-.287,-.185,.067],
  [.749,-.468,-.406,-.278,.034],[.866,-.484,-.484,-.484,0]]);
 // Engraved collars break up the dark shaft rather than using a glow shell.
 for(const z of [.695,.82,1.48]){
  const w=z<1?.110:.073;
  ridge([[z-.031,-w*.60,0,w*.60,.088],[z,-w,0,w,.102],
   [z+.031,-w*.65,0,w*.65,.086]],true);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('facet',new T.Float32BufferAttribute(metal,3));
 g.setIndex(idx);g.computeBoundingBox();
 return g;
}
function instances(g:T.BufferGeometry,name:string,key:string,vertexShader:string,fragmentShader:string){
 const ar=new T.InstancedBufferAttribute(new Float32Array(8),4).setUsage(T.DynamicDrawUsage);
 g.setAttribute(key,ar);
 const mat=new T.ShaderMaterial({name,vertexShader,fragmentShader,uniforms:{time:{value:0}},
  side:T.DoubleSide,transparent:true,depthWrite:false,depthTest:true,toneMapped:false,forceSinglePass:true});
 const mesh=new T.InstancedMesh(g,mat,2);mesh.count=0;mesh.visible=false;mesh.name=name;
 mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 return {mesh,ar};
}
function ribbons(samples:number){
 const g=new T.BufferGeometry(),idx:number[]=[];
 const cap=samples*9*2;
 const buf=(key:string,size:number)=>{
  const s=new T.BufferAttribute(new Float32Array(cap*size),size).setUsage(T.DynamicDrawUsage);
  g.setAttribute(key,s);return s;
 };
 const at=buf('position',3),dir=buf('turn',3),data=buf('ribbon',4),u=buf('along',1);
 for(let row=0;row<9;row++)for(let j=0;j<samples-1;j++){
  const a=(row*samples+j)*2;
  idx.push(a,a+1,a+2,a+2,a+1,a+3);
 }
 g.setIndex(idx);g.setDrawRange(0,0);
 const mat=new T.ShaderMaterial({
  name:'双银戈 · 银弧红蓝行迹',vertexShader:ribbonVert,fragmentShader:ribbonFrag,
  uniforms:{time:{value:0}},side:T.DoubleSide,transparent:true,depthWrite:false,depthTest:true,
  toneMapped:false,forceSinglePass:true,
 });
 const mesh=new T.Mesh(g,mat);mesh.visible=false;mesh.frustumCulled=false;
 return {g,mat,mesh,at,dir,data,u};
}

/** Fictional Chapter 738 effects only. Physical input/frames/retry live in
 * the owning stage. Silver shapes cannot substitute for the real crown proof,
 * the interception does not show contact, and only the bolt touches brow. */
export class HuanglongSilverPair {
 private readonly plates=instances(ghostShape(),'两点银戈','sigil',bladeVert,bladeFrag);
 private readonly flashes=instances(new T.PlaneGeometry(2,2),'银戈交鸣 · 闪锋','spark',flashVert,flashFrag);
 private readonly traces;
 private readonly strokes:number;
 private readonly live=[blank(),blank()];
 private readonly arrows=[blank(),blank()];
 private readonly head=blank();
 private readonly center=blank();
 private readonly p=blank();
 private readonly q=blank();
 private readonly direction=blank();
 private readonly zero=new T.Quaternion();
 private readonly rotate=new T.Quaternion();
 private readonly scale=new T.Vector3(1,1,1);
 private readonly transform=new T.Matrix4();
 private readonly orientation=new T.Euler(0,0,0,'YXZ');
 private readonly proof={silver:0,intercepts:0,joined:false,struck:false,clear:false};
 private n=0;private ended=false;
 constructor(parent:T.Object3D,private reduced:boolean,private compact:boolean){
  this.strokes=compact||reduced?16:25;
  this.traces=ribbons(this.strokes);
  this.plates.mesh.renderOrder=43;this.traces.mesh.renderOrder=42;this.flashes.mesh.renderOrder=44;
  parent.add(this.plates.mesh,this.traces.mesh,this.flashes.mesh);
  this.reset();
 }
 private reset(){
  this.n=0;
  this.proof.silver=this.proof.intercepts=0;
  this.proof.joined=this.proof.struck=this.proof.clear=false;
  for(const p of [...this.live,...this.arrows,this.head])absent(p);
  for(const a of [this.plates,this.flashes]){a.mesh.count=0;a.mesh.visible=false}
  this.traces.mesh.visible=false;this.traces.g.setDrawRange(0,0);
 }
 private strength(x:TwinRay|undefined){
  return x&&finite(x.from)&&finite(x.tip)&&Number.isFinite(x.gain??1)?clamp(x.gain??1):0;
 }
 private placeRay(r:TwinRay,index:number,hand:number,gain:number,safe:number,t:number,charge:number){
  const blade=this.plates;
  const v=finite(r.via)?r.via:r.from;
  this.direction.subVectors(r.tip,v);
  if(this.direction.lengthSq()<.00001)this.direction.subVectors(r.tip,r.from);
  if(this.direction.lengthSq()<.00001)this.direction.set(0,0,1);
  const yaw=Math.atan2(this.direction.x,this.direction.z);
  const slope=this.direction.y/Math.max(.01,this.direction.length());
  // Heads may bob. Exercise the exact sampled tip while never tilting a
  // trailing silhouette down through the locally reported safe height.
  const upMax=Math.max(0,Math.min(.24,(r.tip.y-safe)/silverLength));
  const tilt=Math.max(-.23,Math.min(upMax,slope));
  this.rotate.setFromEuler(this.orientation.set(-Math.asin(tilt),yaw,0,'YXZ'));
  this.transform.compose(r.tip,this.rotate,this.scale.set(1,1,1));
  blade.mesh.setMatrixAt(index,this.transform);
  blade.ar.setXYZW(index,gain,hand?1:-1,t,charge);
  this.trail(r.from,r.tip,finite(r.via)?r.via:undefined,gain*.70,flight,t,hand);
 }
 private path(out:T.Vector3,a:T.Vector3,b:T.Vector3,g:T.Vector3|undefined,u:number,style:number,branch:number,clock:number){
  if(g){
   const v=1-u;
   out.copy(a).multiplyScalar(v*v).addScaledVector(g,2*u*v).addScaledVector(b,u*u);
  }else{
   out.lerpVectors(a,b,u);
  }
  if(u<=0||u>=1)return out;
  const oscillate=clock*(this.reduced?0:1);
  const aBand=Math.sin(Math.PI*u);
  if(style===thunder){
   const wobble=(branch===0?.084:.23)*(this.reduced?.67:1);
   out.x+=aBand*wobble*(1.04*Math.sin(35.*u+branch*4.22+oscillate*8.)+.51*Math.cos(73.*u+branch*3.0-oscillate*3.3));
   out.z+=aBand*wobble*(.78*Math.cos(27.*u+branch*2.52-oscillate*7.4)+.38*Math.sin(61.*u+branch*4.0+oscillate*3.2));
  }else{
   const wobble=(style===flight?.073:.044)*aBand;
   out.y+=wobble*Math.sin(u*24.3+branch*1.73+oscillate*3.4);
  }
  return out;
 }
 private trail(from:T.Vector3,to:T.Vector3,bend:T.Vector3|undefined,gain:number,style:number,clock:number,branch=0,reach=1){
  const m=this.traces,res=this.strokes;
  if(this.n>=9||gain<.012||reach<.009||from.distanceToSquared(to)<.000009)return false;
  for(let j=0;j<res;j++){
   const ratio=j/(res-1),f=ratio*reach;
   this.path(this.p,from,to,bend,f,style,branch,clock);
   const other=(j<res-1?ratio+.004:ratio-.004)*reach;
   this.path(this.q,from,to,bend,other,style,branch,clock);
   this.direction.subVectors(this.q,this.p);
   if(j===res-1)this.direction.negate();
   if(this.direction.lengthSq()<1e-8)this.direction.subVectors(to,from);
   this.direction.normalize();
   let width=.042+.096*ratio,fade=(.06+.94*smooth(.032,.68,ratio))*gain;
   if(style===flight)fade*=1-.78*smooth(.59,.97,ratio);
   if(style!==flight&&style!==thunder){
    // Pinch the red / blue heads at their true tips, not halfway down
    // either trail. This also avoids a flat cut at a close range.
    width=(.017+.129*ratio+.054*smooth(.55,.85,ratio))*(1-.965*smooth(.84,1,ratio));
    fade*=.99;
   }
   if(style===thunder){
    width=(branch===0?.168:.046)*(.22+.78*Math.sin(Math.PI*ratio)**.51)+.012;
    fade=gain*(.88+.12*Math.sin(Math.PI*ratio));
    if(branch)fade*=.38+.45*Math.sin(ratio*9.42+branch)**2;
   }
   const offset=(this.n*res+j)*2;
   for(let side=0;side<2;side++){
    const i=offset+side;
    m.at.setXYZ(i,this.p.x,this.p.y,this.p.z);
    m.dir.setXYZ(i,this.direction.x,this.direction.y,this.direction.z);
    m.data.setXYZW(i,side?1:-1,width,fade,style);
    m.u.setX(i,f);
   }
  }
  this.n++;
  return true;
 }
 private gleam(slot:number,point:T.Vector3,r:number,alpha:number,turn:number){
  this.flashes.ar.setXYZW(slot,alpha,turn,0,0);
  this.transform.compose(point,this.zero,this.scale.set(r,r,r));
  this.flashes.mesh.setMatrixAt(slot,this.transform);
 }
 update(x:TwinPair):TwinProof{
  this.reset();
  const mode=x.mode,t=x.age,clock=x.clock;
  const contract=mode==='flight'||mode==='join'||mode==='strike';
  const output=this.proof;
  if(this.ended||!contract||!(t>=0)||!Number.isFinite(t+clock))return output;
  const hint=x.contact;
  const limit=Number.isFinite(x.clearY)?Number(x.clearY):finite(hint)?hint.y+1.409:-1e4;
  // The metal gathers a travelling glint; it cannot signal a join early.
  const charge=mode==='join'?smooth(.025,.34,t):mode==='strike'?1-smooth(.04,.35,t):0;
  let clearance=true;
  for(let i=0;i<2;i++){
   const r=x.silver[i],k=this.strength(r);
   if(k<=.018)continue;
   this.live[i].copy(r.tip);
   clearance&&=r.tip.y>=limit-.00001;
   this.placeRay(r,output.silver,i,k,limit,this.reduced?0:clock,charge);
   output.silver++;
  }
  output.clear=clearance&&output.silver===2;
  if(x.intercept)for(let i=0;i<2;i++){
   const r=x.intercept[i],k=this.strength(r);
   if(k<=.018)continue;
   if(this.trail(r.from,r.tip,finite(r.via)?r.via:undefined,k,i===0?red:blue,clock,i)){
    this.arrows[i].copy(r.tip);output.intercepts++;
   }
  }
  const a=this.live[0],b=this.live[1];
  const joinPoint=x.crown;
  const clash=mode==='join'||mode==='strike';
  output.joined=clash&&output.clear&&finite(joinPoint)&&a.distanceToSquared(joinPoint)<.31**2&&
   b.distanceToSquared(joinPoint)<.31**2&&a.distanceToSquared(b)<=.18**2;
  let sparks=0;
  if(output.joined){
   this.center.copy(a).lerp(b,.5);
   const prime=(.51+.49*smooth(0,.15,t))*(1-smooth(.32,.77,t));
   if(prime>.014){this.gleam(sparks++,this.center,.78+.17*smooth(.08,.26,t),prime,.34)}
   if(mode==='strike'&&finite(hint)&&hint.y<this.center.y-1.10){
    const step=smooth(0,.22,t);
    const intensity=smooth(.011,.108,t)*(1-smooth(.37,.91,t));
    if(step>.009&&intensity>.015){
     if(this.trail(this.center,hint,undefined,intensity,thunder,clock,0,step)){
      this.path(this.head,this.center,hint,undefined,step,thunder,0,clock);
      output.struck=step>=.999999&&this.head.distanceToSquared(hint)<1e-10;
     }
     if(!this.reduced){
      const flutter=this.compact?1:2;
      for(let i=1;i<=flutter;i++)this.trail(this.center,hint,undefined,intensity*.52,thunder,clock,i,step);
     }
     if(output.struck&&t<.64&&sparks<2){
      const fade=(1-smooth(.24,.63,t))*intensity;
      this.gleam(sparks++,hint,.58+.28*smooth(.20,.43,t),fade,.63);
     }
    }
   }
  }
  this.plates.mesh.count=output.silver;this.plates.mesh.visible=output.silver>0;
  this.plates.ar.needsUpdate=this.plates.mesh.instanceMatrix.needsUpdate=true;

  this.flashes.mesh.count=sparks;this.flashes.mesh.visible=sparks>0;
  this.flashes.ar.needsUpdate=this.flashes.mesh.instanceMatrix.needsUpdate=true;
  const m=this.traces;
  m.mesh.visible=this.n>0;
  m.g.setDrawRange(0,this.n*(this.strokes-1)*6);
  m.mat.uniforms.time.value=this.reduced?0:clock;
  m.at.needsUpdate=m.dir.needsUpdate=m.data.needsUpdate=m.u.needsUpdate=true;
  return output;
 }
 tip(i:number,out:T.Vector3){return (i===0||i===1)&&finite(this.live[i])?out.copy(this.live[i]):absent(out)}
 interceptor(i:number,out:T.Vector3){return (i===0||i===1)&&finite(this.arrows[i])?out.copy(this.arrows[i]):absent(out)}
 boltTip(out:T.Vector3){return finite(this.head)?out.copy(this.head):absent(out)}
 dispose(){
  if(this.ended)return;
  this.ended=true;this.reset();
  for(const m of [this.plates.mesh,this.traces.mesh,this.flashes.mesh]){
   m.removeFromParent();m.geometry.dispose();m.material.dispose();
  }
 }
}
