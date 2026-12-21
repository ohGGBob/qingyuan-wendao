import {Box3,CylinderGeometry,Group,IcosahedronGeometry,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,TorusGeometry,Vector3,type Object3D} from 'three'
import {bixieSphereContact,type BixieContact,type BixieReceiver} from './BixieThunder'

const samples=[
  {label:'普通铜靶',ward:0},
  {label:'薄阴煞靶',ward:1},
  {label:'厚阴煞靶',ward:2},
] as const
const radius=.72
type Floor={ground(x:number,z:number,y:number):number}

/** A target stand for contrasting ordinary metal, thin yin coating, and a
 * denser rehearsal ward. Its capacity is a teaching aid, not an original
 * novel stat or a rule to apply to real ghost or demon enemies. */
export class BixiePractice implements BixieReceiver{
  readonly model=new Group()
  readonly center=new Vector3()
  readonly pedestal:Box3
  private readonly jade=new MeshStandardMaterial({color:0x998171,metalness:.61,roughness:.32})
  private readonly bronze=new MeshStandardMaterial({color:0xaa7b4f,metalness:.6,roughness:.4})
  private readonly slate=new MeshStandardMaterial({color:0x222c30,metalness:.35,roughness:.43})
  private readonly vapor=new MeshBasicMaterial({color:0x223c31,transparent:true,opacity:0,depthWrite:false})
  private readonly edge=new MeshBasicMaterial({color:0x586b49,transparent:true,opacity:0,depthWrite:false})
  private readonly wisps=new Group()
  private mode=0
  private ward=0
  private alpha=0
  constructor(parent:Object3D,world:Floor,start:Vector3,yaw:number){
    const x=start.x+Math.sin(yaw)*11.5,z=start.z-Math.cos(yaw)*11.5
    const y=world.ground(x,z,start.y+.85)
    this.model.position.set(x,y,z);this.model.name='神雷对照 · 三种靶材'
    this.center.set(x,y+1.28,z)
    this.pedestal=new Box3(new Vector3(x-.50,y,z-.50),new Vector3(x+.50,y+.60,z+.50))
    const f=(mesh:Mesh,h:number,parent:Object3D=this.model)=>{
      mesh.position.y=h;mesh.castShadow=mesh.receiveShadow=parent===this.model
      parent.add(mesh);return mesh
    }
    f(new Mesh(new CylinderGeometry(.53,.64,.18,8),this.slate),.09)
    f(new Mesh(new CylinderGeometry(.39,.51,.14,8),this.bronze),.24)
    f(new Mesh(new CylinderGeometry(.24,.34,.42,8),this.slate),.50)
    f(new Mesh(new CylinderGeometry(.36,.23,.14,8),this.bronze),.76)
    const copper=f(new Mesh(new OctahedronGeometry(1),this.jade),1.28)
    copper.scale.set(.53,.61,.55);copper.rotation.y=.34
    for(const j of [-1,1]){
      const rim=f(new Mesh(new TorusGeometry(.50,.033,5,18),this.bronze),1.28+j*.16)
      rim.rotation.x=Math.PI*.5+j*.29;rim.rotation.z=.15*j
      rim.scale.set(1,.96,1)
    }
    this.model.add(this.wisps);this.wisps.position.y=1.28;this.wisps.visible=false
    const cloud=f(new Mesh(new IcosahedronGeometry(1,1),this.vapor),0,this.wisps)
    cloud.scale.set(.68,.73,.67);cloud.rotation.set(.74,.36,.26)
    for(const i of [0,1,2,3,4]){
      const a=i*2.41
      const t=f(new Mesh(new TorusGeometry(.62+i*.012,.025,4,14,3.1),this.edge),i*.064-.13,this.wisps)
      t.rotation.set(1.38+i*.23,.33-i*.11,a)
    }
    parent.add(this.model)
  }
  get label(){return samples[this.mode].label}
  get cue(){
    if(this.mode===0)return this.label+' · Q 试雷'
    if(this.ward===0)return this.label+' · 阴煞已散'
    return this.label+(this.mode===2&&this.ward===1?' · 余一层 · Q 再试':' · Q 试雷')
  }
  next(){
    this.mode=(this.mode+1)%samples.length
    this.ward=samples[this.mode].ward
    this.alpha=this.coverage()
    this.jade.color.set(this.mode===0?0x998171:0x556961)
    this.reveal()
  }
  private coverage(){return this.ward===2?.78:this.ward===1?this.mode===2?.34:.53:0}
  private reveal(){
    this.wisps.visible=this.alpha>.015
    this.vapor.opacity=this.alpha
    this.edge.opacity=this.alpha*.69
  }
  tick(dt:number){
    this.alpha+=(this.coverage()-this.alpha)*(1-Math.exp(-8.5*dt))
    this.reveal()
  }
  contact(from:Vector3,to:Vector3){
    const point=bixieSphereContact(from,to,this.center,radius)
    return point?{point,center:this.center,radius}:null
  }
  receive():BixieContact{
    if(!this.ward)return 'ordinary'
    return --this.ward?'resisted':'dispel'
  }
  dispose(){
    this.model.removeFromParent()
    this.model.traverse(node=>{if(node instanceof Mesh)node.geometry.dispose()})
    for(const m of [this.jade,this.bronze,this.slate,this.vapor,this.edge])m.dispose()
  }
}
