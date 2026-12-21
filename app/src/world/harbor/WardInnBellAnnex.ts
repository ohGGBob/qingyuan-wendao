import {Box3,BoxGeometry,Group,Mesh,MeshStandardMaterial,Vector3} from 'three'
import type {Collider} from '../../types'
import type {WardInnRoom} from './WardInnRoom'
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const wood=0x674641,trim=0x3f302c,linen=0xb7a788
/** Optional portion of the existing inn for the remainder of chapter 120.
 * Install only after the chapter's opening agreement has committed. The
 * dimension and route are scenic adaptation, not directions in the novel. */
export class WardInnBellAnnex{
 readonly group=new Group()
 readonly colliders:Collider[]=[]
 readonly innerPath:readonly Vector3[]
 readonly partition:Vector3
 readonly knuckle:Vector3
 readonly bellHandOff:Vector3
 readonly heroTrade:Vector3
 readonly sunTrade:Vector3
 private readonly colors=new Map<number,MeshStandardMaterial>()
 private attached:Collider[]|null=null
 constructor(readonly inn:WardInnRoom){
  this.group.name='嘉元城 · 引魂钟旁隔屋';
  inn.group.add(this.group)
  this.group.updateWorldMatrix(true,false)
  this.wall(-6.84,-4.94)
  this.wall(-3.69,-3.10)
  this.beam(.46,2.56,-4.02,.14,.38,1.91,trim)
  this.beam(.46,1.19,-4.95,.16,2.38,.12,trim)
  this.beam(.46,1.19,-3.69,.16,2.38,.12,trim)
  this.beam(.33,1.09,-5.31,.16,.37,.45,wood)
  this.beam(.245,1.115,-5.31,.016,.133,.15,trim)
  const local=(x:number,y:number,z:number)=>this.group.localToWorld(v(x,y,z))
  this.partition=local(-.16,0,-5.37)
  this.knuckle=local(.235,1.12,-5.31)
  this.heroTrade=local(-.27,0,-4.40)
  this.sunTrade=local(.50,0,-3.83)
  this.bellHandOff=local(.065,1.24,-4.08)
  this.innerPath=[local(1.08,0,-6.06),local(1.08,0,-4.56),local(-.10,0,-4.56),local(-.61,0,-3.55)]
 }
 private beam(x:number,y:number,z:number,w:number,h:number,d:number,color:number,solid=false){
   let material=this.colors.get(color)
   if(!material){material=new MeshStandardMaterial({color,roughness:.87});this.colors.set(color,material)}
   const piece=new Mesh(new BoxGeometry(w,h,d),material)
   piece.position.set(x,y,z);piece.castShadow=true;piece.receiveShadow=true;this.group.add(piece)
   if(solid){
    const box=new Box3(v(x-w/2,y-h/2,z-d/2),v(x+w/2,y+h/2,z+d/2)).applyMatrix4(this.group.matrixWorld)
    this.colliders.push({box,climbable:false})
   }
 }
 private wall(a:number,b:number){
  const z=(a+b)/2,d=b-a
  this.beam(.46,1.30,z,.108,2.58,d,linen,true)
  this.beam(.46,.21,z,.135,.41,d,trim)
  this.beam(.46,.74,z,.121,.13,d,wood)
  this.beam(.46,2.48,z,.133,.17,d,trim)
  for(let i=0;i<Math.max(2,Math.ceil(d/.43));i++){
   const n=Math.max(2,Math.ceil(d/.43))
   this.beam(.46,1.40,a+d*i/(n-1),.132,2.02,.044,wood)
  }
 }
 install(target:Collider[]){
  if(this.attached)return false
  target.push(...this.colliders);this.attached=target;return true
 }
 dispose(){
  if(this.attached)for(const item of this.colliders){const i=this.attached.indexOf(item);if(i>=0)this.attached.splice(i,1)}
  this.attached=null
  for(const m of this.colors.values())m.dispose()
  this.group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose()})
  this.group.removeFromParent()
 }
}
