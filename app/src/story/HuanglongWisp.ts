import * as T from 'three'
import type {CapturedWisp} from './HuanglongWispCapture'

// A small brush-shaped spirit caught in light. Its contour, the light and
// the smoke are independent of the brief observation of the two objects.
type Point=[number,number,number,number]
const {sin,cos,PI}=Math
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const turn=2*PI
const spirit=[-.15,25.23,20.40] as const

function contour(compact:boolean){
  const pos:number[]=[],normal:number[]=[],stamp:number[]=[],idx:number[]=[]
  function brush(points:Point[],start:number,span:number,kind:number,density:number,flatten=1){
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>v(x,y,z)))
    const side=compact?7:10
    const n=Math.ceil(density*(compact?.64:1))
    const row=pos.length/3
    for(let i=0;i<=n;i++){
      const t=i/n,q=(points.length-1)*t,k=Math.min(points.length-2,Math.floor(q))
      const r=T.MathUtils.lerp(points[k][3],points[k+1][3],q-k)
      const p=curve.getPoint(t),a=curve.getTangent(t)
      const b=v(-a.y,a.x,0).normalize(),c=v().crossVectors(a,b).normalize()
      for(let j=0;j<=side;j++){
        const f=j/side,u=cos(turn*f),w=sin(turn*f)
        const nrm=b.clone().multiplyScalar(u).addScaledVector(c,w/flatten).normalize()
        const pt=p.clone().addScaledVector(b,r*u).addScaledVector(c,r*flatten*w)
        pos.push(pt.x,pt.y,pt.z)
        normal.push(nrm.x,nrm.y,nrm.z)
        stamp.push(start+span*t,f,kind)
        if(i&&j){
          const h=row+i*(side+1)+j,l=h-side-1
          idx.push(l-1,l,h-1,l,h,h-1)
        }
      }
    }
  }
  // One continuous silhouette, the wider bend supporting the head and
  // the tail returning in a much finer hook. Coordinates are in metres.
  brush([
    [-.111,-.190,.012,.0003],[-.055,-.216,-.005,.008],
    [.080,-.171,-.038,.015],[.111,-.108,-.048,.024],
    [.038,-.058,-.034,.032],[-.079,-.032,.045,.029],
    [-.106,.027,.055,.034],[-.019,.086,.021,.033],
    [.055,.115,-.025,.026],[.098,.175,-.044,.026],
    [.041,.199,-.057,.038],[-.026,.175,-.065,.035],
    [-.067,.145,-.053,.013],[-.074,.144,-.052,.0003],
  ],0,1,0,68,.87)
  // A cool, pale dry-brush ridge along the outside of the lower coil.
  brush([
    [-.026,-.211,-.011,.0002],[.080,-.164,-.050,.0031],
    [.118,-.119,-.068,.0042],[.079,-.075,-.059,.0040],
    [.015,-.061,-.057,.0002],
  ],.09,.26,1,18)
  // Two separated sweeps, not a crown or a human face.
  for(const side of [-1,1])brush([
    [.017,.179,-.058,.0002],[.045,.207,-.050+side*.017,.011],
    [.092,.227,-.054+side*.030,.007],[.120,.251,-.042+side*.062,.0002],
  ],.78,.19,2,16,.61)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('brush',new T.Float32BufferAttribute(stamp,3))
  g.setIndex(idx)
  g.boundingSphere=new T.Sphere(v(),.43)
  return g
}

const inkVertex=/* glsl */`
attribute vec3 brush;
uniform float age;
uniform float phase;
varying vec3 stroke;
varying float rim;
void main(){
  float t=brush.x;
  float breakUp=smoothstep(.455,1.14,age);
  vec3 p=position;
  float amount=.008*(1.-t)+.025*breakUp;
  p.x+=amount*sin(phase*3.+11.*t);
  p.z+=amount*cos(phase*2.6+9.*t);
  p.y+=breakUp*(.064+.063*t)+.004*sin(phase*2.);
  vec4 eye=modelViewMatrix*vec4(p,1.);
  rim=clamp(dot(normalize(normalMatrix*normal),normalize(-eye.xyz)),0.,1.);
  stroke=brush;
  gl_Position=projectionMatrix*eye;
}`

const inkFragment=/* glsl */`
uniform float age;
varying vec3 stroke;
varying float rim;
void main(){
  // The tail goes to wash first, with an irregular capillary edge.
  float x=stroke.x,y=stroke.y;
  float tooth=.055*sin(13.*x+6.283*y)*sin(51.*x-12.566*y);
  float cut=1.26*smoothstep(.46,1.14,age)-x+tooth;
  float alpha=1.-smoothstep(.0,.19,cut);
  float edge=1.-smoothstep(.0,.18,abs(cut-.009));
  float wet=pow(1.-rim,2.);
  float sliver=1.-smoothstep(.03,.12,abs(sin(6.283*y+5.*x)));
  float grit=.5+.5*cos(72.*x+8.*sin(6.283*y));
  vec3 pigment=mix(vec3(.002,.019,.025),vec3(.013,.26,.25),.18+.82*wet);
  pigment+=vec3(.16,.53,.52)*pow(wet,2.)+vec3(.035,.089,.070)*grit*sliver;
  if(stroke.z>.5)pigment=mix(vec3(.055,.46,.41),vec3(.67,.91,.68),wet);
  pigment+=edge*vec3(.16,.31,.25)*smoothstep(.45,.53,age);
  gl_FragColor=vec4(pigment,alpha);
}`

// Parameter strips; all geometry is allocated at construction, never in
// the update loop. The shaders place the strips in world space, not a HUD.
function ribbons(count:number,sections:number,radius:number){
  const pos:number[]=[],idx:number[]=[]
  for(let k=0;k<count;k++){
    for(let j=0;j<=sections;j++){
      const at=pos.length/3,t=j/sections
      pos.push(t,-1,k,t,1,k)
      if(j)idx.push(at-2,at-1,at,at-1,at+1,at)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(idx)
  g.boundingSphere=new T.Sphere(v(),radius)
  return g
}
const common=/* glsl */`
uniform float phase;
uniform float age;
uniform float scan;
uniform float motion, joined;
varying vec3 ink;
const float TAU=6.2831853;
`
const goldVertex=common+/* glsl */`
void main(){
  float u=position.x, v=position.y, i=position.z;
  float salt=fract(.16+.61803399*i);
  float lean=sin(phase*1.95+i);
  float time=smoothstep(.00,.92,age);
  float drift=motion*.62*time;
  float a=TAU*salt+2.33*u+drift;
  float w=sin(3.14159265*u);
  float r=.176+.117*salt+.018*sin(11.*u+i*2.)+.028*time;
  float arcWidth=(.021+.047*salt)*(.3+.7*w);
  vec3 p=vec3(r*cos(a),.217*sin(a+.39)+.027*lean,.107*sin(1.39*a));
  p.z+=.084*cos(i*2.51);
  p.x+=.025*sin(7.*a+i)+.018*lean;
  // Tapered strokes in two senses, but never a closed cage.
  if(mod(i,2.)>.3)p.x=-p.x;
  p.xy+=v*arcWidth*vec2(cos(a)*(mod(i,2.)>.3?-1.:1.),sin(a+.39));
  p.y+=time*.104*salt;
  float drawIn=1.-.52*smoothstep(.04,.327,age);
  float spark=smoothstep(.31,.416,age)*(1.-smoothstep(.44,.61,age));
  p*=mix(1.,drawIn+.82*spark,joined);
  ink=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const goldFragment=common+/* glsl */`
void main(){
  float u=ink.x,a=abs(ink.y),i=ink.z;
  float cone=max(.0,sin(3.14159265*u));
  float tint=.53+.47*cos(phase*3.+i);
  float line=1.-smoothstep(.045,.165,a);
  float fog=pow(1.-min(1.,a),3.);
  float glint=1.-smoothstep(0.,.23,abs(u-(.28+.52*tint)));
  float alpha=cone*(.66+.34*tint)*(1.-smoothstep(.36,1.09,age));
  vec3 c=vec3(1.63,.68,.087)*(.51*fog+line*(.66+.83*glint));
  c+=vec3(.53,.44,.24)*line*glint;
  float release=smoothstep(.30,.385,age)*(1.-smoothstep(.395,.61,age));
  float fade=1.-smoothstep(.46,.85,age);
  c+=joined*release*vec3(.57,.52,.34)*line;
  gl_FragColor=vec4(c,alpha*mix(1.,fade,joined));
}`

const smokeVertex=common+/* glsl */`
void main(){
  float u=position.x,v=position.y,i=position.z;
  float k=fract(.726*i+.075);
  float since=clamp((age-.46)/1.72,0.,1.);
  float spin=phase*.43+i*1.48;
  float scale=.53+.47*motion;
  float up=smoothstep(.0,1.,since);
  float w=(.062+.058*k+.061*up)*(.41+.59*sin(3.14159265*u));
  float b=u*6.89+i*.43-2.1*since*motion;
  vec3 p=vec3(
    (.087+.047*up)*sin(b)+(.046+.061*up)*sin(spin)+.12*up,
    -.166+u*(.32+.19*since)+.052*cos(i*2.)+scale*since*.547,
    .076*cos(b+.43*i)+.07*cos(spin));
  p.x+=.028*sin(u*11.+1.6*spin+since);
  // Expand in view plane around a world-space spine. The jade wash curls
  // upward; it neither sticks to the screen nor rotates the camera.
  vec4 eye=modelViewMatrix*vec4(p,1.);
  eye.xy+=vec2(w,.017*sin(4.*u+i))*v;
  gl_Position=projectionMatrix*eye;
  ink=position;
}`

const smokeFragment=common+/* glsl */`
void main(){
  float u=ink.x,v=ink.y,i=ink.z;
  float brush=sin(18.*u+i+v*3.-phase*2.);
  float grain=sin(12.*u+v*4.+phase*2.+3.*i);
  float edge=abs(v+.09*brush);
  float ribbon=1.-smoothstep(.0,.25,abs(v-.37*grain));
  float opacity=(.17+.11*ribbon+.063*brush)*(1.-smoothstep(.19,.98,edge));
  opacity*=smoothstep(.0,.17,u)*(1.-smoothstep(.65,1.,u));
  opacity*=smoothstep(.46,.84,age)*(1.-smoothstep(1.11,2.18,age));
  vec3 c=mix(vec3(.014,.143,.146),vec3(.36,.66,.61),clamp(.16+.62*u+.20*grain+.16*ribbon,0.,1.));
  gl_FragColor=vec4(c,opacity);
}`

// The entire K cue is a local draught around the held pair. No radial
// survey, item labels, ownership, identities or target positions are read.
const windVertex=common+/* glsl */`
void main(){
  float u=position.x,v=position.y,i=position.z;
  float advance=clamp(scan/1.10,0.,1.);
  float trail=(1.-u)*(.298-.035*i);
  float a=TAU*(.093+mix(.21+.246*i,advance,motion)-trail+.018*i);
  float w=(.018-.0024*i)*(.39+.61*sin(3.14159265*u));
  vec3 p=vec3(
    (.309+.016*i)*cos(a),
    .046*sin(a*2.+.51*i)+.029*(i-1.),
    (.232+.016*i)*sin(a));
  p.y+=v*w+.041*p.x;
  p.xz+=vec2(cos(a),sin(a))*.58*v*w;
  ink=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const windFragment=common+/* glsl */`
void main(){
  float u=ink.x,a=abs(ink.y),i=ink.z;
  float start=.28+.72*smoothstep(.00,.125,scan);
  float end=1.-smoothstep(.79,1.10,scan);
  float line=1.-smoothstep(.035,.31,a);
  float veil=pow(1.-min(1.,a),2.);
  float taper=pow(max(.0,sin(3.14159265*u)),.65);
  vec3 c=vec3(.74,.91,.96)*(.74*veil+.83*line);
  gl_FragColor=vec4(c,start*end*taper*(1.-.18*i));
}`

type Draw=T.Mesh<T.BufferGeometry,T.ShaderMaterial>
export class HuanglongWisp {
  readonly root=new T.Group()
  private readonly body:Draw
  private readonly rays:Draw
  private readonly wash:Draw
  private readonly draught:Draw
  private readonly netCore?:T.Mesh<T.IcosahedronGeometry,T.MeshBasicMaterial>
  private readonly uniforms={
    age:{value:0},scan:{value:0},phase:{value:0},motion:{value:1},joined:{value:0}
  }
  private gone=false
  private disposed=false
  constructor(parent:T.Object3D,private readonly reduced:boolean,compact:boolean,private readonly capture?:CapturedWisp){
    this.root.name='金芒 · 青烟'
    this.root.visible=false
    this.uniforms.motion.value=reduced?0:1
    const make=(name:string,g:T.BufferGeometry,vs:string,fs:string,order:number,additive=false):Draw=>{
      const m=new T.ShaderMaterial({
        name,vertexShader:vs,fragmentShader:fs,uniforms:this.uniforms,
        transparent:true,depthTest:true,depthWrite:false,
        side:order===16?T.FrontSide:T.DoubleSide,forceSinglePass:true,toneMapped:false,
        blending:additive?T.AdditiveBlending:T.NormalBlending,
      })
      const draw=new T.Mesh(g,m)
      draw.name=name
      draw.visible=false
      draw.renderOrder=order
      draw.position.set(...spirit)
      if(capture&&g.boundingSphere&&order<18)draw.position.copy(capture.position)
      this.root.add(draw)
      return draw
    }
    this.rays=make('金芒',ribbons(compact?6:9,compact?23:38,.62),goldVertex,goldFragment,15,true)
    this.body=make('墨青灵迹',contour(compact),inkVertex,inkFragment,16)
    this.wash=make('青烟',ribbons(compact?6:9,compact?20:33,1.11),smokeVertex,smokeFragment,17)
    this.draught=make('一缕清风',ribbons(3,compact?22:32,.47),windVertex,windFragment,18,true)
    if(capture){
      this.uniforms.joined.value=1
      const skin=new T.MeshBasicMaterial({color:0x322645,toneMapped:false,transparent:true})
      const core=new T.Mesh(new T.IcosahedronGeometry(1,1),skin)
      core.name='接前一帧 · 同一缕被困元婴';core.renderOrder=16
      core.position.copy(capture.position);core.quaternion.copy(capture.rotation);core.scale.copy(capture.scale)
      core.visible=false;this.netCore=core;this.root.add(core)
    }
    parent.add(this.root)
  }
  get lit(){return !this.disposed&&this.rays.visible&&(this.body.visible||this.netCore?.visible===true)&&!this.wash.visible}
  get smoke(){return !this.disposed&&this.wash.visible}
  get clear(){return !this.disposed&&this.gone}
  get ripple(){return !this.disposed&&this.draught.visible}
  update(age:number,scan:number,center:T.Vector3,clock:number){
    if(this.disposed)return
    const tick=Number.isFinite(clock)
    const alive=tick&&Number.isFinite(age)&&age>=0
    const held=tick&&Number.isFinite(scan)&&scan>=0&&scan<1.10&&
      Number.isFinite(center.x)&&Number.isFinite(center.y)&&Number.isFinite(center.z)
    this.gone=alive&&age>=2.18
    this.rays.visible=alive&&age<(this.capture ? .85:1.14)
    this.body.visible=this.rays.visible&&!this.capture
    if(this.netCore&&this.capture){
      this.netCore.visible=alive&&age<.62
      const drawIn=T.MathUtils.smootherstep(age,.10,.36)
      this.netCore.scale.copy(this.capture.scale).multiplyScalar(1-.41*drawIn)
      this.netCore.material.opacity=1-T.MathUtils.smootherstep(age,.39,.62)
    }
    this.wash.visible=alive&&age>=.46&&!this.gone
    this.draught.visible=held
    this.root.visible=this.rays.visible||this.wash.visible||held
    if(!this.root.visible)return
    if(held)this.draught.position.copy(center)
    this.uniforms.phase.value=this.reduced?1.75:clock
    this.uniforms.age.value=alive?Math.min(age,2.18):0
    this.uniforms.scan.value=held?scan:0
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true
    for(const draw of [this.rays,this.body,this.wash,this.draught]){
      draw.visible=false
      draw.geometry.dispose()
      draw.material.dispose()
    }
    if(this.netCore){this.netCore.visible=false;this.netCore.geometry.dispose();this.netCore.material.dispose()}
    this.root.visible=false
    this.root.removeFromParent()
    this.root.clear()
  }
}
