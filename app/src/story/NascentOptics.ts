import * as T from 'three';


const tau=2*Math.PI;
const gl=/* glsl */`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
`;
const noise=/* glsl */`
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 float fBm(vec2 p){
  mat2 move=mat2(1.6,-1.2,1.2,1.6);
  float w=.53*noise(p);p=move*p+5.7;
  w+=.27*noise(p);p=move*p-3.1;
  return w+.14*noise(p);
 }
`;
type Gains={uGain:{value:number};uClock:{value:number}};
function gain(){return {uGain:{value:0},uClock:{value:0}}}
function opticalMaterial(name:string,vertexShader:string,fragmentShader:string,custom:Record<string,IUniform>={},additive=true,side:T.Side=T.DoubleSide){
 return new T.ShaderMaterial({
  name,vertexShader,fragmentShader,uniforms:{...gain(),...custom},transparent:true,
  blending:additive?T.AdditiveBlending:T.NormalBlending,depthWrite:false,side,
  toneMapped:false,forceSinglePass:true,
 });
}
type IUniform=T.IUniform;
export function setOptics(mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>|T.Points<T.BufferGeometry,T.ShaderMaterial>,value:number,clock:number){
 mesh.visible=value>.0045;
 const u=mesh.material.uniforms as Gains;
 u.uGain.value=value;u.uClock.value=clock;
}
function seeded(seed:number){
 let s=seed>>>0;
 return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
}

/** Two batched banks of tangled, camera-facing, world-space ribbons. Each has
 * geometry depth; the light doesn't paint over the roof or mountain walls. */
export function makeWindFibres(kind:'gather'|'column'){
 const shaft=kind==='column',r=seeded(shaft?78901:156635);
 const n=shaft?58:60,steps=shaft?30:37;
 const pos=new Float32Array((steps+1)*2*n*3),uvf=new Float32Array((steps+1)*2*n*4);
 const fibers=new Float32Array(uvf.length),ix=new Uint16Array(steps*n*6);
 for(let k=0,j=0,i=0;k<n;k++){
  const family=shaft?Math.floor(k/15):Math.floor(k/(n/4));
  const cloud=k%15<4;
  const seed=.0001+.9998*r(),turn=(r()-.5)*(shaft?tau:.39);
  const stretch=.74+.43*r(),weight=cloud?.36+.37*r():.52+.44*r();
  for(let l=0;l<=steps;l++){
   for(const sign of [-1,1]){
    uvf.set([l/steps,sign,family,seed],j*4);
    fibers.set([turn,stretch,weight,cloud?1:0],j*4);j++;
   }
   if(l<steps){
    const a=j-2;ix.set([a,a+1,a+2,a+1,a+3,a+2],i);i+=6;
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(pos,3));
 geo.setAttribute('aTrack',new T.BufferAttribute(uvf,4));
 geo.setAttribute('aFiber',new T.BufferAttribute(fibers,4));
 geo.setIndex(new T.BufferAttribute(ix,1));
 const mat=opticalMaterial(
  shaft?'落云宗 · 翠幕丝流':'落云宗 · 四色回流',
  /* glsl */`
  attribute vec4 aTrack,aFiber;
  uniform float uClock,uPinch;
  varying vec4 vLane;varying vec2 vKind;
  const float SHAFT=${shaft?'1.':'0.'};
  vec3 ribbon(float u){
   float a=aTrack.z*1.570796+aFiber.x;
   float seed=aTrack.w,sc=aFiber.y;
   if(SHAFT>.5){
    float y=1.+21.*u*(.83+.22*sc);
    float r=(.39+2.62*pow(u,1.65)+.66*sin(u*3.1416))*sc*(.34+.99*seed);
    a+=1.86*u+uClock*.108+sin(14.*u+seed*12.-uClock*.83)*(.031+.056*u);
    return vec3(cos(a)*r+.72*sin(u*4.1+uClock*.34)*u,y,sin(a)*r-.7*u-2.12);
   }
   // Keep four valleys of light separate until the last turn. The bank
   // sweeps in world space: nearer ridges can mask parts of an inflow.
   float d=max(0.,1.-u),mid=sin(u*3.14159265);
   float strand=sin(7.2*u+seed*6.28-uClock*.83);
   a+=.50+1.68*u+.23*sin(u*6.-uClock*.31)+.098*strand*mid;
   float r=mix(.32+.18*seed,21.65*sc,pow(d,1.17))*(1.-uPinch*.20);
   float x=cos(a)*r,bank=sin(a)*r;
   float z=-.74*bank+(strand*.57+sin(11.*u+seed*5.-uClock*.68)*.55)*mid;
   float y=.37*max(0.,bank)+.20*min(0.,bank)+d*d*2.95;
   y+=mid*(.75*strand+.64*sin(6.*u+2.*seed+.4*uClock));
   return vec3(.928*x+.372*z,y,-.372*x+.928*z);
  }
  void main(){
   float u=aTrack.x;
   vec4 p=modelViewMatrix*vec4(ribbon(u),1.);
   // A one-sided tangent keeps the terminal point inside [0,1]; the
   // old u+.008 endpoint raised a negative radius to fractional powers.
   float du=u>.99?-.006:.006;
   vec4 q=modelViewMatrix*vec4(ribbon(clamp(u+du,0.,1.)),1.);
   vec2 slope=sign(du)*(q.xy/max(.22,-q.z)-p.xy/max(.22,-p.z));
   vec2 normal=normalize(vec2(-slope.y,slope.x)+vec2(.00000007,-.00000003));
   float edge=sin(3.14159265*clamp(u,.001,.999));
   float width=mix(.039,.105,aTrack.w)+aFiber.w*(.44+.96*aTrack.w);
   width*=.30+(SHAFT>.5?.90:1.08)*pow(edge,.67);
   p.xy+=normal*aTrack.y*width;
   gl_Position=projectionMatrix*p;
   vLane=aTrack;
   vKind=vec2(aFiber.z,aFiber.w);
  }`,
  /* glsl */`
  uniform float uClock,uGain;
  varying vec4 vLane;varying vec2 vKind;
  const float SHAFT=${shaft?'1.':'0.'};
  void main(){
   float u=vLane.x,seed=vLane.w,crossRail=abs(vLane.y);
   float along=u*(26.+8.*seed)-uClock*(2.5+1.14*seed)+19.*seed;
   float noiseLight=.63+.37*sin(along+1.6*sin(u*28.+uClock*.9));
   float softness=exp(-crossRail*crossRail*mix(4.8,2.8,vKind.y));
   float fiber=softness*(1.-smoothstep(.65,1.,crossRail));
   float cuts=smoothstep(.008,.245,u)*(1.-smoothstep(.91,.999,u));
   float scuffs=.75+.25*sin(u*139.+17.*seed);
   vec3 hue=vLane.z<.5?vec3(.028,.267,1.4):vLane.z<1.5?vec3(.015,1.03,.28):
            vLane.z<2.5?vec3(1.32,.082,.024):vec3(1.4,.74,.049);
   if(SHAFT>.5){
    hue=mix(vec3(.013,.58,.48),vec3(.31,.91,.72),pow(seed,1.35));
    if(vLane.z>2.5)hue=mix(hue,vec3(.86,.58,.20),.47);
    cuts*=.83+.17*sin(u*11.4-uClock*1.2+3.1*seed);
   }else hue=mix(hue,vec3(1.2,.7,.14),.87*smoothstep(.84,.99,u));
   // Moving glints trace a single direction along the filament without
   // a full-screen intensity pulse. Wider veils stay translucent.
   float crest=pow(.5+.5*cos(u*13.4-uClock*2.95+vLane.z*2.17+seed*.91),7.);
   float coverage=fiber*cuts*vKind.x*mix(.89,.34,vKind.y)*(.33+.67*noiseLight)*scuffs;
   vec3 lit=hue*(.73+.34*noiseLight+crest*.82);
   lit+=vec3(.54,.47,.25)*crest*fiber*(1.-vKind.y);
   gl_FragColor=vec4(lit,uGain*coverage);${gl}
  }`,{uPinch:{value:0}});
 const mesh=new T.Mesh(geo,mat);
 mesh.name=mat.name;mesh.renderOrder=16;mesh.frustumCulled=false;return mesh;
}
export function makeNascentCore(){
 const mat=opticalMaterial('落云宗 · 内丹凝辉',
 /* glsl */`
  varying vec3 vLocal,vEye,vNormal;
  void main(){ vLocal=position;vec4 p=modelViewMatrix*vec4(position,1.);vEye=-p.xyz;vNormal=normalMatrix*normal;gl_Position=projectionMatrix*p;}
 `,
 /* glsl */`
  uniform float uGain,uClock;
  varying vec3 vLocal,vEye,vNormal;
  ${noise}
  void main(){
   vec3 p=normalize(vLocal);
   float rim=pow(1.-max(0.,dot(normalize(vEye),normalize(vNormal))),2.6);
   float veinA=fBm(4.7*p.xz+3.1*p.y+vec2(uClock*.19,-uClock*.13));
   float veinB=fBm(6.8*p.zy+3.8*veinA-vec2(.17,-.09)*uClock);
   float grain=.46+.54*noise(p.xy*37.+veinB*12.);
   float contour=.5+.5*sin(28.*veinB+8.7*p.x+5.*p.y);
   float flecks=pow(contour,6.)*grain;
   vec3 color=mix(vec3(.31,.052,.017),vec3(.96,.52,.115),smoothstep(.21,.69,veinA*.45+veinB*.62+.19*flecks));
   color=mix(color,vec3(1.,.89,.49),.61*rim+.36*flecks);
   // A dark molten interior with a thin, luminous horizon reads as a
   // contracting core rather than a flat opaque disc even in daylight.
   float side=clamp(dot(normalize(vNormal),normalize(vec3(-.63,.74,.30))),0.,1.);
   float seam=1.-smoothstep(.008,.042,abs(veinB-.467));
   color=mix(vec3(.084,.012,.006),color,.24+.44*side+.26*flecks);
   color+=vec3(1.42,.68,.125)*(.46*seam+1.15*rim);
   color+=vec3(.37,.12,.012)*pow(side,6.);
   gl_FragColor=vec4(color,uGain*(.94+.055*rim));${gl}
  }`,{},false,T.FrontSide);
 const mesh=new T.Mesh(new T.SphereGeometry(1,32,24),mat);
 mesh.name=mat.name;mesh.renderOrder=17;return mesh;
}
/** A soft physically-sized bloom, not a screen wash or a large light sprite
 * that follows the player. Plane faces the camera; depth still applies. */
export function makeDiffusion(name:string,width:number,height:number,hue:T.Color,shade=1){
 const mat=opticalMaterial(name,/* glsl */`
 varying vec2 face;
 void main(){face=uv;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.0);
  vec2 scl=vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz));
  center.xy+=scl*position.xy;gl_Position=projectionMatrix*center;}
 `,/* glsl */`
 uniform float uGain,uShape;uniform vec3 uHue;varying vec2 face;
 void main(){vec2 p=2.*face-1.;float r=dot(p,p);
 float width=max(.045,1.-r);
 float light=pow(exp(-3.8*r)*width,uShape)*(1.-smoothstep(.62,1.,r));
 if(light<.0002)discard;
 gl_FragColor=vec4(uHue,uGain*light);${gl}
 }`,{uHue:{value:hue},uShape:{value:shade}});
 const mesh=new T.Mesh(new T.PlaneGeometry(width,height),mat);
 mesh.name=name;mesh.renderOrder=14;mesh.frustumCulled=false;
 return mesh;
}
/** Deep ink cloud deck with broken stratified gold openings. Its opacity
 * drops into the host sky radially; it is never a full screen overlay. */
export function makeNascentCloud(name:string,span:number,depth:number,shape:number,ink=true){
 const mat=opticalMaterial(name,/* glsl */`
  varying vec2 face;
  void main(){face=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,/* glsl */`
  uniform float uGain,uClock,uShape,uDawn;
  varying vec2 face;
  ${noise}
  void main(){
   vec2 p=2.*face-1.;
   float reach=1.-smoothstep(.36,1.,length(p*vec2(.88,1.04)));
   if(reach<.002)discard;
   vec2 q=p*vec2(6.8,9.27)+uShape*.29+vec2(.018,-.036)*uClock;
   float belt=fBm(q+1.4*vec2(noise(q*.56),noise(q.yx*.3)));
   float lumps=fBm(q*1.56+vec2(1.6*belt,2.7*belt));
   float edge=smoothstep(.31,.71,(belt*.43+.72*lumps));
   float gap=smoothstep(.09,.53,abs(p.y+.14-.19*sin(2.2*p.x)+.19*(belt-.5)));
   float hot=(1.-gap)*(smoothstep(.37,.66,lumps+.115*sin(5.5*p.x+uShape))*.73+.14);
   vec3 hue=mix(vec3(.028,.058,.105),vec3(.102,.17,.198),edge);
   hue=mix(hue,vec3(.81,.46,.124),hot*(.19+.32*uDawn));
   float light=mix(.37,.89,edge)*reach;
   ${ink?'':'hue=mix(vec3(.035,.44,.54),vec3(.45,.66,.56),hot);light*=.26*edge;'}
   if(light<.001)discard;
   gl_FragColor=vec4(hue,uGain*light);${gl}
  }`,{uShape:{value:shape},uDawn:{value:0}},!ink);
 const mesh=new T.Mesh(new T.PlaneGeometry(span,depth).rotateX(-Math.PI/2),mat);
 mesh.name=name;mesh.renderOrder=ink?11:12;return mesh;
}
export function makeNascentDust(){
 const n=360,r=seeded(45057),pos=new Float32Array(3*n),a=new Float32Array(4*n);
 for(let i=0;i<n;i++){
  const q=r()*tau,v=22*Math.pow(r(),.76)+.7,d=r();
  pos.set([Math.cos(q)*v,1.4+12*Math.pow(r(),1.5),Math.sin(q)*v-5.0],i*3);
  a.set([.4+4.6*r(),.4+.6*r(),d,.24+.74*r()],i*4);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('aMote',new T.BufferAttribute(a,4));
 const mat=opticalMaterial('落云宗 · 散落游尘',/* glsl */`
  attribute vec4 aMote;uniform float uClock;varying vec3 vMote;
  void main(){
   vec3 p=position;float w=uClock*(.2+.32*aMote.y)+aMote.z*21.;
   p.x+=.87*cos(w)+.015*uClock;p.z+=.65*sin(w);p.y+=.33*sin(.62*w)+.06*uClock;
   vec4 view=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*view;
   gl_PointSize=clamp(aMote.x*13./max(2.,-view.z),1.,8.);
   vMote=vec3(aMote.w*(.77+.23*sin(1.38*w)),aMote.z,aMote.x);
  }`,/* glsl */`
  uniform float uGain;varying vec3 vMote;
  void main(){
   vec2 p=2.*gl_PointCoord-1.;float r=dot(p,p);
   if(r>1.)discard;
   vec3 hue=mix(vec3(.17,.68,.77),vec3(.97,.64,.31),smoothstep(.37,.66,vMote.y));
   gl_FragColor=vec4(hue,uGain*vMote.x*exp(-2.8*r)*(1.-smoothstep(.4,1.,r)));${gl}
  }`);
 const mesh=new T.Points(geo,mat);mesh.name=mat.name;mesh.renderOrder=25;mesh.frustumCulled=false;return mesh;
}

/** One irregular outward sky ripple. The shader wave is damped vertically by
 * the clouds and occluded by the ridge, never a fixed hovering torus. */
export function makeSkyRipple(){
 const name='落云宗 · 云面青晕';
 const mat=opticalMaterial(name,/* glsl */`
  varying vec2 vPlain;void main(){vPlain=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `, /* glsl */`
  uniform float uGain,uRadius,uClock;varying vec2 vPlain;
  ${noise}
  void main(){
   float r=length(vPlain);
   if(r<.001||r>42.)discard;
   vec2 n=vPlain/r;
   float crimp=noise(3.5*n+uClock*.035)+.4*noise(9.*n);
   float line=(r-uRadius+.82*crimp);
   if(abs(line)>5.5)discard;
   float holes=smoothstep(.27,.66,noise(n*6.8+uClock*.082));
   float halo=exp(-line*line*.19);
   float crest=(line-.55)*.94;
   float rim=exp(-crest*crest);
   float op=(.59*halo+.41*rim)*holes*(1.-smoothstep(31.,42.,r));
   gl_FragColor=vec4(mix(vec3(.01,.19,.27),vec3(.073,.74,.62),rim),op*uGain);${gl}
  }`,{uRadius:{value:0}});
 const mesh=new T.Mesh(new T.PlaneGeometry(85,85).rotateX(-Math.PI/2),mat);
 mesh.name=name;mesh.renderOrder=13;return mesh;
}


/** A second depth layer behind the summit, not an overlay. The backlight
 * grows out of the rising column, opens into a broken aureole and drifts
 * apart with the jade flecks. The mask goes to zero at all four edges. */
export function makeSkyAureole(){
 const mat=opticalMaterial('落云宗 · 云开背光',/* glsl */`
 varying vec2 vDisk;
 void main(){
  vDisk=2.*uv-1.;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }
 `,/* glsl */`
 uniform float uClock,uGain,uForm,uPart;
 varying vec2 vDisk;
 ${noise}
 void main(){
  vec2 p=vDisk;
  float r=length(p);
  if(r>.998)discard;
  vec2 n=p/max(r,.0001);
  float a=atan(p.y,p.x+.00001);
  float curl=fBm(p*4.7+vec2(.061,-.045)*uClock);
  float tendril=noise(n*15.8+vec2(.6*r,-.051*uClock)+curl*1.44);
  float breaks=smoothstep(.15,.67,noise(n*2.65+.038*uClock+curl));
  float ray=pow(tendril,3.3)*(.2+.8*breaks);
  float open=.19+.25*uForm+.24*uPart;
  float d=r-open-.045*(curl-.45);
  float bow=exp(-abs(d)*24.)*(.17+.83*breaks);
  float gold=exp(-abs(d+.016)*109.)*breaks;
  float penumbra=1.-smoothstep(.28,.99,r);
  float wave=.5+.5*sin(8.*a-1.6*r+.12*uClock);
  float radial=(.10+.52*ray+.07*wave)*penumbra;
  vec3 haze=mix(vec3(.012,.036,.103),vec3(.046,.124,.17),curl);
  vec3 lit=vec3(.054,.94,.699)*(radial+bow*.21)+vec3(2.15,1.32,.34)*gold;
  float sun=exp(-7.25*r*r);
  float beam=exp(-abs(p.x)*15.)*(1.-smoothstep(.2,.76,abs(p.y)));
  lit+=vec3(.70,.98,.65)*(.17*sun+.7*beam*(1.-uForm));
  float alpha=uGain*(1.-smoothstep(.44,.995,r))*(.50+.37*curl);
  gl_FragColor=vec4(haze+lit,alpha);${gl}
 }`,{uForm:{value:0},uPart:{value:0}},false);
 const mesh=new T.Mesh(new T.PlaneGeometry(58,58),mat);
 mesh.renderOrder=13;mesh.name=mat.name;return mesh;
}
