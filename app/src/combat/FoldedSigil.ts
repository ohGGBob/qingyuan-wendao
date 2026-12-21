import * as T from 'three'

const vec=()=>new T.Vector3()
const {sin,cos,PI}=Math
const pagesVert=/* glsl */`
uniform float tick;
varying vec2 sheet;
varying float valley;
void main(){
  sheet=uv;
  vec3 p=position;
  float turn=sin(uv.y*4.7+tick*4.2);
  p.z+=.024*turn+.018*cos(uv.y*11.-3.2*tick)*uv.x;
  p.x+=.020*cos(uv.y*4.+tick*2.17);
  p.y+=.009*cos(uv.x*19.3)*pow(abs(uv.y-.5)*2.,7.);
  valley=.74+.16*turn+.11*sin(37.*uv.y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}
`
const pagesFrag=/* glsl */`
varying vec2 sheet;
varying float valley;
float stroke(float x,float size){
  float w=max(.0021,.48*fwidth(x));
  return 1.-smoothstep(max(.0,size-w),size+w,abs(x));
}
void main(){
  vec2 p=sheet-.5;vec2 q=abs(p);
  float fibre=fract(91.616*sin(dot(floor(sheet*vec2(64.,147.)),vec2(47.01,71.009))));
  float frame=max(q.x,q.y*1.037);
  float border=stroke(frame-.437,.011);
  float blade=stroke(p.x,.026+.034*smoothstep(-.316,-.05,p.y))*step(-.346,p.y)*step(p.y,.246);
  float hilt=stroke(p.y-.181,.026)*step(q.x,.214)+stroke(p.x,.041)*step(abs(p.y-.273),.083);
  float writing=step(q.x,.353)*step(.243,q.x)*step(q.y,.277)*stroke(sin(38.*p.y+1.91*sin(16.*p.x)),.467);
  float seal=stroke(max(abs(p.x-.258),abs(p.y+.308))-.061,.024);
  vec3 ivory=mix(vec3(.414,.354,.235),vec3(.992,.939,.727),.79*valley+.21*fibre);
  vec3 ink=mix(ivory,vec3(.073,.053,.074),clamp(blade+hilt+.61*writing,0.,1.));
  gl_FragColor=vec4(mix(ink,vec3(.646,.097,.038),max(border*.78,seal)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
const dustVert=/* glsl */`
attribute vec3 tangent;
attribute vec2 address;
varying vec2 f;
void main(){
  vec4 eye=modelViewMatrix*vec4(position,1.);
  vec2 q=(modelViewMatrix*vec4(tangent,0.)).xy;
  vec2 n=length(q)<.003?vec2(.0,1.):normalize(vec2(-q.y,q.x));
  eye.xy+=n*address.x*(.112+.046*sin(address.y*3.141593));
  f=address;
  gl_Position=projectionMatrix*eye;
}
`
const dustFrag=/* glsl */`
uniform float tick;
varying vec2 f;
void main(){
  float d=f.x+.34*f.y*sin(19.*f.y-tick*12.);
  float core=1.-smoothstep(.037,.283,abs(d));
  float tail=1.-smoothstep(.04,1.,f.y);
  float split=(1.-smoothstep(.022,.102,abs(d-.476+.227*sin(12.*f.y-tick*7.))));
  float press=1.-smoothstep(.034,.92,abs(d));
  float a=max(.54*press,max(.82*split,.92*core))*tail*(1.-smoothstep(.87,.993,abs(f.x)));
  vec3 color=mix(vec3(.059,.061,.085),vec3(1.11,1.20,1.26),max(.727*split,core));
  gl_FragColor=vec4(color,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

const count=45
function strip(){
  const g=new T.BufferGeometry(),indices:number[]=[]
  for(const name of ['position','tangent','address']){
    const stride=name==='address'?2:3
    g.setAttribute(name,new T.BufferAttribute(new Float32Array(count*2*stride),stride).setUsage(T.DynamicDrawUsage))
  }
  for(let i=0;i<count-1;i++){const k=i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2)}
  g.setIndex(indices);g.setDrawRange(0,0)
  return g
}

/** The readable prop and the tracked cue share a transform. Only the original
 * GoldenShell command resolves whether it really got close enough. */
export class FoldedSigil {
  private readonly clock={tick:{value:0}}
  readonly brand=new T.Mesh(new T.PlaneGeometry(.306,.607,7,21),new T.ShaderMaterial({
    uniforms:this.clock,vertexShader:pagesVert,fragmentShader:pagesFrag,side:T.DoubleSide
  }))
  private readonly caught=this.brand.clone()
  private readonly ink=new T.Mesh(strip(),new T.ShaderMaterial({
    uniforms:this.clock,vertexShader:dustVert,fragmentShader:dustFrag,
    transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false
  }))
  private readonly history=Array.from({length:count},()=>vec())
  private readonly stamps=new Float64Array(count)
  private readonly hand=vec()
  private readonly anchor=vec()
  private readonly arrival=new T.Quaternion()
  private readonly take=new T.Quaternion()
  private readonly flat=new T.Quaternion().setFromAxisAngle(vec().set(0,1,0),-PI/2)
  private readonly dir=vec()
  private readonly reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null
  private gather=1
  private elapsed=0
  private n=0
  constructor(root:T.Group){
    this.caught.visible=this.ink.visible=this.brand.visible=false
    this.brand.name='灰芒 · 小剑符';this.caught.name='纸符 · 敛回'
    this.ink.name='纸符 · 回锋';this.ink.frustumCulled=false;this.ink.renderOrder=4
    root.add(this.brand,this.caught,this.ink)
  }
  catch(){
    this.anchor.copy(this.brand.position);this.gather=0
    this.arrival.copy(this.brand.quaternion)
    this.caught.quaternion.copy(this.arrival)
  }
  private trail(p:T.Vector3,dt:number){
    const gap=this.elapsed-this.stamps[1]
    if(this.n&&p.distanceToSquared(this.history[0])>1.7**2||dt>.1)this.n=0
    if(this.n<2||gap>.009){
      this.n=Math.min(this.n+1,count)
      for(let i=this.n-1;i>0;i--){
        this.history[i].copy(this.history[i-1]);this.stamps[i]=this.stamps[i-1]
      }
    }
    this.history[0].copy(p);this.stamps[0]=this.elapsed
  }
  update(dt:number,t:number,active:boolean,palm?:T.Object3D){
    this.clock.tick.value=t;this.elapsed+=dt;this.gather+=dt
    this.caught.visible=!!palm&&this.gather<.278&&active
    if(!active){
      this.n=0;this.ink.visible=false;this.gather=1;return
    }
    if(this.caught.visible&&palm){
      palm.localToWorld(this.hand.set(-.036,-.064,0))
      const u=this.gather/.278,s=T.MathUtils.smoothstep(u,0,1)
      this.caught.position.lerpVectors(this.anchor,this.hand,s)
      this.caught.position.y+=.134*sin(PI*u)
      // Preserve the flipping page's true attitude at interception. It lies
      // along the palm only near the end, not at the first successful F.
      palm.getWorldQuaternion(this.take).multiply(this.flat)
      this.caught.quaternion.slerpQuaternions(this.arrival,this.take,T.MathUtils.smoothstep(u,.21,1))
      this.caught.scale.setScalar(1-.981*T.MathUtils.smoothstep(u,.31,1))
    }
    if(this.brand.visible)this.trail(this.brand.position,dt)
    else if(this.caught.visible)this.trail(this.caught.position,dt)
    const life=this.reduced?.matches?.116:.229
    while(this.n&&this.elapsed-this.stamps[this.n-1]>life)this.n--
    const g=this.ink.geometry
    this.ink.visible=this.n>1&&this.history[this.n-1].distanceToSquared(this.history[0])>.023
    if(!this.ink.visible){g.setDrawRange(0,0);return}
    const p=g.getAttribute('position'),flow=g.getAttribute('tangent'),address=g.getAttribute('address')
    for(let i=0;i<this.n;i++){
      const a=this.history[i],u=(this.elapsed-this.stamps[i])/life
      this.dir.subVectors(this.history[Math.max(0,i-1)],this.history[Math.min(this.n-1,i+1)]).normalize()
      for(let s=0;s<2;s++){
        const j=i*2+s
        p.setXYZ(j,a.x,a.y,a.z)
        flow.setXYZ(j,this.dir.x,this.dir.y,this.dir.z)
        address.setXY(j,s?1:-1,u)
      }
    }
    p.needsUpdate=flow.needsUpdate=address.needsUpdate=true;g.setDrawRange(0,(this.n-1)*6)
  }
}

/** The grouping is intentional: exactly three local items. Edges, bindings
 * and folded paper are visible detail, never extra pickups or gear. */
export function buildRemnants(center:T.Vector3){
  const bundle=new T.Group()
  bundle.name='金罩符、黑令牌、秦氏族谱'
  bundle.position.copy(center);bundle.position.y+=.018
  const token=new T.Group(),paper=new T.Group(),book=new T.Group()
  token.name='黑令牌';paper.name='金罩符';book.name='秦氏族谱';bundle.add(token,paper,book)
  const box=new T.BoxGeometry(1,1,1)
  const metal=new T.MeshStandardMaterial({color:0x9d6b2e,roughness:.39,metalness:.33})
  const jade=new T.MeshStandardMaterial({color:0x1a2026,roughness:.44,metalness:.09})
  const page=new T.MeshStandardMaterial({color:0xd2b78b,roughness:.79})
  const red=new T.MeshStandardMaterial({color:0x763916,roughness:.88})
  const linen=new T.MeshStandardMaterial({color:0x2e4757,roughness:.83})
  function lay(parent:T.Group,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number){
    const item=new T.Mesh(box,m);item.position.set(x,y,z);item.scale.set(w,h,d)
    item.castShadow=item.receiveShadow=true;parent.add(item)
    return item
  }
  const plaque=new T.Mesh(new T.CylinderGeometry(.112,.121,.034,8),jade)
  plaque.scale.z=1.61;plaque.position.y=.021;plaque.rotation.y=.297;plaque.castShadow=true;token.add(plaque)
  const border=new T.Mesh(new T.TorusGeometry(.083,.007,5,16),metal)
  border.position.y=.039;border.rotation.set(-PI*.5,0,.297);border.scale.y=1.537;token.add(border)
  lay(token,metal,0,.041,0,.012,.011,.167).rotation.y=.297
  lay(token,metal,-.005,.041,-.025,.083,.011,.012).rotation.y=.297
  token.position.set(.01,0,-.102)
  book.position.set(-.222,.013,.26);book.rotation.y=-.219
  lay(book,page,0,.023,0,.238,.053,.356)
  lay(book,linen,0,.054,0,.254,.012,.373)
  lay(book,linen,0,-.009,0,.254,.011,.373)
  lay(book,linen,-.12,.021,0,.023,.067,.378)
  lay(book,page,.074,.062,-.062,.063,.003,.174)
  for(let j=-1;j<=1;j++)lay(book,metal,-.1,.063,.111*j,.049,.005,.008)
  paper.position.set(.289,.015,-.308);paper.rotation.y=-.866
  lay(paper,page,0,.006,0,.156,.009,.319)
  lay(paper,red,0,.011,0,.012,.005,.181)
  lay(paper,red,0,.014,-.031,.093,.005,.011)
  lay(paper,red,0,.014,.094,.053,.005,.038)
  const curl=new T.Mesh(new T.CylinderGeometry(.026,.026,.157,11,1,true),page)
  curl.position.set(0,.031,-.15);curl.rotation.z=PI/2;paper.add(curl)
  return bundle
}
