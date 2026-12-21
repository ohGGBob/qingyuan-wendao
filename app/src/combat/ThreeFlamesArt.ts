import {
 BufferAttribute,BufferGeometry,Color,CylinderGeometry,DoubleSide,DynamicDrawUsage,
 Group,LatheGeometry,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,OctahedronGeometry,
 SphereGeometry,TorusGeometry,Vector2,Vector3
} from 'three'

const {sin,cos,PI,min,max,abs}=Math
const tau=2*PI, sat=(x:number)=>max(0,min(1,x))
const gold=new Color(0xffb123),silver=new Color(0xfff9e1),red=new Color(0xf23714),wine=new Color(0x8f0f22)
const jade=new Color(0x33ffd9),ice=new Color(0xc4ffff),teal=new Color(0x137994)
const spectrum=[red,gold,silver]
const ink=(color:number)=>new MeshBasicMaterial({color,toneMapped:false})
const metal=(color:number)=>new MeshStandardMaterial({color,roughness:.49,metalness:.42,emissive:color,emissiveIntensity:.26})

/** Variable-width, full colour ribbons. One preallocated draw per family,
 * not one material / draw call for each feather, tendril, rune or thread. */
class Strokes {
 private readonly position:BufferAttribute
 private readonly color:BufferAttribute
 private readonly mesh:Mesh<BufferGeometry,MeshBasicMaterial>
 private count=0
 private indices=0
 private readonly index:BufferAttribute
 constructor(parent:Object3D,capacity:number,name:string,order:number){
  const dyn=(n:number,w:number)=>new BufferAttribute(new Float32Array(n*w),w).setUsage(DynamicDrawUsage)
  this.position=dyn(capacity,3);this.color=dyn(capacity,4)
  this.index=new BufferAttribute(new Uint16Array(3*capacity),1).setUsage(DynamicDrawUsage)
  const geo=new BufferGeometry().setAttribute('position',this.position).setAttribute('color',this.color).setIndex(this.index)
  this.mesh=new Mesh(geo,new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide,toneMapped:false,forceSinglePass:true}))
  this.mesh.name=name;this.mesh.frustumCulled=false;this.mesh.renderOrder=order
  parent.add(this.mesh);geo.setDrawRange(0,0)
 }
 pair(first:boolean,x:number,y:number,z:number,dx:number,dy:number,dz:number,c:Color,opacity:number){
  const n=this.count
  this.position.setXYZ(n,x-dx,y-dy,z-dz);this.position.setXYZ(n+1,x+dx,y+dy,z+dz)
  this.color.setXYZW(n,c.r,c.g,c.b,opacity);this.color.setXYZW(n+1,c.r,c.g,c.b,opacity)
  if(!first){
   const i=this.indices
   this.index.setXYZ(i,n-2,n-1,n);this.index.setXYZ(i+3,n-1,n+1,n)
   this.indices+=6
  }
  this.count+=2
 }
 arc(radius:number,width:number,z:number,angle:number,span:number,color:Color,alpha:number,steps=36){
  for(let i=0;i<=steps;i++){
   const a=angle+span*i/steps,c=cos(a),s=sin(a)
   this.pair(!i,radius*c,radius*s,z,width*c,width*s,0,color,alpha)
  }
 }
 end(){
  this.mesh.geometry.setDrawRange(0,this.indices)
  for(const a of [this.position,this.color,this.index]){
   a.clearUpdateRanges();a.addUpdateRange(0,a===this.index?this.indices:this.count*a.itemSize);a.needsUpdate=true
  }
  this.indices=0;this.count=0
 }
}

/** Only ThreeFlamesTrial owns these transient effects, including the small
 * closed vessel. It never equips a story item, starts another trial or writes a save. */
export class ThreeFlamesArt {
 readonly bird=new Group()
 readonly target=new Group()
 readonly shield=new Group()
 readonly fan=new Group()
 readonly shot=new Mesh(new SphereGeometry(.11,20,14),ink(0xfff3dc))
 readonly loom=new Group()
 private readonly threads=new Strokes(this.loom,1800,'虚天鼎 · 青丝织网',8)
 private readonly flame=new Strokes(this.bird,4200,'火凤 · 展翼分翎',5)
 private readonly runes=new Strokes(this.shield,2304,'金银红 · 飞篆',6)
 private readonly halo=new Group()
 private readonly sparks=new Strokes(this.halo,1080,'火羽 · 碎盾',10)
 private readonly tripod=new Group()
 private readonly trapped=new Mesh(new SphereGeometry(.097,14,10),ink(0xffffff))
 private readonly reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
 private readonly shotTail=new Strokes(this.shot,256,'来珠 · 尾流',4)
 private readonly plume=new Strokes(this.fan,640,'三焰扇 · 翎羽',3)
 private readonly shotTone=new Color()
 private impactTime=-10
 private impactKind:'bird'|'block'|'break'|'wall'='bird'
 constructor(scene:Object3D){
  scene.add(this.bird,this.target,this.shield,this.loom,this.halo,this.shot)
  this.bird.name='三色火凤';this.target.name='血魔珠 · 练靶';this.shield.name='三色火盾';this.fan.name='三焰扇'
  this.loom.name='虚天鼎 · 二重截珠'
  const redPearl=new Mesh(new SphereGeometry(.202,22,14),ink(0xb41229))
  const corona=new Mesh(new SphereGeometry(.243,22,14),new MeshBasicMaterial({color:0xff4425,transparent:true,opacity:.28,depthWrite:false,toneMapped:false}))
  this.target.add(redPearl,corona)
  for(const s of [-1,1]){
   const ring=new Mesh(new TorusGeometry(.282,.012,5,32),ink(s<0?0xffbd5f:0xff452e))
   ring.rotation.set(.3*s,.52,s*.71);this.target.add(ring)
  }
  // Beak at the measured interception point. The rest of the body trails it.
  const head=new Mesh(new OctahedronGeometry(1,1),ink(0xffd43d))
  head.scale.set(.105,.103,.15);head.position.set(0,.004,.156)
  const breast=new Mesh(new OctahedronGeometry(1,1),ink(0xf57517))
  breast.position.set(0,-.045,.46);breast.scale.set(.157,.151,.276)
  this.bird.add(head,breast)
  const stem=new Mesh(new CylinderGeometry(.018,.014,.245,8),metal(0x9c5424))
  stem.rotation.x=PI/2;this.fan.add(stem)
  for(let i=-5;i<=5;i++){
   const a=i*.149,L=.39-.0033*i*i
   for(let k=0;k<2;k++)for(let j=0;j<=10;j++){
    const t=j/10,r=.062+t*L,w=(k?.006:.035)*Math.pow(max(0,sin(PI*t)),.68)
    this.plume.pair(!j,r*sin(a),.017*cos(a*4)+.02*t*t+.003*k,r*cos(a),w*cos(a),.004*sin(t*PI),-w*sin(a),
      k?(i%3?gold:silver):t<.25?wine:t>.79?gold:red,k?.95:.98)
   }
  }
  this.plume.end()
  const bronze=metal(0x246760),trim=metal(0xc39244)
  const pot=new Mesh(new LatheGeometry([ [.015,.03],[.096,.046],[.146,.111],[.124,.179],[.14,.197],[.08,.228],[0,.23] ].map(([x,y])=>new Vector2(x,y)),24),bronze)
  this.tripod.add(pot)
  for(let i=0;i<3;i++){
   const a=i*tau/3,leg=new Mesh(new CylinderGeometry(.021,.013,.117,6),trim)
   leg.position.set(.095*cos(a),.009,.095*sin(a));this.tripod.add(leg)
   const rim=new Mesh(new TorusGeometry(i===1?.146:.136,.009,6,28),trim)
   rim.rotation.x=PI/2;rim.position.y=[.085,.116,.192][i];this.tripod.add(rim)
  }
  for(const s of [-1,1]){
   const ear=new Mesh(new TorusGeometry(.047,.01,6,16),trim)
   ear.position.set(s*.145,.172,0);this.tripod.add(ear)
  }
  const finial=new Mesh(new OctahedronGeometry(.037,0),trim);finial.position.y=.25;this.tripod.add(finial)
  this.loom.add(this.tripod,this.trapped)
  this.hide()
 }
 hide(){
  this.bird.visible=this.target.visible=this.shield.visible=this.loom.visible=this.fan.visible=this.shot.visible=this.halo.visible=false
  this.trapped.visible=false;this.impactTime=-10
 }
 /** Two independently beating wing layers, a comb and long oscillating rectrices.
  * Wings articulate about the shoulders, not about their individual centres. */
 phoenix(age:number,velocity:Vector3,turn:number){
  const wing=this.flame,wave=age*(this.reduced?6.5:10.4),lift=this.reduced?.52:1
  this.bird.rotation.set(Math.atan2(velocity.y,Math.hypot(velocity.x,velocity.z)),-Math.atan2(velocity.x,-velocity.z),turn,'YXZ')
  this.bird.scale.setScalar(.35+.65*sat(age/.20))
  for(const s of [-1,1]){
   for(let i=0;i<14;i++){
    const u=i/13,beat=.29+lift*.43*sin(wave-.62*u),reach=.31+.78*u
    for(let k=0;k<3;k++)for(let j=0;j<=9;j++){
     const t=j/9,arch=sin(PI*t),length=.36+.48*(1-u)
     const x=.07+reach*(.51+.65*t)+.088*arch
     const y=.08+beat*x+.13*arch+.22*u*t*t+.038*sin(wave-2*t)
     const z=.31+.39*(1-u)+length*t-.24*u*t+.033*i/14
     const width=(k===0?.092:k===1?.051:.012)*Math.pow(max(0,arch),.58)
     wing.pair(!j,s*x,y+.006*k,z+.011*k,s*width*(1-.54*u),-.46*u*width,-width*(.44+u),
      k===0?(u<.22?wine:red):k===1?(t>.75?red:gold):(i%3?gold:silver),k===0?.87:k===1?.95:.99)
    }
   }
   // Curving white-gold leading edges gather into a swept-back crest.
   for(let i=0;i<3;i++)for(let j=0;j<=12;j++){
    const t=j/12,a=wave-.55*t,w=.018*(1-.9*t)
    if(i===0)this.flame.pair(!j,s*(.05+1.14*t),.065+(.31+lift*.43*sin(a))*t+.13*sin(t*PI),.27+.09*t,s*w,w,0,silver,.97)
    else this.flame.pair(!j,s*(.01+.075*i*t),.055+.38*sin(t*1.7)-.06*i*t,.12+(.23+.1*i)*t,w*.7,w,0,i===1?gold:silver,1-t*.5)
   }
  }
  for(let i=-4;i<=4;i++)for(let k=0;k<2;k++)for(let j=0;j<=16;j++){
   const t=j/16,h=abs(i)/4,a=wave*.79-6*t+h*2.2
   const x=i*(.048*t+.068*t*t)+(.20+.15*h)*t*sin(a),y=.03-.27*t+.19*t*cos(a+.62*i)
   const z=.57+(1.51-.67*h)*t+.086*sin(a)*t
   const w=(k?.014:.067)*(1-t**1.33)
   wing.pair(!j,x,y+k*.009,z,w,.37*w,.18*w,k?(i%3?silver:gold):i%2?red:gold,1-.68*t)
  }
  wing.end()
 }
 ward(time:number,age:number){
  const lines=this.runes,t=this.reduced?time*.28:time,raised=sat(age/.10)
  this.shield.scale.setScalar(.45+.55*raised)
  lines.arc(.332,.331,0,0,tau,wine,.21,64)
  for(let i=0;i<3;i++){
   const r=.655-i*.047,a=t*(i%2?-.67:.8)+2.1*i
   lines.arc(r,.023,.002*i,a,tau,spectrum[i],.58,68)
   for(let s=0;s<3;s++)lines.arc(r,.009,.009,a+tau*s/3,1.24,spectrum[(i+1)%3],1,18)
  }
  for(let i=0;i<15;i++){
   const a=i*tau/15-t*.51,c=cos(a),s=sin(a),color=spectrum[(i+1)%3]
   // Alternating fork, hook and dot sigils sit between the two rims.
   for(let j=0;j<5;j++){
    const start=j===0?0:j===4?.038:-.043,finish=j===0?0:j===4?.036:.041
    const y=j===0?.536:.526-j*.027,f=j===0?.39:j===4?.425:y+.019*(i%2?1:-1)
    const dx=j===0||j===4?.01:0,dy=dx?0:.009
    lines.pair(true,y*c-start*s,y*s+start*c,.022,dy*c-dx*s,dy*s+dx*c,0,color,.97)
    lines.pair(false,f*c-finish*s,f*s+finish*c,.022,dy*c-dx*s,dy*s+dx*c,0,color,.97)
   }
   for(let j=0;j<=8;j++){
    const u=j/8,r=.636+u*(.074+.078*sin(3.5*t+3.4*i)),b=a+u*.126,w=(1-u)*.052
    lines.pair(!j,r*cos(b),r*sin(b),-.017,w*s,-w*c,0,u>.63?gold:red,.86-.51*u)
   }
  }
  for(let i=0;i<3;i++)for(let j=0;j<=24;j++){
   const u=j/24,a=i*tau/3+t*.97+u*2.55,r=.033+.329*u,w=.011+.029*sin(u*PI)
   lines.pair(!j,r*cos(a),r*sin(a),.023,w*cos(a),w*sin(a),0,spectrum[i],.88)
  }
  lines.arc(.363,.008,.01,0,tau,gold,.94,45)
  lines.end()
 }
 launch(strong:boolean,aim:Vector3){
  this.shot.material.color.set(strong?0xffffff:0xf8ae51)
  this.shotTone.set(strong?0xafdfff:0xff6e17)
  this.shot.rotation.set(-Math.atan2(aim.y,Math.hypot(aim.x,aim.z)),Math.atan2(aim.x,aim.z),0,'YXZ')
 }
 stream(age:number){
  const tail=this.shotTail
  for(let i=0;i<4;i++)for(let j=0;j<=14;j++){
   const t=j/14,a=i*PI/2+age*7-t*3.2,r=.089*(1-t)+.032*t,w=.023*(1-t)
   tail.pair(!j,r*cos(a),r*sin(a),-t*min(.93,age*5),w*cos(a),w*sin(a),0,i%2?silver:this.shotTone,1-t)
  }
  tail.end()
 }
 /** Before impact the net is tied to the player's stance. After a real
  * crossing, anchor it to the measured contact until the caught bead fades. */
 weave(now:number,age:number,caughtAge:number){
  const net=this.threads,gather=sat(age/.31),caught=caughtAge>=0
  const fade=caught?1-sat((caughtAge-.84)/.4):1
  const scale=(.03+.97*gather)*fade
  this.loom.scale.setScalar(max(.001,scale))
  this.tripod.position.set(-.43,-.33+(caught?.021*sin(45*caughtAge)*Math.exp(-4*caughtAge):0),.05)
  this.trapped.visible=caught
  const tint=caught?1:.51,held=caught?sat(caughtAge/.23):0
  const r=.44+.018*sin(now*6)+.23*held
  for(let k=0;k<2;k++)for(let i=-5;i<=5;i++){
   const s=i/6,reach=Math.sqrt(1-s*s)
   for(let j=0;j<=14;j++){
    const u=j/7-1,a=u*reach,b=s+.038*sin(5.1*a+2.1*now+i),x=k?a:b,y=k?b:a
    const sag=(1-a*a-s*s)*(.035+.072*held),w=(i%2?.006:.009)
    net.pair(!j,x*r,y*r,sag,k?0:w,k?w:0,0,i%2?jade:ice,tint)
   }
  }
  for(let i=0;i<9;i++)for(let j=0;j<=14;j++){
   const u=j/14,a=i*tau/9+now*.26,rise=sin(u*PI),w=.007-.003*u
   net.pair(!j,-.43*(1-u)+u*r*cos(a),-.088*(1-u)+u*r*sin(a)+rise*.09*cos(2*a),.029+rise*.10,w*sin(a),w*cos(a),.003,i%2?ice:jade,.87)
  }
  net.arc(r,.018,.003,0,tau,jade,tint,48);net.arc(r+.018,.012,0,0,tau,teal,.85,48)
  if(caught){
   for(let i=0;i<3;i++)net.arc(.131+.047*i,.015-.003*i,.113,now*3+i*tau/3,4.2,ice,.96,32)
   net.arc(.066,.065,.107,0,tau,silver,1,28)
  }
  net.end()
 }
 impact(now:number,p:Vector3,yaw:number,kind:'bird'|'block'|'break'|'wall'){
  this.halo.visible=true;this.halo.position.copy(p);this.halo.rotation.y=-yaw
  this.impactKind=kind;this.impactTime=now
 }
 updateImpact(now:number){
  const age=now-this.impactTime,broken=this.impactKind==='break',wall=this.impactKind==='wall'
  const t=sat(age/(broken?.72:.52)),opacity=(1-t)*(this.reduced?.68:1)
  this.halo.visible=t<1
  if(!this.halo.visible)return
  const lines=this.sparks
  if(!wall)for(let i=0;i<3;i++){
   const r=(broken?.4:.1)+(.82-i*.13)*(1-(1-t)**3)
   lines.arc(r,.011+.021*(1-t),0,i*tau/3+t*2,broken?1.51:tau,spectrum[i],opacity,42)
  }
  // Ordinary guard collapses inward. A shattered guard flings irregular,
  // disconnected rune arcs outwards; the pearl keeps moving behind them.
  for(let i=0;i<(wall?15:42);i++){
   const a=i*2.39996,u=sin(i*19+.3),d=(.92+.51*u)*t
   const r=broken?.55+d:this.impactKind==='block'?.63*(1-t):.07+d
   const x=r*cos(a),y=r*sin(a)-.38*t*t,z=t*.45*cos(3*a),w=(broken?.055:.028)*(1-t)
   const c=wall?wine:spectrum[i%3]
   lines.pair(true,x,y,z,w*sin(a),-w*cos(a),0,c,opacity)
   lines.pair(false,x+(.077+.089*t)*cos(a),y+(.08+.09*t)*sin(a),z+.02,0,0,0,c,.52*opacity)
   if(broken&&i%3===0)lines.arc(r,.024*(1-t),z,a+t*u,.18,spectrum[(i/3)%3],opacity,5)
  }
  lines.end()
 }
}
