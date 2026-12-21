import {BoxGeometry,CanvasTexture,Color,DoubleSide,Group,MathUtils,Mesh,MeshStandardMaterial,PlaneGeometry,SRGBColorSpace,Vector3 as V} from 'three'
import type {CharacterSculptor} from '../character/CharacterSculptor'
import {WardInnBellReach} from '../character/WardInnBellReach'
import type {BriefLeaf} from './WardXiRules'

const ease=MathUtils.smootherstep
const inks={man:'欧阳飞天',house:'独霸山庄'} as const
/** Reusable physical leaves. The ink is a cue for what she is describing, not a
 * copy of a letter, a portrait, a new item or a quest marker in the atlas. */
function ricePaper(kind:BriefLeaf){
 const canvas=document.createElement('canvas')
 canvas.width=288;canvas.height=428
 const g=canvas.getContext('2d')
 if(!g)return null
 const grad=g.createLinearGradient(0,0,288,402)
 grad.addColorStop(0,'#d9b885');grad.addColorStop(.35,'#f6e4bb');grad.addColorStop(.78,'#eed8ac');grad.addColorStop(1,'#cfab74')
 g.fillStyle=grad;g.fillRect(0,0,288,428)
 // Sparse short flax threads, generated once and independent of frame rate.
 let seed=331
 const rand=()=>((seed=Math.imul(seed,16807)>>>0)&65535)/65536
 for(let i=0;i<1180;i++){
  g.fillStyle=i%2?'rgba(91,48,21,.055)':'rgba(255,240,201,.12)'
  g.fillRect(rand()*288,rand()*428,rand()*8+1,rand()+.3)
 }
 g.strokeStyle='#98684d';g.lineWidth=2;g.strokeRect(13,13,262,402)
 g.lineWidth=1;g.strokeRect(18,18,252,392)
 // No invented floorplans, whereabouts, dates or biographical details.
 g.save();g.beginPath();g.rect(19,19,250,390);g.clip()
 for(const [k,c] of ['#c0b390','#a79e7e','#8e8a72'].entries()){
  const u=k*22
  g.fillStyle=c;g.beginPath();g.moveTo(5,329+u)
  g.quadraticCurveTo(43,320+u,78+u*.22,288+u)
  g.quadraticCurveTo(91,277+u,129,312+u)
  g.bezierCurveTo(185,352+u,183,279+u,221+u,277+u)
  g.lineTo(296,293+u);g.lineTo(296,447);g.lineTo(5,447);g.fill()
 }
 g.restore()
 g.fillStyle='#a74b36';g.beginPath();g.arc(kind==='house'?72:213,74,20,0,Math.PI*2);g.fill()
 g.fillStyle='#2d3030';g.font='bold 51px "Kaiti SC","KaiTi","Noto Serif CJK SC",serif';g.textAlign='center';g.textBaseline='middle'
 for(const [i,s] of [...inks[kind]].entries())g.fillText(s,144,76+i*61)
 g.strokeStyle='#963927';g.lineWidth=4;g.strokeRect(51,230,30,44);g.lineWidth=2;g.strokeRect(56,235,20,34)
 g.fillStyle='#963927';g.fillRect(61,241,4,27);g.fillRect(67,238,4,20)
 const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;t.anisotropy=4
 return t
}
type Leaf={pivot:Group;paper:Mesh<PlaneGeometry,MeshStandardMaterial>;side:1|-1;name:BriefLeaf}
const low=new Color(0xa48d72),ivory=new Color(0xfffbf5)
export class WardXiFolio {
 readonly root=new Group()
 private readonly pages:Leaf[]=[]
 private readonly right=new V()
 private readonly up=new V(0,1,0)
 private readonly face=new V()
 private readonly left=new V()
 private readonly end=new V()
 private readonly norm=new V()
 private readonly handA
 private readonly handB
 private readonly front
 private readonly back
 readonly sample={aGap:Infinity,bGap:Infinity,spread:0,held:false}
 constructor(readonly owner:CharacterSculptor){
  const block=new BoxGeometry(1,1,1)
  const bindings=new MeshStandardMaterial({color:0x2b4746,roughness:.74})
  const gold=new MeshStandardMaterial({color:0xb18442,roughness:.48,metalness:.51})
  const deckle=new MeshStandardMaterial({color:0xd9bb86,roughness:.89})
  const box=(g:Group,m:MeshStandardMaterial,w:number,h:number,d:number,x:number,y:number,z:number)=>{
   const s=new Mesh(block,m);s.scale.set(w,h,d);s.position.set(x,y,z);g.add(s)
  }
  this.root.name='严氏 · 两页消息'
  box(this.root,gold,.012,.261,.014,0,.038,0)
  for(const side of [-1,1] as const){
   const name=side===-1?'house':'man'
   const pivot=new Group()
   const x=side*.092
   box(pivot,bindings,.188,.259,.009,x,.038,-.008)
   box(pivot,deckle,.174,.245,.01,x,.038,0)
   const paper=new Mesh(new PlaneGeometry(.172,.242),new MeshStandardMaterial({map:ricePaper(name),roughness:.88,side:DoubleSide}))
   paper.position.set(x,.038,.0053);pivot.add(paper)
   for(let i=0;i<4;i++)box(pivot,gold,.015,.005,.002,side*.009,i*.062-.052,.006)
   this.pages.push({side,pivot,paper,name});this.root.add(pivot)
  }
  // The travel sculptor's base faces local +z, so anatomical right has -x.
  this.handA=owner.parts.arms.find(a=>a.s===1)!.arm
  this.handB=owner.parts.arms.find(a=>a.s===-1)!.arm
  this.front=new WardInnBellReach(owner,1)
  this.back=new WardInnBellReach(owner,-1)
  this.root.visible=false
 }
 release(){
  this.front.release();this.back.release();this.root.visible=false
  this.sample.held=false;this.sample.aGap=this.sample.bGap=Infinity
 }
 /** Hinge, paper and fingertips share the same transform. The book stays
  * in Yan's hands and never moves to the hero, at any point. */
 pose(level:number,selected?:BriefLeaf){
  const w=ease(level,0,1)
  const a=this.handA.getWorldPosition(this.left),b=this.handB.getWorldPosition(this.end)
  const along=this.right.subVectors(b,a).setY(0).normalize()
  this.face.crossVectors(along,this.up)
  // World-space socket at the spine; pages fold towards the reader.
  this.root.rotation.y=Math.atan2(this.face.x,this.face.z)
  this.root.position.copy(a).lerp(b,.5).addScaledVector(this.face,.192+.133*w)
  this.root.position.y-=.307-.114*w
  const angle=.99-.924*w
  for(const leaf of this.pages){
   leaf.pivot.rotation.y=-leaf.side*angle
   leaf.paper.material.color.copy(selected&&leaf.name!==selected?low:ivory)
  }
  this.root.updateMatrixWorld(true)
  const da=.184*Math.cos(angle),dz=.184*Math.sin(angle)
  const origin=this.root.position
  this.norm.copy(this.face).negate()
  const point=(out:V,u:number)=>{
   out.copy(origin).addScaledVector(along,da*u).addScaledVector(this.face,dz)
   out.y-=.034
   return out
  }
  const s=this.sample
  s.spread=w
  const left=this.front.aim(point(a,-1),this.norm,'palm')
  const right=this.back.aim(point(b,1),this.norm,'palm')
  s.aGap=left?left.distanceTo(a):Infinity;s.bGap=right?right.distanceTo(b):Infinity
  s.held=s.aGap<.015&&s.bGap<.015
  this.root.visible=s.held
  return s.held
 }
 marker(kind:BriefLeaf,out:V){
  const p=this.pages[kind==='house'?0:1]
  return p.paper.localToWorld(out.set(0,0,.002))
 }
}
