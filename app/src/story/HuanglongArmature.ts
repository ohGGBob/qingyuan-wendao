import * as T from 'three'

const {sin,cos,PI,atan2,hypot,abs,min,max}=Math
const {smoothstep:s,lerp}=T.MathUtils
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
type Point=T.Vector3
type Pigment=T.Color
const ink=(hex:number)=>new T.Color(hex)
const valid=(p:Point)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)

// The tip of the muzzle is the local origin. Positive Z runs towards the
// tail, so the leading point of the complete animal can meet the veil at
// the caller's exact mark, irrespective of scale or the articulated spine.
const rings=[
  // z, half width, height of the centre, vertical radius
  [0,0,0,0],[.008,.014,.001,.011],[.035,.023,.005,.019],
  [.068,.033,.011,.03],[.104,.051,.022,.048],[.15,.066,.03,.061],
  [.19,.077,.034,.067],[.236,.102,.039,.085],[.284,.124,.043,.114],
  [.352,.144,.048,.138],[.43,.153,.056,.152],[.51,.151,.05,.152],
  [.585,.143,.037,.145],[.652,.121,.021,.125],[.71,.097,.007,.096],
  [.777,.084,-.003,.073],[.85,.078,-.009,.061],[.928,.067,-.013,.049],
  [1.012,.056,-.019,.039],[1.09,.045,-.024,.03],[1.16,.032,-.027,.021],
  [1.22,.016,-.029,.012],[1.25,0,-.03,0],
]
const pivots=[0,.18,.465,.637,.747,.852,.956,1.064,1.166]
const full=2*PI
function surface(z:number,angle:number,lift=0){
  let i=1
  while(i<rings.length-1&&z>rings[i][0])i++
  const a=rings[i-1],b=rings[i],t=(z-a[0])/(b[0]-a[0])
  return v(sin(angle)*(lerp(a[1],b[1],t)+lift),
    lerp(a[2],b[2],t)+cos(angle)*(lerp(a[3],b[3],t)+lift),z)
}

/** One coloured and skinned surface, including claws and individual
 * overlapping teardrop scutes. No private lights, textures or callbacks. */
function sculpt(compact:boolean){
  const xyz:number[]=[],rgb:number[]=[],index:number[]=[],joints:number[]=[],weights:number[]=[]
  const bones:T.Bone[]=[],rests:Point[]=[]
  const hinge=(name:string,rest:Point,parent:number)=>{
    const b=new T.Bone()
    b.name=name;b.position.copy(rest)
    if(parent>=0){b.position.sub(rests[parent]);bones[parent].add(b)}
    rests.push(rest);bones.push(b)
    return bones.length-1
  }
  pivots.forEach((d,i)=>hinge('甲脊 '+i,v(0,i<3?.012:i===3?.006:-.019,d),i-1))
  const write=(p:Point,c:Pigment,node=-1)=>{
    xyz.push(p.x,p.y,p.z);rgb.push(c.r,c.g,c.b)
    if(node>=0){joints.push(node,0,0,0);weights.push(1,0,0,0);return}
    let i=0
    while(i+1<pivots.length&&p.z>pivots[i+1]+.04)i++
    const j=min(pivots.length-1,i+1),w=i===j?0:s(p.z,pivots[j]-.04,pivots[j]+.04)
    joints.push(i,j,0,0);weights.push(1-w,w,0,0)
  }
  const grid=(nx:number,ny:number,build:(u:number,t:number)=>void)=>{
    // Weld a cylinder seam and any fully collapsed end ring while the
    // part is still local.  A single pole avoids black zero-normal pinholes.
    let previous:number[]=[]
    for(let y=0;y<=ny;y++){
      const row:number[]=[]
      for(let x=0;x<=nx;x++){
        const j=xyz.length
        build(x/nx,y/ny)
        const k=row[0]*3
        if(x&&abs(xyz[j]-xyz[k])+abs(xyz[j+1]-xyz[k+1])+abs(xyz[j+2]-xyz[k+2])<1e-9){
          xyz.length-=3;rgb.length-=3;joints.length-=4;weights.length-=4
          row.push(row[0])
        }else row.push(j/3)
        if(x&&y){
          const a=previous[x-1],b=previous[x],c=row[x-1],d=row[x]
          if(a!==b)index.push(a,c,b)
          if(c!==d)index.push(c,d,b)
        }
      }
      previous=row
    }
  }
  const tube=(path:Point[],widths:number[],color:Pigment,node:number,sides=compact?6:9)=>{
    const axis=v(1,0,0),dir=v(),side=v(),up=v()
    grid(sides,path.length-1,(u,t)=>{
      const k=Math.round(t*(path.length-1))
      if(u===0){
        dir.subVectors(path[min(path.length-1,k+1)],path[max(0,k-1)]).normalize()
        if(abs(dir.dot(axis))>.97)axis.set(0,1,0)
        side.crossVectors(axis,dir).normalize()
        up.crossVectors(dir,side).normalize()
        axis.copy(up)
      }
      const r=widths[k]
      const p=path[k].clone().addScaledVector(up,r*cos(full*u)).addScaledVector(side,r*sin(full*u))
      write(p,color.clone().multiplyScalar(.76+.24*t),node)
    })
  }
  const oval=(centre:Point,r:Point,c:Pigment,node:number,n=compact?6:10)=>{
    grid(n,Math.ceil(n*.6),(u,t)=>{
      const d=(t-.5)*PI
      write(centre.clone().add(v(sin(full*u)*cos(d)*r.x,cos(full*u)*cos(d)*r.y,sin(d)*r.z)),c,node)
    })
  }

  // Overlapping slate-black armour, with a dark pocket at the root and
  // a broken cold line on the trailing bevel. Smaller rows nest down the tail.
  grid(compact?17:26,rings.length-1,(u,t)=>{
    const z=rings[Math.round(t*(rings.length-1))][0],a=(u-.5)*full
    const p=surface(z,a)
    const c=ink(0x070b10).lerp(ink(0x2c2626),s(-cos(a),.07,.94))
    write(p,c)
  })
  function scute(z0:number,length:number,arc:number,half:number,height:number,tint:number){
    const narrow=abs(arc)>1.49
    const base=ink(0x080e17),plate=ink(0x243343),lip=ink(0x748b9c)
    const nu=compact?4:6,rows=compact?[0,.46,.83,1]:[0,.29,.63,.84,.94,1]
    grid(nu,rows.length-1,(u,k)=>{
      const f=rows[Math.round(k*(rows.length-1))],x=2*u-1
      const ridge=1-abs(x)
      const width=(.82+.19*sin(PI*f))*(1-.91*f**5)
      const z=z0+length*(f-.115*x*x*sin(f*PI))
      const a=arc+x*half*width
      const d=height*(.17+.6*f+.44*ridge)*(.63+.37*(1-x*x))*(.35+.65*s(f,0,.3))
      const c=base.clone().lerp(plate,min(1,.09+.66*f+.32*ridge))
      // Break the bevel on one side. A uniform pale edge on every
      // scale turns the back into a bright crosshatch at recoil distance.
      const catchEdge=(.56+.44*cos(arc*2.6+.85*x+z0*18.))
      const edge=(compact?f>.79:f>.87)?(f===1?.024:.53*catchEdge):0
      c.lerp(lip,edge+.108*ridge*ridge*f).multiplyScalar(tint*(narrow?.81:1))
      write(surface(z,a,d),c)
    })
  }
  const rows=[
    // start, length, angular span from the ridge, number across each side, relief
    [.068,.066,.95,2,.005],[.111,.075,.95,2,.007],[.153,.077,1.19,3,.009],
    [.191,.096,1.67,4,.011],[.246,.105,1.82,4,.014],[.311,.117,1.94,5,.018],
    [.385,.124,1.97,5,.019],[.461,.126,1.97,5,.019],[.541,.122,1.91,5,.019],
    [.619,.116,1.85,4,.017],[.688,.108,1.93,4,.015],[.757,.107,2.16,4,.013],
    [.823,.103,2.22,3,.012],[.89,.099,2.25,3,.011],[.953,.094,2.32,3,.01],
    [1.012,.096,2.35,3,.01],[1.071,.084,2.26,2,.008],[1.125,.081,2.26,2,.006],
    [1.172,.075,2.05,2,.004],
  ]
  rows.forEach(([start,len,span,number,lift],i)=>{
    const m=compact?max(1,number-1):number
    const step=span/m
    for(let j=-m;j<=m;j++){
      const theta=(j+.5*(i%2))*step
      if(abs(theta)>span+.001)continue
      const roll=abs(theta/span)
      scute(start+(.5-roll)*.097*len,len*(1-.064*roll),theta,.603*step,lift,
        .88+.14*cos(2.1*i+3.2*j)+.11*(1-roll))
    }
  })

  // Tapered snout, dark canthus, a small amber iris and one glint.
  for(const sign of [-1,1]){
    const pt=(x:number,y:number,z:number)=>v(sign*x,y,z)
    oval(pt(.011,.004,.019),v(.006,.003,.01),ink(0x030407),0)
    tube([pt(.013,-.004,.013),pt(.026,-.007,.054),pt(.04,-.004,.087),pt(.053,.003,.117)],
      [.001,.0023,.0024,0],ink(0x030507),0,5)
    oval(pt(.053,.035,.124),v(.013,.018,.021),ink(0x070a0d),0)
    oval(pt(.062,.035,.12),v(.006,.011,.012),ink(0xffad41).multiplyScalar(1.28),0)
    oval(pt(.066,.036,.117),v(.004,.008,.005),ink(0x090608),0)
    oval(pt(.069,.041,.114),v(.0021,.0023,.003),ink(0xfff2ce).multiplyScalar(2.1),0,6)
    tube([pt(.037,.045,.089),pt(.056,.057,.118),pt(.067,.056,.15),pt(.075,.049,.179)],
      [.003,.009,.011,0],ink(0x475866),0)
    oval(pt(.064,.026,.171),v(.009,.019,.014),ink(0x19191c),0)
  }

  // Hooked hands are gathered in flight and open on the last reach. Their
  // long middle claws remain behind the muzzle even when fully extended.
  const limbs=[]
  for(const fore of [true,false])for(const sign of [-1,1]){
    const p=(x:number,y:number,z:number)=>v(sign*x,y,z)
    const base=fore?p(.092,-.021,.3):p(.104,-.025,.564)
    const knee=fore?p(.149,-.10,.355):p(.137,-.098,.507)
    const wrist=fore?p(.143,-.169,.218):p(.136,-.169,.652)
    const pad=fore?p(.143,-.181,.182):p(.137,-.17,.704)
    const arm=hinge(fore?'肩':'胯',base,fore?1:2)
    const paw=hinge(fore?'肘':'踝',knee,arm)
    limbs.push({fore,sign,arm:bones[arm],paw:bones[paw]})
    // Round the join where the far shoulder emerges from beneath the
    // armour. It remains covered even when the animal rolls on recoil.
    oval(base,v(.047,.055,.061),ink(0x21242a),arm)
    tube([base,knee.clone().lerp(base,.55),knee],[.055,fore?.046:.056,.036],ink(0x292831),arm)
    oval(knee,v(.036,.033,.038),ink(0x1a2029),arm)
    tube([knee,knee.clone().lerp(wrist,.52),wrist,pad],[.037,.034,.025,.021],ink(0x393134),paw)
    oval(pad,v(.034,.024,.035),ink(0x252226),paw)
    for(let j=0;j<3;j++){
      const q=knee.clone().lerp(wrist,.17+.205*j)
      q.x+=sign*.023;q.y+=.009
      oval(q,v(.016,.021,.026),ink(0x1f2d39),paw,compact?5:7)
    }
    for(let i=0;i<4;i++){
      const n=i-1.5,dir=fore?-1:1
      const base=pad.clone().add(p(n*.014,-.003,dir*.011))
      const toe=pad.clone().add(p(n*.018,-.011,dir*(.041-.004*abs(n))))
      tube([base,toe],[.011,.0086],ink(0x392f2b),paw,6)
      const tip=toe.clone().add(p(n*.002,fore?-.043:-.026,dir*(fore?.047:.029)*(1-.19*abs(n))))
      const peak=toe.clone().lerp(tip,.53);peak.y+=.013
      tube([toe,peak,tip],[.0089,.0066,0],ink(0xb3aa94),paw,compact?5:7)
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  g.computeVertexNormals()
  // The silver is a stationary luminous wall. Let its cold edge catch
  // the scales on approach and travel off the snout on recoil. This is
  // local to the skinned material, not a flashing light in the hall.
  const silver={value:0}
  const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.20,roughness:.46})
  material.customProgramCacheKey=()=>'huanglong-armour-reflection-v1'
  material.onBeforeCompile=shader=>{
    shader.uniforms.hallReflection=silver
    shader.vertexShader='varying vec3 armourRest;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n armourRest=position;')
    shader.fragmentShader='varying vec3 armourRest;\nuniform float hallReflection;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      vec3 gaze=normalize(vViewPosition);
      vec3 silverDir=mat3(viewMatrix)*normalize(vec3(-.14,.31,-1.));
      float glancing=1.-smoothstep(.056,.63,abs(dot(normal,gaze)));
      float front=smoothstep(-.24,.80,dot(normal,silverDir));
      float high=smoothstep(-.073,.032,armourRest.y);
      float nose=1.-smoothstep(.087,.74,armourRest.z);
      float cobalt=smoothstep(.002,.052,diffuseColor.b);
      // The warm catchlight belongs to the tiny iris, not the whole head.
      float iris=smoothstep(.45,.95,diffuseColor.r)*nose;
      float film=glancing*(.10+.23*high+.36*hallReflection*nose);
      float plate=cobalt*front*(.041+.29*nose*hallReflection);
      outgoingLight+=vec3(.37,.68,.89)*(film*(.16+.46*front)+plate)*(1.-iris);
      outgoingLight+=vec3(.33,.12,.021)*iris;
      #include <opaque_fragment>`)
  }
  const mesh=new T.SkinnedMesh(g,material)
  mesh.name='乌甲 · 鳞身'
  mesh.frustumCulled=false
  mesh.add(bones[0])
  mesh.bind(new T.Skeleton(bones))
  return {mesh,bones,limbs,silver}
}

export class HuanglongArmature {
  readonly root=new T.Group()
  private readonly body:ReturnType<typeof sculpt>
  private disposed=false
  constructor(parent:T.Object3D,private reduced:boolean,compact:boolean){
    this.body=sculpt(compact)
    this.root.name='乌甲灵兽'
    this.root.add(this.body.mesh)
    this.root.visible=false
    parent.add(this.root)
  }
  /** Leading point in the caller's coordinates. No stale mark after hiding. */
  nose(out:Point){
    if(this.disposed||!this.root.visible)return out.set(NaN,NaN,NaN)
    return out.copy(this.root.position)
  }
  /** 0: leaving the bag, 1: nose against the unmoving veil,
   * 2: recoil over; the director decides when to hide the animal. */
  update(origin:Point,contact:Point,rebound:Point,normalizedProgress:number,clock:number){
    if(this.disposed)return
    const p=normalizedProgress
    this.root.visible=p>=0&&Number.isFinite(p)&&Number.isFinite(clock)&&valid(origin)&&valid(contact)&&valid(rebound)
    this.body.silver.value=0
    if(!this.root.visible)return
    const a=min(1,p),r=min(1,max(0,p-1)),m=this.reduced?.28:1
    const rise=sin(PI*a),fall=sin(PI*r)*(1-s(r,.72,1))
    const flight=a+.048*sin(full*a)
    const release=1-(1-r)**1.62
    const z=this.root.position
    if(p===1)z.copy(contact)
    else if(p>=2)z.copy(rebound)
    else if(p<1){
      z.lerpVectors(origin,contact,flight)
      z.y+=.195*rise
    }else{
      z.lerpVectors(contact,rebound,release)
      z.y+=.69*fall
    }
    this.body.silver.value=1-s(z.distanceTo(contact),.065,1.13)
    // Unfold out of the belt pouch; a full-size tail at the start
    // would pass back through its owner during the first quarter second.
    const d=hypot(contact.x-origin.x,contact.z-origin.z)
    const form=min(1,.058+flight*d/1.27)
    const reach=s(a,.1,.47),brake=s(a,.78,1)
    const compression=brake*(1-s(r,.012,.24))
    const curl=1-reach, recoil=s(r,0,.16)*(1-s(r,.27,.84))
    const lean=1-brake
    const heading=atan2(origin.x-contact.x,origin.z-contact.z)
    const pitch=atan2(contact.y-origin.y,hypot(contact.x-origin.x,contact.z-origin.z))
    const settle=sin(clock*6.2)*.026*m
    this.root.rotation.set(
      lean*(pitch*(.62+.38*curl)+.08*cos(PI*a))+.23*recoil*m-.11*fall,
      heading*lean*(.73+.27*curl)+.24*fall*m,
      m*(-.11*rise+.69*recoil-.16*fall),'YXZ')
    this.root.scale.set(form*(1+.055*compression),form*(1+.06*compression),form*(1-.125*compression))
    const {bones,limbs}=this.body
    bones[1].rotation.set(-.09*compression-.21*curl,.065*rise*m,.095*recoil*m)
    bones[2].rotation.set(.096*rise-.19*compression,.085*fall*m,-.135*recoil*m)
    for(let i=3;i<pivots.length;i++){
      const phase=(i-3)/5
      const ripple=sin(4.6*a+6.33*r-4.01*phase)
      const impulse=s(r,.012+phase*.089,.16+phase*.113)*(1-s(r,.21+phase*.09,.68+phase*.121))
      bones[i].rotation.set(
        -.29*curl-.054+(.084*ripple-.127*impulse)*m,
        m*(.095*ripple-.049*rise+.126*impulse+phase*settle),
        0)
    }
    for(const {fore,sign,arm,paw} of limbs){
      const offset=.064*sign*rise*m
      arm.rotation.set(fore?-.94*curl+(.048-.157*rise)*reach+.288*brake-.56*recoil+offset:.46*curl-.34*reach+.8*recoil-offset,
        fore?-.062*sign:.046*sign,sign*(.09*reach+.13*recoil))
      paw.rotation.set(fore?.125*reach+.108*brake-.42*compression-.68*recoil:.34*recoil,
        0,sign*(.048*rise+.17*recoil))
    }
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true;this.root.visible=false;this.root.removeFromParent()
    this.body.mesh.geometry.dispose()
    this.body.mesh.material.dispose()
    this.body.mesh.skeleton.dispose()
  }
}
