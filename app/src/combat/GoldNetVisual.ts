import {
 AdditiveBlending,BufferGeometry,Color,CylinderGeometry,DoubleSide,DynamicDrawUsage,
 Float32BufferAttribute,Group,IcosahedronGeometry,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial,
 Quaternion,Vector3 as V,
} from 'three'
import {Net,type GoldNetCore,type NetHands} from './GoldNetCore'

const tau=2*Math.PI,up=new V(0,1,0)
const gold=0xffc13d,saffron=0xe09428,ivory=0xffec96,blue=0x48caff,ice=0xd8f8ff
const ease=(v:number)=>{v=Math.min(1,Math.max(0,v));return v*v*(3-2*v)}

// Instanced strokes have real width at small viewport sizes. All emitters
// come from the two wrists or the geometry samples used by the rules.
class Strokes{
 readonly mesh:InstancedMesh<BufferGeometry,MeshBasicMaterial>
 private readonly m=new Matrix4()
 private readonly q=new Quaternion()
 private readonly dir=new V()
 private readonly mid=new V()
 private readonly scale=new V()
 private readonly color=new Color()
 constructor(name:string,count:number,opacity:number,light=false,dots=false){
  const material=new MeshBasicMaterial({transparent:true,depthWrite:false,opacity,toneMapped:false})
  if(light)material.blending=AdditiveBlending
  const geo=dots?new IcosahedronGeometry(1,1):new CylinderGeometry(1,1,1,5,1,true)
  this.mesh=new InstancedMesh(geo,material,count)
  const m=this.mesh;m.name=name;m.frustumCulled=false;m.count=0
  m.setColorAt(0,this.color);m.instanceMatrix.setUsage(DynamicDrawUsage);m.instanceColor!.setUsage(DynamicDrawUsage)
 }
 private emit(where:V,c:number){
  const m=this.mesh,i=m.count++
  m.setMatrixAt(i,this.m.compose(where,this.q,this.scale));m.setColorAt(i,this.color.setHex(c))
 }
 line(a:V,b:V,r:number,c:number){
  const d=this.dir.subVectors(b,a).length()
  if(d<.0001)return
  this.q.setFromUnitVectors(up,this.dir.multiplyScalar(1/d))
  this.scale.set(r,d,r);this.emit(this.mid.lerpVectors(a,b,.5),c)
 }
 dot(o:V,r:number,c:number,h=r){
  this.q.identity();this.scale.set(r,h,r);this.emit(o,c)
 }
 finish(){
  const m=this.mesh;m.visible=m.count>0
  if(m.visible){m.instanceMatrix.needsUpdate=true;m.instanceColor!.needsUpdate=true}
 }
 dispose(){this.mesh.removeFromParent();this.mesh.dispose();this.mesh.material.dispose();this.mesh.geometry.dispose()}
}

function sword(){
 const coords:number[]=[],tints:number[]=[]
 const tri=(a:number[],b:number[],c:number[],color:number)=>{
  coords.push(...a,...b,...c)
  const col=new Color(color)
  for(let i=0;i<3;i++)tints.push(col.r,col.g,col.b)
 }
 const tip=[0,1,0],ridge=[0,.08,.045],upper=[0,.78,.045]
 for(const s of [-1,1]){
  const base=[s*.12,.035,0],point=[s*.102,.806,0]
  tri(base,point,tip,0x77e7ff);tri(base,ridge,point,s<0?0x1765be:0x469df5)
  tri(ridge,point,upper,s<0?0x094eaa:0x1876c4);tri(upper,point,tip,0xc8fdff)
  tri(upper,ridge,[s*.018,.36,.052],0xa0fbff)
  tri([s*.035,-.19,0],[s*.035,.05,0],[-s*.035,.05,0],0x244580)
  tri([s*.245,.076,.05],[0,-.025,.05],[0,.06,.05],s<0?0x66d7ff:0xaee6ff)
 }
 const g=new BufferGeometry()
 g.setAttribute('position',new Float32BufferAttribute(coords,3))
 g.setAttribute('color',new Float32BufferAttribute(tints,3))
 const edge=new Mesh(g,new MeshBasicMaterial({vertexColors:true,side:DoubleSide,toneMapped:false}))
 edge.name='蓝剑 · 真实前锋';return edge
}

export class GoldNetVisual{
 readonly root=new Group()
 readonly edge=sword()
 readonly net=new Strokes('金网 · 经纬',448,.82)
 readonly light=new Strokes('电晕',192,.30,true)
 readonly lines=new Strokes('掌弧与锋痕',208,.96)
 readonly gems=new Strokes('蓝影与交点',28,1,false,true)
 private readonly batches=[this.net,this.light,this.lines,this.gems]
 private readonly a=new V()
 private readonly b=new V()
 private readonly start=new V()
 private readonly end=new V()
 private readonly prev=new V()
 private readonly p=new V()
 private readonly axis=new V()
 private readonly basis=new Matrix4()
 private readonly spread=new V()
 private readonly normal=new V()
 private readonly weave=Array.from({length:15*11},()=>new V())
 private time=0
 constructor(private reduced=false){
  this.root.name='双掌金网 · 独立练影'
  this.root.add(this.edge)
  this.batches.forEach((s,i)=>{s.mesh.renderOrder=i+1;this.root.add(s.mesh)})
  this.hide()
 }
 private ring(o:V,r:number,ratio:number,c:number,stroke=.017,progress=1,tilt=0){
  for(let j=0;j<=32*progress;j++){
   const t=tau*j/32+Math.PI/2
   this.p.set(r*Math.cos(t),r*ratio*Math.sin(t),tilt*r*Math.sin(t)).add(o)
   if(j)this.lines.line(this.prev,this.p,stroke,c)
   this.prev.copy(this.p)
  }
 }
 private drawNet(n:GoldNetCore){
  const {center,coverage:k}=n,s=n.shock,p=Net.pitch,marked=3+7+15*6
  const tremor=this.reduced?0:n.phase==='shaken'?.066:.10*s
  const lightened=n.reinforced
  const r=lightened?.014:.0105
  for(let j=-5;j<=5;j++)for(let i=-7;i<=7;i++){
   const id=i+7+(j+5)*15,o=this.weave[id]
   const range=Math.hypot(i-3,j-1)
   const bow=tremor*Math.sin(this.time*29-range*1.19)*Math.min(1,Math.max(0,range-1))
   // Warp only the loose skirt: the loaded intersection and its four
   // neighbours retain their precise collision coordinates.
   const u=i/7,v=(j+5)*.1,free=ease((range-1.41)/2.45)
   const crown=(.24-.76*u*u)*v*v,scallop=(.095*Math.cos(i*2.7)+.06*u*u)*(1-v)**4
   o.set(i*p*(.24+.76*k)*(1+free*(.07-.31*v*v)),
     (j*p+(crown+scallop)*free)*k+(1-k)*2.08+bow,
     (Net.halfZ-.41*u*u*free)*k+bow*.66).add(center)
   // Both through-strands really disappear. The four neighbouring nodes
   // stay on the physical rim, not on a translucent decal over a solid panel.
   if(n.open&&id===marked)continue
   const hem=i===-7||i===7||j===5||j===-5
   if(i>-7&&!(n.open&&id-1===marked))this.net.line(this.weave[id-1],o,Math.abs(j)===5?r*1.8:r,hem?ivory:saffron)
   if(j>-5&&!(n.open&&id-15===marked))this.net.line(this.weave[id-15],o,Math.abs(i)===7?r*1.8:r,hem?ivory:gold)
  }
  // The crown fans out first, followed by a draped hem. Sparse far ribs
  // leave the blue silhouette readable rather than filling the gap with bars.
  for(let i=0;i<15;i+=2){
   this.a.copy(this.weave[150+i])
   for(let j=1;j<=6;j++){
    const t=j/6
    const x=(i-7)/7
    this.b.set((i-7)*p*(.24+.76*k)*(.76-.24*t),2.08+k*(-.24-.76*x*x+.41*Math.sin(tau*.5*t)-.36*t),Net.halfZ*k*(1-2*t)).add(center)
    this.net.line(this.a,this.b,r,saffron);this.a.copy(this.b)
   }
   if(i===0||i===14){
    this.b.y-=k*2.26;this.b.x+=(i===0?-1:1)*.92*k
    this.net.line(this.a,this.b,r*1.25,gold)
    this.net.line(this.b,this.weave[i],r,gold)
   }
  }
  for(let i=0;i<15;i+=2){
   const o=this.weave[i],sign=i<7?-1:1
   this.b.set(sign*.054,-.132-.038*Math.sin(i),.043).multiplyScalar(k).add(o)
   this.net.line(o,this.b,.016,gold)
   this.a.set(-sign*.067,-.17,-.047).multiplyScalar(k).add(this.b)
   this.net.line(this.b,this.a,.009,ivory)
  }
  if(n.contacts&&!n.open)for(let i=0;i<n.contacts;i++){
   const a=n.panel.knot,sign=i===0?-1:1
   this.a.set(-.11,.085*sign,.012).add(a)
   this.b.set(.11,-.085*sign,.012).add(a)
   this.lines.line(this.a,this.b,.022,ice)
  }
  if(n.open){
   const knot=n.panel.knot
   for(let i=0;i<4;i++){
    const a=i*tau/4,x=Math.cos(a),y=Math.sin(a)
    this.a.set(p*x,p*y,.008).add(knot)
    this.b.set(.46*x-.14*y,.46*y+.14*x,.068).add(knot)
    this.lines.line(this.a,this.b,.024,ivory);this.light.line(this.a,this.b,.066,gold)
   }
  }
 }
 private arc(a:V,b:V,r:number,time:number){
  this.prev.copy(a)
  for(let j=1;j<=17;j++){
   const t=j/17,f=Math.sin(Math.PI*t)
   this.p.lerpVectors(a,b,t)
   this.p.x+=.045*f*Math.sin(39*t+time);this.p.y+=f*(.16+.077*Math.sin(32*t-time))
   this.lines.line(this.prev,this.p,r,ivory);this.light.line(this.prev,this.p,r*2.45,gold)
   this.prev.copy(this.p)
  }
 }
 private palms(n:GoldNetCore,h:NetHands){
  for(let i=0;i<2;i++){
   const palm=i?h.right:h.left
   const u=n.phase==='fall'?ease((n.age-.08)/.28):1
   const dest=n.phase==='fall'?this.weave[6*15+(i?11:9)]:n.anchors[i]
   const r=n.reinforced?.026:.012
   this.gems.dot(palm,n.reinforced?.062:.039,ivory)
   if(u>0)this.arc(palm,this.end.lerpVectors(palm,dest,u),r,(this.reduced?0:Math.floor(this.time*20))*.46+i)
   if(n.phase==='feed'){
    this.arc(palm,n.bolts[i],.032,i)
    this.gems.dot(n.bolts[i],.083,ivory)
   }
  }
 }
 private drawBlade(n:GoldNetCore){
  const axis=this.axis.subVectors(n.blade,n.hilt),length=axis.length()
  if(length<.03||n.phase==='gap'&&n.age>.185)return
  const x=this.spread.set(axis.y,-axis.x,0).normalize()
  const y=axis.normalize(),z=this.normal.crossVectors(x,y)
  const w=Math.min(1,length/.68)*(n.phase==='gap'?1-ease(n.age/.185):1)
  this.edge.visible=true;this.edge.position.copy(n.hilt);this.edge.scale.set(w,length,w)
  this.edge.quaternion.setFromRotationMatrix(this.basis.makeBasis(x,y,z))
  this.light.line(n.hilt,n.blade,.154*w,blue)
  if(n.phase==='wave'){
   this.ring(n.wave,.18+.35*ease(n.age/.36),.77,ice,.021)
   this.light.line(n.blade,n.wave,.043,blue)
  }
  if(n.phase==='shaken'){
   this.ring(n.panel.knot,.37,.96,ice,.025,n.elapsedWindow/Net.window)
   this.gems.dot(n.panel.knot,.053,ice)
  }
  if(n.contacts&&n.shock>0&&!n.open){
   for(let i=0;i<6;i++){
    const t=tau*i/6+.27
    this.end.set(.52*Math.cos(t),.51*Math.sin(t),.12).add(n.impact)
    this.lines.line(n.impact,this.end,.024*n.shock,i%2?blue:ivory)
   }
  }
 }
 private drawSpirit(n:GoldNetCore){
  const o=n.spirit
  if(!n.visible){
   if(n.phase==='blink')this.ring(o,.22*(1-ease(n.age/.155)),1,ice,.016)
   else{
    this.gems.dot(n.center,.071,0xaac9c2)
    this.ring(n.center,.21,.96,0xaac9c2,.012)
   }
   return
  }
  const a=n.phase==='gap'?ease((n.age-.42)/.28):0
  const at=this.start.copy(o);at.y+=.078
  this.gems.dot(at,.067,ice,.075)
  at.y-=.108;this.gems.dot(at,.076,0x2987fc,.10)
  for(const sign of [-1,1]){
   this.a.set(sign*.05,.016,.02).add(o)
   this.b.set(sign*(.13-.106*a),-.026+.05*a,.074).add(o)
   this.lines.line(this.a,this.b,.022,blue);this.gems.dot(this.b,.023,ice)
  }
  if(n.phase==='outside')this.ring(o,.68-.40*ease(n.age/.58),.88,blue,.029)
  else if(n.phase!=='gap')this.ring(o,.204,.97,blue,.014)
  this.a.copy(o);this.b.copy(o);this.a.y-=.078;this.b.y+=.08
  this.light.line(this.a,this.b,.144,blue)
 }
 hide(){
  this.root.visible=this.edge.visible=false;this.time=0
  for(const s of this.batches){s.mesh.count=0;s.finish()}
 }
 update(n:GoldNetCore,h:NetHands,dt:number){
  if(n.phase==='idle'||n.phase==='stopped'){this.hide();return}
  this.time+=dt;this.root.visible=true;this.edge.visible=false
  for(const s of this.batches)s.mesh.count=0
  const reveal=n.phase==='outside'?1-ease((n.age-.43)/.41):1
  this.net.mesh.material.opacity=.83*reveal
  if(n.coverage>.001&&reveal>0){
   this.drawNet(n)
   if(n.phase!=='outside')this.palms(n,h)
  }
  if(n.visible&&n.phase!=='outside')this.drawBlade(n)
  this.drawSpirit(n)
  for(const s of this.batches)s.finish()
 }
 dispose(){
  this.hide()
  for(const b of this.batches)b.dispose()
  this.edge.geometry.dispose();this.edge.material.dispose();this.root.removeFromParent()
 }
}
