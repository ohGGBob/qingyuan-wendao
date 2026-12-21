import {
  BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, ShaderMaterial, Vector3, type Camera, type Object3D,
} from 'three'

const {PI, sin, cos, min, max, sqrt}=Math
const THROW=.52, JOIN=1.06, TAU=2*PI, CENTRE=1.31
const ease=(t:number)=>{const u=max(0,min(1,t));return u*u*(3-2*u)}
const charge=(t:number)=>max(0,min(1,t))
const SILVER=0, RED=1, SPARK=2, CRYSTAL=3

/**
 * A silver streak from the wind column meets one crimson streak from
 * the raised palm. Both stay occupied overhead; neither turns towards
 * the dragon. The encounter controller owns time and the actors. This
 * draw makes no contact, damage, win or save decisions.
 *
 * The paths are absolute functions of shot time. No hidden time step,
 * particle emitter, timer or stale path survives a cut, pause or seek.
 */
export class HuanglongCross {
  private readonly geometry=new BufferGeometry()
  private readonly capacity=540
  private readonly position=this.attr('position',3)
  private readonly direction=this.attr('tangentVector',3)
  private readonly brush=this.attr('ink',4)
  private readonly indices=new BufferAttribute(new Uint16Array(this.capacity*6),1).setUsage(DynamicDrawUsage)
  private readonly material=new ShaderMaterial({
    name:'Silver and vermilion interlace',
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
        float r=max(abs(ink.y)*length(modelViewMatrix[0].xyz),-.00093*v.z);
        v.xy+=sign(ink.y)*r*n;
        rune=vec4(ink.x,sign(ink.y),ink.z,ink.w);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec4 rune;
      void main(){
        float u=rune.x,h=abs(rune.y);
        float edge=1.-smoothstep(.42,.98,h);
        float core=1.-smoothstep(.045,.229+min(.09,.14*fwidth(h)),h);
        float thread=1.-smoothstep(.008,.068,abs(rune.y-.53));
        float silver=1.-step(.5,rune.z);
        // Keep a saturated penumbra against the pale mountains; only
        // the centre is bright enough to feed the composer's bloom.
        vec3 colour=mix(vec3(.26,.001,.006),vec3(.013,.062,.183),silver);
        float width=1.-smoothstep(.23,.53,h);
        colour=mix(colour,mix(vec3(1.36,.014,.015),vec3(.37,.72,1.09),silver),width);
        colour+=core*mix(vec3(.66,.187,.065),vec3(1.29,1.43,1.44),silver);
        colour+=thread*mix(vec3(1.03,.085,.027),vec3(.59,.78,.92),silver);
        float opacity=(.50+.35*core+.54*width+.14*thread)*edge;
        float envelope=smoothstep(.0,.138,u)*(1.-smoothstep(.961,1.,u));
        if(rune.z>2.5){
          // Facets of the single red light at the leading end.
          colour=mix(vec3(.24,.001,.004),vec3(1.49,.013,.016),smoothstep(-.04,.19,rune.y));
          colour+=vec3(.74,.31,.083)*(core+smoothstep(.61,.94,h));
          opacity=1.-smoothstep(.92,1.,h);
        }else if(rune.z>1.5){
          colour=mix(vec3(.98,.34,.07),vec3(2.1,1.71,1.19),core);
          opacity=edge*(.31+.74*core);
          envelope*=(1.-smoothstep(.78,.99,u));
        }
        gl_FragColor=vec4(colour,min(1.,opacity*rune.w*envelope));
      }`
  })
  private readonly draw=new Mesh(this.geometry,this.material)
  private readonly a=new Vector3()
  private readonly b=new Vector3()
  private readonly c=new Vector3()
  private at=0
  private index=0
  private tight=false
  private released=false
  private witnessed=false
  private resume=-1
  private readonly ends=[new Vector3(),new Vector3()]
  private strips=0
  constructor(parent:Object3D,private readonly reduced:boolean){
    this.geometry.setIndex(this.indices)
    this.geometry.setDrawRange(0,0)
    this.draw.name='银虹 · 赤芒相缠'
    this.draw.frustumCulled=false
    this.draw.visible=false
    this.draw.renderOrder=17
    parent.add(this.draw)
  }
  private attr(name:string,n:number){
    const a=new BufferAttribute(new Float32Array(this.capacity*2*n),n).setUsage(DynamicDrawUsage)
    this.geometry.setAttribute(name,a)
    return a
  }
  get engaged(){return this.witnessed}
  /** This is called after scene presentation, not as soon as JOIN is due.
   * Both ribbons must have submitted geometry, touch in world space and
   * project into the live view. Keep the contact pose until it is seen. */
  observeCross(camera:Camera){
    if(this.witnessed||!this.tight||this.strips!==3||this.geometry.drawRange.count<12||
      this.ends[0].distanceToSquared(this.ends[1])>.012**2)return
    for(let n:Object3D|null=this.draw;n;n=n.parent)if(!n.visible)return
    camera.updateMatrixWorld()
    for(const p of this.ends){
      const q=this.c.copy(p).project(camera)
      if(!(Math.abs(q.x)<.89&&q.y>-.55&&q.y<.75&&Math.abs(q.z)<1))return
    }
    this.witnessed=true
  }
  private path(p:Vector3,t:number,red:boolean){
    if(t<=JOIN){
      const u=charge(red?(t-THROW)/(JOIN-THROW):t/JOIN)
      const x=red?6.42:-5.85, y=red?48.59:48.42
      // Same line of sight from the spell to the caster; not the sky.
      return p.set(x+(CENTRE-x)*u,y+(48.5192-y)*u,-30)
    }
    const s=t-JOIN,settle=ease(s/.73)
    const q=this.reduced?min(s,.64)*5.47:s*4.43+.49*sin(2.02*s)
    const side=red?-1:1
    const breadth=1.29+.26*settle*sin(q*.45)
    const h=this.reduced?.42:.71
    return p.set(CENTRE+(sin(q*.33)*.43-CENTRE)*settle+side*breadth*sin(q),
      48.5192+.57*settle+side*h*sin(q*2)*ease(s/.22),-30+side*.57*sin(q)*cos(.64*q))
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
  private glint(o:Vector3,angle:number,reach:number,r:number,kind:number,alpha:number){
    const first=this.at
    for(let i=0;i<=7;i++){
      const u=i/7,s=(u*2-1)*reach
      this.c.set(o.x+cos(angle)*s,o.y+sin(angle)*s,o.z+.016)
      this.point(this.c,u,r*(.08+.92*sin(PI*u)),kind,alpha,i===0)
    }
    this.finish(first)
  }
  private streak(t:number,red:boolean){
    const born=red?THROW:0,life=t-born
    if(life<0)return
    const kind=red?RED:SILVER
    const duration=min(life,(red?.33:.50)+.16*ease((t-JOIN)/.53))
    const opened=ease(life/.048)
    const count=this.reduced?1:3
    const oldIndex=this.index
    if(duration>.001)for(let k=0;k<count;k++){
      const first=this.at,n=44
      for(let j=0;j<=n;j++){
        const u=j/n,tail=t-duration*(1-u)
        const p=this.path(this.a,tail,red)
        const bell=sqrt(max(0,sin(PI*u)))
        if(k){
          const edge=(k===1?1:-1)*(.15+.04*sin(7*u+t*3))*bell*opened
          p.y+=edge*cos(5.8*u+t*2.77+k*.56)
          p.z+=edge*sin(5.8*u+t*2.77+k*.56)
        }
        const width=k?.040:.294
        this.point(p,u,width*(.056+.62*bell+.29*u),kind,(k?.46:1)*(.52+.48*u),!j)
      }
      this.finish(first)
    }
    const tip=this.path(this.b,t,red)
    if(this.index>oldIndex){this.strips|=red?2:1;this.ends[red?1:0].copy(tip)}
    if(red){
      const first=this.at
      const delta=min(life,.088)
      for(let i=0;i<=10;i++){
        const u=i/10
        const p=this.path(this.a,t-delta*(1-u),true)
        // Crystalline edge travels with the actual streak, not in front of it.
        this.point(p,u,.101*(.08+sin(PI*u)*(.75+.34*u)),CRYSTAL,.99,i===0)
      }
      this.finish(first)
    }
    const radiance=this.reduced?.52:.93
    this.glint(tip,.38,.36,.122,kind,radiance)
    this.glint(tip,.38+PI/2,.27,.053,kind,radiance)
  }
  update(t:number){
    if(this.released)return
    this.at=this.index=this.strips=0
    this.draw.visible=Number.isFinite(t)&&t>=0
    if(!this.draw.visible){
      this.witnessed=this.tight=false;this.resume=-1
      this.geometry.setDrawRange(0,0);return
    }
    if(this.witnessed&&this.resume<0)this.resume=t
    // Holding this pose never produces an interaction receipt by itself.
    t=this.resume>=0?JOIN+Math.max(0,t-this.resume):Math.min(JOIN,t)
    this.tight=t>=JOIN
    // In reduced-motion mode the final interlace remains visible and still.
    if(this.reduced)t=min(t,JOIN+.60)
    this.streak(t,false)
    this.streak(t,true)
    if(this.tight&&!this.reduced){
      const silver=this.path(this.a,t,false),red=this.path(this.b,t,true)
      const crossing=1-ease(silver.distanceTo(red)/.99)
      const first=1-ease((t-JOIN)/.13)
      if(max(crossing,first)>.015){
        const strength=max(first,.71*crossing)
        silver.lerp(red,.5)
        for(let i=0;i<7;i++){
          const a=.32+TAU*i/7+.39*sin(5.1*t+i)
          const scale=i%3===1?.34:.65
          this.glint(silver,a,scale*(.45+.55*strength),.038,SPARK,strength)
        }
      }
    }
    this.geometry.setDrawRange(0,this.index)
    for(const a of [this.position,this.direction,this.brush,this.indices]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,a===this.indices?this.index:2*this.at*a.itemSize)
      a.needsUpdate=true
    }
  }
  dispose(){
    if(this.released)return
    this.update(-1)
    this.released=true
    this.draw.removeFromParent()
    this.geometry.dispose()
    this.material.dispose()
  }
}
