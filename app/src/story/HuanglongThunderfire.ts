import * as T from 'three'

// The thunderfire only lives inside the silver chamber. It isn't a player
// skill, uses no thunder charges and must be hidden before leaving this shot.
const stop=.27
const {sin,cos,PI}=Math
type V=[number,number,number]
const vertex=/* glsl */`
uniform float phase;
attribute vec4 stroke;
attribute vec3 travel;
varying vec4 ink;
varying float distanceZ;
void main(){
  vec3 p=position;
  float t=stroke.y;
  float seed=stroke.z;
  float wave=phase*2.47 + seed;
  #ifdef VOLT
    vec4 eye=modelViewMatrix*vec4(p,1.);
    vec3 dir=mat3(modelViewMatrix)*travel;
    vec2 path=dir.xy*(-eye.z)+dir.z*eye.xy;
    vec2 side=vec2(-path.y,path.x)*inversesqrt(max(dot(path,path),1.e-10));
    float q=t*(1.-t);
    float twist=sin(phase*4.1+27.*t+seed)+.53*cos(phase*6.-71.*t);
    float w=max(stroke.w,-.0064*eye.z);
    eye.xy+=side*(stroke.x*w+.098*q*twist);
    gl_Position=projectionMatrix*eye;
  #else
    float roll=.49*sin(wave-t*7.1)+.33*sin(.72*wave-t*11.);
    p+=travel*(roll*t);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  #endif
  ink=stroke;
  distanceZ=p.z;
}`
const fragment=/* glsl */`
uniform float phase;
uniform float fade;
varying vec4 ink;
varying float distanceZ;
void main(){
  // The white seal takes the near tongues first, then clears the thunder
  // at the far wall. The mesh itself disappears on the .27 s boundary.
  float z=clamp((distanceZ-14.85)/8.55,0.,1.);
  float amount=1.-smoothstep(z*.72,z*.72+.28,fade);
  float x=ink.x;
  float y=ink.y;
  float h=ink.z;
  float a=abs(x);
  #ifdef VOLT
    float edge=1.-smoothstep(.01,1.,a);
    float core=1.-smoothstep(.035,.265,a);
    float tip=(.14+.86*smoothstep(.0,.10,y))*(1.-smoothstep(.76,1.,y));
    float lit=sin(h+1.87*phase+sin(h+phase)*.67);
    float breath=.15+.85*smoothstep(-.23,.92,lit);
    float run=1.-smoothstep(.0,.27,abs(fract(.38*phase+.16*h-.66*y)-.5));
    vec3 col=vec3(.12,.38,1.)*edge*edge*.56 + vec3(.89,1.28,1.62)*core*(1.+run*.9);
    gl_FragColor=vec4(col,amount*breath*tip*min(1.,ink.w*15.));
  #else
    float q=h+phase*3.-y*9.;
    float border=.78+.12*sin(q+3.*x)+.065*sin(q*2.3-2.*x);
    float tongue=1.-smoothstep(border-.28,border+.11,a);
    float flame=1.-smoothstep(.52,.98,y+.089*sin(x*8.+q)+.06*cos(x*4.-q));
    float tear=smoothstep(.12,.28,abs(x+.29*sin(q*.76))+.39*(1.-y));
    float base=smoothstep(.00,.13,y);
    float rough=.5+.5*sin(.56*q+4.*x);
    float hot=(1.-a*.76)*(1.-y*.8)+.13*rough;
    vec3 col=mix(vec3(.48,.026,.032),vec3(1.62,.19,.026),smoothstep(.08,.56,hot));
    col=mix(col,vec3(2.05,.88,.21),smoothstep(.49,.97,hot));
    float lip=1.-smoothstep(.0,.12,abs(a-border+.20));
    col+=vec3(.71,.23,.037)*lip;
    float alpha=ink.w*amount*base*flame*tongue*(.24+.76*tear)*(.83+.17*rough);
    gl_FragColor=vec4(col,alpha);
  #endif
}`

// Each stroke is a strip, never a quad over the camera. Duplicated centre
// points for the bolts let the shader extrude a thin core in camera space.
class Strips {
  private readonly pos:number[]=[]
  private readonly ink:number[]=[]
  private readonly dir:number[]=[]
  private readonly ix:number[]=[]
  pair(p:V,d:V,r:V,t:number,seed:number,density:number){
    const k=this.pos.length/3
    for(const sign of [-1,1]){
      this.pos.push(p[0]+d[0]*sign,p[1]+d[1]*sign,p[2]+d[2]*sign)
      this.ink.push(sign,t,seed,density)
      this.dir.push(...r)
    }
    if(t>0)this.ix.push(k-2,k-1,k,k-1,k+1,k)
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('stroke',new T.Float32BufferAttribute(this.ink,4))
    g.setAttribute('travel',new T.Float32BufferAttribute(this.dir,3))
    g.setIndex(this.ix)
    g.computeBoundingSphere()
    g.boundingSphere!.radius+=.37
    return g
  }
}

function chamber(compact:boolean){
  let seed=734
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  const fire=new Strips(),light=new Strips()
  function flame(x:number,z:number,h:number,w:number,y:number,density:number){
    const a=random()*PI*.64-PI*.32
    const u=random()*2*PI
    const lean=random()*.36-.18
    const n=compact?8:12
    const sway:V=[.24,.16,.092*cos(a)]
    for(let i=0;i<=n;i++){
      const t=i/n
      const lift=t*h
      const fold=a+.54*sin(u+4.6*t)
      const radius=w*(1.-.92*t)*(.96+.24*sin(5.1*t+u))
      const center:V=[x+t*(lean+.16*sin(8.1*t+u)),y+lift,z+.11*sin(u+3.1*t)]
      fire.pair(center,[radius*cos(fold),0,radius*sin(fold)],sway,t,u,density)
    }
  }
  // Back to front, staggered crests with a break above the centreline.
  const rows=compact?5:7
  for(let r=0;r<rows;r++){
    const f=r/(rows-1)
    const count=compact?7:10
    for(let i=0;i<count;i++){
      const x=(i/(count-1)-.5)*6.57+(random()-.5)*.24
      const z=22.69-f*6.88+(random()-.5)*.23
      const outer=Math.min(1,Math.abs(x)*.46)
      const h=(1.34+1.58*random())*(.77+.38*outer)*(1.-.23*f)
      flame(x,z,h,.31+.30*random(),24.06+.14*random(),.51+.32*random())
      if(!compact&&(i+2*r)%3===1)flame(x+.09,z-.08,h*.76,.18,24.10,.75)
      if((i+r)%2===0){
        flame(x,z,.39+.28*random(),.049+.033*random(),24.49+h*.51,.79)
      }
    }
  }
  // Cold forked discharges seam the hot pockets. Deliberately vary
  // endpoints rather than wrapping the space in another regular net.
  const zero:V=[0,0,0]
  function bolt(start:V,end:V,n:number,radius:number,amp:number){
    const pts:V[]=[]
    const offset=random()*2*PI
    for(let i=0;i<=n;i++){
      const t=i/n,band=amp*sin(t*PI)
      const p=start.map((x,k)=>x+(end[k]-x)*t+band*((random()-.5)*1.37+.46*sin(offset+11*t+k*2))) as V
      pts.push(p)
    }
    pts.forEach((p,i)=>{
      const b=pts[Math.min(n,i+1)],a=pts[Math.max(0,i-1)],t=i/n
      light.pair(p,zero,[b[0]-a[0],b[1]-a[1],b[2]-a[2]],t,offset,radius*(1.-t*.52))
    })
    return pts
  }
  const laterals=compact?6:10
  for(let i=0;i<laterals;i++){
    const f=i/(laterals-1)
    const z=15.49+6.91*f
    const side=i%2===0?-1:1
    const top:V=[side*(.86+random()*2.88),27.61+random()*1.26,z]
    const foot:V=[side*(.45+random()*2.28),24.52+random()*.73,z+.43]
    const main=bolt(top,foot,compact?14:23,.089,.32)
    for(const t of [.27,.60]){
      const p=main[Math.round(t*(main.length-1))]
      bolt(p,[p[0]*.6-side*.61,p[1]-.35-.67*random(),z+.23],compact?7:11,.047,.159)
    }
    if(i%2===0)bolt([-.78-side*.7,26.88,z],[1.81,26.16+random(),z+.44],compact?13:19,.062,.195)
  }
  return [fire.geometry(),light.geometry()]
}

export class HuanglongThunderfire {
  readonly root=new T.Group()
  private readonly phase={value:0}
  private readonly fade={value:0}
  private readonly meshes:T.Mesh<T.BufferGeometry,T.ShaderMaterial>[]=[]
  private clear=false
  private disposed=false
  constructor(parent:T.Object3D,private readonly reduced:boolean,compact:boolean){
    this.root.name='罩中雷火'
    this.root.visible=false
    chamber(compact).forEach((geometry,i)=>{
      const m=new T.ShaderMaterial({
        name:i?'霜电 · 斜落':'铜焰 · 重峰',
        vertexShader:vertex,fragmentShader:fragment,defines:i?{VOLT:1}:{},
        uniforms:{phase:this.phase,fade:this.fade},
        transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,
        forceSinglePass:true,toneMapped:false,blending:i?T.AdditiveBlending:T.NormalBlending,
      })
      const mesh=new T.Mesh(geometry,m)
      mesh.name=m.name
      // The silver walls (order 12) must veil the two interior effects.
      mesh.renderOrder=9+i
      this.meshes.push(mesh)
      this.root.add(mesh)
    })
    parent.add(this.root)
  }
  get active(){return !this.disposed&&this.root.visible}
  get extinguished(){return !this.disposed&&this.clear}
  update(age:number,clock:number){
    if(this.disposed)return
    const valid=Number.isFinite(age)&&Number.isFinite(clock)
    this.clear=valid&&age>=stop
    this.root.visible=valid&&!this.clear
    if(!this.root.visible)return
    this.phase.value=this.reduced?1.29:clock
    this.fade.value=Math.max(0,age/stop)
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true
    this.root.visible=false
    this.root.removeFromParent()
    for(const mesh of this.meshes){
      mesh.geometry.dispose();mesh.material.dispose()
    }
    this.meshes.length=0
    this.root.clear()
  }
}
