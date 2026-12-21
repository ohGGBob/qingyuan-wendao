import * as T from 'three'

const vec=()=>new T.Vector3()
const ease=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b)
const common=/* glsl */`
float sat(float t){return clamp(t,0.,1.);}
float grain(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1389,.1006,.1974));
  q+=dot(q,q.yzx+23.83);return fract((q.x+q.z)*q.y);
}
float vapor(vec2 p){
  vec2 k=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(grain(k),grain(k+vec2(1,0)),f.x),
             mix(grain(k+vec2(0,1)),grain(k+vec2(1,1)),f.x),f.y);
}
float smoke(vec2 p){
  mat2 R=mat2(1.68,1.13,-1.13,1.68);
  return .569*vapor(p)+.287*vapor(R*p)+.144*vapor(R*R*p);
}
// Luminous saffron over a visible oxidised rim. No additive white centre.
vec3 fire(float h){
  vec3 ember=mix(vec3(.236,.021,.009),vec3(1.82,.143,.008),smoothstep(.04,.44,h));
  return mix(ember,vec3(3.16,1.115,.129),smoothstep(.34,.98,h));
}
`
const paint=/* glsl */`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
`

// A projected hot core curls upward in the palm, then flows opposite to
// travel. The wake is a separate world-space strip, never a stretched sprite.
const coreVert=/* glsl */`
uniform float strength,handed;
uniform vec3 course;
varying vec2 uv0;
void main(){
  vec2 v=(viewMatrix*vec4(course,0.)).xy;
  vec2 updraft=mix(vec2(.005,.95),-v+vec2(.0,.135),handed);
  vec2 d=length(updraft)<.039?vec2(0,1):normalize(updraft);
  vec2 w=vec2(d.y,-d.x);
  vec2 xy=position.xy*2.;
  uv0=vec2(dot(w,xy),dot(d,xy));
  vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
  eye.xy+=xy*strength;
  gl_Position=projectionMatrix*eye;
}
`
const coreFrag=/* glsl */`
${common}
uniform float phase,handed,opacity;
varying vec2 uv0;
void main(){
  vec2 p=uv0;
  float r2=dot(p,p);
  if(r2>=1.)discard;
  float t=phase;
  float f=smoke(vec2(p.x*5.4,p.y*3.2-t*8.9)+4.38);
  float tongue=max(0.,p.y);
  p.x+=tongue*(.141*sin(p.y*10.36-t*20.)+.37*(f-.5));
  float y=p.y/(1.+.63*smoothstep(-.08,.58,p.y));
  float d=length(vec2(p.x*1.13,y));
  float hot=1.-d*2.31+(f-.5)*(.44+.43*tongue);
  float rim=1.-smoothstep(.01,.086,-hot);
  float lobe=abs(p.x-.276+.115*tongue+.019*sin(p.y*23.-t*18.));
  float streak=(1.-smoothstep(.012,.047,lobe))*(1.-smoothstep(.0,.44,abs(p.y-.25-.13*sin(t*24.))));
  float glow=exp(-4.35*r2)*.55;
  // Little tongues thin to a brush point. Cooler gaps travel towards the
  // tail; the leading edge is round and remains legible in front view.
  vec3 color=fire(hot+.29*streak+.084);
  float luma=.48*pow(max(0.,1.-abs(hot-.32)),8.);
  color+=luma*vec3(.40,.236,.017);
  float dim=(1.-smoothstep(.48,.94,r2))*opacity;
  gl_FragColor=vec4(mix(vec3(1.31,.162,.009),color,max(rim,streak)),dim*max(glow,max(rim,.88*streak)));
  ${paint}
}
`

const wakeVert=/* glsl */`
attribute vec3 flow;
attribute vec3 keyframe;
varying vec3 f;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  vec2 d=(modelViewMatrix*vec4(flow,0.)).xy;
  vec2 width=length(d)>.016?normalize(vec2(-d.y,d.x)):vec2(1.,0.);
  float bulk=smoothstep(.0,.33,keyframe.z);
  p.xy+=width*(.127+.098*bulk+.053*sin(3.14*keyframe.y))*keyframe.x;
  gl_Position=projectionMatrix*p;
  f=keyframe;
}
`
const wakeFrag=/* glsl */`
${common}
uniform float phase,opacity;
varying vec3 f;
void main(){
  float v=f.y,t=phase*9.6;
  float n=smoke(vec2((f.x+.16)*5.1, 4.37*v-t));
  float r=abs(f.x+.406*v*sin(13.*v-t*1.7)+.04*sin(19.*v-t*.94));
  float strand=abs(f.x-.29*sin(v*11.-t)-.118);
  float value=1.-r*(1.24+.89*v)-v*.78+.81*(n-.56);
  float lick=(1.-smoothstep(.009,.093,strand))*(1.-smoothstep(.16,1.,v));
  float a=max(lick,smoothstep(.015,.407,value));
  float ends=smoothstep(0.,.338,f.z)*smoothstep(0.,.027,v)*(1.-smoothstep(.53,.998,v))*(1.-smoothstep(.75,.99,abs(f.x)));
  gl_FragColor=vec4(fire(max(.76*value,.61*lick)),opacity*a*.915*ends);
  ${paint}
}
`

// Scatter only into the visible half-space of the actual intersected facet.
// Each curved fleck has a dark cooling body and a hot tip. A single instanced
// draw drives them all, in both main and reflected views.
const fleckVert=/* glsl */`
uniform float since,calm;
varying vec2 uv0;
varying float life,seed;
void main(){
  vec3 v=instanceMatrix[0].xyz;
  vec3 n=instanceMatrix[1].xyz;
  seed=instanceMatrix[2].y;
  float span=instanceMatrix[2].x;
  float t=max(0.,since-.028*seed);
  life=t/span;
  vec3 gravity=vec3(0.,-3.9,0.);
  vec3 pos=(v*t/(1.+1.91*t)+gravity*t*t)*(1.-.41*calm);
  pos+=n*max(.012,.012-dot(pos,n));
  vec4 p=modelViewMatrix*vec4(pos,1.);
  vec2 speed=(modelViewMatrix*vec4(v/((1.+1.91*t)*(1.+1.91*t))+gravity*2.*t,0.)).xy;
  vec2 d=length(speed)<.03?vec2(1.,0.):normalize(speed);
  vec2 w=vec2(d.y,-d.x);
  uv0=position.xy*2.;
  float scale=(1.-.57*life)*(.62+.76*seed);
  float tip=min(.159,.032+length(speed)*.018);
  p.xy+=(tip*uv0.y*d+w*.025*uv0.x)*scale;
  gl_Position=projectionMatrix*p;
}
`
const fleckFrag=/* glsl */`
${common}
varying vec2 uv0;
varying float life,seed;
void main(){
  float x=uv0.x+.35*(uv0.y*uv0.y-.39);
  float edge=abs(x)+abs(uv0.y-.21)*.49;
  float a=(1.-smoothstep(.32,.97,edge))*(1.-smoothstep(.24,.99,life));
  a*=1.-smoothstep(.62,1.,abs(uv0.y));
  float heat=.751+.34*uv0.y-.42*life+.19*seed;
  gl_FragColor=vec4(fire(heat),a*.977);
  ${paint}
}
`

const catchVert=/* glsl */`
varying vec2 q;
uniform float since,shear;
void main(){
  q=position.xy*2.;
  vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
  float peel=1.-exp(-since*12.);
  p.xy+=q*(.441+.73*peel)*(1.-.36*shear);
  p.y+=since*.61;
  gl_Position=projectionMatrix*p;
}
`
const catchFrag=/* glsl */`
${common}
varying vec2 q;
uniform float since;
void main(){
  float t=since;
  float r=length(q);
  if(r>=1.)discard;
  float n=smoke(vec2(q.x*5.73,q.y*3.8-t*4.1)+.411);
  float h=smoke(q*9.71+vec2(-.731,-t*8.));
  float field=r+.485*(.51-n)+.169*(.51-h)-.159*q.y;
  float front=(1.-exp(-t*26.))*.49;
  float cinder=(1.-smoothstep(.032,.165,abs(field-front)))*smoothstep(.32,.541,h);
  float heat=1.-smoothstep(.011,.251,t);
  float body=1.-smoothstep(.124,.448,field);
  float smokeEdge=(1.-smoothstep(.13,.73,field))*smoothstep(.17,.60,n);
  vec3 ash=mix(vec3(.068,.036,.031),vec3(.449,.281,.141),h);
  float cover=.50*smokeEdge*smoothstep(.012,.167,t)*(1.-smoothstep(.184,.488,t));
  float flame=heat*max(body,cinder*.975);
  float alpha=max(cover,flame)*(1.-smoothstep(.575,.98,r));
  gl_FragColor=vec4(mix(ash,fire(.12+.58*body+.22*h+.18*cinder),sat(flame*2.61)),alpha);
  ${paint}
}
`

const fracture=/* glsl */`
${common}
uniform float ochreTime;
uniform vec3 ochreMark;
varying vec3 strata;
`
const fractureColor=/* glsl */`
  vec2 strataUV=strata.xy+vec2(-.64,.22)*strata.z;
  float layers=smoke(strataUV*vec2(5.8,9.6));
  float flecks=vapor(strataUV*91.);
  float lines=sin(20.*strataUV.x+5.7*strataUV.y+4.3*layers);
  float ageBand=vapor(strataUV*vec2(6.,29.)+vec2(layers*3.,layers));
  float quartz=smoothstep(.88,.99,lines)*smoothstep(.37,.62,layers);
  float rain=.082*layers+.028*flecks+.078*ageBand;
  vec3 shale=mix(vec3(.102,.091,.101),vec3(.351,.339,.308),ageBand);
  shale*=.47+rain*3.0+.154*lines;shale+=quartz*.102;
  float crease=abs(strata.x+.31*strata.z-.28*strata.y+.17*(layers-.5));
  shale*=.45+.55*smoothstep(.003,.035,crease);
  float moss=smoothstep(.438,.62,strata.y+(ageBand-.51)*.51+.114*(flecks-.5));
  diffuseColor.rgb=mix(shale,vec3(.115,.165,.054)*(.58+.83*layers),moss);
  float radial=length(strata-ochreMark);
  float boil=radial+.201*(layers-.41)+.049*(flecks-.53);
  float burn=1.-smoothstep(.29,.558,boil);
  diffuseColor.rgb*=1.-burn*.687*(1.-smoothstep(.41,1.14,ochreTime));
  float tip=1.-smoothstep(.014,.37,ochreTime);
  float glow=(1.-smoothstep(.05,.403,boil))*tip;
  float veins=exp(-48.*crease)*burn*(1.-smoothstep(.044,.662,ochreTime));
  totalEmissiveRadiance+=vec3(1.87,.286,.016)*(glow+.83*veins);
`

/** A stone with a flat seat, stratified faces and a tiny ring of scree.
 * Its mesh never participates in movement or collision. Only the original
 * swept sphere in FirstArts decides whether the exercise is complete. */
function makeStone(mark:{value:T.Vector3},cool:{value:number}){
  const geo=new T.IcosahedronGeometry(.73,6)
  const p=geo.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const seat=1-.36*Math.min(0,y),upper=1-.20*Math.max(0,y)
    const fold=.044*Math.sin(11*x+6*z+4*y)*Math.cos(9*y-3*x)+.023*Math.sin(15*z+7*x)
    const block=1+.066*Math.cos(7*x-5*z)-.077*Math.sin(6*y+8*z)
    const h=y*(y<0?1.27:.91)-.014+.107*x+fold
    p.setXYZ(i,x*seat*upper*block+.098*y+.027*z,Math.max(-.762,h),z*seat*upper*(1+fold)+.105*y)
  }
  geo.computeVertexNormals()
  const material=new T.MeshStandardMaterial({roughness:.975,color:0xb19e84})
  material.onBeforeCompile=shader=>{
    shader.uniforms.ochreTime=cool;shader.uniforms.ochreMark=mark
    shader.vertexShader='varying vec3 strata;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n strata=position;')
    shader.fragmentShader=fracture+shader.fragmentShader.replace(
      '#include <color_fragment>','#include <color_fragment>\n'+fractureColor)
  }
  material.customProgramCacheKey=()=> 'lesson-shale-v2'
  const stone=new T.Mesh(geo,material)
  stone.name='火弹术 · 试练石'
  stone.castShadow=stone.receiveShadow=true
  const chips=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshStandardMaterial({roughness:.945,color:0x968876}),11)
  const temp=new T.Object3D()
  for(let i=0;i<11;i++){
    const a=i*2.399,x=.788+.16*Math.sin(8*i),s=.061+.092*(i%5)/4
    temp.position.set(Math.cos(a)*x,-.723+s*.147,Math.sin(a)*x)
    temp.rotation.set(Math.sin(a)*.617,a,Math.sin(a*2)*.49)
    temp.scale.set(s*1.25,s*.625,s);temp.updateMatrix()
    chips.setMatrixAt(i,temp.matrix)
  }
  chips.castShadow=chips.receiveShadow=true;stone.add(chips)
  return stone
}
const samples=40,substeps=4,rows=(samples-1)*substeps+1
function trailGeo(){
  const geometry=new T.BufferGeometry()
  for(const attr of ['position','flow','keyframe']){
    const stride=3
    geometry.setAttribute(attr,new T.BufferAttribute(new Float32Array(rows*stride*2),stride).setUsage(T.DynamicDrawUsage))
  }
  const indices:number[]=[]
  for(let i=0;i<rows-1;i++){const k=i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2)}
  geometry.setIndex(indices);geometry.setDrawRange(0,0)
  return geometry
}

/** Contact is supplied only *after* the simulation has resolved its own
 * collision. The observer cannot change a hit, the cooldown or the aim. */
export type EmberContact = {point:T.Vector3,normal:T.Vector3,guarded:boolean}

export class EmberFX {
  protected readonly cool={value:10}
  protected readonly fire={
    strength:{value:0},phase:{value:0},handed:{value:0},
    course:{value:vec()},opacity:{value:0}
  }
  private readonly burn={since:{value:0},calm:{value:0},shear:{value:0}}
  private readonly face=new T.PlaneGeometry()
  private readonly path=trailGeo()
  readonly flame=new T.Mesh(this.face,new T.ShaderMaterial({
    uniforms:this.fire,vertexShader:coreVert,fragmentShader:coreFrag,transparent:true,depthWrite:false
  }))
  private readonly wake=new T.Mesh(this.path,new T.ShaderMaterial({
    uniforms:this.fire,vertexShader:wakeVert,fragmentShader:wakeFrag,
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  }))
  readonly impact=new T.Mesh(this.face,new T.ShaderMaterial({
    uniforms:this.burn,vertexShader:catchVert,fragmentShader:catchFrag,transparent:true,depthWrite:false
  }))
  private readonly flecks=new T.InstancedMesh(this.face,new T.ShaderMaterial({
    uniforms:this.burn,vertexShader:fleckVert,fragmentShader:fleckFrag,
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  }),31)
  private readonly glow=new T.PointLight(0xff6a1c,0,3.2)
  private readonly current=vec()
  private readonly points=Array.from({length:samples},()=>vec())
  private readonly stamps=new Float64Array(samples)
  private readonly tangentA=vec()
  private readonly tangentB=vec()
  private readonly interpolated=vec()
  protected readonly castFrom=vec()
  private readonly delta=vec()
  private readonly right=vec()
  private readonly normal=vec()
  private readonly vertical=vec()
  private readonly matrix=new T.Matrix4()
  private readonly globalUp=new T.Vector3(0,1,0)
  private readonly reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null
  private duration=.163
  private head=0
  private count=0
  private time=0
  private calm=0
  constructor(scene:T.Object3D,private readonly lifeSpan=.92){
    const description=lifeSpan<.92?'火弹术 · 回卷':'火弹术 · 石面烬痕'
    const items=[this.wake,this.flame,this.impact,this.flecks]
    for(const [i,node] of items.entries()){
      node.visible=false;node.frustumCulled=false;node.renderOrder=9+i
      node.name=['火弹术 · 余焰',lifeSpan<.92?'火弹术 · 对阵':'火弹术 · 初习',description,'火弹术 · 散烬'][i]
      scene.add(node)
    }
    this.glow.visible=false;scene.add(this.glow)
  }
  /** Observes a spell that was already accepted. No motion, aim, sound or
   * scene gate can depend on any of the values in this class. */
  launch(origin:T.Vector3,course:T.Vector3,duration=.163){
    this.head=this.count=0
    this.wake.visible=false
    this.castFrom.copy(origin);this.fire.course.value.copy(course)
    this.calm=this.reduced?.matches?1:0
    this.duration=T.MathUtils.clamp(duration,.001,.163)
    this.flame.position.copy(origin)
  }
  private index(i:number){return (this.head+samples-i)%samples}
  private writeWake(center:T.Vector3,dt:number){
    // Keep the newest knot live. Measure from the previous committed knot,
    // otherwise a high refresh rate would replace the first point forever.
    if(this.count===1||this.count>1&&this.time-this.stamps[this.index(1)]>=.007){
      this.head=(this.head+1)%samples
      this.count=Math.min(samples,this.count+1)
    }else if(!this.count)this.count=1
    this.points[this.head].copy(center);this.stamps[this.head]=this.time
    if(dt>.09||this.count>1&&this.points[this.index(1)].distanceToSquared(center)>3.8**2)this.count=1
  }
  private paintWake(){
    const life=.132-.047*this.calm
    while(this.count&&this.time-this.stamps[this.index(this.count-1)]>life)this.count--
    this.wake.visible=this.count>1
    if(!this.wake.visible){this.path.setDrawRange(0,0);return}
    const xyz=this.path.getAttribute('position'),flow=this.path.getAttribute('flow'),data=this.path.getAttribute('keyframe')
    // Interpolate the *observed* hand path. Bound each tangent by the
    // actual span of the adjacent frames, which differ greatly at release.
    // The newest vertex and terminal point still equal the sampled centres.
    const segments=this.count-1
    for(let i=0;i<segments;i++){
      const j=this.index(i),k=this.index(i+1)
      const a=this.points[j],b=this.points[k]
      const prev=this.points[this.index(Math.max(0,i-1))]
      const next=this.points[this.index(Math.min(segments,i+2))]
      const span=a.distanceTo(b)
      const u=this.tangentA.subVectors(b,prev).multiplyScalar(.5).clampLength(0,span)
      const v=this.tangentB.subVectors(next,a).multiplyScalar(.5).clampLength(0,span)
      const total=i===segments-1?substeps+1:substeps
      for(let s=0;s<total;s++){
        const x=s/substeps,xx=x*x
        const p=this.interpolated.lerpVectors(a,b,xx*(3-2*x))
          .addScaledVector(u,x*(1-x)*(1-x)).addScaledVector(v,xx*(x-1))
        this.delta.subVectors(a,b).multiplyScalar(6*x*(1-x))
          .addScaledVector(u,-1+4*x-3*xx).addScaledVector(v,2*x-3*xx)
        if(this.delta.lengthSq()<.000001)this.delta.copy(this.fire.course.value)
        this.delta.normalize()
        const age=(this.time-T.MathUtils.lerp(this.stamps[j],this.stamps[k],x))/life
        for(let side=0;side<2;side++){
          const row=(i*substeps+s)*2+side
          xyz.setXYZ(row,p.x,p.y,p.z);flow.setXYZ(row,this.delta.x,this.delta.y,this.delta.z)
          data.setXYZ(row,side?1:-1,age,1-(i+x)/segments)
        }
      }
    }
    for(const attr of [xyz,flow,data])attr.needsUpdate=true
    this.path.setDrawRange(0,segments*substeps*6)
  }
  private catchAt(contact:EmberContact){
    this.cool.value=this.burn.since.value=0
    this.burn.calm.value=this.calm
    this.burn.shear.value=contact.guarded?1:0
    this.flecks.count=contact.guarded?14:31
    const origin=this.impact.position.copy(contact.point)
    this.normal.copy(contact.normal)
    if(this.normal.lengthSq()<.0001)this.normal.copy(this.fire.course.value).negate()
    this.normal.normalize()
    this.right.crossVectors(this.globalUp,this.normal)
    if(this.right.lengthSq()<.0001)this.right.set(1,0,0)
    this.vertical.crossVectors(this.normal,this.right.normalize()).normalize()
    this.flecks.position.copy(origin)
    for(let i=0;i<this.flecks.count;i++){
      const angle=i*2.399963+.37*Math.sin(i*1.97),r=.373+.61*Math.sin(1.043*i+2.76)**2
      const duration=.206+.255*(1-r)+.088*(i%4)
      const velocity=this.delta.copy(this.normal).multiplyScalar(.69+1.75*r)
        .addScaledVector(this.right,Math.cos(angle)*r*6.85)
        .addScaledVector(this.vertical,Math.sin(angle)*r*5.3+1.14)
      if(contact.guarded)velocity.multiplyScalar(.76)
      this.matrix.makeBasis(velocity,this.normal,this.current.set(duration,r,1))
      this.flecks.setMatrixAt(i,this.matrix)
    }
    this.flecks.instanceMatrix.needsUpdate=true
    this.impact.visible=this.flecks.visible=true
    this.writeWake(origin,0)
  }
  track(dt:number,muzzle:T.Vector3,life:number,hand:T.Object3D|undefined,hit?:EmberContact,retain=true){
    if(!this.count&&life<=0&&!hit&&this.cool.value>1.16&&!this.flame.visible)return
    this.time+=dt
    this.cool.value=retain?this.cool.value+dt:10;this.burn.since.value=this.cool.value
    this.impact.visible=this.cool.value<.49;this.flecks.visible=this.cool.value<.64
    const f=this.fire
    this.flame.visible=life>0
    if(life>0){
      const age=this.lifeSpan-life
      const stage=age/this.duration
      const release=ease(.403,1,stage)
      f.handed.value=release
      f.phase.value=age*(1-.4*this.calm)
      f.strength.value=(.155+.166*ease(0,.057,age)+.120*release)*(1-.13*this.calm)
      f.opacity.value=1-ease(this.lifeSpan-.13,this.lifeSpan+.005,age)
      this.current.copy(muzzle)
      if(hand&&release<1){
        hand.localToWorld(this.current.set(-.036,-.064,0))
        // During the short gathering phase the light sits above the real
        // palm, in the character's current scale, on the post-IK pose.
        this.current.y+=.089
        this.current.addScaledVector(f.course.value,.044)
        if(this.current.distanceToSquared(this.castFrom)<3.1**2)this.current.lerp(muzzle,release)
        else this.current.copy(muzzle)
      }
      this.flame.position.copy(this.current)
      this.glow.position.copy(this.current)
      this.glow.intensity=(.059+1.038*release)*f.opacity.value
      if(stage>.474)this.writeWake(this.current,dt)
    }else if(hit){this.catchAt(hit);this.flame.position.copy(this.impact.position)}
    if(life<=0){
      this.glow.position.copy(this.impact.position).addScaledVector(this.normal,.277)
      this.glow.intensity=(1.195-.65*this.burn.shear.value)*(1-ease(.031,.254,this.cool.value))
    }
    this.glow.visible=this.glow.intensity>.001
    if(this.count)this.paintWake()
  }
}


/** Lesson-specific stone and surface sampling; no stone is ever needed by
 * the reusable flame on another stage. */
export class KindlingFX extends EmberFX {
  private readonly mark={value:vec()}
  readonly stone=makeStone(this.mark,this.cool)
  private readonly check=new T.Raycaster()
  private readonly stoneContact:EmberContact={point:vec(),normal:vec(),guarded:false}
  constructor(scene:T.Scene,point:T.Vector3,training=true){
    super(scene)
    this.stone.position.copy(point);this.stone.visible=false
    if(training)scene.add(this.stone)
  }
  begin(origin:T.Vector3,course:T.Vector3,stoneVisible:boolean){
    // Compress only the handoff at point blank to meet the original contact.
    const range=this.stone.position.distanceTo(origin)
    this.launch(origin,course,stoneVisible?(range-.87)*.049:.163)
  }
  private surface(point:T.Vector3){
    // A visual-only ray / rock intersection. At 30 Hz the game sample may
    // already be inside the stone; sparks belong on the skin, not its centre.
    this.stone.updateWorldMatrix(true,false)
    this.check.set(this.castFrom,this.fire.course.value)
    const hit=this.check.intersectObject(this.stone,false)[0]
    const contact=this.stoneContact
    contact.point.copy(hit?.point??point)
    this.mark.value.copy(contact.point).sub(this.stone.position)
    contact.normal.copy(this.mark.value)
    if(contact.normal.lengthSq()<.0001)contact.normal.copy(this.fire.course.value).negate()
    contact.normal.normalize()
    if(hit?.face)contact.normal.lerp(hit.face.normal,.61).normalize()
    return contact
  }
  update(dt:number,muzzle:T.Vector3,life:number,hand:T.Object3D|undefined,hit:boolean){
    this.track(dt,muzzle,life,hand,hit?this.surface(muzzle):undefined,this.stone.visible)
  }
}
