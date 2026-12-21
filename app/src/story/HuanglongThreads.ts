import * as T from 'three'
import {netRadius,sampleNet} from './HuanglongThunder'
import {HuanglongNetShade,netShadeGather,netShadeBreath} from './HuanglongNetShade'

const {sin,cos,PI,min,max}=Math
const {smootherstep:s,lerp}=T.MathUtils
const vec=()=>new T.Vector3()
const axis=new T.Vector3(0,1,0)
const turn=PI*2
const yaw=-.44
const quill=/* glsl */`
attribute vec4 line;
attribute vec3 flow;
varying vec4 dye;
void main(){
  vec4 eye=modelViewMatrix*vec4(position,1.);
  vec3 dir=mat3(modelViewMatrix)*flow;
  vec2 d=dir.xy*(-eye.z)+dir.z*eye.xy;
  vec2 n=vec2(-d.y,d.x)*inversesqrt(max(1.e-14,dot(d,d)));
  float w=max(abs(line.x)*length(modelViewMatrix[0].xyz),-.00168*eye.z);
  eye.xy+=sign(line.x)*w*n;
  dye=vec4(sign(line.x),line.yzw);
  gl_Position=projectionMatrix*eye;
}`
const carbon=/* glsl */`
varying vec4 dye;
void main(){
  float h=abs(dye.x);
  float edge=smoothstep(.21,.9,h);
  float strand=pow(.5+.5*sin(19.*dye.x+10.*dye.y),5.);
  vec3 color=mix(vec3(.0009,.0005,.004),vec3(.026,.019,.072),edge);
  color+=vec3(.044,.052,.110)*strand*edge;
  color+=vec3(.17,.23,.41)*pow(edge,3.)*smoothstep(.5,.86,dye.x);
  color=mix(color,vec3(1.14,.40,.038),dye.z);
  gl_FragColor=vec4(color,dye.w*(1.-smoothstep(.56,1.,h)));
}`
const mist=/* glsl */`
attribute vec4 puff;
varying vec4 cloud;
void main(){
  vec4 eye=modelViewMatrix*vec4(position,1.);
  eye.xy+=puff.xy*mix(.090,.435,sqrt(puff.z))*length(modelViewMatrix[0].xyz);
  cloud=puff;
  gl_Position=projectionMatrix*eye;
}`
const vapour=/* glsl */`
varying vec4 cloud;
void main(){
  float t=cloud.z;
  vec2 p=cloud.xy;
  p.x+=.098*sin(8.*p.y+cloud.w+t*4.);
  vec2 a=p*vec2(1.04,.92)+.094*sin(vec2(7.*p.y+cloud.w+t*3.,9.*p.x-cloud.w-t*4.));
  float w=sin(9.*a.x+10.*a.y+cloud.w+5.*t)*sin(7.*a.y-8.*a.x-3.*t);
  float turbulence=.12*w+.056*cos(22.*a.x+14.*a.y-8.*t)+.035*sin(31.*a.y-17.*a.x+11.*t);
  float d=length(a)+turbulence;
  float k=1.-smoothstep(.29,.87,d);
  float flash=(1.-smoothstep(.018,.24,t))*(1.-smoothstep(.04,.41,length(p)));
  vec3 ink=mix(vec3(.0007,.0004,.0022),vec3(.032,.023,.063),.5+.5*w);
  ink+=vec3(.10,.10,.2)*smoothstep(.55,.83,d);
  gl_FragColor=vec4(mix(ink,vec3(1.7,.98,.21),flash),(.96*k+.04*flash)*(1.-smoothstep(.30,.95,t)));
}`

// The irregular jet core precedes the gathered silhouette. It never
// supplies the origin or the receipt of the later defensive ribbons.
function seal(low:boolean){
  const n=low?20:36,m=low?17:30
  const pos:number[]=[],idx:number[]=[]
  for(let i=0;i<=m;i++){
    const t=i/m,y=t*.535-.24
    const radius=.182*Math.pow(max(0,4*t*(1-t)),.61)*(1.26-.69*t)
    for(let j=0;j<n;j++){
      const a=turn*j/n,r=radius*(1+.056*cos(5*a+6*t))
      pos.push(r*cos(a)+.119*t*t*sin(t*6.2+1.9),y,r*sin(a))
      const b=i*n+j,d=i*n+(j+1)%n
      if(i<m)idx.push(b,b+n,d,d,b+n,d+n)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(idx);g.computeVertexNormals()
  const mat=new T.ShaderMaterial({
    name:'玄影 · 玉心',uniforms:{breath:{value:0}},
    vertexShader:/* glsl */`
      varying vec3 at;
      varying vec3 basis;
      varying vec3 toEye;
      void main(){
        at=position;
        basis=normalMatrix*normal;
        vec4 eye=modelViewMatrix*vec4(at,1.);
        toEye=-eye.xyz;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:/* glsl */`
      varying vec3 at;
      varying vec3 basis;
      varying vec3 toEye;
      uniform float breath;
      void main(){
        vec3 n=normalize(basis);
        float rim=pow(1.-clamp(dot(n,normalize(toEye)),0.,1.),2.35);
        float ref=pow(max(0.,dot(n,normalize(vec3(-.63,.55,.56)))),19.);
        float vein=.51+.49*cos(24.*at.x+31.*at.y+6.*sin(13.*at.z+18.*at.y));
        vec3 color=vec3(.001,.0006,.004)+vec3(.018,.009,.041)*vein;
        color+=vec3(.137,.18,.285)*ref+vec3(.253,.208,.337)*rim;
        vec2 slot=vec2(at.x+.015,(at.y+.027-3.*at.x*at.x)*1.2);
        float gate=(1.-smoothstep(.002,.041,length(slot)))*smoothstep(.07,.14,at.z);
        color+=gate*vec3(.38,.56,.87)*(.25+breath);
        gl_FragColor=vec4(color,1.);
      }`,
  })
  const mesh=new T.Mesh(g,mat)
  mesh.name='玄影 · 黑玉焰'
  mesh.rotation.y=yaw
  return mesh
}

function inkLayer(parent:T.Group,name:string,g:T.BufferGeometry,order:number,vertexShader:string,fragmentShader:string){
  const m=new T.ShaderMaterial({name,vertexShader,fragmentShader,
    depthWrite:false,transparent:true,side:T.DoubleSide,forceSinglePass:true})
  const mesh=new T.Mesh(g,m)
  mesh.frustumCulled=false
  mesh.name=name;mesh.renderOrder=order
  parent.add(mesh)
  return mesh
}
function attr(g:T.BufferGeometry,name:string,count:number,size:number){
  const a=new T.BufferAttribute(new Float32Array(count*size),size).setUsage(T.DynamicDrawUsage)
  g.setAttribute(name,a)
  return a
}

/** Chapter 732, between the already-cast net and its last flare.
 * The two casts are separate input clocks; no wall clock, costs or saves.
 * All points are relative to the caller's net centre, including the smoke. */
export class HuanglongThreads {
  private readonly group=new T.Group()
  private readonly core:ReturnType<typeof seal>
  private readonly shade:HuanglongNetShade
  private readonly lines:ReturnType<typeof inkLayer>
  private readonly smoke:ReturnType<typeof inkLayer>
  private readonly threads:number
  private readonly steps:number
  private readonly turns:number
  private readonly coils:number
  private readonly low:boolean
  private readonly reduced:boolean
  private readonly pos:T.BufferAttribute
  private readonly flow:T.BufferAttribute
  private readonly ink:T.BufferAttribute
  private readonly sparks:T.BufferAttribute
  private readonly puff:T.BufferAttribute
  private readonly knot=vec()
  private readonly p=vec()
  private readonly a=vec()
  private readonly b=vec()
  private readonly source=vec()
  private count=0
  private folded=false
  private guarded=false
  private gone=false
  private dead=false
  constructor(parent:T.Object3D,reduced:boolean,compact:boolean){
    this.low=compact||reduced
    this.reduced=reduced
    this.threads=this.low?14:24
    this.steps=this.low?14:24
    this.turns=this.low?52:88
    this.coils=this.low?2:3
    this.group.name='阵内 · 玄丝'
    this.group.visible=false
    this.core=seal(this.low)
    this.group.add(this.core)
    this.shade=new HuanglongNetShade(this.group,this.low,reduced)
    const g=new T.BufferGeometry()
    const count=2*(this.threads*(this.steps+1)+this.coils*(this.turns+1))
    this.pos=attr(g,'position',count,3)
    this.flow=attr(g,'flow',count,3)
    this.ink=attr(g,'line',count,4)
    const idx:number[]=[]
    let at=0
    for(let i=0;i<this.threads+this.coils;i++){
      const steps=i<this.threads?this.steps:this.turns
      for(let j=0;j<=steps;j++,at+=2)if(j)idx.push(at-2,at-1,at,at,at-1,at+1)
    }
    g.setIndex(idx)
    this.lines=inkLayer(this.group,'飞丝 · 回护',g,18,quill,carbon)
    const h=new T.BufferGeometry()
    this.sparks=attr(h,'position',4*this.threads,3)
    this.puff=attr(h,'puff',4*this.threads,4)
    const faces:number[]=[]
    for(let i=0;i<this.threads*4;i+=4)faces.push(i,i+1,i+2,i+2,i+1,i+3)
    h.setIndex(faces)
    this.smoke=inkLayer(this.group,'触网 · 化烟',h,19,mist,vapour)
    parent.add(this.group)
  }
  get recoil(){return this.folded}
  get shielded(){return this.guarded}
  get cleared(){return this.gone}
  private mark(width:number,t:number,heat:number,alpha:number){
    const j=this.count
    const {x,y,z}=this.p
    this.pos.setXYZ(j,x,y,z);this.pos.setXYZ(j+1,x,y,z)
    this.ink.setXYZW(j,-width,t,heat,alpha);this.ink.setXYZW(j+1,width,t,heat,alpha)
    this.count+=2
  }
  private close(first:number){
    const data=this.pos.array
    for(let j=first;j<this.count;j+=2){
      const a=max(first,j-2)*3,b=min(this.count-2,j+2)*3
      const x=data[b]-data[a],y=data[b+1]-data[a+1],z=data[b+2]-data[a+2]
      this.flow.setXYZ(j,x,y,z);this.flow.setXYZ(j+1,x,y,z)
    }
  }
  private strike(i:number,pressure:number,closed:number,clock:number){
    const first=this.count
    const seed=i*2.39996
    // Each tip and its puff use one actual junction of the dense 16 x 8 weave.
    const knot=sampleNet(this.knot,(i*7%16)/16,(2+i*3%5)/8,pressure,closed,clock)
    this.a.crossVectors(axis,knot).normalize()
    this.b.crossVectors(knot,this.a).normalize()
    const hit=.88+.29*(i*11%23)/22
    const extension=s(pressure,hit-.56,hit)
    const retreat=s(pressure,1.33+.045*sin(seed),1.72+.09*cos(seed))
    const r=lerp(.48+.12*sin(clock*1.3+seed),1,extension)*(1-.96*retreat)
    const age=pressure-hit
    const tip=s(age,-.052,.01)*(1-s(age,.08,.21))
    for(let j=0;j<=this.steps;j++){
      const t=j/this.steps
      const twist=seed*.59+clock*.72+t*(4.68-1.93*extension)
      const arc=(1-retreat)*(sin(PI*t)*(.22-.058*extension)+.034*(1-t))
      const swing=sin(PI*t)*(1-retreat)*(.27+.102*sin(seed)-.048*extension)
      this.p.copy(knot).multiplyScalar(t*r)
        .addScaledVector(this.a,swing+arc*cos(twist)).addScaledVector(this.b,arc*sin(twist))
      const width=(.039+.016*(1-extension)+.011*sin(9*t+seed))*(1-.49*t)+.028*(1-s(t,.06,.43))
      this.mark(width,t,tip*s(t,.78,1),.95*(1-s(retreat,.73,1)))
    }
    this.close(first)
    const life=min(1,max(0,age/.59))
    const vapor=this.reduced?.28:1
    this.p.copy(knot).multiplyScalar(1-.18*life)
      .addScaledVector(this.a,.096*life*cos(seed)*vapor)
    this.p.y+=life*.225*vapor
    for(let k=0;k<4;k++){
      this.sparks.setXYZ(i*4+k,this.p.x,this.p.y,this.p.z)
      this.puff.setXYZW(i*4+k,k&1?1:-1,k&2?1:-1,age<0?1:life,seed)
    }
  }
  private wrap(i:number,travel:number,clock:number,r:number,fade:number){
    const first=this.count
    const phase=turn*i/this.coils
    const bias=cos(phase)*.68
    for(let j=0;j<=this.turns;j++){
      const t=j/this.turns
      const u=t*travel
      const a=phase+clock*.73+turn*1.37*u
      const y=.87*sin(5.12*u+phase)
      const d=Math.sqrt(1-y*y)
      const size=r*(.92+.072*sin(7*u+phase))
      const h=y*size,z=d*sin(a)*size
      this.p.set(d*cos(a)*size,h*cos(bias)-z*sin(bias),h*sin(bias)+z*cos(bias))
        .lerp(this.source,1-s(u,0,.21))
      const w=(.066+.019*sin(20*u+phase))*s(t,0,.12)*(1-s(t,.84,1))
      this.mark(.004+w,t,0,.99*fade*s(travel,0,.17))
    }
    this.close(first)
  }
  update(black:T.Vector3,pulse:number,pressure:number,closed:number,clock:number,boost=-1){
    if(this.dead)return
    this.folded=this.guarded=this.gone=this.group.visible=false
    if(pulse<0||!black||!Number.isFinite(black.x+black.y+black.z+pulse+pressure+closed+clock+boost)){
      this.shade.hide()
      return
    }
    if(boost>=1.35){this.shade.hide();this.gone=true;return}
    this.group.visible=true
    this.group.position.copy(black)
    const t=this.reduced?0:clock
    const fold=s(pressure,1.31,1.84)
    const fade=1-s(boost,.74,1.35)
    const body=fade*(.46+.54*fold)
    const gather=s(pressure,netShadeGather,netShadeBreath)
    this.core.visible=body>.0001&&gather<.94
    this.core.scale.setScalar(body*(1-.72*gather))
    this.core.material.uniforms.breath.value=s(pressure,1.78,2.15)*fade*(1-gather)
    const embodied=this.shade.pose(pressure,body,t,fade)
    if(embodied)this.shade.mouthAt(this.source)
    this.count=0
    const active=pressure<netShadeGather
    const r=min(.415,netRadius(pressure,closed)*.835)*fade
    if(active)for(let i=0;i<this.threads;i++)this.strike(i,pressure,closed,t)
    this.smoke.visible=active&&pressure>=.88&&pressure<1.76
    if(this.smoke.visible)this.sparks.needsUpdate=this.puff.needsUpdate=true
    const g=this.lines.geometry
    const draw=pressure>=netShadeBreath&&embodied
    if(draw){
      this.count=this.threads*(this.steps+1)*2
      for(let i=0;i<this.coils;i++)this.wrap(i,s(pressure,netShadeBreath+i*.093,2.70+i*.121),t,r,fade)
    }
    this.lines.visible=active||draw
    if(this.lines.visible){
      const start=draw?this.threads*this.steps*6:0
      g.setDrawRange(start,draw?this.coils*this.turns*6:this.threads*this.steps*6)
      this.pos.needsUpdate=this.flow.needsUpdate=this.ink.needsUpdate=true
    }
    this.folded=!active&&(this.core.visible||embodied)
    this.guarded=this.folded&&draw&&closed>=.999&&pressure>=2.95&&this.lines.visible
  }
  dispose(){
    if(this.dead)return
    this.dead=true
    this.folded=this.guarded=this.gone=this.group.visible=false
    this.group.removeFromParent()
    this.shade.dispose()
    for(const o of [this.core,this.lines,this.smoke]){o.geometry.dispose();o.material.dispose()}
    this.group.clear()
  }
}
