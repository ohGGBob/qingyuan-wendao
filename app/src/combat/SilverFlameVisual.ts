import {AdditiveBlending,Color,ConeGeometry,Group,Mesh,MeshBasicMaterial,Points,PointsMaterial,BufferGeometry,Float32BufferAttribute,SphereGeometry,TorusGeometry,Vector3} from 'three'

const sparkMat=(color:number,opacity:number)=>new MeshBasicMaterial({color,transparent:true,opacity,blending:AdditiveBlending,depthWrite:false})
const bodyShape=new SphereGeometry(1,12,8)
const shard=new ConeGeometry(1,1,5)
const make=(parent:Group,shape:SphereGeometry|ConeGeometry|TorusGeometry,mat:MeshBasicMaterial,x:number,y:number,z:number,a:number,b:number,c:number)=>{
 const mesh=new Mesh(shape,mat);mesh.position.set(x,y,z);mesh.scale.set(a,b,c);parent.add(mesh);return mesh
}

// Flame silhouette is a dove-like mass with twelve live tapered feather tongues.
export class SilverFlameBirdVisual {
 readonly root=new Group()
 readonly wings=[new Group(),new Group()]
 readonly inner=sparkMat(0xe4f2ff,.70)
 readonly outer=sparkMat(0x91bbfe,.38)
 readonly ghost=sparkMat(0x667fdf,.25)
 readonly flakes:Points<BufferGeometry,PointsMaterial>
 private readonly feathers:Mesh[]=[]
 constructor(){
  this.root.add(...this.wings)
  make(this.root,bodyShape,this.inner,0,0,0,.105,.115,.27)
  const crown=make(this.root,bodyShape,this.inner,0,.065,-.22,.09,.083,.13)
  crown.rotation.x=-.18
  const beak=make(this.root,shard,this.outer,0,.057,-.35,.042,.13,.035);beak.rotation.x=-Math.PI/2
  for(const [j,wing] of this.wings.entries()){
   const sign=j===0?-1:1;wing.position.x=sign*.074
   for(let i=0;i<6;i++){
    const f=make(wing,shard,i%3===0?this.inner:this.outer,sign*(.10+i*.115),.015+i*.031,.12+i*.044,.076,.36-i*.017,.073)
    f.rotation.set(1.17,0,-sign*(.32+i*.19));this.feathers.push(f)
   }
   make(wing,bodyShape,this.ghost,sign*.40,.11,.10,.44,.064,.15).rotation.y=-sign*.17
  }
  for(const n of [-1,0,1]){
   const f=make(this.root,shard,this.outer,n*.09,-.05,.27,.067,.43,.041)
   f.rotation.set(-1.36,0,n*-.36)
  }
  const data=new Float32BufferAttribute(new Float32Array(26*3),3),g=new BufferGeometry();g.setAttribute('position',data)
  this.flakes=new Points(g,new PointsMaterial({color:0xd4eaff,size:.048,sizeAttenuation:true,transparent:true,opacity:.73,blending:AdditiveBlending,depthWrite:false}))
  this.flakes.frustumCulled=false;this.root.add(this.flakes)
 }
 pose(t:number,strength:number){
  this.inner.opacity=.52*strength;this.outer.opacity=.35*strength;this.ghost.opacity=.17*strength
  const flap=Math.sin(t*12.7)
  this.wings[0].rotation.z=.20+flap*.73;this.wings[1].rotation.z=-this.wings[0].rotation.z
  for(let i=0;i<this.feathers.length;i++)this.feathers[i].rotation.x=1.17+Math.sin(t*8.1-i*.47)*.21
  const pos=this.flakes.geometry.getAttribute('position')
  for(let i=0;i<pos.count;i++){
   const life=(i*.619+t*(.7+i%3*.11))%1,posA=i*2.4
   pos.setXYZ(i,Math.cos(posA)*life*.9,Math.sin(posA)*life*.45,life*1.0-.31)
  }
  pos.needsUpdate=true;this.flakes.material.opacity=.68*strength
 }
}
export class SilverFlameSerpent {
 readonly root=new Group()
 private readonly white=sparkMat(0xfaf8e7,.58)
 private readonly gilt=sparkMat(0xffb74a,.30)
 readonly joints:Mesh[]=[]
 constructor(){
  make(this.root,bodyShape,this.white,0,.02,-.07,.20,.13,.28)
  for(const sign of [-1,1]){
   make(this.root,bodyShape,this.gilt,sign*.12,.061,-.19,.07,.049,.092)
   make(this.root,shard,this.gilt,sign*.135,.17,.03,.051,.22,.047).rotation.set(.60,0,sign*-.55)
  }
  for(let i=0;i<24;i++){const k=1-i/27;this.joints.push(make(this.root,bodyShape,i%4===0?this.white:this.gilt,0,0,i*.13,.18*k,.15*k,.21*k))}
 }
 pose(t:number,charge:number){
  this.gilt.opacity=(.35+.14*Math.sin(t*17))*charge;this.white.opacity=.68*charge
  for(const [i,j] of this.joints.entries()){
   const phase=t*10-i*.47
   j.position.x=.11*Math.sin(phase)*i*.055;j.position.y=.13*Math.cos(phase)*i*.065
  }
 }
}
