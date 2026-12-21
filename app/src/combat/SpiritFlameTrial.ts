import {AdditiveBlending,Box3,BufferGeometry,CylinderGeometry,Float32BufferAttribute,Group,IcosahedronGeometry,Mesh,MeshBasicMaterial,MeshStandardMaterial,RingGeometry,SphereGeometry,Vector3} from 'three'
import type {Collider,Player} from '../types'
import {SpiritFlameCore} from './SpiritFlameCore'
import {SilverFlameBirdVisual,SilverFlameSerpent} from './SilverFlameVisual'

export class SpiritFlameTrial {
 readonly core:SpiritFlameCore
 readonly bird=new SilverFlameBirdVisual()
 readonly fire=new SilverFlameSerpent()
 readonly root=new Group()
 readonly beams:Group[]=[]
 private readonly innerFlare=new Group()
 readonly proofFlash:Mesh<SphereGeometry,MeshBasicMaterial>
 readonly sword:Group
 private readonly glow=new MeshBasicMaterial({color:0x9fc4f8,transparent:true,opacity:.49,depthWrite:false,blending:AdditiveBlending})
 private readonly halo=new MeshBasicMaterial({color:0x96bfff,transparent:true,opacity:.19,depthWrite:false,blending:AdditiveBlending})
 private readonly focus=new Vector3()
 private readonly camera=new Vector3()
 private readonly echo=new Vector3()
 private readonly motif:Mesh<RingGeometry,MeshBasicMaterial>
 private time=0
 private evaluated=0
 private shot=false
 constructor(scene:{add:(node:Group)=>unknown},readonly origin:Vector3,field:{colliders:Collider[]},private notify:(s:string)=>void,private sound:(s:string,v:number)=>void){
  scene.add(this.root);this.core=new SpiritFlameCore(origin);this.root.add(this.bird.root,this.fire.root)
  const {x0,x1,z,y}=this.core.blocking
  const stone=new MeshStandardMaterial({color:0x637078,roughness:.92,flatShading:true})
  const rim=new MeshStandardMaterial({color:0x868a8a,roughness:.81,flatShading:true})
  for(const [i,x] of [x0,x1].entries()){
   const sign=i===0?1:-1
   const slab=new BufferGeometry()
   const beamY=y-.99
   const vertices=[
    [-.31,-.57,-1.24],[.43,-.59,-1.48],[.55,-.63,1.56],[-.45,-.61,1.28],
    [-.39,.97,-1.31],[.45,.86,-1.45],[.47,1.02,1.18],[-.57,.86,1.05],
    [-.16,1.71,-1.23],[.29,1.96,-1.04],[.39,1.62,.54],[-.23,1.55,.83],
   ].map(([vx,vy,vz])=>[vx*sign,vy,vz+(i?.18:-.17)])
   const tris=[0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7,4,5,9,4,9,8,5,6,10,5,10,9,6,7,11,6,11,10,7,4,8,7,8,11,8,9,10,8,10,11]
   // Keep triangle winding under the mirrored placement.
   if(sign<0)for(let k=0;k<tris.length;k+=3)[tris[k+1],tris[k+2]]=[tris[k+2],tris[k+1]]
   const positions=tris.flatMap(k=>vertices[k]);slab.setAttribute('position',new Float32BufferAttribute(positions,3));slab.computeVertexNormals()
   const rockLook=stone.clone();rockLook.side=2
   const wall=new Mesh(slab,rockLook)
   wall.position.set(x-sign*.31,beamY,z);this.root.add(wall);wall.updateMatrixWorld(true);field.colliders.push({box:new Box3().setFromObject(wall)})
   for(let k=0;k<10;k++){
    const flake=new Mesh(new IcosahedronGeometry(1,0),k%3===0?rim:stone)
    const layer=Math.floor(k/3),stride=k%3-1
    flake.position.set(x-sign*(.21+.10*Math.cos(k)),beamY-.2+layer*.48,z+.85*stride+.17*Math.sin(k*1.5))
    flake.scale.set(.62-.05*layer,.21+.08*(k%3),.55+.15*Math.sin(k))
    flake.rotation.set(.19*Math.sin(k),.77*k,.19*Math.cos(k))
    this.root.add(flake)
   }
   const a=new Group();a.position.set(x,y,z);a.rotation.z=-sign*Math.PI/2;this.root.add(a);this.beams.push(a)
   for(const [j,w] of [.08,.15,.28,.36].entries()){
    const m=new Mesh(new CylinderGeometry(w*.8,w,1,9,1,true),j<=1?this.glow:this.halo)
    m.position.y=.5;m.rotation.y=j*.2;a.add(m)
   }
   for(let k=0;k<9;k++){
    const piece=new Mesh(new SphereGeometry(1,8,5),k%3?this.halo:this.glow)
    const t=k*.926
    piece.position.set(.2*Math.cos(t),.1+k*.09,.18*Math.sin(t))
    piece.scale.set(.069,.17+.08*Math.sin(k),.051);piece.rotation.z=.23*Math.cos(t)
    a.add(piece)
   }
   a.visible=false
  }
  this.root.add(this.innerFlare)
  for(const [i,c] of [0x8aa8fb,0xffda9d].entries()){
   const flare=new Mesh(new SphereGeometry(1,11,7),new MeshBasicMaterial({color:c,transparent:true,opacity:.57,blending:AdditiveBlending,depthWrite:false}))
   flare.position.set(i===0?-.22:.13,i===0?.03:.07,i===0?.02:-.10)
   flare.scale.set(.20,.11+i*.05,.14);this.innerFlare.add(flare)
  }
  this.innerFlare.visible=false
  this.sword=new Group();this.root.add(this.sword)
  for(const [w,alpha] of [[.09,.96],[.25,.30],[.41,.15]]){
   const m=new Mesh(new SphereGeometry(1,12,8),new MeshBasicMaterial({color:0xffcf6c,transparent:true,opacity:alpha,depthWrite:false,blending:AdditiveBlending}))
   m.scale.set(w,w*.60,.96+w);this.sword.add(m)
  }
  this.proofFlash=new Mesh(new SphereGeometry(.4,14,12),this.halo.clone());this.root.add(this.proofFlash)
  this.motif=new Mesh(new RingGeometry(1.34,1.43,48),new MeshBasicMaterial({color:0xa9afcf,transparent:true,opacity:.79,side:2,depthWrite:false}))
  this.motif.position.copy(origin);this.motif.position.y+=.065;this.motif.rotation.x=-Math.PI/2;this.root.add(this.motif)
  this.bird.root.visible=this.fire.root.visible=this.sword.visible=this.proofFlash.visible=false
 }
 get promptKey(){return ['dormant','miss'].includes(this.core.state)?'F':this.core.state==='contested'?'K':this.core.state==='formed'&&this.core.wallAge<0?'Q':null}
 get cue(){
  switch(this.core.state){
   case 'dormant':return '体内太阴真火已合太阳精火 · F 引外来噬炎，比较闪避与触身'
   case 'pursuit':return '来焰已经扑向先前位置 · 横移可避，留在原处比对真实接触'
   case 'miss':return '来焰未触身 · 回到石环内按 F 对照'
   case 'contested':return '噬炎触发体内真火相争 · 站稳 K 以神念收摄'
   case 'binding':return '银焰正在收摄 · 移步会断开此段凝炼'
   default:return this.core.energy===1?'剑气实触双壁银焰才熄灭 · 不代表普遍免伤':'银焰已成小鸟 · 石环附近 Q 观察两壁银焰截一道练习剑气'
  }
 }
 start(p:Player){if(!this.core.startPass(p))return false;this.sound('soar',.49);return true}
 bind(p:Player){if(!this.core.bind(p))return false;this.sound('kindle',.54);return true}
 challenge(p:Player){if(!this.core.challenge(p))return false;this.shot=true;this.sound('soar',.58);return true}
 tick(dt:number,p:Player,walking:boolean){
  this.time+=dt;const s=this.core;s.tick(dt,p,walking)
  for(;this.evaluated<s.history.length;this.evaluated++){
   const event=s.history[this.evaluated]
   if(event==='contact'){this.notify('外来噬炎实触 · 体内真火被激发');this.sound('kindle',.62)}
   if(event==='interrupted')this.notify('移动中断了收摄，可以重新站定')
   if(event==='capture'){this.notify('银焰已凝成 · 可验两壁银焰');this.sound('soar',.66)}
   if(event==='column-contact'){this.notify('剑气撞上银焰才被灭去');this.sound('land',.66)}
  }
  const fire=this.fire.root, bird=this.bird.root
  this.innerFlare.visible=s.state==='contested'||s.state==='binding'&&s.age<.65
  this.innerFlare.position.copy(p.position).add(this.echo.set(.08,1.12,-.20))
  this.innerFlare.rotation.y=this.time*8.1
  this.innerFlare.scale.setScalar(.85+Math.sin(this.time*9.2)*.18)
  fire.visible=['pursuit','contested','binding'].includes(s.state)
  const settling=s.state==='binding'?Math.max(.17,1-s.age/.82):1
  if(s.state==='pursuit'){fire.position.copy(s.serpent);fire.rotation.y=Math.PI+Math.atan2(s.start.x-s.aim.x,s.aim.z-s.start.z)}
  else {fire.position.copy(p.position).add(this.echo.set(Math.cos(this.time*7.2)*.42,1.16,Math.sin(this.time*7.2)*.42));fire.rotation.y=-this.time*7.2;fire.scale.setScalar(.45+.3*settling)}
  if(s.state==='pursuit')fire.scale.setScalar(1)
  this.fire.pose(this.time,settling)
  bird.visible=s.state==='formed'||s.state==='binding'&&s.age>.33
  if(bird.visible){
   bird.position.copy(p.position).add(this.echo.set(.72*Math.cos(this.time*2.6),1.66+.14*Math.sin(this.time*7),-.62+.60*Math.sin(this.time*2.6)))
   bird.rotation.y=-this.time*2.6
   bird.scale.setScalar(s.state==='formed'?1.22:.48+s.age*.47)
   this.bird.pose(this.time,1)
  }
  const grow=s.growing;this.glow.opacity=(.62+.26*Math.sin(this.time*18))*(s.energy===1?.79:1)
  for(const [i,beam] of this.beams.entries()){
   beam.visible=grow>0;beam.scale.y=s.blocking.reach*grow;beam.scale.x=beam.scale.z=.88+.12*Math.sin(this.time*24+i*2.6)
   for(let k=4;k<beam.children.length;k++){
    const spark=beam.children[k],rad=.14+.11*Math.sin(this.time*13+k*1.87)
    spark.position.x=Math.cos(this.time*11+k*.94+i*2.1)*rad
    spark.position.z=Math.sin(this.time*11+k*.94+i*2.1)*rad
   }
  }
  this.sword.visible=s.wallAge>=0&&s.energy===0;this.sword.position.copy(s.breath)
  const spark=s.impacts[0];this.proofFlash.visible=!!spark
  if(spark){this.proofFlash.position.copy(spark.point);this.proofFlash.material.opacity=.8*Math.max(0,1-spark.grow/.54);this.proofFlash.scale.setScalar(.8+spark.grow*4.4)}
 }
 stageView(aspect:number,interrupt:boolean){
  const age=this.core.wallAge
  if(interrupt||age<0||age>1.64)this.shot=false
  if(!this.shot)return null
  const narrow=aspect<.8
  this.focus.copy(this.origin).add(this.echo.set(0,1.05,-3.65))
  this.camera.copy(this.origin).add(this.echo.set(narrow?4.2:6.15,narrow?11.9:8.0,narrow?10.0:7.4))
  return {eye:this.camera,focus:this.focus,fov:narrow?58:54,blend:Math.max(0,Math.min(1,(1.64-age)/.22)),shot:'silver-columns'}
 }
}
