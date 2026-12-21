import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, DynamicDrawUsage,
  Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, OctahedronGeometry,
  SphereGeometry, TorusGeometry, Vector3,
} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {PI,sin,cos,min,max}=Math
const tau=2*PI
const sat=(n:number)=>min(1,max(0,n))
const ease=(n:number)=>{const q=sat(n);return q*q*(3-2*q)}
const v=(...args:[number?,number?,number?])=>new Vector3(...args)
const up=v(0,1,0)
const meshData=(xyz:number[],rgb:number[],faces:number[])=>{
 const g=new BufferGeometry()
 g.setAttribute('position',new BufferAttribute(new Float32Array(xyz),3))
 g.setAttribute('color',new BufferAttribute(new Float32Array(rgb),3))
 g.setIndex(faces);g.computeVertexNormals()
 return g
}

/** A folded leaf with a raised silver edge and a fine, bright central vein.
 * Both whorls share a single instanced draw, including their opening motion. */
function lotusPetal(){
 const xyz:number[]=[],rgb:number[]=[],faces:number[]=[]
 const steps=14,across=8
 for(let i=0;i<=steps;i++){
  const t=i/steps,p=Math.pow(max(.00001,sin(t*PI)),.67)
  for(let j=0;j<=across;j++){
   const q=j/across*2-1,rim=q*q
   const y=.018+.31*t*t+.093*rim*p-.036*(j===4?0:1)*p
   xyz.push(q*.316*p*(1.23-.32*t),y,.073+1.43*t)
   const glint=t*.57+.21*rim+(j===4?.26:0)
   rgb.push(.29+.67*glint,.54+.55*glint,.64+.49*glint)
   if(i&&j){
    const d=i*(across+1)+j,c=d-1,b=d-across-1,a=b-1
    faces.push(a,c,b,b,c,d)
   }
  }
 }
 return meshData(xyz,rgb,faces)
}

// Four weathered crests lead four intact ones. Each peak starts separately;
// all eight share the same collision height only after the caesura and merge.
function peak(n:number){
 const chips=n<4,xyz:number[]=[],rgb:number[]=[],faces:number[]=[],around=13
 const radius=chips?[.49,.76,.63,.54,.53,.47,.008]:[.5,.74,.59,.53,.34,.21,.009]
 const height=chips?1.44+.21*sin(n*3.17):2.65+.39*cos(n*2.99)
 const levels=[0,.126,.32,.58,.77,.92,1]
 for(let i=0;i<radius.length;i++)for(let j=0;j<around;j++){
  const a=tau*j/around,t=levels[i],stripe=sin(j*47.83+n*2.31)
  const r=radius[i]*(1+.176*stripe+.079*sin(14.5*j+i*3.47))
  const torn=chips&&i>=4?.16*sin(43.1*j+3*n)*(i===6?.13:1):0
  xyz.push(r*sin(a)+.13*sin(3.87*n)*t*t,height*t+torn,r*cos(a)+.091*sin(4.13*n)*t)
  const c=(.63+.27*stripe)*(.41+.53*t)*(chips?.53:1)
  rgb.push(.051+.118*c,.107+.58*c,.111+.28*c)
  if(i){
   const c=i*around+j,d=i*around+(j+1)%around,a=c-around,b=d-around
   faces.push(a,b,c,b,d,c)
  }
 }
 const top=(radius.length-1)*around
 for(let i=1;i<around-1;i++)faces.push(0,i+1,i,top,top+i,top+i+1)
 return meshData(xyz,rgb,faces)
}

/** The eight silhouettes here are artistic variations, not canon species.
 * Fuse each animal's pieces once. An eight-way summon should not be 100+
 * new state changes on mobile. The nose is local -Z; +X rotation lifts it. */
function makeShadow(i:number,mat:MeshBasicMaterial){
 const actor=new Group(),parts:BufferGeometry[]=[]
 const skin=0x47bc85,bone=0xc6ffd9,amber=0xffdc78,pelt=0x227b68
 const body=new SphereGeometry(1,10,7),leaf=new OctahedronGeometry(1),spike=new ConeGeometry(1,2,7)
 const dummy=new Object3D()
 const piece=(shape:BufferGeometry,colour:number,pos:Vector3,scale:Vector3,rx=0,ry=0,rz=0)=>{
  dummy.position.copy(pos);dummy.scale.copy(scale);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix()
  const g=shape.index?shape.toNonIndexed():shape.clone()
  g.applyMatrix4(dummy.matrix);g.deleteAttribute('uv')
  const posAttr=g.getAttribute('position'),tint=new Color(colour)
  const colours=new Float32Array(posAttr.count*3)
  for(let j=0;j<posAttr.count;j++){
   const value=.73+sat((posAttr.getY(j)+.15)*1.37)*.48
   colours.set([tint.r*value,tint.g*value,tint.b*value],3*j)
  }
  g.setAttribute('color',new BufferAttribute(colours,3));parts.push(g)
 }
 const wide=i===1||i===5||i===0,r=wide?.173:.131
 piece(body,skin,v(0,.255,.039),v(r,.148,.39),.19)
 piece(body,pelt,v(0,.258,.453),v(.061,.071,.232),-.34)
 piece(leaf,bone,v(0,.36,.677),v(.057,.081,.23),-.52)
 piece(body,skin,v(0,.378,-.206),v(.12,.195,.143),-.48)
 piece(body,skin,v(0,.49,-.33),v(.139,.118,.161))
 piece(leaf,bone,v(0,.464,-.477),v(.096,.082,.122))
 for(const sign of [-1,1]){
  piece(body,amber,v(sign*.107,.518,-.399),v(.028,.024,.043),-.10,sign*.5)
  piece(spike,bone,v(sign*.09,.611,-.281),v(.035,.104+.02*(i%4),.042),.58,0,-sign*.34)
  if(i===1||i===5||i===4){
   piece(spike,bone,v(sign*.149,.632,-.262),v(.025,.123,.035),.48,0,-sign*.72)
  }
  if(i===2||i===6){
   piece(leaf,bone,v(sign*.17,.486,-.245),v(.133,.039,.145),0,-sign*.64,sign*.29)
  }
  if(i===0||i===3||i===7){
   for(let k=0;k<3;k++)piece(leaf,k===0?bone:skin,v(sign*(.28-.042*k),.418-.022*k,.074+.109*k),v(.28,.042,.095),0,-sign*.32,sign*(.56-.15*k))
  }
  // Alternate forelegs extended and folded. Their tips lead the lunge.
  piece(leaf,skin,v(sign*r,.249,-.3),v(.064,.066,.224),i%2?.29:-.42)
  piece(leaf,bone,v(sign*r,i%2?.314:.162,-.492),v(.046,.046,.092),.17)
  piece(leaf,pelt,v(sign*r,.139,.285),v(.075,.195,.069),-.56)
  piece(leaf,bone,v(sign*r,.023,.378),v(.057,.043,.115),0)
 }
 const combined=mergeGeometries(parts)
 for(const g of [body,leaf,spike,...parts])g.dispose()
 const mesh=new Mesh(combined,mat);mesh.renderOrder=7
 actor.name='绿尺兽影 '+(i+1);actor.add(mesh);actor.visible=false
 return actor
}

/** Fixed-allocation, tapered jets. Four mouths breathe, four forepaws
 * lunge. The numerical split is visual staging; only a successful invocation
 * starts it. A single small red thread represents the paid strain. */
class LotusJets {
 private readonly points=10
 private readonly sides=5
 private readonly capacity=22*this.points*this.sides
 private readonly geo=new BufferGeometry()
 private readonly pos=new BufferAttribute(new Float32Array(this.capacity*3),3).setUsage(DynamicDrawUsage)
 private readonly rgb=new BufferAttribute(new Float32Array(this.capacity*3),3).setUsage(DynamicDrawUsage)
 private readonly ink=new MeshBasicMaterial({transparent:true,vertexColors:true,opacity:.88,depthWrite:false,toneMapped:false,side:DoubleSide,forceSinglePass:true})
 readonly mesh=new Mesh(this.geo,this.ink)
 private readonly tangent=v()
 private readonly x=v()
 private readonly y=v()
 private readonly p=v()
 private count=0
 constructor(){
  const faces:number[]=[]
  for(let i=0;i<this.capacity;i+=this.points*this.sides){
   for(let j=1;j<this.points;j++)for(let k=0;k<this.sides;k++){
    const a=i+(j-1)*this.sides+k,b=i+(j-1)*this.sides+(k+1)%this.sides
    faces.push(a,b,a+this.sides,b,b+this.sides,a+this.sides)
   }
  }
  this.geo.setAttribute('position',this.pos);this.geo.setAttribute('color',this.rgb);this.geo.setIndex(faces)
  this.mesh.visible=this.mesh.frustumCulled=false;this.mesh.renderOrder=8
  this.mesh.name='银莲 · 灵火与托影'
 }
 begin(){this.count=0}
 stream(start:Vector3,end:Vector3,phase:number,width:number,seed:number,kind:'offering'|'fire'|'crest'){
  if(width<.003||this.count+this.points*this.sides>this.capacity)return
  this.tangent.subVectors(end,start)
  if(this.tangent.lengthSq()<.0001)return
  this.x.crossVectors(this.tangent,up)
  if(this.x.lengthSq()<.0001)this.x.set(1,0,0)
  this.x.normalize();this.y.crossVectors(this.tangent,this.x).normalize()
  for(let i=0;i<this.points;i++){
   const t=i/(this.points-1),k=sin(PI*t),a=phase+seed+6*t
   const radius=width*(.035+k*(1.11-.39*t))*(.91+.11*cos(t*17-phase))
   const turn=kind==='fire'?.061:kind==='crest'?.12:.048
   this.p.lerpVectors(start,end,t).addScaledVector(this.x,turn*k*cos(a)).addScaledVector(this.y,turn*k*sin(a))
   const pulse=.65+.28*cos(phase-11*t+seed)+.06*k
   for(let j=0;j<this.sides;j++){
    const theta=tau*j/this.sides,rx=radius*sin(theta),ry=radius*cos(theta)
    const q=this.p,x=this.x,y=this.y
    this.pos.setXYZ(this.count,q.x+rx*x.x+ry*y.x,q.y+rx*x.y+ry*y.y,q.z+rx*x.z+ry*y.z)
    if(kind==='offering')this.rgb.setXYZ(this.count,1,.072+.136*pulse,.077+.097*k)
    else if(kind==='crest')this.rgb.setXYZ(this.count,.25+.61*pulse,1,.48+.31*pulse)
    else this.rgb.setXYZ(this.count,.14+.67*pulse,1,.16+.58*(1-t))
    this.count++
   }
  }
 }
 end(){
  this.mesh.visible=!!this.count
  this.geo.setDrawRange(0,this.count/(this.points*this.sides)*(this.points-1)*this.sides*6)
  if(!this.count)return
  for(const field of [this.pos,this.rgb]){
   field.clearUpdateRanges();field.addUpdateRange(0,this.count*3);field.needsUpdate=true
  }
 }
}

export type LotusPhase='off'|'ready'|'falling'|'loaded'|'supported'|'settled'|'failed'

/** All changes are downstream of the trial state. No actor reads, trigger
 * tests, charge changes or independent animation clocks are hidden here. */
export class SilverLotusVisual {
 readonly root=new Group()
 readonly lotus=new Group()
 readonly ruler=new Group()
 readonly stone=new Group()
 readonly shadows:Group[]=[]
 readonly chargeOrigin=v()
 private readonly peaks:Mesh[]=[]
 private readonly petals=new InstancedMesh(lotusPetal(),new MeshStandardMaterial({
  vertexColors:true,metalness:.39,roughness:.32,emissive:0x435f71,emissiveIntensity:.33,side:DoubleSide
 }),20)
 private readonly oldJade=new MeshStandardMaterial({vertexColors:true,metalness:.14,roughness:.81,emissive:0x153926,emissiveIntensity:.19})
 private readonly newJade=new MeshStandardMaterial({vertexColors:true,metalness:.27,roughness:.61,emissive:0x347346,emissiveIntensity:.41})
 private readonly grain=new MeshStandardMaterial({color:0x388e5c,roughness:.44,metalness:.18,emissive:0x1a6125})
 private readonly edge=new MeshStandardMaterial({color:0xdec689,metalness:.71,roughness:.31,emissive:0x613807,emissiveIntensity:.24})
 private readonly rim=new Mesh(new TorusGeometry(.71,.012,5,64),new MeshBasicMaterial({color:0xceeaff,transparent:true,depthWrite:false}))
 private readonly jets=new LotusJets()
 private readonly dummy=new Object3D()
 private readonly a=v()
 private readonly b=v()
 private readonly c=v()
 private readonly d=v()
 constructor(scene:Object3D){
  this.root.name='八灵尺 · 翠峰合势'
  scene.add(this.root)
  this.root.add(this.lotus,this.stone,this.jets.mesh)
  this.lotus.add(this.ruler,this.petals,this.rim)
  this.petals.frustumCulled=false;this.petals.instanceMatrix.setUsage(DynamicDrawUsage)
  this.rim.rotation.x=PI/2;this.rim.position.y=.135
  const ruler=new Mesh(new BoxGeometry(.131,.139,.91),this.grain)
  this.ruler.add(ruler);this.ruler.position.y=.235
  const scale=new BoxGeometry(.133,.006,.018)
  for(let i=0;i<7;i++){
   const line=new Mesh(scale,this.edge)
   line.position.set(0,.072,.263-.0875*i);this.ruler.add(line)
  }
  for(const side of [-1,1]){
   const cap=new Mesh(new BoxGeometry(.148,.154,.036),this.edge)
   cap.position.z=.426*side;this.ruler.add(cap)
  }
  const mist=new MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.80,depthWrite:false,toneMapped:false})
  for(let i=0;i<8;i++){
   const rock=new Mesh(peak(i),i<4?this.oldJade:this.newJade)
   rock.name=i<4?'残翠峰':'翠峰';rock.castShadow=true;this.stone.add(rock);this.peaks.push(rock)
   const shadow=makeShadow(i,mist)
   this.shadows.push(shadow);this.root.add(shadow)
  }
  this.clear()
 }
 clear(){
  this.root.visible=this.lotus.visible=this.stone.visible=false
  this.jets.begin();this.jets.end()
  this.stone.rotation.y=0
  for(const f of this.shadows)f.visible=false
 }
 draw(phase:LotusPhase,now:number,dt:number,opening:number,flight:number,pressure:number,held:number){
  if(phase==='off')return
  const active=phase==='supported'||phase==='settled',gather=ease(flight/.36)
  const bloom=.12+.88*ease(opening/.37),strain=phase==='loaded'?pressure:0
  this.root.visible=this.lotus.visible=true;this.stone.visible=phase!=='ready'
  // Force closes the gap between the two tiers. Do not let the lotus
  // expand through the underside of the object it is bearing.
  for(let i=0;i<20;i++){
   const inner=i>=10,angle=i*PI/5+(inner?.31:0),petal=this.dummy
   petal.position.set(0,inner?.037:0,0)
   petal.rotation.set((inner?-.044:.033)+pressure*.13+(1-bloom)*(-.78)+.016*sin(now*3+i),angle,0,'YXZ')
   petal.scale.set((inner?.72:1)*bloom,(inner?.77:.71)*(1-pressure*.22),(inner?.71:1)*bloom)
   petal.updateMatrix();this.petals.setMatrixAt(i,petal.matrix)
  }
  this.petals.instanceMatrix.needsUpdate=true
  this.rim.scale.setScalar(bloom*(1+.08*sin(3.1*now)))
  const rim=this.rim.material
  rim.opacity=.53+.17*sin(3.6*now);rim.color.setRGB(.65+.24*strain,.92-.57*strain,1-.75*strain)
  this.ruler.rotation.set(.14,opening*.79+(active?tau*ease(held/.40):0),-.09,'YXZ')
  this.ruler.scale.setScalar(bloom*(1+(active?.21*sin(min(1,held/.6)*PI):0)))
  this.grain.emissiveIntensity=active?.62+.47*(1-ease(held/.81)):.39
  this.stone.rotation.y+=dt*(active?.23:phase==='falling'?.53:.08)
  const flash=sin(PI*gather)
  this.newJade.emissiveIntensity=.42+.81*flash+(active?.2:0)
  this.oldJade.emissiveIntensity=.16+.53*flash
  for(let i=0;i<8;i++){
   const a=(i%4)*PI*.5+(i>=4?PI*.25:0)
   const rock=this.peaks[i],r=.53+(1-gather)*(1.26+.12*cos(i*3.13))
   rock.position.set(sin(a)*r,-.93+(1-gather)*(.32*cos(i*2.58)),cos(a)*r)
   rock.rotation.y=.51*i+(1-gather)*.41
   rock.scale.setScalar(.81+.19*gather)
  }
  this.jets.begin()
  if(active){
   if(held<.21){
    const aim=this.a.copy(this.lotus.position).add(this.ruler.position)
    const low=ease((held-.063)/.14),high=ease(held/.141)
    this.b.lerpVectors(this.chargeOrigin,aim,low);this.c.lerpVectors(this.chargeOrigin,aim,high)
    this.jets.stream(this.b,this.c,held*14,.052,0,'offering')
   }
   for(let i=0;i<8;i++){
    const animal=this.shadows[i],a=i*PI/4,pounce=i%2!==0
    const k=ease((held-.052-(i%4)*.018)/.36),strike=ease((held-.265)/.29)
    const lunge=pounce?sin(PI*min(1,strike))*.31:0
    const radius=.096+k*(pounce?1.73:2.24)-lunge
    animal.visible=true
    animal.position.set(this.lotus.position.x+sin(a)*radius,
      this.lotus.position.y+.198+k*(-.61+.041*sin(now*4.32+i))+lunge*.31,
      this.lotus.position.z+cos(a)*radius)
    animal.rotation.set(.08+k*(pounce?.38:.21)+lunge*.61,a,k*.056*sin(now*3.67+i),'YXZ')
    animal.scale.setScalar(.106+1.30*k)
    if(strike<=.006)continue
    const tip=this.a.set(0,.464,-.58).applyQuaternion(animal.quaternion)
      .multiplyScalar(animal.scale.x).add(animal.position)
    const target=this.b.set(this.stone.position.x+sin(a)*1.086,this.stone.position.y-.58,this.stone.position.z+cos(a)*1.086)
    const reached=this.c.lerpVectors(tip,target,strike)
    if(!pounce){
     for(let j=0;j<3;j++){
      this.d.copy(reached)
      this.d.x+=.149*(j-1)*cos(a)*strike
      this.d.z-=.149*(j-1)*sin(a)*strike
      this.jets.stream(tip,this.d,held*9.9,.067*(j===1?1:.58)*k,i+j*2.91,'fire')
     }
    }else{
     // Two distinct narrow claw trails, not a second set of mouth jets.
     for(const sign of [-1,1]){
      const claw=this.d.set(.136*sign,.315,-.57).applyQuaternion(animal.quaternion)
       .multiplyScalar(animal.scale.x).add(animal.position)
      this.jets.stream(claw,reached,held*4,.038*strike,i+sign*1.5,'crest')
     }
    }
   }
  }
  this.jets.end()
 }
 dispose(){
  this.root.removeFromParent()
  const geometries=new Set<BufferGeometry>(),materials=new Set<MeshBasicMaterial|MeshStandardMaterial>()
  this.root.traverse(n=>{
   if(n instanceof Mesh){
    geometries.add(n.geometry);materials.add(n.material)
   }
  })
  this.petals.dispose()
  for(const g of geometries)g.dispose()
  for(const m of materials)m.dispose()
 }
}
