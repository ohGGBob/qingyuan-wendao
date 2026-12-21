import {BufferAttribute,BufferGeometry,CanvasTexture,Color,Group,Mesh,Points,ShaderMaterial,SRGBColorSpace,Vector2,Vector3} from 'three'

/** Display-only reactions. Claim only what the pose/phase actually shows. */
export const pressureLabels=['伏地 · 失语','结丹 · 止言','护持 · 退步','同阶 · 未被压制','结丹 · 察觉','灵息回缓','威压抗住'] as const
export type PressureLabel=typeof pressureLabels[number]
export interface PressureMark { at:Vector3; head:number; label?:PressureLabel; level:number; bias?:number }
const cap=6, per=19, dots=cap*per, tau=Math.PI*2
const sat=(v:number)=>Math.min(1,Math.max(0,v))
const finite=(v:Vector3)=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z)
function typeSheet(){
 if(typeof document==='undefined')return undefined
 const c=document.createElement('canvas');c.width=256;c.height=pressureLabels.length*54
 const ctx=c.getContext('2d');if(!ctx)return undefined
 ctx.clearRect(0,0,c.width,c.height)
 ctx.font='600 27px "Microsoft YaHei","Noto Sans CJK SC","PingFang SC",sans-serif'
 ctx.textAlign='center';ctx.textBaseline='middle'
 for(let i=0;i<pressureLabels.length;i++){
  const y=i*54
  const rules=['#e9cda0','#a9d0ca','#a6d6b9','#b4c0c5','#aebec5','#b4bda8','#d6c59b']
  ctx.fillStyle='rgba(12,25,33,.91)';ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(6,y+5,244,44,5);else ctx.rect(6,y+5,244,44);ctx.fill()
  ctx.fillStyle=rules[i];ctx.fillRect(8,y+13,3,28)
  ctx.strokeStyle='rgba(224,225,208,.39)';ctx.lineWidth=1;ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(6.5,y+5.5,243,43,5);else ctx.rect(6.5,y+5.5,243,43);ctx.stroke()
  ctx.fillStyle='#f4efe5';ctx.fillText(pressureLabels[i],129,y+28)
 }
 const texture=new CanvasTexture(c);texture.colorSpace=SRGBColorSpace;return texture
}
const windVert=`
 attribute vec3 grain;
 attribute float weight;
 varying vec3 ink;
 uniform float clock,settle,still;
 void main(){
  float q=grain.x,seed=grain.y,pat=grain.z;
  float t=clock*(1.-still);
  float v=sin(q*2.+seed*5.+t*1.27);
  float r=mix(.19,1.14,sqrt(seed));
  // Plain scuffed stone grit, not tracer lights. Drift meets resistance
  // during the hold and sinks. At rest only the density changes.
  float lean=(.13*.13+v*.076)*(1.-settle)*(1.-still);
  vec3 p=position+vec3(cos(q)*r+lean,.027+(.054+.079*pat)*(1.-settle*.74),sin(q)*r+lean*.34);
  vec4 vtx=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*vtx;
  gl_PointSize=clamp((19.+pat*27.)/max(2.3,-vtx.z),1.6,6.4);
  ink=vec3(weight*(.26+.32*pat),q,pat);
 }
`
const windFrag=`
 uniform vec3 shade;
 varying vec3 ink;
 void main(){
  vec2 p=gl_PointCoord-.5;
  float a=ink.y;
  vec2 s=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
  float alpha=(1.-smoothstep(.18,.50,length(s*vec2(.84,1.60))))*ink.x;
  gl_FragColor=vec4(mix(shade,vec3(.30,.41,.43),ink.z*.60),alpha);
  #include <colorspace_fragment>
 }
`
const badgeVert=`
 attribute vec2 corner;
 attribute vec3 glyph;
 varying vec2 uvBadge;
 varying vec2 style;
 uniform vec2 viewport;
 void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*p;
  uvBadge=corner+.5;
  style=glyph.xy;
  // Similar readable text size without letting a nearby card fill the phone.
  float f=clamp(1.18-.016*abs(p.z),.82,1.09);
  bool narrow=viewport.x<530.;
  vec2 size=vec2(124.,26.)*f*(narrow? .91:1.);
  // Offset the two bowing actors away from the hero's silhouette.
  float x=gl_Position.x/max(gl_Position.w,.001);
  if(abs(x)<1.01){
   float edge=1.-(size.x+12.)/viewport.x;
   x=clamp(x+2.*glyph.z*(narrow?.57:1.)/viewport.x,-edge,edge);
   gl_Position.x=x*gl_Position.w;
  }
  gl_Position.xy+=corner*2.*size/viewport*gl_Position.w;
 }
`
const badgeFrag=`
 uniform sampler2D typeSheet;
 uniform float rows;
 varying vec2 uvBadge;
 varying vec2 style;
 void main(){
  vec4 glyph=texture2D(typeSheet,vec2(uvBadge.x,1.-(style.x+1.-uvBadge.y)/rows));
  float a=glyph.a*style.y;
  if(a<.035)discard;
  gl_FragColor=vec4(glyph.rgb,a);
  #include <colorspace_fragment>
 }
`

/** Small world-space batches. No full-screen tint, shockwave or damage cue. */
export class PressureFieldVisual{
 readonly root=new Group()
 private readonly geom=new BufferGeometry()
 private readonly dustPos=new Float32Array(dots*3)
 private readonly dustWeight=new Float32Array(dots)
 private readonly mat:ShaderMaterial
 private readonly dot:Points
 private readonly badgeGeom=new BufferGeometry()
 private readonly pins=new Float32Array(cap*4*3)
 private readonly glyphs=new Float32Array(cap*4*3)
 private readonly sheet=typeSheet()
 private readonly badge?:Mesh<BufferGeometry,ShaderMaterial>
 private readonly size=new Vector2(1,1)
 private readonly reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null
 private time=0
 constructor(parent:Group){
  const seed=new Float32Array(dots*3)
  for(let i=0;i<dots;i++){
   const j=i%per
   seed.set([j*2.399963229728653+i*.17,((i*53%109)+1)/110,(i*31%113)/113],i*3)
  }
  this.geom.setAttribute('position',new BufferAttribute(this.dustPos,3))
  this.geom.setAttribute('weight',new BufferAttribute(this.dustWeight,1))
  this.geom.setAttribute('grain',new BufferAttribute(seed,3))
  this.mat=new ShaderMaterial({uniforms:{clock:{value:0},settle:{value:0},still:{value:0},shade:{value:new Color(0xbcb194)}},
   transparent:true,depthWrite:false,depthTest:true,toneMapped:false,vertexShader:windVert,fragmentShader:windFrag})
  this.dot=new Points(this.geom,this.mat);this.dot.frustumCulled=false;this.dot.renderOrder=6
  this.dot.name='灵压 · 近地风尘'
  this.root.add(this.dot)
  if(this.sheet){
   const corners=new Float32Array(cap*8),indices:number[]=[]
   for(let i=0;i<cap;i++){
    corners.set([-.5,-.5,.5,-.5,.5,.5,-.5,.5],i*8)
    const a=4*i;indices.push(a,a+1,a+2,a,a+2,a+3)
   }
   this.badgeGeom.setIndex(indices)
    .setAttribute('position',new BufferAttribute(this.pins,3))
    .setAttribute('corner',new BufferAttribute(corners,2))
    .setAttribute('glyph',new BufferAttribute(this.glyphs,3))
   this.badge=new Mesh(this.badgeGeom,new ShaderMaterial({
    vertexShader:badgeVert,fragmentShader:badgeFrag,
    uniforms:{typeSheet:{value:this.sheet},rows:{value:pressureLabels.length},viewport:{value:this.size}},
    // Preserve card contrast in the world's depth-based haze. Discard
    // translucent atlas gutters in the shader; never fill a nearby wall.
    transparent:true,depthTest:true,depthWrite:true,toneMapped:false,
   }))
   this.badge.name='灵压 · 见证反馈'
   this.badge.frustumCulled=false;this.badge.renderOrder=20
   this.badge.onBeforeRender=r=>r.getSize(this.size)
   this.root.add(this.badge)
  }
  this.root.name='灵压 · 实地起伏'
  this.root.visible=false;parent.add(this.root)
 }
 tick(dt:number,feet:Vector3,level:number,marks:readonly PressureMark[]=[]){
  if(!Number.isFinite(level)||level<.012||!finite(feet)){this.clear();return}
  const amount=sat(level),still=!!this.reduced?.matches
  if(Number.isFinite(dt)&&dt>0)this.time+=Math.min(.1,dt)*(1-.91*amount)
  this.root.position.copy(feet)
  this.mat.uniforms.clock.value=this.time
  this.mat.uniforms.still.value=still?1:0
  this.mat.uniforms.settle.value=amount
  this.root.visible=true
  let count=0,badges=0
  const add=(where:Vector3,amount:number,head=0,label?:PressureLabel,bias=0)=>{
   if(count>=cap||!finite(where)||!Number.isFinite(amount+head)||amount<.01)return
   const x=where.x-feet.x,y=where.y-feet.y,z=where.z-feet.z
   // Remote effects stay tied to one subject; residual grains never mark
   // someone who is only in view and who was not selected.
   for(let j=0;j<per;j++){
    const i=count*per+j,k=3*i
    this.dustPos[k]=x;this.dustPos[k+1]=y;this.dustPos[k+2]=z
    this.dustWeight[i]=sat(amount)*(still?.58:.86)
   }
   count++
   if(label&&this.badge){
    const word=pressureLabels.indexOf(label)
    for(let j=0;j<4;j++){
     const i=badges*4+j,k=i*3
     this.pins[k]=x;this.pins[k+1]=y+head;this.pins[k+2]=z
     this.glyphs[k]=word;this.glyphs[k+1]=sat(1.38*amount);this.glyphs[k+2]=bias
    }
    badges++
   }
  }
  add(feet,amount*.87)
  for(const mark of marks)add(mark.at,mark.level,mark.head,mark.label,mark.bias)
  this.geom.setDrawRange(0,count*per)
  this.geom.attributes.position.needsUpdate=this.geom.attributes.weight.needsUpdate=true
  if(this.badge){
   this.badge.visible=badges>0;this.badgeGeom.setDrawRange(0,badges*6)
   this.badgeGeom.attributes.position.needsUpdate=this.badgeGeom.attributes.glyph.needsUpdate=true
  }
 }
 clear(){this.root.visible=false;this.time=0}
 dispose(){
  this.clear();this.root.removeFromParent();this.geom.dispose();this.mat.dispose()
  this.badge?.material.dispose();this.badgeGeom.dispose();this.sheet?.dispose()
 }
}
