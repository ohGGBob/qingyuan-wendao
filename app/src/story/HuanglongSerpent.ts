import {stainPoint,venomAt} from './HuanglongVenomBreach';
import * as T from 'three'
import {serpentBreak} from './HuanglongIceRules'

const {PI,cos,sin,abs,min,max}=Math
const {smootherstep:ease,lerp}=T.MathUtils
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const colour=(n:number)=>new T.Color(n)
type Point=T.Vector3
type Dye=T.Color
type Slice=[number,number,number,number,number]
const pine=0x0a2526,jade=0x245b4c,scale=0x337956,rim=0x87ac70
const robe=0x202033,hem=0x433c54,bronze=0x967243,gold=0xc3a468
const brow=0x182e2c,black=0x060a10,ivory=0xd6cfa0

/** The claw seen through the fire and the hands worn after the reveal
 * come from the same surface. No source images or external models. */
class Plates {
  private xyz:number[]=[]
  private colors:number[]=[]
  private faces:number[]=[]
  constructor(readonly small:boolean){}
  private paint(p:Point,c:Dye){
    this.xyz.push(p.x,p.y,p.z)
    this.colors.push(c.r,c.g,c.b)
  }
  private sheet(nx:number,ny:number,vertex:(a:number,b:number)=>void){
    let prev:number[]=[]
    for(let j=0;j<=ny;j++){
      const row:number[]=[]
      for(let i=0;i<=nx;i++){
        const q=this.xyz.length
        vertex(i/nx,j/ny)
        const start=row[0]*3,p=this.xyz
        if(i&&abs(p[q]-p[start])+abs(p[q+1]-p[start+1])+abs(p[q+2]-p[start+2])<1e-9){
          p.length-=3;this.colors.length-=3;row.push(row[0])
        }else row.push(q/3)
        if(i&&j){
          const a=prev[i-1],b=prev[i],c=row[i-1],d=row[i]
          if(a!==b)this.faces.push(a,c,b)
          if(c!==d)this.faces.push(c,d,b)
        }
      }
      prev=row
    }
  }
  // [height, horizontal centre, depth centre, half width, half depth]
  lathe(rows:Slice[],c:number,count=this.small?12:20,band?: (a:number,t:number)=>Dye){
    this.sheet(count,rows.length-1,(u,t)=>{
      const [y,x,z,w,d]=rows[Math.round(t*(rows.length-1))],a=(u-.5)*PI*2
      this.paint(vec(x+w*sin(a),y,z-d*cos(a)),band?band(a,t):colour(c))
    })
  }
  oval(center:Point,radius:Point,c:number,n=this.small?7:12,shine=1){
    this.sheet(n,Math.ceil(n*.56),(u,t)=>{
      const a=2*PI*u,h=PI*(t-.5),r=cos(h)
      this.paint(center.clone().add(vec(radius.x*r*sin(a),radius.y*sin(h),-radius.z*r*cos(a))),colour(c).multiplyScalar(shine))
    })
  }
  line(nodes:Point[],r:number[],first:number,last=first,n=this.small?6:9){
    const pole=vec(0,1,0),dir=vec(),x=vec(),y=vec()
    this.sheet(n,nodes.length-1,(u,t)=>{
      const i=Math.round(t*(nodes.length-1))
      if(u===0){
        dir.subVectors(nodes[min(i+1,nodes.length-1)],nodes[max(i-1,0)]).normalize()
        if(abs(pole.dot(dir))>.975)pole.set(abs(dir.x)<.9?1:0,0,abs(dir.x)<.9?0:1)
        x.crossVectors(pole,dir).normalize()
        y.crossVectors(dir,x).normalize()
        pole.copy(y)
      }
      const p=nodes[i].clone().addScaledVector(y,r[i]*cos(2*PI*u)).addScaledVector(x,r[i]*sin(2*PI*u))
      this.paint(p,colour(first).lerp(colour(last),t))
    })
  }
  // A curved raised chevron, wound front-first. All panels are modelled,
  // so the jade plates keep their relief in silhouette and in lamplight.
  plate(x:number,y:number,z:number,w:number,h:number,d:number,c:number,trim:number,tilt=0){
    const lo=colour(c),hi=colour(trim)
    this.sheet(this.small?4:8,this.small?3:5,(u,t)=>{
      const a=2*u-1,r=1-a*a,lip=(1-t)**6
      const at=vec(x+a*w*(.89+.11*t),y+(t-.5)*h-.31*h*r+tilt*a,z-r*d*(1-.38*t)-.004*lip)
      this.paint(at,lo.clone().lerp(hi,.45*lip+.13*r).multiplyScalar(1-.43*t))
    })
  }
  finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setIndex(this.faces)
    g.computeVertexNormals();g.computeBoundingSphere()
    return g
  }
}

// One opposable thumb, four staggered digits, raised carpal scales and
// curved keratin. The very end of the longest claw is exactly (0,0,0).
const socket=vec(0,.137,1.16)
function hand(small:boolean){
  const m=new Plates(small),joint=0x135341,knuckle=0x349956,nail=0xbce383
  m.line([vec(0,.098,.32),vec(0,.077,.401),vec(0,.093,.525),vec(0,.101,.609),vec(0,.122,.795),vec(0,.143,.985),socket],
    [.09,.172,.123,.112,.14,.16,.136],knuckle,pine,small?12:18)
  m.oval(vec(0,.073,.386),vec(.22,.143,.171),0x26885a,small?12:19)
  for(let i=0;i<4;i++){
    const y=.18+.016*i,z=.578+.125*i
    for(const side of [-1,1]){
      m.line([vec(side*.121,y-.093,z+.113),vec(side*.075,y+.024,z+.071),vec(0,y+.062,z)],
        [.014,.046,.013],jade,0x599564)
    }
  }
  const tips=[
    vec(-.302,-.159,.232),vec(-.188,-.026,.08),vec(),vec(.17,-.045,.077),vec(.293,-.072,.159),
  ]
  for(let i=0;i<tips.length;i++){
    const tip=tips[i],thumb=i===0
    const base=vec(tip.x*.53,.083+(thumb?-.091:0),.355+(thumb?.094:0))
    const hinge=vec(tip.x*.858,.156+(thumb?-.144:0),tip.z+.217)
    const claw=vec(tip.x*1.104,.093+tip.y*.58,tip.z+.103)
    if(thumb){hinge.x-=.015;claw.x=-.343;claw.y=-.058}
    const crest=hinge.clone().lerp(claw,.46);crest.y+=.017
    const radius=thumb?.053:i===4?.041:.048
    m.line([base,base.clone().lerp(hinge,.58),hinge,crest,claw],
      [radius*1.23,radius*1.15,radius*1.07,radius*.94,radius*.826],joint,knuckle)
    m.oval(hinge,vec(radius*1.065,radius*1.09,radius*1.15),knuckle,small?6:9)
    const lip=claw.clone().lerp(tip,.25);lip.y+=.016;lip.z+=.003
    const end=claw.clone().lerp(tip,.715);end.y+=.018;end.z+=.010
    m.line([claw,lip,end,tip],[radius*.86,radius*.706,radius*.316,0],0x59875b,nail)
    m.line([base.clone().add(vec(0,.055,0)),hinge.clone().add(vec(0,radius,0)),crest.clone().add(vec(0,radius*.85,0))],
      [.008,.012,0],0x45875e,rim,5)
  }
  return m.finish()
}

function lower(small:boolean){
  const m=new Plates(small)
  for(const sign of [-1,1]){
    const x=.241*sign,z=sign*.1
    const p=(dx:number,y:number,dz:number)=>vec(x+sign*dx,y,z+dz)
    m.lathe([
      [.056,x,z,.095,.127],[.187,x,z,.098,.099],[.341,x,z+.026,.119,.112],
      [.526,x,z-.038,.105,.124],[.626,x-.025*sign,z-.064,.12,.132],
      [.83,x*.718,z*.58,.144,.153],[1.058,x*.61,0,.141,.133],
    ],hem,small?12:18,(a,t)=>colour(robe).lerp(colour(hem),.15+.55*sin(a*4+t)**2))
    m.oval(p(0,.085,-.067),vec(.121,.085,.188),pine)
    for(let i=-1;i<=1;i++){
      m.line([p(i*.059,.079,-.127),p(i*.079,.058,-.211),p(i*.088,.038,-.266)],
        [.045,.039,.021],pine,jade)
      m.line([p(i*.088,.038,-.257),p(i*.094,.045,-.289),p(i*.101,.006,-.334+.029*abs(i))],
        [.025,.014,0],0x698063,ivory)
    }
    m.oval(p(-.01,.568,-.151),vec(.114,.133,.06),jade)
    for(let j=0;j<4;j++)m.plate(x,.179+j*.083,z-.062-.003*j,.077,.091,.067,pine,j%2?rim:jade)
    m.plate(x,.586,z-.168,.107,.147,.049,brow,rim)
  }
  // Scraps of the court robe survive below the waist cord. They are not
  // borrowed from the human hero or from the shadow in the previous scene.
  m.lathe([[.687,0,.025,.393,.247],[.941,0,.023,.346,.222],[1.107,0,0,.262,.175],[1.215,0,0,.24,.175]],robe,
    small?17:28,(a,t)=>colour(robe).lerp(colour(hem),.11+.36*(1-t)+.2*cos(8*a)**2))
  m.plate(0,.875,-.193,.157,.499,.096,0x191e2d,bronze)
  m.plate(0,.843,-.226,.077,.304,.073,pine,bronze)
  for(const sign of [-1,1])m.line([vec(.11*sign,1.15,-.138),vec(.167*sign,.929,-.22),vec(.165*sign,.635,-.255)],
    [.013,.016,.004],bronze,gold)
  m.lathe([[1.091,0,0,.271,.197],[1.114,0,0,.28,.201],[1.211,0,0,.268,.2],[1.233,0,0,.254,.191]],
    bronze,small?14:23,(_a,t)=>colour(t>.1&&t<.9?0x493733:gold))
  m.oval(vec(0,1.163,-.19),vec(.093,.074,.043),bronze)
  m.oval(vec(0,1.163,-.224),vec(.056,.048,.026),0x539477)
  return m.finish()
}

function upper(small:boolean){
  const m=new Plates(small)
  m.lathe([[1.124,0,0,.225,.16],[1.32,0,0,.25,.177],[1.55,0,-.009,.31,.198],
    [1.757,0,-.027,.373,.21],[1.944,0,-.03,.416,.204],[2.022,0,-.02,.344,.174],
    [2.132,0,-.035,.158,.136],[2.29,0,-.082,.135,.136],[2.451,0,-.16,.154,.154]],
    jade,small?18:28,(a,t)=>colour(pine).lerp(colour(jade),.1+.54*max(0,cos(a))+.11*sin(6*a+t*3)**2))
  for(let k=0;k<9;k++){
    const y=1.297+k*.109,w=.119+.056*sin(k*.394)
    m.plate(0,y,-.109-.058*sin(k*.32)-.069*max(0,k-7),w,.15,.11,
      k%2?0x587a58:0x4b7152,0xc5bd86)
  }
  for(const sign of [-1,1]){
    const p=(x:number,y:number,z:number)=>vec(x*sign,y,z)
    m.oval(p(.244,1.839,-.138),vec(.166,.161,.118),jade)
    m.oval(p(.417,1.91,0),vec(.156,.165,.18),pine)
    m.line([p(.414,1.955,-.018),p(.505,1.785,-.02),p(.563,1.632,.041),p(.56,1.49,.086)],
      [.137,.138,.105,.104],jade,pine,small?9:15)
    m.oval(p(.56,1.49,.086),vec(.108,.109,.121),pine)
    for(let i=0;i<4;i++){
      const x=.404+i*.048,y=1.959-i*.101
      m.plate(sign*x,y,-.105+.015*i,.128-i*.012,.136,.079,pine,i===1?bronze:rim,-.039*sign)
    }
    for(let i=0;i<5;i++)m.plate(sign*(.21+.014*i),1.382+.137*i,-.112-.014*i,.084+.008*i,.159,.079,
      jade,0x75a87c,.039*sign)
    // Ribbed fan of skin between the upper back and the long neck.
    m.line([p(.292,1.985,.025),p(.288,2.162,.024),p(.241,2.314,-.043),p(.152,2.433,-.097)],
      [.144,.131,.122,.063],pine,jade,small?9:16)
    for(let i=0;i<4;i++)m.line([p(.086,2.084+.065*i,-.137),p(.235,2.082+.073*i,-.104-.012*i),p(.369-.018*i,2.073+.079*i,-.012-.03*i)],
      [.024,.028,.004],jade,i===3?bronze:0x72a879,small?5:8)
  }
  return m.finish()
}

function serpentHead(small:boolean){
  const m=new Plates(small)
  // The head is built from the jaw back, not a human head with tinted skin.
  m.lathe([[2.352,0,-.251,.102,.16],[2.43,0,-.286,.169,.243],[2.506,0,-.26,.219,.235],
    [2.602,0,-.216,.197,.198],[2.663,0,-.173,.132,.121],[2.682,0,-.157,.002,.005]],
    jade,small?16:27,(a,t)=>colour(pine).lerp(colour(0x4e9463),.34+.21*cos(5*a+t*4)+.32*t))
  m.oval(vec(0,2.368,-.38),vec(.158,.046,.192),0x371d25)
  m.oval(vec(0,2.325,-.361),vec(.151,.042,.19),0x617357)
  m.oval(vec(0,2.433,-.452),vec(.152,.065,.135),0x357756)
  for(let i=0;i<3;i++)m.plate(0,2.533+.042*i,-.467+.036*i,.069-.012*i,.07,.037,jade,rim)
  for(const sign of [-1,1]){
    const p=(x:number,y:number,z:number)=>vec(x*sign,y,z)
    m.line([p(.055,2.509,-.456),p(.133,2.549,-.408),p(.218,2.569,-.316),p(.219,2.552,-.207)],
      [.027,.041,.045,.012],brow,jade)
    m.oval(p(.139,2.495,-.414),vec(.068,.052,.049),black)
    m.oval(p(.14,2.497,-.449),vec(.047,.034,.022),0xf2b947,small?9:14,1.48)
    m.oval(p(.14,2.497,-.47),vec(.009,.032,.005),0x0b1712,8)
    m.oval(p(.131,2.507,-.474),vec(.007,.007,.003),0xfff6cf,6,1.72)
    m.oval(p(.061,2.445,-.573),vec(.016,.009,.006),pine,7)
    m.line([p(.103,2.394,-.505),p(.105,2.352,-.512),p(.099,2.311,-.487)],
      [.018,.013,0],0xa59368,ivory)
    m.line([p(.165,2.46,-.405),p(.203,2.444,-.341),p(.252,2.432,-.266),p(.201,2.399,-.155)],
      [.029,.047,.03,0],jade,0x406e55)
  }
  const geo=m.finish()
  geo.translate(0,-2.365,.184)
  return geo
}

const hits=[0,.28,.56],ends=[.09,.37,.65],xAt=[-.52,0,.52]
export class HuanglongSerpent {
  readonly root=new T.Group()
  private readonly standing=new T.Group()
  private readonly torso=new T.Group()
  private readonly claw:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  private readonly head:T.Mesh
  private readonly limbs:T.Mesh[]=[]
  private readonly skin=new T.MeshStandardMaterial({vertexColors:true,metalness:.13,roughness:.54,alphaHash:true})
  private readonly gleam=this.skin.clone()
  private readonly frost={amount:{value:0},source:{value:vec()}}
  private readonly braceEye=vec()
  private readonly braceTurn=new T.Quaternion()
  private readonly braceAxis=socket.clone().negate().normalize()
  private dead=false
  private active=false
  constructor(parent:T.Object3D,private readonly reduced:boolean,compact:boolean){
    this.root.name='罩内 · 碧鳞'
    this.claw=new T.Mesh(hand(compact),this.gleam)
    this.claw.name='雷火间探出的绿爪'
    this.standing.name='雷止后 · 蛇瞳'
    this.standing.position.set(0,24,16.8)
    this.standing.add(new T.Mesh(lower(compact),this.skin),this.torso)
    this.head=new T.Mesh(serpentHead(compact),this.skin)
    this.torso.add(new T.Mesh(upper(compact),this.skin),this.head)
    for(const sign of [-1,1]){
      const limb=new T.Mesh(this.claw.geometry,this.skin)
      limb.scale.set(sign*.784,.784,.784)
      this.limbs.push(limb);this.torso.add(limb)
    }
    this.root.add(this.claw,this.standing)
    this.claw.visible=this.standing.visible=this.root.visible=false
    parent.add(this.root)
    const {amount,source}=this.frost
    this.skin.customProgramCacheKey=()=> 'huanglong-734-frost-v1'
    this.skin.onBeforeCompile=shader=>{
      shader.uniforms.coatIce=amount;shader.uniforms.iceOrigin=source
      shader.vertexShader='varying vec3 frozenAt;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nfrozenAt=(modelMatrix*vec4(transformed,1.)).xyz;')
      shader.fragmentShader='uniform float coatIce; uniform vec3 iceOrigin; varying vec3 frozenAt;\n'+
        shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          if(coatIce>.001){
           vec3 d=(frozenAt-iceOrigin)*vec3(.91,1.,.91);
           float n=sin(23.*d.x-14.*d.y+10.*d.z)*sin(11.*d.z+17.*d.y);
           float f=smoothstep(-.053,.126,2.53*coatIce-.096-length(d)+.071*n);
           float iceEdge=smoothstep(.44,.98,n)*(.13+.87*f);
           vec3 blue=mix(vec3(.09,.329,.526),vec3(.52,.80,.98),.33+.63*iceEdge);
           diffuseColor.rgb=mix(diffuseColor.rgb,blue,.92*f);
          }`)
    }
  }
  get striking(){return this.active}
  tip(out:Point){
    if(this.dead||!this.claw.visible)return out.set(NaN,NaN,NaN)
    return out.copy(this.claw.position)
  }
  private strike(age:number){
    const index=age<hits[1]?0:age<hits[2]?1:2
    const t=age-hits[index],x=xAt[index]
    this.active=t>=0&&age<ends[index]
    const pos=this.claw.position
    let turn=0,roll=0
    const m=this.reduced?.36:1
    if(age<0){
      const f=(age+.39)/.39,g=f*(.28+.72*f)
      pos.set(lerp(-.08,x,g),25.62+.14*sin(PI*f),14.22+1.35*(1-g))
      turn=1-g;roll=.31+.33*turn
    }else if(this.active){
      pos.set(x,25.62,14.22)
      roll=index===1?-.26:index===0?.31:.45
    }else if(index<2){
      const f=(age-ends[index])/(hits[index+1]-ends[index]),a=sin(PI*f)
      pos.set(lerp(x,xAt[index+1],ease(f,0,1)),25.62+(index?-.19:.125)*a,14.22+.51*a)
      roll=lerp(index?-.26:.31,index?.45:-.26,ease(f,0,1))
      turn=(index?-.6:1)*a
    }else{
      const f=ease(age,.65,1.58)
      pos.set(x-.34*f,25.62+.067*sin(2*PI*f)-.13*f,14.22+1.46*f)
      turn=-f;roll=.45+.29*f
    }
    this.claw.rotation.set(-.19-.126*abs(turn)*m,-.19*x+.122*turn*m,roll*m,'YXZ')
    const blink=this.active?sin(PI*t/.09):0
    this.claw.scale.set(1+.037*m*blink,1+.037*m*blink,1-.18*m*blink)
    this.gleam.opacity=ease(age,-.39,-.215)*(1-ease(age,1.25,1.58))
  }
  private unveil(amount:number,clock:number){
    this.standing.position.set(0,24,16.8)
    this.standing.rotation.y=0;this.torso.rotation.x=0;this.torso.position.z=0
    this.frost.amount.value=0;this.skin.roughness=.54;this.skin.emissive.setRGB(0,0,0)
    const breath=(this.reduced?.23:1)*sin(clock*2.13)
    const wake=1-amount
    this.skin.opacity=amount
    this.torso.position.y=.009*breath
    this.head.position.set(0,2.365,-.184)
    this.head.rotation.set(-.105-.12*wake+.018*breath,.062+.056*wake,0)
    for(let j=0;j<2;j++){
      const arm=this.limbs[j],sign=j?1:-1
      arm.rotation.set(-1.044-.171*j+.043*breath,-.16*sign,.094*sign,'YXZ')
      this.weldArm(arm,sign)
    }
  }
  private weldArm(arm:T.Mesh,sign:number){
    arm.position.copy(socket).multiply(arm.scale).applyQuaternion(arm.quaternion).negate()
    arm.position.x+=sign*.56;arm.position.y+=1.49;arm.position.z+=.086
  }
  // Move the revealed mesh itself; no second monster is swapped in for
  // the frozen silhouette. Pivot above the feet so the lunge does not
  // push the legs through the hall floor.
  clash(t:number,frost:number,broken:boolean){
    if(this.dead||!this.standing.visible)return
    const {push,crouch}=serpentBreak(t)
    const h=1.166
    this.standing.position.set(.13*push,24+.024*push,16.8-2.66*push)
    this.standing.rotation.y=.11*push
    this.torso.rotation.x=-crouch
    this.torso.position.y=this.torso.position.y*(1-frost)+h*(1-cos(crouch))
    this.head.rotation.x=lerp(this.head.rotation.x,-.105,frost)
    this.head.rotation.y=lerp(this.head.rotation.y,.062,frost)
    this.torso.position.z=h*sin(crouch)
    for(let j=0;j<this.limbs.length;j++){
      const arm=this.limbs[j]
      arm.rotation.x-=.22*push
      // The same forearm reaches into the black mark. Aim at the fixed leaf
      // in torso space and re-seat the elbow after rotation.
      if(!j&&t>=venomAt.kick&&t<2.48){
       const aim=ease(t,venomAt.kick+.07,2.00)*(1-ease(t,2.28,2.48));
       this.braceEye.copy(stainPoint);
       this.torso.worldToLocal(this.braceEye).sub(vec(-.56,1.49,.086)).normalize();
       this.braceTurn.setFromUnitVectors(this.braceAxis,this.braceEye);
       arm.quaternion.slerp(this.braceTurn,aim);
      }
      // Rotate first, then reconstruct the matching elbow anchor.
      // The separate forearm never floats away when the torso lunges.
      this.weldArm(arm,j?1:-1)
    }
    this.root.updateWorldMatrix(true,true)
    this.nape(this.frost.source.value)
    this.frost.amount.value=frost
    this.skin.roughness=lerp(.54,.63,frost)
    this.skin.emissive.setRGB(.026*frost,.062*frost,.087*frost)
    if(broken)this.standing.visible=this.root.visible=false
  }
  tearingNail(out:Point){return this.shapeVisible?this.limbs[0].localToWorld(out.set(0,0,0)):out.set(Infinity,Infinity,Infinity)}
  nape(out:Point){return this.torso.localToWorld(out.set(0,2.284,.044))}
  tongue(out:Point){return this.head.localToWorld(out.set(0,-.012,-.352))}
  get shapeVisible(){return this.root.visible&&this.standing.visible}
  update(age:number,revealed:number,clock:number){
    if(this.dead)return
    const ok=Number.isFinite(age)&&Number.isFinite(revealed)&&Number.isFinite(clock)&&age>=-.39
    this.active=false
    this.claw.visible=ok&&age<1.58
    this.standing.visible=ok&&age>=1.58&&revealed>0
    this.root.visible=this.claw.visible||this.standing.visible
    if(this.claw.visible)this.strike(age)
    if(this.standing.visible)this.unveil(min(1,revealed),clock)
  }
  dispose(){
    if(this.dead)return
    this.dead=true;this.active=false
    this.root.visible=this.claw.visible=this.standing.visible=false
    this.root.removeFromParent()
    const owned=new Set<T.BufferGeometry>()
    this.root.traverse(n=>{if(n instanceof T.Mesh)owned.add(n.geometry)})
    for(const g of owned)g.dispose()
    this.skin.dispose();this.gleam.dispose()
  }
}
