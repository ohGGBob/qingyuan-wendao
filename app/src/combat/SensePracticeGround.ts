import {Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3} from 'three'
import type {Collider} from '../types'

/** Physical screen for the isolated god-sense lesson. Not a magical target
 * beacon: no lights, nameplates or paths distinguish the hidden practice actors.
 * The chapter 401 screen is a seal; the exact scenery is our rehearsal. */
export class SensePracticeGround {
 readonly root=new Group()
 readonly screen:Collider
 private readonly materials:MeshStandardMaterial[]
 private readonly original:Collider[]
 constructor(parent:Group, world:{colliders:Collider[];ground(x:number,z:number,fromY?:number):number},start:Vector3) {
  const wood=new MeshStandardMaterial({color:0x634735,roughness:.92})
  const cloth=new MeshStandardMaterial({color:0x7b776c,roughness:.96})
  const stone=new MeshStandardMaterial({color:0x626665,roughness:1})
  this.materials=[wood,cloth,stone];this.original=world.colliders
  this.root.name='茶室禁制演练 · 木屏与两侧通道'
  parent.add(this.root)
  const dx=1.02,dz=-13.05, cx=start.x+dx, cz=start.z+dz
  const h=world.ground(cx,cz,start.y+2), cy=Number.isFinite(h)?h:start.y
  this.root.position.set(cx,cy,cz)
  const part=(w:number,h:number,d:number,x:number,y:number,z:number,b:MeshStandardMaterial,cast=true)=>{
   const m=new Mesh(new BoxGeometry(w,h,d),b);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;this.root.add(m);return m
  }
  for(const x of [-1.56,1.56]){
   part(.20,.26,.68,x,.13,0,stone)
   part(.124,2.25,.138,x,1.24,0,wood)
  }
  for(const y of [.34,1.84,2.22])part(3.18,.10,.108,0,y,0,wood)
  for(const x of [-1.05,-.53,0,.53,1.05]){
   part(.515,1.77,.043,x,1.27,0,cloth,false)
   part(.043,1.86,.072,x-.261,1.26,.014,wood)
  }
  for(const x of [-1.03,0,1.03]){
   part(.43,.026,.015,x,1.63,.030,wood,false)
   part(.022,.105,.016,x,1.63,.032,wood,false)
  }
  const box=new Box3(new Vector3(cx-1.65,cy+.12,cz-.14),new Vector3(cx+1.65,cy+2.38,cz+.14))
  this.screen={box,climbable:false};this.original.push(this.screen)
 }
 dispose(){
  const k=this.original.indexOf(this.screen)
  if(k>=0)this.original.splice(k,1)
  this.root.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose()})
  for(const p of this.materials)p.dispose()
  this.root.removeFromParent()
 }
}
