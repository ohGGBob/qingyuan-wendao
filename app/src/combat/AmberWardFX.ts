import * as T from 'three'
import type { CharacterSculptor } from '../character/CharacterSculptor'
import type { EmberContact } from './KindlingFX'

const {sin,cos,PI}=Math
const vec=()=>new T.Vector3()
const ease=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b)
const finish=/* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
const metal=/* glsl */`
float stroke(float d,float w){
  float aa=clamp(fwidth(d)*.61,.00052,.061);
  return 1.-smoothstep(max(0.,w-aa),w+aa,abs(d));
}
float raised(float d,float w){return exp(-abs(d)*w);}
vec3 gilt(float k){
  vec3 bronze=mix(vec3(.164,.041,.005),vec3(1.244,.48,.054),smoothstep(.08,.51,k));
  return mix(bronze,vec3(2.37,1.316,.269),smoothstep(.49,.98,k));
}
`
const canopyVert=/* glsl */`
varying vec3 membrane,sight,normalView;
void main(){
  membrane=position;
  normalView=normalMatrix*normal;
  vec4 p=modelViewMatrix*vec4(position,1.);
  sight=-p.xyz;
  gl_Position=projectionMatrix*p;
}
`
const canopyFrag=/* glsl */`
${metal}
varying vec3 membrane,sight,normalView;
uniform float tick,tap,calm;
uniform vec3 origin;
void main(){
  vec3 p=normalize(membrane);
  float facing=clamp(dot(normalize(normalView),normalize(sight)),0.,1.);
  float a=atan(p.z,p.x);
  float y=p.y, t=tick*(1.-.55*calm);
  float turn=a-.071*t-.11*y+.034*sin(2.*y+.66*t);
  float braid=cos(turn*8.);
  float crown=.672+.090*braid;
  float thread=.824+.017*braid;
  float toe=-.359-.034*braid;
  float fold=sin(turn*4.)*sin(turn*4.);
  float keel=abs(cos(turn*4.))-.81+.468*y-.34*y*y;

  // Two chased brass borders, an open centre. Their broken lines travel on
  // the sphere; they never pan like a texture laid over the screen.
  float petal=stroke(y-crown,.0076)+.48*stroke(y-crown+.035,.0038);
  petal+=stroke(y-thread,.0069)+.45*stroke(y-thread-.035,.0024);
  petal+=stroke(y-toe,.009)+.58*stroke(y-toe-.045,.0042);
  float bead=smoothstep(.61,.92,cos(80.*turn))*stroke(y-.789,.0063);
  bead+=smoothstep(.40,.83,cos(48.*turn))*stroke(y+.444,.0097);
  float tendrils=stroke(keel,.0047)*smoothstep(-.35,-.16,y)*(1.-smoothstep(.48,.66,y));
  tendrils*=.15+.44*(1.-facing)+.35*smoothstep(.30,.65,abs(y));
  float scales=smoothstep(.10,.94,cos(8.*turn))*smoothstep(.72,.94,y)*stroke(fold,.036);
  float diamond=abs(sin(4.*turn))*.26+abs(y-.651);
  float jewel=stroke(diamond-.061,.007)+.49*stroke(diamond-.028,.006);
  float etch=clamp(max(max(petal,bead),max(jewel,scales))+tendrils,0.,1.);
  float threadGlow=raised(y-crown,31.)+raised(y-toe,45.)+raised(y-.79,35.);
  float band=smoothstep(.46,.93,y)+.65*(1.-smoothstep(-.45,-.29,y));
  float sweep=.64+.36*cos(4.*turn-y*7.+.55*t);
  float sheen=.5+.5*sin(2.*a+1.48*y+t*.61);
  float edge=1.-facing;
  float rim=pow(edge,3.)+.223*pow(edge,1.04);
  float contour=1.-smoothstep(.05,.185,facing);
  float inside=stroke(facing-.278,.0115)*(.26+.33*sheen);
  float ink=raised(facing-.231,19.);
  float chord=length(p-origin);
  float decay=1.-smoothstep(.038,.602,tap);
  float expansion=1.21*(1.-exp(-tap*4.8));
  float front=stroke(chord-expansion,.014)*decay;
  float echo=stroke(chord-.684*expansion,.009)*.52*decay;
  float breath=raised(chord-expansion,17.)*decay;
  float veins=stroke(sin(chord*27.+turn*5.+sin(y*18.)),.08)*breath;
  float impact=min(1.,front+echo+.56*breath+.61*veins);
  float trim=min(1.,.81*etch+.46*contour+inside);
  float coat=.74*rim+.092*band+.061*threadGlow;
  float coverage=.021+.044*sheen*edge+coat+.67*trim+.61*impact;
  float focus=smoothstep(.59,1.,facing)*(1.-smoothstep(.12,.55,abs(y)));
  coverage*=1.-.38*focus*(1.-impact);
  vec3 ground=mix(vec3(.147,.055,.019),vec3(.514,.231,.042),sweep);
  vec3 color=mix(ground,gilt(.41+.24*sweep+.31*trim),clamp(.46*rim+trim+.29*band,0.,1.));
  color=mix(color,vec3(.113,.031,.005),.69*ink*(1.-trim));
  color=mix(color,gilt(.92+.05*sweep),clamp(contour*.72+impact,0.,1.));
  gl_FragColor=vec4(color,min(.91,coverage));
  ${finish}
}
`
const seamVert=/* glsl */`
varying vec2 address;
void main(){
  address=position.xy;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`
const seamFrag=/* glsl */`
${metal}
varying vec2 address;
uniform float tick,presence,releaseTime,tap;
void main(){
  float distanceToCentre=length(address);
  float a=atan(address.y,address.x)+tick*.055;
  float d=distanceToCentre-1.227;
  float wave=.040*cos(8.*a);
  float n=.46+.54*smoothstep(-.86,.48,sin(a*7.+tick*.82));
  float light=stroke(d,.016)+.46*stroke(d+.123-wave,.011);
  float script=stroke(d+.053,.022)*smoothstep(.24,.68,cos(48.*a));
  float brass=min(1.,light+.91*script);
  float shadow=raised(d+.033,9.)*.52;
  float glow=(.43+.19*exp(-tap*8.))*raised(d,12.);
  float seal=presence*(shadow+.79*brass+glow);
  vec3 color=mix(vec3(.065,.028,.013),gilt(.67+.24*n),min(1.,brass+glow));
  float after=exp(-2.14*releaseTime)*stroke(d+.16*releaseTime,.029);
  after*=(1.-smoothstep(.01,.39,releaseTime))*smoothstep(-.18,.48,sin(4.*a-tick));
  float opacity=max(seal*(.57+.43*n),after*.58);
  gl_FragColor=vec4(color,min(.87,opacity));
  ${finish}
}
`

// Wing-shaped slips gather into an empty hand. This is separate from
// the shell: the complete defensive surface disappears the instant it drops.
const foldVert=/* glsl */`
uniform float releaseTime,calm;
uniform vec3 palm;
varying vec2 f;
varying float fade;
void main(){
  float seed=instanceMatrix[0].x;
  float order=instanceMatrix[0].y;
  float travel=clamp((releaseTime-.061*seed)/.319,0.,1.);
  float u=position.y+.5;
  float v=clamp(travel+(u-.42)*.327,0.,1.);
  float t=v*v*(3.-2.*v);
  float y=mix(-.428,.861,seed)+.107*cos(order*7.);
  float r=sqrt(max(.0,1.-y*y));
  float a=6.2831853*order+1.76*t;
  vec3 p=vec3(cos(a)*r*1.42, y*1.6614, sin(a)*r*1.42);
  p=mix(p,palm,t);
  p.y+=.227*sin(t*3.14159);
  vec4 q=modelViewMatrix*vec4(p,1.);
  q.x+=position.x*.044*sin(u*3.14159);
  q.y+=position.x*.026*sin(u*3.14159)*cos(a);
  gl_Position=projectionMatrix*q;
  f=vec2(position.x*2.,u);
  fade=(1.-smoothstep(.164,.413,releaseTime))*(1.-.53*calm)*(.48+.52*seed);
}
`
const foldFrag=/* glsl */`
${metal}
varying float fade;
varying vec2 f;
void main(){
  float alpha=fade*(1.-smoothstep(.063,1.,abs(f.x)))*sin(f.y*3.14159);
  gl_FragColor=vec4(gilt(.71+.23*f.y),alpha);
  ${finish}
}
`
const driftVert=/* glsl */`
uniform float since,calm;
varying vec2 face;
varying float lift,fade,smoke;
void main(){
  vec3 anchor=instanceMatrix[0].xyz;
  vec3 carry=instanceMatrix[1].xyz;
  float order=instanceMatrix[2].x;
  float turn=instanceMatrix[2].y;
  float age=since-order*.13;
  float u=clamp(age/(.71+.53*order),0.,1.);
  float t=clamp(age,0.,1.32);
  float rise=(1.-exp(-1.65*t));
  float spiral=turn+2.*t*(.7+order);
  vec3 curl=vec3(cos(spiral),.43+.28*sin(1.9*spiral),sin(spiral))*.22;
  vec3 p=anchor+rise*(carry+curl)*(1.-.43*calm);
  p.y-=.58*t*t*order;
  vec4 q=modelViewMatrix*vec4(p,1.);
  float a=turn+t*(3.81+order*2.);
  vec2 direction=vec2(cos(a),sin(a));
  vec2 n=vec2(-direction.y,direction.x);
  float width=.031+.029*cos(a*1.428);
  float size=(1.-u*.73)*(.42+.83*order);
  q.xy+=size*(direction*position.y*.123+n*position.x*width);
  gl_Position=projectionMatrix*q;
  face=position.xy*2.;
  lift=u;
  smoke=order;
  fade=smoothstep(0.,.061,age)*(1.-smoothstep(.291,1.,u))*(1.-.16*calm);
}
`
const driftFrag=/* glsl */`
${metal}
varying vec2 face;
varying float lift,fade,smoke;
void main(){
  float tip=abs(face.x+.19*sin(4.*face.y))*1.29+.64*abs(face.y);
  float alpha=(1.-smoothstep(.39,.986,tip))*fade;
  float d=.49+.21*face.y+.27*smoke;
  vec3 color=mix(gilt(d),vec3(.168,.068,.046),smoothstep(.24,.91,lift+.45*(smoke-.49)));
  gl_FragColor=vec4(color,alpha);
  ${finish}
}
`
const transparent={transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false}
// A quick silhouette, not a second actor. Save only the posed joint envelope
// in one instanced draw, then carry flecks out from that location. Nothing
// here changes the time the NPC vanishes or the time a pickup becomes legal.
const printDuration=.246
const printVert=/* glsl */`
uniform float since,calm;
varying vec2 face;
varying float life,fade,tint;
void main(){
  vec3 pos=instanceMatrix[0].xyz;
  vec3 drift=instanceMatrix[1].xyz;
  float phase=instanceMatrix[2].x;
  float seed=instanceMatrix[2].y;
  float size=instanceMatrix[2].z;
  float dist=length(pos-vec3(0.,.81,0.));
  float start=.015+dist*.123+seed*.048;
  float progress=smoothstep(start-.019,start+.219,since);
  float peeling=max(0.,since-start);
  float swirl=phase+11.*peeling+sin(phase);
  float press=progress*(1.-.57*calm);
  vec3 p=pos+drift*press+.046*press*vec3(cos(swirl),.61,sin(swirl));
  vec4 q=modelViewMatrix*vec4(p,1.);
  vec2 dir=vec2(cos(swirl),sin(swirl));
  vec2 width=vec2(dir.y,-dir.x);
  float s=size*(1.-.45*progress);
  q.xy+=s*(dir*position.y*(.056+.045*press)+width*position.x*.029);
  gl_Position=projectionMatrix*q;
  face=position.xy*2.;
  life=progress;
  tint=seed;
  fade=(1.-progress)*(1.-smoothstep(.131,${printDuration},since));
}
`
const printFrag=/* glsl */`
${metal}
varying float life,fade,tint;
varying vec2 face;
void main(){
  float line=1.-smoothstep(.28,1.,abs(face.x+.21*face.y)+.49*abs(face.y));
  float day=clamp(.47+.41*tint+.20*face.y+.33*life,0.,1.);
  vec3 c=mix(vec3(.072,.027,.013),gilt(day),smoothstep(.13,.79,.61*tint+.84*life+.23*face.y));
  gl_FragColor=vec4(c,line*fade*(.74-.11*tint));
  ${finish}
}
`

class ToastedPrint {
  readonly layer:T.InstancedMesh
  constructor(uniforms:Record<string,T.IUniform>){
    this.layer=new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
      ...transparent,uniforms,vertexShader:printVert,fragmentShader:printFrag
    }),1620)
    this.layer.name='余烬 · 残光'
    this.layer.visible=false;this.layer.frustumCulled=false;this.layer.renderOrder=6
  }
  record(actor:CharacterSculptor,anchor:T.Vector3){
    const {arms,legs,head,neck,chest,waist}=actor.parts
    const a=vec(),b=vec(),axis=vec(),side=vec(),front=vec(),sample=vec(),move=vec(),key=vec()
    const up=vec().set(0,1,0),spare=vec().set(0,0,1)
    const matrix=new T.Matrix4(),scale=actor.root.scale.y
    let index=0
    const span=(n:number,from:T.Bone,to:T.Bone,start:number,end:number,lo=0,hi=0,dz=0)=>{
      from.localToWorld(a.set(0,lo,0)).sub(anchor)
      to.localToWorld(b.set(0,hi,dz)).sub(anchor)
      axis.subVectors(b,a).normalize()
      side.crossVectors(axis,Math.abs(axis.y)>.93?spare:up).normalize()
      front.crossVectors(side,axis).normalize()
      for(let i=0;i<n;i++){
        const j=index++,v=(i+.5)/n,theta=j*2.3999632
        const seed=(j*.75487766)%1,r=(start+(end-start)*v)*(.784+.217*seed)*scale
        const x=cos(theta),z=sin(theta)
        sample.lerpVectors(a,b,v).addScaledVector(side,x*r).addScaledVector(front,z*r)
        const speed=.22+.573*seed
        move.set(x*.251*speed,.23+.316*speed,z*.29*speed)
        key.set(theta,seed,.691+.55*((j*.3819556)%1))
        this.layer.setMatrixAt(j,matrix.makeBasis(sample,move,key))
      }
    }
    span(122,head,head,.081,.131,-.093,.078)
    span(67,head,head,.122,.055,.064,.166,.033)
    span(81,neck,head,.094,.077,-.047,-.063)
    span(323,waist,chest,.152,.213,.012,.451)
    span(367,waist,waist,.167,.243,.019,-.58)
    for(const {arm,elbow,hand} of arms){
      span(83,arm,elbow,.114,.087)
      span(62,elbow,hand,.083,.071,0,-.031)
    }
    for(const {leg,knee,foot} of legs){
      span(58,leg,knee,.087,.077)
      span(78,knee,foot,.083,.064)
      span(37,foot,foot,.058,.046,-.02,-.057,-.134)
    }
    this.layer.count=index;this.layer.instanceMatrix.needsUpdate=true
  }
}

const AmberGlass=(uniforms:Record<string,T.IUniform>)=>new T.Mesh(new T.SphereGeometry(1.42,80,49),new T.ShaderMaterial({
  uniforms,transparent:true,side:T.FrontSide,depthWrite:false,vertexShader:canopyVert,fragmentShader:canopyFrag
}))
/** World-space effects for the duel. Each update consumes a read-only stage;
 * no scene object or hit volume this effect creates gates the dialogue. */
export class AmberWardFX {
  private readonly u={
    tick:{value:0},tap:{value:7},calm:{value:0},presence:{value:0},releaseTime:{value:7},
    origin:{value:vec()},palm:{value:vec()},since:{value:7}
  }
  readonly shell=AmberGlass(this.u)
  private readonly floor=new T.Mesh(new T.PlaneGeometry(3.4,3.4),new T.ShaderMaterial({
    ...transparent,uniforms:this.u,vertexShader:seamVert,fragmentShader:seamFrag,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }))
  private readonly fold=new T.InstancedMesh(new T.PlaneGeometry(1,1,1,18),new T.ShaderMaterial({
    ...transparent,uniforms:this.u,vertexShader:foldVert,fragmentShader:foldFrag
  }),24)
  readonly ash=new T.Group()
  private readonly print=new ToastedPrint(this.u)
  private readonly drift=new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    ...transparent,uniforms:this.u,vertexShader:driftVert,fragmentShader:driftFrag
  }),123)
  private readonly from=vec()
  private readonly axis=vec()
  private readonly recoil:EmberContact={point:vec(),normal:vec(),guarded:false}
  private readonly reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null
  constructor(root:T.Group,private readonly center:T.Vector3){
    const m=new T.Matrix4(),a=vec(),b=vec(),c=vec()
    for(let i=0;i<this.fold.count;i++){
      const order=(i*.618033989)%1,seed=(i*.5341722+.385)%1
      m.makeBasis(a.set(seed,order,1),b.set(0,1,0),c.set(0,0,1))
      this.fold.setMatrixAt(i,m)
    }
    for(let i=0;i<this.drift.count;i++){
      const seed=(i*.618033989+.04)%1,angle=i*2.399963-1.2
      const h=.107+1.119*((i*.232307+.055)%1)
      const side=(.117+.174*(1-h*.76))*(.1+.9*seed)
      a.set(cos(angle)*side,h,sin(angle)*side)
      const f=.15+1.324*seed**2
      b.set(f*cos(angle),.62+.87*sin(i*1.49)**2,f*sin(angle))
      m.makeBasis(a,b,c.set(seed,angle,1))
      this.drift.setMatrixAt(i,m)
    }
    this.shell.name='金光罩';this.shell.scale.y=1.17;this.shell.renderOrder=3
    this.shell.position.copy(center)
    this.floor.position.copy(center);this.floor.position.y+=-.83+.024
    this.floor.rotation.x=-PI*.5;this.floor.renderOrder=2
    this.floor.name='金光罩 · 篆足'
    this.fold.position.copy(center);this.fold.name='金光罩 · 回丝'
    this.fold.renderOrder=6;this.fold.frustumCulled=this.drift.frustumCulled=false
    this.ash.name='余烬';this.ash.position.copy(center);this.ash.position.y-=.83
    this.drift.renderOrder=7;this.ash.add(this.drift,this.print.layer)
    this.shell.visible=this.ash.visible=this.floor.visible=this.fold.visible=false
    root.add(this.shell,this.floor,this.fold,this.ash)
  }
  lower(){this.u.releaseTime.value=0;this.u.tap.value=7}
  /** Map a previously accepted contact to the rendered ellipsoid. The CPU
   * volume is intentionally unchanged, including its slightly wider radius. */
  touch(at:T.Vector3,incoming:T.Vector3,covered:boolean){
    const contact=this.recoil
    contact.guarded=covered
    if(covered){
      this.u.tap.value=0
      const p=this.from.subVectors(at,this.center),v=this.axis.copy(incoming)
      p.y/=1.17;v.y/=1.17
      const a=v.lengthSq(),b=p.dot(v),disc=b*b-a*(p.lengthSq()-1.42**2)
      if(a>1e-8&&disc>=0){
        const back=(-b-Math.sqrt(disc))/a
        if(Math.abs(back)<.95)p.addScaledVector(v,back)
      }
      if(p.lengthSq()<.00001)p.copy(v).negate()
      if(p.lengthSq()<.00001)p.set(0,0,1)
      this.u.origin.value.copy(p).normalize()
      contact.point.copy(this.u.origin.value).multiplyScalar(1.42)
      contact.point.y*=1.17;contact.point.add(this.center)
      contact.normal.copy(this.u.origin.value);contact.normal.y/=1.17;contact.normal.normalize()
    }else{
      contact.point.copy(at)
      contact.normal.copy(incoming).negate().normalize()
      if(contact.normal.lengthSq()<.00001)contact.normal.set(0,1,0)
    }
    return contact
  }
  update(dt:number,time:number,covered:boolean,since:number,drifting:boolean,actor:CharacterSculptor){
    const u=this.u
    u.tick.value=time;u.since.value=since
    u.releaseTime.value+=dt;u.tap.value+=dt
    u.calm.value=this.reduced?.matches?1:0
    u.presence.value=covered?1:0
    this.shell.visible=covered
    if(drifting&&since===0&&!this.ash.visible)this.print.record(actor,this.ash.position)
    this.print.layer.visible=drifting&&since<printDuration
    this.ash.visible=drifting
    this.fold.visible=!covered&&u.releaseTime.value<.411&&!drifting
    this.floor.visible=covered||this.fold.visible
    const q=u.releaseTime.value
    const born=covered?ease(4.99,5.22,q):0
    const tilt=this.shell.visible?1-ease(.02,.478,u.tap.value):0
    const closed=covered?born:1-ease(0,.384,q)
    // Move only the posed arm chain. The standing capsule and both ankles
    // are unchanged as the field unwinds into a single cupped hand.
    const {body,head,chest,arms,neck}=actor.parts
    body.rotation.z=0
    const breath=sin(time*2.26)
    chest.rotation.set(.05*tilt-.024+.009*breath,-.23*closed+.092*tilt,.037*closed)
    neck.rotation.set(-.015,.081*closed,0)
    head.rotation.set(-.026-.034*closed+.014*sin(time*1.7),.111*closed+.088*(1-closed),-.019*closed)
    for(const {s,arm,elbow,hand,fingers} of arms){
      const high=s>0
      arm.rotation.set(high?-.06+.41*closed+.09*tilt:-.28+.14*closed,-s*.18,
        s*(high?.19+.17*closed:.191), 'ZXY')
      elbow.rotation.set(high?.54+1.32*closed+.04*breath:.44+.70*closed,high?.39:.29,
        -s*(high?.30+.66*closed:.29+.274*closed),'ZXY')
      hand.rotation.set(high?-.437:-.19,.20*s,-s*.26)
      fingers.rotation.z=-.28*s+.19*closed
    }
    if(this.fold.visible)arms[1].hand.getWorldPosition(u.palm.value).sub(this.center)
  }
  get turn(){return .63*ease(.026,.484,this.u.releaseTime.value)}
  get sparkAge(){return this.u.tap.value}
}
