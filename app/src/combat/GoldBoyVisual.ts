import {AdditiveBlending,BufferGeometry,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,Points,PointsMaterial,SphereGeometry,Vector3} from 'three'

const form=new SphereGeometry(1,24,16)
const skin=new MeshStandardMaterial({color:0xbc784c,emissive:0x572140,emissiveIntensity:.65,metalness:.53,roughness:.60})
const shade=new MeshStandardMaterial({color:0x6a436b,emissive:0x281b4f,emissiveIntensity:.67,metalness:.39,roughness:.65})
const violet=new MeshStandardMaterial({color:0x6a3673,emissive:0x3b245c,emissiveIntensity:.78,metalness:.47,roughness:.57})
const ivory=new MeshBasicMaterial({color:0xd8d095})
const amber=new MeshBasicMaterial({color:0xfdfaab})
const iris=new MeshBasicMaterial({color:0x44214b})
const matte=new MeshBasicMaterial({color:0x4d3141})
const blob=(group:Group,x:number,y:number,z:number,a:number,b:number,c:number,material=skin as MeshStandardMaterial|MeshBasicMaterial)=>{
 const o=new Mesh(form,material);o.position.set(x,y,z);o.scale.set(a,b,c);group.add(o);return o
}
const pivot=(g:Group,x:number,y:number,z:number)=>{const p=new Group();g.add(p);p.position.set(x,y,z);return p}
type Limb={a:Group;b:Group;side:number}
/** Adult-non-specific spirit sculpture, not a child or human portrait.
 * Ch.2351 visible form: smooth purple-gold small figure, eye light, no hair,
 * no brow and no nose. Makes no claim about its unseen novel wardrobe. */
export class GoldBoyVisual{
 readonly root=new Group()
 readonly head:Group
 readonly chest:Group
 readonly arms:Limb[]=[]
 readonly legs:Limb[]=[]
 readonly eyes:Mesh[]=[]
 readonly aura:Points<BufferGeometry,PointsMaterial>
 private readonly tmp=new Vector3()
 private facing=0
 constructor(){
  this.chest=pivot(this.root,0,.20,0)
  blob(this.chest,0,.073,0,.128,.18,.087,violet)
  blob(this.chest,0,.166,-.012,.143,.102,.099,skin)
  blob(this.chest,0,.028,.001,.100,.12,.087,shade)
  const wrap=blob(this.chest,0,-.035,-.005,.108,.031,.102,ivory);wrap.rotation.z=-.17
  this.head=pivot(this.chest,0,.288,-.012)
  blob(this.head,0,.015,.020,.111,.138,.093)
  blob(this.head,0,-.040,-.005,.092,.08,.080)
  blob(this.head,0,-.057,-.051,.033,.007,.010,matte)
  for(const side of [-1,1]){
   blob(this.head,side*.102,-.012,.010,.026,.044,.028,shade)
   const dark=blob(this.head,side*.046,.021,-.064,.039,.023,.023,shade)
   dark.rotation.z=side*.21
   const eye=blob(this.head,side*.047,.021,-.084,.031,.010,.007,amber);eye.rotation.z=side*.16
   this.eyes.push(eye)
   blob(this.head,side*.050,.021,-.091,.010,.009,.003,iris)
   blob(this.head,side*.046,.026,-.095,.004,.003,.002,ivory)
   const shoulder=pivot(this.chest,side*.125,.125,.005),fore=pivot(shoulder,0,-.117,.007)
   blob(shoulder,0,-.061,.002,.038,.078,.037,skin)
   blob(fore,0,-.054,.005,.032,.066,.031)
   blob(fore,0,-.116,-.006,.032,.042,.024)
   for(let i=0;i<4;i++)blob(fore,(i-1.5)*.013,-.149,-.009,.008,.017,.008)
   this.arms.push({a:shoulder,b:fore,side})
   const hip=pivot(this.chest,side*.053,-.080,0),leg=pivot(hip,0,-.112,.008)
   blob(hip,0,-.056,.001,.043,.081,.044,violet)
   blob(leg,0,-.047,.005,.035,.068,.032,shade)
   blob(leg,0,-.102,-.019,.032,.023,.051,skin)
   this.legs.push({a:hip,b:leg,side})
  }
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(new Float32Array(58*3),3))
  this.aura=new Points(g,new PointsMaterial({color:0xffc571,transparent:true,opacity:.70,blending:AdditiveBlending,depthWrite:false,size:.035}))
  this.aura.frustumCulled=false;this.root.add(this.aura)
 }
 pose(t:number,location:Vector3,lookAt:Vector3,travel:number,settled:boolean){
  this.root.position.copy(location);this.root.position.y+=.046*Math.sin(t*5.5)
  const target=this.tmp.copy(lookAt).sub(location);target.y=0
  if(target.lengthSq()>.032){
   const yaw=Math.atan2(-target.x,-target.z),d=Math.atan2(Math.sin(yaw-this.facing),Math.cos(yaw-this.facing))
   this.facing+=d*.10
  }
  this.root.rotation.y=this.facing
  const rush=Math.max(0,Math.min(1,travel/9))
  this.chest.rotation.x=.025-rush*.31
  this.head.rotation.x=.043*Math.sin(t*3.1)+rush*.11
  for(const arm of this.arms){arm.a.rotation.z=arm.side*(.21+.12*rush);arm.a.rotation.x=.05+arm.side*.076*Math.sin(t*8);arm.b.rotation.x=settled?-.82:-.37}
  for(const l of this.legs){l.a.rotation.x=.13+.24*rush+.075*l.side*Math.sin(t*6.2);l.b.rotation.x=.36+.68*rush}
  const points=this.aura.geometry.getAttribute('position')
  for(let i=0;i<points.count;i++){
   const life=(t*(rush?1.75:.71)+i*.619)%1,a=i*2.4+t*4.3,r=.22+life*.25
   points.setXYZ(i,Math.cos(a)*r*.70,life*.69-.21,Math.sin(a)*r*.65+rush*life*.42)
  }
  points.needsUpdate=true
 }
}
