import {AdditiveBlending,BufferGeometry,ConeGeometry,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,Points,PointsMaterial,RingGeometry,Vector3} from 'three'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const color=[0xeda95b,0x8de1b4,0xe1ddf4]
const gem=new ConeGeometry(.14,.49,5)
const glow=(color:number,opacity:number)=>new MeshBasicMaterial({color,transparent:true,opacity,side:2,depthWrite:false,blending:AdditiveBlending})
type Stream={ray:Points<BufferGeometry,PointsMaterial>;head:Mesh;post:Vector3;shader:MeshBasicMaterial}

/** Three deliberately distinguishable colors are visual labels for the
 * novel's three essences, not claims about its exact color-source mapping. */
export class TernaryEssenceVisual{
 readonly root=new Group()
 readonly three:Stream[]=[]
 readonly blade=new Group()
 readonly traces:Mesh[]=[]
 readonly sparks:Points<BufferGeometry,PointsMaterial>
 readonly ripples:Mesh<RingGeometry,MeshBasicMaterial>[]=[]
 private readonly d=V()
 private readonly u=V()
 private readonly v=V()
 private readonly end=V()
 private readonly impacts=new RingGeometry(.71,.76,50)
 constructor(readonly origin:Vector3,readonly target:Vector3){
  const cone=new ConeGeometry(1,1,10)
  this.root.add(this.blade);this.blade.visible=false
  for(let i=0;i<3;i++){
   const a=(i/3)*Math.PI*2+.4
   const post=origin.clone().add(V(1.94*Math.cos(a),1.46+.06*i,1.94*Math.sin(a)))
   const shader=glow(color[i],.67)
   const cg=new BufferGeometry()
   cg.setAttribute('position',new Float32BufferAttribute(new Float32Array(34*3),3))
   const ray=new Points(cg,new PointsMaterial({color:color[i],transparent:true,opacity:0,blending:AdditiveBlending,depthWrite:false,size:.041}))
   ray.frustumCulled=false
   const head=new Mesh(gem,shader)
   this.root.add(ray,head);this.three.push({ray,head,post,shader})
   const f=new Mesh(cone,shader.clone());f.rotation.x=-Math.PI/2;this.blade.add(f);this.traces.push(f)
   const ripple=new Mesh(this.impacts,glow(color[i],.71));this.root.add(ripple)
   ripple.position.copy(target).z+=.032*i;ripple.visible=false;this.ripples.push(ripple)
  }
  const parts=new BufferGeometry()
  parts.setAttribute('position',new Float32BufferAttribute(new Float32Array(66*3),3))
  this.sparks=new Points(parts,new PointsMaterial({color:0xeccfb0,transparent:true,opacity:.69,blending:AdditiveBlending,depthWrite:false,size:.076}))
  this.sparks.frustumCulled=false;this.sparks.visible=false;this.root.add(this.sparks)
 }
 charge(time:number,roots:number[],av:Vector3,phase:boolean){
  for(const [i,x] of this.three.entries()){
   const level=roots[i]??0
   x.head.position.copy(x.post);x.head.position.y+=.10*Math.sin(time*2+i)
   x.head.rotation.set(time*.95+i,time*1.46+i,Math.sin(time*3+i)*.34)
   x.head.scale.setScalar(.56+.44*level);x.shader.opacity=.22+.58*level
   x.ray.visible=level>.019
   const a=x.ray.geometry.getAttribute('position')
   this.end.copy(av).add(this.d.set(0,2.28,-.89))
   for(let j=0;j<a.count;j++){
    const f=(j/34*level+time*(phase?2.1:1.10))%1
    this.u.copy(x.head.position).lerp(this.end,f)
    const coil=(1-f)*.42*(phase?.66:1)
    this.u.x+=Math.cos(8.5*f+i*2+time*9.1)*coil
    this.u.y+=Math.sin(8.5*f+i*2+time*9.1)*coil
    a.setXYZ(j,this.u.x,this.u.y,this.u.z)
   }
   a.needsUpdate=true;x.ray.material.opacity=.76*level
  }
 }
 stroke(time:number,position:Vector3,orientation:Vector3,blended:boolean,active:boolean){
  this.blade.visible=active
  if(!active)return
  this.blade.position.copy(position);this.blade.rotation.y=Math.atan2(-orientation.x,-orientation.z)
  this.traces.forEach((n,i)=>{
   n.visible=blended||i===1
   n.position.set(blended?Math.sin(time*28+i*2.094)*.083:0,blended?Math.cos(time*28+i*2.094)*.12:0,.44-i*.034)
   n.scale.set(blended?.16:.092,blended?1.42:1.18,blended?.107:.060)
  })
 }
 impact(time:number,age:number,strength:boolean,x?:Vector3){
  const a=Math.max(0,age)
  const visible=age>=0&&a<.78
  this.sparks.visible=visible
  for(const [i,r] of this.ripples.entries()){
   r.visible=visible&&(strength||i===1)
   if(!r.visible)continue
   if(x)r.position.copy(x)
   const size=.51+a*(strength?4.1:1.8)+i*.087
   r.scale.setScalar(size);r.material.opacity=(strength?.79:.55)*Math.max(0,1-a/.78)
  }
  if(!visible)return
  this.v.copy(x??this.target);this.sparks.material.opacity=Math.max(0,1-a/.78)
  const pos=this.sparks.geometry.getAttribute('position')
  for(let i=0;i<pos.count;i++){
   const angle=i*2.4+.23*time,w=(a+.06)*(strength?4.0:1.8)*(.36+.64*((i*.619)%1))
   pos.setXYZ(i,this.v.x+w*Math.cos(angle),this.v.y+w*Math.sin(angle)-a*a*.82,this.v.z+.92*Math.sin(i*.633)*a)
  }
  pos.needsUpdate=true
 }
}
