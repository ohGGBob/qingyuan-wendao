import {receiveCourtBounce} from '../shaders/CourtBounce'
import * as T from 'three'

/** Portrait-only optics. The source head keeps its original vertex deformation:
 * the texture frame is the unarticulated head, not a screen-space projection.
 * A focal head and its hair cards share one atlas set across costume changes. */
export interface PortraitPigment {
  albedo:T.Texture
  /** R = vermilion border, G = physical roughness, B = thin-tissue weight. */
  roughness:T.Texture
  normal:T.Texture
}
export interface PortraitFilaments {
  alpha:T.Texture
  /** R = fibre id, G = pigment density, B = cuticle offset. */
  id:T.Texture
  normal:T.Texture
}
const {min,max,abs,sin,cos,sqrt,exp,floor}=Math
const clip=(x:number)=>min(1,max(0,x))
function hermite(a:number,b:number,x:number){
  const k=clip((x-a)/(b-a))
  return k*k*(3-2*k)
}
function stream(seed:number){
  return ()=>{
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
    return (seed>>>0)/4294967296
  }
}
const square=(x:number)=>x*x
const bell=(x:number,c:number,w:number)=>exp(-square((x-c)/w))
let complexion:PortraitPigment|undefined
let filaments:PortraitFilaments|undefined

function texture(p:Uint8ClampedArray,n:number,label:string,pigment=false):T.Texture{
  // Canvas rows are stored top-down, with v=1 at the crown.
  const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(n,n):
    typeof HTMLCanvasElement==='function'&&typeof document!=='undefined'?document.createElement('canvas'):null
  let t:T.Texture
  if(canvas){
    canvas.width=canvas.height=n
    const ctx=canvas.getContext('2d') as CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D|null
    if(!ctx)throw new Error('Portrait atlas requires a 2D drawing context')
    const pixels=ctx.createImageData(n,n);pixels.data.set(p);ctx.putImageData(pixels,0,0)
    t=new T.CanvasTexture(canvas)
  }else{
    // Node's rig and UV checks use identical pixels, not a mock atlas.
    t=new T.DataTexture(new Uint8Array(p.buffer),n,n,T.RGBAFormat)
  }
  t.name=label;t.flipY=true;t.generateMipmaps=true
  t.wrapS=t.wrapT=T.ClampToEdgeWrapping
  t.colorSpace=pigment?T.SRGBColorSpace:T.NoColorSpace
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=4
  t.needsUpdate=true
  return t
}
function normalField(height:Float32Array,n:number,strength:number,label:string){
  const texels=new Uint8ClampedArray(n*n*4)
  for(let y=0;y<n;y++){
    for(let x=0;x<n;x++){
      const i=y*n+x
      const dx=(height[y*n+max(0,x-1)]-height[y*n+min(n-1,x+1)])*strength
      const dy=(height[min(y+1,n-1)*n+x]-height[max(y-1,0)*n+x])*strength
      const mag=127.5/sqrt(1+dx*dx+dy*dy)
      texels[4*i]=127.5+dx*mag;texels[4*i+1]=127.5+dy*mag
      texels[4*i+2]=127.5+mag;texels[4*i+3]=255
    }
  }
  return texture(texels,n,label)
}
function grain(n:number,rnd:()=>number){
  const table=Float32Array.from({length:(n+1)*(n+1)},()=>rnd()-.5)
  return (u:number,v:number)=>{
    const x=u*n,y=v*n,ix=floor(x),iy=floor(y),a=hermite(0,1,x-ix),b=hermite(0,1,y-iy),k=ix+(n+1)*iy
    return (table[k]*(1-a)+table[k+1]*a)*(1-b)+(table[k+n+1]*(1-a)+table[k+n+2]*a)*b
  }
}
function axis(n:number,axis:'x'|'y',center:number,radius:number){
  return Float32Array.from({length:n},(_,i)=>{
    const f=(i+.5)/n-.5
    return bell(axis==='x'?abs(f)*.176:-f*.248,center,radius)
  })
}
/** The millimetric crease matches the rest curve of the folded mouth.
 * Texture stays attached to both lips as the lower jaw moves away. */
export function portraitMouthRest(x:number){
  return -.06965+.00046*bell(abs(x),.0058,.0041)
}
export function getPortraitSkinMaps():PortraitPigment{
  if(complexion)return complexion
  const n=1024,random=stream(0x5ab1af6d),broad=grain(14,random),freckle=grain(146,random)
  const field=new Float32Array(n*n),paint=new Uint8ClampedArray(4*n*n),zones=new Uint8ClampedArray(4*n*n)
  const xBand=(c:number,r:number)=>axis(n,'x',c,r),yBand=(c:number,r:number)=>axis(n,'y',c,r)
  const cheekX=xBand(.044,.021),cheekY=yBand(-.034,.018)
  const orbitX=xBand(.031,.022),orbitY=yBand(-.0065,.0115),lowerY=yBand(-.0195,.005)
  const tipX=xBand(0,.0125),tipY=yBand(-.044,.0084),sideX=xBand(.0137,.0066)
  const bridgeY=yBand(-.026,.022),jawX=xBand(.055,.024),jawY=yBand(-.061,.025)
  const chinX=xBand(0,.021),chinY=yBand(-.093,.013),underLip=yBand(-.0786,.0043)
  const templeX=xBand(.061,.017),templeY=yBand(.008,.032)
  const grooveX=xBand(0,.0034),grooveY=yBand(-.0598,.0046)
  const seam=Float32Array.from({length:n},(_,i)=>portraitMouthRest(.176*((i+.5)/n-.5)))
  // Each pore has a central dimple and a softer raised rim. The field is
  // baked once; broad cheek colour, stubble and mouth never slide with light.
  for(let i=0;i<30100;i++){
    const x=2+floor(random()*(n-4)),y=2+floor(random()*(n-4)),a=.14+random()*.44
    const j=y*n+x
    field[j]-=a
    field[j-1]+=a*.15;field[j+1]+=a*.11
    field[j-n]+=a*.2;field[j+n]+=a*.08
  }
  for(let j=0;j<n;j++){
    const v=(j+.5)/n,y=(.5-v)*.248
    const top=hermite(.001,.011,y)*(1-hermite(.034,.046,y))
    const stem=hermite(-.058,-.045,y)*(1-hermite(.012,.03,y))
    for(let i=0;i<n;i++){
      const u=(i+.5)/n,sx=(u-.5)*.176,x=abs(sx),k=j*n+i,h=4*k
      const cheek=cheekX[i]*cheekY[j],socket=orbitX[i]*orbitY[j],lower=orbitX[i]*lowerY[j]
      const tip=tipX[i]*tipY[j],alar=sideX[i]*bridgeY[j]
      const shave=jawX[i]*jawY[j],temple=templeX[i]*templeY[j],phil=grooveX[i]*grooveY[j]
      const chin=chinX[i]*chinY[j],cleft=chinX[i]*underLip[j]
      const high=(1-hermite(.036,.057,x))*top
      const ridge=(1-hermite(.009,.017,x))*stem
      let lip=0,crest=0,line=0,moist=0,grooves=0
      if(x<.027&&y>-.079&&y<-.06){
        const a=x/.02455,t=max(0,1-a*a),f=y-seam[i]
        const border=hermite(-.0049*t-.0016,-.0049*t+.0017,f)*
          (1-hermite((.00267+.00156*bell(x,.006,.0047))*t-.0007,(.00267+.00156*bell(x,.006,.0047))*t+.0015,f))
        lip=border*(1-hermite(.78,1.071,a))
        crest=lip*hermite(-.0011,.00052,f)
        line=bell(f,0,.00049)*(1-hermite(.67,1.02,a))
        moist=lip*bell(f,-.00284,.00115)
        const rings=sx*4715+1.4*sin(751*sx)+f*432*sin(138*sx)+.31*sin(1332*f+170*sx)
        grooves=lip*(sin(rings)*.239+cos(rings*1.92+f*270)*.092+sin(513*sx+f*298)*.07)
      }
      const t=max(high,ridge,lip)
      const fine=freckle(u,v),hue=broad(u,v)
      const pores=(random()-.5)*.115+field[k]*(1-.84*lip)
      const detail=hue*2.9+fine*1.9+pores*3.4+grooves*4.5
      const value=detail+chin*3.5-14*socket-6*lower-5*alar-3*shave-6*temple-7*phil-12*cleft
      // sRGB paint. Do not multiply a photographed complexion by orange
      // sun twice: the terminator and the key are applied later in linear.
      paint[h]=230+value+2*cheek+2*tip-30*lip-13*crest-47*line+3*moist
      paint[h+1]=189+value-3*cheek-4.7*tip-2.4*lower-48*lip-13*crest-44*line+4*moist
      paint[h+2]=156+value-3.2*cheek-4.2*tip+1.3*hue-36*lip-12*crest-41*line+3*moist
      paint[h+3]=255
      zones[h]=255*lip
      zones[h+1]=255*(.64-.26*t+.011*fine+.007*hue)
      zones[h+2]=255*clip(.13+.45*tip+.41*cheek+.39*lip+.075*lower)
      zones[h+3]=255
      field[k]=pores+grooves+fine*.094-.42*line
    }
  }
  return complexion={
    albedo:texture(paint,n,'绢肤 · 底色 1024',true),
    roughness:texture(zones,n,'绢肤 · 唇区/粗糙度/薄层 1024'),
    normal:normalField(field,n,.54,'绢肤 · 毛孔与唇纹 1024')
  }
}

/** Each continuous fibre has its own seeded width, pigment, offset, phase
 * and tapered terminal. The red payload is stable along the full curve. */
export function getPortraitHairMaps():PortraitFilaments{
  if(filaments)return filaments
  const n=512,random=stream(0x6ca2f44f)
  const height=new Float32Array(n*n),ids=new Uint8ClampedArray(4*n*n),alpha=new Uint8ClampedArray(4*n*n)
  for(let i=0;i<n*n;i++){
    const u=(i%n+.5)/n,v=1-(floor(i/n)+.5)/n
    const skirt=hermite(.009,.186,u)*(1-hermite(.811,.991,u))
    const end=1-hermite(.67,.992,v+square(u-.5)*.23)
    const k=i*4
    alpha[k+3]=ids[k+3]=255
    alpha[k]=alpha[k+1]=alpha[k+2]=109*skirt*end
    ids[k]=ids[k+2]=127;ids[k+1]=104
  }
  for(let fiber=0;fiber<176;fiber++){
    const base=(fiber+random())/176
    const radius=.85+random()*2.72,curve=(random()-.5)*.051
    const id=random(),value=.27+random()*.63,offset=.08+random()*.84
    const angle=random()*6.283185307,step=2.78+random()*3
    const length=.715+.28*random()-.194*abs(base-.5)
    const loft=.62+.38*random(),peak=1.5+random()*1.05
    for(let y=0;y<n;y++){
      const v=1-(y+.5)/n,q=v/length
      if(q>=1)continue
      const u=base*(1-.269*v*v)+.1345*v*v+curve*sin(step*v+angle)+.014*sin(v*4.6+base*5.4)
      const w=.45+radius*(1-.74*q*q),x0=n*u
      const fade=loft*(1-hermite(.79,1,q))*hermite(-.002,.057,u)*(1-hermite(.947,1.004,u))
      for(let x=max(0,floor(x0-w-1));x<min(n,x0+w+1);x++){
        const a=(x+.5-x0)/w
        const weight=fade*(1-hermite(.32,1.17,abs(a)))
        if(weight<=.0006)continue
        const i=y*n+x,k=i*4
        const cover=weight*(255-alpha[k])
        alpha[k]=alpha[k+1]=alpha[k+2]=alpha[k]+cover
        const h=weight*max(0,1-a*a)*peak
        if(h>height[i]){
          height[i]=h;ids[k]=id*255;ids[k+1]=value*255;ids[k+2]=offset*255
        }
      }
    }
  }
  return filaments={
    alpha:texture(alpha,n,'发片 · 断续轮廓 512'),
    id:texture(ids,n,'发片 · 束号/纤维/鳞片 512'),
    normal:normalField(height,n,.436,'发片 · 横纹法线 512')
  }
}

const lightFields=/* glsl */`
  #include <common>
  #include <lights_pars_begin>
  varying vec3 vP,vN,vEye,vSun;
  varying vec2 vUv;
  vec3 unitOr(vec3 v,vec3 o){
    float s=dot(v,v);
    return s>1e-17?v*inversesqrt(s):o;
  }
  // Use the articulated view-space chord, not a texture's upright axis in
  // screen space. Signed UV Jacobian also handles mirrored strips correctly.
  mat3 textileFrame(vec3 n,vec2 tex){
    vec3 a=dFdx(-vEye),b=dFdy(-vEye);
    vec2 u=dFdx(tex),v=dFdy(tex);
    float determinantSign=sign(u.x*v.y-u.y*v.x);
    vec3 t=(a*v.y-b*u.y)*determinantSign;
    vec3 s=(b*u.x-a*v.x)*determinantSign;
    vec3 hint=abs(n.y)<.95?vec3(0.,1.,0.):vec3(1.,0.,0.);
    t=unitOr(t-n*dot(n,t),normalize(cross(hint,n)));
    s=unitOr(s-n*dot(n,s)-t*dot(t,s),cross(n,t));
    return mat3(t,s,n);
  }
  vec3 safeLight(vec3 c){
    return c/max(.05,max(c.r,max(c.g,c.b)));
  }
  void keyLight(out vec3 l,out vec3 hue,out float level){
    l=normalize(vSun);hue=vec3(1.,.983,.981);level=1.;
    #if NUM_DIR_LIGHTS > 0
      vec3 power=directionalLights[0].color;
      l=unitOr(directionalLights[0].direction,l);
      hue=mix(vec3(1.),safeLight(power),.167);
      level=clamp(.32+.29*max(power.r,max(power.g,power.b)),.32,1.21);
    #endif
  }
  vec3 fillLight(vec3 n){
    vec3 c=vec3(.293,.283,.301)+ambientLightColor*.082;
    #if NUM_HEMI_LIGHTS > 0
      c+=.155*getHemisphereLightIrradiance(hemisphereLights[0],n);
    #else
      c+=vec3(.017,.028,.042)*(.49+.51*n.y);
    #endif
    #if NUM_DIR_LIGHTS > 1
      for(int i=1;i<NUM_DIR_LIGHTS;i++){
        float f=clamp(.235+.765*dot(n,directionalLights[i].direction),0.,1.);
        c+=clamp(directionalLights[i].color*vec3(.124,.126,.141)*f,vec3(0.),vec3(.35));
      }
    #endif
    #if NUM_POINT_LIGHTS > 0
      for(int i=0;i<NUM_POINT_LIGHTS;i++){
        vec3 delta=pointLights[i].position+vEye;
        float len=length(delta);
        float f=getDistanceAttenuation(len,pointLights[i].distance,pointLights[i].decay);
        c+=min(vec3(.082),pointLights[i].color*f*max(0.,dot(n,delta/max(.01,len)))*.054);
      }
    #endif
    return min(c,vec3(.94));
  }
`
const finish=/* glsl */`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
const complexionFragment=lightFields+/* glsl */`
  uniform sampler2D pigment,zoneRoughness,microNormal;
  uniform vec4 courtBounce;
  uniform vec3 tone;
  uniform float focal,warm,breadth,age,syllable,focus,smile,shadeBrim,hoodShade,flush,stubble;
  uniform float skinTextureStrength,skinMicroStrength,skinWrap,skinScatter,skinRim;
  float spot(vec2 d,vec2 p,vec2 w){vec2 a=(d-p)/w;return exp(-dot(a,a));}
  void main(){
    vec3 N=unitOr(vN,vec3(0.,0.,1.))*(gl_FrontFacing?1.:-1.);
    vec3 V=normalize(vEye),L,K;
    float level;
    keyLight(L,K,level);
    vec2 uvHead=vec2(vP.x/max(.6,breadth),vP.y);
    vec2 m=vec2(abs(uvHead.x),uvHead.y);
    vec2 tex=uvHead/vec2(.176,.248)+.5;
    bool head=vUv.y>1.5&&vUv.y<3.5;
    bool lids=vUv.y>7.5;
    bool ear=vUv.y>3.5&&vUv.y<5.20;
    float front=(head||lids)?smoothstep(.013,.061,-vP.z)*(1.-smoothstep(.068,.088,m.x)):0.;
    front*=smoothstep(-.135,-.096,m.y);
    float anterior=front*skinTextureStrength;
    vec3 base=texture2D(pigment,tex).rgb;
    vec3 masks=texture2D(zoneRoughness,tex).rgb;
    vec3 micro=texture2D(microNormal,tex).xyz*2.-1.;
    float crisp=1.-smoothstep(.0018,.006,length(fwidth(tex)));
    mat3 basis=textileFrame(N,tex);
    N=normalize(N+(basis[0]*micro.x+basis[1]*micro.y)*front*skinMicroStrength*crisp);
    float wet=masks.r*front;
    float rough=clamp(mix(.64,masks.g,front),.27,.82);
    vec3 dye=mix(vec3(.793,.508,.332),base,anterior);
    float tissue=mix(.15,masks.b,front);
    float ao=1.;
    float hollow=0.;
    if(head||lids){
      float sockets=spot(m,vec2(.03092,-.0075),vec2(.021,.0094));
      float under=spot(m,vec2(.032,-.017),vec2(.020,.0057));
      float arch=spot(m,vec2(.035,-.001),vec2(.024,.0067));
      float browHaze=spot(m,vec2(.033,.00212),vec2(.028,.00531));
      // Two gradients crossing from the nasion into the tear trough. Keep
      // the central ridge brighter without drawing a line down the nose.
      float rootShade=spot(vec2(m.x+.26*m.y,m.y),vec2(.00845,-.0112),vec2(.00582,.012));
      float nasalLight=spot(m,vec2(.0,-.0221),vec2(.00455,.0216));
      float canthus=spot(m,vec2(.0162,-.01122),vec2(.00254,.00163));
      float corner=spot(vec2(m.x,m.y-.245*(m.x-.0456)),vec2(.0456,-.00996),vec2(.00454,.00144));
      float mouthCrease=spot(vec2(m.x,m.y+.20*(m.x-.0228)),vec2(.0228,-.06964),vec2(.00352,.00097));
      float vermilion=spot(m,vec2(.0061,-.06584),vec2(.00575,.00072));
      float nasal=spot(m,vec2(.011,-.050),vec2(.0088,.0042));
      float alar=spot(m,vec2(.00845,-.0513+.14*(m.x-.0085)),vec2(.00367,.00122));
      float crease=spot(m,vec2(.015,-.0491),vec2(.0027,.0047));
      float profile=spot(m,vec2(.057,-.056),vec2(.014,.023));
      float zygoma=spot(m,vec2(.048,-.032),vec2(.023,.014));
      float side=spot(m,vec2(.059,.014),vec2(.017,.024));
      float hairline=smoothstep(.030,.067,m.y+.017*pow(min(1.,m.x/.061),2.));
      float muzzle=spot(m,vec2(.001,-.078),vec2(.016,.0038));
      ao-=front*(.314*sockets+.111*under+.153*arch+.058*browHaze+.171*side+.084*profile+.089*muzzle+.337*hairline);
      ao*=1.-front*(.153*nasal+.186*crease+.741*alar+.115*focus*sockets);
      ao*=1.-front*(.148*rootShade+.214*canthus+.156*corner+.32*mouthCrease);
      dye+=front*(vec3(.025,.020,.015)*nasalLight+vec3(.038,.024,.019)*vermilion+
                  vec3(.019,-.006,-.008)*(canthus+.38*corner));
      ao*=1.-front*age*(.186*under+.115*profile);
      dye+=front*vec3(.017,.009,.007)*zygoma;
      dye+=front*(.36*flush+.044*smile)*vec3(.18,-.131,-.116)*(zygoma+wet);
      if(lids){
        float upper=1.-step(9.5,vUv.y);
        float h=clamp(vUv.y-mix(10.,8.,upper),0.,1.);
        float band=pow(max(0.,sin(3.14159265*vUv.x)),.65);
        float fold=exp(-pow(abs(h-.55+.22*abs(vUv.x-.49))*15.,2.));
        float roll=exp(-pow(abs(h-.408)*5.1,2.))*(1.-upper);
        ao*=1.-band*(mix(.214,.369,upper)*exp(-5.*h)+upper*.197*fold+.032*roll);
        dye+=.038*(1.-upper)*band*exp(-pow(abs(h-.10)*18.,2.));
        tissue=mix(max(tissue,.62),tissue,smoothstep(.22,.84,h));
      }else{
        float throat=clamp(-vUv.x,0.,1.);
        float jaw=1.-smoothstep(-.118,-.069,vP.y-.33*(vP.z+.048));
        ao*=mix(1.-.402*jaw,.629-.159*smoothstep(-.189,-.123,vP.y),throat);
        float opening=1.-smoothstep(.066,.501,abs(vUv.x-1.5));
        hollow=front*opening*(1.-smoothstep(.017,.025,m.x))*smoothstep(-.079,-.074,m.y)*(1.-smoothstep(-.065,-.06,m.y));
        hollow*=.924+.076*syllable;
        dye=mix(dye,vec3(.084,.018,.023),hollow);
        float fuzz=.5+.5*sin(vP.x*1386.+vP.z*773.)*sin(vP.y*1572.-vP.x*1233.);
        float beard=(1.-smoothstep(-.101,-.071,m.y-.28*m.x))*smoothstep(-.14,-.114,m.y);
        dye=mix(dye,vec3(.054,.053,.056),front*stubble*beard*(.441+.24*fuzz*crisp));
      }
    }else if(ear){
      vec2 q=vec2(vUv.x,2.*(vUv.y-4.5));
      // The ear UV stores q=cos(a)*radius, h=sin(a)*radius. Match the
      // carved helix, forked antihelix and tragus, then leave a soft lobe.
      float r=length(q),gate=smoothstep(-.89,-.36,q.y);
      float rim=exp(-pow(abs(r-.881)/.089,2.))*gate;
      float cavity=exp(-pow(abs(r-.686)/.097,2.))*gate;
      float helix=spot(vec2(q.x+.505*q.y*q.y,q.y),vec2(.311,.023),vec2(.154,.523));
      float branch=spot(vec2(q.x+1.37*q.y,q.y),vec2(.486,.438),vec2(.144,.242));
      float concha=spot(q,vec2(-.07,-.071),vec2(.373,.416));
      float canal=spot(q,vec2(-.294,-.129),vec2(.177,.203));
      float overhang=spot(q,vec2(.285,.493),vec2(.315,.281));
      float cartilage=spot(q,vec2(-.58,-.139),vec2(.218,.226));
      float lobe=spot(q,vec2(-.17,-.738),vec2(.398,.248));
      ao=.917+.164*rim-.228*cavity+.17*helix+.137*branch-.234*concha-.339*canal-.164*overhang+.168*cartilage+.055*lobe;
      dye*=vec3(.984,.906,.893);tissue=.864;
    }else if(vUv.y>5.2){
      float nail=spot(vUv,vec2(0.,6.146),vec2(.113,.08));
      dye*=mix(vec3(.956,.885,.865),vec3(1.,.948,.985),nail);
      rough=mix(rough,.45,nail);
    }
    dye*=vec3(1.+.072*warm,1.-.021*warm,1.-.106*warm);
    float nl=dot(N,L),nv=clamp(dot(N,V),0.,1.);
    float wrap=clamp((nl+skinWrap)/(1.+skinWrap),0.,1.);
    // A broad half-tone at the terminator and one sharper lit plane. The
    // nose retains continuous modelling under both diffuse transitions.
    float grad=.65*wrap+.17*smoothstep(.082,.293,wrap)+.18*smoothstep(.52,.729,wrap);
    vec3 ambient=fillLight(N),moon=K*level*(.046+.651*grad);
    vec3 light=ambient+moon;
    // Nearby lanterns replace part of the flat neutral bounce. Cool sky still
    // models upward planes, with a broad amber lobe on the opposite cheek.
    if(courtBounce.w>.0){
      float w=.68*courtBounce.w;
      vec3 aim=mat3(viewMatrix)*courtBounce.xyz;
      float lateral=dot(N,aim);
      float wash=clamp(.279+.721*lateral,0.,1.);
      float lobe=wash*(.68+.32*wash);
      vec3 dusk=ambient*vec3(.484,.517,.646)+moon*vec3(.754,.872,.996);
      dusk+=vec3(1.,.518,.258)*(.022+.592*lobe);
      // Keep the secondary return monotonic with visibility. Its derivative
      // cannot cancel the underlying radiance even next to a strong wick.
      float folded=smoothstep(.174,.408,ao)*max(0.,1.-ao)*inversesqrt(.112+ao*ao);
      dusk+=min(vec3(.242,.206,.174),.77*dusk)*folded;
      light=mix(light,dusk,w);
    }
    vec3 outColor=dye*light*max(.068,ao)*(.87+.13*smoothstep(.008,.4,nv));
    float diffusion=exp(-pow(abs(nl+.068)*4.02,2.));
    vec3 sss=vec3(.084,.021,.013)*diffusion*(.42+tissue);
    sss+=vec3(.098,.021,.012)*tissue*max(0.,-nl)*pow(1.-nv,1.91);
    outColor+=sss*skinScatter*level*ao*(1.-hollow);
    // Dielectric highlight, capped separately from the diffuse and rim.
    vec3 H=unitOr(L+V,N);
    float nh=max(0.,dot(N,H)),vh=max(.0,dot(V,H));
    float a2=rough*rough*rough*rough;
    float denom=nh*nh*(a2-1.)+1.;
    float D=a2/(3.14159*denom*denom+.00001);
    float F=.019+.981*pow(max(0.,1.-vh),5.);
    float k=(rough+1.)*(rough+1.)*.125;
    float spec=D*F/(4.*mix(k,1.,nv)*mix(k,1.,max(0.,nl))+.001);
    outColor+=K*level*min(.119,spec*max(0.,nl)*(.601+.43*wet))*ao*(1.-hollow);
    float rim=pow(1.-nv,3.47)*smoothstep(-.55,.62,dot(N,normalize(vec3(.53,.76,.28))));
    outColor+=vec3(.037,.066,.112)*rim*skinRim*ao;
    if(shadeBrim>.0&&vUv.y>1.5)outColor*=mix(vec3(.71,.72,.78),vec3(.147,.168,.218),smoothstep(-.117,-.031,vP.y+.036*vP.z));
    if(hoodShade>.0&&vUv.y>1.5)outColor*=mix(vec3(.388,.322,.41),vec3(.068,.061,.094),smoothstep(-.132,-.026,vP.y+.042*vP.z));
    gl_FragColor=vec4(max(vec3(.0005),outColor*tone),1.);
`+finish

const cardFragment=lightFields+/* glsl */`
  uniform vec3 color;
  uniform float portrait,cardDensity,cardSheen;
  uniform sampler2D strandAlpha,strandID,strandNormal;
  float silkLobe(vec3 Tn,vec3 N,vec3 H,float offset,float polish){
    vec3 fibre=normalize(Tn+offset*N);
    float th=clamp(dot(fibre,H),-1.,1.);
    float tangentSine=sqrt(max(0.,1.-th*th));
    return smoothstep(-.91,.018,th)*pow(tangentSine,polish);
  }
  void main(){
    vec2 tex=vUv;
    vec3 flow=texture2D(strandID,tex).rgb;
    vec3 ripple=texture2D(strandNormal,tex).rgb*2.-1.;
    float cover=texture2D(strandAlpha,tex).g;
    float fade=1.-smoothstep(.003,.029,length(fwidth(tex)));
    float density=clamp(cover*cardDensity,0.,1.);
    vec3 n=unitOr(vN,vec3(0.,0.,1.))*(gl_FrontFacing?1.:-1.);
    mat3 basis=textileFrame(n,tex);
    vec3 N=normalize(n+basis[0]*ripple.x*mix(.09,.36,fade)+basis[1]*ripple.y*.173);
    vec3 V=normalize(vEye),Tn=basis[1],L,K;
    float level;
    keyLight(L,K,level);
    if(density<.045)discard;
    vec3 H=unitOr(L+V,N);
    float id=(flow.r-.5)*fade;
    float tilt=(flow.b-.5)*.226*fade+.024*sin(7.1*tex.y+id*2.6);
    float bright=silkLobe(Tn,N,H,.063+tilt,88.+id*49.);
    float broad=silkLobe(Tn,N,H,-.217+.83*tilt,28.+id*11.);
    float key=smoothstep(-.26,.763,dot(N,L));
    float rim=pow(1.-clamp(dot(N,V),0.,1.),3.7);
    float fibreShade=.793+.376*flow.g+.102*id;
    vec3 dye=max(color,vec3(.007,.009,.014));
    vec3 c=dye*(fillLight(N)*1.38+K*(.119+.586*key)*level)*fibreShade;
    vec3 glint=vec3(.028,.037,.047)*bright+vec3(.023,.019,.019)*broad;
    glint*=mix(.51,1.01,key)*fibreShade*(.83+.17*portrait);
    c+=cardSheen*level*K*glint;
    c+=vec3(.009,.017,.027)*rim*(.43+.57*key);
    gl_FragColor=vec4(c,density);
`+finish

function extend(base:T.ShaderMaterial,fragmentShader:string,uniforms:Record<string,T.IUniform>){
  const m=base.clone()
  // Keep the same live uniform objects used by actor animation, the shadow
  // depth pass and companion layers. Material rebuilds do not clone textures.
  m.uniforms={...T.UniformsUtils.clone(T.UniformsLib.lights),...base.uniforms,...uniforms}
  m.lights=true;m.fragmentShader=fragmentShader
  return m
}
export function createPortraitSkin(base:T.ShaderMaterial):T.ShaderMaterial{
  const maps=getPortraitSkinMaps()
  const m=extend(base,complexionFragment,{
    pigment:{value:maps.albedo},zoneRoughness:{value:maps.roughness},microNormal:{value:maps.normal},
    skinWrap:{value:.35},skinScatter:{value:1},skinRim:{value:1},skinTextureStrength:{value:1},skinMicroStrength:{value:.341}
  })
  receiveCourtBounce(m)
  m.name='绢肤 · 光泽分区与薄层透光'
  return m
}
export function createPortraitHair(base:T.ShaderMaterial):T.ShaderMaterial{
  const maps=getPortraitHairMaps()
  const m=extend(base,cardFragment,{
    strandAlpha:{value:maps.alpha},strandID:{value:maps.id},strandNormal:{value:maps.normal},
    cardDensity:{value:.98},cardSheen:{value:1}
  })
  // Only the outer veil uses transmissive coverage. The sculptor keeps
  // a fully opaque under-layer so that strand sorting cannot expose scalp.
  m.name='双丝 · 轻羽发片';m.transparent=true;m.depthWrite=false;m.side=T.DoubleSide;m.forceSinglePass=true
  return m
}
/** A scene owner may release both shared atlases after its last portrait. */
export function disposePortraitMaps(){
  if(complexion){for(const t of Object.values(complexion))t.dispose();complexion=undefined}
  if(filaments){for(const t of Object.values(filaments))t.dispose();filaments=undefined}
}
