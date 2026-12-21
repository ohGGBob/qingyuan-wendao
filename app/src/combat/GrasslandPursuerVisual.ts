import {BufferGeometry,ConeGeometry,CylinderGeometry,Group,IcosahedronGeometry,Mesh,MeshStandardMaterial,OctahedronGeometry,Quaternion,SphereGeometry,Vector3} from 'three'

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const hide=new MeshStandardMaterial({color:0x49665c,roughness:.76,metalness:.10})
const dark=new MeshStandardMaterial({color:0x294843,roughness:.79})
const shell=new MeshStandardMaterial({color:0x77987f,roughness:.68,emissive:0x26453c,emissiveIntensity:.34})
const bone=new MeshStandardMaterial({color:0xb9a181,roughness:.75})
const eye=new MeshStandardMaterial({color:0xe0d390,emissive:0x806916,emissiveIntensity:.70,roughness:.46})
const sphere=new SphereGeometry(1,10,7),pelt=new IcosahedronGeometry(1,1),spike=new OctahedronGeometry(1,0)
function item(host:Group,g:BufferGeometry,m:MeshStandardMaterial,x:number,y:number,z:number,wx:number,wy:number,wz:number){
 const a=new Mesh(g,m);a.position.set(x,y,z);a.scale.set(wx,wy,wz);host.add(a);a.castShadow=true;return a
}
const unit=v(0,1,0)
function link(host:Group,start:Vector3,end:Vector3,radius:number,last=false){
 const dir=end.clone().sub(start),mid=start.clone().lerp(end,.5)
 const a=item(host,last?new ConeGeometry(1,1,7):new CylinderGeometry(.65,1,1,7),bone,mid.x,mid.y,mid.z,radius,dir.length()*1.05,radius)
 a.quaternion.setFromUnitVectors(unit,dir.normalize())
 return a
}

/** Original glyph-inspired rehearsal figure. Ch.893 provides the bull-headed
 * serpent icon; silhouette is an interpretation, not a scene reconstruction.
 * An independent model only. Tracking decisions will live in the controller. */
export class GrasslandPursuerVisual {
 readonly root=new Group()
 readonly head=new Group()
 readonly fins:Group[]=[]
 readonly spine:Group[]=[]
 private readonly forward=v()
 private readonly local=v()
 private readonly yaw=new Quaternion()
 private readonly zAxis=v(0,0,1)
 constructor(){
  this.root.add(this.head)
  const h=this.head
  item(h,pelt,hide,0,0,0,.63,.45,.55)
  item(h,sphere,shell,0,.12,-.39,.53,.36,.43)
  item(h,sphere,dark,0,-.22,-.79,.40,.25,.32)
  item(h,sphere,hide,0,-.32,-.53,.33,.21,.46)
  item(h,spike,shell,0,.32,-.34,.31,.25,.27)
  for(const side of [-1,1]){
   const cheek=item(h,pelt,dark,side*.43,-.08,-.23,.19,.31,.36);cheek.rotation.z=-side*.31
   item(h,sphere,eye,side*.451,.123,-.50,.095,.080,.10)
   item(h,sphere,dark,side*.18,-.18,-1.049,.076,.050,.022)
   const ear=item(h,pelt,hide,side*.63,.195,.02,.33,.133,.18);ear.rotation.z=side*.36
   const a=v(side*.44,.30,.03),b=v(side*.76,.53,.13),c=v(side*.97,.88,.05),d=v(side*.93,1.19,-.08)
   link(h,a,b,.134);link(h,b,c,.097);link(h,c,d,.061,true)
  }
  for(let i=0;i<16;i++){
   const s=new Group(),k=1-i/16;this.root.add(s);this.spine.push(s)
   item(s,pelt,i%2?shell:hide,0,0,0,.14+k*.39,.115+k*.31,.275)
   item(s,sphere,dark,0,-.12*k,.021,.095+k*.26,.083+k*.125,.258)
   const crest=item(s,spike,shell,0,.10+k*.34,.08,.06+k*.055,.065+k*.133,.18);crest.rotation.x=.42
   if(i>=2&&i<=6){
    for(const m of [-1,1]){
     const fin=new Group();s.add(fin);fin.position.set(m*(.15+k*.34),-.02,.034);this.fins.push(fin)
     const leaf=item(fin,pelt,shell,m*.17,-.04,.075,.28,.065,.22);leaf.rotation.y=-m*.30;leaf.rotation.z=-m*.36
    }
   }
  }
  this.pose(0,0)
 }
 pose(seconds:number,rush:number){
  const a=.10+Math.max(0,Math.min(1,rush))*.20
  this.head.position.y=.08*Math.sin(seconds*3.5)
  this.head.rotation.set(.054*Math.cos(seconds*3.5),.071*Math.sin(seconds*4.5),.043*Math.sin(seconds*3))
  for(const [i,s] of this.spine.entries()){
   const j=i+1,phase=seconds*4.5-j*.39,r=j*.392
   s.position.set((.095+j*.032+a)*Math.sin(phase)*j/14,-.14-.11*j/16+.135*Math.sin(phase*.98),r)
  }
  for(let i=0;i<this.spine.length;i++){
   const s=this.spine[i],next=this.spine[i+1]
   if(next)this.forward.copy(next.position).sub(s.position)
   else this.forward.copy(s.position).sub(this.spine[i-1].position)
   s.quaternion.copy(this.yaw.setFromUnitVectors(this.zAxis,this.local.copy(this.forward).normalize()))
  }
  for(const [i,fin] of this.fins.entries())fin.rotation.z=(i%2?1:-1)*(.17+.21*Math.sin(seconds*5.8-i*.3))
 }
}
