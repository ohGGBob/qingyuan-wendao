import {ConeGeometry,Euler,Group,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial,MeshStandardMaterial,Quaternion,SphereGeometry,Vector3} from 'three'

const sphere=new SphereGeometry(1,20,14),lock=new ConeGeometry(1,1,5)
const hide=new MeshStandardMaterial({color:0x84532c,emissive:0x261204,roughness:.88,flatShading:true})
const shade=new MeshStandardMaterial({color:0x5e3a27,roughness:.84})
const mane=new MeshStandardMaterial({color:0xb57735,emissive:0x391b04,roughness:.85,flatShading:true})
const pale=new MeshStandardMaterial({color:0xc58b47,emissive:0x2a1504,roughness:.80})
const eye=new MeshBasicMaterial({color:0xbddb7b})
const pupil=new MeshBasicMaterial({color:0x252315})
const xyz=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const body=(host:Group,x:number,y:number,z:number,a:number,b:number,c:number,m=hide as MeshStandardMaterial|MeshBasicMaterial)=>{
 const part=new Mesh(sphere,m);part.position.set(x,y,z);part.scale.set(a,b,c);part.castShadow=true;host.add(part);return part
}
const pivot=(host:Group,x:number,y:number,z:number)=>{
 const g=new Group();g.position.set(x,y,z);host.add(g);return g
}
type Arm={shoulder:Group;fore:Group;hand:Group;sign:-1|1}
type Leg={hip:Group;shin:Group;pad:Group;sign:-1|1}
const mat=new Matrix4(),q=new Quaternion(),spin=new Euler(),size=xyz(),p=xyz()
function tuft(host:Group,x:number,y:number,z:number,a:number,b:number,c:number,count:number){
 const field=new InstancedMesh(lock,mane,count)
 for(let i=0;i<count;i++){
  const ang=i*2.399963,up=((i*.6180339)%1)*2-1,r=Math.sqrt(1-up*up)
  p.set(x+a*Math.cos(ang)*r,y+b*up,z+c*Math.sin(ang)*r)
  q.setFromEuler(spin.set(.42*Math.sin(ang)+.29,ang,.49*Math.cos(ang)))
  size.set(.073+.029*Math.sin(i),.32+.12*Math.cos(i),.051+.028*Math.cos(ang))
  mat.compose(p,q,size);field.setMatrixAt(i,mat)
 }
 field.castShadow=true;field.instanceMatrix.needsUpdate=true;host.add(field)
}
/** Original stylized shape: actual shoulders, elbow joints, padded feet and
 * visibly furred back. This is the protagonist's transformed body, not a pet. */
export class MountainApeVisual {
 readonly root=new Group()
 readonly spine=new Group()
 readonly jaws=new Group()
 readonly arms:Arm[]=[]
 readonly legs:Leg[]=[]
 readonly crown:Group
 headHeight=3.3
 phase=0
 constructor(){
  this.root.add(this.spine)
  body(this.spine,0,1.96,.15,.77,.86,.49)
  body(this.spine,0,2.55,.22,1.06,.69,.58)
  body(this.spine,0,2.38,-.24,.89,.53,.48,mane)
  body(this.spine,0,2.12,-.37,.59,.66,.37,pale)
  body(this.spine,0,1.50,.21,.68,.46,.47,hide)
  tuft(this.spine,0,2.68,.31,.98,.37,.50,95)
  tuft(this.spine,0,2.11,.34,.75,.56,.37,64)
  this.crown=pivot(this.spine,0,2.96,-.14)
  body(this.crown,0,.03,.06,.48,.51,.40,mane)
  body(this.crown,0,-.14,-.20,.39,.39,.30,shade)
  this.crown.add(this.jaws);this.jaws.position.set(0,-.25,-.18)
  body(this.jaws,0,-.04,-.066,.335,.17,.26,pale)
  body(this.crown,0,-.10,-.41,.28,.12,.108,shade)
  body(this.crown,0,-.17,-.37,.34,.15,.24,hide)
  tuft(this.crown,0,.27,.08,.39,.21,.32,53)
  for(const s of [-1,1] as const){
   body(this.crown,s*.48,-.04,.04,.13,.17,.093,mane)
   const brow=body(this.crown,s*.165,.13,-.291,.205,.094,.146,shade);brow.rotation.z=s*.20
   const eyes=body(this.crown,s*.156,.054,-.416,.087,.044,.018,eye);eyes.rotation.z=s*.16
   body(this.crown,s*.16,.055,-.435,.019,.035,.012,pupil)
   body(this.crown,s*.08,-.113,-.496,.053,.043,.019,pupil)
   body(this.crown,s*.284,-.14,-.232,.115,.21,.17,mane)
   const shoulder=pivot(this.spine,s*.84,2.50,.09);shoulder.rotation.z=s*.19
   body(shoulder,s*.08,-.32,0,.40,.68,.42)
   body(shoulder,0,-.11,.04,.46,.39,.44,mane)
   tuft(shoulder,0,-.26,.02,.36,.51,.39,55)
   const fore=pivot(shoulder,s*.07,-.95,.01)
   body(fore,s*.05,-.28,-.025,.35,.52,.42,mane)
   const hand=pivot(fore,s*.03,-.72,-.055)
   body(hand,0,-.06,.00,.29,.30,.29,pale)
   for(let n=0;n<4;n++){
    const d=body(hand,(n-1.5)*.118,-.26,-.08,.068,.18,.104,hide);d.rotation.x=.27+n*.066
   }
   body(hand,-s*.23,-.06,-.13,.11,.16,.12,mane)
   const hip=pivot(this.spine,s*.43,1.37,.22)
   body(hip,s*.03,-.27,.01,.43,.58,.45,hide)
   const shin=pivot(hip,0,-.68,-.01)
   body(shin,s*.02,-.24,.06,.325,.43,.34,mane)
   const pad=pivot(shin,s*.03,-.56,-.11)
   body(pad,0,.06,-.14,.29,.19,.42,shade)
   for(let n=0;n<4;n++)body(pad,(n-1.5)*.124,.006,-.435,.074,.079,.16,pale)
   this.arms.push({shoulder,fore,hand,sign:s});this.legs.push({hip,shin,pad,sign:s})
  }
  this.pose(0,0,0)
 }
 pose(dt:number,speed:number,throwProgress:number){
  this.phase+=dt*(1.3+Math.max(0,speed)*.89)
  const step=Math.min(1,speed/5.5),wave=Math.sin(this.phase*2.0)
  const charge=Math.max(0,Math.sin(Math.PI*throwProgress))
  this.spine.position.y=-.028*step+Math.abs(wave)*step*.044
  this.spine.rotation.x=-.065-.15*step-.23*charge
  this.crown.rotation.x=.04+.055*Math.sin(this.phase)+.10*charge
  this.jaws.rotation.x=.26*charge+.043*Math.sin(this.phase*.9)
  for(const [i,a] of this.arms.entries()){
   a.shoulder.rotation.x=-.14-a.sign*.32*wave*step-1.37*charge
   a.shoulder.rotation.z=a.sign*(.20+.11*charge)
   a.fore.rotation.x=-.21-.27*Math.cos(this.phase*2+i*Math.PI)*step-.55*charge
   a.hand.rotation.x=.18+.44*charge
  }
  for(const a of this.legs){
   const f=a.sign*wave
   a.hip.rotation.x=-.10+f*.53*step
   a.shin.rotation.x=.11+Math.max(0,-f)*.59*step
   a.pad.rotation.x=-(a.hip.rotation.x+a.shin.rotation.x)*.67
  }
  this.root.updateMatrixWorld(true)
 }
}
