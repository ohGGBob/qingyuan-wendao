import {
 BufferAttribute,BufferGeometry,Color,DoubleSide,DynamicDrawUsage,Group,
 Mesh,MeshBasicMaterial,Quaternion,Vector3
} from 'three'

const {cos,sin,PI,min,max,pow}=Math
const clamp=(x:number)=>min(1,max(0,x))
const ease=(x:number)=>{const u=clamp(x);return u*u*(3-2*u)}
const up=new Vector3(0,1,0)

/** Four soft-edged facets across each strand, in one draw call. The pale core
 * and the jade skirt share a centreline; no relying on platform line widths. */
class Filaments {
 private readonly pos:BufferAttribute
 readonly mesh:Mesh<BufferGeometry,MeshBasicMaterial>
 constructor(count:number,private steps:number,staticMesh=false){
  const size=count*(steps+1)*5,geometry=new BufferGeometry()
  this.pos=new BufferAttribute(new Float32Array(size*3),3)
  if(!staticMesh)this.pos.setUsage(DynamicDrawUsage)
  const color=new BufferAttribute(new Float32Array(size*4),4)
  const indices:number[]=[]
  const edge=new Color(0x02bdaa),crest=new Color(0x40ffdc)
  const cores=[new Color(0xe4fff2),new Color(0x79eaca),new Color(0x1bddbb)]
  for(let k=0;k<count;k++)for(let j=0;j<=steps;j++){
   const n=(k*(steps+1)+j)*5
   for(let i=0;i<5;i++){
    const d=Math.abs(i-2),tint=d===0?cores[k%3]:d===1?crest:edge
    color.setXYZW(n+i,tint.r,tint.g,tint.b,(d===0?.98:d===1?.53:0)*(.82+.18*cos(k*2+j*.3)))
    if(j<steps&&i<4){
     const a=n+i
     indices.push(a,a+5,a+1,a+5,a+6,a+1)
    }
   }
  }
  geometry.setAttribute('position',this.pos);geometry.setAttribute('color',color);geometry.setIndex(indices)
  const material=new MeshBasicMaterial({vertexColors:true,side:DoubleSide,transparent:true,depthWrite:false,toneMapped:false})
  material.forceSinglePass=true
  this.mesh=new Mesh(geometry,material)
  this.mesh.renderOrder=8;this.mesh.frustumCulled=staticMesh
 }
 put(k:number,j:number,p:Vector3,axis:Vector3,r:number){
  const n=(k*(this.steps+1)+j)*5
  for(let i=0;i<5;i++){
   const offset=(i===0?-1:i===1?-.27:i===2?0:i===3?.27:1)*r
   this.pos.setXYZ(n+i,p.x+axis.x*offset,p.y+axis.y*offset,p.z+axis.z*offset)
  }
 }
 done(){this.pos.needsUpdate=true}
}

// Original, non-linguistic stroke motifs. The gold interference belongs to
// the other side of the drill, and is never a usable or acquired player art.
function ancientMark(variant:number){
 const pos:number[]=[],color:number[]=[],warm=new Color(0xffb228),hot=new Color(0xfff5a8)
 const stroke=(x:number,y:number,u:number,v:number,w=.044,light=hot)=>{
  const length=Math.hypot(u-x,v-y),a=w*(v-y)/length,b=w*(x-u)/length
  pos.push(x-a,y-b,0,x+a,y+b,0,u+a,v+b,0, x-a,y-b,0,u+a,v+b,0,u-a,v-b,0)
  for(let k=0;k<6;k++)color.push(light.r,light.g,light.b)
 }
 for(let k=0;k<4;k++){
  const s=k*PI/2
  for(let j=0;j<10;j++){
   const a=s-.58+1.16*j/10,b=a+.116
   stroke(cos(a)*.90,sin(a)*.90,cos(b)*.90,sin(b)*.90,.034,warm)
  }
  stroke(cos(s),sin(s),cos(s)*1.36,sin(s)*1.36,.029)
 }
 for(const s of [-1,1]){
  stroke(0,.63,s*.42,.32);stroke(s*.42,.32,s*.18,.12)
  stroke(0,-.1,s*.39,-.41);stroke(s*.39,-.41,s*.23,-.54)
  if(variant!==1)stroke(s*.19,.09,s*.57,.09,.036,warm)
 }
 stroke(0,variant===1?.56:.32,0,-.65)
 if(variant===2)stroke(-.43,-.27,.43,-.27,.03)
 const g=new BufferGeometry()
 g.setAttribute('position',new BufferAttribute(new Float32Array(pos),3))
 g.setAttribute('color',new BufferAttribute(new Float32Array(color),3))
 return new Mesh(g,new MeshBasicMaterial({vertexColors:true,depthWrite:false,transparent:true,toneMapped:false}))
}

const strands=8,segments=48
export class SkyVesselWeave {
 readonly root=new Group()
 private readonly bridge=new Filaments(strands,segments)
 private readonly jet=new Filaments(5,24)
 private readonly impacts=[ancientMark(0),ancientMark(1),ancientMark(2)]
 private readonly dir=new Vector3()
 private readonly side=new Vector3()
 private readonly axis=new Vector3()
 private readonly point=new Vector3()
 private readonly tangent=new Vector3()
 private readonly cameraRight=new Vector3()
 private readonly cameraUp=new Vector3()
 private readonly eye=new Vector3()
 private readonly centre=new Vector3()
 private readonly identity=new Quaternion()
 constructor(){
  this.root.name='青丝 · 卷回与复缚'
  this.bridge.mesh.name='引鼎青丝';this.jet.mesh.name='弹鼎 · 第二股青丝'
  this.root.add(this.bridge.mesh,this.jet.mesh,...this.impacts)
  this.impacts.forEach(g=>{g.name='对方古文 · 撞散';g.renderOrder=10})
  this.root.visible=false
 }
 /** The final shell is a woven pair of opposed helices, not flat rings.
  * Building it once in local coordinates also lets it fold into the sleeve. */
 braid(){
  const weave=new Filaments(10,104,true)
  for(let k=0;k<10;k++)for(let j=0;j<=104;j++){
   const v=j*PI/104,t=k*2*PI/10+(k%2?1:-1)*v*5.1
   const r=.375+.006*sin(v*19+k*2)
   this.point.set(cos(t)*r*sin(v),r*cos(v),sin(t)*r*sin(v))
   this.axis.set(cos(t)*cos(v),-sin(v),sin(t)*cos(v))
   weave.put(k,j,this.point,this.axis,.042*pow(max(0,sin(v)),.4))
  }
  weave.done();weave.mesh.name='青光丝球 · 交错双经'
  return weave.mesh
 }
 draw(start:Vector3,end:Vector3,travel:number,tied:boolean,counter:number,second:number,time:number,
      camera?:Quaternion,reduced=false){
  this.root.visible=true
  const view=camera??this.identity
  this.cameraRight.set(1,0,0).applyQuaternion(view)
  this.cameraUp.set(0,1,0).applyQuaternion(view)
  this.eye.set(0,0,1).applyQuaternion(view)
  this.dir.copy(end).sub(start).normalize()
  this.side.crossVectors(this.dir,up)
  if(this.side.lengthSq()<1e-6)this.side.copy(this.cameraRight)
  else this.side.normalize()
  this.axis.crossVectors(this.dir,this.eye)
  if(this.axis.lengthSq()<1e-6)this.axis.copy(this.cameraUp)
  else this.axis.normalize()
  const drift=reduced?0:time
  // Deflection travels back towards the casting vessel, then braids converge.
  const strike=.77-.38*clamp(counter),burst=counter>=0&&counter<=1?sin(PI*counter):0
  const lift=tied?.24:.57*travel*travel
  for(let k=0;k<strands;k++){
   const offset=k*2.39996
   for(let i=0;i<=segments;i++){
    const t=i/segments,u=tied?t/.64584:t
    if(u<=1){
     const arc=sin(PI*u),angle=u*8+offset+drift*4
     const local=max(0,1-Math.abs(u-strike)*2.54)
     const flare=local*burst*(reduced?.11:.33)
     const radius=(.102*arc*travel+flare)
     this.point.copy(start).lerp(end,u).addScaledVector(up,lift*arc+radius*sin(angle))
       .addScaledVector(this.side,radius*cos(angle))
     this.bridge.put(k,i,this.point,this.axis,(k%3===0?.049:.032)*(.38+.62*arc))
    }else{
     const f=(t-.64584)/.35416,angle=offset+f*7.8+drift*1.25
     const r=.326*ease(f/.22)
     this.point.copy(end).addScaledVector(this.side,r*cos(angle)).addScaledVector(up,r*sin(angle))
       .addScaledVector(this.dir,(f-.5)*.31*ease(f/.18))
     this.tangent.copy(this.side).multiplyScalar(cos(angle)).addScaledVector(up,sin(angle))
     this.bridge.put(k,i,this.point,this.tangent,.037*(1-.72*ease((f-.83)/.17)))
    }
   }
  }
  this.bridge.done()
  for(let i=0;i<3;i++){
   const g=this.impacts[i],v=(counter-.235*i)/.53,u=.77-.19*i
   g.visible=counter>=0&&v>=0&&v<1
   if(!g.visible)continue
   const pulse=ease(v/.14)*(1-ease((v-.48)/.52))
   this.centre.copy(start).lerp(end,u).addScaledVector(up,lift*sin(PI*u))
   g.position.copy(this.centre).addScaledVector(this.eye,.21).addScaledVector(this.cameraUp,i===1?-.09:.11)
   g.quaternion.copy(view);g.rotateZ((i-1)*.33+(reduced?0:v*.37))
   g.scale.setScalar((reduced?.20:.15+.25*ease(v))*pulse)
   g.material.opacity=pulse
  }
  this.jet.mesh.visible=second>0&&second<1
  if(!this.jet.mesh.visible)return
  // Only the second tap emits this faster wave; it visibly reaches the
  // captured vessel before the first layer of the sphere is allowed to form.
  const tip=clamp(second/.36)
  for(let k=0;k<5;k++)for(let j=0;j<=24;j++){
   const u=j/24*tip,phase=2*PI*k/5+u*5.1-second*2.6
   const radius=.305*sin(PI*u)+.21*u
   this.point.copy(start).lerp(end,u).addScaledVector(up,.24*sin(PI*u))
    .addScaledVector(this.cameraUp,radius*cos(phase)).addScaledVector(this.side,radius*sin(phase))
   this.jet.put(k,j,this.point,this.axis,.068*(1-ease((second-.58)/.42)))
  }
  this.jet.done()
 }
}

