import {
  BufferGeometry,Float32BufferAttribute,Group,Mesh,ShaderMaterial,SphereGeometry,Vector3,
} from 'three'

type WardMoment='hidden'|'forming'|'holding'|'hit'|'loosening'|'withdrawn'|'broken'
export interface WardVeilFrame {
  time:number
  feet:Vector3
  remaining:number
  canCover:boolean
  down:boolean
  /** Progress of the most recent accepted contact, 1 when there is none. */
  impulse:number
  pin:Vector3
}
const {cos,sin,sqrt,PI}=Math
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
const smooth=(x:number)=>{x=clamp(x);return x*x*(3-2*x)}
const halfOpen=.158,tailLife=.29,breakLife=.32
const fins=31, rx=.821, ry=1.003, rz=.821
const centreY=1.05
const header=/* glsl */`
  float feather(float d,float w){
    float a=max(.0012,fwidth(d)*.65);
    return 1.-smoothstep(w-a,w+a,abs(d));
  }
  float bell(float d,float k){return exp(-abs(d)*k);}
  const vec3 ink=vec3(.010,.275,.143);
  const vec3 celadon=vec3(.057,.901,.482);
  const vec3 light=vec3(.693,1.48,1.008);
`
const end=/* glsl */`
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
`
const shellVert=/* glsl */`
  varying vec3 shell,N,V;
  void main(){
    vec4 view=modelViewMatrix*vec4(position,1.);
    shell=position; N=normalMatrix*normal; V=-view.xyz;
    gl_Position=projectionMatrix*view;
  }
`
const shellFrag=/* glsl */`
  ${header}
  varying vec3 shell,N,V;
  uniform float grow,cover,frameTime,closing,impulse,quiet;
  uniform vec3 contactAxis;
  void main(){
    vec3 p=normalize(shell);
    float facing=clamp(dot(normalize(N),normalize(V)),0.,1.);
    float rim=1.-facing;
    float y=p.y, a=atan(p.z,p.x);
    // Sparse bundles of aligned jade fibres, not glyphs or a tiled field.
    float leaf=sin(a*6.+y*.77+.056*sin(y*4.));
    float yBent=.165*leaf;
    float alongA=y-.38-yBent-.026*sin(3.*a+frameTime*.51);
    float alongB=y+.59-.095*cos(4.*a+.46)-yBent*.64;
    float weave=(.71*feather(alongA,.010)+.49*feather(alongA-.039,.004)+
                 .42*feather(alongB,.009)+.36*feather(alongB+.033,.004));
    weave*=.25+.75*pow(rim,1.1);
    float joins=.183+.817*smoothstep(-.19,.61,cos(3.*a+.31));
    float feathering=.7+.3*sin(a*9.3+y*41.);
    float contour=pow(rim,2.9)*(.64+.36*feathering);
    float cut=1.-smoothstep(.064,.174,facing);
    // Cast has protection immediately; only the raised shine grows out
    // from two fronts. There is always a dim, complete outline while live.
    float tip=mix(-.99,.94,grow);
    float lead=bell(y-tip-.21*abs(sin(a)),9.)*(1.-smoothstep(.46,1.,grow));
    float assembled=.56+.44*(1.-smoothstep(tip-.22,tip+.17,y-.16*abs(sin(a))));
    float chord=length(p-contactAxis);
    float envelope=1.-smoothstep(.16,1.,impulse);
    float crest=mix(.08,1.26,1.-pow(max(.0,1.-impulse),2.1));
    float travel=feather(chord-crest,.021)+.43*feather(chord-crest*.73,.010);
    float surround=bell(chord-crest,14.)*.37;
    float facet=max(.0,1.-chord/.36);
    float pulse=mix((travel+surround)*envelope+.43*facet*envelope,
                    .7*facet*envelope,quiet);
    float interior=(.015+.165*contour+.49*cut+.38*weave*joins)*assembled;
    float chips=(.18+.51*rim)*lead*(1.-.40*quiet);
    float edgeColor=max(cut,.57*contour+.68*weave);
    vec3 dye=mix(ink,celadon,clamp(edgeColor+lead*.32,0.,1.));
    dye=mix(dye,light,min(.88, .37*pulse+.38*cut+.17*lead));
    // As a cover runs down, its seam shortens and pales; the living
    // membrane is never rendered after the simulation stops protecting.
    dye=mix(dye,.7*ink+.3*celadon,.35*closing);
    float alpha=min(.76,cover*(interior+chips)+cover*pulse*.43);
    gl_FragColor=vec4(dye,alpha);
    ${end}
  }
`
const finVert=/* glsl */`
  attribute vec3 anchor;
  attribute vec3 outward;
  attribute float seed;
  varying vec2 spineUV;
  varying float lit,alpha;
  uniform vec3 contactAxis;
  uniform float grow,cover,impulse,progress,kind,elapsed,quiet;
  void main(){
    float stepBy=clamp((grow-.22*seed)/.78,0.,1.);
    float zip=stepBy*stepBy*(3.-2.*stepBy);
    float impact=(1.-smoothstep(.11,1.,impulse))*bell(length(outward-contactAxis)-impulse*.42,5.1);
    float t=clamp(progress,0.,1.);
    float drift=quiet<.5?1.:0.;
    vec3 nearAxis=anchor;
    // Recalling only individual traces leaves gaps immediately. In a real
    // lost cover, fragments separate briefly with no resurrected shell.
    if(kind>1.5){
      nearAxis+=drift*(outward*(.28*t-.11*t*t)-vec3(0.,.29*t*t,0.));
    }else if(kind>.5){
      nearAxis.xz*=1.-.55*t*drift;
      nearAxis.y=mix(nearAxis.y,-.29,.55*t*drift);
    }
    float settle=kind>.5?1.-.63*t:zip;
    float breathing=(1.-quiet)*.059*sin(elapsed*2.3+seed*14.);
    vec3 p=nearAxis+(position-anchor)*settle*(1.+breathing+.24*impact);
    vec4 view=modelViewMatrix*vec4(p,1.);
    spineUV=uv;
    float taper=1.-smoothstep(.05,1.,t);
    float selected=quiet>.5?1.-step(.56,seed):1.;
    alpha=cover*taper*selected*mix(.35,1.,zip);
    if(kind>.5)alpha*=.83;
    lit=.24+.34*seed+.42*impact;
    gl_Position=projectionMatrix*view;
  }
`
const finFrag=/* glsl */`
  ${header}
  varying vec2 spineUV;
  varying float lit,alpha;
  void main(){
    float spine=bell(spineUV.x,4.1);
    float bevel=feather(abs(spineUV.x)-.60,.21);
    float root=smoothstep(.025,.24,spineUV.y);
    float tip=1.-smoothstep(.64,1.,spineUV.y);
    vec3 c=mix(ink,celadon,.24+.67*spine);
    c=mix(c,light,lit*(.48*spine+.28*bevel));
    float coverage=root*tip*(.21+.58*spine+.12*bevel)*alpha;
    gl_FragColor=vec4(c,coverage);
    ${end}
  }
`
const finGeometry=()=>{
  const geo=new BufferGeometry(),xyz:number[]=[],n:number[]=[],o:number[]=[],uv:number[]=[],seed:number[]=[]
  const v=new Vector3(),normal=new Vector3(),cross=new Vector3(),base=new Vector3(),a=new Vector3(),b=new Vector3(),c=new Vector3(),d=new Vector3()
  for(let i=0;i<fins;i++){
    // A held, almost radial arrangement. The upright needles are short and
    // thin enough to read as living sword light rather than floating swords.
    const height=1-2*(i+.5)/fins, angle=i*2.399963229728653, radial=sqrt(1-height*height)
    const hue=(i*17%fins+.43)/fins
    v.set(radial*cos(angle),height,radial*sin(angle))
    base.set(v.x*rx,v.y*ry,v.z*rz).multiplyScalar(.992)
    normal.set(v.x/rx,v.y/ry,v.z/rz).normalize()
    cross.set(cos(angle+PI*.5),0,sin(angle+PI*.5))
    const width=.021+.018*hue,length=(.085+.097*hue)*(.52+.48*smooth((height+1)/.27))
    a.copy(base).addScaledVector(cross,-width)
    b.copy(base).addScaledVector(cross,width)
    c.copy(base).addScaledVector(normal,length).addScaledVector(cross,.018*(hue-.5))
    d.copy(base).addScaledVector(normal,.021+.011*hue)
    const add=(p:Vector3,u:number,h:number)=>{
      xyz.push(p.x,p.y,p.z);o.push(base.x,base.y,base.z);n.push(v.x,v.y,v.z);uv.push(u,h);seed.push(hue)
    }
    add(a,-1,0);add(d,0,.13);add(c,0,1)
    add(d,0,.13);add(b,1,0);add(c,0,1)
    // Both sides are the same lamina, not two translucent layers.
    add(d,0,.13);add(a,-1,0);add(c,0,1)
    add(b,1,0);add(d,0,.13);add(c,0,1)
  }
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3))
  geo.setAttribute('anchor',new Float32BufferAttribute(o,3))
  geo.setAttribute('outward',new Float32BufferAttribute(n,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setAttribute('seed',new Float32BufferAttribute(seed,1))
  return geo
}
export const trialWardVisualEnabled=()=>(import.meta.env.MODE==='ward-veil-study'||import.meta.env.PROD)&&
  new URLSearchParams(globalThis.location?.search??'').get('wardLook')!=='legacy'
/** An optional presentation on an existing timed cover. No input or gameplay
 * access. Foot/outward samples and contacts are supplied by the combat owner. */
export class SwordWardVeil {
  readonly root=new Group()
  private readonly q=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  private readonly contactAxis={value:new Vector3(0,0,1)}
  private readonly cover={value:0};private readonly grow={value:1}
  private readonly impulse={value:1};private readonly quiet={value:0}
  readonly shell=new Mesh(new SphereGeometry(1,44,26),new ShaderMaterial({
    depthTest:true,depthWrite:false,transparent:true,
    uniforms:{grow:this.grow,cover:this.cover,contactAxis:this.contactAxis,impulse:this.impulse,quiet:this.quiet,
      frameTime:{value:0},closing:{value:0}},
    vertexShader:shellVert,fragmentShader:shellFrag,
  }))
  readonly needles=new Mesh(finGeometry(),new ShaderMaterial({
    depthTest:true,depthWrite:false,transparent:true,
    uniforms:{grow:this.grow,cover:this.cover,contactAxis:this.contactAxis,impulse:this.impulse,quiet:this.quiet,
      progress:{value:0},kind:{value:0},elapsed:{value:0}},
    vertexShader:'float bell(float d,float k){return exp(-abs(d)*k);}'+finVert,fragmentShader:finFrag,
  }))
  moment:WardMoment='hidden'
  private held=false
  private opened=0
  private lastTime=-1
  private tail=-Infinity
  private fracture=false
  private readonly last=new Vector3()
  constructor(parent:Group,private readonly reduced?:()=>boolean){
    this.root.name='护体剑盾 · 青幕与敛芒试片'
    this.shell.name='护体 · 深度测试青幕'
    this.needles.name='护体 · 一个批次的贴身剑芒'
    this.shell.scale.set(rx,ry,rz)
    this.shell.position.y=this.needles.position.y=centreY
    this.shell.renderOrder=8;this.needles.renderOrder=9
    this.needles.frustumCulled=false
    this.root.add(this.shell,this.needles);parent.add(this.root);this.reset()
  }
  update(f:WardVeilFrame){
    const live=f.remaining>0&&f.canCover&&!f.down
    if(!Number.isFinite(f.time)||!Number.isFinite(f.remaining)||!Number.isFinite(f.feet.x+f.feet.y+f.feet.z)){
      this.reset();return
    }
    if(f.time<this.lastTime||this.held&&this.last.distanceToSquared(f.feet)>25)this.reset()
    this.lastTime=f.time
    const calm=!!(this.reduced?.()??this.q?.matches)
    this.quiet.value=+calm
    const a=this.shell.material.uniforms,b=this.needles.material.uniforms
    if(live){
      if(!this.held){this.opened=f.time;this.held=true}
      this.tail=-Infinity
      const age=f.time-this.opened,impact=Number.isFinite(f.impulse)?clamp(f.impulse):1
      this.grow.value=calm?1:smooth(age/halfOpen)
      this.cover.value=.57+.39*smooth(f.remaining/.50)
      this.impulse.value=impact
      if(impact<1&&f.pin.lengthSq()>.001){
        this.contactAxis.value.set(f.pin.x/rx,f.pin.y/ry,f.pin.z/rz).normalize()
      }
      a.frameTime.value=calm?0:f.time
      a.closing.value=1-smooth(f.remaining/.50)
      b.kind.value=b.progress.value=0;b.elapsed.value=calm?0:f.time
      this.root.position.copy(f.feet);this.last.copy(f.feet)
      this.root.visible=this.shell.visible=this.needles.visible=true
      this.moment=impact<.88?'hit':f.remaining<=.40?'loosening':age<halfOpen?'forming':'holding'
      return
    }
    if(this.held){this.held=false;this.tail=f.time;this.fracture=f.down}
    this.shell.visible=false
    const life=this.fracture?breakLife:tailLife,elapsed=f.time-this.tail
    const local=clamp(elapsed/(calm?.115:life))
    this.needles.visible=this.root.visible=local<1
    this.moment=this.root.visible?(this.fracture?'broken':'withdrawn'):'hidden'
    if(!this.root.visible)return
    this.root.position.copy(this.last)
    this.grow.value=1;this.cover.value=calm?.29:.54
    this.impulse.value=1
    b.kind.value=this.fracture?2:1;b.progress.value=local;b.elapsed.value=0
  }
  reset(){
    this.held=false;this.lastTime=-1;this.tail=-Infinity;this.fracture=false
    this.root.visible=this.shell.visible=this.needles.visible=false;this.moment='hidden'
    this.contactAxis.value.set(0,0,1);this.impulse.value=1
  }
  dispose(){
    this.reset();this.root.removeFromParent()
    for(const mesh of [this.shell,this.needles]){mesh.geometry.dispose();mesh.material.dispose()}
  }
}
