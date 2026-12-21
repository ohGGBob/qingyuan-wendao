import {
 BufferAttribute,BufferGeometry,Color,DoubleSide,DynamicDrawUsage,Group,Mesh,
 PlaneGeometry,ShaderMaterial,Vector3
} from 'three'

const {sin,cos,PI,sqrt}=Math, TAU=2*PI
const sat=(n:number)=>Math.max(0,Math.min(1,n))
const ease=(n:number)=>{n=sat(n);return n*n*(3-2*n)}
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const up=v(0,1,0)
const glass={depthWrite:false,transparent:true,toneMapped:false,side:DoubleSide,forceSinglePass:true}
const sheet=`varying vec2 st;
 void main(){
  st=uv*2.-1.;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`

// A six-fold cut crystal. Branches split *during* the opening, concentrate
// on real impact, then fold back to the hand. Not a camera-space overlay.
export function iceFlower(){
 const m=new Mesh(new PlaneGeometry(1.62,1.62),new ShaderMaterial({
  ...glass,vertexShader:sheet,uniforms:{t:{value:0},open:{value:0},hit:{value:0}},
  fragmentShader:`varying vec2 st;uniform float t,open,hit;
   float ink(float x,float w){
    float aa=max(.004,.65*fwidth(x));
    return 1.-smoothstep(w-aa,w+aa,abs(x));
   }
   void main(){
    vec2 p=st/(.6+.4*open);
    float r=length(p),a=atan(p.y,p.x+.00001)-.29*(1.-open);
    float th=abs(mod(a+.523599,1.047198)-.523599);
    vec2 q=r*vec2(cos(th),sin(th));
    float x=q.x, y=q.y;
    float tip=.715+.075*hit;
    float edge=max(y-.335*min(x,tip-x),max(.045-x,x-tip));
    float tip2=.42+.16*open,dx=r*cos(.523599-th),dy=r*sin(.523599-th);
    float inner=dy-.39*min(dx-.11,tip2-dx);
    float panel=1.-smoothstep(-.003,.009,min(edge,inner));
    float script=ink(edge,.009)+ink(inner,.006)*open;
    float vein=ink(y,.006)*(1.-smoothstep(tip-.05,tip,x));
    for(int j=0;j<3;j++){
     float b=x-.205-.113*float(j);
     float d=y-b*1.03;
     vein+=ink(d,.009)*smoothstep(-.02,.0,b)*(1.-smoothstep(.041+.147*open-.032*float(j),.21-.032*float(j),b));
    }
    float spark=pow(max(0.,cos(6.*a)),30.)*exp(-28.*abs(.81-r));
    float core=1.-smoothstep(.043,.119+.077*hit,r);
    float ray=pow(.5+.5*cos(6.*a),7.)*(1.-smoothstep(.28,.93,r));
    float facet=step(.42,y/max(.003,.335*min(x,tip-x)));
    float sheen=.5+.5*cos(11.*r-5.*t+sin(a*6.));
    vec3 c=mix(vec3(.004,.082,.36),vec3(.048,.51,.95),.18+.52*facet+.27*sheen);
    c=mix(c,vec3(.79,1.,1.),clamp(script+.7*vein+core+spark+.46*hit,0.,1.));
    float alpha=clamp(.84*panel+script+vein+core+.65*spark+.32*ray+.4*exp(-5.*r),0.,1.);
    gl_FragColor=vec4(c,alpha*open);
    #include <colorspace_fragment>
   }`
 }))
 m.renderOrder=6
 m.name='乾蓝 · 六棱冰花'
 return m
}

// World-space ribbons: all filaments of a layer share one buffer and one
// material. Extrusion is transverse to their *projected* tangent, so a
// thin arc stays readable when viewed from the side as well as head-on.
class Threads extends Mesh<BufferGeometry,ShaderMaterial>{
 private readonly points:BufferAttribute
 private readonly tangents:BufferAttribute
 private readonly widths:BufferAttribute
 private readonly shades:BufferAttribute
 private readonly d=v()
 private readonly tint=new Color()
 constructor(count:number,readonly steps:number,dark:number,bright:number){
  const g=new BufferGeometry(),size=count*(steps+1)*2
  const attr=(name:string,dim:number)=>{
   const a=new BufferAttribute(new Float32Array(size*dim),dim)
   g.setAttribute(name,a);a.setUsage(DynamicDrawUsage);return a
  }
  const pos=attr('position',3),dir=attr('course',3),uv=attr('uv',2),width=attr('breadth',1),shade=attr('colour',3)
  const indices:number[]=[]
  for(let i=0;i<count;i++)for(let j=0;j<=steps;j++){
   const k=2*(i*(steps+1)+j)
   uv.setXY(k,j/steps,-1);uv.setXY(k+1,j/steps,1)
   if(j<steps)indices.push(k,k+1,k+2,k+1,k+3,k+2)
  }
  g.setIndex(indices)
  super(g,new ShaderMaterial({...glass,
   uniforms:{fade:{value:1},deep:{value:new Color(dark)},bright:{value:new Color(bright)}},
   vertexShader:`attribute vec3 course,colour;attribute float breadth;varying vec2 st;varying vec3 tint;
    void main(){
     vec4 p=modelViewMatrix*vec4(position,1.);
     vec2 h=(modelViewMatrix*vec4(course,0.)).xy;
     p.xy+=vec2(-h.y,h.x)/max(.000001,length(h))*breadth*uv.y;
     st=uv;tint=colour;
     gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`varying vec2 st;varying vec3 tint;uniform float fade;
    void main(){
     float d=abs(st.y);
     float spine=1.-smoothstep(.02,.30,d);
     float soft=1.-smoothstep(.17,1.,d);
     float alpha=(.69*soft+.31*spine)*smoothstep(.0,.18,st.x)*(1.-smoothstep(.91,1.,st.x));
     gl_FragColor=vec4(mix(tint,vec3(.89,1.,1.),.67*spine),alpha*fade);
     #include <colorspace_fragment>
    }`
  }))
  this.points=pos;this.tangents=dir;this.widths=width;this.shades=shade
  this.frustumCulled=false;this.renderOrder=7;this.visible=false
 }
 trace(i:number,j:number,p:Vector3,width:number,mix:number){
  const k=2*(i*(this.steps+1)+j)
  const u=this.material.uniforms
  this.tint.copy(u.deep.value).lerp(u.bright.value,sat(mix))
  for(let n=k;n<=k+1;n++){
   this.points.setXYZ(n,p.x,p.y,p.z)
   this.widths.setX(n,width)
   this.shades.setXYZ(n,this.tint.r,this.tint.g,this.tint.b)
  }
  if(!j)return
  const d=this.d.fromBufferAttribute(this.points,k-2).sub(p)
  this.tangents.setXYZ(k-2,d.x,d.y,d.z)
  this.tangents.setXYZ(k-1,d.x,d.y,d.z)
  if(j===this.steps){
   this.tangents.setXYZ(k,d.x,d.y,d.z)
   this.tangents.setXYZ(k+1,d.x,d.y,d.z)
  }
 }
 show(alpha:number){
  this.visible=alpha>.001
  if(!this.visible)return
  this.material.uniforms.fade.value=alpha
  this.points.needsUpdate=this.tangents.needsUpdate=this.widths.needsUpdate=this.shades.needsUpdate=true
 }
}

function heart(){
 const m=new Mesh(new PlaneGeometry(.64,.78),new ShaderMaterial({
  ...glass,uniforms:{t:{value:0},mixing:{value:0},fade:{value:0}},
  vertexShader:`varying vec2 st;
   void main(){
    st=uv*2.-1.;
    vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
    p.xy+=position.xy;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec2 st;uniform float t,mixing,fade;
   void main(){
    float y=st.y+.33;
    float x=st.x+.146*sin(6.*y-7.*t)*max(0.,y);
    float f=.32*(1.-.71*y+.11*sin(y*13.+9.*t));
    float shell=max(abs(x)-f,abs(y-.29)-.67);
    float halo=exp(-5.*length(vec2(x,y*.77)));
    float body=1.-smoothstep(-.15,.09,shell);
    float s=1.-smoothstep(.0,.29,length(vec2(x,y*.48)));
    vec3 tint=mix(vec3(.015,.24,.99),vec3(.52,.01,.97),mixing);
    vec3 c=mix(tint,vec3(.76,.97,1.),min(1.,1.33*s+.27*halo));
    gl_FragColor=vec4(c,min(1.,1.23*halo+.77*body)*fade);
    #include <colorspace_fragment>
   }`
 }))
 m.name='乾蓝化焰 · 掌中一缕'
 m.visible=false;m.renderOrder=9
 return m
}

export class ColdFlamesArt extends Group{
 readonly flower=iceFlower()
 readonly ember=heart()
 readonly ice=new Threads(18,12,0x138eff,0xabfcff)
 readonly braid=new Threads(4,26,0x148dff,0xc7faff)
 readonly tail=new Threads(3,34,0x7630fb,0xffb4ff)
 readonly spiral=new Threads(9,21,0x5f17ea,0xeb86ff)
 readonly gust=new Threads(22,18,0xe7faff,0xb574ff)
 private readonly point=v()
 private readonly lateral=v()
 constructor(){
  super()
  this.name='冰花回融 · 合焰与白风'
  this.ice.name='冰棱化雪';this.braid.name='霜息与乾蓝合流'
  this.tail.name='两匝紫羽';this.spiral.name='紫焰披身';this.gust.name='白风入焰'
  this.add(this.ice,this.braid,this.tail,this.spiral,this.gust,this.ember)
 }
 reset(){
  this.ember.visible=this.ice.visible=this.braid.visible=this.tail.visible=this.spiral.visible=this.gust.visible=false
 }
 hand(t:number,p:Vector3,fade:number,mix:number){
  this.ember.visible=fade>.001
  this.ember.position.copy(p).y+=.155
  const u=this.ember.material.uniforms
  u.t.value=t;u.mixing.value=mix;u.fade.value=fade
 }
 blossom(t:number,open:number,impact:number){
  const u=this.flower.material.uniforms
  u.t.value=t;u.open.value=open;u.hit.value=impact
 }
 // Sprite and the two fine filaments share the very same tested knots.
 fuse(t:number,amount:number,mouth:Vector3,palm:Vector3,knots:readonly {position:Vector3}[]){
  const lines=this.braid,side=this.lateral.subVectors(palm,mouth).cross(up).normalize()
  for(let j=0;j<=lines.steps;j++){
   const u=j/lines.steps,h=u*(knots.length+1),k=Math.floor(h),s=sin(PI*u)
   const src=k<=0?mouth:k<=knots.length?knots[k-1].position:palm
   const dst=k>=knots.length?palm:knots[k].position
   for(let i=0;i<4;i++){
    const a=t*11+u*10+i*PI*.5,r=(i<2?.056:.111)*s
    const p=this.point.copy(src)
    if(src!==mouth&&src!==palm)p.add(mouth)
    if(dst===palm)p.lerp(palm,h-k)
    else p.lerp(this.lateralPoint.copy(dst).add(mouth),h-k)
    p.addScaledVector(side,r*cos(a)).y+=r*sin(a)
    if(i>1&&u<.15)p.lerp(mouth,(.15-u)*4)
    lines.trace(i,j,p,(i<2?.056:.026)*(.69+.31*cos(17*u-12*t+i)),i<2?.65+.35*cos(a):.02)
   }
  }
  lines.show(ease(amount/.12)*.95)
  this.hand(t,palm,ease(amount/.16),ease((amount-.5)/.5))
 }
 private readonly lateralPoint=v()
 // A fan of curled filaments fans out and evaporates at actual ice contact.
 disperse(age:number,at:Vector3,yaw:number){
  const lines=this.ice,f=sat(age/.49),s=this.lateral.set(cos(yaw),0,sin(yaw))
  for(let i=0;i<18;i++)for(let j=0;j<=lines.steps;j++){
   const u=j/lines.steps,a=TAU*i/18+.78*(1-u)*f+.23*sin(i)
   const r=(.29+.82*ease(f))*(.57+.43*u)*(.68+.33*cos(i*2.7))
   const p=this.point.copy(at).addScaledVector(s,r*cos(a))
   p.y+=r*sin(a)+f*f*.33;p.z+=.17*sin(i*21)*f
   lines.trace(i,j,p,.047*(.21+.79*u),u)
  }
  lines.show(1-ease((f-.14)/.86))
 }
 // Trail samples only the elapsed portion of the very same two-orbit path.
 orbit(point:Vector3,phase:number){
  const lines=this.tail
  for(let i=0;i<3;i++)for(let j=0;j<=lines.steps;j++){
   const u=j/lines.steps,a=Math.max(0,phase-(1-u)*(.24+i*.035))
   const p=birdPath(this.point,point,a)
   p.y+=(i-1)*.052*(1-u)*sin(PI*phase)
   lines.trace(i,j,p,(.013+.017*u)*(i===1?1:.62),u)
  }
  lines.show(ease(phase*13)*ease((1-phase)*8))
 }
 cloak(t:number,feet:Vector3,fade:number,absorbing:boolean){
  const lines=this.spiral
  if(fade>0)for(let i=0;i<9;i++)for(let j=0;j<=lines.steps;j++){
   const u=j/lines.steps,h=(i%3)*.32+u*(1.48+.38*cos(t*3+i))
   const a=t*1.25+i*2.40+u*(2+.64*sin(t*3+i))
   const r=.46+.12*sin(PI*u)+.046*cos(a*3+t*3.1)
   const p=this.point.set(cos(a)*r,.055+h,sin(a)*r).add(feet)
   lines.trace(i,j,p,(.025+.06*(1-u))*(.89+.11*sin(8*u+t)),.26*u+(absorbing?.68:.27)*u)
  }
  lines.show(fade*.85)
 }
 // Incoming white ribbons travel from right to left across the marked lane.
 // Only streams aimed through the moving mantle shrink into its windward
 // surface and turn violet; misses continue past without a burst or bounce.
 wind(t:number,center:Vector3,feet:Vector3,absorb:boolean){
  const lines=this.gust,localX=feet.x-center.x,localZ=feet.z-center.z
  for(let i=0;i<22;i++){
   const z=1.39*sin(i*2.40),y=.18+1.48*((i*13)%23)/23
   const end=1-(z-localZ)**2/.61**2-(y+center.y-feet.y-1.04)**2/1.11**2
   const catches=absorb&&end>0
   const stop=catches?localX+.62*sqrt(end):-1.63
   const phase=(t*(.81+.18*cos(i))+i*.618)%1
   for(let j=0;j<=lines.steps;j++){
    const u=j/lines.steps,w=sat(1.57*phase-.57*(1-u)),amp=catches?1-w:1
    const p=this.point.set(2.08+(stop-2.08)*w,y+.12*cos(6*w+i+t*4)*amp,z+.11*sin(4*w+i+t*3)*amp).add(center)
    lines.trace(i,j,p,(.012+.026*u)*(.85+.15*sin(i))*(catches?1-.62*w:1),catches?ease((w-.54)/.46):0)
   }
  }
  lines.show(.79)
 }
}
export function birdPath(out:Vector3,tip:Vector3,phase:number){
 const angle=4*PI*phase,s=Math.max(0,sin(PI*phase)),r=.23*s**.38
 return out.set(r*cos(angle),.19*s,r*sin(angle)).add(tip)
}
