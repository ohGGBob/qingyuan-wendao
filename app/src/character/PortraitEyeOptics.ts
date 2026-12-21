import * as T from 'three'

/** Pupil coordinates are in radii, measured in unrotated head space. The
 * lid sampler runs inner corner to outer, then bottom to top. +Z goes into
 * the skull. No full globe sits underneath the face, so a closed lid has
 * no uncovered cornea, even seen from an oblique camera. */
export type ApertureSample=(u:number,h:number,shut:boolean)=>T.Vector3
export const CORNEAL_LIFT=.00030
export const IRIS_RECESS=.00192
const {clamp,smoothstep}=T.MathUtils
export function lensSurface(u:number,h:number,blink:number,sample:ApertureSample,outer:boolean):T.Vector3{
  const close=clamp(blink,0,1)
  if(close===1)return sample(u,h,true)
  const p=sample(u,h,false).clone()
  const edge=smoothstep(Math.min(u,1-u),0,.09)*smoothstep(Math.min(h,1-h),0,.161)
  if(outer){
    p.z-=CORNEAL_LIFT*edge
  }else{
    // Leave a small bevel at the limbus. The iris pigment rests on a
    // concave dish below the smooth tear shell, not on a flat decal.
    const x=(u-.465)*4.25,y=(p.y+.00988)/.00725
    const bowl=Math.max(0,1-x*x-y*y)
    p.z+=IRIS_RECESS*bowl*bowl*edge
  }
  if(close>0)p.lerp(sample(u,h,true),close)
  return p
}
const irisFragment=/* glsl */`
  varying vec2 vUv;
  varying vec3 vN,vEye;
  uniform vec3 iris;
  uniform vec2 gaze;
  uniform float brim,focal,ductWeight;
  float hump(float x){return exp(-x*x);}
  void main(){
    // Dynamic per-vertex UV is the original corneal plane. A blink only
    // clips the aperture; neither the pupil nor the iris scales with it.
    vec2 q=vUv-gaze;
    float r=length(q),a=atan(q.y,q.x+.00001);
    float aa=clamp(.63*fwidth(r),.006,.118);
    float superior=smoothstep(-.55,.58,vUv.y);
    float edging=smoothstep(.941,2.015,abs(vUv.x));
    vec3 sclera=mix(vec3(.485,.421,.354),vec3(.142,.103,.088),superior);
    sclera=mix(sclera,sclera*vec3(.764,.632,.582),edging);
    sclera*=.84-.17*smoothstep(-.13,.44,vUv.y);
    // The eye corners are not white paint. The orbital edge shades the
    // compressed tear duct, and a thin warm film wraps onto the sclera.
    // Use stationary globe space rather than q so it cannot follow gaze.
    float duct=smoothstep(1.014,2.038,abs(vUv.x));
    vec3 shaded=mix(sclera*vec3(.748,.724,.725),vec3(.162,.073,.057),duct*.862);
    sclera=mix(sclera,shaded,ductWeight);
    float fine=1.-smoothstep(.029,.206,fwidth(r));
    float tracks=.55*sin(a*19.-3.*r)+.33*sin(38.*a-.493)+.172*cos(111.*a-2.7*r);
    float radial=.5+.5*sin(44.*a+1.12*tracks+2.6*r);
    float ray=cos(95.*a+.67*sin(5.*r)+sin(23.*a)+1.9*tracks);
    float streak=sin(67.*a-7.*r+radial*.7);
    float gold=hump((r-.613)*8.)*(.83+.17*radial);
    float lower=smoothstep(-.039,.695,-q.y);
    float irisLight=.496+.683*lower+.127*radial;
    vec3 pigment=iris*irisLight*(1.+fine*(.111*ray+.183*streak));
    pigment+=vec3(.035,.019,.011)*gold;
    pigment+=vec3(.044,.027,.016)*hump((r-.735)*9.)*lower*(.84+.32*fine*streak);
    pigment*=1.-.353*superior;
    vec3 rim=vec3(.013,.009,.011);
    pigment=mix(pigment,rim,smoothstep(.756-aa,.901+aa,r));
    pigment=mix(vec3(.0046,.0039,.0055),pigment,smoothstep(.37-aa,.413+aa,r));
    vec3 c=mix(pigment,sclera,smoothstep(.905-aa,.947+aa,r));
    // Passive reflected skylight underneath the corneal glints.
    float strip=hump((q.y-.185-q.x*.092)*4.38)*(1.-smoothstep(.57,.984,r));
    c+=strip*vec3(.006,.009,.014);
    c*=.994-.081*edging;
    gl_FragColor=vec4(c*brim,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
export function createPortraitIris(base:T.ShaderMaterial):T.ShaderMaterial{
  const m=base.clone()
  m.uniforms={...base.uniforms,ductWeight:{value:0},opticalPlane:{value:new T.Vector3(.0299,-.00988,.00728)}}
  m.name='墨池 · 内陷虹膜';m.fragmentShader=irisFragment;m.side=T.DoubleSide
  return m
}
/** Bind to the SAME uniforms used by the iris, including the morphable
 * centre in metres. Keep the lid UV on this mesh, unlike the pigmented
 * mesh which receives live angular coordinates from the sculptor. */
export function createCornea(iris:T.ShaderMaterial):T.MeshPhysicalMaterial{
  const mat=new T.MeshPhysicalMaterial({
    color:0x051122,metalness:0,roughness:.02,envMapIntensity:1.8,ior:1.376,
    specularIntensity:.605,transparent:true,opacity:1,depthWrite:false,
    blending:T.NormalBlending,side:T.DoubleSide
  })
  mat.forceSinglePass=true
  mat.name='水镜 · 角膜与下睑水线'
  mat.customProgramCacheKey=()=> 'portrait-cornea-r3'
  mat.onBeforeCompile=s=>{
    s.uniforms.lensPlane=iris.uniforms.opticalPlane
    s.uniforms.lensAim=iris.uniforms.gaze
    s.uniforms.lensShade=iris.uniforms.brim
    s.vertexShader=/* glsl */`
      uniform vec3 lensPlane;
      varying vec2 lidChart,ocular;
    `+s.vertexShader.replace('#include <begin_vertex>',/* glsl */`
      #include <begin_vertex>
      lidChart=uv;
      ocular=(position.xy-vec2(sign(position.x)*lensPlane.x,lensPlane.y))/max(.003,lensPlane.z);
    `)
    s.fragmentShader=/* glsl */`
      varying vec2 lidChart,ocular;
      uniform vec2 lensAim;
      uniform float lensShade;
      float glossMark(vec2 p,vec2 center,vec2 scale,float softness){
        vec2 delta=(p-center)/scale;
        float r=length(delta);
        float aliasing=clamp(fwidth(r)*.53,.007,.86);
        return 1.-smoothstep(1.-softness-aliasing,1.+aliasing,r);
      }
    `+s.fragmentShader.replace('#include <opaque_fragment>',/* glsl */`
      float side=smoothstep(.005,.121,min(lidChart.x,1.-lidChart.x));
      float wet=smoothstep(.005,.055,lidChart.y)*(1.-smoothstep(.801,.992,lidChart.y));
      // Catchlights follow the optical axis more slowly than the iris.
      // Their spacing is independent of the moving lid height.
      vec2 q=ocular-.365*lensAim;
      vec3 view=normalize(vViewPosition);
      q+=vec2(.116*view.x,-.121*view.y);
      float a=glossMark(q,vec2(-.271,.234),vec2(.092,.101),.49);
      float b=glossMark(q,vec2(.312,-.328),vec2(.038,.047),.55);
      float lower=exp(-pow(abs(lidChart.y-.064)*33.,2.))*side;
      float glint=lower*(.078+.344*exp(-pow(abs(lidChart.x-.59)*6.,2.)));
      float sky=exp(-pow(abs(q.y-.198-.13*q.x)*6.4,2.))*(1.-smoothstep(.549,1.11,length(q)));
      // Coverage blending also works when rendered directly to an sRGB
      // surface: the meniscus never adds a second white line to the eye.
      vec3 spec=min(vec3(.83),outgoingLight);
      float strength=max(max(spec.r,spec.g),spec.b);
      vec3 reflections=mix(vec3(.138,.211,.282),spec,clamp(1.67*strength,0.,1.));
      reflections=mix(reflections,vec3(.79,.652,.49),min(1.,glint*2.5));
      reflections=mix(reflections,vec3(.577,.699,.84),b);
      outgoingLight=mix(reflections,vec3(1.67,1.612,1.47),a);
      diffuseColor.a=side*wet*lensShade*min(1.,.003+.146*sky+.467*glint+.981*a+.593*b+.654*strength);
      #include <opaque_fragment>
    `)
  }
  return mat
}
