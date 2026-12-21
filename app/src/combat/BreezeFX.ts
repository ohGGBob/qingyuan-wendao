import * as T from 'three'
import type {Player} from '../types'

const vec=()=>new T.Vector3()
const {sin,cos,PI}=Math
const smooth=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b)
const strands=4,intervals=35,slots=36,leafCount=9

/** Two ankle curls and their finer overtones. Each pennant has a broken
 * chalk edge over a cool, darker seam. No additive pass and no emission. */
const windVert=/* glsl */`
attribute vec3 tangentWind;
attribute vec4 arc;
varying vec3 uv0;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  vec2 d=(modelViewMatrix*vec4(tangentWind,0.)).xy;
  vec2 normal=length(d)>.01?normalize(vec2(-d.y,d.x)):vec2(.707,.707);
  p.xy+=normal*arc.x*arc.z;
  gl_Position=projectionMatrix*p;
  uv0=arc.xyw;
}
`
const windFrag=/* glsl */`
uniform float phase,opacity;
varying vec3 uv0;
void main(){
  float u=uv0.y,index=uv0.z,t=phase+index*2.74;
  float x=uv0.x+.068*sin(14.*u-t);
  float strand=smoothstep(.026,.103,u)*(1.-smoothstep(.64,1.,u));
  float tufts=.48+.52*smoothstep(-.85,.39,sin(15.*u-t)+.38*cos(31.*u-.88*t));
  float dark=(1.-smoothstep(.14,.79,abs(x+.25)))*.56;
  float width=.024+.14*(1.-u)+.036*cos(12.*u-t);
  float body=1.-smoothstep(width,width+.17,abs(x));
  float line=(1.-smoothstep(.033,.124,abs(x-.388-.097*sin(21.*u-1.35*t))))*tufts;
  float air=.194*(1.-smoothstep(.116,.94,abs(x)));
  float mark=max(.884*body,.67*line);
  float w=max(max(dark,air),mark)*strand*opacity;
  w*=mix(.56+.44*tufts,.68*tufts,step(1.5,index));
  vec3 shadow=vec3(.009,.071,.095);
  vec3 color=mix(vec3(.086,.418,.397),vec3(.641,.94,.766),mark);
  gl_FragColor=vec4(mix(shadow,color,clamp(mark*1.56+air,0.,1.)),w);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
function reed(){
  // A bent central rib with asymmetrical leaf halves. The local X axis
  // follows the wind, and its exposed underside is a quieter ochre shade.
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([
    -.65,.13,0, -.18,.04,-.216, -.19,.12,.016, -.21,.014,.128,
    .175,.031,-.076, .177,.061,.069, .154,-.017,.24, .68,-.109,.116
  ],3))
  g.setAttribute('color',new T.Float32BufferAttribute([
    .28,.48,.46,.44,.64,.64,.98,1,.8,.37,.53,.47,
    .69,.82,.63,.95,1,.91,.36,.48,.32,.64,.85,.59
  ],3))
  g.setIndex([0,1,2,0,2,3,1,4,5,1,5,2,2,5,3,5,6,3,4,7,5,5,7,6])
  return g
}
function strips(){
  const g=new T.BufferGeometry()
  const idx:number[]=[]
  for(const k of ['position','tangentWind','arc']){
    const n=k==='arc'?4:3
    g.setAttribute(k,new T.BufferAttribute(new Float32Array((intervals+1)*2*strands*n),n).setUsage(T.DynamicDrawUsage))
  }
  for(let i=0;i<strands;i++)for(let j=0;j<intervals;j++){
    const a=(i*(intervals+1)+j)*2
    idx.push(a,a+1,a+2,a+1,a+3,a+2)
  }
  g.setIndex(idx);return g
}

export class BreezeFX {
  private readonly uniforms={phase:{value:0},opacity:{value:0}}
  private readonly ribbons=new T.Mesh(strips(),new T.ShaderMaterial({
    uniforms:this.uniforms,vertexShader:windVert,fragmentShader:windFrag,
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  }))
  private readonly reeds=new T.InstancedMesh(reed(),new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  }),leafCount)
  readonly root=new T.Group()
  private readonly reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null
  private readonly axis=vec()
  private readonly side=vec()
  private readonly previous=vec()
  private readonly path=Array.from({length:slots},()=>vec())
  private readonly dist=new Float32Array(slots)
  private readonly sample=Array.from({length:intervals+1},()=>vec())
  private readonly center=vec()
  private readonly velocity=vec()
  private readonly temp=new T.Object3D()
  private readonly tint=new T.Color()
  private n=0
  private strength=0
  private age=0
  private shift=0
  private calm=0
  constructor(scene:T.Scene){
    this.root.name='御风诀 · 拂草'
    this.root.visible=false
    this.ribbons.frustumCulled=this.reeds.frustumCulled=false
    this.ribbons.renderOrder=7;this.reeds.renderOrder=8
    this.reeds.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.root.add(this.ribbons,this.reeds);scene.add(this.root)
  }
  private plant(p:Player){
    this.previous.copy(p.position);this.path[0].copy(p.position);this.path[1].copy(p.position)
    this.axis.set(Math.sin(p.yaw),0,-Math.cos(p.yaw))
    this.dist[0]=this.dist[1]=0;this.n=2;this.strength=0;this.shift=0
  }
  begin(p:Player){
    this.age=0;this.calm=this.reduced?.matches?1:0
    this.plant(p)
  }
  private record(dt:number,p:Player){
    const q=p.position
    if(!this.n)this.plant(p)
    this.velocity.copy(q).sub(this.previous)
    const dy=Math.abs(this.velocity.y)
    this.velocity.y=0
    const meters=this.velocity.length()
    if(meters>Math.min(2,dt*30+.17)||dy>.57){
      this.plant(p);return
    }
    this.shift+=meters
    if(meters>.00015){
      this.velocity.multiplyScalar(1/meters)
      if(this.axis.dot(this.velocity)<-.44)this.axis.copy(this.velocity)
      else this.axis.lerp(this.velocity,1-Math.exp(-24*dt)).normalize()
    }
    this.strength+=(smooth(.04,9.4,meters/Math.max(.001,dt))-this.strength)*(1-Math.exp(-16*dt))
    this.previous.copy(q)
    // Store a sample only after moving a little. Reads later use travelled
    // distance, never extrapolate a trail through a wall or a teleport.
    if(q.distanceToSquared(this.path[1])>.011){
      for(let i=Math.min(slots-1,this.n);i>1;i--)this.path[i].copy(this.path[i-1])
      this.path[1].copy(q)
      this.n=Math.min(slots,this.n+1)
    }
    this.path[0].copy(q)
    for(let i=1;i<this.n;i++)this.dist[i]=this.dist[i-1]+this.path[i].distanceTo(this.path[i-1])
  }
  private at(d:number,out:T.Vector3){
    for(let i=1;i<this.n;i++)if(this.dist[i]>=d){
      return out.lerpVectors(this.path[i-1],this.path[i],(d-this.dist[i-1])/Math.max(.0001,this.dist[i]-this.dist[i-1]))
    }
    return out.copy(this.path[this.n-1])
  }
  update(dt:number,p:Player,left:number){
    if(left<=0||p.mode!=='ground'){
      this.root.visible=false;this.n=0
      return
    }
    this.record(dt,p)
    this.age+=dt
    const t=this.age*(1-.48*this.calm),drift=this.shift*(1-.31*this.calm)
    const pulse=Math.sin(PI*smooth(0,.59,t))
    const travel=this.strength
    const spread=(.486+.27*pulse+.09*travel)*(1-.12*this.calm)
    const fade=smooth(0,.083,this.age)*smooth(0,.247,left)
    this.uniforms.phase.value=t*4.3+drift*1.36
    this.uniforms.opacity.value=fade*(.463+.37*pulse+.52*travel)*(1-.19*this.calm)
    this.side.set(-this.axis.z,0,this.axis.x)
    const g=this.ribbons.geometry
    const pos=g.getAttribute('position'),tangent=g.getAttribute('tangentWind'),arc=g.getAttribute('arc')
    const len=Math.min(this.dist[this.n-1],(2.5-.54*this.calm)*travel)
    const roll=t*3.87+.538*drift
    for(let j=0;j<strands;j++){
      const sign=j%2===0?1:-1,echo=j>=2
      for(let i=0;i<=intervals;i++){
        const u=i/intervals,ramp=smooth(.30,1,u)
        // At rest: offset ankle eddies with an open crescent at each end.
        // In motion: peel both edges down the recorded path, not into sky.
        const turn=u*(3.23-travel*.71)+(j%2?.84:.27)+.221*Math.sin(roll+j)+(echo?.49:0)
        const curl=spread*(.79+.52*u)*(echo?.81:1)
        const longitudinal=curl*Math.cos(turn)+.067*Math.sin(roll+u*8)
        const gust=.121*Math.sin(roll*.89+j+u*10.5)+.068*Math.sin(roll*.54+j*1.7+u*13.72)
        const cross=curl*(Math.sin(turn)+ramp*travel*1.06)+gust*travel
        const a=this.at(len*ramp*(echo?.86:1),this.sample[i])
        a.addScaledVector(this.axis,longitudinal).addScaledVector(this.side,sign*cross)
        a.y+=.105+.054*Math.sin(roll+j+5*u)+u*(.116+.167*travel)+(echo?.115:.0)+.087*pulse
      }
      for(let i=0;i<=intervals;i++){
        const a=this.sample[i],u=i/intervals
        this.velocity.subVectors(this.sample[Math.min(intervals,i+1)],this.sample[Math.max(0,i-1)]).normalize()
        const width=(echo?.046:.076)*(.61+.45*Math.sin(PI*u))*(1+.14*travel)
        for(let c=0;c<2;c++){
          const k=(j*(intervals+1)+i)*2+c
          pos.setXYZ(k,a.x,a.y,a.z)
          tangent.setXYZ(k,this.velocity.x,this.velocity.y,this.velocity.z)
          arc.setXYZW(k,c?1:-1,u,width,j)
        }
      }
    }
    pos.needsUpdate=tangent.needsUpdate=arc.needsUpdate=true
    const leaf=this.temp
    this.reeds.count=this.calm?4:leafCount
    this.reeds.material.opacity=fade*(.62+.31*travel)
    for(let j=0;j<this.reeds.count;j++){
      const u=(.328*t+drift*.14+j*.618034)%1,a=j*2.356+t*3.42+drift*.28
      const w=Math.sin(PI*u),r=spread*(.644+w)+.21*travel
      this.at(len*u,this.center)
      leaf.position.copy(this.center).addScaledVector(this.side,r*Math.cos(a)).addScaledVector(this.axis,.732*r*Math.sin(a))
      leaf.position.y+=.067+w*(.181+.024*(j%4)+.107*travel)
      leaf.rotation.set(.29*Math.cos(a)+.16,a*1.271+u*5.7,.81*Math.sin(a*2.317))
      leaf.scale.setScalar((.088+.025*(j%4))*w)
      leaf.updateMatrix();this.reeds.setMatrixAt(j,leaf.matrix)
      this.tint.setHex(j%3===0?0xf9ca6a:j%3===1?0xb3e596:0x77c3a7)
      this.reeds.setColorAt(j,this.tint)
    }
    this.reeds.instanceMatrix.needsUpdate=true
    if(this.reeds.instanceColor)this.reeds.instanceColor.needsUpdate=true
    this.root.visible=fade>0
  }
}
