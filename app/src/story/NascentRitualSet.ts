import * as T from 'three';
import {NASCENT_EXIT_Z,type NascentReceptionState,type NascentVisualState} from './NascentEpisodeRules';
import {phaseRatio,nascentShot} from './NascentDrama';
import {makeDiffusion,setOptics} from './NascentOptics';
import {kiln,steamVeils} from './NascentElixir';

const {smootherstep:ease,lerp}=T.MathUtils;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const NASCENT_DAN={x:1.40,z:-.52,top:.70} as const;
export const NASCENT_GATE_Z=NASCENT_EXIT_Z-1.31;
type Ground=(x:number,z:number)=>number;
export function nascentGround(ground:Ground,anchor:T.Vector3,x:number,z:number){
 const y=ground(anchor.x+x,anchor.z+z)-anchor.y;
 return Number.isFinite(y)?y:0;
}
export function gateCast(ground:Ground,anchor:T.Vector3){
 const pos=(x:number,z:number)=>V(x,nascentGround(ground,anchor,x,z)+.028,z);
 return {yin:pos(.83,NASCENT_EXIT_Z+.22),elder:pos(-.57,NASCENT_GATE_Z-1.12),lu:pos(.51,NASCENT_GATE_Z-1.36)};
}
function holder(root:T.Group,name:string,geo:T.BufferGeometry,m:T.Material,x=0,y=0,z=0){
 const item=new T.Mesh(geo,m);item.name=name;item.position.set(x,y,z);root.add(item);return item;
}
/** Original props only. Keep both the stone-path approach and its physics. */
export function makeNascentRitualSet(parent:T.Group,ground:Ground,anchor:T.Vector3){
 const {x,z,top}=NASCENT_DAN;
 const groundAt=(a:number,b:number)=>nascentGround(ground,anchor,a,b);
 const medicine=new T.Group();
 medicine.name='闭关备药 · 银鼎与九曲灵参丹';medicine.position.set(x,groundAt(x,z),z);parent.add(medicine);
 const stone=new T.MeshStandardMaterial({color:0x566260,roughness:.88});
 const cap=new T.MeshStandardMaterial({color:0x657574,roughness:.71});
 const silver=kiln('silver');
 const relief=kiln('bronze');
 const lift={value:0};
 const wood=kiln('teak'),dish=kiln('porcelain',lift),pill=kiln('elixir');
 holder(medicine,'石供台 · 底座',new T.BoxGeometry(.86,.146,.59),stone,0,.071,0);
 holder(medicine,'石供台 · 榫足',new T.BoxGeometry(.66,.392,.42),stone,0,.314,0);
 holder(medicine,'石供台 · 板沿',new T.BoxGeometry(.85,.103,.598),cap,0,.535,0);
 const lathe=(points:number[][],segments=26)=>new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),segments);
 holder(medicine,'半尺小银鼎',lathe([[0,0],[.067,.016],[.123,.041],[.162,.106],[.160,.158],[.141,.193],[.133,.208],
  [.118,.218],[.115,.203],[.132,.166],[.133,.12],[.103,.055],[0,.031]],39),silver,-.183,.605,-.022);
 for(const k of [-1,1]){
  const loop=holder(medicine,'鼎耳',new T.TorusGeometry(.061,.010,8,32),silver,-.183+k*.15,.788,-.022);
  loop.rotation.y=k*.41;loop.rotation.z=-k*.14;
  for(const q of [-1,1])holder(medicine,'鼎足',new T.CylinderGeometry(.025,.020,.077,13),relief,-.183+k*.094,.620,-.022+q*.09);
 }
 holder(medicine,'鼎纹',new T.CylinderGeometry(.162,.164,.006,40,1,true),relief,-.183,.746,-.022);
 holder(medicine,'盛丹木盘',new T.BoxGeometry(.28,.027,.273),wood,.209,.601,.050);
 holder(medicine,'青釉药托',lathe([
  [0,.001],[.051,.001],[.079,.007],[.101,.014],[.116,.024],[.122,.032],[.121,.035],
  [.118,.038],[.112,.040],[.104,.038],[.095,.034],[.076,.028],[.045,.024],[.025,.023],[0,.023]],72),dish,.204,.616,.058);
 const pearl=holder(medicine,'九曲灵参丹 · 乳白',new T.SphereGeometry(.042,52,36),pill,.204,top,.058);
 pearl.scale.set(.98,1.01,.97);
 const soft=makeDiffusion('药香 · 一点白光',.27,.23,new T.Color(0xe5e8b5),.76);
 const steam=steamVeils();medicine.add(soft,steam);
 // The ward is a local, translucent curtain, not a new terrain collider.
 const gate=new T.Group(),gz=NASCENT_GATE_Z;
 gate.name='出关 · 碧雾禁制';gate.position.set(0,groundAt(0,gz),gz);parent.add(gate);
 const lantern=new T.MeshStandardMaterial({color:0xbcae78,emissive:0xbd924a,emissiveIntensity:.37,roughness:.54});
 const gateWidth=1.37;
 for(const s of [-1,1]){
  const gx=s*(gateWidth+.08),shift=groundAt(gx,gz)-gate.position.y;
  holder(gate,'禁制 · 岩脚',new T.BoxGeometry(.48,.34,.46),stone,gx,.16+shift,0);
  holder(gate,'禁制 · 青石立柱',new T.BoxGeometry(.275,2.31,.291),stone,gx,1.20+shift,0).rotation.z=s*.048;
  holder(gate,'禁制 · 玉文石柱',new T.BoxGeometry(.083,1.52,.023),relief,gx+.023*s,1.25+shift,.141);
  holder(gate,'禁制 · 灯盘',new T.BoxGeometry(.385,.127,.361),cap,gx,2.27+shift,0);
  holder(gate,'禁制 · 暖灯',new T.CylinderGeometry(.086,.115,.202,8),lantern,gx,2.43+shift,0);
  holder(gate,'禁制 · 盖瓦',new T.BoxGeometry(.398,.073,.345),stone,gx,2.56+shift,0);
 }
 holder(gate,'静室外 · 青石门楣',new T.BoxGeometry(3.28,.224,.323),stone,0,2.68,0);
 holder(gate,'静室外 · 旧铜横线',new T.BoxGeometry(2.77,.026,.027),relief,0,2.64,.177);
 const mist=new T.ShaderMaterial({name:'禁制 · 开门雾纹',transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,
  uniforms:{uProgress:{value:0},uClock:{value:0}},vertexShader:`
   varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,fragmentShader:`
   uniform float uProgress,uClock;varying vec2 p;
   void main(){
    float x=p.x*2.-1.;float ridge=abs(x);
    float strands=.5+.5*sin(28.*x+5.5*p.y+.9*sin(15.*p.y-.28*uClock));
    float ripples=.5+.5*sin(48.*p.y-2.7*uClock+2.8*x);
    float fold=smoothstep(uProgress*.97-.045,uProgress*.97+.075,ridge);
    float spread=smoothstep(0.,.095,p.y)*(1.-smoothstep(.94,1.,p.y));
    float edge=smoothstep(.87,.991,ridge);
    float part=(.35+.12*strands+.17*ripples)*(1.-.22*edge)*spread*fold;
    float rim=(1.-smoothstep(.010,.091,abs(uProgress*.97-ridge)))*uProgress;
    vec3 jade=mix(vec3(.035,.18,.145),vec3(.35,.59,.44),clamp(.32*edge+.21*strands+.63*rim,0.,1.));
    gl_FragColor=vec4(jade,part*(1.-uProgress*.29));
    #include <colorspace_fragment>
   }`});
 const ward=holder(gate,mist.name,new T.PlaneGeometry(2*gateWidth,2.50),mist,0,1.28,.015);
 ward.renderOrder=18;
 function update(state:NascentVisualState|null,reception:NascentReceptionState|null,reduced:boolean){
  const p=state?phaseRatio(state):0;
  const glint=state?.phase==='stilling'? .082*(1-ease(p,.29,.36)) : .036;
  const clock=reduced?1:state?.cycleElapsed??0;
  const consumed=!!state&&(state.phase!=='stilling'||p+1e-8>=.36)||!!reception;
  pearl.visible=!consumed;setOptics(soft,consumed?0:glint,clock);
  const rise=state?.phase==='stilling'?ease(p,.193,.326):0;
  pearl.position.y=top+(reduced?0:.006*Math.sin(2.3*clock)+.067*rise);
  // All animation is a function of the recorded performance clock. Never
  // advance on a free-running render delta during pause or reduced motion.
  lift.value=consumed?1:reduced?0:rise;
  pearl.rotation.set(.12*lift.value,.52*lift.value,-.18*lift.value);
  soft.position.copy(pearl.position);
  steam.position.copy(pearl.position);
  const wisps=state?.phase==='stilling'?(1-ease(p,.322,.359))*(.43+.46*ease(p,.156,.212)):0;
  setOptics(steam,consumed?0:reduced?Math.min(.29,wisps):wisps,clock);
  const spread=ease(reception?.progress??0,.285,.64);
  mist.uniforms.uProgress.value=spread;
  mist.uniforms.uClock.value=reduced?1:(reception?.progress??0)*4;
  ward.visible=spread<.999;
 }
 update(null,null,false);
 return {root:medicine,gate,ward,medicineTarget:V(x,groundAt(x,z)+top,z),gateY:gate.position.y,update};
}

/** Nine coherent curved fragments in chest-local space, no full-screen wash. */
export function makeNascentFracture(){
 const geo=new T.IcosahedronGeometry(1,5),a=geo.getAttribute('position'),centers=new Float32Array(a.count*3);
 const cuts=[V(.78,.24,.38),V(-.30,.83,.29),V(.23,.57,-.70),V(-.53,.01,-.66),
  V(-.85,-.33,.32),V(.004,-.48,.86),V(.65,-.51,-.47),V(-.20,-.91,-.01),V(.34,.13,.92)].map(q=>q.normalize());
 const mid=V();
 for(let i=0;i<a.count;i+=3){
  mid.set(a.getX(i)+a.getX(i+1)+a.getX(i+2),a.getY(i)+a.getY(i+1)+a.getY(i+2),a.getZ(i)+a.getZ(i+1)+a.getZ(i+2));
  let nearest=cuts[0],weight=-Infinity;
  cuts.forEach((cut,j)=>{
   const w=mid.dot(cut)+.072*Math.cos(j*4.1+mid.z*6.7);
   if(w>weight){weight=w;nearest=cut;}
  });
  for(let j=0;j<3;j++)centers.set(nearest.toArray(),(i+j)*3);
 }
 geo.setAttribute('aCell',new T.BufferAttribute(centers,3));
 const mat=new T.ShaderMaterial({name:'碎丹 · 暖色裂壳',side:T.FrontSide,forceSinglePass:true,transparent:true,depthWrite:false,
  uniforms:{uT:{value:0},uGain:{value:0}},vertexShader:`
   attribute vec3 aCell;uniform float uT;varying vec3 vCell,vLocal;varying float vRim;
   void main(){
    float j=.5+.5*sin(8.*aCell.x+4.9*aCell.y+11.3*aCell.z);
    vec3 p=position+aCell*uT*(.15+.85*j)-uT*.22*(position-aCell);
    p.y-=uT*uT*(.085+.27*j);p.x+=uT*.15*(j-.5);
    vec4 c=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*c;
    vCell=aCell;vLocal=position;vRim=abs(dot(normalize(normalMatrix*normalize(position)),normalize(c.xyz)));
   }`,fragmentShader:`
   uniform float uT,uGain;varying vec3 vCell,vLocal;varying float vRim;
   void main(){
    float rim=pow(1.-vRim,1.8);
    float vein=pow(.5+.5*sin(25.*vLocal.x+17.1*vLocal.y+6.0*sin(vLocal.z*12.8)),6.);
    float j=.5+.5*sin(7.1*vCell.x-4.1*vCell.y+4.9*vCell.z);
    vec3 col=mix(vec3(.30,.054,.016),vec3(.95,.37,.054),clamp(.29+j*.31+.24*vein+.30*rim,0.,1.));
    col=mix(col,vec3(1.,.74,.30),.52*rim+.26*vein);
    gl_FragColor=vec4(col,uGain*(.55+.18*j+.24*rim));
    #include <colorspace_fragment>
   }`});
 const mesh=new T.Mesh(geo,mat);mesh.name=mat.name;mesh.renderOrder=19;
 return {mesh,update(state:NascentVisualState|null,reduced:boolean){
  const p=state?.phase==='crossing'?phaseRatio(state):0;
  const variant=ease(p,.023,.126),broken=ease(p,.083,.304),fade=1-ease(p,.211,.38);
  mesh.visible=variant*fade>.003;
  mesh.scale.setScalar(lerp(.151,.136,broken));mesh.rotation.y=reduced?.20:.20+p*1.9;
  mat.uniforms.uT.value=broken*(reduced?.66:1);
  mat.uniforms.uGain.value=(reduced?.69:1)*variant*fade;
 }};
}

/** An anonymous echo of a familiar road, not a named flashback or enemy. */
export function makeNascentReflections(){
 const root=new T.Group();root.name='心魔 · 退去的虚影';
 const ga=new T.PlaneGeometry(2.90,1.83);
 const mat=new T.ShaderMaterial({name:'心魔 · 墨色轮廓',side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
  uniforms:{uT:{value:0},uGain:{value:0}},
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   uniform float uT,uGain;varying vec2 v;
   void main(){
    vec2 p=v*2.-1.;float s=p.x<0.?-1.:1.;p.x-=s*.23+sin(p.y*4.+uT)*.09;
    float a=exp(-12.*(p.x*p.x+.38*p.y*p.y));
    float edge=(1.-smoothstep(.57,1.,abs(p.x)))*(1.-smoothstep(.63,1.,abs(p.y)));
    float ripple=.52+.48*sin(17.*p.x+9.*p.y+s*1.7*uT);
    vec3 ink=mix(vec3(.047,.035,.081),vec3(.12,.08,.18),ripple);
    gl_FragColor=vec4(ink,a*edge*uGain*(.69+.31*ripple));
    #include <colorspace_fragment>
   }`});
 for(const s of [-1,1]){
  const fog=holder(root,'虚影',ga,mat,.72*s,-.19,.48+(.21*s));
  fog.rotation.set(.14,s*.63,s*.13);fog.renderOrder=6;
 }
 const memory=new T.ShaderMaterial({
  name:'心魔 · 旧路错影',transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
  uniforms:{uGain:{value:0},uT:{value:0}},vertexShader:`
   varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,fragmentShader:`
   uniform float uGain,uT;varying vec2 v;
   float oval(vec2 p,vec2 r){return length(p/r);}
   void main(){
    vec2 q=v*2.-1.;
    float reach=1.-smoothstep(.43,1.,length(q*vec2(1.03,1.)));
    float hills=.36+.27*sin(4.0*q.x+.61)+.11*cos(8.*q.x-1.3);
    float rise=smoothstep(.015,.069,hills-q.y);
    vec3 col=mix(vec3(.37,.57,.66),vec3(.138,.27,.36),rise);
    float trail=abs(q.x-.11-.065*sin(q.y*4.2));
    float track=(1.-smoothstep(.027,max(.031,.38*(1.-smoothstep(-.94,.09,q.y))),trail))*(1.-smoothstep(-.11,.055,q.y));
    col=mix(col,vec3(.74,.68,.48),.36*track);
    vec2 p=(q-vec2(.11+.09*uT,-.12+.085*uT))*(1.+.23*uT);
    float head=1.-smoothstep(.86,1.07,oval(p-vec2(0.,.151),vec2(.064,.074)));
    float tuft=1.-smoothstep(.73,1.10,oval(p-vec2(-.007,.221),vec2(.026,.030)));
    float coat=(1.-smoothstep(.073,.109,abs(p.x)-.030*clamp(-p.y*3.2,0.,1.)))*smoothstep(-.172,-.132,p.y)*(1.-smoothstep(.073,.127,p.y));
    float leg=(1.-smoothstep(.020,.040,abs(abs(p.x)-.052)))*smoothstep(-.252,-.181,p.y)*(1.-smoothstep(-.118,-.086,p.y));
    float shade=max(head,max(tuft,max(coat,leg)));
    col=mix(col,vec3(.025,.061,.082),shade*.91);
    gl_FragColor=vec4(col,reach*uGain*(.73+.22*shade));
    #include <colorspace_fragment>
   }`});
 const echo=holder(root,memory.name,new T.PlaneGeometry(2.05,2.22),memory,.33,.029,1.88);
 echo.rotation.y=.30;echo.renderOrder=4;
 const spark=makeDiffusion('韩立 · 掌间余光',.41,.32,new T.Color(0xe3c68f),.83);
 spark.position.set(.05,-.56,-.28);root.add(spark);
 return {root,update(state:NascentVisualState|null,head:T.Vector3,anchor:T.Vector3,reduced:boolean){
  const p=state?.phase==='crossing'?phaseRatio(state):0,veil=ease(p,.284,.407)*(1-ease(p,.709,.826));
  root.visible=p>.284&&p<.999;
  if(!root.visible||!state)return;
  root.position.copy(head).sub(anchor);
  const clock=reduced?.51:state.cycleElapsed;
  mat.uniforms.uT.value=clock;mat.uniforms.uGain.value=veil*(reduced?.19:.49);
  setOptics(spark,.32*ease(p,.46,.88),clock);
  const dreaming=veil>.006&&nascentShot(state).id==='heart';
  for(const o of root.children)if(o!==spark)o.visible=dreaming;
  memory.uniforms.uGain.value=veil*(reduced?.22:.73);
  memory.uniforms.uT.value=reduced?.40:ease(p,.34,.75);
 }};
}
