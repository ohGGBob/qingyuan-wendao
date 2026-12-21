import {
 BoxGeometry,Color,CylinderGeometry,DynamicDrawUsage,Group,InstancedMesh,Mesh,
 MeshBasicMaterial,MeshStandardMaterial,Object3D,OctahedronGeometry,SphereGeometry,Vector3
} from 'three'
import type {Player} from '../types'
import {seeing} from './LowArts'
type Field={ground(x:number,z:number,y?:number):number;colliders:Parameters<typeof seeing>[2]['colliders']}
type Kind='metal'|'jade-wood'
type Position='quiet'|'search'|'sent'|'gnawing'|'repelled'|'recall'
const count=96
const {sin,cos,PI,min,max}=Math
const clamp=(x:number)=>min(1,max(0,x))
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t)}
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const bronze=(color:number,metalness=.42)=>new MeshStandardMaterial({color,metalness,roughness:.62})
const gold=(c:number)=>new MeshBasicMaterial({color:c})
const phase=(i:number)=>i*2.39996323
const down=(p:Player)=>v(sin(p.yaw),0,-cos(p.yaw))

/** The trained early swarm from #387/#392, not late mature beetles or the
 * Insect King. Swarm can gnaw ordinary working metal; the specific jade-wood
 * fixture is resistant in line with #668. Exercise props and counts are ours. */
export class MetalBeetlesTrial {
 readonly root=new Group()
 readonly targets={} as Record<Kind,Group>
 private readonly coat:InstancedMesh
 private readonly wings:InstancedMesh
 private readonly jaw:InstancedMesh
 private readonly chips:InstancedMesh
 private readonly food:Mesh[]=[]
 private readonly bag=new Group()
 private readonly basin=new Vector3()
 private readonly tmp=new Object3D()
 private readonly up=v(0,1)
 private readonly place=v()
 private readonly previous=v()
 private readonly orientation=v()
 private readonly source=v()
 private readonly goal=v()
 private readonly color=new Color()
 private now=0
 private since=0
 private erosion=0
 private cursor:Position='quiet'
 private selected:Kind|null=null
 private readyCount=0
 private metalProof=false
 private jadeProof=false
 readonly beetleCount=count
 constructor(scene:Object3D,private field:Field,p:Vector3,private say:(s:string)=>void,private play:(s:string,k?:number)=>void){
  this.root.name='噬金虫 · 幼虫群与玉木克制'
  this.basin.copy(p);scene.add(this.root)
  for(const [kind,x] of [['metal',-1.78],['jade-wood',1.78]] as const){
   const dish=new Group()
   dish.position.set(p.x+x,field.ground(p.x+x,p.z-4.8,p.y+.6),p.z-4.8)
   this.targets[kind]=dish;dish.name=kind==='metal'?'分层铜练块':'玉木封匣'
   const plinth=new Mesh(new CylinderGeometry(.46,.54,.19,10),bronze(0x615950,.12))
   plinth.position.y=.095;dish.add(plinth)
   const major=bronze(kind==='metal'?0x896743:0x585846)
   if(kind==='metal'){
    for(let j=0;j<17;j++){
      const bar=new Mesh(new BoxGeometry(.53,.035,.34),major);bar.position.set(.031*sin(j*1.31),.36+j*.036,.021*cos(.9*j))
      bar.rotation.y=.41*sin(j*.553);bar.castShadow=true
      this.food.push(bar);dish.add(bar)
    }
   }else{
    const wood=new Mesh(new BoxGeometry(.52,.62,.34),bronze(0x58483a,.08));wood.position.y=.522;wood.castShadow=true;dish.add(wood)
    const jade=bronze(0x6b9f85,.09)
    for(const [y,r] of [[.24,.282],[.51,.294],[.81,.289]]){
     const band=new Mesh(new CylinderGeometry(r,r,.093,8),jade)
     band.position.y=y;dish.add(band)
    }
   }
   this.root.add(dish)
  }
  this.bag.name='临时育虫匣 · 开启前无飞虫'
  const caseBody=new Mesh(new CylinderGeometry(.29,.32,.36,8),bronze(0x689782,.14));caseBody.position.y=.25
  const lid=new Mesh(new CylinderGeometry(.309,.309,.08,8),bronze(0x507b6a,.08))
  lid.position.y=.47;this.bag.add(caseBody,lid)
  this.bag.position.copy(p).add(v(-.54,0,.64));this.root.add(this.bag)
  const shell=new SphereGeometry(1,7,5)
  const soft=new OctahedronGeometry(1,0)
  this.coat=new InstancedMesh(shell,bronze(0xaeb7be,.57),count)
  this.wings=new InstancedMesh(soft,new MeshBasicMaterial({color:0xd3dce5,transparent:true,opacity:.67,depthWrite:false}),count*2)
  this.jaw=new InstancedMesh(soft,bronze(0x5e6267,.24),count)
  this.chips=new InstancedMesh(soft,gold(0xd39c67),36)
  for(const group of [this.coat,this.wings,this.jaw,this.chips]){
   group.frustumCulled=false;group.visible=false;group.instanceMatrix.setUsage(DynamicDrawUsage);this.root.add(group)
  }
  for(let i=0;i<count;i++){
   const tone=.76+.18*(.5+.5*sin(i*5.89))
   this.coat.setColorAt(i,this.color.setRGB(tone,.94*tone,Math.min(1,tone*1.07)))
  }
 }
 get state(){return this.cursor}
 get progress(){return this.erosion}
 get employed(){return this.cursor!=='quiet'}
 get busy(){return this.cursor==='sent'||this.cursor==='gnawing'}
 get arrived(){return this.readyCount}
 get resisted(){return this.jadeProof}
 get complete(){return this.jadeProof&&this.metalProof&&this.cursor==='quiet'}
 get activeTarget(){return this.selected}
 get cue(){
  if(this.complete)return '铜被啃去、玉木完整、虫群已收 · F8 返回'
  if(this.cursor==='quiet')return 'F 开练习育虫匣 · 银灰幼虫，不是虫王'
  if(this.cursor==='repelled')return '玉木匣不受啃噬 · 另瞄铜练块，或 F 召回'
  if(this.cursor==='recall')return '银灰虫群正在归匣'
  if(this.busy)return '虫群向练具合拢；口器到达后才有损耗 · F 可收回'
  return '面对铜块或玉木匣按 X 放虫；F 收回'
 }
 toggle(p:Player){
  if(p.mode!=='ground'||p.health<=0||p.position.distanceTo(this.basin)>13)return false
  if(this.cursor==='quiet'){
   this.cursor='search';this.since=this.now;this.play('censer-wake',.21);return true
  }
  if(this.cursor==='recall')return false
  this.recall(p)
  return true
 }
 direct(p:Player,yaw:number){
  if(this.cursor==='quiet'||this.cursor==='recall'||this.busy||p.mode!=='ground'||p.health<=0)return false
  const h=v(sin(yaw),0,-cos(yaw))
  const eye=p.position.clone().addScaledVector(this.up,1.19)
  let prefer:Kind|null=null,score=.86
  for(const [kind,group] of Object.entries(this.targets) as [Kind,Group][]){
   const toward=group.position.clone().addScaledVector(this.up,.69).sub(eye)
   if(toward.length()>8.2)continue
   toward.y=0
   const sameness=toward.normalize().dot(h)
   if(sameness>score&&seeing(eye,group.position.clone().addScaledVector(this.up,.73),this.field)){
    prefer=kind;score=sameness
   }
  }
  if(!prefer||prefer==='metal'&&this.metalProof){this.say('未对准可用的练具，或铜已经被啃空。');return false}
  this.source.copy(eye).addScaledVector(h,.55)
  this.selected=prefer;this.cursor='sent';this.since=this.now;this.readyCount=0
  return true
 }
 recall(p:Player){
  if(this.cursor==='quiet')return
  this.since=this.now
  this.previous.copy(this.selected?this.targets[this.selected].position:p.position).addScaledVector(this.up,.84)
  this.selected=null;this.cursor='recall';this.readyCount=0
 }
 update(dt:number,p:Player){
  this.now+=dt
  this.bag.children[1].rotation.z=this.employed?-.26:0
  this.bag.children[1].position.y=this.employed?.525:.47
  if(this.cursor==='quiet')return this.hide()
  const elapsed=this.now-this.since
  if(this.cursor==='recall'&&elapsed>=.82){this.cursor='quiet';this.hide();return}
  if((p.health<=0||p.mode!=='ground'||p.position.distanceTo(this.basin)>14)&&this.cursor!=='recall')this.recall(p)
  let arrivals=0
  const point=this.selected?this.targets[this.selected].position:null
  if(point&&(this.cursor==='sent'||this.cursor==='gnawing')){
   this.goal.copy(point).addScaledVector(this.up,.61)
   if(!seeing(p.position.clone().addScaledVector(this.up,1.30),this.goal,this.field)){
    this.say('虫群与练具之间被挡，收回重试');this.recall(p)
   }
  }
  const primary=(point??p.position).clone()
  for(let i=0;i<count;i++){
   const a=phase(i),u=.49+.32*(.5+.5*sin(i*5.09)),s=this.now*(12+6*Math.pow(sin(i*27.14),2))
   const angle=a+this.now*(2.15+.15*(i%7))
   const rx=.37+.21*cos(a*1.24),ry=.18+.31*sin(a*.74)**2
   const drift=v(rx*cos(angle),ry*sin(angle*.94+a),rx*sin(angle))
   const loft=(i%10)/10
   if(this.cursor==='recall'){
    this.place.copy(this.previous).lerp(this.bag.position.clone().addScaledVector(this.up,.48),smooth(elapsed/.75))
      .addScaledVector(drift,1-smooth(elapsed/.75))
   }else if(this.selected&&this.cursor!=='repelled'){
    const f=elapsed/u,t=smooth(f)
    this.place.copy(this.source).lerp(this.goal,t)
    this.place.y+=.53*sin(t*PI)
    this.place.addScaledVector(drift,.62+.22*sin(t*PI))
    if(f>=1)arrivals++
   }else if(this.cursor==='repelled'&&point){
    this.place.copy(point).add(v(.68*cos(angle),.94+.22*sin(angle*1.31),.64*sin(angle)))
   }else{
    const dev=.52+.76*smooth(elapsed/.6)
    this.place.copy(p.position).addScaledVector(this.up,.74+.60*loft).addScaledVector(drift,dev).addScaledVector(down(p),.86)
   }
   this.orientation.copy(primary).sub(this.place).normalize()
   this.tmp.position.copy(this.place);this.tmp.rotation.set(.36*sin(s),angle,.43*cos(s*.9))
   const size=.036+.017*loft
   this.tmp.scale.set(size,size*.58,size*1.47);this.tmp.updateMatrix()
   this.coat.setMatrixAt(i,this.tmp.matrix)
   for(let j=0;j<2;j++){
    const side=j?1:-1
    this.tmp.position.copy(this.place).add(v(.022*side,.011,-.01))
    this.tmp.rotation.set(.55*sin(s),angle,.87*sin(s)*side)
    this.tmp.scale.set(size*.89,size*.108,size*1.44)
    this.tmp.updateMatrix();this.wings.setMatrixAt(i*2+j,this.tmp.matrix)
   }
   this.tmp.position.copy(this.place).addScaledVector(this.orientation,size*.77)
   this.tmp.rotation.set(.08*sin(s),angle,.12*cos(s));this.tmp.scale.set(size*.72,size*.46,size*.60)
   this.tmp.updateMatrix();this.jaw.setMatrixAt(i,this.tmp.matrix)
  }
  for(const pool of [this.coat,this.wings,this.jaw]){pool.instanceMatrix.needsUpdate=true;pool.visible=true}
  if(this.cursor==='sent'||this.cursor==='gnawing'){
   this.readyCount=arrivals
   if(arrivals>count*.42&&this.selected==='jade-wood'){
    this.cursor='repelled';this.jadeProof=true
    this.say('虫群退开，玉木封匣未被啃穿。')
   }else if(arrivals>count*.42&&this.selected==='metal'){
    this.cursor='gnawing'
    this.erosion=clamp(this.erosion+dt*(.26+.64*arrivals/count))
    if(this.erosion>=1){
     this.metalProof=true;this.cursor='search';this.selected=null
     this.say('铜练块被逐层啃尽，虫群没有凭空增加。')
    }
   }
  }
  for(const [i,m] of this.food.entries())m.visible=i<17-Math.floor(this.erosion*17)
  this.chips.visible=(this.cursor==='gnawing')
  if(this.chips.visible){
   for(let i=0;i<36;i++){
    const a=phase(i),m=(this.now*.98+i*.070)%1
    this.tmp.position.copy(this.goal).add(v(.39*m*cos(a),.32*m*sin(a)-m*m*.41,.31*m*sin(a)))
    this.tmp.scale.setScalar(.034*(1-m))
    this.tmp.updateMatrix();this.chips.setMatrixAt(i,this.tmp.matrix)
   }
   this.chips.instanceMatrix.needsUpdate=true
  }
 }
 private hide(){ for(const pool of [this.coat,this.wings,this.jaw,this.chips])pool.visible=false }
}
