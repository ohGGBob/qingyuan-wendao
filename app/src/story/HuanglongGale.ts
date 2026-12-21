import * as T from 'three';
import {throatY,windReach,type WindCounter} from './HuanglongWindCounter';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {aimSupportingPalm,makeSupportingRole,poseSupportingRole} from './NascentWitnesses';

type Actor=ReturnType<typeof makeSupportingRole>;
const {smootherstep:s,lerp}=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const oldMark=v(-6.8,47.42,-30);
export const cloudMark=v(6,53,-30);
export const fireMark=v(6.8,47.42,-30);

// A pair of rolled edges and a real double-sided painting. The same
// scroll turns face-up, flies, and can be shown again with torn silk.
function scroll(){
 const root=new T.Group();root.name='太玄八卦图';
 const mat=new T.ShaderMaterial({
  uniforms:{shine:{value:0},holes:{value:0}},
  side:T.DoubleSide,
  vertexShader:`
   varying vec2 paper;
   void main(){
    paper=uv;
    vec3 p=position;p.z+=.021*cos(uv.x*6.28318);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec2 paper;
   uniform float shine, holes;
   const float PI=3.14159265;
   float hash(vec2 u){return fract(sin(dot(u,vec2(51.87,13.54)))*1775.7);}
   float band(float r,float at,float w,float f){return 1.-smoothstep(w,w+f,abs(r-at));}
   void main(){
    vec2 p=(paper-.5)*vec2(1.06,.695);
    vec2 cell=p*vec2(11.,12.5);vec2 he=floor(cell);
    float cut=hash(he)*.47;
    float d=length(fract(cell)-vec2(.3+cut*.7,.52+.17*cos(he.y*4.2)));
    if(holes>.5&&(d<cut-.074+.04*cos(p.x*156.)||abs(p.y)>.34-.032*sin(p.x*46.)))discard;
    float r=length(p);
    float f=clamp(fwidth(p.x)+fwidth(p.y),.00045,.016);
    float border=max(abs(p.x)-.431,abs(p.y)-.299);
    float grain=.91+.055*hash(floor(p*410.))+.039*sin(298.*p.y);
    vec3 ink=vec3(.085,.151,.201);
    vec3 silk=vec3(.906,.822,.63)*grain;
    vec3 trim=vec3(.63,.43,.22);
    vec3 c=mix(silk,ink,smoothstep(-f,f,border));
    c=mix(c,trim,band(border,.021,.009,f)+band(border,-.013,.003,f));
    float a=atan(p.y,p.x);
    float oct=floor((a+PI/8.)*4./PI);
    float b=a-oct*PI/4.;
    vec2 o=r*vec2(cos(b),sin(b));
    float bit=floor((o.x-.141)/.033);
    float key=mod(oct+8.,8.);
    float split=mod(floor(key/exp2(clamp(bit,0.,2.))),2.);
    float block=(1.-smoothstep(.009,.009+f,abs(o.x-.157-bit*.033)))*
       (1.-smoothstep(.047,.047+f,abs(o.y)))*step(0.,bit)*step(bit,2.);
    block*=mix(1.,smoothstep(.009,.009+f,abs(o.y)),split);
    float rings=band(r,.116,.004,f)+band(o.x,.252,.003,f)+band(o.x,.266,.005,f);
    float wave=smoothstep(-f,f,p.x);
    wave=mix(wave,1.,1.-smoothstep(.055-f,.055+f,length(p-vec2(0.,.055))));
    wave=mix(wave,0.,1.-smoothstep(.055-f,.055+f,length(p+vec2(0.,.055))));
    wave=mix(wave,1.-wave,1.-smoothstep(.011,.011+f,length(vec2(p.x,abs(p.y)-.055))));
    float line=clamp(rings+block+wave*(1.-smoothstep(.109,.11+f,r)),0.,1.);
    c=mix(c,mix(ink,vec3(.71,.89,1.),shine),line);
    c+=shine*(.07+.32*line)*vec3(.55,.65,1.);
    if(holes>.5)c*=.83+.062*cos(119.*r);
    gl_FragColor=vec4(c,1.);
   }`
 });
 const paper=new T.Mesh(new T.PlaneGeometry(1.06,.695,20,1),mat);
 const bars:number[]=[-.54,.54];
 const staves=bars.map(x=>new T.CylinderGeometry(.031,.031,.81,13).translate(x,0,0));
 for(const x of bars)for(const y of [-.365,.365])staves.push(new T.CylinderGeometry(.044,.04,.048,12).translate(x,y,0));
 const edge=new T.Mesh(mergeGeometries(staves),new T.MeshStandardMaterial({color:0xb28341,roughness:.45,metalness:.55}));
 for(const g of staves)g.dispose();
 root.add(paper,edge);
 return {root,mat};
}

// Nine light strips and a translucent moving core. Their normals follow
// the bent axis, so the outer shell fades at grazing angles, not at a
// screen-space rectangle. Keep the same mesh and shader across both hits.
function column(){
 const geo=new T.BufferGeometry();
 const pos=[],idx=[];
 for(let k=0;k<10;k++){
  // More vertical samples where the player bends the column. 2052
  // triangles in all; this stays inside the original 2054 budget.
  const rows=k===0?10:1,n=k===0?36:74;
  const start=pos.length/3;
  for(let i=0;i<=n;i++)for(let j=0;j<=rows;j++){
   pos.push(i/n,j/rows,k);
   if(i>0&&j>0){
    const a=start+i*(rows+1)+j;
    idx.push(a-rows-2,a-1,a,a-rows-2,a,a-rows-1);
   }
  }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);
 const mat=new T.ShaderMaterial({
  transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,toneMapped:false,
  uniforms:{time:{value:0},gain:{value:0},lean:{value:0},surge:{value:0}},
  vertexShader:`
   uniform float time,gain,lean;
   varying vec4 st;
   void main(){
    float j=position.z;
    float y=j<.5?position.y:position.x;
    float mid=position.y-.5;
    float a=j<.5?position.x*6.2831853:
     (1.+j*.020)*y*10.2+2.4*j-time*(1.1+.062*j)+mid*.136;
    float radius=(.18+2.19*pow(y,.57))*(1.+.053*sin(a*3.+time)+.021*sin(y*17.-time*3.));
    if(j>.5){
     radius*=.97+.15*sin(j*3.13+2.7*y);
     y+=mid*(.014+.072*fract(.61*j));
    }
    vec3 p=vec3(cos(a)*radius,5.34*y,sin(a)*radius);
    const float rise=${throatY.toFixed(3)};
    p.x+=.16*sin(4.*y-time*2.)*y+lean*smoothstep(0.,rise,p.y);
    vec4 eye=modelViewMatrix*vec4(p,1.);
    float u=clamp(p.y/rise,0.,1.);
    float bend=6.*u*(1.-u)*lean/rise;
    float slope=.234*pow(max(.05,y),-.43);
    vec3 n=normalMatrix*vec3(cos(a),-slope-bend*cos(a),sin(a));
    float facing=dot(normalize(n),normalize(-eye.xyz));
    st=vec4(position,facing);
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`
   varying vec4 st;
   uniform float gain,time,surge;
   void main(){
    float j=st.z;
    float y=j<.5?st.y:st.x;
    // Keep the hand seal and scroll readable at the base.
    float fade=smoothstep(.0,.055,y)*(.24+.76*smoothstep(.087,.33,y));
    fade*=1.-smoothstep(.62,1.,y);
    float crest=surge*(1.-smoothstep(.08,.42,abs(y-.48)));
    vec3 pale=vec3(.78,.91,1.04),ice=vec3(.11,.42,.64);
    vec3 colour;
    float alpha;
    if(j<.5){
     float flow=sin(st.x*18.84956-y*14.+time*1.53);
     float wisp=.5+.5*sin(st.x*43.9823-y*32.+time*3.43+.82*flow);
     float profile=smoothstep(.018,.52,abs(st.w));
     alpha=fade*profile*(.133+.064*flow+.056*wisp);
     colour=mix(ice,pale,.375+.24*flow);
    }else{
     float h=abs(st.y-.5);
     float edge=(1.-smoothstep(.08,.5,h))*(.50+.50*smoothstep(.08,.40,abs(st.w)));
     float core=1.-smoothstep(.0,.104,h);
     float mist=.65+.35*sin(st.x*15.+j*3.72-time*1.3);
     alpha=fade*edge*(.26+.14*mist+.35*core);
     colour=mix(pale,vec3(1.34,1.38,1.39),core);
    }
    colour+=vec3(.22,.35,.45)*crest;
    gl_FragColor=vec4(colour,gain*alpha*(1.+.44*crest));
   }`
 });
 const object=new T.Mesh(geo,mat);
 object.name='八卦图中 · 白风';object.frustumCulled=false;
 object.renderOrder=3;
 return object;
}
// An ember bed connects the tongues before they part. Both halves follow
// the counter's actual sweep: taking the left crest must leave the right
// side full. One draw and no new texture or frame-time geometry uploads.
function inferno(compact:boolean){
 const positions:number[]=[],indices:number[]=[];
 const layer=(sectors:number,rows:number,k:number)=>{
  const start=positions.length/3;
  for(let i=0;i<=sectors;i++)for(let j=0;j<=rows;j++){
   positions.push(i/sectors,j/rows,k);
   if(i>0&&j>0){
    const a=start+i*(rows+1)+j;
    indices.push(a-rows-2,a-1,a,a-rows-2,a,a-rows-1);
   }
  }
 };
 // Negative depth is the shared bed. Raise the outer coronas first,
 // then the finer inside curls; the near wall stays translucent.
 layer(compact?62:88,compact?4:5,-1);
 const count=compact?3:4;
 for(let i=count-1;i>=0;i--)layer(compact?62:100,compact?5:7,i/(count-1));
 // Sparse sparks share the same buffer and shader. Their encoded
 // corner coordinates are expanded in camera space, not on the CPU.
 for(let i=0;i<(compact?32:72);i++)layer(1,1,-2-i);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices);
 const material=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,toneMapped:false,
  uniforms:{time:{value:0},spiral:{value:0},power:{value:0}},
  vertexShader:`
   varying vec4 st;
   varying float eyeDot;
   uniform float time,spiral;
   void main(){
    float y=position.y,k=position.z;
    float a=position.x*6.2831853;
    float seed=-k-2.;
    float life=fract(.618034*seed+time*(.41+.33*fract(.754878*seed)));
    if(k< -1.5)a=seed*2.39996+.46*life+.18*cos(4.*life+seed);
    float side=smoothstep(-.34,.34,cos(a));
    float take=mix(clamp(spiral*2.,0.,1.),clamp(spiral*2.-1.,0.,1.),side);
    float current=.49*sin(5.*a+time*1.6)+.31*cos(9.*a-2.*time)+.18*sin(13.*a-time*2.25);
    float edge=(4.18+.19*current)*(1.-.255*take);
    float r,h;
    eyeDot=0.;
    if(k< -1.5){
     float u=life;
     float size=.55+.71*fract(seed*.23271);
     r=edge*(.96+.067*sin(4.*seed+3.*u)-.58*take*u*u);
     h=-.23+u*(1.87+size+take)+.46*current;
     vec4 at=modelViewMatrix*vec4(cos(a)*r,h,sin(a)*r,1.);
     vec2 q=position.xy*2.-1.;
     at.xy+=vec2(q.x+.74*q.y*cos(a),q.y*2.76)*max(.022,-at.z*.00124)*size;
     st=vec4(q,k,smoothstep(.0,.24,u)*(1.-smoothstep(.54,1.,u)));
     gl_Position=projectionMatrix*at;
     return;
    }
    if(k<0.){
     // Every spoke meets at the same height, even under the close shot.
     r=.04+(edge+.67)*y;
     h=-.39+y*(.13*current+.12*sin(a*3.+time*2.+y*5.));
    }else{
     float head=10.*a+k*3.42;
     float flick=.42*sin(head+time*2.12)+.34*cos(17.*a-k*6.-time*2.61)+.2*current;
     float sideRise=1.-.33*smoothstep(.0,.94,sin(a));
     float reach=(1.36+.82*k+.94*flick)*sideRise*(1.-.24*take);
     float catchUp=take*(1.-smoothstep(.04,.5,k))*y*y;
     float curl=.41*y*y*(.74+.20*current);
     r=mix(.79+.22*take,edge,k)+.05*flick+.065*current+.29*y-curl;
     a+=y*(.068*sin(3.*a+1.8*time)+.077*cos(4.*a-1.7*time))+.15*catchUp;
     vec2 toEye=cameraPosition.xz-modelMatrix[3].xz-r*vec2(cos(a),sin(a));
     eyeDot=dot(toEye,vec2(cos(a),sin(a)))*inversesqrt(max(.001,dot(toEye,toEye)));
     h=-.78+.14*current+y*(reach+.45)+1.65*catchUp;
    }
    st=vec4(a,y,k,take);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(a)*r,h,sin(a)*r,1.);
   }`,
  fragmentShader:`
   varying vec4 st;
   varying float eyeDot;
   uniform float time,power;
   void main(){
    float a=st.x,y=st.y,k=st.z,take=st.w;
    if(k< -1.5){
     float point=1.-smoothstep(.08,1.,dot(st.xy,st.xy));
     gl_FragColor=vec4(2.1,1.02,.11,power*take*point*.89);
     return;
    }
    float t=time+1.62*k;
    float coil=.79*sin(7.*a+1.62*t-y*4.9)+.47*cos(15.*a-1.66*t-6.9*y);
    float tendril=sin(19.*a+1.8*coil+1.44*t-4.33*y);
    float vein=sin(34.*a-8.*y+1.9*t+.84*tendril+1.1*coil);
    float ripple=(.73+.58*y)*(.084*coil+.13*tendril+.043*vein);
    float alpha,heat,thin;
    if(k<0.){
     float detail=smoothstep(.11,.39,y);
     float swell=y-.24*ripple*detail;
     float streak=sin(13.*y+4.*a+1.7*coil-time*4.);
     heat=.42+detail*(.079*coil+.15*streak+.048*tendril);
     alpha=smoothstep(.04,.26,swell)*(1.-smoothstep(.67,.975,swell));
     alpha*=.55+detail*(.071*streak+.067*coil);
     thin=.0;
    }else{
     float h=y-ripple;
     float root=smoothstep(.03,.215,y+.037*coil+.009*vein);
     float crest=(1.-smoothstep(.47,.83,h))*(1.-smoothstep(.77,.998,y));
     float front=smoothstep(-.46,.74,eyeDot);
     float profile=.05+.95*smoothstep(.018,.46,abs(eyeDot));
     profile*=1.-smoothstep(.042,.22,fwidth(a));
     alpha=root*crest*profile*(.83-.44*front)*(.88+.12*vein);
     heat=.95-1.27*h+.074*tendril+.03*vein;
     thin=take*(1.-smoothstep(.04,.49,k))*smoothstep(.18,.84,y);
    }
    vec3 c=mix(vec3(.66,.026,.004),vec3(1.28,.19,.012),smoothstep(.09,.52,heat));
    c=mix(c,vec3(1.55,.66,.065),smoothstep(.47,.78,heat));
    c=mix(c,vec3(1.55,1.04,.36),smoothstep(.76,1.03,heat));
    c=mix(c,vec3(.94,.97,1.04),thin);
    gl_FragColor=vec4(c,power*clamp(alpha,0.,.96));
   }`
 });
 const flame=new T.Mesh(geometry,material);flame.name='火海';flame.frustumCulled=false;
 return flame;
}
function skyTrace(){
 const mesh=new T.Mesh(new T.PlaneGeometry(.64,1),new T.ShaderMaterial({
  uniforms:{energy:{value:0}},
  transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,toneMapped:false,
  vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 p;uniform float energy;
   void main(){
    float d=abs(p.x-.5);
    float band=exp(-19.*d)+.3*exp(-5.*d)+.72*exp(-140.*abs(d-.12*p.y));
    vec3 streak=mix(vec3(.97,.27,.095),vec3(1.,.998,.78),exp(-60.*d));
    gl_FragColor=vec4(streak,energy*min(1.,band)*pow(p.y,1.5));
   }`
 }));
 mesh.name='八卦图 · 霞光';
 return mesh;
}

export class HuanglongGale {
 readonly root=new T.Group();
 private readonly instrument=scroll();
 private readonly wind=column();
 private readonly fire;
 private readonly tail=skyTrace();
 private readonly goal=v();
 private readonly pearl=v();
 private facing=false;
 private pulled=false;
 private returned=false;
 private lifted=false;
 constructor(parent:T.Group,private reduced:boolean,compact:boolean){
  this.fire=inferno(compact);
  this.root.add(this.instrument.root,this.wind,this.fire,this.tail);
  this.root.visible=false;
  parent.add(this.root);
 }
 get torn(){return this.instrument.root.visible&&this.instrument.mat.uniforms.holes.value===1}
 get stowed(){return !this.instrument.root.visible&&this.instrument.mat.uniforms.holes.value===1}
 get turning(){return this.facing&&this.pulled}
 silverSource(out:T.Vector3){
  const scroll=this.instrument.root;
  return this.turning&&this.root.visible&&scroll.visible?scroll.getWorldPosition(out):out.set(NaN,NaN,NaN);
 }
 get thrown(){return this.returned&&this.lifted&&!this.tail.visible&&!this.instrument.root.visible}
 update(elder:Actor,time:number,bloom:number,dissipate:number,throwAt:number,damage=-1,defence?:WindCounter){
  this.root.visible=true;
  const now=time*(this.reduced?.13:1),after=damage>=0;
  const grab=after?1:s(throwAt,0,.52);
  const raise=after?0:s(throwAt,.49,1.13);
  const fly=after?0:s(throwAt,1.01,2.48);
  const power=after?0:1-dissipate;
  const turn=s(bloom,.28,.95)*(1-grab);
  const gust=s(bloom,.67,1.55)*power;
  const sweep=s(bloom,.87,2.25);
  const at=elder.root.position;
  const scroll=this.instrument.root;
  const stash=after?s(damage,1.14,1.82):0;
  scroll.position.copy(at).add(this.pearl.set(.76-grab*.38,1.09-.12*turn+.15*grab+.38*raise+fly*13.6,.11));
  if(stash)scroll.position.add(this.pearl.set(-.35,-.39,.143).multiplyScalar(stash));
  scroll.rotation.set(-.06-turn*1.51-grab*.57,1.28-grab*.22+fly*2.32,0,'YXZ');
  scroll.scale.setScalar((1-.37*grab)*(1-s(fly,.05,.38))*(after?1-s(damage,1.18,1.82):1));
  scroll.visible=scroll.scale.x>.001;
  this.instrument.mat.uniforms.shine.value=after?0:gust*.74+raise*.32;
  this.instrument.mat.uniforms.holes.value=after?1:0;
  this.wind.position.copy(scroll.position);
  this.wind.visible=gust>.005;
  this.wind.scale.setScalar(.01+.99*gust);
  this.wind.material.uniforms.time.value=now;
  this.wind.material.uniforms.gain.value=gust;
  this.wind.material.uniforms.lean.value=(defence?.tilt??0)*windReach;
  this.wind.material.uniforms.surge.value=defence?.phase==='caught'?1-defence.recoil:0;
  this.fire.position.copy(at);
  if(defence)this.fire.position.x=oldMark.x;
  this.fire.visible=power>.005;
  this.fire.material.uniforms.power.value=power;
  this.fire.material.uniforms.time.value=now;
  this.fire.material.uniforms.spiral.value=defence?defence.sweep:sweep;
  const h=(.13+fly*7.42)*s(fly,.001,.15);
  this.tail.position.copy(scroll.position);this.tail.position.y-=h*.5;
  this.tail.scale.set(1,h,1);
  this.tail.material.uniforms.energy.value=s(fly,.004,.10)*(1-s(fly,.85,1));
  this.tail.visible=this.tail.material.uniforms.energy.value>.002;
  // The seal and two ends of the painting use the same two-bone solver
  // as the first signal. Don't keep the wrists glued to the rising scroll.
  poseSupportingRole(elder,1.28-grab*.22,after?-.39+.64*s(damage,1.28,1.99):lerp(-.18,.57,raise),.065,0,.11*gust,time);
  for(const arm of elder.arms){
   const sign=arm.side;
   const mudra=.044+Math.sin(now*4.2)*.006;
   const target=this.goal.set(lerp(.338,.38-.147*raise,grab),lerp(1.26+sign*.039,1.24+.38*raise,grab),.11)
     .add(this.pearl.set(Math.cos(1.06),0,-Math.sin(1.06)).multiplyScalar(lerp(mudra,.346,grab)*sign)).add(at);
   if(stash)target.add(this.pearl.set(-.32,-.38,.15).multiplyScalar(stash));
   aimSupportingPalm(elder,arm.shoulder,arm.elbow,target,after?1-s(damage,1.18,1.82):1-.81*s(fly,.16,.67));
   arm.hand?.scroll(scroll,grab,fly);
  }
  if(!after&&turn>.985&&this.wind.visible&&gust>.74)this.facing=true;
  if(this.facing&&sweep>.99&&this.fire.visible&&this.wind.visible)this.pulled=true;
  if(throwAt>.50&&throwAt<1.02&&scroll.visible&&grab>.98)this.returned=true;
  if(this.returned&&this.tail.visible&&fly>.55&&scroll.position.y>at.y+8.0)this.lifted=true;
 }
}
