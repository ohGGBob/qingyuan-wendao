import {AdditiveBlending,Box3,BoxGeometry,BufferAttribute,BufferGeometry,ConeGeometry,CylinderGeometry,DoubleSide,Group,Line,LineBasicMaterial,type Material,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,OctahedronGeometry,PointLight,SphereGeometry,TorusGeometry,Vector3} from 'three'
import type {Collider,Player} from '../types'
import {ConcealmentSense,type NoticeSource,type Observer,type Sight} from './ConcealmentSense'
type Field={terrain?(x:number,z:number):number;ground(x:number,z:number,y?:number):number;colliders:Collider[]}
type Station='air'|'offsite'|'far'|'open'|'other'|'drift'|'moving'|'ready'
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
type Phase='baseline'|'quiet'|'exposed'|'upper'|'done'
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const silk=(color:number,opacity:number)=>new MeshBasicMaterial({color,opacity,transparent:true,blending:AdditiveBlending,depthWrite:false,side:DoubleSide,toneMapped:false})
function add<G extends BufferGeometry,M extends MeshStandardMaterial|MeshBasicMaterial>(parent:Object3D,g:G,m:M,x=0,y=0,z=0){
 const a=new Mesh(g,m);parent.add(a);a.position.set(x,y,z);return a
}
function badge(f:Group,color:number,x:number,y:number,z:number,r=.52){
 const b=add(f,new TorusGeometry(r,.014,5,54),silk(color,.46),x,y,z);b.rotation.x=-Math.PI/2;return b
}
function keeper(host:Group,where:Vector3,body:MeshStandardMaterial,dark:MeshStandardMaterial){
 const face=new MeshStandardMaterial({color:0xb6a07f,roughness:.88,emissive:0x321d0f})
 const actor=new Group();host.add(actor);actor.position.copy(where)
 const lower=add(actor,new CylinderGeometry(.198,.265,.73,9),body,0,.56,0);lower.castShadow=true
 const chest=add(actor,new CylinderGeometry(.245,.188,.55,9),body,0,1.12,0);chest.castShadow=true
 add(actor,new CylinderGeometry(.215,.215,.055,10),dark,0,.904,0)
 add(actor,new SphereGeometry(.122,12,8),face,0,1.58,.02).scale.set(.9,1.24,.90)
 add(actor,new SphereGeometry(.132,10,6,0,Math.PI*2,0,Math.PI*.53),dark,0,1.616,0)
 add(actor,new SphereGeometry(.079,8,6),dark,0,1.745,-.045)
 for(const s of [-1,1]){
  const hand=add(actor,new CylinderGeometry(.065,.075,.42,7),body,s*.245,1.05,.036);hand.rotation.z=s*.32
  add(actor,new SphereGeometry(.048,7,5),face,s*.283,.849,.05)
  add(actor,new CylinderGeometry(.081,.08,.26,7),dark,s*.115,.133,.028)
 }
 const pupil=add(actor,new OctahedronGeometry(.052,0),silk(0xffcc8c,0),0,1.592,.129)
 const robes=actor.children.filter((node):node is Mesh<BufferGeometry,MeshStandardMaterial>=>node instanceof Mesh&&node.material===body)
 return {actor,pupil,robes,eyes:v(where.x,where.y+1.59,where.z+.14),body:chest}
}

/** Wu Feng's low-level skill, not translucency, not unrestricted stealth.
 * The observer, cover, range and exact durations are rehearsal controls. */
export class ConcealmentTrial {
 readonly root=new Group()
 readonly sense=new ConcealmentSense()
 readonly cover:Box3[]=[]
 readonly origin:Vector3
 readonly lookout:ReturnType<typeof keeper>
 readonly rings:Mesh<TorusGeometry,MeshBasicMaterial>[]
 readonly groundSeal:Mesh<TorusGeometry,MeshBasicMaterial>
 readonly probe:Mesh<TorusGeometry,MeshBasicMaterial>
 readonly echo:Mesh<TorusGeometry,MeshBasicMaterial>
 readonly mark:Mesh<OctahedronGeometry,MeshBasicMaterial>
 readonly light=new PointLight(0xe5c08c,0,3.7)
 readonly head=v()
 readonly pings:{phase:Phase;result:NoticeSource;concealed:boolean;where:number[]}[]=[]
 readonly observer:Observer
 readonly glance:Line<BufferGeometry,LineBasicMaterial>
 readonly returnRing:Mesh<TorusGeometry,MeshBasicMaterial>
 private readonly stroke=new BufferAttribute(new Float32Array(6),3)
 private readonly low=new MeshStandardMaterial({color:0x728569,roughness:.87,emissive:0x182013})
 private readonly high=new MeshStandardMaterial({color:0x4167ac,roughness:.81,emissive:0x102148})
 private station:Station='ready'
 private line:Sight='stone'
 private readonly probeOrigin=v()
 private readonly lastStep=v()
 private crossing=false
 private brief=false
 private probeRange=0
 private nextK=0
 private message=''
 private afterMessage=0
 private retryAt=0
 private disposed=false
 private phase:Phase='baseline'
 private time=0
 private pulseAt=-20
 private pulseProcessing=false
 private flashEnd=-20
 private last:NoticeSource='none'
 private displaying=false
 private readonly eye=v()
 private readonly aim=v()
 constructor(scene:Object3D,private field:Field,origin:Vector3,private say:(s:string)=>void,private sound:(key:string,vol?:number)=>void){
  this.root.name='炼气 · 石后敛气';scene.add(this.root);this.origin=origin.clone()
  const x=origin.x,z=origin.z,y=origin.y
  const cy=field.ground(x,z-2.75,y+2)
  const a=new Box3(v(x-1.24,cy-.12,z-3.08),v(x+1.24,cy+2.1,z-2.40))
  field.colliders.push({box:a,climbable:false});this.cover.push(a)
  const dark=new MeshStandardMaterial({color:0x37342c,roughness:1})
  const sage=new MeshStandardMaterial({color:0x667864,roughness:.93})
  // The vertical stone face coincides with the actual collision box across
  // both tested lines of sight. A hewn cap, never a false overhanging edge.
  const slab=new BoxGeometry(2.48,2.22,.68,12,8,5)
  const points=slab.getAttribute('position')
  const shade=new Float32Array(3*points.count)
  for(let i=0;i<points.count;i++){
   const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
   const grain=Math.sin(8*x+1.36*y+2.4*z)+.39*Math.cos(7*y+4.31*z+3*x)
   const cap=clamp((y-.72)/.39)
   const c=.15+.035*grain+.05*(.8+y)
   points.setXYZ(i,x*(1-.046*cap),y-cap*(.105-.057*grain),z*(1-.09*cap))
   shade[i*3]=c*.87;shade[i*3+1]=c;shade[i*3+2]=c*(.89-.21*cap)
  }
  slab.setAttribute('color',new BufferAttribute(shade,3));slab.computeVertexNormals()
  const rock=add(this.root,slab,new MeshStandardMaterial({vertexColors:true,roughness:.96,emissive:0x101610}),x,cy+.99,z-2.74)
  rock.castShadow=true;rock.receiveShadow=true
  const at=v(x,0,z-7.15);at.y=field.ground(at.x,at.z,y+3.2)
  this.lookout=keeper(this.root,at,this.low,dark);this.observer={eye:this.lookout.eyes,heading:Math.PI,sightRange:10.8,auraRange:10.45,auraPulse:false,level:'炼气'}
  badge(this.root,0xc1ba86,at.x,at.y+.05,at.z,.59)
  this.groundSeal=badge(this.root,0xbccebb,x,y+.067,z,.72)
  this.rings=[0,1,2].map(i=>{
   const b=badge(this.root,0xbad6be,x,y+.2+i*.12,z,.49+i*.11);b.material.opacity=0;return b
  })
  this.probe=badge(this.root,0xe4bb78,at.x,at.y+.28,at.z,1)
  this.echo=badge(this.root,0xe4bb78,at.x,at.y+.65,at.z,1)
  this.probe.material.opacity=0;this.echo.material.opacity=0
  this.probe.visible=this.echo.visible=false
  this.mark=add(this.root,new OctahedronGeometry(.13,0),silk(0xdfe9cc,0),x,y+1.8,z)
  this.mark.visible=false
  this.returnRing=badge(this.root,0xf0c589,at.x,at.y+1.59,at.z,1)
  this.returnRing.rotation.x=.13;this.returnRing.visible=false
  this.glance=new Line(new BufferGeometry().setAttribute('position',this.stroke),new LineBasicMaterial({color:0xf6b96d,transparent:true,opacity:0,depthWrite:false}))
  this.glance.frustumCulled=false;this.glance.visible=false;this.root.add(this.glance)
  this.root.add(this.light);this.light.position.copy(this.lookout.eyes)
  for(const side of [-1,1]){
   for(let i=0;i<4;i++){
    const xx=x+side*(6.38+i%2*.74),zz=z-i*2.3,yy=field.ground(xx,zz,y+3)
    const trunk=add(this.root,new CylinderGeometry(.081,.137,2.11,7),dark,xx,yy+1.04,zz);trunk.castShadow=true
    for(let j=0;j<3;j++){
     const top=add(this.root,new ConeGeometry(1.05-j*.17,1.25+j*.10,8),sage,xx+side*.20*Math.sin(i+j),yy+1.65+j*.55,zz+.16*Math.cos(i*2+j))
     top.rotation.z=side*.083;top.rotation.y=.31*i+j*.92
    }
   }
  }
 }
 get state(){return this.phase}
 get observed(){return this.last}
 get complete(){return this.phase==='done'}
 get scanning(){return this.pulseProcessing}
 get focusWeight(){
  if(this.sense.queued)return .24+.42*clamp(this.sense.shaping/.51)
  return this.sense.suppressed?.14:0
 }
 get contact(){return {line:this.line,station:this.station}}
 get controls(){
  return {
   F:{name:this.scanning?'探查中':this.complete?'再试':'请天眼',reason:this.promptKey!=='F'?this.cue:undefined},
   K:{name:this.sense.queued?'停运诀':this.sense.suppressed?'散诀':'敛气术',reason:this.complete||this.scanning?this.cue:undefined},
   X:{name:this.observer.level==='炼气'?'换筑基':'已换位',reason:this.promptKey!=='X'?this.cue:undefined}
  }
 }
 get cue(){
  if(this.scanning)return '天眼探查中 · 保持站位'
  if(this.phase==='done'&&this.time<this.retryAt)return '本次近处筑基仍察到气息'
  if(this.phase==='done')return this.station==='ready'?'近处筑基察气 · 可重试':'回石后可重试'
  if(this.sense.queued)return '站定运诀 · 移步会打断'
  if(this.phase==='exposed'){
   if(this.station==='far'||this.station==='offsite')return '离场太远，回石后'
   if(this.line==='obstacle')return '前有遮挡，换一侧走'
   if(this.line!=='stone'&&!this.crossing)return '回石后再侧移'
   return '保持敛气，向左或右走出'
  }
  if(this.station!=='ready')return this.why(this.station)
  if(this.phase==='baseline')return this.sense.suppressed?'先散诀，留个对照':'石后 · 请炼气陪练探查'
  if(!this.sense.suppressed)return '站定运敛气术'
  if(this.phase==='quiet')return '气息已收 · 原位再探'
  return this.observer.level==='炼气'?'换筑基陪练对照':'请筑基陪练再探'
 }
 get promptKey(): 'F'|'K'|'X'|null {
  if(this.scanning||this.phase==='exposed'||this.station!=='ready'||this.sense.queued)return null
  if(this.phase==='done')return this.time<this.retryAt?null:'F'
  if(this.phase==='baseline')return this.sense.suppressed?'K':'F'
  if(!this.sense.suppressed)return 'K'
  if(this.phase==='quiet')return 'F'
  return this.observer.level==='炼气'?'X':'F'
 }
 private reject(message:string){
  if(this.message!==message||this.time>=this.afterMessage){
   this.message=message;this.afterMessage=this.time+.74;this.say(message)
  }
  return false
 }
 private why(mode:Station){
  switch(mode){
   case 'offsite':return '已出练场，走回石后'
   case 'far':return '已出探距，走回石后'
   case 'open':return '身形露出，先回石后'
   case 'other':return '未在石后，回原位'
   case 'drift':return '走回原位的石纹圈'
   case 'air':return '落地站稳再试'
   case 'moving':return '停步站稳再试'
   default:return '留在石后'
  }
 }
 private still(p:Player){return p.mode==='ground'&&p.health>0&&p.velocity.lengthSq()<=.49}
 private near(p:Player){return this.origin.distanceToSquared(p.position)<4.9*4.9}
 private sample(p:Player,walking=false){
  this.head.copy(p.position);this.head.y+=1.63
  this.line=this.sense.sight(this.observer,this.head,this.cover,this.field)
  const inReach=this.observer.eye.distanceTo(this.head)<=this.observer.auraRange
  const visible=this.line==='head'||this.line==='chest'
  const anchor=this.groundSeal.position
  const drift=Math.hypot(anchor.x-p.position.x,anchor.z-p.position.z)
  this.station=p.mode!=='ground'||!(p.health>0)?'air'
   :!inReach?'far'
   :!this.near(p)?'offsite'
   :visible?'open'
   :this.line!=='stone'?'other'
   :drift>1.06?'drift'
   :walking||!this.still(p)?'moving':'ready'
 }
 private clearEffect(){
  this.flashEnd=-20;this.pulseAt=-20;this.displaying=false;this.brief=false;this.pulseProcessing=false
  this.observer.auraPulse=false
  this.mark.visible=this.probe.visible=this.echo.visible=this.glance.visible=this.returnRing.visible=false
  this.lookout.pupil.material.opacity=0;this.light.intensity=0
  this.lookout.actor.rotation.y=0
 }
 private release(){
  this.sense.release();this.crossing=false;this.brief=false
  if(this.phase==='exposed')this.phase='quiet'
  for(const ring of this.rings){ring.visible=false;ring.material.opacity=0}
 }
 pause(){
  this.clearEffect();this.release();this.nextK=0
 }
 private startOver(){
  this.pause();this.phase='baseline';this.pings.length=0;this.last='none'
  this.groundSeal.position.copy(this.origin);this.groundSeal.position.y+=.055
  this.setLevel(false)
  this.say('重新对照 · 不敛气，先请探查')
  return true
 }
 gather(p:Player){
  if(this.disposed)return false
  if(this.pulseProcessing)return this.reject('探查已开始，保持站位')
  if(this.complete)return this.reject('本轮已验，回石后可重试')
  if(this.time<this.nextK)return false
  if(this.sense.suppressed||this.sense.queued){
   this.release();this.nextK=this.time+.12;this.say('已散诀，灵气不再收敛');return true
  }
  if(!this.still(p))return this.reject('停步站稳再运诀')
  this.nextK=this.time+.12
  return this.sense.begin()
 }
 private setLevel(upper:boolean){
  this.observer.level=upper?'筑基':'炼气'
  for(const piece of this.lookout.robes)piece.material=upper?this.high:this.low
  this.lookout.pupil.material.color.setHex(upper?0x9fcfed:0xffcc8c)
  this.light.color.setHex(upper?0x9fcfed:0xe5c08c)
 }
 compare(p:Player){
  if(this.disposed)return false
  if(this.scanning)return this.reject('探查中，不能换人')
  if(this.observer.level==='筑基')return this.reject('筑基陪练已在场')
  if(this.phase!=='upper')return this.reject('先做石后对照，再走出石侧')
  this.sample(p)
  if(this.station!=='ready')return this.reject(this.why(this.station))
  if(!this.sense.suppressed)return this.reject('先站定收敛气息')
  this.clearEffect();this.setLevel(true)
  this.say('筑基陪练到场 · 仍在原位试探')
  this.sound('conceal-rank',.42);return true
 }
 request(p:Player){
  if(this.disposed)return false
  if(this.scanning)return this.reject('天眼正在探查')
  if(this.phase==='exposed')return this.reject('继续敛气，走出石侧让他看')
  if(this.sense.queued)return this.reject('气息还没收住，先别移步')
  this.sample(p)
  if(this.station!=='ready')return this.reject(this.why(this.station))
  if(this.complete)return this.time>=this.retryAt?this.startOver():false
  if(this.phase==='baseline'&&this.sense.suppressed)return this.reject('先散诀，才有未敛气的对照')
  if(this.phase!=='baseline'&&!this.sense.suppressed)return this.reject('先运敛气术，待气息收住')
  if(this.phase==='upper'&&this.observer.level==='炼气')return this.reject('先换筑基陪练')
  this.clearEffect()
  this.probeOrigin.copy(p.position)
  this.probeRange=this.observer.eye.distanceTo(this.head)
  this.pulseAt=this.time;this.pulseProcessing=true;this.displaying=true
  this.brief=this.phase==='quiet'
  this.sound('conceal-eye',.48);return true
 }
 private record(p:Player,result:NoticeSource){
  this.last=result;this.flashEnd=this.time+.56
  this.pings.push({phase:this.phase,result,concealed:this.sense.suppressed,where:p.position.toArray()})
  if(this.pings.length>24)this.pings.splice(1,1)
  this.mark.position.copy(p.position);this.mark.position.y+=2.02
 }
 private resolve(p:Player){
  this.pulseProcessing=false
  this.observer.auraPulse=true
  const result=this.sense.inspect(this.observer,this.head,this.cover,this.field)
  this.observer.auraPulse=false
  // A blank reading is evidence only in a controlled pair: same practice
  // station and watcher, a positive pre-test and a completed channel.
  const hidden=this.sense.suppressed
  if(this.phase==='baseline'&&result==='aura'&&!hidden&&this.observer.level==='炼气'){
   this.record(p,result)
   this.groundSeal.position.copy(p.position);this.groundSeal.position.y+=.055
   this.phase='quiet';this.say('石挡身形，这次天眼仍察到气息')
  }else if(this.phase==='quiet'&&result==='none'&&hidden&&this.observer.level==='炼气'&&this.pings[0]?.result==='aura'&&!this.pings[0].concealed){
   this.record(p,result)
   this.phase='exposed';this.crossing=true;this.lastStep.copy(p.position)
   this.say('这一次未探到气息 · 保持敛气侧移')
  }else if(this.phase==='upper'&&this.observer.level==='筑基'&&result==='aura'&&hidden){
   this.record(p,result)
   this.phase='done';this.retryAt=this.time+.82;this.release()
   this.say('近处的筑基陪练仍察到气息')
  }else this.reject('条件已变，本次不作对照')
 }
 private stepOut(p:Player,walking:boolean){
  const displaced=this.lastStep.distanceToSquared(p.position)>1e-9
  const actual=displaced&&(walking||p.velocity.lengthSq()>.02)
  if(this.line==='stone'&&this.near(p))this.crossing=true
  else if(this.line==='obstacle'&&this.near(p)){
   // Still physically hidden; the next step past this second occluder
   // is meaningful. An occluder disappearing under a still player is not.
  }else if(this.line!=='head'&&this.line!=='chest')this.crossing=false
  else if(actual&&this.crossing&&this.near(p)&&this.sense.suppressed&&p.mode==='ground'){
   this.record(p,'eye');this.phase='upper';this.crossing=false
   this.sound('conceal-seen',.47)
   this.say('他转头看见了身形 · 敛气不隐身')
  }else if(!actual)this.crossing=false
  this.lastStep.copy(p.position)
 }
 tick(dt:number,p:Player,walking:boolean){
  if(this.disposed||!Number.isFinite(dt)||dt<0)return
  this.time+=dt
  const moved=walking||p.velocity.lengthSq()>.49,queued=this.sense.queued
  const grounded=p.mode==='ground'&&p.health>0
  if(this.sense.advance(dt,{grounded,moving:moved,cast:false})){
   this.sound('conceal-gather',.46);this.say('气息内收 · 衣形不变')
  }else if(queued&&!this.sense.queued)this.reject('起步打断运诀，站稳再来')
  if(!grounded)this.release()
  this.sample(p,walking)
  if(this.pulseProcessing){
   // Check station throughout, not only once at keydown or at the end.
   if(this.station!=='ready'||this.probeOrigin.distanceToSquared(p.position)>.085**2){
    this.clearEffect()
    this.reject(this.station==='moving'?'移步中断探查，站定再试':this.station==='ready'?'离开探查位置，本次不计':this.why(this.station))
   }else if(this.time-this.pulseAt>=.56)this.resolve(p)
  }
  if(this.phase==='exposed')this.stepOut(p,walking)
  this.paint(p)
 }
 private paint(p:Player){
  const age=this.time-this.pulseAt,u=clamp(age/.56),marking=this.time<this.flashEnd
  const warm=this.observer.level==='炼气',tint=warm?0xe7bc75:0x8dcdff
  // This is a probe leaving the observer, not a marker over a hidden target.
  this.probe.visible=age>=0&&age<.70
  this.echo.visible=this.probe.visible&&age>.08
  if(this.probe.visible){
   const fade=clamp((.7-age)/.31)
   this.probe.material.color.setHex(tint);this.echo.material.color.setHex(tint)
   this.probe.scale.setScalar(.09+u*Math.max(.01,this.probeRange-.09))
   this.probe.material.opacity=fade*.51
   this.echo.scale.setScalar(Math.max(.12,u*this.probeRange-.70))
   this.echo.material.opacity=fade*.25
  }
  const fall=clamp((this.flashEnd-this.time)/.56)
  const direct=marking&&this.last==='eye'&&(this.line==='head'||this.line==='chest')&&this.near(p)
  const touched=marking&&this.last==='aura'
  const hollow=marking&&this.last==='none'
  this.mark.visible=touched||direct
  this.mark.material.opacity=fall*.84
  this.mark.material.color.setHex(direct?0xffba68:tint)
  this.mark.rotation.y=this.time*4.2
  this.returnRing.visible=hollow||touched
  if(this.returnRing.visible){
   this.returnRing.position.copy(this.observer.eye)
   this.returnRing.material.color.setHex(hollow?0x98cfbe:tint)
   this.returnRing.material.opacity=fall*.72
   // A hollow ring closes at the source, never at the concealed player.
   this.returnRing.scale.setScalar(hollow?.11+.67*fall:.22+.47*(1-fall))
   this.returnRing.rotation.y=age*1.5
  }
  this.glance.visible=direct
  if(direct){
   this.mark.position.copy(p.position);this.mark.position.y+=2.02
   const eye=this.observer.eye,aim=this.head
   this.stroke.setXYZ(0,eye.x,eye.y,eye.z)
   this.stroke.setXYZ(1,aim.x,aim.y-(this.line==='head'?0:.52),aim.z)
   this.stroke.needsUpdate=true
   this.glance.material.opacity=fall*.57
  }
  const turn=direct?Math.atan2(this.head.x-this.observer.eye.x,this.head.z-this.observer.eye.z):0
  this.lookout.actor.rotation.y=turn
  this.lookout.pupil.material.opacity=direct?.86*fall:this.scanning?.62+u*.30:touched?.94*fall:0
  this.light.intensity=direct?fall*1.22:this.scanning?1.15+u*1.78:touched?2.1*fall:0
  const shaping=this.sense.queued?clamp(this.sense.shaping/.51):this.sense.suppressed?1:0
  this.rings.forEach((r,i)=>{
   r.visible=shaping>0
   if(!r.visible)return
   r.position.copy(p.position)
   r.position.y+=.32+i*.21+shaping*.19+Math.sin(this.time*3+i)*.045
   r.scale.setScalar(1.20-.68*shaping)
   r.material.opacity=this.sense.queued?.23+.35*shaping:.080+.032*Math.sin(this.time*3+i)
  })
  this.groundSeal.material.opacity=this.station==='drift'?.66:.34+.08*Math.sin(this.time*2.3)
 }
 dispose(){
  if(this.disposed)return
  this.pause();this.disposed=true
  this.root.removeFromParent()
  for(const owned of this.cover){
   const i=this.field.colliders.findIndex(x=>x.box===owned)
   if(i>=0)this.field.colliders.splice(i,1)
  }
  const geometries=new Set<BufferGeometry>()
  const materials=new Set<Material>([this.low,this.high])
  this.root.traverse(obj=>{
   if(obj instanceof Mesh||obj instanceof Line){
    geometries.add(obj.geometry)
    if(Array.isArray(obj.material))obj.material.forEach(m=>materials.add(m))
    else materials.add(obj.material)
   }
  })
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose())
 }
 stageView(aspect:number,interrupt:boolean,manual=interrupt){
  if(this.disposed)return null
  if(interrupt||manual)this.displaying=false
  // One brief, fixed shoulder framing after an *actual* witnessed step.
  // Never steer or sample for gameplay here. A pan after F permanently
  // cancels this shot for that request, even if the player pans back.
  if(manual)this.brief=false
  const narrow=aspect<.87,now=this.time
  if(this.brief&&this.glance.visible){
   const ping=this.pings[this.pings.length-1]
   if(!ping||ping.result!=='eye')return null
   const [x,y,z]=ping.where
   const mid=x*.94+this.observer.eye.x*.06
   const remain=this.flashEnd-now
   const ramp=clamp(Math.min((.56-remain)/.09,remain/.18))
   this.eye.set(mid,y+4.42,z+6.36)
   this.aim.set(mid,y+.97,z-1.55)
   return {eye:this.eye,focus:this.aim,blend:ramp*ramp*(3-2*ramp),fov:narrow?(aspect<.47?75:69):58}
  }
  const age=now-this.pulseAt
  if(!this.displaying||age<0||age>.99)return null
  // Keep the actual shoulder and observing eye in frame, not the
  // hypothetical pair at spawn. Parallel to the stone's face normal in Z
  // the ray could clip into it: look across X at the real midpoint instead.
  const actor=this.probeOrigin,watch=this.observer.eye
  const z=(actor.z+watch.z)*.5
  const y=(actor.y+watch.y-1.59)*.5
  const fov=narrow?77:67
  const span=Math.abs(actor.z-watch.z)*.5+.86
  const arm=Math.max(4.1,.94*span/(Math.max(.33,aspect)*Math.tan(fov*Math.PI/360)))
  this.eye.set(Math.max(actor.x,watch.x)+arm,y+.80+arm*(narrow?.49:.42),z)
  this.aim.set((actor.x+watch.x)*.5,y+.80,z)
  return {eye:this.eye,focus:this.aim,blend:Math.min(1,(.99-age)/.19),fov,shot:'concealment-dual-view'}
 }
}
