import {Box3,BoxGeometry,CanvasTexture,Group,Mesh,MeshStandardMaterial,PlaneGeometry,SRGBColorSpace,Vector3,type Object3D} from 'three'
import type {Collider} from '../../types'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
/** Scene adaptation: the novel locates the venue in the west district, not on
 * these blocks. A shallow street facade leaves the traversable approach free. */
export class WardXiangDoor {
 readonly root=new Group()
 readonly threshold=V(-23.95,0,-35.5)
 readonly approach=V(-22.50,0,-35.5)
 readonly markers=[V(-3.021,0,-22.39),V(-6.50,0,-35.50),this.approach.clone()]
 readonly colliders:Collider[]=[]
 private readonly mats:MeshStandardMaterial[]=[]
 private sign?:CanvasTexture
 private installed?:Collider[]
 private readonly local=V()
 constructor(parent:Object3D){
  this.root.name='嘉元城西 · 潇湘院街门'
  parent.add(this.root);this.root.position.copy(parent.worldToLocal(this.threshold.clone()))
  this.root.rotation.y=Math.PI/2;this.root.updateWorldMatrix(true,false)
  const mat=(color:number,roughness=.86)=>{const m=new MeshStandardMaterial({color,roughness});this.mats.push(m);return m}
  const plaster=mat(0xc7ad84),wood=mat(0x613333),dark=mat(0x3e2626),tile=mat(0x426662),trim=mat(0xa28352),earth=mat(0x756750)
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,m:MeshStandardMaterial,solid=false)=>{
   const mesh=new Mesh(new BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;this.root.add(mesh)
   if(solid)this.colliders.push({climbable:false,box:new Box3(V(x-w/2,y-h/2,z-d/2),V(x+w/2,y+h/2,z+d/2)).applyMatrix4(this.root.matrixWorld)})
   return mesh
  }
  box(0,.045,.13,3.06,.09,.55,earth);
  box(0,1.48,-.63,3.08,2.96,.18,dark,true)
  for(const side of [-1,1]){
   box(side*1.13,1.48,-.17,.86,2.96,.23,plaster,true)
   box(side*.72,1.42,-.06,.16,2.84,.23,wood,true)
   box(side*.355,1.28,-.23,.67,2.55,.10,wood)
   for(let i=0;i<3;i++)box(side*.35,.74+i*.52,-.171,.62,.058,.032,dark)
   box(side*.13,1.23,-.164,.065,.11,.05,trim)
   box(side*1.08,2.16,.035,.35,.51,.24,trim)
   box(side*1.08,1.92,.056,.51,.06,.31,dark)
   box(side*1.08,2.41,.035,.49,.065,.29,dark)
   const lantern=mat(0xe8ac75)
   lantern.emissive.setHex(0xbc6633);lantern.emissiveIntensity=.25
   box(side*1.08,2.16,.066,.29,.46,.22,lantern)
  }
  box(0,2.89,-.075,3.17,.19,.35,dark,true)
  box(0,3.06,-.08,3.26,.14,.91,tile)
  box(0,3.145,-.18,3.28,.08,.60,tile)
  for(let j=0;j<19;j++)box(-1.56+j*.174,3.05,.35,.11,.11,.13,trim)
  // The listening spot is beside the gate, not in the middle of the
  // paving. A shallow, cantilevered eave shades it without blocking the route.
  box(-2.45,2.90,.44,1.89,.12,1.92,tile).rotation.x=.10
  box(-2.45,2.73,1.31,1.92,.14,.11,dark)
  box(-2.45,2.79,.01,1.93,.12,.13,wood)
  for(let i=0;i<10;i++)box(-3.31+i*.19,2.887,.44,.071,.12,1.99,tile).rotation.x=.10
  for(const x of [-3.21,-1.65]){
   box(x,2.75,.57,.095,.131,1.59,wood)
   box(x,2.63,1.18,.135,.10,.21,trim)
  }
  box(0,2.66,.08,1.34,.31,.16,dark);box(0,2.66,.164,1.20,.235,.02,wood)
  if(typeof document!=='undefined'){
   const canvas=document.createElement('canvas');canvas.width=384;canvas.height=92
   const ctx=canvas.getContext('2d')
   if(ctx){
    ctx.fillStyle='#4b2927';ctx.fillRect(0,0,384,92);ctx.strokeStyle='#b89a59';ctx.lineWidth=3;ctx.strokeRect(7,7,370,78)
    ctx.fillStyle='#e7cb89';ctx.font='600 49px "Noto Serif CJK SC","SimSun",serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('潇 湘 院',192,46)
    this.sign=new CanvasTexture(canvas);this.sign.colorSpace=SRGBColorSpace
    const paper=mat(0xffffff);paper.map=this.sign
    const plaque=new Mesh(new PlaneGeometry(1.22,.276),paper);plaque.position.set(0,2.66,.178);this.root.add(plaque)
   }
  }
 }
 install(list:Collider[]){if(this.installed)return;this.installed=list;list.push(...this.colliders)}
 canLook(at:Vector3,yaw:number){
  if(!Number.isFinite(at.x+at.y+at.z+yaw))return false
  const p=this.root.worldToLocal(this.local.copy(at));
  const dx=this.threshold.x-at.x,dz=this.threshold.z-at.z,dist=Math.hypot(dx,dz)
  return Math.abs(p.x)<1.16&&Math.abs(p.y)<.21&&p.z>=.48&&p.z<=2.30&&dist>.45&&
   (Math.sin(yaw)*dx-Math.cos(yaw)*dz)/dist>.63
 }
 dispose(){
  if(this.installed)for(const c of this.colliders){const i=this.installed.indexOf(c);if(i>=0)this.installed.splice(i,1)}
  this.mats.forEach(m=>m.dispose());this.sign?.dispose();this.root.traverse(q=>{if(q instanceof Mesh)q.geometry.dispose()});this.root.removeFromParent()
 }
}
