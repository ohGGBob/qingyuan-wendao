import * as T from 'three'

export type ScuffleSurface='earth'|'wood'|'stone'|'water'
export type ScuffleMove='brace'|'wheel'
export interface ScuffleEvent {
  kind:'anticipation'|'contact'|'recovery'
  position:T.Vector3
  direction:T.Vector3
  move?:ScuffleMove
  /** Optional support foot of the receiver, before the first step. */
  heel?:T.Vector3
}
type Floor=(x:number,z:number,fromY:number)=>number
type Surface=(x:number,z:number)=>ScuffleSurface
const ease=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b)
const arch=(a:number,b:number,c:number,x:number)=>ease(a,b,x)*(1-ease(b,c,x))

/** The receiver starts at the contact pose and finishes a little farther down
 * the lane. This is NOT a velocity: sample from the initial transform, never
 * accumulate per frame. The caller may shorten back/side for local obstacles.
 * back along the event direction; side on (dz,0,-dx). Positive sink lowers the
 * hips, positive lean tips the chest away. No actor or story state is changed. */
export function sampleDockRecoil(t:number,move:ScuffleMove='brace'){
  const wheel=move==='wheel'
  const u=Number.isFinite(t)?Math.max(0,t)/(wheel?1.15:1):0
  // A short yield, a weight transfer, then a shallower catching step.
  const shift=.205*ease(.006,.095,u)+.59*ease(.055,.228,u)+.205*ease(.224,.396,u)
  const l=arch(.022,.135,.282,u),r=arch(.215,.31,.455,u)
  return {
    back:(wheel?.62:.48)*shift,
    side:(wheel?-.065:.042)*shift+(wheel?-.036:.017)*l,
    sink:.037*arch(0,.085,.201,u)+.068*arch(.15,.232,.44,u)+.021*arch(.30,.399,.60,u),
    lean:(wheel?.285:.223)*arch(0,.095,.345,u)-.054*arch(.236,.389,.608,u),
    yaw:(wheel?-.345:.134)*arch(0,.143,.59,u),
    weight:arch(0,.073,.61,u),
    stride:l-.72*r
  }
}

// No additive glow or lights. A linen-coloured ridge over a charcoal underfold
// keeps the contact legible both in a shaded alley and against sunlit plaster.
const common=/* glsl */`
uniform float age,amount,kind,seed,reduced,settle;
uniform vec3 axis,heel;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1337,.1789,.1543));
  q+=dot(q,q.zyx+21.396);
  return fract((q.x+q.y)*q.z);
}
float noise2D(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
float nap(vec2 p){
  return .56*noise2D(p)+.285*noise2D(p*2.17+vec2(3,7))+.155*noise2D(p*5.57);
}
`
const ink=/* glsl */`
void ink(float shadow,float dust,vec3 tone){
  // Opposing luminance values, not a patch of incandescent white.
  float a=max(shadow,dust)*amount;
  if(a<.004)discard;
  vec3 color=mix(vec3(.027,.021,.022),tone,sat(dust/(max(.001,shadow+dust))));
  gl_FragColor=vec4(color,min(a,.84));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

/** The three overlapping pieces share a single indexed draw: sleeve crease,
 * trapped flour/lint pushed out of the cuff, and a delayed scuff at the boot.
 * Axes are projected in the current view, including the canal reflection. */
const cuffVertex=/* glsl */`
${common}
varying vec2 p;
varying float band;
void main(){
  band=position.z;
  p=position.xy;
  vec2 d=(mat3(viewMatrix)*axis).xy;
  d=length(d)>.14?normalize(d):vec2(1,0);
  vec2 n=vec2(-d.y,d.x);
  vec3 center=modelMatrix[3].xyz;
  vec2 q;
  float speed=1.-reduced*.52;
  if(band<.5){
    float open=1.-exp(-age*30.);
    q=d*p.x*(.11+.14*open)+n*p.y*(.115+.25*open);
    center+=axis*(open*.045);
  }else if(band<1.5){
    float u=1.-exp(-age*8.);
    center+=axis*(.205*u*speed);
    center.y+=.037+.107*u*speed;
    q=d*p.x*(.149+.316*u*speed)+n*p.y*(.159+.303*u*speed);
  }else{
    float u=1.-exp(-max(0.,age-.037)*6.);
    center=heel+axis*(.067+.328*u);
    float width=(.11+.428*u)*speed;
    float rise=(kind<.5?.203:(kind<1.5?.098:.077))*speed;
    q=vec2(p.x*width,p.y*rise*(.28+u));
    center.y+=rise*(.29+u)*.79;
  }
  vec4 view=viewMatrix*vec4(center,1.);
  view.xy+=q;
  gl_Position=projectionMatrix*view;
}
`
const cuffFragment=/* glsl */`
${common}
${ink}
varying vec2 p;
varying float band;
void main(){
  float rr=dot(p,p);
  if(rr>=1.)discard;
  vec2 uv=p+vec2(seed);
  if(band<.5){
    // A bent fold, not a circular hit marker. Split tips travel along the
    // cloth for a fraction of a second and vanish before the heel catches.
    float y=p.y;
    float c=p.x-.47*y*y-.05*sin(y*6.+seed)-.033*noise2D(uv*16.);
    float width=max(.027,fwidth(c)*.64);
    float ridge=1.-smoothstep(.013,width+.062,abs(c));
    float hem=1.-smoothstep(.021,width+.145,abs(c+.103));
    float split=(1.-smoothstep(.003,width+.022,abs(c-.161+.154*y)))*smoothstep(.18,.49,abs(y));
    float life=(1.-smoothstep(.041,.164,age))*(1.-smoothstep(.18,.92,rr));
    float linen=.69+.31*noise2D(uv*vec2(4.,63.));
    ink(.64*hem*life,.84*max(ridge,split*.8)*life*linen,vec3(.88,.739,.526));
    return;
  }
  bool low=band>1.5;
  if(low&&kind>2.5)discard;
  float t=low?age-.036:age;
  float life=smoothstep(.0,.059,t)*(1.-smoothstep(low?.15:.082,low?.60:.391,t));
  if(life<=0.)discard;
  vec2 drift=vec2(t*.94,t*1.22);
  float w=nap(uv*3.82-drift);
  float grain=noise2D(uv*93.-drift);
  float shape=1.-smoothstep(.01,.88,rr+.73*(.54-w));
  float vent=low?1.:.32+.68*smoothstep(.04,.53,abs(p.y+.063));
  float pressure=shape*vent*life*settle*(.47+.53*grain);
  float edge=smoothstep(.42,.67,w);
  float dry=low?(kind<.5?.82:(kind<1.5?.61:.42)):.61;
  vec3 tint=low?(kind<.5?vec3(.49,.337,.185):(kind<1.5?vec3(.594,.422,.263):vec3(.52,.51,.464))):vec3(.713,.626,.474);
  ink(pressure*.257*(1.-edge),pressure*dry*(.45+.55*edge),tint);
}
`

const pressVertex=/* glsl */`
attribute float valid;
varying float validHere;
varying vec2 coord;
void main(){
  coord=vec2(uv.x,-uv.y);
  validHere=valid;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`
const pressFragment=/* glsl */`
${common}
${ink}
varying vec2 coord;
varying float validHere;
void main(){
  if(validHere<.988)discard;
  float life=smoothstep(.009,.067,age)*(1.-smoothstep(.176,.694,age));
  if(life<=0.)discard;
  vec2 d=axis.xz;
  vec2 q=vec2(dot(coord,vec2(d.y,-d.x)),dot(coord,d));
  float grit=noise2D(coord*vec2(43.,69.)+seed);
  float dark=0.,light=0.;
  vec3 ochre=vec3(.466,.389,.289);
  float to=.028+.37*smoothstep(.025,.296,age);
  float u=sat(q.y/.40);
  float side=q.x+.021*sin(u*5.+seed);
  float thin=max(.0045,.77*fwidth(side));
  float slip=(1.-smoothstep(.047,.139,abs(side)))
    *smoothstep(-.18,-.08,q.y)*(1.-smoothstep(to,to+.088,q.y));
  if(kind<.5){
    // Heel compresses dark soil. A raised, irregular ochre lip survives the
    // puff, elongating with the transfer instead of expanding as a ring.
    float rim=abs(side)+.021*grit-.085;
    light=(1.-smoothstep(.009,.038+thin,abs(rim)))*.76*slip;
    dark=slip*(.51+.286*grit);
    ochre=vec3(.637,.384,.183);
  }else if(kind<1.5){
    // The old pier's planks run along local X. Two gentle offsets travel
    // along the grain, not radially across joins or out over open water.
    vec2 b=coord;
    float len=.14+.617*(1.-exp(-age*13.));
    float reach=1.-smoothstep(.153*len,len,abs(b.x));
    float bend=b.y+.004*sin(b.x*14.+seed)+.004*grit;
    float vent=exp(-11.*age)*.042*sin(68.*age);
    float vp=bend-vent-.023;
    float mm=max(.008,.66*fwidth(vp));
    float line=1.-smoothstep(.002,mm+.009,abs(vp));
    float lower=1.-smoothstep(.008,mm+.022,abs(vp+.023));
    float echo=(1.-smoothstep(.001,mm+.005,abs(bend+.06+.02*b.x)))*.44;
    light=max(echo,line)*reach*(.234+.475*grit)*(.54+.46*noise2D(b*vec2(13.,43.)));
    dark=lower*reach*.74+slip*.27;
    ochre=vec3(.544,.38,.214);
  }else{
    // Two uneven chalk scuffs on the stone, with a softer heel shadow.
    float strip=abs(abs(side-.013*grit)-(.036+.02*u));
    float drag=smoothstep(.18,.8,noise2D(vec2(side*38.+seed,q.y*17.))+.15*grit);
    light=slip*(1.-smoothstep(.005,thin+.032,strip))*(.248+.411*grit)*(.21+.79*drag);
    dark=slip*(.287+.217*grit);
    ochre=vec3(.483,.454,.406);
  }
  float crop=1.-smoothstep(.665,.767,max(abs(coord.x),abs(coord.y)));
  ink(dark*life*crop,light*life*crop,ochre);
}
`

const N=12,HALF=.77
function sheets(){
  const g=new T.BufferGeometry(),p:number[]=[],index:number[]=[]
  for(let j=0;j<3;j++){
    const k=4*j
    p.push(-1,-1,j,1,-1,j,1,1,j,-1,1,j)
    index.push(k,k+1,k+2,k,k+2,k+3)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(index)
  return g
}
function surfacePatch(){
  const g=new T.PlaneGeometry(HALF*2,HALF*2,N,N)
  const n=g.getAttribute('position').count
  g.setAttribute('valid',new T.BufferAttribute(new Float32Array(n),1))
  const uv=g.getAttribute('uv')
  for(let i=0;i<n;i++)uv.setXY(i,(uv.getX(i)*2-1)*HALF,(uv.getY(i)*2-1)*HALF)
  return g
}
const duration=.7
const materials:Record<ScuffleSurface,number>={earth:0,wood:1,stone:2,water:3}
const sane=(p:T.Vector3)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)

class CuffPrint{
  readonly root=new T.Group()
  readonly vars={
    age:{value:duration},amount:{value:0},kind:{value:0},seed:{value:0},axis:{value:new T.Vector3()},
    heel:{value:new T.Vector3()},settle:{value:1},reduced:{value:0}
  }
  private readonly crease:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private readonly press:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
  private quiet=false
  constructor(){
    const material=(vertexShader:string,fragmentShader:string)=>new T.ShaderMaterial({
      uniforms:this.vars,vertexShader,fragmentShader,transparent:true,
      blending:T.NormalBlending,depthWrite:false,depthTest:true
    })
    this.crease=new T.Mesh(sheets(),material(cuffVertex,cuffFragment))
    this.press=new T.Mesh(surfacePatch(),material(pressVertex,pressFragment))
    this.crease.name='旧麻布 · 受力褶边'
    this.press.name='脚下 · 错步擦痕'
    this.press.material.polygonOffset=true;this.press.material.polygonOffsetFactor=-1
    this.press.material.polygonOffsetUnits=-1
    this.crease.frustumCulled=false;this.press.frustumCulled=false
    this.crease.renderOrder=4;this.press.renderOrder=3
    this.root.add(this.crease,this.press);this.root.visible=false
  }
  start(e:ScuffleEvent,level:number,seed:number,ground:Floor,surface:Surface){
    const u=this.vars,a=u.axis.value,h=u.heel.value
    this.crease.position.copy(e.position)
    a.set(e.direction.x,0,e.direction.z).normalize()
    if(a.lengthSq()<.5)a.set(0,0,1)
    h.copy(e.position).addScaledVector(a,.25)
    const explicit=e.heel&&sane(e.heel)?e.heel:null
    if(explicit)h.copy(explicit)
    const from=explicit?h.y+.13:e.position.y-.04
    const y=ground(h.x,h.z,from)
    const valid=Number.isFinite(y)&&Math.abs(y-h.y)<(explicit?.25:2.1)
    h.y=valid?y:e.position.y
    const at=valid?surface(h.x,h.z):'water'
    u.kind.value=materials[at]??3
    u.seed.value=seed;u.amount.value=level;u.age.value=0;u.settle.value=1
    this.quiet=false
    this.press.visible=u.kind.value<3
    if(this.press.visible){
      this.press.position.copy(h)
      const g=this.press.geometry,uv=g.getAttribute('uv'),p=g.getAttribute('position'),mask=g.getAttribute('valid')
      // Sample once per contact, never per frame. Barriers, steps and shore
      // edges are masked out rather than bridging discontinuities with ink.
      for(let i=0;i<p.count;i++){
        const dx=uv.getX(i),dz=-uv.getY(i),x=h.x+dx,z=h.z+dz
        const v=ground(x,z,h.y+.13)
        const on=Number.isFinite(v)&&Math.abs(v-h.y)<.044+.165*Math.hypot(dx,dz)&&surface(x,z)===at
        mask.setX(i,on?1:0);p.setXYZ(i,dx,(on?v-h.y:0)+.014,dz)
      }
      p.needsUpdate=true;mask.needsUpdate=true
    }
    this.crease.visible=true;this.root.visible=true
  }
  release(){this.quiet=true}
  update(dt:number){
    if(!this.root.visible)return
    const v=this.vars
    v.age.value+=dt
    if(this.quiet)v.settle.value*=Math.exp(-dt*4.16)
    this.crease.visible=v.age.value<.60
    this.root.visible=v.age.value<duration
  }
  clear(){this.root.visible=false;this.vars.age.value=duration}
  dispose(){
    this.root.removeFromParent()
    for(const o of [this.crease,this.press]){o.geometry.dispose();o.material.dispose()}
  }
}

/** Contact-only ornament for early non-magical scenes. Call update(dt) on the
 * scene's own clock, then cue each emitted motion event. No animation, sound,
 * collision, AI, lighting, clock, camera or player ownership is taken here. */
export class DockScuffleFX{
  readonly root=new T.Group()
  private readonly pool=[new CuffPrint(),new CuffPrint()]
  private index=0
  private hush=2
  private count=0
  private closed=false
  constructor(scene:T.Object3D,private readonly ground:Floor,private readonly surface:Surface=()=>'stone'){
    this.root.name='河埠 · 拂衣错步'
    this.root.visible=false;this.root.add(...this.pool.map(x=>x.root))
    scene.add(this.root)
  }
  get active(){return this.root.visible}
  get strength(){return this.active?this.pool[this.index].vars.amount.value:0}
  setReducedMotion(on:boolean){for(const fx of this.pool)fx.vars.reduced.value=on?1:0}
  cue(e:ScuffleEvent){
    if(this.closed)return false
    if(e.kind==='recovery')this.pool[this.index].release()
    if(e.kind!=='contact'||this.hush<.049||!sane(e.position)||!sane(e.direction))return false
    this.index=1-this.index
    const s=ease(.066,1.74,this.hush)
    // Only the first contact of this encounter gets full emphasis, even if
    // the player stopped to look around between the two exchanges.
    const level=this.count===0?1:.23+.51*s
    this.pool[this.index].start(e,level,1.14+(this.count++%31)*3.717,this.ground,this.surface)
    this.root.visible=true;this.hush=0
    return true
  }
  update(dt:number){
    if(this.closed||!Number.isFinite(dt)||dt<=0)return
    this.hush=Math.min(2,this.hush+dt)
    if(!this.active)return
    for(const fx of this.pool)fx.update(dt)
    this.root.visible=this.pool.some(x=>x.root.visible)
  }
  reset(){
    for(const fx of this.pool)fx.clear()
    this.root.visible=false;this.hush=2;this.count=this.index=0
  }
  dispose(){
    if(this.closed)return
    this.closed=true;this.reset()
    for(const fx of this.pool)fx.dispose()
    this.root.removeFromParent()
  }
}
