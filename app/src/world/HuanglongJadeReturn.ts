import * as T from 'three';
import {wristSurface} from './HuanglongWristFogDepth';
import type {SiegeMistCue} from './HuanglongSiegeVista';
import {WIND_BASIN,windBasinPower,windBasinWeight} from './HuanglongWindBasin';
import {BREACH_X,BREACH_Z,BREACH_FEATHER,fillBreachRadii} from './HuanglongBreach';

export const RETREAT_END=2.10;
export const RETURN_START=6.20;
export const RETURN_END=8.20;

export function jadeStage(age:number){
 const active=Number.isFinite(age)&&age>=0;
 const withdraw=active?1-T.MathUtils.smootherstep(age,.03,RETREAT_END):0;
 const refill=active?T.MathUtils.smootherstep(age,RETURN_START,RETURN_END):0;
 return {active,density:T.MathUtils.clamp(withdraw+refill,0,1),
  inward:active&&age>=RETURN_START,clear:active&&age>=RETREAT_END&&age<=RETURN_START};
}

// The cameras move from inside the mist to above its rim. An intersecting
// ring mesh has a visible hard contour where it cuts roofs or crosses the
// lens. Instead, integrate a soft volume in mountain space for the two
// scripted shots only; all samples still share the existing currents
// texture. No postprocess targets, device-depth copies or scene mutations.
function footprint(){
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 return geometry;
}

const vertexShader=/* glsl */`
 varying vec3 ray;
 void main(){
  vec2 xy=(position.xy+vec2(projectionMatrix[2][0],projectionMatrix[2][1]))/
           vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  ray=vec3(xy,-1.)*mat3(viewMatrix);
  gl_Position=vec4(position.xy,0.,1.);
 }
`;

// Outside the array, render on the real near side of the ellipsoid.
 // That lets opaque, nearer silhouettes mask it, although the fragment
 // still integrates the same spatial volume as the summit camera.
const outsideVertex=/* glsl */`
 varying vec3 ray;
 void main(){
  vec4 wp=modelMatrix*vec4(position,1.);
  ray=wp.xyz-cameraPosition;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }
`;

export const jadeVolumeGLSL=/* glsl */`
 uniform sampler2D currents;
 uniform float age,veil,night,inward,roll,pressure,pulseAge,rear;
 #ifdef SIX_WINDOWS
 uniform float cut[SIX_WINDOWS];
 uniform vec2 cutHome[SIX_WINDOWS];
 // Clip the ray against an open, vertical cylinder. The active volume
 // interval already holds its own upper and lower surface limits.
 vec2 column(vec2 eye,vec2 dir,float r,float lo,float hi){
  if(r<=.0001)return vec2(hi,lo);
  float a=dot(dir,dir),c=dot(eye,eye)-r*r;
  if(a<.00000004)return c<0.?vec2(lo,hi):vec2(hi,lo);
  float b=dot(eye,dir),disc=b*b-a*c;
  if(disc<=0.)return vec2(hi,lo);
  float s=sqrt(disc);
  return vec2(max(lo,(-b-s)/a),min(hi,(-b+s)/a));
 }
 float sliced(vec2 both,float a,float b){
  return max(0.,min(b,both.y)-max(a,both.x));
 }
 #endif
 uniform vec4 actorLit;
 uniform vec3 windCenter,windSize,windSource;
 uniform float windPower;
 vec2 curvingWindow(vec3 origin,vec3 dir,float radius,float nearAt,float farAt){
  float a=dot(dir,dir),b=dot(origin,dir),c=dot(origin,origin)-radius*radius;
  float h=b*b-a*c;
  if(h<=0.||a<.00000001)return vec2(farAt,nearAt);
  float width=sqrt(h);
  return vec2(max(nearAt,(-b-width)/a),min(farAt,(-b+width)/a));
 }
 float windSlice(vec2 s,float a,float b){return max(0.,min(b,s.y)-max(a,s.x));}
 vec4 integrateJadeMist(vec3 eyeWorld,vec3 ray,float limit){
  // Entry and egress of the view ray through the jade bank. Cut the far
  // end off below the terrace so the mist does not climb the cliff face.
  vec3 eye=eyeWorld-vec3(0.,24.,8.2),dir=normalize(ray);
  vec3 inv=vec3(.018867925,.04,.018182);
  vec3 o=eye*inv,d=dir*inv;
  float a=dot(d,d),b=dot(d,o),c=dot(o,o)-1.;
  float disc=b*b-a*c;
  if(disc<=.0)return vec4(0.);
  float root=sqrt(disc);
  float lo=max(.12,(-b-root)/a),hi=(-b+root)/a;
  if(dir.y<-.0001)hi=min(hi,(-3.8-eye.y)/dir.y);
  hi=min(hi,limit);
  if(hi<=lo)return vec4(0.);
  float span=(hi-lo)/float(STEPS);
  vec2 windCore=vec2(hi,lo),windOuter=vec2(hi,lo);
  if(windPower>.0001){
   vec3 at=(eye-windCenter)/windSize,dr=dir/windSize;
   vec2 home=curvingWindow(at,dr,1.,lo,hi);
   vec3 gust=at-windSource*(1.-windPower)/windSize;
   float reach=mix(.37,1.05,smoothstep(.02,.83,windPower));
   if(home.y>home.x){
    windOuter=curvingWindow(gust,dr,reach,home.x,home.y);
    windCore=curvingWindow(gust,dr,.81*reach,home.x,home.y);
   }
  }
  #ifdef SIX_WINDOWS
  // Work in metres along the ray, not at the five or eight sample points.
  // A thin gap remains visible even when it lies between two samples.
  // The cylinders never intersect, so the removed intervals can be added.
  vec2 core[SIX_WINDOWS],outer[SIX_WINDOWS];
  for(int k=0;k<SIX_WINDOWS;k++){
   vec2 rel=eye.xz-cutHome[k];
   outer[k]=column(rel,dir.xz,cut[k],lo,hi);
   core[k]=column(rel,dir.xz,max(0.,cut[k]-CUT_FEATHER),lo,hi);
  }
  #endif
  vec3 colour=vec3(0.);
  float trans=1.;
  float surge=smoothstep(.15,.58,veil)*(1.-smoothstep(.68,1.,veil))*inward;
  // Use explicit coordinates rather than random screen-space jitter: the
  // grain stays tethered to the mountain even in reduced-motion mode.
  for(int j=0;j<STEPS;j++){
   vec3 p=eye+dir*(lo+(float(j)+.5)*span);
   float radius=length(p.xz*.02);
   float front=.15*mix(1.-radius,radius,inward);
   float local=clamp((veil-front)/(1.-front),0.,1.);
   vec2 st=vec2(.026*p.x+.013*p.z,.048*p.y+.017*p.z-.007*p.x);
   if(windPower>.0001){
    // Twist a shallow edge curl in space, not the camera or the old holes.
    vec3 gust=(p-windCenter)/windSize;
    float at=length(gust),turn=atan(gust.z,gust.x);
    float current=windPower*(1.-smoothstep(.84,1.,at))*.083;
    st+=current*vec2(cos(4.*turn+age*2.9),sin(4.*turn+age*2.9));
   }
   // A single soft displacement passes through the already-closed bank
   // after the distant call. No gap, weapon edge, arrow or tracked source.
   float swell=0.;
   if(roll>.0){
    float wave=p.z*.082+p.y*.31+p.x*.06-pulseAge*3.1;
    swell=roll*(.54*sin(wave)+.21*sin(wave*.69+1.72));
    st+=vec2(.20*swell,.13*swell);
   }
   vec3 curl=texture2D(currents,st*.71+age*vec2(.021,-.014)).rgb-.5;
   vec2 edge=texture2D(currents,st*1.64+curl.xy*.61+age*vec2(-.014,.012)).gr;
   float field=clamp(.18+.53*edge.y+.26*edge.x+.49*curl.z,0.,1.);
   // Raise a thin, tall wisp before the dense bank. Do not ease an
   // already eased clock a second time or portrait shots close in a blink.
   float crest=3.8+sqrt(local)*(11.7+8.4*field)-radius*radius*3.2+5.4*curl.x;
   float banks=1.-smoothstep(.60,.997,length(p*inv));
   float high=1.-smoothstep(crest-5.7,crest+.6,p.y-.79*swell);
   float lower=smoothstep(-3.8,-.55,p.y);
   float billow=smoothstep(.02,.94,field+.17*curl.x);
   float volume=(.043+.144*billow)*banks*local*(.25+.75*local)*high*lower;
   // Rear interior-view art direction. It is not an opening and is
   // never used for the exterior or the earlier stages of 736.
   if(rear>.0){
    float localSight=smoothstep(1.1,14.5,p.z+8.2)*smoothstep(.08,1.30,eye.z+8.2);
    volume*=1.-.61*localSight;
   }
   float hazeLength=span;
   #ifdef SIX_WINDOWS
   float a0=lo+float(j)*span,a1=a0+span,missing=0.;
   for(int k=0;k<SIX_WINDOWS;k++){
    missing+=.5*(sliced(core[k],a0,a1)+sliced(outer[k],a0,a1));
   }
   hazeLength=max(0.,span-missing);
   #endif
   if(windPower>.0001){
    float start=lo+float(j)*span,end=start+span;
    // The committed six round columns and this fixed oblique bowl are
    // disjoint in X; both effects omit different optical metres.
    float lift=.486*windPower*(windSlice(windCore,start,end)+windSlice(windOuter,start,end));
    hazeLength=max(0.,hazeLength-lift);
   }
   float inscatter=1.-exp(-volume*hazeLength);
   float curlLight=1.-smoothstep(.0,.23,abs(.23+field*.48-p.y*.033+.21*curl.x));
   vec3 jade=mix(vec3(.011,.079,.079),vec3(.185,.506,.32),billow);
   jade+=vec3(.082,.147,.106)*curlLight;
   jade+=vec3(.048,.15,.136)*smoothstep(3.,17.,p.y);
   jade+=vec3(.25,.155,.059)*curlLight*surge;
   if(pressure>.0){
    // Scattered far light only, not a thin direction line through the
    // spell. It is weaker lower in the bank or away from its outer edge.
    float distant=smoothstep(13.,44.,-p.z)*smoothstep(.2,12.,p.y);
    float scattered=.51+.49*smoothstep(.03,.97,field);
    jade+=pressure*distant*scattered*vec3(.072,.112,.094);
   }
   jade+=max(0.,swell)*vec3(.013,.055,.038);
   colour+=jade*(trans*inscatter);
   trans*=1.-inscatter;
  }
  float alpha=1.-trans;
  if(alpha<.002)return vec4(0.);
  // Authored foreground only: don't let all of the much deeper bank
  // flatten an actor a few metres from the camera. This changes a cinema
  // view's veil tint, never sight, collision or the array's coverage.
  float opacity=alpha;
  if(actorLit.w>.0){
   vec3 spot=actorLit.xyz-eyeWorld;
   float at=dot(spot,dir),distance=length(spot);
   float nearShot=smoothstep(.45,1.,at)*(1.-smoothstep(10.2,16.8,distance));
   float edge=1.-smoothstep(.58,1.,length(spot-at*dir)/actorLit.w);
   if(windPower>.997){
    // The camera has crossed into the West Cut. Opaque costume and hand
    // pixels belong in front of the distant column being integrated.
    // Feather an actor-length vignette without a sharp disk at its edge.
    float gaze=smoothstep(.10,.54,at)*(1.-smoothstep(16.,22.,distance));
    float rim=length(spot-at*dir)/actorLit.w;
    float cushion=(1.-smoothstep(.84,1.72,rim))*gaze;
    float floorTint=.056+.108*smoothstep(2.,11.,distance);
    opacity=mix(alpha,min(alpha,floorTint),cushion);
   }else opacity=mix(alpha,min(alpha,.42),nearShot*edge);
  }
  return vec4(colour*(1.-.48*night)/alpha,opacity);
 }
`;
const fragmentShader=/* glsl */`
 varying vec3 ray;
 ${jadeVolumeGLSL}
 void main(){
  vec4 mist=integrateJadeMist(cameraPosition,ray,1.e8);
  if(mist.a<=0.)discard;
  gl_FragColor=mist;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;

// Borrow only the read-only, tileable current map from the mountain.
// Neither its coordinates nor the story's visibility state are modified.
export function jadeReturn(parent:T.Group,tile:T.Texture,reduced:boolean,compact:boolean){
 const unit=(x:number|undefined)=>Number.isFinite(x)?T.MathUtils.clamp(x!,0,1):0;
 const cutRadii=new Float32Array(BREACH_Z.length);
 const cutHome=BREACH_Z.map(z=>new T.Vector2(BREACH_X,z-8.2));
 const uniforms={
  cut:{value:cutRadii},cutHome:{value:cutHome},
  age:{value:0},veil:{value:0},night:{value:0},inward:{value:0},currents:{value:tile},
  roll:{value:0},pressure:{value:0},pulseAge:{value:0},rear:{value:0},
  actorLit:{value:new T.Vector4()},
  windCenter:{value:new T.Vector3(WIND_BASIN.center[0],WIND_BASIN.center[1]-24,WIND_BASIN.center[2]-8.2)},
  windSize:{value:new T.Vector3(...WIND_BASIN.extent)},
  windSource:{value:new T.Vector3(...WIND_BASIN.origin).sub(new T.Vector3(...WIND_BASIN.center))},
  windPower:{value:0},
 };
 const shade=(outside=false,breach=false)=>new T.ShaderMaterial({
  name:outside?'碧雾 · 阵外覆山':breach?'碧雾 · 六处隔雾孔':'碧雾 · 四面合拢',uniforms,
  vertexShader:outside?outsideVertex:vertexShader,fragmentShader,
  defines:breach?{STEPS:compact?5:8,SIX_WINDOWS:BREACH_Z.length,CUT_FEATHER:BREACH_FEATHER.toFixed(4)}:{STEPS:compact?5:8},
  transparent:true,depthTest:outside,depthWrite:false,
 });
 const material=shade();
 const bank=new T.Mesh(footprint(),material);
 bank.frustumCulled=false;
 bank.userData.entrustFogBank=true;
 bank.name='前山 · 雾潮';bank.visible=false;bank.renderOrder=16;bank.raycast=()=>{};
 parent.add(bank);
 let facade:T.Mesh<T.SphereGeometry,T.ShaderMaterial>|undefined;
 let masked:T.Mesh<T.BufferGeometry,T.ShaderMaterial>|undefined;
 let wrist:ReturnType<typeof wristSurface>|undefined;
 return {
  bank,
  update(time:number,density:number,inward:boolean,night:number,cue?:SiegeMistCue){
   const outer=cue?.view==='outside'&&density>.0001;
   const wind=cue?.view==='wind'&&inward&&density>.999;
   const holes=fillBreachRadii((cue?.view==='breach'||wind)&&inward&&density>.999?cue?.breaches:undefined,cutRadii);
   if(holes&&!masked){
    masked=new T.Mesh(footprint(),shade(false,true));
    masked.userData.entrustFogBank=true;
    masked.name='前山 · 六处局部透雾';masked.frustumCulled=false;
    masked.renderOrder=16;masked.raycast=()=>{};
    parent.add(masked);
   }
   if(masked)masked.visible=holes>0;
   if(outer&&!facade){
    const geometry=new T.SphereGeometry(1,compact?28:44,compact?14:22).scale(53,25,55);
    facade=new T.Mesh(geometry,shade(true));facade.name='前山 · 阵外雾面';
    facade.position.set(0,24,8.2);facade.renderOrder=16;facade.raycast=()=>{};
    parent.add(facade);
   }
   if(facade)facade.visible=outer;
   bank.visible=!outer&&!holes&&density>.0001;
   uniforms.veil.value=density;
   uniforms.inward.value=inward?1:0;
   uniforms.age.value=reduced||!Number.isFinite(time)?0:time;
   uniforms.night.value=unit(night);
   const sound=cue?.view==='heard'&&inward;
   uniforms.roll.value=sound?unit(cue?.roll):0;
   uniforms.pressure.value=sound?unit(cue?.aura):0;
   uniforms.rear.value=cue?.view==='rear'&&inward?1:0;
   uniforms.windPower.value=wind?windBasinPower(cue?.wind):0;
   uniforms.pulseAge.value=reduced||!Number.isFinite(cue?.age)?0:cue!.age!;
   const p=cue?.subject;
   if(wind&&uniforms.windPower.value>.997&&p&&Number.isFinite(p.x+p.y+p.z)&&
     Number.isFinite(cue?.subjectRadius)&&windBasinWeight(p,1)>.04){
    const r=T.MathUtils.clamp(cue!.subjectRadius!,1.25,7.5);
    uniforms.actorLit.value.set(p.x,p.y,p.z,r);
   }else if(inward&&(cue?.view==='heard'||cue?.view==='rear')&&p&&Number.isFinite(p.x+p.y+p.z)&&
     Math.abs(p.x)<37&&p.y>20&&p.y<49&&p.z>-.5&&p.z<40){
    const r=Number.isFinite(cue.subjectRadius)?T.MathUtils.clamp(cue.subjectRadius!,1.5,2.8):2.25;
    uniforms.actorLit.value.set(p.x,p.y,p.z,r);
   }else uniforms.actorLit.value.set(0,0,0,0);
   // The two footprints are alternatives. Never integrate the big scene,
   // the bank, or the character a second time for the wrist shot.
   const nearOpaque=!!(masked&&holes&&wind&&cue?.firstWristDepthOnly&&uniforms.actorLit.value.w>0);
   if(nearOpaque&&masked&&!wrist){wrist=wristSurface(masked.material);parent.add(wrist);}
   if(wrist)wrist.visible=nearOpaque;
   if(masked)masked.visible=holes>0&&!nearOpaque;
  },
  dispose(){
   bank.removeFromParent();bank.geometry.dispose();material.dispose();
   if(wrist){wrist.removeFromParent();wrist.geometry.dispose();wrist.material.dispose();wrist=undefined;}
   if(masked){masked.removeFromParent();masked.geometry.dispose();masked.material.dispose();masked=undefined;}
   if(facade){facade.removeFromParent();facade.geometry.dispose();facade.material.dispose();facade=undefined;}
  },
 };
}
