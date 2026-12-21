import {ConeGeometry,CylinderGeometry,Group,IcosahedronGeometry,Mesh,MeshStandardMaterial,OctahedronGeometry,Quaternion,SphereGeometry,Vector3,type BufferGeometry} from 'three'

const up=new Vector3(0,1,0)
const point=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const shell=new MeshStandardMaterial({color:0x32392f,roughness:.81})
const plate=new MeshStandardMaterial({color:0x475241,roughness:.69})
const leaf=new MeshStandardMaterial({color:0x333b32,roughness:.58,metalness:.13})
const tendon=new MeshStandardMaterial({color:0x555344,roughness:.82})
const edge=new MeshStandardMaterial({color:0x77725e,roughness:.61,metalness:.11})
const eye=new MeshStandardMaterial({color:0x968653,roughness:.34,emissive:0x35290a,emissiveIntensity:.32})
const lamp=new MeshStandardMaterial({color:0x352a17,roughness:.63})
const sphere=new SphereGeometry(1,10,7),fiber=new CylinderGeometry(.61,1,1,6),needle=new ConeGeometry(1,1,6),facets=new IcosahedronGeometry(1,0),diamond=new OctahedronGeometry(1,0)
type Form=Mesh<BufferGeometry,MeshStandardMaterial>
const sculpt=(host:Group,g:BufferGeometry,m:MeshStandardMaterial,x:number,y:number,z:number,sx:number,sy:number,sz:number):Form=>{
 const a=new Mesh(g,m);a.position.set(x,y,z);a.scale.set(sx,sy,sz);host.add(a);a.castShadow=true;return a
}
const joint=(host:Group,p:Vector3,q:Vector3,r:number,m:MeshStandardMaterial,geometry:BufferGeometry=fiber):Form=>{
 const a=sculpt(host,geometry,m,0,0,0,r,1,r);poseLink(a,p,q,r);return a
}
const offset=point(),spin=new Quaternion()
function poseLink(a:Form,p:Vector3,q:Vector3,r:number){
 offset.copy(q).sub(p);const n=offset.length()
 a.position.copy(p).lerp(q,.5);a.scale.set(r,n,r)
 if(n>1e-4)a.quaternion.copy(spin.setFromUnitVectors(up,offset.multiplyScalar(1/n)))
}
export type ArrayMantisMotion='still'|'pursuit'|'search'|'guard'|'weary'

/** Monster actor for the §344 array rehearsal. Rig is +Y up, faces local -Z.
 * Four load-bearing legs and two distinct folding forearms. No hit logic or
 * story assumptions here: the controller places the body and owns collision. */
export class ArrayMantisVisual {
 readonly root=new Group()
 readonly body=new Group()
 readonly head=new Group()
 readonly wings:Group[]=[]
 readonly arms:{upper:Form,blade:Group,origin:Vector3,elbow:Vector3,tip:Vector3,sign:number}[]=[]
 readonly legs:{hip:Vector3,knee:Vector3,step:Vector3,thigh:Form,shin:Form,row:number,sign:number}[]=[]
 constructor(){
  this.root.add(this.body);this.body.add(this.head)
  const b=this.body
  sculpt(b,sphere,shell,0,.91,.11,.29,.28,.56)
  sculpt(b,sphere,plate,0,1.16,-.38,.17,.18,.52).rotation.x=-.48
  sculpt(b,sphere,shell,0,1.28,-.62,.14,.16,.44).rotation.x=-.49
  sculpt(b,facets,plate,0,.79,.91,.32,.27,.83).rotation.x=.14
  for(let i=0;i<6;i++){
   sculpt(b,sphere,leaf,0,.87-i*.021,.47+i*.219,.312-.020*i,.176-.012*i,.178-i*.005)
  }
  this.head.position.set(0,1.48,-.94)
  sculpt(this.head,facets,plate,0,0,0,.36,.21,.24)
  sculpt(this.head,diamond,tendon,0,-.14,-.04,.15,.21,.15)
  for(const sign of [-1,1]){
   const wing=new Group();b.add(wing);wing.position.set(sign*.20,.99,.52);this.wings.push(wing)
   sculpt(wing,facets,leaf,sign*.04,.04,.22,.23,.099,.84).rotation.y=sign*.087
   sculpt(wing,sphere,plate,sign*.14,.075,.10,.019,.019,.64).rotation.y=-sign*.093
   sculpt(this.head,sphere,eye,sign*.253,.031,-.074,.145,.133,.13)
   sculpt(this.head,sphere,lamp,sign*.286,.031,-.179,.053,.060,.034)
   joint(this.head,point(sign*.13,.13,-.06),point(sign*.27,.40,-.21),.019,tendon)
   joint(this.head,point(sign*.27,.40,-.21),point(sign*.41,.64,-.40),.013,edge,needle)
   const origin=point(sign*.18,1.24,-.62),elbow=point(sign*.42,.72,-.90),tip=point()
   const upper=joint(b,origin,elbow,.083,plate)
   const blade=new Group();b.add(blade)
   sculpt(blade,facets,plate,0,.34,0,.082,.39,.065)
   sculpt(blade,diamond,edge,0,.52,.039,.039,.315,.029)
   for(let i=0;i<5;i++)sculpt(blade,needle,edge,0,.21+i*.091,.067-i*.006,.025-i*.003,.099,.025).rotation.x=1.17
   this.arms.push({upper,blade,origin,elbow,tip,sign})
   for(let row=0;row<2;row++){
    const hip=point(sign*.205,.88-row*.065,row*.61)
    const knee=point(sign*(.67+row*.18),.68,row*.76-.06)
    const step=point(sign*(1.02+row*.22),.04,row*.98-.13)
    const thigh=joint(b,hip,knee,.058-row*.008,plate),shin=joint(b,knee,step,.044-row*.008,tendon)
    this.legs.push({hip,knee,step,thigh,shin,row,sign})
   }
  }
  this.pose(0,'still')
 }
 pose(seconds:number,mode:ArrayMantisMotion){
  const run=mode==='search',fly=mode==='pursuit',block=mode==='guard',weary=mode==='weary'
  const rate=run?8.8:weary?2.15:4.4,amp=run?.23:weary?.04:.06
  const phase=seconds*rate
  this.body.position.y=(fly?.16:weary?-.20:0)+(run?.044:.016)*Math.sin(phase*2)
  this.body.rotation.x=fly?-.29:weary?.11:.018*Math.sin(phase)
  this.head.rotation.y=(run?.30:.07)*Math.sin(seconds*(run?5.2:1.71))
  this.head.rotation.x=block?-.12:.040*Math.cos(phase)
  this.wings.forEach((wing,i)=>{
   const sign=i===0?-1:1
   wing.rotation.z=sign*(fly?.80+.27*Math.sin(seconds*37.4):.09*Math.sin(phase*.7))
   wing.rotation.y=sign*(fly?.27:.04)
  })
  for(const {hip,knee,step,thigh,shin,row,sign} of this.legs){
   const w=phase+Math.PI*((sign<0?0:1)+row),kick=Math.sin(w)
   knee.x=sign*(.67+row*.18-(fly?.17:0));knee.z=row*.76-.06+kick*amp*.44
   step.x=sign*(1.02+row*.22-(fly?.43:0));step.z=row*.98-.13+kick*amp
   step.y=fly?.59+.06*kick:weary?.23:Math.max(.02,.21*Math.cos(w)*(run?1:.31))
   poseLink(thigh,hip,knee,.058-row*.008);poseLink(shin,knee,step,.044-row*.008)
  }
  for(const {upper,blade,origin,elbow,tip,sign} of this.arms){
   const sweep=block?.30*Math.cos(seconds*12+sign):.035*Math.cos(phase+sign)
   elbow.set(sign*(block?.48:.43),block?1.11:.72,block?-.97:-.90)
   tip.set(sign*(block?.11+sweep:.31),block?1.61:fly?1.42:weary?1.04:1.34,block?-1.43:-1.53)
   poseLink(upper,origin,elbow,.083);blade.position.copy(elbow)
   blade.quaternion.setFromUnitVectors(up,offset.copy(tip).sub(elbow).normalize())
  }
 }
}
