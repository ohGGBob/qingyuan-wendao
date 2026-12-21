import {AdditiveBlending,BufferAttribute,BufferGeometry,Color,DoubleSide,DynamicDrawUsage,Group,
 LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,OctahedronGeometry,SphereGeometry,TorusGeometry,Vector3,
 type Material,type Object3D} from 'three'

const {sin,cos,min,max,PI}=Math
const knots=18,rows=25,sides=10
const vec=()=>new Vector3()
const vectors=(n:number)=>Array.from({length:n},vec)
const axis=new Vector3(0,1,0),front=new Vector3(0,0,-1)
const attr=(n:number)=>new BufferAttribute(new Float32Array(n*3),3).setUsage(DynamicDrawUsage)
function glow(color:number,opacity:number){
 return new MeshBasicMaterial({color,opacity,transparent:true,blending:AdditiveBlending,
    depthWrite:false,side:DoubleSide,forceSinglePass:true,toneMapped:false})
}
function line(n:number,color:number,alpha:number){
 const g=new BufferGeometry()
 g.setAttribute('position',attr(n*2))
 const l=new LineSegments(g,new LineBasicMaterial({color,opacity:alpha,transparent:true,toneMapped:false,depthWrite:false}))
 l.frustumCulled=l.visible=false
 return l
}
function strip(n:number){
 const g=new BufferGeometry(),index:number[]=[]
 for(let i=0;i<n;i++){
  const a=i*2
  index.push(a,a+1,a+2,a+1,a+3,a+2)
 }
 g.setAttribute('position',attr((n+1)*2));g.setIndex(index)
 const m=new Mesh(g,glow(0xffAD34,.49));m.frustumCulled=m.visible=false
 return m
}
function skin(){
 const g=new BufferGeometry(),index:number[]=[],colors:number[]=[]
 const dark=new Color(0x923d12),gold=new Color(0xf7a72c),ivory=new Color(0xffedb1)
 for(let r=0;r<rows;r++)for(let i=0;i<sides;i++){
  const j=r*sides+i,k=r*sides+(i+1)%sides
  if(r<rows-1)index.push(j,k,j+sides,k,k+sides,j+sides)
  const height=.5-.5*sin(i*PI*2/sides),ridge=(r+i%2)%3===0
  const light=dark.clone().lerp(gold,.17+height*.75)
  if(ridge)light.lerp(ivory,.21+height*.3)
  colors.push(light.r,light.g,light.b)
 }
 g.setAttribute('position',attr(rows*sides));g.setAttribute('color',new BufferAttribute(new Float32Array(colors),3));g.setIndex(index)
 const m=new Mesh(g,new MeshBasicMaterial({vertexColors:true,side:DoubleSide,toneMapped:false}))
 m.frustumCulled=false
 return m
}
function makeHead(){
 const g=new Group(),round=new SphereGeometry(1,12,7),facet=new OctahedronGeometry(1,0)
 const gold=new MeshBasicMaterial({color:0xffbd44,toneMapped:false})
 const pale=new MeshBasicMaterial({color:0xffe59b,toneMapped:false})
 const pupil=new MeshBasicMaterial({color:0x4d2217,toneMapped:false})
 const skull=new Mesh(round,gold);skull.scale.set(.202,.142,.252);g.add(skull)
 const jaw=new Mesh(round,pale);jaw.scale.set(.153,.062,.21);jaw.position.set(0,-.07,-.114);g.add(jaw)
 for(const sign of [-1,1]){
  const eye=new Mesh(facet,pupil);eye.scale.set(.035,.033,.065)
  eye.position.set(sign*.161,.032,-.132);g.add(eye)
 }
 return g
}

/** The roots and every transient buffer are allocated once at trial entry.
 * The renderer receives the actual accepted flight samples; it cannot land a hit. */
export class GoldSerpentVisual{
 readonly root=new Group()
 readonly target=new Group()
 readonly serpent=new Group()
 readonly arcs=[line(knots,0xfff6cf,.96),line(knots,0xffeb9b,.97)]
 private readonly soft=[strip(knots),strip(knots)]
 private readonly paths=[vectors(knots+1),vectors(knots+1)]
 private readonly spine=vectors(rows)
 private readonly body=skin()
 private readonly crest=line((rows-1)*2,0xffeab0,.78)
 private readonly head=makeHead()
 private readonly pulse=new Mesh(new TorusGeometry(1,.036,5,36),glow(0xffb63c,.83))
 private readonly right=vec()
 private readonly tangent=vec()
 private readonly up=vec()
 private readonly point=vec()
 private readonly quiet=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches
 private contact=-Infinity
 constructor(scene:Object3D){
  scene.add(this.root)
  this.root.add(this.target,this.serpent,this.pulse,...this.arcs,...this.soft)
  this.serpent.add(this.head,this.body,this.crest)
  this.target.add(new Mesh(new OctahedronGeometry(.25,1),new MeshBasicMaterial({color:0x597978})),
   new Mesh(new TorusGeometry(.34,.023,5,32),glow(0xa0dfc8,.86)))
  this.target.visible=false
  this.clear()
 }
 idle(t:number){
  if(!this.quiet)this.target.rotation.set(.095*sin(t*2.4),.28*sin(t*.86),t*.54)
 }
 trace(index:number,from:Vector3,to:Vector3,right:Vector3,sign:number,f:number){
  const path=this.paths[index],arc=this.arcs[index],haze=this.soft[index]
  const core=arc.geometry.getAttribute('position'),rim=haze.geometry.getAttribute('position')
  for(let i=0;i<=knots;i++){
   const t=i/knots,point=path[i].lerpVectors(from,to,t*f)
   const k=sin(t*PI)*f,wave=this.quiet?0:.042*sin(i*2.7+f*4)
   point.addScaledVector(right,sign*k*(.31+wave))
   point.y+=k*(.15+(this.quiet?0:.057*sin(i*4.9+sign*f*4)))
   if(i>0)core.setXYZ(i*2-1,point.x,point.y,point.z)
   if(i<knots)core.setXYZ(i*2,point.x,point.y,point.z)
   const r=.009+.025*k+.015*f*t
   rim.setXYZ(i*2,point.x-right.x*r,point.y-r,point.z-right.z*r)
   rim.setXYZ(i*2+1,point.x+right.x*r,point.y+r,point.z+right.z*r)
  }
  core.needsUpdate=rim.needsUpdate=true
  arc.visible=haze.visible=true
  return path
 }
 paint(points:Vector3[],last:number,initial:Vector3){
  this.serpent.visible=true
  const at=points[last]
  this.head.position.copy(at)
  if(last)this.tangent.subVectors(at,points[last-1]).normalize()
  else this.tangent.copy(initial)
  this.head.quaternion.setFromUnitVectors(front,this.tangent)
  this.head.scale.setScalar(.46+.54*min(1,last/10))
  this.body.visible=this.crest.visible=last>0
  if(!last)return
  // A short serpent unfurls into a full one. Never collapse 20+ cross
  // sections on top of the caster while there is no flight history.
  const length=min(last,48)
  for(let i=0;i<rows;i++){
   const offset=last-length*i/(rows-1),a=Math.floor(offset)
   this.spine[i].lerpVectors(points[a],points[min(last,a+1)],offset-a)
  }
  const skin=this.body.geometry.getAttribute('position'),crest=this.crest.geometry.getAttribute('position')
  for(let i=0;i<rows;i++){
   const at=this.spine[i],progress=i/(rows-1)
   this.tangent.subVectors(this.spine[max(0,i-1)],this.spine[min(rows-1,i+1)]).normalize()
   this.right.crossVectors(this.tangent,axis)
   if(this.right.lengthSq()<1e-6)this.right.set(1,0,0)
   else this.right.normalize()
   this.up.crossVectors(this.tangent,this.right)
   const r=(.157-.149*progress**1.35)*(.41+.59*min(1,last/13))*(i%2?.94:1)
   for(let k=0;k<sides;k++){
    const angle=2*PI*k/sides
    const p=this.point.copy(at).addScaledVector(this.right,r*cos(angle)).addScaledVector(this.up,.84*r*sin(angle))
    skin.setXYZ(i*sides+k,p.x,p.y,p.z)
   }
   for(const sign of [-1,1]){
    const k=i*4+(sign===1?2:0)
    const p=this.point.copy(at).addScaledVector(this.right,r*sign*(i%2?.55:.28)).addScaledVector(this.up,-r*(i%2?.75:.84))
    if(i>0)crest.setXYZ(k-3,p.x,p.y,p.z)
    if(i<rows-1)crest.setXYZ(k,p.x,p.y,p.z)
   }
  }
  skin.needsUpdate=crest.needsUpdate=true
 }
 touch(location:Vector3,direction:Vector3,at:number){
  this.clear();this.contact=at;this.pulse.position.copy(location)
  this.pulse.quaternion.setFromUnitVectors(front,direction)
 }
 after(t:number){
  const age=t-this.contact
  this.pulse.visible=age>=0&&age<.52
  if(!this.pulse.visible)return
  const u=age/.52
  this.pulse.scale.setScalar(this.quiet?.38:.16+.62*(1-(1-u)**2))
  this.pulse.material.opacity=(1-u)*(this.quiet?.58:.86)
 }
 clear(){
  this.contact=-Infinity
  this.serpent.visible=this.pulse.visible=false
  for(const o of this.arcs)o.visible=false
  for(const o of this.soft)o.visible=false
 }
 dispose(){
  this.root.removeFromParent()
  const geometry=new Set<BufferGeometry>(),materials=new Set<Material>()
  this.root.traverse(node=>{
   if(node instanceof Mesh||node instanceof LineSegments){
    geometry.add(node.geometry)
    if(Array.isArray(node.material))node.material.forEach(m=>materials.add(m))
    else materials.add(node.material)
   }
  })
  for(const g of geometry)g.dispose()
  for(const m of materials)m.dispose()
 }
}
