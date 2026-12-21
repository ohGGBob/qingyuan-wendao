import {AdditiveBlending,BufferGeometry,CylinderGeometry,Float32BufferAttribute,Group,IcosahedronGeometry,Mesh,MeshBasicMaterial,MeshStandardMaterial,Points,PointsMaterial,RingGeometry,SphereGeometry,Vector3} from 'three'
import {FanshengProjectionVisual} from './FanshengProjectionVisual'

const shard=new IcosahedronGeometry(1,0),ball=new SphereGeometry(1,12,8)
const sea=new MeshStandardMaterial({color:0x1e6951,roughness:.38,metalness:.34,emissive:0x103d2c,flatShading:true})
const jade=new MeshBasicMaterial({color:0x9ae2aa,opacity:.73,transparent:true,depthWrite:false,blending:AdditiveBlending})
const amber=new MeshStandardMaterial({color:0x9a712d,roughness:.53,metalness:.44,flatShading:true})
const runelight=new MeshBasicMaterial({color:0xe7ce86,opacity:.65,transparent:true,depthWrite:false,blending:AdditiveBlending})

/** Late three-headed incarnation for the trial; never reused in a way that
 * changes the two-head silhouette of the earlier 1545/1550 comparison. */
export class MalachiteSwordIncarnation {
 readonly figure=new FanshengProjectionVisual()
 readonly third:Group
 readonly sword=new Group()
 readonly root=this.figure.root
 constructor(){
  const existing=this.figure.heads
  this.third=existing[0].clone(true);this.third.position.set(0,1.43,-.09);this.third.rotation.set(0,0,0)
  this.root.add(this.third)
  existing.forEach(h=>h.position.y-=.06)
  const geom=new BufferGeometry()
  const contour=[[-.20,0],[.20,0],[.32,1.21],[.26,1.42],[0,1.72],[-.26,1.42],[-.32,1.21]]
  const data:number[]=[]
  for(const sign of [-1,1]){
   for(let i=0;i<contour.length;i++){
    const a=contour[i],b=contour[(i+1)%contour.length]
    data.push(0,.87,sign*.145,...(sign===1?[...a,0,...b,0]:[...b,0,...a,0]))
   }
  }
  geom.setAttribute('position',new Float32BufferAttribute(data,3));geom.computeVertexNormals()
  const look=sea.clone();look.side=2
  this.sword.add(new Mesh(geom,look))
  const ray=new Mesh(new CylinderGeometry(.031,.051,1.57,5),jade)
  ray.position.set(0,.81,.079);this.sword.add(ray)
  const guard=new Mesh(new CylinderGeometry(.071,.081,.81,6),amber)
  guard.position.y=-.065;guard.rotation.z=Math.PI/2;this.sword.add(guard)
  const handle=new Mesh(new CylinderGeometry(.067,.079,.39,7),amber)
  handle.position.y=-.24;this.sword.add(handle)
  this.figure.arms[3].hand.add(this.sword);this.sword.position.y=.27
 }
 pose(seconds:number,draw:number){
  this.figure.pose(seconds,draw>.10?'wind':'idle')
  this.third.rotation.y=Math.sin(seconds*1.45)*.17
  this.sword.rotation.z=-.52-draw*.86
  this.sword.rotation.y=.18+draw*.42
 }
}

export class MalachiteFineLine {
 readonly root=new Group()
 readonly flashes:Group[]
 readonly treasures:Mesh[][]=[]
 readonly fragments:Points<BufferGeometry,PointsMaterial>[]=[]
 private readonly directions:Vector3[][]=[]
 private readonly sparks:Points<BufferGeometry,PointsMaterial>
 private readonly line:Mesh
 private readonly rim:Mesh
 private readonly lineMat=jade.clone()
 private readonly haze=jade.clone()
 constructor(count:number){
  this.haze.color.setHex(0x308d6b);this.haze.opacity=.45
  this.line=new Mesh(new CylinderGeometry(.026,.013,1,7),this.lineMat)
  this.rim=new Mesh(new CylinderGeometry(.097,.069,1,8,1,true),this.haze)
  this.root.add(this.line,this.rim)
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(new Float32Array(36*3),3))
  this.sparks=new Points(g,new PointsMaterial({color:0x8fe5b4,size:.063,transparent:true,opacity:.66,depthWrite:false,blending:AdditiveBlending}))
  this.sparks.frustumCulled=false;this.root.add(this.sparks)
  this.flashes=Array.from({length:count},(_,i)=>{
   const root=new Group();root.visible=false
   const c=[0xffdcab,0xff9fa6,0xffec85,0xaedef6,0xd4acff][i%5]
   const inner=new MeshBasicMaterial({color:c,opacity:.70,transparent:true,depthWrite:false,blending:AdditiveBlending})
   const ward=new Mesh(shard,inner);ward.scale.set(.43,.61,.38)
   const ring=new Mesh(new RingGeometry(.43,.46,24),runelight.clone());ring.rotation.y=.22
   root.add(ward,ring)
   const pieces:Mesh[]=[],dirs:Vector3[]=[]
   for(let j=0;j<8;j++){
    const a=j*Math.PI*.25+i*.18
    const tr=new Mesh(j%2===0?shard:new CylinderGeometry(.12,.12,.27,6),inner.clone())
    tr.position.set(Math.cos(a)*(.44+.05*(j%3)),Math.sin(a)*.48,.22*Math.sin(j*3))
    tr.scale.set(j%2===0?.115:.90,j%2===0?.15:.92,j%2===0?.115:.90)
    root.add(tr);pieces.push(tr);dirs.push(new Vector3(Math.cos(a),Math.sin(a),.39*Math.cos(j*2.4)))
   }
   const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(new Float32Array(32*3),3))
   const sparks=new Points(g,new PointsMaterial({color:c,size:.054,opacity:0,transparent:true,depthWrite:false,blending:AdditiveBlending}))
   sparks.frustumCulled=false;root.add(sparks)
   this.treasures.push(pieces);this.fragments.push(sparks);this.directions.push(dirs)
   return root
  })
 }
 show(tip:Vector3,direction:Vector3,remaining:number,seconds:number,active:boolean){
  this.root.visible=active&&remaining>.001
  this.root.position.copy(tip)
  this.root.rotation.y=Math.atan2(-direction.x,-direction.z)
  if(!this.root.visible)return
  const length=2.82*remaining+.39
  for(const [i,layer] of [this.line,this.rim].entries()){
   layer.position.set(0,0,length*.5)
   layer.rotation.x=Math.PI/2
   layer.scale.set(.86+i*.22,length,.86+i*.22)
  }
  this.lineMat.opacity=.59+.19*Math.sin(seconds*24)
  const points=this.sparks.geometry.getAttribute('position')
  for(let i=0;i<points.count;i++){
   const p=(seconds*2.63+i*.618)%1,ang=i*2.4+seconds*14
   points.setXYZ(i,Math.sin(ang)*p*.13,Math.cos(ang)*p*.16,p*length)
  }
  points.needsUpdate=true
 }
 ward(index:number,at:Vector3,time:number,age:number,enabled:boolean){
  const f=this.flashes[index];if(!f)return
  f.visible=enabled&&age<.51
  if(!f.visible)return
  f.position.copy(at);f.rotation.z=.34*Math.sin(time*4+index);f.rotation.y=time*.96+index*.67
  const grow=age>=0?Math.max(.2,1+age*5):1
  f.scale.setScalar(grow)
  const inner=f.children[0] as Mesh<IcosahedronGeometry,MeshBasicMaterial>
  inner.material.opacity=age<0?.55:.8*(1-age/.51)
  const ring=f.children[1] as Mesh<RingGeometry,MeshBasicMaterial>
  ring.material.opacity=age<0?.60:.83*(1-age/.51)
  for(const [i,piece] of this.treasures[index].entries()){
   const d=this.directions[index][i],along=age<0?.55+.10*Math.sin(time*5.1+i):.46+age*1.76
   piece.position.copy(d).multiplyScalar(along)
   piece.rotation.set(time*2.5+i,time*3.2+i*.44,time*1.7+i)
   const mat=piece.material as MeshBasicMaterial;mat.opacity=age<0?.82:Math.max(0,.87-age*1.55)
  }
  const fxs=this.fragments[index]
  fxs.visible=age>=0
  if(fxs.visible){
   const pos=fxs.geometry.getAttribute('position')
   fxs.material.opacity=Math.max(0,.87-age*1.64)
   for(let k=0;k<pos.count;k++){
    const a=k*2.4,w=(.14+age*3.1)*(.45+.55*((k*.619)%1))
    pos.setXYZ(k,Math.cos(a)*w,Math.sin(a)*w-age*age*.42,Math.cos(k*.36)*w*.87)
   }
   pos.needsUpdate=true
  }
 }
}
