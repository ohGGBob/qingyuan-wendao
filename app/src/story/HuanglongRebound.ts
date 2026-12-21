import {
  BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, ShaderMaterial, Vector3, type Object3D,
} from 'three'

const {PI, sin, cos, min, max, sqrt, abs}=Math
const CONTACT=1.24, HOLD=1.37, TURN=2.61, REST=3.61, END=4
const TAU=2*PI
const ease=(x:number)=>{const u=min(1,max(0,x));return u*u*(3-2*u)}
const ok=(v:Vector3)=>v&&Number.isFinite(v.x+v.y+v.z)
const BLUE=0,GREEN=1,GLINT=2,SPRAY=3,FORK=4

/**
 * A fork of blue light overtakes the green escape trail, flashes once
 * against a stationary plane and turns back. This is only the travelling
 * light. The story owns the plane, return pose, controls and shot cuts.
 * t and all three anchors are read anew on every call, including seeks.
 */
export class HuanglongRebound {
  private readonly geometry=new BufferGeometry()
  private readonly capacity=650
  private readonly position=this.attr('position',3)
  private readonly direction=this.attr('tangentVector',3)
  private readonly brush=this.attr('ink',4)
  private readonly indices=new BufferAttribute(new Uint16Array(this.capacity*6),1).setUsage(DynamicDrawUsage)
  private readonly material=new ShaderMaterial({
    name:'蓝虹 · 折回',
    transparent:true,depthTest:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec3 tangentVector;
      attribute vec4 ink;
      varying vec4 rune;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        vec3 d=mat3(modelViewMatrix)*tangentVector;
        vec2 a=d.xy*(-v.z)+v.xy*d.z;
        vec2 n=vec2(-a.y,a.x)*inversesqrt(max(1.e-11,dot(a,a)));
        float r=max(abs(ink.y)*length(modelViewMatrix[0].xyz),-.00128*v.z);
        v.xy+=sign(ink.y)*r*n;
        rune=vec4(ink.x,sign(ink.y),ink.z,ink.w);
        gl_Position=projectionMatrix*v;
      }`,
    uniforms:{current:{value:0}},
    fragmentShader:`
      uniform float current;
      varying vec4 rune;
      void main(){
        float u=rune.x,x=rune.y,h=abs(x);
        float aa=min(.16,.22*fwidth(x));
        float core=1.-smoothstep(.019,.16+aa,h);
        float body=1.-smoothstep(.15,.58+aa,h);
        float river=sin(13.*u-current+.13*sin(24.*u));
        float vein=1.-smoothstep(.015,.081+aa,abs(h-.58+.098*river));
        float green=1.-step(.26,abs(rune.z-1.));
        vec3 outer=mix(vec3(.003,.012,.085),vec3(.002,.055,.033),green);
        vec3 inner=mix(vec3(.009,.176,1.04),vec3(.027,.65,.20),green);
        vec3 colour=mix(outer,inner,body);
        colour+=core*mix(vec3(.32,.91,1.22),vec3(.14,.68,.32),green)
           +vein*mix(vec3(.064,.36,.82),vec3(.026,.52,.21),green);
        float opacity=(.68+.34*body+.18*vein)*(1.-smoothstep(.46,.99,h));
        if(rune.z>3.5){
          // A cobalt branch with a finer inner face. Keep the dark split
          // readable against the green stream right up to their union.
          colour=mix(vec3(.003,.032,.26),vec3(.042,.32,1.18),body);
          colour+=vec3(.42,.69,.89)*core;
          opacity=(.76+.23*body)*(1.-smoothstep(.48,1.,h));
        }else if(rune.z>2.5){
          colour=mix(vec3(.005,.077,.52),vec3(.17,.69,1.29),body);
          opacity*=.89+.09*cos(25.*u);
        }else if(rune.z>1.5){
          colour=mix(vec3(.008,.13,.68),vec3(.71,1.25,1.45),core);
          opacity=(.46+.63*body)*(1.-smoothstep(.35,.96,h));
        }
        gl_FragColor=vec4(colour,min(1.,opacity*rune.w));
      }`
  })
  private readonly draw=new Mesh(this.geometry,this.material)
  private readonly start=new Vector3()
  private readonly wall=new Vector3()
  private readonly back=new Vector3()
  private readonly head=new Vector3()
  private readonly p=new Vector3()
  private at=0
  private index=0
  private reached=false
  private curled=false
  private spent=false
  private phase=0
  constructor(parent:Object3D,private readonly reduced:boolean,private readonly compact:boolean){
    this.geometry.setIndex(this.indices)
    this.geometry.setDrawRange(0,0)
    this.draw.name='合流 · 蓝虹折回'
    this.draw.frustumCulled=false
    this.draw.visible=false
    this.draw.renderOrder=23
    parent.add(this.draw)
  }
  get touched(){return this.reached}
  get returned(){return this.curled}
  tip(out:Vector3):Vector3{return out.copy(this.head)}
  private attr(name:string,n:number){
    const a=new BufferAttribute(new Float32Array(this.capacity*2*n),n).setUsage(DynamicDrawUsage)
    this.geometry.setAttribute(name,a)
    return a
  }
  private point(p:Vector3,u:number,width:number,kind:number,alpha:number,first:boolean){
    const j=2*this.at++
    this.position.setXYZ(j,p.x,p.y,p.z);this.position.setXYZ(j+1,p.x,p.y,p.z)
    this.brush.setXYZW(j,u,-width,kind,alpha)
    this.brush.setXYZW(j+1,u,width,kind,alpha)
    if(first)return
    const b=this.indices.array
    b[this.index++]=j-2;b[this.index++]=j-1;b[this.index++]=j
    b[this.index++]=j;b[this.index++]=j-1;b[this.index++]=j+1
  }
  private finish(first:number){
    const a=this.position.array
    for(let i=first;i<this.at;i++){
      const l=6*max(i-1,first),r=6*min(i+1,this.at-1)
      const x=a[r]-a[l],y=a[r+1]-a[l+1],z=a[r+2]-a[l+2]
      this.direction.setXYZ(i*2,x,y,z)
      this.direction.setXYZ(i*2+1,x,y,z)
    }
  }
  private sample(out:Vector3,t:number){
    if(t<=0)return out.copy(this.start)
    if(t<CONTACT){
      const x=t/CONTACT,k=x*(.46+.54*x),lift=sin(PI*k)
      out.lerpVectors(this.start,this.wall,k)
      out.x+=.072*lift
      out.y+=.148*lift
      return out
    }
    if(t<=HOLD)return out.copy(this.wall)
    if(t<TURN){
      const x=(t-HOLD)/(TURN-HOLD),k=1-(1-x)**2,lift=sin(PI*k)
      out.lerpVectors(this.wall,this.back,k)
      out.x-=.29*lift
      out.y+=.62*k+.58*lift
      return out
    }
    if(t>=REST)return out.copy(this.back)
    // One draining loop. The low point remains above the hall floor.
    const q=ease((t-TURN)/(REST-TURN)),angle=TAU*q,r=1-q
    out.copy(this.back)
    out.x+=.73*r*sin(angle)+.12*r*(1-cos(angle))
    out.y+=.62*r*cos(angle)-.184*sin(PI*q)
    out.z+=.96*r*sin(angle)
    return out
  }
  private deposit(p:Vector3,u:number,w:number,kind:number,strength:number,first:boolean){
    // Any advancing decoration stops on OUR side of the silver plane.
    p.z=max(this.wall.z,p.z)
    const usable=max(.002,p.y-this.back.y+.639)
    this.point(p,u,max(.002,min(w,usable)),kind,max(0,min(1,strength)),first)
  }
  private current(t:number,backward:boolean,opacity:number){
    if(opacity<.001)return
    const front=backward?t:min(t,CONTACT)
    const start=backward?HOLD:0
    const span=min(front-start,backward?.53:.54)
    if(span<.0001)return
    const union=ease((t-.18)/.22),turn=ease((t-TURN+.25)/.65)
    const width=(.094+.324*union)*(1-.62*turn)
    const steps=this.compact?21:34
    const layers=this.reduced?1:this.compact?3:5
    for(let layer=0;layer<layers;layer++){
      const first=this.at
      for(let j=0;j<=steps;j++){
        const u=j/steps,age=front-span*(1-u)
        const p=this.sample(this.p,age)
        const bell=sqrt(max(0,sin(PI*u)))
        if(layer){
          const a=TAU*layer/(layers-1)+this.phase*(.63+.09*layer)+u*7.84
          const offset=width*bell*(.59+.057*layer)
          p.x+=offset*cos(a)
          p.y+=offset*sin(a)
          p.z+=.064*bell*cos(a*1.21)
        }
        const fade=ease(u/.21)*opacity
        const w=(layer?width*(.054+.012*layer):width)*(.074+.82*bell+.07*u)
        this.deposit(p,u,w,BLUE,fade*(layer?.76:.99),!j)
      }
      this.finish(first)
    }
  }
  private merging(t:number){
    if(t>=.40)return
    // The fork later seen in HuanglongReturn has a hollow knot, a
    // longer central tine and two swept side branches. Show that form
    // before the threads of escaping green light are overtaken.
    const open=ease(t/.087),split=1-ease((t-.14)/.26)
    const size=.42+.58*ease(t/.19)
    const knot=.233*size
    for(let k=-1;k<=2;k++){
      const first=this.at,green=k===2
      const n=this.compact?10:16
      for(let i=0;i<=n;i++){
        const u=i/n,v=1-u
        const p=this.p.copy(this.head)
        let width,fade
        if(green){
          const spread=split*(.18+.12*v)*size
          p.z+=v*.60*size+.012
          p.x+=spread*sin(3.6*u-.85)
          p.y-=spread*(.64+.36*cos(4.6*u))
          width=(.044+.078*sin(PI*u))*size
          fade=.82*ease(u/.25)*(1-ease((u-.83)/.17))
        }else if(k===0){
          p.z+=v*.49*size
          // Leave a gap for the open ferrule in the stem.
          fade=ease(u/.20)*ease(abs(p.z-this.head.z-knot)/(.054*size))
          width=(.027+.026*sin(PI*u))*size
        }else{
          const sweep=ease(u/.68)
          const spread=k*split*size*(.028+.13*sweep-.018*ease((u-.72)/.28))
          p.z+=knot*(1.-u)+.055*size*u
          p.y+=spread
          p.x-=spread*.49
          width=(.014+.030*sqrt(sin(PI*u)))*size
          fade=ease(u/.095)
        }
        this.deposit(p,u,width,green?GREEN:FORK,open*split*fade,!i)
      }
      this.finish(first)
    }
    if(split<.1)return
    const first=this.at,n=this.compact?12:18
    for(let i=0;i<=n;i++){
      const u=i/n,a=u*TAU
      const p=this.p.copy(this.head)
      p.z+=knot+.043*size*cos(a)
      p.y+=.043*size*sin(a)
      p.x-=.021*size*sin(a)
      this.deposit(p,u,.017*size,FORK,open*split,!i)
    }
    this.finish(first)
  }
  private impact(t:number){
    const dt=t-CONTACT
    if(dt<0||dt>.48)return
    const f=ease(dt/.48)
    // The silver does not yield. Split the leading edge back INTO
    // the hall with the rebound; no travelling wave on the silver itself.
    const width=.112+.47*sqrt(f)
    const pulse=(1-f)*(this.reduced?.41:1)
    const n=this.compact?33:53
    const first=this.at
    for(let i=0;i<=n;i++){
      const u=i/n,a=u*TAU
      const p=this.p.copy(this.wall)
      const spread=width*(1+.088*sin(a*3.4+dt*5.)*sin(PI*u))
      p.x+=cos(a)*spread
      p.y+=sin(a)*spread
      p.z+=.026+(.18+.34*abs(sin(a)))*f+.21*dt
      const fleck=.24+.76*ease((abs(sin(a+.62))-.2)/.58)
      this.deposit(p,u,.045*fleck,SPRAY,pulse*fleck,!i)
    }
    this.finish(first)
    if(this.reduced)return
    const count=this.compact?7:13
    for(let k=0;k<count;k++){
      const first=this.at,a=TAU*k/count+.17*sin(k*5.19)
      for(let i=0;i<5;i++){
        const u=i/4
        const dist=(.714+.28*cos(k*1.87))*(.84*f+(.19+.48*(1-f))*u)
        const p=this.p.copy(this.wall)
        p.x+=dist*cos(a)
        p.y+=dist*sin(a)
        p.z+=.027+(.125+.71*f)*u+.16*f
        this.deposit(p,u,.068*(1-.87*u),GLINT,(1-.74*u)*pulse,!i)
      }
      this.finish(first)
    }
  }
  private light(t:number,opacity:number){
    const hit=t<CONTACT?0:1-ease((t-CONTACT)/.19)
    for(let k=0;k<2;k++){
      const first=this.at
      for(let j=0;j<=8;j++){
        const u=j/8,d=u*2-1,r=.086+.10*ease(t/.38)+.106*hit
        const p=this.p.copy(this.head)
        if(k)p.x+=r*d
        else p.y+=r*d
        p.z+=.015+Math.abs(d)*.047
        const s=sin(u*PI)
        this.deposit(p,u,(.086+.19*hit)*s,GLINT,.78*s*opacity,!j)
      }
      this.finish(first)
    }
  }
  update(origin:Vector3,silver:Vector3,retreat:Vector3,t:number,clock:number){
    if(this.spent)return
    this.at=this.index=0
    this.curled=this.reached=this.draw.visible=false
    this.geometry.setDrawRange(0,0)
    this.head.set(0,0,0)
    if(t<0||!Number.isFinite(t+clock)||!ok(origin)||!ok(silver)||!ok(retreat))return
    if(t>=END){this.head.copy(retreat);return}
    this.start.copy(origin);this.wall.copy(silver);this.back.copy(retreat)
    this.reached=t>=CONTACT
    this.curled=t>=TURN
    this.draw.visible=true
    this.phase=this.reduced?0:clock*5.83
    this.sample(this.head,t)
    const visibility=1-ease((t-3.31)/.69)
    this.material.uniforms.current.value=this.phase*.91
    this.current(t,false,ease((t-.17)/.22)*(1-ease((t-CONTACT)/.28)))
    this.current(t,true,visibility*ease((t-HOLD)/.091))
    this.merging(t)
    this.impact(t)
    this.light(t,visibility*ease((t-.15)/.23))
    this.geometry.setDrawRange(0,this.index)
    for(const a of [this.position,this.direction,this.brush,this.indices]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,a===this.indices?this.index:2*this.at*a.itemSize)
      a.needsUpdate=true
    }
  }
  dispose(){
    if(this.spent)return
    this.spent=true
    this.draw.visible=this.reached=this.curled=false
    this.head.set(0,0,0)
    this.geometry.setDrawRange(0,0)
    this.draw.removeFromParent()
    this.geometry.dispose();this.material.dispose()
  }
}
