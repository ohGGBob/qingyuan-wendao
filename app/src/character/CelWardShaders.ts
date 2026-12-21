import * as T from 'three'
import {headKeyResponse,headSkyResponse} from './HanHeadLight'
import {
  CEL_WARD_FACE_EXTENT, CEL_WARD_LENS_RADIUS, celWardTileUV, createCelWardFaceAtlas,
  type CelWardFaceAtlas, type CelWardTile
} from './CelWardFaceAtlas'

/**
 * A reversible, actor-local material treatment. Keep the existing rig, the
 * depth pass (including the moving jaw), gaze, live colour and wind uniforms.
 * No replacement lights, camera tweaks, full-screen filters or scene flags.
 */
export interface CelWardSurfaces {
  skin:T.ShaderMaterial
  hair:T.ShaderMaterial
  iris:T.ShaderMaterial
  flyaway?:T.ShaderMaterial
  cornea?:T.Material
  brow?:T.MeshBasicMaterial
  lash?:T.MeshBasicMaterial
  waterline?:T.MeshBasicMaterial
  cloth?:readonly T.MeshStandardMaterial[]
}

export interface CelWardBrush {
  readonly atlas:CelWardFaceAtlas|null
  readonly enabled:boolean
  setEnabled(value:boolean):void
  dispose():void
}

const lightInputs=/* glsl */`
  #include <common>
  #include <lights_pars_begin>
  vec3 unitDirection(vec3 source,vec3 fallback){
    float q=dot(source,source);
    return q>1e-14 ? source*inversesqrt(q) : fallback;
  }
  float highest(vec3 v){return max(v.r,max(v.g,v.b));}
  float celDayKey(vec3 flux){return smoothstep(.51,3.24,highest(max(vec3(0.),flux)));}
`
const lighting=lightInputs+/* glsl */`
  varying vec3 vP, vN, vEye, vSun;
  varying vec2 vUv;

  // A single antialiased terminator. The two colour pools are authored
  // separately; this isn't posterisation of a finished PBR image.
  float inkStep(float x,float width){
    float w=max(width,min(.23,.53*fwidth(x)));
    return smoothstep(-w,w,x);
  }
  void stage(out vec3 key,out vec3 tint,out float day){
    key=unitDirection(vSun,vec3(0.,1.,0.));
    tint=vec3(1.);
    day=.74;
    #if NUM_DIR_LIGHTS > 0
      key=unitDirection(directionalLights[0].direction,key);
      vec3 flux=max(vec3(0.),directionalLights[0].color);
      float peak=highest(flux);
      tint=mix(vec3(1.),flux/max(.002,peak),.18);
      day=celDayKey(flux);
    #endif
  }
  vec3 skyReturn(vec3 normal){
    vec3 c=ambientLightColor*.06;
    #if NUM_HEMI_LIGHTS > 0
      c+=.091*getHemisphereLightIrradiance(hemisphereLights[0],normal);
    #endif
    #if NUM_DIR_LIGHTS > 1
      for(int i=1;i<NUM_DIR_LIGHTS;i++){
        c+=.10*directionalLights[i].color*
          clamp(.29+.71*dot(normal,directionalLights[i].direction),0.,1.);
      }
    #endif
    #if NUM_POINT_LIGHTS > 0
      for(int i=0;i<NUM_POINT_LIGHTS;i++){
        vec3 delta=pointLights[i].position+vEye;
        float f=getDistanceAttenuation(length(delta),pointLights[i].distance,pointLights[i].decay);
        c+=.083*pointLights[i].color*f*
          clamp(dot(normal,unitDirection(delta,normal)),0.,1.);
      }
    #endif
    return min(c,vec3(.22));
  }
  // Read the same warm wicks as the scene. Retain one tonal band; do not
  // add a new point light or post effect. Falloff follows light distance.
  vec3 wickRim(vec3 n,vec3 eye,vec3 viewPos,vec4 local,float night){
    vec3 warmed=vec3(0.);
    float side=1.-smoothstep(.035,.36,abs(dot(n,eye)));
    vec3 wick=unitDirection(mat3(viewMatrix)*local.xyz,n);
    warmed+=vec3(.385,.171,.060)*local.w*smoothstep(.04,.58,dot(n,wick));
    #if NUM_POINT_LIGHTS > 0
      for(int i=0;i<NUM_POINT_LIGHTS;i++){
        vec3 dp=pointLights[i].position-viewPos;
        vec3 c=pointLights[i].color;
        float orange=smoothstep(.05,.44,(c.r-c.b)/max(.03,highest(c)));
        float attenuation=getDistanceAttenuation(length(dp),pointLights[i].distance,pointLights[i].decay);
        warmed+=c*min(.16,attenuation*.13)*orange*smoothstep(.06,.68,dot(n,unitDirection(dp,n)));
      }
    #endif
    return side*night*min(warmed,vec3(.43,.23,.098));
  }
  float edgeLight(vec3 n,vec3 eye,vec3 key){
    float facing=clamp(dot(n,eye),0.,1.);
    float stripe=1.-smoothstep(.045,.298,facing);
    return stripe*(.20+.80*smoothstep(-.27,.72,dot(n,key)));
  }
`

const endColour=/* glsl */`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

const inkPlate=/* glsl */`
  uniform sampler2D celSheet;
  vec4 pigment(vec4 tile,vec2 uv){
    // Even a far-away portrait must not bleed across tile boundaries.
    // Use the real derivative at normal sizes; cap the footprint at gutters.
    vec2 pt=tile.xy+tile.zw*clamp(uv,vec2(.003),vec2(.997));
    vec2 radius=vec2(.0062);
    return textureGrad(celSheet,pt,clamp(dFdx(pt),-radius,radius),
                                   clamp(dFdy(pt),-radius,radius));
  }
`

export const celWardSkinFragment=lighting+inkPlate+/* glsl */`
  varying vec3 celHeadForward, celHeadUp;
  uniform vec4 celFace, courtBounce;
  uniform vec2 celExtent;
  uniform vec3 tone;
  uniform float breadth,warm,smile,syllable,shadeBrim,hoodShade,celHand;

  // QY19 stores unlit linear vertex colour, not the considerably brighter
  // daylight swatch from the original painted face. The matched cheek
  // mids are (.389,.251,.230), with a warmer thumb web and joint creases.
  // Keep the original skin material: the held-vessel solver samples its
  // exact hand triangles and must never mistake a prop for a finger pad.
  vec3 portraitHand(vec3 n, vec3 viewDir){
    vec3 dye=vec3(.391,.249,.222);
    float keratin=0.;
    if(vUv.y>5.20){
      // The folded chart is symmetric around each nail (u=0); u=.5
      // is the finger pad. Fade the fine work before it becomes subpixel.
      float t=vUv.y-5.25;
      vec2 plate=vec2(vUv.x/.126,(t-.869)/.092);
      vec2 footprint=fwidth(plate);
      float closeup=1.-smoothstep(.22,.83,max(footprint.x,footprint.y));
      // The root and tip are softly squared, not painted round dots.
      vec2 q=plate*plate;
      float edge=mix(q.x+q.y,dot(q,q),.57);
      float aa=clamp(.58*fwidth(edge),.074,.79);
      keratin=closeup*(1.-smoothstep(1.-aa,1.+aa,edge));
      float cuticle=closeup*(1.-smoothstep(.11,.41+aa,abs(edge-1.13)));
      float rim=smoothstep(.59,.78,plate.y+.16*q.x);
      float moon=1.-smoothstep(-.76,-.51,plate.y+.46*q.x);

      // A pair of folds follow the real proximal and distal bends. Darken
      // the narrow finger webs only, not the seam with the hand.
      float flank=1.-smoothstep(.027,.149,abs(vUv.x-.25));
      float web=smoothstep(.018,.172,t)*(1.-smoothstep(.20,.39,t))*flank;
      float arch=.021*smoothstep(0.,.205,vUv.x);
      float line=min(abs(t-.494+arch),abs(t-.747+arch*.7));
      float joint=1.-smoothstep(.008,.067,line);
      float crease=closeup*(1.-flank)*(1.-smoothstep(.002,.014,line));
      dye*=mix(vec3(1.),vec3(1.,.938,.913),smoothstep(.063,.62,t));
      dye*=1.-.066*joint-.085*crease-.114*web-.128*cuticle;
      dye=mix(dye,vec3(.482,.298,.281)+vec3(.108,.122,.113)*(rim+.45*moon),keratin);
    }else{
      // The wrist disappears into the dark cuff; no pale ring at the seam.
      dye*=1.-.15*smoothstep(.735,.99,vUv.y);
    }
    float qyMoon=0.;
    IncidentLight directLight;
    ReflectedLight reflectedLight=ReflectedLight(vec3(0.),vec3(0.),vec3(0.),vec3(0.));
    vec3 sky=ambientLightColor;
    #if NUM_HEMI_LIGHTS > 0
      for(int i=0;i<NUM_HEMI_LIGHTS;i++)
        sky+=getHemisphereLightIrradiance(hemisphereLights[i],n);
    #endif
    vec3 flux=vec3(0.);
    #if NUM_DIR_LIGHTS > 0
      for(int i=0;i<NUM_DIR_LIGHTS;i++){
        getDirectionalLightInfo(directionalLights[i],directLight);
        ${headKeyResponse}
        float nl=max(0.,dot(n,directLight.direction));
        flux+=directLight.color*nl;
        vec3 h=unitDirection(directLight.direction+viewDir,n);
        reflectedLight.directSpecular+=(.009+.035*keratin)*nl*directLight.color*pow(max(0.,dot(n,h)),12.);
      }
    #endif
    #if NUM_POINT_LIGHTS > 0
      for(int i=0;i<NUM_POINT_LIGHTS;i++){
        getPointLightInfo(pointLights[i],-vEye,directLight);
        flux+=directLight.color*max(0.,dot(n,directLight.direction));
      }
    #endif
    reflectedLight.directDiffuse=RECIPROCAL_PI*dye*flux;
    reflectedLight.indirectDiffuse=RECIPROCAL_PI*dye*sky;
    ${headSkyResponse}
    return reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+reflectedLight.directSpecular;
  }


  void main(){
    vec3 L,K;
    float day;
    stage(L,K,day);
    vec3 N=unitDirection(vN,vec3(0.,0.,1.))*(gl_FrontFacing?1.:-1.);
    vec3 V=unitDirection(vEye,N);
    // Palm and cuff 0..1, phalanges 5.25..6.25. Ear ends at 5.0.
    if(celHand>.5 && (vUv.y<1.5 || (vUv.y>5.2 && vUv.y<6.5))){
      gl_FragColor=vec4(portraitHand(N,V),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }
    vec3 F=normalize(celHeadForward);
    vec3 U=normalize(celHeadUp);
    vec3 R=normalize(cross(F,U));
    vec2 p=vec2(vP.x/max(.6,breadth),vP.y);
    float x=abs(p.x);
    bool skull=vUv.y>1.5 && vUv.y<3.5;
    bool ear=vUv.y>3.5 && vUv.y<5.5;
    bool lid=vUv.y>7.5;
    float front=(skull||lid)?smoothstep(.020,.064,-vP.z)*
      (1.-smoothstep(.061,.083,x))*smoothstep(-.129,-.094,p.y):0.;

    // The light line moves in head coordinates. Smooth the *lighting*
    // normal on the central cheek, not the silhouette or the geometry.
    vec2 convex=clamp(vec2(12.3*p.x,7.9*(p.y+.017)),vec2(-1.),vec2(1.));
    vec3 support=unitDirection(F*max(.22,1.-.67*dot(convex,convex))+
                              convex.x*R+convex.y*U,F);
    float nose=skull?front*(1.-smoothstep(.009,.021,x))*
      smoothstep(-.052,-.039,p.y)*(1.-smoothstep(-.003,.009,p.y)):0.;
    float alae=skull?front*(1.-smoothstep(.013,.028,x))*
      smoothstep(-.062,-.052,p.y)*(1.-smoothstep(-.041,-.033,p.y)):0.;
    float orbit=skull?front*smoothstep(.012,.022,x)*(1.-smoothstep(.053,.065,x))*
      smoothstep(-.037,-.025,p.y)*(1.-smoothstep(-.005,.010,p.y)):0.;
    float lowerFace=skull?front*smoothstep(-.107,-.086,p.y)*
      (1.-smoothstep(-.051,-.031,p.y))*smoothstep(.032,.059,x):0.;
    float zygoma=skull?front*smoothstep(.025,.042,x)*
      (1.-smoothstep(.062,.079,x))*exp(-761.*((p.y+.036)*(p.y+.036))):0.;
    vec3 sphere=unitDirection(mix(N,support,clamp(mix(.81,.68,day)*front+.11*alae,0.,1.)),N);
    // Keep the bridge and orbital edges but soften the underside of the
    // nose. It is one plane in shade, not two drawn nostrils or a smudge.
    float anatomy=max(.32*nose,max(.29*orbit,max(.29*lowerFace,.27*zygoma)))*mix(.57,1.,day);
    vec3 plane=unitDirection(mix(sphere,N,anatomy),sphere);
    float throat=skull?clamp(-vUv.x,0.,1.):0.;
    vec3 nape=unitDirection(R*(vP.x/.047)+F*(-(vP.z-.014)/.069)-.20*U,N);
    // One continuous neck shadow instead of several small patches caused
    // by tendon and throat folds traversing the face terminator.
    plane=unitDirection(mix(plane,nape,.81*smoothstep(.11,.74,throat)),plane);
    vec3 lamp=mat3(viewMatrix)*courtBounce.xyz;
    float power=.57*courtBounce.w;
    float pool=clamp(.32+.68*dot(plane,lamp),0.,1.)*power;
    float raw=dot(plane,L)+1.21*pool;
    float cheek=front*(1.-smoothstep(.033,.075,x));
    float portrait=(skull||lid||ear)?1.:0.;
    float wrap=mix(.145,.091,day)*front+.056*cheek+.051*alae;
    float bias=mix(.118*front+.077*cheek-.036,wrap-.043,portrait);
    float feather=mix(.078+.059*front+.097*throat,.084+.055*front+.103*throat,portrait);
    float lit=inkStep(raw+bias,feather);
    float up=clamp(dot(plane,U)*.5+.5,0.,1.);
    float violet=clamp(.35+.44*(1.-up)+.53*pool,.0,1.);
    // Shared arm material retains its existing palette. For the portrait,
    // use a cool reflected night shade and a quieter daylight shoulder;
    // the key and fill still come from the live stage.
    vec3 oldShadow=mix(vec3(.194,.274,.355),vec3(.346,.251,.297),violet)*(.936+.45*day);
    vec3 oldPaper=mix(vec3(.551,.570,.620),vec3(.979,.946,.910),day);
    vec3 dusk=mix(vec3(.205,.264,.323),vec3(.259,.250,.282),.40*violet);
    vec3 noon=mix(vec3(.383,.398,.426),vec3(.477,.423,.410),.65*violet);
    vec3 shadow=mix(oldShadow,mix(dusk,noon,day),portrait);
    vec3 paper=mix(oldPaper,mix(vec3(.403,.456,.509),vec3(.860,.838,.805),day),portrait);
    vec3 light=mix(shadow,paper*K,lit);
    // A small secondary plane at the nasal side wall. It is driven by the
    // sculpt normal and the real key, so it switches direction under a lamp.
    float nasalTurn=nose*smoothstep(-.046,-.035,p.y)*
      smoothstep(.10,.49,abs(dot(N,R)))*(1.-smoothstep(.17,.82,dot(N,L)));
    light*=1.-.148*nasalTurn;
    light+=skyReturn(plane)*mix(1.,.83,portrait)+
      mix(vec3(.344,.167,.081),vec3(.310,.155,.079),portrait)*pool;
    light*=(.951+.087*clamp(raw,.0,1.))*mix(.846,1.,day);

    vec4 paint=pigment(celFace,.5+p/celExtent);
    vec3 ground=mix(vec3(.808,.583,.419),vec3(.668,.454,.337),portrait);
    vec3 dye=mix(ground,paint.rgb,front);
    // Warm pigment still reads through a quiet, cool night key.
    dye*=mix(vec3(.945,1.013,1.069),vec3(1.),1.-portrait*(1.-day));
    float hidden=0.;
    if(skull||lid){
      float under=1.-smoothstep(-.124,-.083,vP.y-.31*(vP.z+.053));
      light*=mix(1.-under*.277,.617-.119*smoothstep(-.192,-.133,vP.y),throat);
      float fringe=smoothstep(.032,.055,p.y+.013*pow(min(1.,x/.053),2.));
      light*=1.-.232*fringe*front;
      if(lid){
        // Lids have their own UV chart, inner→outer and seam→skin. Keep
        // the lower roll clean; draw a single narrow upper return.
        bool upper=vUv.y<9.5;
        float h=clamp(vUv.y-(upper?8.:10.),0.,1.);
        float taper=pow(max(.0,sin(3.14159265*vUv.x)),.75);
        float fold=abs(h-.47+.19*abs(vUv.x-.5));
        float volume=upper?.113*(1.-smoothstep(.026,.12,fold)):.0;
        light*=1.-taper*(volume+(upper?.192:.061)*exp(-h*7.));
      }else{
        // The physical lip return supplies the opening, not a painted
        // cartoon ellipse. Tissue coordinates follow facial customisation.
        float rim=clamp(vUv.x-1.,0.,1.);
        float seam=smoothstep(.074,.353,rim)*(1.-smoothstep(.695,.929,rim));
        hidden=seam*front*(1.-smoothstep(.017,.024,x))*
          (1.-smoothstep(.002,.007,abs(p.y+.06965)));
        hidden*=.837+.163*clamp(syllable,0.,1.);
        float flush=exp(-75.*abs(p.y+.033)-61.*abs(x-.039));
        dye+=front*flush*max(.0,smile)*vec3(.008,-.018,-.016);
      }
    }else if(ear){
      vec2 q=vec2(vUv.x,2.*(vUv.y-4.5));
      float helix=smoothstep(.48,.96,length(q));
      dye*=mix(vec3(.914,.723,.751),vec3(.980,.886,.903),helix);
    }
    dye*=vec3(1.+warm*.066,1.-warm*.029,1.-warm*.132);
    vec3 ink=dye*light*tone;
    // The oral fold darkens relative to its skin. A fixed ink swatch would
    // turn it into a glowing line when the cheek is in deep shadow.
    float rim=edgeLight(N,V,L)*(1.-front*.879);
    vec3 coldEdge=mix(vec3(.097,.137,.205),vec3(.067,.102,.144),portrait);
    vec3 dayEdge=mix(vec3(.294,.247,.198),vec3(.155,.140,.129),portrait);
    ink+=rim*mix(coldEdge,dayEdge,day);
    ink*=1.-hidden*(.22+.26*clamp(syllable,0.,1.));
    ink+=wickRim(N,V,-vEye,courtBounce,1.-day)*(ear?.98:mix(.88,.87,portrait));
    if(hoodShade>0.||shadeBrim>0.){
      float cover=clamp(hoodShade*.94+shadeBrim*.76,0.,1.);
      float brim=smoothstep(-.118,-.026,p.y+.038*vP.z);
      if(skull||lid||ear)ink*=1.-cover*(.41+.56*brim);
    }
    gl_FragColor=vec4(max(ink,vec3(.0003)),1.);
`+endColour

export const celWardIrisFragment=lightInputs+inkPlate+/* glsl */`
  varying vec2 vUv;
  varying vec3 vN, vEye;
  uniform vec4 celIris, celLights, courtBounce;
  vec3 lensStage(){
    float day=.74;
    #if NUM_DIR_LIGHTS > 0
      day=celDayKey(directionalLights[0].color);
    #endif
    vec3 n=unitDirection(vN,vec3(0.,0.,1.))*(gl_FrontFacing?1.:-1.);
    vec3 sky=mix(vec3(.429,.490,.549),vec3(.958,.962,.974),day);
    vec3 glow=vec3(.105,.062,.027)*courtBounce.w*(1.-day);
    #if NUM_POINT_LIGHTS > 0
      for(int i=0;i<NUM_POINT_LIGHTS;i++){
        vec3 d=pointLights[i].position+vEye;
        float f=getDistanceAttenuation(length(d),pointLights[i].distance,pointLights[i].decay);
        glow+=.072*pointLights[i].color*f*clamp(dot(n,unitDirection(d,n)),0.,1.);
      }
    #endif
    return sky+min(glow,vec3(.144,.119,.092));
  }
  uniform float celRadius, brim, blueFocus;
  uniform vec3 iris;
  uniform vec2 gaze;
  void main(){
    vec2 q=vUv-gaze;
    float radius=length(q);
    float pixel=clamp(fwidth(radius),.003,.288);
    // Stationary iris chart: the cool upper lid and the tear duct do not
    // swim with the moving pupil or become paper white under moonlight.
    float upper=smoothstep(.09,.81,vUv.y);
    float edge=smoothstep(1.26,2.11,abs(vUv.x));
    vec3 white=mix(vec3(.515,.503,.478),vec3(.295,.324,.357),.70*upper);
    white*=1.-.303*edge;
    vec4 lens=pigment(celIris,.5+q/(2.*celRadius));
    // The painted amber is the source, not a hard-locked eye colour.
    // Only the pigment is recoloured, leaving pupil and glints neutral.
    float low=smoothstep(.068,.30,lens.r);
    vec3 chroma=iris/max(.012,max(iris.x,max(iris.y,iris.z)));
    float value=dot(lens.rgb,vec3(.36,.53,.11));
    vec3 lacquer=mix(lens.rgb,chroma*(1.62*value),low*.73);
    lacquer+=vec3(.034)*smoothstep(.050,.332,max(iris.r,max(iris.g,iris.b)))*low;
    float aperture=1.-smoothstep(.977-pixel*.54,1.002+pixel*.54,radius);
    vec3 body=mix(white,lacquer*vec3(.937,.91,1.),aperture);
    // One near and one small far catchlight. The physical, blinking eye
    // mesh clips these; no opaque eye remains when the lids meet.
    vec3 view=normalize(vEye);
    vec2 point=vUv-gaze*.36+vec2(.086*view.x,-.072*view.y);
    vec4 shine=pigment(celLights,.5+point/(2.*celRadius));
    float recover=1.-smoothstep(.197,.64,pixel);
    body=mix(body,shine.rgb*1.20,shine.a*aperture*recover);
    body*=lensStage();
    float pin=exp(-8.4*dot(q,q))*aperture*clamp(blueFocus,0.,1.);
    body=mix(body,vec3(.078,.35,.84),pin*.73);
    body+=vec3(.018,.13,.36)*pin;
    gl_FragColor=vec4(body*brim,1.);
`+endColour

function silkFragment(veil:boolean) {
  return lighting+/* glsl */`
    varying vec3 celAnchor, celCrownN;
    uniform vec3 color;
    uniform vec4 celWicks;
  `+(veil?/* glsl */`
    uniform sampler2D strandAlpha;
    uniform float cardDensity;
  `:'')+/* glsl */`
    void main(){
      vec3 L,K;
      float day;
      stage(L,K,day);
      vec3 N=unitDirection(vN,vec3(0.,0.,1.))*(gl_FrontFacing?1.:-1.);
      vec3 V=unitDirection(vEye,N);
      vec3 H=unitDirection(V+L,N);
      // A texture column follows the modelling stroke, even on a bent
      // ponytail. Derive in view space, never compare a local tangent with
      // a camera-space half vector. |T·H| is independent of mirrored UVs.
      vec3 raw=dFdx(vP)*dFdy(vUv.x)-dFdy(vP)*dFdx(vUv.x);
      vec3 hint=abs(N.y)<.83 ? vec3(0.,1.,0.) : vec3(1.,0.,0.);
      vec3 fibre=unitDirection(raw-N*dot(N,raw),normalize(cross(hint,N)));
      float facing=clamp(dot(N,V),0.,1.);
      vec3 p=celAnchor;
      float smoothCap=smoothstep(.042,.087,p.y)*(1.-smoothstep(.116,.163,length(p.xz)));
      vec3 shadingNormal=unitDirection(mix(N,unitDirection(celCrownN,N),.56*smoothCap),N);
      float lit=inkStep(dot(shadingNormal,L)+.056,.115);
      float u=vUv.x;
      float stripe=u*26.3+1.04*sin(vUv.y*7.+u*4.);
      float fidelity=1.-smoothstep(1.067,3.2,fwidth(stripe));
      float comb=(.68*cos(stripe)+.32*sin(stripe*2.16))*fidelity;
      float sheen=abs(dot(fibre,H));
      float lobe=exp(-10.*sheen*sheen);
      float shine=inkStep(.247-sheen+.032*comb,.052);
      // Break the highlight into brush-shaped groups at the crests. The
      // curved band stays on the crown when the head tilts or the lens rolls.
      float axis=atan(p.x,-p.z+.00001);
      float curve=.078-.018*abs(sin(axis))+.006*sin(axis*3.+.41);
      float teeth=(1.-abs(2.*fract(u*17.2+axis*.38)-1.))*fidelity;
      float center=p.y-curve+.00255*(teeth-.45)+.0007*comb;
      float edge=.00424+.00103*sin(axis*6.+.125)+.00155*teeth;
      float ribbon=inkStep(edge-abs(center),.00135);
      float radial=smoothstep(.030,.073,length(p.xz));
      float crest=radial*(1.-smoothstep(.137,.198,length(p.xz)));
      float stageGlow=(.56+.44*lit)*(.54+.46*day);
      float stroke=.72+.28*smoothstep(-.76,.39,sin(6.*axis+.52)*.78+.36*comb);
      float contribution=crest*ribbon*stroke*(.48+.36*lobe+.16*shine);
      float flake=(.26+.61*shine+.13*comb);
      vec3 dark=max(color,vec3(.006,.007,.011));
      vec3 dye=dark*mix(vec3(.427,.436,.529),vec3(.862,.873,.981),lit);
      dye*=.92+.076*comb;
      vec3 silk=mix(vec3(.045,.085,.146),vec3(.096,.147,.224),day)*K;
      dye+=silk*stageGlow*(.94*contribution+.095*lobe+.088*flake*shine);
      float contour=edgeLight(N,V,L)*(.58+.42*facing);
      dye+=mix(vec3(.032,.069,.159),vec3(.117,.13,.169),day)*contour;
      dye+=wickRim(N,V,-vEye,celWicks,1.-day)*.74;
#ifdef QY_REFERENCE_HAIR
      // Experimental comparison only: neutral chestnut rather than a broad neon-blue stripe.
      vec3 sienna=max(color,vec3(.011,.007,.007));
      float fine=(.5+.5*cos(stripe*1.89+vUv.y*3.7))*fidelity;
      float softKey=smoothstep(-.21,.76,dot(shadingNormal,L));
      float naturalSheen=exp(-19.*pow(sheen-.08+.025*comb,2.));
      dye=sienna*(.55+.56*softKey)*(.83+.11*comb+.11*fine);
      dye+=vec3(.10,.082,.072)*(.21+.79*softKey)*naturalSheen*(.26+.16*fine+.08*lobe);
      dye+=mix(vec3(.026,.027,.037),vec3(.047,.037,.035),day)*contour*.64;
      dye+=wickRim(N,V,-vEye,celWicks,1.-day)*.70;
#endif
#ifdef QY_ATELIER_HAIR
      // Two lobes on the actual fibre direction: a short, soft top glint
      // plus a weak broader sheen. Keep highlights below the skin key,
      // never lay a static white stripe across the forehead.
      vec3 ink=mix(max(color,vec3(.0059,.0076,.0096)),vec3(.0087,.0109,.0137),.66);
      float key=smoothstep(-.24,.80,dot(shadingNormal,L));
      bool hull=vUv.y>1.9;
      float hairRun=hull?vUv.y-2.:vUv.y;
      // Incommensurate strokes on a lock, periodic turns on the hull.
      // Derivative filters gracefully keep only wider groups at distance.
      float line1=u*(hull?414.69023:112.9)+.98*sin(hairRun*8.3+u*18.8496);
      float line2=u*(hull?860.79640:254.5)+.53*sin(hairRun*10.1-u*18.8496);
      float presence1=1.-smoothstep(.61,2.23,fwidth(line1));
      float presence2=1.-smoothstep(.72,2.18,fwidth(line2));
      float fiber1=cos(line1)*presence1;
      float fiber2=sin(line2)*presence2;
      float hullStripe=u*100.53096+.84*sin(hairRun*8.1+u*12.56637)+.38*sin(hairRun*2.8-u*43.9823);
      float hullComb=cos(hullStripe)*(1.-smoothstep(.65,2.24,fwidth(hullStripe)));
      float bundles=.46*(hull?hullComb:comb)+.35*fiber1+.19*fiber2;
      float hinge=dot(fibre,H);
      float meanNarrow=(.032*fiber1+.011*fiber2)+.065;
      float meanWide=.038+.021*bundles;
      float narrow=exp(-60.*pow(sheen-meanNarrow,2.));
      float spread=exp(-11.5*pow(hinge-meanWide,2.));
      float sheet=smoothstep(.024,.108,p.y);
      float rooted=(.47+.53*key)*(.82+.18*day);
      float litStrands=.61+.21*bundles+.10*fiber1+.08*fiber2;
      vec3 silkCool=mix(vec3(.029,.039,.052),vec3(.067,.075,.080),day*.76);
      dye=ink*(.55+.617*key)*(.987+.091*bundles+.039*fiber1+.018*fiber2);
      float underRoot=hull?smoothstep(.027,.26,hairRun):1.;
      dye+=silkCool*rooted*(.63*narrow*litStrands*(.54+.46*sheet)+.075*spread)*(.38+.62*underRoot);
      dye+=mix(vec3(.018,.023,.035),vec3(.038,.041,.043),day)*contour*.40;
      dye+=wickRim(N,V,-vEye,celWicks,1.-day)*.61;
#endif
      float alpha=1.;
  `+(veil?/* glsl */`
      float cover=texture2D(strandAlpha,vUv).g;
      alpha=clamp(cover*cardDensity,.0,.85);
      if(alpha<.045)discard;
  `:'')+/* glsl */`
      gl_FragColor=vec4(dye,alpha);
  `+endColour
}

export const celWardHairFragment=silkFragment(false)
export const celWardFlyawayFragment=silkFragment(true)


/** Keep the woven shader and sleeve embroidery. Insert the two-level light
 * before either one touches the standard material's shaded output. */
const coatFinish=/* glsl */`
  {
    vec3 celN=normal;
    vec3 celV=normalize(vViewPosition);
    vec3 celL=normalize(vec3(-.33,.71,.42));
    float celDay=.6, celStrength=1.;
    #if NUM_DIR_LIGHTS > 0
      celL=directionalLights[0].direction;
      vec3 celPower=directionalLights[0].color;
      celStrength=max(.05,max(celPower.r,max(celPower.g,celPower.b)));
      celDay=smoothstep(.51,3.24,celStrength);
    #endif
    // Keep actual PCF occlusion at the hem: do not illuminate a shadow
    // merely because the garment happens to be facing the key light.
    vec3 celGray=vec3(.2126,.7152,.0722);
    float celDirect=dot(reflectedLight.directDiffuse,celGray);
    float celEvidence=3.14159*celDirect/
      max(.001,celStrength*dot(diffuseColor.rgb,celGray));
    float celSpread=clamp(.53*fwidth(celEvidence),.047,.18);
    float celLit=smoothstep(.176-celSpread,.176+celSpread,celEvidence);
    float celLift=smoothstep(-.86,.55,dot(celL,celN));
    vec3 celShade=mix(vec3(.205,.224,.356),vec3(.374,.276,.374),celLift);
    vec3 celPaper=mix(vec3(.623,.728,.902),vec3(1.30,1.154,1.032),celDay);
    vec3 celResult=diffuseColor.rgb*mix(celShade,celPaper,celLit);
    float celRim=1.-smoothstep(.016,.246,abs(dot(celV,celN)));
    celResult+=vec3(.048,.091,.16)*celRim*celLift;
    celResult*=mix(vec3(.735,.823,.875),vec3(1.),celDay);
    vec3 celWick=normalize(mat3(viewMatrix)*celCoatWick.xyz+vec3(.0,.00001,.0));
    vec3 celOrange=vec3(.383,.183,.066)*celCoatWick.w*smoothstep(.04,.62,dot(celN,celWick));
    #if NUM_POINT_LIGHTS > 0
      for(int i=0;i<NUM_POINT_LIGHTS;i++){
        vec3 dd=pointLights[i].position+vViewPosition;
        vec3 cc=pointLights[i].color;
        float warm=smoothstep(.05,.44,(cc.r-cc.b)/max(.03,max(cc.r,max(cc.g,cc.b))));
        float att=getDistanceAttenuation(length(dd),pointLights[i].distance,pointLights[i].decay);
        celOrange+=cc*min(.16,att*.13)*warm*smoothstep(.06,.68,dot(celN,normalize(dd+vec3(.0,.00001,.0))));
      }
    #endif
    celResult+=celRim*(1.-celDay)*min(celOrange,vec3(.43,.23,.098));
    outgoingLight=mix(outgoingLight,celResult,.832);
  }
  #include <opaque_fragment>
`

type Undo=()=>void
type Change=()=>Undo

function inkShader(material:T.ShaderMaterial,fragment:string,
                   declarations:string,assign:string,lights:boolean,
                   uniforms:Record<string,T.IUniform>={}):Change {
  const vertex=material.vertexShader
  if(assign&&!/void\s+main\s*\(\s*\)\s*\{/.test(vertex))throw Error('Missing actor vertex entry')
  const withFrame=assign?declarations+'\n'+vertex.replace(/void\s+main\s*\(\s*\)\s*\{/,opening=>opening+'\n'+assign+'\n'):vertex
  const additions=lights?T.UniformsUtils.clone(T.UniformsLib.lights):{}
  return ()=>{
    const old={vertexShader:material.vertexShader,fragmentShader:material.fragmentShader,
      lights:material.lights,uniforms:material.uniforms}
    material.vertexShader=withFrame
    material.fragmentShader=fragment
    material.lights=lights
    // WebGLRenderer retains this exact object when a previously seen
    // program is re-enabled. Swapping the dictionary would leave the
    // cached first variant without its lighting inputs on the third turn.
    const table=material.uniforms
    const restored={...table}
    Object.assign(table,additions,restored,uniforms)
    material.needsUpdate=true
    return ()=>{
      for(const key of [...Object.keys(additions),...Object.keys(uniforms)]){
        if(Object.prototype.hasOwnProperty.call(restored,key))table[key]=restored[key]
        else delete table[key]
      }
      Object.assign(material,old)
      material.needsUpdate=true
    }
  }
}

function robe(material:T.MeshStandardMaterial,wick:T.IUniform):Change {
  return ()=>{
    const old=material.onBeforeCompile,oldKey=material.customProgramCacheKey
    const variant=oldKey.call(material)+'|cel-ward-2'
    material.customProgramCacheKey=()=>variant
    material.onBeforeCompile=(program,renderer)=>{
      program.uniforms.celCoatWick=wick
      program.fragmentShader='uniform vec4 celCoatWick;\n'+program.fragmentShader.replace('#include <opaque_fragment>',coatFinish)
      old.call(material,program,renderer)
    }
    material.needsUpdate=true
    return ()=>{
      material.onBeforeCompile=old
      material.customProgramCacheKey=oldKey
      material.needsUpdate=true
    }
  }
}

function strip(material:T.MeshBasicMaterial,tile:T.Texture):Change {
  return ()=>{
    const old={alphaMap:material.alphaMap,map:material.map,alphaTest:material.alphaTest,
      transparent:material.transparent,forceSinglePass:material.forceSinglePass}
    const colour=material.color.clone()
    material.color.setRGB(1,1,1)
    material.map=tile
    material.alphaMap=null
    material.alphaTest=.025
    material.forceSinglePass=true
    material.transparent=true
    material.needsUpdate=true
    return ()=>{
      Object.assign(material,old)
      material.color.copy(colour)
      material.needsUpdate=true
    }
  }
}

/**
 * Construct for the playable actor only. Components that are re-used by
 * blinking, clothing, face sliders or mouth poses retain their references.
 * A host that passes an atlas also owns its eventual disposal.
 */
export function installCelWardShaders(parts:CelWardSurfaces,provided?:CelWardFaceAtlas):CelWardBrush {
  const atlas=provided??createCelWardFaceAtlas()
  if(!atlas)return {atlas:null,enabled:false,setEnabled(){},dispose(){}}
  const sheet={value:atlas.texture}
  const wick=parts.skin.uniforms.courtBounce??{value:new T.Vector4(0,0,0,0)}
  const changes:Change[]=[
    inkShader(parts.skin,celWardSkinFragment,
      'varying vec3 celHeadForward, celHeadUp;',
      'celHeadForward=normalMatrix*vec3(0.,0.,-1.); celHeadUp=normalMatrix*vec3(0.,1.,0.);',
      true,{celHand:{value:0},celSheet:sheet,celFace:{value:celWardTileUV('face')},
        celExtent:{value:new T.Vector2(...CEL_WARD_FACE_EXTENT)},
        courtBounce:wick}),
    inkShader(parts.iris,celWardIrisFragment,'','',true,{
      celSheet:sheet,celRadius:{value:CEL_WARD_LENS_RADIUS},blueFocus:parts.iris.uniforms.blueFocus??{value:0},
      courtBounce:wick,
      celIris:{value:celWardTileUV('iris')},celLights:{value:celWardTileUV('lights')}
    }),
    inkShader(parts.hair,celWardHairFragment,'varying vec3 celAnchor, celCrownN;',
    'celAnchor=position; celCrownN=normalMatrix*(vec3(1.13,.78,1.05)*(position-vec3(0.,.015,.007)));',true,{celWicks:wick})
  ]
  if(parts.flyaway)changes.push(inkShader(parts.flyaway,celWardFlyawayFragment,
    'varying vec3 celAnchor, celCrownN;',
    'celAnchor=position; celCrownN=normalMatrix*(vec3(1.13,.78,1.05)*(position-vec3(0.,.015,.007)));',true,{celWicks:wick}))
  const glass=parts.cornea
  if(glass)changes.push(()=>{
    const visible=glass.visible
    glass.visible=false // the two atlas glints replace the two corneal glints
    return ()=>{glass.visible=visible}
  })
  const views:T.Texture[]=[]
  const brush=(material:T.MeshBasicMaterial|undefined,key:CelWardTile)=>{
    if(!material)return
    const view=atlas.texture.clone()
    const uv=celWardTileUV(key)
    view.name=atlas.texture.name+' / '+key
    view.offset.set(uv.x,uv.y)
    view.repeat.set(uv.z,uv.w)
    view.updateMatrix()
    // Clones use the same texture Source and sampler, not extra canvases.
    views.push(view)
    changes.push(strip(material,view))
  }
  brush(parts.brow,'brow')
  brush(parts.lash,'upperLid')
  brush(parts.waterline,'lowerLid')
  for(const cloth of new Set(parts.cloth))changes.push(robe(cloth,wick))
  const undo:Undo[]=[]
  let dead=false
  function setEnabled(on:boolean) {
    if(dead||on===(undo.length>0))return
    if(on){
      try {
        for(const change of changes)undo.push(change())
      } catch(error) {
        while(undo.length)undo.pop()!()
        throw error
      }
    }else while(undo.length)undo.pop()!()
  }
  function dispose() {
    if(dead)return
    setEnabled(false)
    dead=true
    for(const view of views)view.dispose()
    if(!provided)atlas?.dispose()
  }
  try {setEnabled(true)} catch(error) {dispose();throw error}
  return {atlas,get enabled(){return undo.length!==0},setEnabled,dispose}
}

