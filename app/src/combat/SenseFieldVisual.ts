import {
 BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group,
 InterleavedBuffer, InterleavedBufferAttribute, Mesh, ShaderMaterial, type Object3D
} from 'three'

export type SenseVisualPhase = 'idle'|'sweep'|'faint'|'focus'|'blocked'|'empty'|'confirmed'
export interface SenseVisualSample {
 /** The observer's feet. The visual never knows any witness's position, identity or distance. */
 origin: Readonly<{x:number;y:number;z:number}>
 /** World yaw, radians. Zero looks toward -Z; positive yaw turns toward +X. */
 yaw: number
 phase: SenseVisualPhase
 /** Only supply an already admitted clue, not a bearing inferred from a screened NPC. */
 bearing?: number
 strength?: number
 focus?: number
 /** Whether the angular impression is current; stale traces are broken brushwork. */
 live?: boolean
 /** Precision is independent of how tightly the player is trying to focus. */
 certainty?: number
 /** Propagation fraction of the current scan, zero outside an active scan. */
 progress?: number
 /** Only the active wavefront of a denied ordinary probe, not a hit distance. */
 solidFront?: number
 realm?: string
 /** Optional sparse, anonymous peripheral returns. */
 echoes?: readonly {bearing:number;strength?:number;live?:boolean}[]
 /** Increment on another cast of the same phase, not on every animation frame. */
 pulse?: number
 /** Optional envelope if the simulation fades a trace before releasing it. */
 opacity?: number
}

const {sin,cos,PI,min,max,abs}=Math
const clamp=(n:number)=>min(1,max(0,n))
const norm=(n:number|undefined,f:number)=>n!==undefined&&Number.isFinite(n)?clamp(n):f
const ease=(n:number)=>{const v=clamp(n);return v*v*(3-2*v)}
const wrap=(angle:number)=>Math.atan2(sin(angle),cos(angle))
// A portrait camera can lose a clue at the far edge of a broad sweep.
// Shorten only our little brush's radius, never turn the admitted bearing.
const fit=(d:number)=>1/(1+.90*max(0,min(PI*.5,abs(d))-.42))
const vertex=/* glsl */`
attribute vec3 brushTangent;
attribute vec4 brush;
varying vec3 pigment;
void main() {
 vec4 p=modelViewMatrix*vec4(position,1.);
 vec3 t=(modelViewMatrix*vec4(brushTangent,0.)).xyz;
 // The projected tangent, not a horizontal quad, keeps a fine line visible
 // on a phone and lets the end of a stroke turn almost directly at the eye.
 vec2 dir=t.xy*(-p.z)+p.xy*t.z;
 vec2 side=dot(dir,dir)>1.e-10?normalize(vec2(-dir.y,dir.x)):vec2(1.,0.);
 float width=brush.y*clamp(-p.z*.157,.65,1.65);
 p.xy+=side*brush.x*width;
 // A signed tint marks the observer-side fold. Never project it over
 // the lens when the following camera is pushed against the character.
 float fade=brush.w<0. ? smoothstep(2.7,4.3,-p.z) : smoothstep(.42,1.5,-p.z);
 pigment=vec3(brush.x,brush.z*fade,abs(brush.w));
 gl_Position=projectionMatrix*p;
}`
const fragment=/* glsl */`
varying vec3 pigment;
void main(){
 float x=pigment.x;
 float honey=clamp(pigment.z,0.,1.);
 float seal=clamp(pigment.z-1.,0.,1.);
 vec3 ink=mix(vec3(.008,.045,.076),vec3(.112,.043,.013),honey);
 vec3 wash=mix(vec3(.032,.40,.43),vec3(.94,.46,.105),honey);
 vec3 silk=mix(vec3(.59,1.33,1.13),vec3(1.53,1.04,.45),honey);
 wash=mix(wash,vec3(.88,.122,.049),seal);
 silk=mix(silk,vec3(1.41,.66,.26),seal);
 // A pale dry-brush spine, shaded under-edge and fine separated hair.
 float a=abs(x+.115);
 float aa=clamp(fwidth(x)*.42,.05,.40);
 float rib=1.-smoothstep(.075,.26+aa,a);
 float hair=(1.-smoothstep(.017,.085+aa*.65,abs(x-.48)))*.42;
 float feather=1.-smoothstep(.57,.96,abs(x));
 vec3 c=mix(ink,wash,1.-smoothstep(.21,.61,abs(x)));
 c=mix(c,silk,clamp(rib+hair,0.,1.));
 gl_FragColor=vec4(c,pigment.y*feather);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`

// A single recyclable ribbon buffer. Each pen lift ends a strip so there
// are no connecting triangles across the screen or between echoes.
// 6 stems × 19 knots + 3 petals × 14 + grain × 3 + 13 motes × 3
// + 3 peripheral returns × 27 = 279 paired samples at most.
const capacity=320, stride=10
class Brush {
 readonly geometry=new BufferGeometry()
 private readonly data=new Float32Array(capacity*2*stride)
 private readonly buffer=new InterleavedBuffer(this.data,stride).setUsage(DynamicDrawUsage)
 private readonly indices=new Uint16Array(capacity*6)
 private readonly index=new BufferAttribute(this.indices,1).setUsage(DynamicDrawUsage)
 private samples=0
 private count=0
 private first=0
 constructor(){
  const g=this.geometry
  g.setAttribute('position',new InterleavedBufferAttribute(this.buffer,3,0))
  g.setAttribute('brushTangent',new InterleavedBufferAttribute(this.buffer,3,3))
  g.setAttribute('brush',new InterleavedBufferAttribute(this.buffer,4,6))
  g.setIndex(this.index);g.setDrawRange(0,0)
 }
 reset(){this.samples=this.count=this.first=0}
 lift(){this.first=this.samples}
 point(x:number,y:number,z:number,width:number,alpha:number,tint:number){
  if(this.samples>=capacity)return
  const k=this.samples++,b=k*2*stride,data=this.data
  for(let s=0;s<=1;s++){
   const i=b+s*stride
   data[i]=x;data[i+1]=y;data[i+2]=z
   data[i+6]=s?1:-1;data[i+7]=width;data[i+8]=alpha;data[i+9]=tint
  }
  if(k===this.first)return
  const prev=b-2*stride,prev2=k-this.first>1?prev-2*stride:prev
  for(let j=0;j<3;j++){
   data[prev+3+j]=data[prev+stride+3+j]=data[b+j]-data[prev2+j]
   data[b+3+j]=data[b+stride+3+j]=data[b+j]-data[prev+j]
  }
  const a=k*2-2,i=this.count,ix=this.indices
  ix[i]=a;ix[i+1]=a+1;ix[i+2]=a+2
  ix[i+3]=a+1;ix[i+4]=a+3;ix[i+5]=a+2;this.count+=6
 }
 flush(){
  this.buffer.clearUpdateRanges();this.buffer.addUpdateRange(0,this.samples*stride*2)
  this.index.clearUpdateRanges();this.index.addUpdateRange(0,this.count)
  this.buffer.needsUpdate=true;this.index.needsUpdate=true
  this.geometry.setDrawRange(0,this.count)
 }
}

/** Subjective feedback for ordinary spiritual awareness. Only an angular
 * impression, on a hand-sized scale near the observer. Not a world marker,
 * visible attack, pressure wave, body outline, or the Ch.673 wind clash. */
export class SenseFieldVisual {
 readonly root=new Group()
 private readonly brush=new Brush()
 private readonly trail=new Mesh(this.brush.geometry,new ShaderMaterial({
  name:'神识 · 凝丝',vertexShader:vertex,fragmentShader:fragment,transparent:true,
  depthTest:true,depthWrite:false,forceSinglePass:true,side:DoubleSide
 }))
 private readonly reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null
 private disposed=false
 private phase:SenseVisualPhase='idle'
 private time=0
 private age=0
 private lastPulse?:number
 private tucked=false
 constructor(parent:Object3D){
  this.root.visible=false;this.root.name='神识 · 回音'
  this.trail.name='凝丝 · 方位回响';this.trail.castShadow=this.trail.receiveShadow=false
  this.trail.frustumCulled=false;this.trail.renderOrder=9
  this.root.add(this.trail);parent.add(this.root)
 }
 clear(){
  this.root.visible=false;this.phase='idle';this.age=this.time=0;this.lastPulse=undefined;this.tucked=false
  this.brush.geometry.setDrawRange(0,0)
 }
 dispose(){
  if(this.disposed)return
  this.clear();this.disposed=true;this.root.removeFromParent()
  this.trail.material.dispose();this.brush.geometry.dispose();this.root.clear()
 }
 tick(dt:number,s:SenseVisualSample){
  if(this.disposed)return
  const {phase,origin,yaw}=s
  if(phase==='idle'&&this.phase==='idle')return
  if(phase==='idle'||!Number.isFinite(dt)||dt<0||!Number.isFinite(origin.x+origin.y+origin.z+yaw)){
   this.clear();return
  }
  // A solid already met before the ink reaches 1.47 is necessarily
  // nearby. Keep that evidence only during the same still, denied cast.
  // Late contacts, a turn, a step or a live reading all use the normal ink.
  const front=s.solidFront,last=this.root.position
  this.tucked=phase==='blocked'&&front!==undefined&&Number.isFinite(front)&&front>0&&(
   front<=1.47||this.tucked&&s.pulse===this.lastPulse&&
   abs(last.x-origin.x)+abs(last.y-origin.y)+abs(last.z-origin.z)+abs(wrap(this.root.rotation.y+yaw))<.0001)
  if(s.pulse!==this.lastPulse)this.time=0
  if(phase!==this.phase||s.pulse!==this.lastPulse)this.age=0
  this.lastPulse=s.pulse;this.phase=phase;this.age+=dt;this.time+=dt
  const still=this.reduced?.matches===true,t=still?0:this.time
  const blocked=phase==='blocked',empty=phase==='empty',won=phase==='confirmed'
  const admitted=(phase==='faint'||phase==='focus')&&Number.isFinite(s.bearing)
  const stale=admitted&&s.live===false,live=admitted&&!stale
  const focus=won?1:empty||blocked?0:norm(s.focus,phase==='focus' ? .86 : 0)
  const strength=norm(s.strength,.57)
  // Narrowing the field is not a success. Only resolution, not a key
  // press or a memory of an earlier observation, can turn the grain gold.
  const clarity=won?1:live&&phase==='focus'?focus*ease((norm(s.certainty,0)-.61)/.31):0
  const opacity=norm(s.opacity,1)*(empty?1-ease((this.age-.20)/.39):won?1-ease((this.age-.29)/.62):1)
  if(opacity<=.001){this.root.visible=false;this.brush.geometry.setDrawRange(0,0);return}
  this.root.position.set(origin.x,origin.y,origin.z);this.root.rotation.y=-yaw
  const heading=admitted?wrap(s.bearing!-yaw):0
  const brush=this.brush;brush.reset()
  const quiet=stale&&phase==='faint'&&norm(s.progress,0)===0
  if(!quiet){
   // The simulation resets its wave to zero immediately on an empty
   // return; let the visible stroke retract from full reach instead.
   const extension=still||empty?1:norm(s.progress,ease(this.time/.33))
   const retract=empty&&!still?ease(this.age/.58):0
   const d=live?heading:0
   const reach=blocked?1.43:won?1.39:(1.10+1.36*extension)*(1-.59*retract)*fit(d)
   const height=1.98+.035*sin(t*2.7)-.18*retract
   const x=sin(d)*reach,z=-cos(d)*reach
   const glow=opacity*(live ? .73+.26*strength : empty ? .53 : blocked ? .81 : .84)
   const strands=s.realm==='元婴'?3:2
   const opening=blocked ? .16 : live||won ? .15-.10*focus : (1.23-.98*focus)*(.63+.37*extension)
   const flare=won&&!still?ease(this.age/.65):0
   // Staggered, open, lifted strokes. The ink starts at the temples and
   // leaves air round the sight line; the two ends never draw a gate.
   for(let i=0;i<strands*2;i++){
    const sign=i%2?1:-1,k=i>>1,main=k===0
    const drift=.078*sin(1.79*t+i*2.5)
    const turn=(blocked ? .21 : .38-.21*focus)*(1-.18*k)+drift
    const start=.02+k*.18+.062*(i%2)
    const end=.98-.10*(i%2)-.09*k+drift*.62
    brush.lift()
    for(let j=0;j<=18;j++){
     const u=j/18,a=start+(end-start)*u
     const bow=sin(PI*a),curved=sin(PI*2*a+.81*k+1.46*t)
     const lateral=sign*(.142*(1-a)+turn*bow+opening*a*(1-.11*k)+flare*a*a*.5)
     const side=lateral+.10*curved*bow
     const yy=1.61+(height-1.61)*a+(.063*k-.043*sign+.073*curved)*bow
     const h=sin(PI*u)*(.73+.27*sin(11*a-t*4.7+i))
     const alpha=ease(min(u*6,(1-u)*4))*glow*(main ? .80 : .49)
     const tail=blocked ? .22*a*a*a*a : 0
     brush.point(x*a+side,yy+.21*tail,z*a+tail+.068*k*bow,
       (.010+.034*h)*(main?1:.73),alpha,.075+clarity*a*.57)
    }
   }
   if(blocked){
    // Only the exercised direction is shown. Two severed ink strokes
    // recoil from an obstruction; no ID, bearing or count is sampled.
    const recoil=still?0:sin(min(PI,this.age*7.3))
    for(let i=0;i<4;i++){
     const sign=i%2?1:-1,row=i>>1,fold=row===1&&this.tucked
     brush.lift()
     for(let j=0;j<=10;j++){
      const u=j/10,w=sin(PI*(.084+u*.916))
      // Turn back the weaker pair inside the observer's own footprint.
      // Both rows still depth-test. The outer pair never moves.
      const bx=fold?sign*(.023+.222*u):sign*(.034+.47*u)-row*.105+.07
      const by=fold?height+.22+.17*bx-.068*u*u+.043*sign:height+.13-.115*row+.17*bx-.12*u*u+.048*sign
      const bz=fold?-.084+.042*u*u+.03*recoil:-1.47+.17*u*u+.09*recoil
      brush.point(bx,by,bz,.013+(.043-.014*row)*w,
        glow*(1-u*u)*(row ? .72 : 1),fold?-1.76:1.76)
     }
    }
   }else if(live||won){
    // A small unfurling leaf and a folded central grain. The basis is
    // tied to the admitted azimuth, never to a world-space target.
    const sx=cos(d),sz=sin(d)
    for(let i=0;i<3;i++){
     const sign=i%2?1:-1,outer=i===2
     brush.lift()
     for(let j=0;j<=13;j++){
      const u=j/13,e=sin(u*PI),v=u-.5
      const side=sign*((.18-.12*focus)+.088*e+(outer ? .12 : 0)+.32*flare)+v*.17
      const yy=height+v*(outer ? .31 : .47)+.065*i+.03*sin(2.5*t+i)
      brush.point(x+sx*side,yy,z+sz*side,.012+e*(outer ? .022 : .039),
        glow*e*(outer ? .54 : .94),outer ? .04 : .10+clarity*.59)
     }
    }
    // Keep a newly admitted grain legible on a dim first return,
    // without brightening the fan, a memory, or the blocked response.
    const a=.80+.20*clarity
    brush.lift()
    brush.point(x-sx*.079*a,height-.126*a,z-sz*.079*a,0,0,.08)
    brush.point(x,height+.058,z,.078*a,live?Math.sqrt(glow):glow,.065+clarity*.935)
    brush.point(x+sx*.074*a,height+.29*a,z+sz*.074*a,0,0,.11+clarity*.75)
   }
   // A few deterministic drifting spindle-shaped slivers, moving back
   // towards their source on an empty or interrupted probe.
   const flecks=still?3:s.realm==='元婴'?13:9
   for(let i=0;i<flecks;i++){
    const sign=i%2?1:-1,seed=i*2.399963
    const u=(i*.618034+.057+t*(.29+.047*(i%4)))%1,e=sin(PI*u)
    const a=blocked||empty?1-u:u
    const side=sign*(.13+opening*a+.41*e*(1-.63*focus))+.127*sin(seed+t*.91)
    const xx=x*a+side,yy=1.56+a*.50+.136*sin(seed+t*1.7)-e*.073,zz=z*a
    const w=.028+.009*cos(seed),dx=sign*.062,dy=.055+.041*sin(seed+1)
    brush.lift()
    brush.point(xx-dx,yy-dy,zz+.07,0,0,0)
    brush.point(xx,yy,zz,w,glow*e,blocked?1.54:i%3 ? .074 : .16+clarity*.82)
    brush.point(xx+dx*.65,yy+dy*.65,zz-.07,0,0,0)
   }
  }
  if(stale)this.trace(heading,opacity*(.49+.48*strength),t,true)
  if(live&&s.echoes)for(let i=0;i<min(3,s.echoes.length);i++){
   const item=s.echoes[i];if(!Number.isFinite(item.bearing))continue
   const dd=wrap(item.bearing-yaw)
   if(abs(wrap(dd-heading))<.16)continue
   const lost=item.live===false,level=norm(item.strength,.55)
   this.trace(dd,opacity*(lost?level:Math.min(.78,Math.sqrt(level)))*(1-focus*.55),t,lost)
  }
  brush.flush();this.root.visible=true
 }
 // Peripheral and remembered impressions never acquire a central grain.
 // A trace stays on its true azimuth, even when the observer turns away.
 private trace(d:number,alpha:number,t:number,stale:boolean){
  // A quiet matched pair near the observer, not a lone fleck that
  // looks like dust or a sparkle attached to the distant screen. The
  // stroke centres straddle the admitted direction; no range is encoded.
  const sx=cos(d),sz=sin(d),r=stale?1.26:1.30*fit(d)
  for(let i=0;i<(stale?3:2);i++){
   this.brush.lift()
   for(let j=0;j<=8;j++){
    const u=j/8,w=sin(PI*u),v=u-.5
    const a=stale?v*.24+(i-1)*.043:(i?1:-1)*(.018+.078*w)+.108*v
    const y=stale?1.95+.18*v+.086*i+.04*sin(t*2.1+i)+.052*w:
     2.102+.336*v+.04*i+.03*sin(t*2.1)
    this.brush.point(sz*r+sx*a,y,-sx*r+sz*a,.014+w*(stale ? .046 : .04),
     w*alpha*(1-.18*i),.09)
   }
  }
 }
}
