import {AdditiveBlending,BufferGeometry,Color,Float32BufferAttribute,Group,LineBasicMaterial,LineSegments,Object3D,Vector3} from 'three'

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const ease=(x:number)=>{const f=Math.max(0,Math.min(1,x));return f*f*(3-2*f)}
const {sin,cos,PI}=Math
// Non-textual light marks, not a transcription of any book page.
const shapes=[
 [[-1,1,1,1],[-.4,-1,-.4,1],[.47,-1,.47,1],[-.9,-.47,.9,-.47]],
 [[-.9,1,.95,-.9],[.9,.9,-.8,-.9],[-.8,.8,.8,.8]],
 [[-.9,.9,.9,.9],[0,1,0,-1],[-1,.12,.9,.12],[-.8,-.55,.78,-.55]],
 [[-.85,.8,.8,.8],[-.85,.8,-.85,-.8],[.8,.8,.8,-.8],[-.85,-.8,.8,-.8],[0,.9,0,-.8]],
 [[-.83,.77,.76,-.3],[-.36,1,-.36,-.9],[-.85,.03,.87,.03],[.42,.56,.42,-.78]],
 [[-.77,.68,.63,.68],[.63,.68,-.1,.08],[-.84,.08,.89,.08],[-.1,.08,-.1,-.98],[-.1,-.98,-.57,-.38]],
].map(lines=>lines.flatMap(([x,y,u,w])=>[v(x*.015,y*.018),v(u*.015,w*.018)]))
const N=35

/** Anchor objects remain independently addressable, but only one line batch
 * is submitted for all 35 marks. Never reuse stale vertices after a retry. */
export class PageRuneFlow {
 readonly marks=new Group()
 private readonly line:LineSegments<BufferGeometry,LineBasicMaterial>
 private readonly point=v()
 private readonly elbow=v()
 private readonly shoulder=v()
 private readonly destination=v()
 private readonly side=v()
 private readonly normal=v()
 private readonly brow=v()
 constructor(owner:Group,private readonly fixed=false){
  const points=new Float32Array(N*10*3),colors=new Float32Array(points.length)
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(points,3));geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  this.line=new LineSegments(geo,new LineBasicMaterial({vertexColors:true,toneMapped:false,transparent:true,opacity:.9,depthWrite:false,blending:AdditiveBlending}))
  this.line.frustumCulled=false
  this.line.name=fixed?'page-inscription':'page-rune-stream'
  for(let i=0;i<N;i++){
   const g=new Object3D()
   g.position.set(-.134+Math.floor(i/5)*.044,-.087+i%5*.044,.007)
   g.scale.setScalar(.62+(i%5)/20)
   this.marks.add(g)
  }
  owner.add(this.marks,this.line)
  this.hide()
 }
 hide(){
  this.line.visible=false;this.marks.visible=false;this.line.geometry.setDrawRange(0,0)
  for(const g of this.marks.children)g.visible=false
 }
 reveal(age:number){
  if(this.line.visible&&this.fixed&&this.line.material.opacity===.91)return
  for(const g of this.marks.children)g.visible=true
  this.line.material.opacity=age>=.35?.91:.34+.57*ease(age/.35)
  this.commit()
 }
 private commit(){
  const points=this.line.geometry.getAttribute('position'),color=this.line.geometry.getAttribute('color')
  let count=0
  for(let i=0;i<N;i++){
   const g=this.marks.children[i];if(!g.visible)continue
   const tint=this.fixed?ink[2]:ink[i%3===0?0:1]
   g.updateMatrix()
   for(const p of shapes[i%shapes.length]){
    const q=this.point.copy(p).applyMatrix4(g.matrix)
    points.setXYZ(count,q.x,q.y,q.z);color.setXYZ(count,tint.r,tint.g,tint.b);count++
   }
  }
  points.needsUpdate=true;color.needsUpdate=true
  this.line.geometry.setDrawRange(0,count);this.line.visible=this.marks.visible=count>0
 }
 /** First cross the live sleeve, then briefly cover the torso, then converge.
  * Distances and delays are staging choices for this isolated exercise. */
 trace(age:number,palm:Vector3,headPosition:Vector3,hand:Object3D,head:Object3D){
  const n=this.normal.set(0,0,-1).transformDirection(head.matrixWorld).setY(0).normalize()
  if(n.lengthSq()<.8)n.set(0,0,-1)
  const side=this.side.set(-n.z,0,n.x),face=headPosition
  this.brow.copy(face).addScaledVector(n,.104);this.brow.y+=.043
  // An empty imported hand without the avatar rig uses a conservative
  // interpolation instead of an unrelated parent at the scene's origin.
  const elbow=hand.parent,shoulder=elbow?.parent
  if(elbow&&shoulder&&elbow.getWorldPosition(this.elbow).distanceTo(palm)<.58&&
     shoulder.getWorldPosition(this.shoulder).distanceTo(this.elbow)<.62){
   this.elbow.addScaledVector(n,.174);this.shoulder.addScaledVector(n,.20)
  }else{
   this.elbow.lerpVectors(palm,face,.41).addScaledVector(n,.22)
   this.shoulder.lerpVectors(palm,face,.67).addScaledVector(n,.24)
  }
  const yaw=Math.atan2(n.x,n.z)
  for(let i=0;i<N;i++){
   const g=this.marks.children[i],slot=(i*17)%N
   const spread=ease((age-.117-i*.0081)/.34),rise=ease((age-.795-slot*.0074)/.426)
   g.visible=spread>0&&rise<1;if(!g.visible)continue
   const col=slot%5-2,row=Math.floor(slot/5)
   const goal=this.destination.copy(face).addScaledVector(n,.245+.023*cos(i*1.63))
    .addScaledVector(side,col*(row===0?.141:.115)+.019*sin(i*1.37))
   goal.y-=.188+row*.144+.019*cos(i*.76)
   const u=1-spread,twist=sin(PI*spread)
   g.position.copy(palm).multiplyScalar(u*u*u).addScaledVector(this.elbow,3*u*u*spread)
    .addScaledVector(this.shoulder,3*u*spread*spread).addScaledVector(goal,spread*spread*spread)
    .addScaledVector(side,.087*twist*cos(i*2.3)).addScaledVector(n,.085*twist*sin(i*1.38))
   g.position.lerp(this.brow,rise).addScaledVector(n,.136*sin(PI*rise))
   g.rotation.set(.16*cos(i*2.1),yaw+.33*sin(i*1.61),.19*sin(i*1.7)+twist*1.9)
   g.scale.setScalar((.78+.49*twist+.23*sin(i*1.84)**2)*(1-.76*rise))
  }
  this.commit()
 }
}
const ink=[new Color(0xffecb2),new Color(0xffbd61),new Color(0xffdf9a)]
