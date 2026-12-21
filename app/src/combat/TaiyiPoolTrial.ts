import {AdditiveBlending,Box3,BufferGeometry,CircleGeometry,Float32BufferAttribute,Group,IcosahedronGeometry,Line,LineBasicMaterial,Mesh,MeshBasicMaterial,MeshStandardMaterial,RingGeometry,ShaderMaterial,Vector3} from 'three'
import type {Collider,Player} from '../types'
import {PoolGiantCueVisual} from './PoolGiantCueVisual'
import {TaiyiFlightComparison} from './TaiyiFlightComparison'
import {VeilActorMaterial} from './VeilActorMaterial'

type Field={ground(x:number,z:number,y?:number):number;colliders:Collider[]}
export class TaiyiPoolTrial {
 readonly actor=new VeilActorMaterial()
 readonly comparison:TaiyiFlightComparison
 readonly giant=new PoolGiantCueVisual()
 readonly scene=new Group()
 readonly pond:Mesh<CircleGeometry,ShaderMaterial>
 readonly witness:Mesh
 readonly safeguard:Box3
 private age=0
 private last=''
 private readonly eye=new Vector3()
 private readonly point=new Vector3()
 private readonly pool=new Vector3()
 private readonly spark:Mesh
 private readonly wakes:{trail:Line;data:number[];attribute:Float32BufferAttribute;last:Vector3}[]
 private readonly origin:Vector3

 constructor(renderTo:{add:(node:Group)=>unknown},field:Field,origin:Vector3,private notify:(s:string)=>void,private sound:(k:string,v:number)=>void){
  this.origin=origin.clone();this.comparison=new TaiyiFlightComparison(origin)
  renderTo.add(this.scene);this.scene.add(this.giant.root)
  this.pool.set(origin.x+9,0,origin.z-10)
  this.pool.y=field.ground(this.pool.x,this.pool.z,origin.y+4)+.69
  this.giant.root.position.copy(this.pool).add(new Vector3(1.7,0,-.94));this.giant.root.rotation.y=2.20
  this.pond=new Mesh(new CircleGeometry(5.35,56),new ShaderMaterial({
   uniforms:{t:{value:0}},transparent:true,depthWrite:false,side:2,
   vertexShader:'varying vec2 uv0; void main(){uv0=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
   fragmentShader:`varying vec2 uv0; uniform float t;
     void main(){vec2 p=uv0*2.-1.;float r=length(p);
       float w=sin(p.x*27.+p.y*19.+t*2.1+sin(p.y*7.-t)*2.6)*.5+.5;
       float gleam=sin(p.y*11.-p.x*13.+t*.77)*.5+.5;
       float f=smoothstep(.75,.99,w)*smoothstep(.1,.93,gleam)*.54+smoothstep(.75,.96,r)*.19;
       vec3 c=mix(vec3(.039,.115,.122),vec3(.56,.82,.72),f);
       gl_FragColor=vec4(c,(1.-smoothstep(.87,1.,r))*.89);
     }`,
  }))
  this.pond.position.copy(this.pool);this.pond.rotation.x=-Math.PI/2;this.scene.add(this.pond)
  const rock=new MeshStandardMaterial({color:0x6a6f62,roughness:.98,flatShading:true})
  const geometry=new IcosahedronGeometry(1,0)
  for(let i=0;i<27;i++){
   const a=i*Math.PI*2/27,n=5.18+.13*Math.sin(i*2.08),x=this.pool.x+Math.sin(a)*n,z=this.pool.z+Math.cos(a)*n
   const p=new Mesh(geometry,rock);p.position.set(x,Math.min(this.pool.y+.12,field.ground(x,z,this.pool.y+3)+.51),z)
   p.scale.set(.74+.29*Math.sin(i*2.01),.41+.19*Math.cos(i*.96),.68+.20*Math.cos(i))
   p.rotation.set(.28*Math.cos(i),i*.52,.14*Math.sin(i*.94));this.scene.add(p)
  }
  this.witness=new Mesh(new IcosahedronGeometry(.44,0),new MeshBasicMaterial({color:0xd3b980}))
  this.witness.position.set(origin.x-3.9,origin.y+1.0,origin.z-8.5);this.scene.add(this.witness)
  // A real practice post beside, not on, the normal northbound flight line.
  const barrier=new Mesh(new IcosahedronGeometry(1,1),rock)
  barrier.position.set(this.witness.position.x,origin.y+.62,this.witness.position.z+.85)
  barrier.scale.set(.55,1.46,.58);this.scene.add(barrier)
  barrier.updateMatrixWorld(true);this.safeguard=new Box3().setFromObject(barrier);field.colliders.push({box:this.safeguard})
  this.spark=new Mesh(new RingGeometry(.16,.20,48),new MeshBasicMaterial({color:0xa9e1cc,side:2,blending:AdditiveBlending,transparent:true,depthWrite:false}))
  this.spark.rotation.x=-Math.PI/2;this.spark.visible=false;this.scene.add(this.spark)
  const frame=new Mesh(new RingGeometry(1.36,1.45,60),new MeshBasicMaterial({color:0xe6c288,transparent:true,opacity:.84,side:2,depthWrite:false}))
  frame.rotation.x=-Math.PI/2;frame.position.copy(origin).y+=.078;this.scene.add(frame)
  this.wakes=[0xe6bf82,0xa9e3cd].map(color=>{
   const g=new BufferGeometry(),b=new Float32BufferAttribute(new Float32Array(90*3),3)
   g.setAttribute('position',b);g.setDrawRange(0,0)
   const trail=new Line(g,new LineBasicMaterial({color,opacity:.74,transparent:true,depthWrite:false,blending:AdditiveBlending}))
   trail.frustumCulled=false;this.scene.add(trail)
   return {trail,data:[],attribute:b,last:new Vector3(0,-1e5,0)}
  })
 }
 get veil(){return this.comparison.veil}
 get promptKey(){
  const f=this.comparison
  return f.phase==='return'||f.phase==='complete'||f.phase==='talisman-ready'&&this.veil.state==='spent'?'F':
   f.phase==='ordinary-ready'?'E':f.phase==='talisman-ready'&&this.veil.stock>0?'Q':null
 }
 get cue(){
  const f=this.comparison, a=f.samples.ordinary,b=f.samples.talisman
  if(f.phase==='ordinary-ready')return f.invalid?'对照未成立 · 面朝北方标线保持平直；落地回环后再飞':'朝北按 E 起飞，先取未用符的同向飞行距离'
  if(f.phase==='ordinary-measuring')return '正在记录肉身的实飞位移；不转向，不碰障'
  if(f.phase==='return')return '未用符 '+a!.meters.toFixed(1)+' 米 · 按 F 回环，再以同方向用符'
  if(f.phase==='talisman-ready')return this.veil.stock? 'E 起飞后立即 Q 催一张预制符 · 只有符成后记慢行':'保持向北平飞；中断时等符退再按 F 回环'
  if(f.phase==='talisman-measuring')return '虚影降低可见度，不能穿越实体 · 正在量实际飞行'
  return '同向同时间实飞：未用符 '+a!.meters.toFixed(1)+' 米，符中 '+b!.meters.toFixed(1)+' 米 · F 重做'
 }
 cast(p:Player,yaw:number){
  const ok=this.comparison.activate(p,yaw)
  if(ok){this.notify('太一化清符成形中 · 只耗演练预制符');this.sound('kindle',.51)}
  else if(this.comparison.phase==='talisman-ready'&&p.mode!=='fly')this.notify('先由地面起飞，再在空中催符')
  return ok
 }
 resetLap(p:Player){
  if(!this.comparison.resetLap(p))return false
  if(this.comparison.phase==='ordinary-ready')for(const item of this.wakes){item.data.length=0;item.trail.geometry.setDrawRange(0,0);item.last.y=-1e5}
  this.sound('soar',.42);return true
 }
 prepare(dt:number,p:Player){this.veil.step(dt,p.mode==='fly')}
 after(dt:number,p:Player,yaw:number){
  this.age+=dt;this.comparison.capture(p,dt,yaw)
  const state=this.comparison.phase
  this.pond.material.uniforms.t.value=this.age
  this.giant.pose(this.age,Math.max(0,Math.min(1,(this.age-.57)*.45)),p.position)
  this.witness.rotation.y=this.age*.66
  this.spark.visible=this.veil.slowFlight
  this.spark.position.copy(p.position);this.spark.position.y+=.18
  this.spark.scale.setScalar(.8+.15*Math.sin(this.age*18))
  if(this.last!==state&&state==='complete'){this.notify('真实飞行对照已完成 · 并非瞬移或脱离碰撞');this.sound('land',.53)}
  this.last=state
  if(state==='ordinary-measuring'||state==='talisman-measuring'){
   const wake=this.wakes[state==='ordinary-measuring'?0:1]
   if(wake.last.distanceToSquared(p.position)>.026){
    wake.last.copy(p.position);wake.data.push(p.position.x,p.position.y+.22,p.position.z)
    if(wake.data.length>270)wake.data.splice(0,3)
    ;(wake.attribute.array as Float32Array).set(wake.data);wake.attribute.needsUpdate=true
    wake.trail.geometry.setDrawRange(0,wake.data.length/3)
   }
  }
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt||this.comparison.phase!=='complete'||this.veil.state!=='veiled'||p.position.distanceToSquared(this.pool)>575)return null
  const n=aspect<.8
  this.point.copy(this.pool).lerp(p.position,.55);this.point.y+=1.8
  this.eye.copy(this.point).add(new Vector3(n?-10.8:-11.2,n?9.6:7.2,n?10.4:6.3))
  return {eye:this.eye,focus:this.point,blend:.71,fov:n?75:63,shot:'veil-over-pool'}
 }
}
