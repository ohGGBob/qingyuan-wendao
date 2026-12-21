import {AdditiveBlending,CatmullRomCurve3,ConeGeometry,CylinderGeometry,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,Quaternion,SphereGeometry,TubeGeometry,Vector3} from 'three'

const ellipsoid=new SphereGeometry(1,20,13),scaleShape=new ConeGeometry(1,1,5)
const jade=new MeshStandardMaterial({color:0x399475,emissive:0x0d4b36,emissiveIntensity:.49,metalness:.46,roughness:.51,flatShading:true})
const belly=new MeshStandardMaterial({color:0xacf4cf,emissive:0x1b5139,emissiveIntensity:.59,roughness:.59,flatShading:true})
const ridge=new MeshStandardMaterial({color:0x246b63,emissive:0x194d3b,emissiveIntensity:.44,roughness:.59,flatShading:true})
const horn=new MeshStandardMaterial({color:0xceecac,emissive:0x2e5024,emissiveIntensity:.60,roughness:.43,flatShading:true})
const mouth=new MeshBasicMaterial({color:0x183338})
const eye=new MeshBasicMaterial({color:0xd4ffbd})
const needle=new ConeGeometry(1,1,6)
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const up=V(0,1,0),forward=V(0,0,1)
function poly(root:Group,geo:SphereGeometry|ConeGeometry|TubeGeometry|CylinderGeometry,m:MeshBasicMaterial|MeshStandardMaterial,x:number,y:number,z:number,sx:number,sy:number,sz:number){
 const a=new Mesh(geo,m);a.position.set(x,y,z);a.scale.set(sx,sy,sz);root.add(a);return a
}
function link(group:Group,start:Vector3,end:Vector3,w:number,r:number,m=horn){
 const d=end.clone().sub(start),center=start.clone().lerp(end,.5)
 const limb=poly(group,new CylinderGeometry(r,w,d.length(),8),m,center.x,center.y,center.z,1,1,1)
 limb.quaternion.setFromUnitVectors(up,d.normalize());return limb
}
const frost=()=>new MeshBasicMaterial({color:0xa0dfff,transparent:true,opacity:.65,depthWrite:false,blending:AdditiveBlending})
/** Sword-derived serpentine dragon: separate mane, forked horns, real jaw,
 * whiskers, four arms, twenty-four scaly sections and local neck frost. */
export class QingpanDragonVisual{
 readonly root=new Group()
 readonly head=new Group()
 readonly jaw=new Group()
 readonly chain:Group[]=[]
 readonly arms:Group[]=[]
 readonly coat:Mesh[]=[]
 readonly icy=frost()
 private readonly side=V()
 private readonly turn=new Quaternion()
 constructor(){
  this.root.add(this.head);this.head.add(this.jaw)
  poly(this.head,ellipsoid,jade,0,.04,-.11,.60,.49,.72)
  poly(this.head,ellipsoid,ridge,0,.12,.25,.63,.61,.60)
  poly(this.head,ellipsoid,jade,0,-.05,-.79,.45,.252,.51)
  poly(this.head,ellipsoid,belly,0,-.17,-.72,.39,.15,.54)
  this.jaw.position.set(0,-.29,-.33)
  poly(this.jaw,ellipsoid,ridge,0,.02,-.40,.38,.12,.53)
  poly(this.jaw,ellipsoid,mouth,0,.081,-.45,.31,.06,.40)
  for(const s of [-1,1]){
   poly(this.head,ellipsoid,ridge,s*.47,-.21,-.48,.17,.25,.44)
   const brow=poly(this.head,ellipsoid,jade,s*.39,.13,-.47,.28,.147,.29);brow.rotation.z=s*.29
   poly(this.head,ellipsoid,mouth,s*.466,.081,-.52,.21,.11,.17)
   poly(this.head,ellipsoid,eye,s*.496,.093,-.568,.144,.054,.13)
   poly(this.head,ellipsoid,mouth,s*.531,.099,-.584,.042,.053,.019)
   poly(this.head,ellipsoid,mouth,s*.221,.03,-1.127,.106,.050,.079)
   poly(this.head,ellipsoid,belly,s*.19,.065,-1.18,.125,.039,.052)
   for(let i=0;i<5;i++){
    const tooth=poly(this.head,needle,horn,s*(.25-.018*i),-.26,-1.035+i*.17,.046,.126,.043);tooth.rotation.z=s*.08+Math.PI
   }
   const base=V(s*.39,.42,.04),branch=V(s*.59,.76,.13),top=V(s*.84,1.04,.46)
   link(this.head,base,branch,.121,.085);link(this.head,branch,top,.088,.014);link(this.head,branch,V(s*.64,1.05,.07),.067,.012)
   const ear=poly(this.head,needle,belly,s*.55,.37,.35,.12,.43,.16);ear.rotation.z=-s*.73
   const whisk=new CatmullRomCurve3([V(s*.33,-.073,-1.032),V(s*.73,-.02,-.95),V(s*1.14,.22,-.43),V(s*1.49,.35,.22),V(s*1.68,.18,.59)])
   poly(this.head,new TubeGeometry(whisk,23,.028,5),horn,0,0,0,1,1,1)
   for(let i=0;i<6;i++){
    const mane=poly(this.head,needle,i%2?belly:ridge,s*(.52+i*.024),.26+.08*Math.sin(i*1.3),.19+i*.10,.104,.33,.12)
    mane.rotation.z=-s*(.62+i*.088);mane.rotation.x=.13+i*.136
   }
  }
  const iceHead=poly(this.head,ellipsoid,this.icy,0,.02,.04,.71,.55,.68);iceHead.visible=false;this.coat.push(iceHead)
  for(let i=0;i<24;i++){
   const p=new Group();this.root.add(p);this.chain.push(p)
   const r=.49*(1-i/26)+.078,body=poly(p,ellipsoid,jade,0,0,0,r,r*.88,.51-i*.003)
   body.castShadow=true
   poly(p,ellipsoid,belly,0,-r*.61,.04,r*.66,.127,.43)
   for(let j=0;j<6;j++){
    const a=j*Math.PI/3
    const tile=poly(p,scaleShape,j%2?jade:ridge,Math.cos(a)*r*.86,Math.sin(a)*r*.79,.085,.15*(r/.50),.287,.09)
    tile.rotation.set(1.34,.02,a+Math.PI/2)
   }
   const fin=poly(p,needle,horn,0,r*.76,.13,.083,.37*(1-i/30),.125)
   fin.rotation.x=.69
   if(i<9){
    const mask=poly(p,ellipsoid,this.icy,0,.035,.075,r+.095,r*.85+.088,.431);mask.visible=false;this.coat.push(mask)
   }
   if(i===2||i===9)for(const s of [-1,1]){
    const arm=new Group();arm.position.set(s*r*.66,-r*.41,.02);p.add(arm);this.arms.push(arm)
    const elbow=V(s*.58,-.23,.36),hand=V(s*.71,-.49,-.14)
    link(arm,V(),elbow,.17,.14,jade);link(arm,elbow,hand,.136,.097,jade)
    poly(arm,ellipsoid,belly,hand.x,hand.y,hand.z,.18,.12,.17)
    for(let k=0;k<3;k++){
     const v=V(hand.x+s*(-.11+k*.118),hand.y-.035,hand.z-.095)
     link(arm,v,v.clone().add(V(s*.055,-.031,-.183)),.058,.008,horn)
    }
   }
  }
  const tip=this.chain.at(-1)!
  poly(tip,ellipsoid,belly,0,.07,.32,.13,.26,.47).rotation.x=.26
 }
 pose(t:number,center:Vector3,heading:Vector3,ice:number,coil:number){
  this.root.position.copy(center)
  if(heading.lengthSq()>.2)this.root.rotation.y=Math.atan2(-heading.x,-heading.z)
  const chill=1-Math.min(.78,ice*.76),breath=Math.sin(t*3.65)*.11*chill
  const wrap=coil*1.78
  this.head.position.set(.12*Math.sin(t*7.3)*chill,.14+breath,-.81-.19*coil)
  this.head.rotation.set(.10*Math.sin(t*4.3)*chill,-.17+coil*.60,.07*Math.cos(t*5.3)*chill)
  this.jaw.rotation.x=.11+.13*Math.sin(t*9.4)*chill+.29*coil
  for(const [i,node] of this.chain.entries()){
   const u=(i+1)/24,tphase=t*5.0-i*.47,curve=wrap*u
   node.position.set(Math.sin(curve)*u*2.3+Math.sin(tphase)*(.17+u*.87)*chill,
    .15+Math.cos(tphase*.96)*(.11+u*.13)*chill+coil*.37*Math.sin(u*5),
    9.02*u-coil*u*u*5.2)
  }
  for(const [i,node] of this.chain.entries()){
   const n=this.chain[i+1],q=this.chain[i-1]
   if(n)this.side.copy(n.position).sub(node.position)
   else this.side.copy(node.position).sub(q.position)
   node.quaternion.copy(this.turn.setFromUnitVectors(forward,this.side.normalize()))
  }
  for(const [i,arm] of this.arms.entries()){
   arm.rotation.x=.24+.32*Math.sin(t*7.4-i*.82)*chill+.27*coil
   arm.rotation.z=(i%2===0?-1:1)*(.18+.14*Math.cos(t*8-i)+coil*.32)
  }
  this.icy.opacity=.62*ice
  this.coat.forEach(m=>{m.visible=ice>=.045})
 }
}
