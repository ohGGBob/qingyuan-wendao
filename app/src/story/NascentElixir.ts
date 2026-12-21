import * as T from 'three';

// No external matcaps, lights or maps. The tabletop is only a few centimetres
// from the lens. Large warm area lights baked into this small local material
// keep the white pearl and ceramic readable under both direct and ACES paths.
type Surface='elixir'|'porcelain'|'teak'|'silver'|'bronze';
const paint:Record<Surface,string>={
 elixir:/* glsl */`
   vec3 v=normalize(vKiln);
   vec3 n=normalize(normal),eye=normalize(vViewPosition);
   float incidence=clamp(dot(n,eye),0.,1.);
   vec3 halfSky=normalize(vec3(-.34,.66,.60)+eye);
   float key=smoothstep(-.39,.91,dot(n,normalize(vec3(-.40,.77,.57))));
   float bounce=pow(max(0.,dot(n,normalize(vec3(.75,-.55,.15)))),2.);
   float curve=v.y*.91+.23*sin(3.2*v.z+1.54*v.x)+.075*sin(v.x*7.4-3.7*v.z);
   float fibre=.5+.5*sin(19.*curve+1.63*sin(6.3*v.z+5.01*v.y));
   float vein=smoothstep(.84,1.,fibre)*(.5+.5*sin(6.4*v.x+4.6*v.z));
   float softPulse=.5+.5*cos(8.4*v.x+4.12*v.y+4.62*v.z);
   vec3 milk=mix(vec3(.098,.109,.094),vec3(.83,.795,.70),key);
   milk+=vec3(.165,.083,.016)*bounce;
   milk+=vec3(.078,.056,.052)*softPulse*incidence;
   float halo=pow(incidence,2.5);
   milk+=vec3(.095,.061,.025)*halo;
   milk=mix(milk,milk*vec3(1.17,.833,.57),.50*vein);
   milk+=vec3(.076,.046,.024)*fibre*halo;
   vec3 grainAt=floor(v*32.);
   float seed=fract(sin(dot(grainAt,vec3(17.31,4.43,66.1)))*713.13);
   float powder=smoothstep(.84,.995,seed)*(1.-smoothstep(.01,.29,length(fract(v*32.)-.5)));
   milk+=vec3(.20,.132,.047)*powder*halo;
   float edge=1.-incidence;
   milk+=vec3(.23,.217,.165)*pow(edge,3.2);
   milk+=vec3(.014,.042,.071)*pow(max(0.,-n.x),2.1);
   float gl=max(0.,dot(halfSky,n));
   vec3 shine=vec3(.76,.87,1.)*(.116*pow(gl,15.)+1.24*pow(gl,341.));
   shine+=vec3(.98,.76,.49)*.56*pow(max(0.,dot(n,normalize(vec3(.64,.42,.64)))),240.);
   outgoingLight=milk+shine;
 `,
 porcelain:/* glsl */`
   float r=length(vKiln.xz);
   float a=atan(vKiln.x,vKiln.z+.000001);
   float form=smoothstep(.038,.113,r);
   vec3 celadon=mix(vec3(.099,.189,.162),vec3(.015,.058,.062),form);
   celadon*=1.+.022*sin(r*814.+.16*sin(a*5.));
   // Five flowing ridges, with the bare ceramic showing through the cuts.
   float ivory=smoothstep(.093,.106,r)*(1.-smoothstep(.116,.119,r));
   float petals=1.-smoothstep(.0004,.0013,abs(r-.082-.010*cos(a*7.)));
   float echo=1.-smoothstep(.0001,.001,abs(r-.083-.011*cos(a*7.)));
   float rib=max(0.,cos(a*7.-.57))*.28*exp(-3180.*(r-.082)*(r-.082));
   float trim=1.-smoothstep(.0007,.0015,abs(r-.112));
   vec3 inlay=mix(celadon,vec3(.19,.34,.292),.40*ivory+.31*petals+rib);
   inlay=mix(inlay,vec3(.63,.43,.185),trim+.12*echo);
   float contact=1.-smoothstep(.002,.051+.019*uFloat,r);
   inlay*=1.-contact*(.73-.29*uFloat);
   vec3 n=normalize(normal);
   float shine=max(0.,dot(n,normalize(vec3(.034,.83,.55))));
   float side=max(0.,dot(n,normalize(vec3(-.47,.74,.34))));
   outgoingLight=inlay*(.72+.35*max(n.y,0.))+
     vec3(.06,.077,.095)*pow(shine,25.)+vec3(.18,.145,.10)*pow(side,49.);
 `,
 teak:/* glsl */`
   vec3 p=vKiln*100.;
   float grain=.5+.5*sin(3.5*p.z+.58*sin(.58*p.x+p.z)+.027*p.x*p.x);
   float edge=max(abs(vKiln.x)-.14,abs(vKiln.z)-.1365);
   float gilt=(1.-smoothstep(.00045,.00135,abs(edge+.0045)))*smoothstep(.009,.013,vKiln.y);
   float ground=smoothstep(.047,.113,length(vKiln.xz));
   vec3 wood=mix(vec3(.058,.025,.020),vec3(.076,.033,.025),grain);
   outgoingLight=mix(wood*(.22+.58*ground),vec3(.36,.213,.096),.72*gilt);
 `,
 bronze:/* glsl */`
   vec3 n=normalize(normal);
   float shine=max(0.,dot(n,normalize(vec3(-.44,.39,.67))));
   outgoingLight=vec3(.124,.065,.031)+vec3(.38,.28,.13)*pow(shine,4.)+
    vec3(.28,.24,.14)*pow(shine,36.)+vec3(.086,.103,.096)*max(n.y,0.);
 `,
 silver:/* glsl */`
   vec3 n=normalize(normal);
   vec3 r=reflect(-normalize(vViewPosition),n);
   float cool=.17+.68*smoothstep(-.48,.95,r.y);
   float side=pow(max(0.,dot(normalize(vec3(-.5,.7,.2)),r)),9.);
   float streak=pow(max(0.,dot(normalize(vec3(.73,.53,.35)),r)),43.);
   float grain=.977+.023*sin(vKiln.y*913.);
   float radius=length(vKiln.xz),a=atan(vKiln.x,vKiln.z+.000001);
   float patina=smoothstep(.151,.163,radius)*(1.-smoothstep(.03,.113,abs(vKiln.y-.118)));
   float ridge=smoothstep(.018,.023,abs(vKiln.y-.121));
   float scroll=1.-smoothstep(.0028,.0048,abs(vKiln.y-.122-.010*cos(17.*a)));
   outgoingLight=(vec3(.48,.57,.585)*cool+vec3(.20,.24,.28)*side+
    vec3(.73,.60,.31)*streak+vec3(.085,.042,.022)*max(-r.y,0.))*grain;
   outgoingLight=mix(outgoingLight,outgoingLight*.47+vec3(.099,.059,.026),patina*max(scroll,1.-ridge));
 `,
};
export function kiln(kind:Surface,raise={value:0}){
 const material=new T.MeshMatcapMaterial({name:'静台 · '+kind});
 material.customProgramCacheKey=()=>'nascent.kiln.1.'+kind;
 material.onBeforeCompile=shader=>{
  shader.uniforms.uFloat=raise;
  shader.vertexShader='varying vec3 vKiln;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\n vKiln=position;');
  shader.fragmentShader='varying vec3 vKiln;\n uniform float uFloat;\n'+shader.fragmentShader
    .replace('#include <opaque_fragment>',paint[kind]+'\n #include <opaque_fragment>');
 };
 return material;
}

/** Three fine spirals in a single draw. Their true depth lets the pill break
 * the steam as the coils pass behind it. No frame-based random positions. */
export function steamVeils(){
 const n=72,pos=new Float32Array(n*3*4*3),uv=new Float32Array(n*3*4*2),index=new Uint16Array(3*n*6);
 for(let j=0,k=0,i=0;j<3;j++)for(let l=0;l<n;l++){
   const b=k;
   for(const y of [-1,1])for(const x of [-1,1]){
    pos.set([(l+.5)/n,0,j],3*k);uv.set([x,y],2*k);k++;
   }
   index.set([b,b+1,b+2,b+1,b+3,b+2],i);i+=6;
 }
 const shape=new T.BufferGeometry();
 shape.setAttribute('position',new T.BufferAttribute(pos,3));
 shape.setAttribute('uv',new T.BufferAttribute(uv,2));shape.setIndex(new T.BufferAttribute(index,1));
 shape.boundingSphere=new T.Sphere(new T.Vector3(0,.042,0),.176);
 const mat=new T.ShaderMaterial({
  name:'九曲 · 绕丹白气',uniforms:{uGain:{value:0},uClock:{value:0}},depthWrite:false,
  transparent:true,side:T.DoubleSide,forceSinglePass:true,blending:T.NormalBlending,
  vertexShader:/* glsl */`
  uniform float uClock;
  varying vec4 vWisps;
  vec3 spiral(float t,float k){
    float a=2.0944*k-.69*uClock+t*(6.36-.43*k)+.25*sin(10.*t+k+uClock);
    float radius=mix(.047,.031,smoothstep(.24,.77,t))+.007*sin(k+13.*t-uClock);
    vec3 centre=vec3(cos(a)*radius,-.029+(.141-.011*k)*t,sin(a)*radius);
    centre.x+=t*t*(.023*sin(uClock+.67*k+8.21*t)+.009);
    centre.z+=t*.014*cos(uClock*.87+5.50*t+k);
    return centre;
  }
  void main(){
    // Overlapping elliptical droplets avoid folded triangles at sharp turns.
    float t=position.x,k=position.z;
    vec3 point=spiral(t,k);
    vec4 p=modelViewMatrix*vec4(point,1.);
    vec2 tangent=(modelViewMatrix*vec4(spiral(t+.003,k)-spiral(t-.003,k),0.)).xy;
    vec2 side=normalize(vec2(tangent.y,-tangent.x)+vec2(.000001,0.));
    vec2 along=vec2(-side.y,side.x);
    float speed=clamp(length(tangent)*495.,.26,1.);
    vWisps=vec4(uv,t,k);
    p.xy+=side*uv.x*(.0077+.010*t)*(.78+.18*sin(t*14.+k-uClock))+
          along*uv.y*(.008+.005*speed+.005*t);
    gl_Position=projectionMatrix*p;
  }`,
  fragmentShader:/* glsl */`
  varying vec4 vWisps;
  uniform float uClock,uGain;
  void main(){
    float t=vWisps.z,k=vWisps.w,seed=k*2.45-uClock;
    vec2 q=vWisps.xy;
    float d=dot(q,q);
    float soft=exp(-3.7*d)*(1.-smoothstep(.65,1.,d));
    float strand=exp(-19.*q.x*q.x-5.*q.y*q.y);
    float taper=smoothstep(.001,.18,t)*(1.-smoothstep(.53,1.,t));
    float billow=.72+.16*sin(31.71*t-2.1*uClock+k)+.11*sin(17.06*t+seed);
    float opacity=uGain*taper*(.184*soft+.060*strand)*billow;
    if(opacity<.002)discard;
    gl_FragColor=vec4(mix(vec3(.74,.84,.81),vec3(1.51,1.59,1.54),strand),opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
 });
 const veil=new T.Mesh(shape,mat);veil.name=mat.name;veil.renderOrder=15;
 return veil;
}

