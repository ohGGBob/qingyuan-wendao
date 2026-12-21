import {Box3, BoxGeometry, CylinderGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, Vector3} from 'three'
import type {Collider,Player} from '../types'
import type {WardInnRoom} from '../world/harbor/WardInnRoom'
import {WalkAcross} from './WardXiRules'

/** Local use only: the room has a permanently clear doorway in the earlier
 * bell scene. Nothing is added there until the second departure from Mo's. */
export class WardXiDoor {
 private readonly leaves: {hinge:Group,side:number,slab:Collider}[]=[]
 private readonly frame=new Group()
 readonly inward:WalkAcross
 private readonly local=new Vector3()
 private q=0
 constructor(readonly room:WardInnRoom,lists:Collider[][],opened:boolean){
  this.frame.name='客栈 · 候客的房门'
  this.inward=new WalkAcross(room.doorway,room.heading+Math.PI,.715)
  room.group.add(this.frame)
  const elm=new MeshStandardMaterial({color:0x663e2e,roughness:.84})
  const edge=new MeshStandardMaterial({color:0x372820,roughness:.66})
  const paper=new MeshStandardMaterial({color:0xd2b18a,roughness:.88})
  const bronze=new MeshStandardMaterial({color:0xbb9059,roughness:.43,metalness:.44})
  for(const s of [-1,1]){
   const hinge=new Group(),slab:Collider={box:new Box3(),climbable:false}
   this.frame.add(hinge);hinge.position.set(.973*s,0,0)
   this.leaves.push({hinge,side:s,slab})
   for(const list of new Set(lists))list.push(slab)
   const wood=(x:number,y:number,z:number,w:number,h:number,d:number,mat:MeshStandardMaterial)=>{
    const piece=new Mesh(new BoxGeometry(w,h,d),mat)
    piece.position.set(-s*x,y,z);piece.castShadow=mat===elm;piece.receiveShadow=true;hinge.add(piece)
   }
   wood(.483,1.464,0,.965,2.84,.072,elm)
   wood(.483,1.857,.047,.80,1.41,.017,paper)
   for(let i=0;i<5;i++)wood(.10+.192*i,1.857,.063,.034,1.45,.035,edge)
   for(const y of [1.16,1.86,2.56,.17,.94,2.74])wood(.483,y,.06,.88,.049,.045,edge)
   for(const y of [.26,.86,2.64])wood(.235,y,.091,.47,.067,.02,bronze)
   const latch=new Mesh(new CylinderGeometry(.061,.05,.055,12),bronze)
   latch.rotation.x=Math.PI/2;latch.position.set(-s*.854,1.046,.089);hinge.add(latch)
  }
  this.set(opened?1:0)
 }
 get opened(){return this.q>=1}
 get fraction(){return this.q}
 set(q:number){
  this.q=MathUtils.clamp(q,0,1)
  const arc=MathUtils.smoothstep(this.q,.06,.98)*Math.PI*.5
  for(const {side:s,hinge,slab} of this.leaves){
   hinge.rotation.y=-s*arc
   hinge.updateWorldMatrix(true,false)
   // Rotated bounds of the real panel, including the face of its lattice.
   slab.box.min.set(s===1?-.968:0,.04,-.037)
   slab.box.max.set(s===1?0:.968,2.884,.08)
   slab.box.applyMatrix4(hinge.matrixWorld)
  }
  if(this.q<1)this.inward.reset()
 }
 signed(point:Vector3){return this.room.group.worldToLocal(this.local.copy(point))}
 entry(p:Player){
  const v=this.signed(p.position)
  return p.mode==='ground'&&p.health>0&&Math.abs(v.y)<.19&&Math.abs(v.x)<.88&&v.z>.42&&v.z<2.38
 }
 stepIn(p:Player,dt:number,focused:boolean){
  return this.inward.update(p,dt,focused&&this.opened)&&this.room.isThroughDoor(p.position)
 }
}
