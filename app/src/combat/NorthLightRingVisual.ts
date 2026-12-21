import {AdditiveBlending,BoxGeometry,BufferAttribute,BufferGeometry,CylinderGeometry,DoubleSide,Group,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,SphereGeometry,TorusGeometry,Vector3,type Scene} from 'three'
import type {NorthLightRingCore} from './NorthLightRingCore'
const h=(n:number)=>{const v=Math.sin((n+.23)*97.339)*12094.589;return v-Math.floor(v)}
export class NorthLightRingVisual{
 readonly root=new Group()
 readonly ring:Mesh
 readonly veil:Mesh
 readonly bead:Mesh
 readonly beadShell:Mesh
 readonly companions:Group[]=[]
 private readonly curtains:LineSegments
 private readonly draws=new Float32Array(120*14*2*3)
 private readonly sample=new Vector3
 private at=0
 private breakAt=-20
 private lastPhase=''
 private readonly shards:Mesh[]=[]
 constructor(scene:Scene,origin:Vector3){
  this.root.name='坠魔谷洞廊 · 北极元光';this.root.position.copy(origin);this.root.scale.z=-1;scene.add(this.root)
  const rockMat=new MeshStandardMaterial({color:0x373e42,roughness:.99})
  for(const side of [-1,1])for(let i=0;i<8;i++){
   const a=new Mesh(new CylinderGeometry(.59+h(i*7+side)*.7,.72+h(i*5+side)*.5,2.7+h(i*4+side)*1.2,6,2),rockMat)
   a.position.set(side*(3.65+h(i+side)*.40),1.1,1.35+i*1.02)
   a.rotation.z=side*(.10+h(i*3+side)*.11);a.rotation.y=h(i*5)*3;a.castShadow=true;this.root.add(a)
  }
  for(let i=0;i<7;i++){
   const a=new Mesh(new BoxGeometry(.96+h(i*7),.4+h(i*8)*.45,.84+h(i*11)),rockMat)
   a.rotation.set(.24+h(i*8)*.2,h(i*4)*2,.1);a.position.set((i%2?1:-1)*(2.28+h(i*5)*.56),3.74+h(i*6)*.38,2.21+i*.87);this.root.add(a)
  }
  this.ring=new Mesh(new TorusGeometry(1,.055,12,64),new MeshStandardMaterial({color:0x2a2637,emissive:0x745c95,emissiveIntensity:.62,metalness:.67,roughness:.34}))
  this.ring.name='两仪环 · 乌环实体';this.root.add(this.ring)
  const rim=new Mesh(new TorusGeometry(1.032,.015,6,64),new MeshBasicMaterial({color:0xb8abd8,toneMapped:false,transparent:true,opacity:.80}));this.ring.add(rim)
  this.veil=new Mesh(new SphereGeometry(1,28,16),new MeshBasicMaterial({color:0x211929,transparent:true,opacity:.20,side:DoubleSide,depthWrite:false}))
  this.veil.name='同一路三人共护';this.root.add(this.veil)
  this.bead=new Mesh(new SphereGeometry(.135,22,14),new MeshBasicMaterial({color:0x638cdc,toneMapped:false}));this.root.add(this.bead)
  this.beadShell=new Mesh(new SphereGeometry(.246,24,17),new MeshBasicMaterial({color:0x83c6ff,transparent:true,opacity:.33,depthWrite:false,side:DoubleSide,toneMapped:false,blending:AdditiveBlending}));this.root.add(this.beadShell)
  for(let i=0;i<18;i++){
   const shard=new Mesh(new SphereGeometry(.025+h(i*2)*.032,5,3),new MeshBasicMaterial({color:i%3===0?0xc6e7ff:0x508cdd,transparent:true,opacity:0,depthWrite:false,blending:AdditiveBlending,toneMapped:false}));this.root.add(shard);this.shards.push(shard)
  }
  const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(this.draws,3))
  this.curtains=new LineSegments(g,new LineBasicMaterial({color:0xa9d6f5,toneMapped:false,transparent:true,opacity:.54,depthWrite:false,blending:AdditiveBlending}));this.curtains.frustumCulled=false
  this.root.add(this.curtains)
  for(const [i,color] of [0x5b4b58,0x777568].entries()){
   const group=new Group;group.name=i===0?'随行南陇侯':'随行鲁卫英';this.companions.push(group);this.root.add(group)
   function mesh(geo:SphereGeometry|CylinderGeometry,color:number,pos:[number,number,number],size?:[number,number,number]){
    const o=new Mesh(geo,new MeshStandardMaterial({color,roughness:.89}));o.position.set(...pos);if(size)o.scale.set(...size);o.castShadow=true;group.add(o);return o
   }
   mesh(new CylinderGeometry(.19,.27,.88,10),color,[0,1.00,0])
   mesh(new SphereGeometry(.18,14,10),i===0?0xb58c71:0x987f66,[0,1.53,.012],[.77,1,.80])
   mesh(new SphereGeometry(.176,14,10),i===0?0x21212b:0xbbb4a0,[0,1.614,-.031],[.83,.61,.81])
   mesh(new CylinderGeometry(.05,.074,.22,7),color,[0,1.73,-.03])
   const feet=[]
   for(const side of [-1,1]){
    const arm=mesh(new CylinderGeometry(.088,.052,.54,8),color,[side*.22,1.095,0]);arm.rotation.z=side*.17
    const foot=mesh(new SphereGeometry(.135,10,8),0x28272b,[side*.088,.08,.04],[.54,.52,.92]);feet.push(foot)
   }
   group.userData.feet=feet
  }
 }
 draw(r:NorthLightRingCore,actors:readonly {position:Vector3,walk:number}[],dt:number){
  this.at+=dt
  if(this.lastPhase!=='pierced'&&r.phase==='pierced')this.breakAt=this.at
  this.lastPhase=r.phase
  const shatter=this.at-this.breakAt
  for(let i=0;i<this.shards.length;i++){
   const s=this.shards[i]!,u=i*2.399963,radius=shatter*(.34+h(i*2)*.92)
   s.visible=shatter>=0&&shatter<.85
   if(s.visible){s.position.copy(r.bead).addScaledVector(this.sample.set(Math.cos(u),.33+h(i*9)*.72,Math.sin(u)),radius);(s.material as MeshBasicMaterial).opacity=.84*(1-shatter/.85)}
  }
  this.ring.visible=r.ringRadius>0
  this.ring.position.copy(r.ring);this.ring.scale.setScalar(Math.max(.001,r.ringRadius))
  this.ring.rotation.set(r.lightScreen?Math.PI*.5:0,0,0)
  this.veil.visible=r.lightScreen&&r.covered;this.veil.position.copy(r.ring)
  this.veil.scale.set(r.ringRadius,1.10,r.ringRadius)
  this.bead.position.copy(r.bead);this.beadShell.position.copy(r.bead)
  this.bead.visible=r.beadScreen;this.beadShell.visible=r.beadScreen
  this.bead.scale.setScalar(.54+.46*r.beadIntegrity)
  const mat=this.beadShell.material as MeshBasicMaterial;mat.opacity=.16+r.beadIntegrity*.24
  const f=r.field
  let o=0
  for(let i=0;i<120;i++){
   const x=(h(i*5)-.5)*(f.wallHalf*3.60),y=.25+h(i*22)*2.35
   for(let j=0;j<14;j++)for(const t of [j,j+1]){
    const z=f.gate.z-.70+(f.exit.z-f.gate.z+1.1)*(t/14)
    r.deflect(this.sample,x+.021*Math.sin(this.at*2.2+i*1.7+z),y+.021*Math.sin(this.at*1.2+i*.9-z),z)
    if(r.beadScreen&&r.contacts>0&&i%31===0){
     const w=Math.max(0,1-Math.abs(z-r.bead.z)/1.8)*r.contacts*.10
     this.sample.lerp(r.bead,w)
    }
    this.draws[o++]=this.sample.x;this.draws[o++]=this.sample.y;this.draws[o++]=this.sample.z
   }
  }
  this.curtains.geometry.attributes.position!.needsUpdate=true
  actors.forEach((a,i)=>{
   const g=this.companions[i];if(!g)return
   g.position.copy(a.position)
   const feet=g.userData.feet as Mesh[]
   for(let j=0;j<feet.length;j++){
    const d=Math.sin(a.walk*7.1+Math.PI*j),o=feet[j]!
    o.position.y=.078+Math.max(0,d)*.11;o.position.z=.04+d*.141
   }
  })
 }
}

