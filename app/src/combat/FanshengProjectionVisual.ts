import {AdditiveBlending,CylinderGeometry,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,Quaternion,RingGeometry,SphereGeometry,TorusGeometry,Vector3} from 'three'

const globe=new SphereGeometry(1,18,12),rod=new CylinderGeometry(1,1,1,9),u=new Vector3(0,1,0)
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const gold=new MeshStandardMaterial({color:0xc98230,emissive:0x713d09,emissiveIntensity:.48,roughness:.55,metalness:.32,flatShading:true})
const rim=new MeshBasicMaterial({color:0xffca72,transparent:true,opacity:.44,depthWrite:false,blending:AdditiveBlending})
const brow=new MeshBasicMaterial({color:0x613009})
function stamp(group:Group,x:number,y:number,z:number,a:number,b:number,c:number,mat=gold as MeshStandardMaterial|MeshBasicMaterial){
 const m=new Mesh(globe,mat);m.position.set(x,y,z);m.scale.set(a,b,c);group.add(m);return m
}
type Arm={upper:Mesh;lower:Mesh;hand:Group;from:Vector3;elbow:Vector3;to:Vector3;side:number;i:number}
export type ProjectionStance='idle'|'palm'|'wind'

/** Two stylized masks and six separate moving arms. This is an early
 * virtual 法相, not later solid 金身 or the Ch.1851 three-headed form. */
export class FanshengProjectionVisual {
 readonly root=new Group()
 readonly shoulders=new Group()
 readonly heads:Group[]=[]
 readonly arms:Arm[]=[]
 readonly nimbus:Group
 private readonly mid=vec()
 private readonly delta=vec()
 private readonly turn=new Quaternion()
 private readonly nimbusMaterial=rim.clone()
 constructor(){
  this.root.add(this.shoulders)
  stamp(this.shoulders,0,.12,.11,.78,.94,.36)
  stamp(this.shoulders,0,.31,-.16,.85,.48,.30)
  stamp(this.shoulders,0,-.57,.04,.46,.71,.27)
  for(const side of [-1,1]){
   stamp(this.shoulders,side*.45,.47,-.20,.34,.18,.26)
   for(let j=0;j<4;j++)stamp(this.shoulders,side*(.10+j*.143),-.14-j*.11,-.24,.13,.084,.082,rim)
   const h=new Group();this.root.add(h);h.position.set(side*.43,1.06,.09);h.rotation.y=-side*.47;this.heads.push(h)
   stamp(h,0,0,0,.32,.49,.29)
   stamp(h,0,-.27,-.080,.23,.23,.19)
   stamp(h,0,.16,-.20,.26,.11,.13)
   for(const x of [-1,1]){
    const low=stamp(h,x*.132,-.025,-.26,.085,.041,.038,brow)
    low.rotation.z=-x*.20
    stamp(h,x*.132,-.015,-.289,.054,.012,.018,rim)
    stamp(h,x*.165,-.092,-.221,.09,.09,.08)
   }
   stamp(h,0,-.09,-.27,.075,.13,.093)
   stamp(h,0,-.233,-.244,.102,.023,.025,brow)
   for(let w=0;w<6;w++){
    const f=stamp(h,Math.sin((w-2.5)*.28)*.265,.335+.054*Math.cos(w-2.5),-Math.sin(w*.64)*.09,.059,.175,.057,rim)
    f.rotation.z=(2.5-w)*.22
   }
   for(let i=0;i<3;i++){
    const upper=new Mesh(rod,gold),lower=new Mesh(rod,gold),hand=new Group()
    this.root.add(upper,lower,hand)
    stamp(hand,0,.02,0,.19,.21,.12)
    for(let j=0;j<4;j++)stamp(hand,(j-1.5)*.080,.235+.031*Math.sin(j),-.03,.037,.124-j*.011,.043)
    const thumb=stamp(hand,-side*.169,.084,-.005,.06,.097,.055);thumb.rotation.z=side*.42
    this.arms.push({upper,lower,hand,from:vec(side*(.49+i*.065),.43-i*.24,.03+i*.09),elbow:vec(),to:vec(),side,i})
   }
  }
  this.nimbus=new Group();this.root.add(this.nimbus);this.nimbus.position.set(0,.50,.86)
  const halo=new Mesh(new TorusGeometry(1.57,.037,5,48),this.nimbusMaterial)
  const glow=new Mesh(new RingGeometry(1.46,1.53,60),this.nimbusMaterial)
  this.nimbus.add(halo,glow)
  for(let i=0;i<20;i++){
   const r=i*Math.PI/10,k=i%2?1.61:1.74
   const v=stamp(this.nimbus,Math.sin(r)*k,Math.cos(r)*k,0,.037,.11,.033,rim);v.rotation.z=-r
  }
  this.pose(0,'idle')
 }
 private bone(m:Mesh,a:Vector3,b:Vector3,thickness:number){
  this.delta.copy(b).sub(a)
  m.position.copy(this.mid.copy(a).lerp(b,.5));m.scale.set(thickness,this.delta.length(),thickness)
  m.quaternion.copy(this.turn.setFromUnitVectors(u,this.delta.normalize()))
 }
 pose(t:number,stance:ProjectionStance){
  this.nimbus.rotation.z=t*(stance==='wind'?1.28:.22)
  this.nimbusMaterial.opacity=stance==='wind'?.69:.37
  for(const [j,h] of this.heads.entries()){h.rotation.y=(j===0?.51:-.51)+.10*Math.sin(t*2.1+j);h.rotation.z=(j===0?1:-1)*.068}
  for(const {upper,lower,hand,from,elbow,to,side,i} of this.arms){
   const phase=t*(stance==='wind'?8.4:2.1)-i*.72+side*.78
   elbow.set(side*(1.01+i*.12),from.y+(1-i)*.46+.11*Math.sin(phase),.09+.10*Math.cos(phase))
   to.set(side*(.99+i*.32),elbow.y+(1-i)*.53+.10*Math.cos(phase),-.55-.24*Math.sin(phase))
   if(stance==='palm'&&side===1&&i===0){elbow.set(.86,.58,-.43);to.set(.40,1.01,-1.22)}
   this.bone(upper,from,elbow,.177-i*.021);this.bone(lower,elbow,to,.140-i*.011)
   hand.position.copy(to);hand.quaternion.copy(this.turn.setFromUnitVectors(u,this.delta.copy(to).sub(elbow).normalize()))
  }
 }
}
