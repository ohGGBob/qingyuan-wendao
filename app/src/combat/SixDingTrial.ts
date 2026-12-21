import {AdditiveBlending,BoxGeometry,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,SphereGeometry,TorusGeometry,Vector3,type ColorRepresentation,type Object3D} from 'three'
import type {Player} from '../types'
import {seeing} from './LowArts'
type Field=Parameters<typeof seeing>[2]
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const palette=[0xf2c77e,0xa3e88d,0x78dbd1,0x6cb3ff,0xa1a4ee,0xd6accf]
const c=(n:number)=>Math.max(0,Math.min(1,n))
const phase=(n:number)=>c(n)*c(n)*(3-2*c(n))
const glow=(color:ColorRepresentation,opacity:number)=>new MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,blending:AdditiveBlending,toneMapped:false})
/** Official ch.960 describes six shells and ambient replenishment. This is a
 * controlled rich/poor demonstration of the talisman, not Han's acquisition
 * or the original traversal of the spatial node. */
export class SixDingTrial{
 readonly root=new Group()
 readonly rich:Vector3
 readonly poor:Vector3
 readonly shells=new Group()
 private readonly center=v()
 private readonly start=v()
 private readonly target=v()
 private readonly old=v()
 private readonly impact=v()
 private readonly gems:Mesh[]
 private readonly layers:Group[]=[]
 private readonly stone:Mesh
 private readonly bolt:Mesh
 private readonly ping:Mesh
 private readonly emitter:Group
 private readonly pylons:Group[]=[]
 private t=0
 private active=false
 private armed=false
 private begins=0
 private damagedAt=-10
 private charge=0
 private sources=0
 private layersValue=0
 private flight=0
 private fixed=0
 private fractures=0
 private stripped=0
 private zoneName:'rich'|'poor'|'border'='border'
 private poorAt=-10
 private result=false
 constructor(scene:Object3D,private field:Field,origin:Vector3,private hand:Object3D,private notify:(s:string)=>void,private sound:(k:string,volume?:number)=>void){
  this.rich=origin.clone();this.poor=origin.clone().add(v(6.1,0,0));scene.add(this.root);this.root.add(this.shells)
  const coreGeo=new OctahedronGeometry(1,0)
  this.gems=Array.from({length:16},(_,i)=>{
   const m=new Mesh(coreGeo,glow(i%3===0?0xa9efcc:0x61c0bd,.63))
   this.root.add(m);m.visible=false
   return m
  })
  for(let i=0;i<6;i++){
   const g=new Group(),r=.58+i*.138
   const shell=new Mesh(new SphereGeometry(r,24,12,0,Math.PI*2,0,2.61),glow(palette[i],.057))
   shell.scale.y=1.13;g.add(shell)
   for(let j=0;j<2;j++){
    const torus=new Mesh(new TorusGeometry(r*.90,j===0?.009:.006,4,40),glow(palette[i],.54))
    torus.rotation.set(Math.PI*.5+(j===0?.25:-.42),j*.4,.12*i)
    torus.position.y=j===0?-.14:.28
    g.add(torus)
   }
   this.shells.add(g);g.visible=false;this.layers.push(g)
  }
  this.stone=new Mesh(new BoxGeometry(.08,.151,.016),new MeshStandardMaterial({color:0xdeba57,roughness:.50,emissive:0x706236,emissiveIntensity:.81}))
  this.root.add(this.stone);this.stone.visible=false
  for(const [i,p] of [this.rich,this.poor].entries()){
   const zone=new Group();zone.position.copy(p).add(v(0,.032,0));this.root.add(zone)
   this.pylons.push(zone);zone.visible=false
   const ring=new Mesh(new TorusGeometry(1.53,.016,5,64),glow(i===0?0x6ac8a5:0xc69759,.70))
   ring.rotation.x=-Math.PI/2;zone.add(ring)
   for(let j=0;j<4;j++){
    const a=(j+.5)*Math.PI/2,m=new Mesh(coreGeo,glow(i===0?0x84ebbf:0xd2a165,i===0?.85:.4))
    m.position.set(1.53*Math.cos(a),.074,1.53*Math.sin(a));m.scale.set(.078,.10,.078);zone.add(m)
   }
  }
  this.emitter=new Group();this.root.add(this.emitter);this.emitter.visible=false
  const slab=new Mesh(new BoxGeometry(.64,1.27,.66),new MeshStandardMaterial({color:0x4b554e,roughness:.81}));slab.position.y=-.65;this.emitter.add(slab)
  const jewel=new Mesh(coreGeo,glow(0xfe9a78,.85));jewel.scale.set(.245,.31,.245);this.emitter.add(jewel)
  this.bolt=new Mesh(coreGeo,glow(0xff9378,.93));this.root.add(this.bolt);this.bolt.visible=false
  this.ping=new Mesh(new TorusGeometry(.32,.029,5,40),glow(0xff9867,.9));this.root.add(this.ping);this.ping.visible=false
 }
 get density(){return this.sources}
 get count(){return this.layersValue}
 get zone(){return this.zoneName}
 get replenished(){return this.fixed}
 get hitCount(){return this.fractures}
 get barrenHits(){return this.stripped}
 get completed(){return this.result}
 get projecting(){return this.flight>0}
 get cue(){
  if(!this.active)return 'F 取六丁天甲符；青圈聚灵，赭圈灵气稀薄'
  if(!this.armed)return this.zone==='rich'?'X 在青圈启符，引附近天地灵气生六重罩':'先回青圈启符；这不是从自身灵力硬撑'
  if(this.result)return '富灵能复层，贫灵不生 · F8 返回'
  if(this.projecting)return '试光正接近；实际接触才损一层护罩'
  if(this.zone==='rich'&&this.fractures===0)return this.count===6?'Q 请练器来光，对照一重被击散':'正在聚附近灵气，逐层结罩'
  if(this.zone==='rich'&&!this.fixed)return '等天地灵气补回刚失去的一重'
  if(this.zone==='rich'&&this.fixed)return '去右侧赭圈，再用同一张符承受一道试光'
  if(this.zone==='poor')return this.stripped>0?'静等对照：贫灵处缺层不复':'Q 试同样一道光，注意缺层是否复原'
  return '移动到右侧赭圈内对照；圈间不发试光'
 }
 get promptKey(){
  if(!this.active)return 'F'
  if(!this.armed)return this.zone==='rich'?'X':null
  return !this.result&&!this.projecting&&((this.zone==='rich'&&this.count===6&&this.fractures===0)||(this.zone==='poor'&&this.fixed>0&&this.stripped===0))?'Q':null
 }
 prepare(p:Player){
  if(this.active||p.mode!=='ground'||p.health<=0)return false
  this.active=true;this.stone.visible=true;this.pylons.forEach(p=>p.visible=true)
  return true
 }
 kindle(p:Player){
  if(!this.active||this.armed||this.zone!=='rich'||p.mode!=='ground'||p.health<=0)return false
  this.armed=true;this.sound('six-ambient',.36);return true
 }
 request(p:Player){
  if(this.promptKey!=='Q'||!this.armed||p.mode!=='ground'||p.health<=0)return false
  this.start.copy(this.zone==='rich'?this.rich:this.poor).add(v(.09,1.16,-4.6));this.target.copy(this.center)
  if(!seeing(this.start,this.target,this.field))return false
  this.emitter.position.copy(this.start);this.emitter.visible=true
  this.old.copy(this.start);this.flight=.00001;this.begins=this.t;this.bolt.visible=true
  return true
 }
 clear(){this.flight=0;this.bolt.visible=false;this.emitter.visible=false}
 update(dt:number,p:Player){
  this.t+=dt
  if(!this.active)return
  this.center.copy(p.position).add(v(0,1,0))
  this.shells.position.copy(this.center)
  const richGap=Math.hypot(p.position.x-this.rich.x,p.position.z-this.rich.z),poorGap=Math.hypot(p.position.x-this.poor.x,p.position.z-this.poor.z)
  this.zoneName=richGap<1.65?'rich':poorGap<1.65?'poor':'border'
  this.sources=this.zone==='rich'?Math.max(.35,1-richGap*.34):0
  const hand=this.hand.getWorldPosition(v()).add(v(0,.13,0));this.stone.position.copy(hand)
  this.stone.rotation.set(.22,this.t*(this.armed?2.3:1),.23)
  if(this.armed&&p.health>0&&p.mode==='ground'&&this.count<6&&this.t-this.damagedAt>.31){
   this.charge+=dt*this.density*(this.fractures>0?2.5:3.6)
   while(this.charge>=1&&this.layersValue<6){
    this.charge-=1;this.layersValue++
    if(this.fractures&&this.zone==='rich'){this.fixed++;this.notify('补上的一层来自附近灵气，本身灵力未扣。')}
   }
   this.charge=Math.min(1,this.charge)
  }
  for(const [i,l] of this.layers.entries()){
   l.visible=this.armed&&i<this.count
   l.rotation.y=this.t*(.32-.066*i);l.rotation.z=.13*Math.sin(this.t*.7+i*1.23)
   if(l.visible){
    const op=phase((this.t-this.damagedAt)/.24)+.14
    for(const a of l.children)if(a instanceof Mesh)a.material.opacity=(a.geometry instanceof TorusGeometry?.41:.044)*op
   }
  }
  for(const [i,g] of this.gems.entries()){
   g.visible=this.armed&&this.density>0&&this.count<6
   if(!g.visible)continue
   const a=i*2.39996+this.t*(.11+.07*(i%6)),f=(this.t*(.86+i%4*.077)+i*.239)%1
   const r=(2.64+.61*Math.sin(i))*(1-f)+.12
   g.position.copy(this.center).add(v(r*Math.cos(a),-.65+(i%5)*.24+f*.6,r*Math.sin(a)))
   g.scale.set(.013+.026*f,.016+.029*f,.013+.026*f)
  }
  if(this.flight){
   this.flight=c((this.t-this.begins)/.69)
   const next=this.start.clone().lerp(this.target,this.flight)
   const radius=(.58+Math.max(0,this.count-1)*.138)
   this.bolt.position.copy(next);this.bolt.scale.set(.13,.128,.29)
   if(!seeing(this.old,next,this.field)){this.clear();this.notify('试光遇障，未触发护罩。')}
   else if(this.count>0&&next.distanceTo(this.center)<radius+.08){
    this.layersValue--;this.fractures++;this.charge=0;this.damagedAt=this.t;this.impact.copy(next);this.clear();this.sound('six-crack',.40)
    if(this.zone==='poor'&&this.fixed>0){this.stripped++;this.poorAt=this.t}
   }else if(this.flight>=1)this.clear()
   else this.old.copy(next)
  }
  const age=this.t-this.damagedAt
  this.ping.visible=age<.40
  if(this.ping.visible){
   this.ping.position.copy(this.impact)
   this.ping.rotation.y=.49;this.ping.scale.setScalar(.39+age*2.6)
   ;(this.ping.material as MeshBasicMaterial).opacity=1-c(age/.40)
  }
  if(!this.result&&this.stripped>0&&this.zone==='poor'&&this.t-this.poorAt>1.11&&this.count<6){
   this.result=true;this.notify('同一张符；这处灵气不足，外层未复。')
  }
 }
}
