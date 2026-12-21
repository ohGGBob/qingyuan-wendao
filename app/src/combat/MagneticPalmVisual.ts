import {
 AdditiveBlending,BufferGeometry,Material,CapsuleGeometry,ConeGeometry,DoubleSide,Float32BufferAttribute,Group,LineBasicMaterial,
 LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,RingGeometry,SphereGeometry,Vector3,
} from 'three'
import type {MagneticPalmReceipt} from './MagneticPalmReceipt'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const up=V(0,1,0)
const matte=(clr:number,em:number)=>new MeshStandardMaterial({color:clr,emissive:em,roughness:.47,metalness:.58})
function glow(clr:number,alpha:number){
 return new MeshBasicMaterial({color:clr,transparent:true,opacity:alpha,depthWrite:false,side:DoubleSide,blending:AdditiveBlending})
}
/** Narrow glove shell follows a real hand anchor. No changes to clothing,
 * permanent gear, avatar cosmetics or other character render passes. */
export class MagneticPalmVisual{
 readonly world=new Group()
 readonly glove=new Group()
 readonly mark=new Group()
 readonly needleTip:Mesh<ConeGeometry,MeshStandardMaterial>
 readonly needle=new Group()
 private readonly needleFlash:Mesh<SphereGeometry,MeshBasicMaterial>;
 private readonly impact=new Mesh(new RingGeometry(.04,.051,27),glow(0xb5cfdf,.8))
 private readonly crest=new Mesh(new SphereGeometry(.06,12,9),glow(0xaadcff,.34))
 private readonly irises=new BufferGeometry()
 private readonly handPoint=V()
 private readonly localDirection=V()
 private readonly bearing=V()
 private readonly previous=V()
 private readonly worldObjects=new Set<Group>()
 private readonly nativeMeshes=new Map<Mesh,Material>();
 private readonly ironSkin=matte(0x293039,0x0e141e);
 private didImpact=false
 private disposed=false
 constructor(scene:Object3D,anchor:Object3D,nativeSkin?:Material){
  if(nativeSkin)anchor.traverse(x=>{if(x instanceof Mesh&&x.material===nativeSkin)this.nativeMeshes.set(x,nativeSkin)});
  scene.add(this.world);anchor.add(this.glove);this.worldObjects.add(this.world);this.worldObjects.add(this.glove)
  const palm=matte(0x252c34,0x141921),silver=matte(0xb5bfcb,0x4b6580)
  const base=new Mesh(new CapsuleGeometry(.064,.109,5,12),palm)
  base.scale.set(1.18,.89,.70);base.position.y=-.012;this.glove.add(base)
  for(let i=0;i<4;i++){
   const length=[.075,.087,.080,.062][i];
   const f=new Mesh(new CapsuleGeometry(.013,length,4,7),palm)
   f.position.set((i-1.5)*.033,.101+length*.16,0);f.rotation.z=(i-1.5)*.078
   this.glove.add(f)
  }
  const thumb=new Mesh(new CapsuleGeometry(.017,.074,4,8),palm);
  thumb.position.set(-.083,.010,.020);thumb.rotation.z=.54;this.glove.add(thumb)
  this.mark.position.set(.002,-.013,.049);this.glove.add(this.mark)
  const positions=[-.053,-.025,0,-.025,.022,0,-.025,.022,0,-.005,.005,0,-.005,.005,0,.020,.034,0,.020,.034,0,.054,-.025,0,.054,-.025,0,-.053,-.025,0]
  this.irises.setAttribute('position',new Float32BufferAttribute(positions,3))
  this.mark.add(new LineSegments(this.irises,new LineBasicMaterial({color:0x9bddff,transparent:true,opacity:.91,depthWrite:false})))
  this.crest.scale.set(.88,.73,.28);this.mark.add(this.crest)
  this.needleTip=new Mesh(new ConeGeometry(.005,.093,12),silver);
  this.needleTip.position.y=.040;this.needle.add(this.needleTip)
  const metal=new Mesh(new CapsuleGeometry(.0038,.084,4,8),silver);metal.position.y=-.022;this.needle.add(metal)
  this.needleFlash=new Mesh(new SphereGeometry(.014,9,7),glow(0xcfe9ff,.43));this.needleFlash.position.y=.082;this.needle.add(this.needleFlash)
  this.world.add(this.needle,this.impact);this.glove.visible=this.mark.visible=this.needle.visible=this.impact.visible=false
 }
 update(r:MagneticPalmReceipt,anchor:Object3D,facing:number){
  if(this.disposed)return;
  const phase=r.phase;
  const fused=phase==='incoming'||phase==='held'||phase==='observed';
  this.glove.visible=fused;
  for(const [m,src] of this.nativeMeshes)m.material=fused?this.ironSkin:src;
  if(this.nativeMeshes.size){
   for(const c of this.glove.children)if(c!==this.mark)c.visible=false;
   this.mark.position.set(.027,-.036,0);this.mark.rotation.y=Math.PI*.5;this.mark.scale.setScalar(.60);
  }
  this.mark.visible=r.hasMark&&phase==='observed';
  anchor.getWorldPosition(this.handPoint);
  this.needle.visible=phase==='incoming'||phase==='held'||phase==='observed';
  this.needleFlash.visible=phase==='incoming';
  if(this.needle.visible){
   this.needle.position.copy(r.needle);
   this.bearing.subVectors(r.needle,this.previous);
   this.localDirection.set(Math.sin(facing),.05,-Math.cos(facing))
   if(phase==='incoming'&&this.bearing.lengthSq()>.000012)this.localDirection.copy(this.bearing).normalize();
   else this.localDirection.set(-.83,.31,.20).applyAxisAngle(up,-facing).normalize();
   this.needle.quaternion.setFromUnitVectors(up,this.localDirection.normalize());
  }
  this.previous.copy(r.needle);
  if(r.hit&&!this.didImpact){this.didImpact=true;this.impact.position.copy(r.palm);this.impact.rotation.y=facing}
  if(!r.hit)this.didImpact=false;
  this.impact.visible=r.hit&&phase==='held'&&r.age<.36;
  const a=Math.min(1,Math.max(0,r.age/.36));this.impact.scale.setScalar(.52+4.10*a);this.impact.material.opacity=.78*(1-a);
  this.crest.scale.setScalar(.66+.08*Math.sin(r.trialAge*6.5));
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;
  for(const [m,src] of this.nativeMeshes)m.material=src;this.nativeMeshes.clear();this.ironSkin.dispose();
  const seen=new Set<object>();
  for(const root of this.worldObjects){
   root.traverse(node=>{
    if(!(node instanceof Mesh||node instanceof LineSegments))return;
    if(!seen.has(node.geometry)){seen.add(node.geometry);node.geometry.dispose()}
    for(const m of Array.isArray(node.material)?node.material:[node.material])if(!seen.has(m)){seen.add(m);m.dispose()}
   });
   root.removeFromParent();
  }
  this.worldObjects.clear();
 }
}
