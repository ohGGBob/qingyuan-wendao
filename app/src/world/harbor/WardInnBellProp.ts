import {CylinderGeometry,Group,LatheGeometry,Mesh,MeshStandardMaterial,SphereGeometry,TorusGeometry,Vector2,Vector3,type Object3D} from 'three'
/** Pocket-sized 引魂钟. Distinct from the late original's 千魂铃 effects. */
export class WardInnBellProp{
 readonly root=new Group()
 readonly clapper:Mesh
 private readonly metal=new MeshStandardMaterial({color:0x917447,roughness:.40,metalness:.76})
 private readonly edge=new MeshStandardMaterial({color:0xb39860,roughness:.31,metalness:.78})
 private readonly wick=new MeshStandardMaterial({color:0x4a2929,roughness:.85,metalness:.04})
 constructor(parent:Object3D){
  this.root.name='引魂钟 · 随身小钟';parent.add(this.root)
  const lathe=(xy:readonly number[][])=>new LatheGeometry(xy.map(([x,y])=>new Vector2(x!,y!)),34)
  const skirt=new Mesh(lathe([[.065,-.065],[.068,-.061],[.062,-.052],[.048,-.024],[.035,.002],[.032,.022],[.018,.044],[.005,.052],[0,.054],
    [.003,.046],[.014,.037],[.027,.020],[.029,.002],[.041,-.024],[.060,-.066]]),this.metal)
  skirt.castShadow=true;skirt.receiveShadow=true;this.root.add(skirt)
  for(const [r,y,w] of [[.061,-.061,.007],[.036,.017,.003],[.023,.042,.003]]){
   const shine=new Mesh(new TorusGeometry(r!,w!,7,34),this.edge);shine.rotation.x=Math.PI*.5;shine.position.y=y!;this.root.add(shine)
  }
  const ring=new Mesh(new TorusGeometry(.019,.0048,8,24),this.edge);ring.position.y=.063;this.root.add(ring)
  const cord=new Mesh(new TorusGeometry(.013,.0029,7,20),this.wick);cord.rotation.z=.47;cord.rotation.y=.91;cord.position.y=.077;this.root.add(cord)
  const reed=new Mesh(new CylinderGeometry(.0024,.0025,.057,12),this.edge);reed.position.y=-.025;this.root.add(reed)
  this.clapper=new Mesh(new SphereGeometry(.0125,14,10),this.metal);this.clapper.position.y=-.054;this.root.add(this.clapper)
  this.root.visible=false
 }
 pose(world:Vector3,yaw:number,rattle:number){
  if(!Number.isFinite(world.x+world.y+world.z+yaw+rattle))return false
  this.root.position.copy(world)
  if(this.root.parent)this.root.parent.worldToLocal(this.root.position)
  this.root.rotation.set(.125*Math.sin(rattle*9),yaw,.07*Math.sin(rattle*7))
  this.clapper.position.x=.013*Math.sin(rattle*11)
  this.root.visible=true
  return true
 }
 hide(){this.root.visible=false}
 dispose(){
  this.root.traverse(n=>{if(n instanceof Mesh)n.geometry.dispose()})
  this.metal.dispose();this.edge.dispose();this.wick.dispose();this.root.removeFromParent()
 }
}
