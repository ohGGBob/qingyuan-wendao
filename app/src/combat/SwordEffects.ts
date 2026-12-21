import { PortraitVolley } from './PortraitVolley'
import { BambooClearance } from './BambooClearance'
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Matrix4,
  Group, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Mesh, MeshBasicMaterial, Object3D, OctahedronGeometry,
  PointLight, ShaderMaterial, SphereGeometry, Vector2, Vector3,
} from 'three'
import type { CombatAction } from './CombatSystem'
import type { BixieContact } from './BixieThunder'
import type { Enemy } from './EnemyManager'
import { BladeTrace } from './BladeTrace'
import { CombatFooting } from './CombatFooting'
import { EdgeGlints } from './EdgeGlints'
import { SwordWardVeil, trialWardVisualEnabled } from './SwordWardVeil'
import type { DaGengFormation } from './DaGengFormation'
import { SwordResonance } from './SwordResonance'
import { DaGengPresentation } from './DaGengPresentation'
import { bambooBlade } from './BambooVolley'
import { flightOrder } from './CombatProfile'
import type { Box3 } from 'three'

const { PI, sin, cos, min, max, abs, sqrt, exp, floor } = Math
const TAU = PI * 2
// Use the simulator's pair schedule, not a separate animation clock.
const leavesAt=new Float64Array(72)
for(let i=0;i<leavesAt.length;i++){
  const {slot,delay}=flightOrder(72,i)
  leavesAt[slot]=delay
}
const silkLife=.20
const up = new Vector3(0,1,0)
const sat = (v:number) => min(1,max(0,v))
const ease = (v:number) => { const x=sat(v); return x*x*(3-2*x) }
type Stroke = (p: Vector3, t: number, index: number) => void
type MarkType = 'leafImpact'|'bankThunder'|'wardImpact'|'swordImpact'|'intercept'|'fizzle'|'thunder'|'counter'|'slash'|'parry'|'fall'|'hit'|'blast'|'cut'|'cast'|'dodge'|'heal'|'deflect'|'hurt'
type Mark = { type:MarkType; age:number; life:number; origin:Vector3; u:Vector3; f:Vector3; stage:number; pin?:Vector3; anchor?:Object3D; specimen?:BixieContact; bamboo?:boolean }
const lifetime: Record<MarkType,number> = {
  leafImpact:.34,bankThunder:.2,wardImpact:.29,swordImpact:.27,intercept:.19,fizzle:.22,
  thunder:.43,counter:.43,slash:.295,parry:.56,fall:.87,hit:.21,blast:.38,cut:.295,cast:.42,dodge:.31,heal:1.85,deflect:.24,hurt:.22
}

// A moving brush. Stroke width is specified in metres. Vertex normals are
// reconstructed for each camera, including the reflected view of the lake.
class StrokeBatch {
  static readonly capacity=6144
  private readonly geo=new BufferGeometry()
  private readonly pos=this.attr('position',3)
  private readonly flow=this.attr('flow',3)
  private readonly marks=this.attr('mark',4)
  private readonly indices=new Uint16Array(6*StrokeBatch.capacity)
  private readonly index=new BufferAttribute(this.indices,1).setUsage(DynamicDrawUsage)
  private readonly tip=new Vector3()
  private readonly mat=new ShaderMaterial({
    depthWrite:false,transparent:true,side:DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec3 flow;
      attribute vec4 mark;
      varying vec4 ink;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 tangent=mat3(modelViewMatrix)*flow;
        vec2 axis=tangent.xy*p.z-tangent.z*p.xy;
        vec2 n=vec2(-axis.y,axis.x)*inversesqrt(max(1.e-11,dot(axis,axis)));
        float scale=max(abs(mark.y),min(.16,-p.z*.00135));
        p.xy+=n*sign(mark.y)*scale;
        ink=vec4(mark.x,sign(mark.y),mark.z,mark.w*smoothstep(.29,1.58,-p.z));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec4 ink;
      void main(){
        float x=ink.x,edge=abs(ink.y),metal=ink.z;
        float swell=.068*sin(38.*x+metal)+.031*sin(74.*x+7.*ink.y);
        float fibre=abs(ink.y+swell);
        float dust=fract(sin(dot(floor(vec2(x*113.,ink.y*47.)),vec2(27.34,74.54)))*14721.19);
        float taper=smoothstep(.0,.11,x)*(1.-smoothstep(.76,1.,x));
        float core=1.-smoothstep(.011,.181+min(.25,fwidth(fibre)*.41),fibre);
        float thread=.59*exp(-67.*abs(fibre-.398))+.36*exp(-41.*abs(fibre-.61+.07*dust));
        vec3 dye=mix(vec3(.014,.66,.48),vec3(.93,.39,.037),clamp(metal,0.,1.));
        dye=mix(dye,vec3(.92,.035,.009),max(0.,metal-1.));
        vec3 dark=mix(vec3(.004,.027,.049),vec3(.083,.015,.002),clamp(metal,0.,1.));
        if(metal<-.5)dye=vec3(.413,.661,.593);
        vec3 col=mix(dark,dye,exp(-3.2*fibre))+thread*dye*1.6;
        col+=core*(metal<-.5?vec3(.452,.46,.49)+.924*dye:vec3(.43)+1.51*dye);
        float cover=1.-smoothstep(.29,1.,edge+.13*dust+.21*(1.-taper));
        gl_FragColor=vec4(col,min(1.,ink.w*sqrt(taper)*cover*(.79+core+thread+.21*dust)));
        if(metal< -1.5){
          // Moving silk uses only accepted trajectory samples. The wider
          // wisps are local to the grip and die as its own blade turns.
          float foil=1.-smoothstep(.066,.18+min(.29,.25*fwidth(edge)),edge);
          float veil=1.-smoothstep(.21,.97,edge);
          float rip=1.-smoothstep(.02,.10,abs(ink.y-.46+.12*x));
          vec3 silk=mix(vec3(.002,.028,.073),vec3(.006,.64,.39),smoothstep(.0,.9,x));
          silk+=vec3(.41,.78,.59)*foil*(.12+.88*x)+vec3(.03,.32,.23)*rip;
          float weight=smoothstep(.0,.48,x)*(1.-smoothstep(.88,1.,x));
          gl_FragColor=vec4(silk,ink.w*veil*sqrt(weight)*min(1.,.77+.53*foil+.18*rip));
          if(metal< -2.5){
            float g=1.-smoothstep(.14,.97,edge);
            float line=1.-smoothstep(.008,.083,abs(edge-.53-.09*sin(x*5.1)));
            vec3 mist=mix(vec3(.0,.044,.085),vec3(.015,.61,.354),x);
            mist+=line*vec3(.13,.36,.27);
            gl_FragColor=vec4(mist,ink.w*sqrt(taper)*g*(g+.22*line));
          }
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  readonly mesh=new Mesh(this.geo,this.mat)
  count=0
  private ni=0
  private sealedCount=0
  private sealedIndices=0

  constructor(parent:Object3D) {
    this.geo.setIndex(this.index)
    this.mesh.name='青元·水墨剑痕'
    this.mesh.visible=this.mesh.frustumCulled=false
    this.mesh.renderOrder=11
    parent.add(this.mesh)
  }
  private attr(key:string,n:number) {
    const a=new BufferAttribute(new Float32Array(2*StrokeBatch.capacity*n),n).setUsage(DynamicDrawUsage)
    this.geo.setAttribute(key,a)
    return a
  }
  begin() { this.count=this.ni=this.sealedCount=this.sealedIndices=0 }
  seal(){this.sealedCount=this.count;this.sealedIndices=this.ni}
  restore(){
    const changed=this.ni!==this.sealedIndices
    this.count=this.sealedCount;this.ni=this.sealedIndices
    return changed
  }
  line(n:number,width:number,alpha:number,gold:number,at:Stroke) {
    if(alpha<.016||n<1||this.count+n+1>StrokeBatch.capacity)return
    const a=this.pos.array,start=this.count,p=this.tip
    for(let i=0;i<=n;i++,this.count++){
      const t=i/n, k=2*this.count, w=width*(.06+.94*sqrt(max(0,sin(PI*t))))
      at(p,t,i)
      this.pos.setXYZ(k,p.x,p.y,p.z)
      this.pos.setXYZ(k+1,p.x,p.y,p.z)
      this.marks.setXYZW(k,t,-w,gold,alpha)
      this.marks.setXYZW(k+1,t,w,gold,alpha)
      if(!i)continue
      this.indices[this.ni++]=k-2;this.indices[this.ni++]=k-1;this.indices[this.ni++]=k
      this.indices[this.ni++]=k;this.indices[this.ni++]=k-1;this.indices[this.ni++]=k+1
    }
    for(let i=start;i<this.count;i++){
      const l=6*max(start,i-1),r=6*min(this.count-1,i+1)
      const x=a[r]-a[l],y=a[r+1]-a[l+1],z=a[r+2]-a[l+2]
      this.flow.setXYZ(i*2,x,y,z);this.flow.setXYZ(i*2+1,x,y,z)
    }
  }
  commit() {
    this.mesh.visible=this.ni>0
    if(!this.ni)return
    this.geo.setDrawRange(0,this.ni)
    for(const a of [this.pos,this.flow,this.marks,this.index]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,a===this.index?this.ni:this.count*2*a.itemSize)
      a.needsUpdate=true
    }
  }
  dispose(){this.mesh.removeFromParent();this.geo.dispose();this.mat.dispose()}
}

function bladeShape() {
  const geo=new BufferGeometry(),v:number[]=[],faces:number[]=[],uv:number[]=[]
  // Tapered bamboo leaves, inlaid guard and pommel in the same geometry.
  const sections=[[-.4,.01],[-.35,.52],[-.29,.22],[-.046,.23],[-.012,1.79],
    [.041,1.24],[.068,.58],[.166,.74],[.91,.51],[1.22,.32],[1.416,.001]]
  for(let i=0;i<sections.length;i++)for(let j=0;j<8;j++){
    const [height,r]=sections[i],a=j*PI/4
    v.push(cos(a)*r*.113,height,sin(a)*r*.049)
    uv.push(cos(a),height)
    if(!i)continue
    const k=i*8+j,next=i*8+(j+1)%8
    faces.push(k-8,next-8,k,k,next-8,next)
  }
  geo.setAttribute('position',new BufferAttribute(new Float32Array(v),3))
  geo.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2))
  geo.setAttribute('arrayAlloy',new InstancedBufferAttribute(new Float32Array(72),1).setUsage(DynamicDrawUsage))
  geo.setIndex(faces)
  return geo
}
function bladeMaterial(light=false){
  // These are solid slivers of jade. Writing their true depth lets the
  // atmospheric pass shade the blade, not a distant peak silhouetted
  // behind it. Only the surrounding lightning and brush stay additive.
  return new ShaderMaterial({
    side:DoubleSide,depthWrite:!light,transparent:true,forceSinglePass:true,
    uniforms:{phase:{value:0},radiance:{value:light?1:0}},
    vertexShader:`
      varying vec2 at;
      varying float strength,alloy;
      attribute float arrayAlloy;
      void main(){
        at=uv;strength=length(instanceMatrix[1].xyz);alloy=arrayAlloy;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float phase,radiance;
      varying vec2 at;
      varying float strength,alloy;
      void main(){
        if(strength<.034)discard;
        float y=at.y,x=abs(at.x);
        if(alloy<-.5){
          // Dark celadon on one face, a luminous bevel on the other.
          // A pair of fine bamboo nodes catches the travelling reflection.
          float drawn=clamp(-alloy-1.,0.,1.);
          float edge=smoothstep(.59,.96,x);
          float ridge=1.-smoothstep(.032,.19,x);
          float groove=1.-smoothstep(.008,.072,abs(x-.41));
          float flash=1.-smoothstep(.0,.29,abs(y+.17-1.81*drawn));
          float vein=x*.052+abs(y-.586);
          float knot=max(1.-smoothstep(.007,.026,vein),1.-smoothstep(.004,.017,x*.046+abs(y-.948)));
          float tip=smoothstep(.50,1.41,y);
          vec3 c=mix(vec3(.001,.018,.032),vec3(.007,.391,.291),smoothstep(-.09,.075,at.x));
          c=mix(c,vec3(.03,.77,.552),tip*(.34+.37*edge));
          c=mix(c,vec3(.59,1.26,.931),edge);
          c+=vec3(.063,.73,.389)*ridge-vec3(.001,.029,.017)*groove;
          c+=vec3(.98,.76,.36)*knot+flash*vec3(.94,.91,.70)*(.34+.66*edge);
          if(x>1.1){
            float inside=x-1.2;
            vec3 gold=mix(vec3(1.21,.65,.113),vec3(.192,.069,.013),smoothstep(.03,.31,inside));
            c=mix(gold,vec3(.009,.513,.291),smoothstep(.35,.89,inside));
            c+=smoothstep(.029,.193,y)*vec3(.67,.53,.28);
          }else if(y<.104){
            float fillet=smoothstep(.63,.82,x)+.29*ridge;
            c=mix(vec3(.12,.047,.008),vec3(1.19,.69,.18),fillet);
            if(y<-.082&&y>-.274){
              c=mix(vec3(.002,.011,.02),vec3(.009,.18,.14),.5+.5*sin(y*163.+at.x*1.56));
            }else if((abs(y-.012)<.037&&x<.39)||(y<-.30&&x<.6)){
              c=vec3(.29,1.16,.81);
            }
          }
          gl_FragColor=vec4(c,smoothstep(.012,.30,strength));
        }else{
        float edge=smoothstep(.58,.94,x),mid=1.-smoothstep(.0,.26,x);
        float joint=1.-smoothstep(.004,.014,abs(fract(y*3.4+.17)-.5)*.29);
        float shine=1.-smoothstep(.0,.16,abs(y-.13-1.18*fract(phase*1.89)));
        vec3 leaf=mix(vec3(.002,.042,.038),vec3(.019,.541,.365),edge);
        leaf+=vec3(.18,.97,.51)*(mid+joint*.38)+vec3(.51,.83,.58)*shine;
        vec3 c=(y<-.29||abs(y)<.064)?vec3(1.49,.58,.077):y<0.?vec3(.009,.083,.062):leaf;
        vec3 auric=mix(vec3(.16,.066,.021),vec3(1.42,.73,.18),edge);
        auric+=vec3(.79,.53,.22)*(mid+joint*.23)+vec3(1.09,.67,.20)*shine;
        c=mix(c,(y<-.29||abs(y)<.064)?vec3(.39,.17,.061):y<0.?vec3(.070,.041,.018):auric,alloy);
        c+=radiance*mix(vec3(.024,.41,.26),vec3(.8,.35,.09),alloy)*(.61+.39*mid);
        float opacity=.94+.06*edge-.18*radiance;
        if(alloy>.5 && radiance>.5){
          // An echo is a reflection, not another metal sword: leave its
          // middle clear and retain a fixed amber cutting edge. All pixels
          // remain inside the original depth-tested, non-writing silhouette.
          float rim=smoothstep(.48,.88,x);
          if(rim<.03)discard;
          c=mix(vec3(.47,.18,.023),vec3(1.46,.88,.27),rim);
          opacity=.13+.57*rim;
        }
        gl_FragColor=vec4(c,opacity*smoothstep(.001,.374-.09*radiance,strength));
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}

const offset=(p:Vector3,o:Vector3,u:Vector3,v:Vector3,x:number,y:number) =>
  p.copy(o).addScaledVector(u,x).addScaledVector(v,y)
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const right=(yaw:number)=>vec(cos(yaw),0,sin(yaw))
const forward=(yaw:number)=>vec(sin(yaw),0,-cos(yaw))

export class SwordEffects {
  readonly root=new Group()
  readonly blades=new InstancedMesh(bladeShape(),bladeMaterial(),72)
  // One extra instanced pass. F and V share an exclusive sword pool. These
  // transient afterimages never become projectiles, anchors or hit boxes.
  readonly lights=new InstancedMesh(bladeShape(),bladeMaterial(true),72)
  private readonly lightOrigin=vec()
  private readonly lightDir=vec()
  private readonly originalBlade=this.blades.geometry
  readonly bambooClearance=new BambooClearance()
  private bamboo?:BufferGeometry
  private get arrayAlloy(){return this.blades.geometry.getAttribute('arrayAlloy') as InstancedBufferAttribute}
  readonly portrait=new PortraitVolley()
  private fanAge=Infinity
  private fanMask=0
  readonly parkedCover=Array<Box3|undefined>(12)
  private lastFanAge=-1
  private readonly fanHeart=vec()
  private readonly still=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  readonly trace=new BladeTrace(this.root)
  readonly footing=new CombatFooting(this.root)
  private readonly glints=new EdgeGlints(this.root)
  private readonly brush=new StrokeBatch(this.root)
  readonly resonance=new SwordResonance()
  private contactBrush?:StrokeBatch
  // A single depth-tested membrane. Clear middle, a dyed grazing edge
  // and a directional ripple only on actual contact. No full-screen wash.
  private readonly membrane=new Mesh(new SphereGeometry(1,36,22),new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{fade:{value:0},impulse:{value:1},sideHit:{value:vec()}},
    vertexShader:`
      varying vec3 N,eye,axis;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;N=normalMatrix*normal;axis=position;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 N,eye,axis;
      uniform float fade,impulse;
      uniform vec3 sideHit;
      void main(){
        float edge=1.-clamp(dot(normalize(N),normalize(eye)),0.,1.);
        float wave=length(axis-sideHit)-1.73*impulse;
        float pulse=(1.-smoothstep(.01,.12,abs(wave)))*(1.-impulse);
        float rim=pow(edge,2.3);
        vec3 c=mix(vec3(.002,.19,.16),vec3(.09,.94,.68),rim)+vec3(.39,.77,.59)*pulse;
        gl_FragColor=vec4(c,fade*(.042+.54*rim+.36*pulse));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  private readonly wardVeil?:SwordWardVeil
  private readonly flash=new PointLight(0x77ffe1,0,5,1.75)
  private readonly temp=new Object3D()
  private readonly basis=new Matrix4()
  private readonly frameX=vec()
  private readonly frameZ=vec()
  private readonly viewPlane=vec()
  private readonly chargeCentre=vec()
  private chargeAmount=0
  private chargeYaw=0
  private readonly marks:Mark[]=[]
  private readonly sparkPool=Array.from({length:360},()=>({
    p:vec(),v:vec(),t:0,time:0,tint:new Color(),size:0,slot:-1,burst:undefined as Mark|undefined,
  }))
  private cursor=0
  private time=0
  private readonly sparks=new InstancedMesh(new OctahedronGeometry(1),new MeshBasicMaterial({
    color:0xffffff,transparent:true,depthWrite:false,blending:AdditiveBlending,
  }),this.sparkPool.length)
  private readonly dir=vec()
  private readonly col=new Color()
  private readonly flask=new Mesh(
    new LatheGeometry([[0,-.17],[.084,-.167],[.124,-.1],[.119,-.038],[.066,.036],[.042,.068],
      [.048,.117],[.041,.125],[.064,.132],[.061,.16],[.041,.163],[.027,.132],[.021,.038],[0,.017]].map(([x,y])=>new Vector2(x,y)),32),
    new ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`varying vec3 v; varying vec3 n; varying vec2 st;
        void main(){vec4 q=modelViewMatrix*vec4(position,1.);v=-q.xyz;
          n=normalMatrix*normal; st=uv; gl_Position=projectionMatrix*q;}`,
      fragmentShader:`varying vec3 v; varying vec3 n; varying vec2 st;
        void main(){
          float f=clamp(1.-abs(dot(normalize(n),normalize(v))),0.,1.);
          float vein=abs(st.y-.214-.053*sin(25.133*st.x));
          vec3 jade=mix(vec3(.005,.13,.062),vec3(.03,1.65,.71),sqrt(f));
          jade+=vec3(.14,.66,.47)*pow(f,4.);
          if(vein<.012||abs(st.y-.616)<.019||abs(st.y-.087)<.014)jade=vec3(2.47,1.17,.17);
          gl_FragColor=vec4(jade,.96);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    })
  )
  constructor(parent:Object3D,polishWard=trialWardVisualEnabled()) {
    if(polishWard)this.wardVeil=new SwordWardVeil(this.root)
    this.blades.name='青竹蜂云剑 · 列剑试演'
    this.lights.name='分化剑光 · 光影不计伤害'
    this.sparks.name='霆尘'
    this.flask.name='掌天瓶 · 聚灵'
    this.root.name='术法'
    this.membrane.name='护体剑盾 · 青幕'
    this.membrane.renderOrder=8;this.membrane.visible=false
    this.root.add(this.blades,this.lights,this.sparks,this.flash,this.flask,this.membrane)
    parent.add(this.root)
    for(const mesh of [this.blades,this.lights,this.sparks]){
      mesh.frustumCulled=mesh.visible=false
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.count=0
    }
    this.blades.renderOrder=9;this.lights.renderOrder=10
    this.sparks.renderOrder=12
    this.sparks.setColorAt(0,this.col)
    this.sparks.instanceColor!.setUsage(DynamicDrawUsage)
    this.flask.renderOrder=10;this.flask.visible=false
  }
  /** Cast and contact reuse the original ink and spark pools, but not
   * the world light or the old floor stamp. The ray, not body yaw, sets
   * the orientation when a moving target is acquired off-axis. */
  bambooBurst(type:'cast'|'thunder',origin:Vector3,ray:Vector3,anchor?:Object3D,specimen?:BixieContact){
    this.burst(type,origin,Math.atan2(ray.x,-ray.z),0,{anchor,specimen})
  }
  burst(type:MarkType,origin:Vector3,yaw:number,stage=0,bamboo?:{anchor?:Object3D;specimen?:BixieContact}) {
    if(this.marks.length>=30)this.marks.shift()
    const u=right(yaw),f=forward(yaw)
    const brushMark:Mark={type,origin:origin.clone(),age:0,life:lifetime[type],u,f,stage}
    if(bamboo)brushMark.bamboo=true
    if(bamboo?.specimen)brushMark.specimen=bamboo.specimen
    if(bamboo?.anchor&&type==='thunder'){
      brushMark.anchor=bamboo.anchor
      brushMark.pin=bamboo.anchor.worldToLocal(origin.clone())
    }
    this.marks.push(brushMark)
    if(type==='wardImpact'&&this.wardVeil)return // all light stays on the struck part of the veil
    if(type==='bankThunder')return // ink only: no point light, spark pool or hit star
    const power={leafImpact:4.7,wardImpact:2.75,swordImpact:1.4,intercept:.32,fizzle:0,thunder:4.88,counter:4.36,parry:5.21,hit:1.83,blast:4.7,slash:3.2,fall:12,cut:.76,cast:5.5,dodge:1.31,heal:3.43,deflect:2.89,hurt:1.37}[type]
    const gold=type==='thunder'||type==='parry'||type==='blast'||type==='fall'||type==='cast'
    if(!bamboo&&power>=this.flash.intensity*.68){
      this.flash.position.copy(origin)
      if(type==='slash'||type==='cast')this.flash.position.addScaledVector(f,1.5)
      this.flash.color.set(type==='hurt'?0xff582e:gold?0xffbf50:0x56ffd1)
      this.flash.intensity=power
    }
    const num={leafImpact:28,wardImpact:14,swordImpact:9,intercept:3,fizzle:0,thunder:31,counter:32,parry:46,hit:27,blast:28,slash:0,fall:83,cut:7,cast:17,dodge:0,heal:22,deflect:16,hurt:11}[type]
    // Copper only conducts. A surviving ward sheds a few sparks; only a
    // fully broken sample receives the outward scatter of a dispersal.
    const motes=bamboo?.specimen==='ordinary'?5:bamboo?.specimen==='resisted'?11:num
    for(let j=0;j<motes;j++){
      const s=this.sparkPool[this.cursor++%this.sparkPool.length],angle=Math.random()*TAU,k=Math.random()
      s.burst=type==='hit'?brushMark:undefined;s.slot=-1
      s.p.copy(origin)
      s.v.set(cos(angle),Math.random()*1.63-.39,sin(angle)).normalize().multiplyScalar((2.16+k*6.9)*sqrt(power/4.5))
      s.time=s.t=.148+Math.random()*.293;s.size=.008+.014*k
      const ember=type==='hit'&&j%3===0||type==='hurt'
      if(type==='hit'||type==='parry'||type==='deflect'){
        // Penetration is through the surface; debris should skim across
        // it, not start life hidden at the centre of the target.
        s.p.addScaledVector(f,type==='parry'?.037:-.28)
        s.v.addScaledVector(u,(j%2?1:-1)*(1.9+k*3.3))
        s.v.addScaledVector(f,-1.2)
        s.p.addScaledVector(s.v,.029)
      }
      s.tint.set(ember?0xff431c:gold?(j%4?0xffaa25:0xffefd2):(j%4?0x65ffcc:0xd5fffc)).multiplyScalar(gold?1.91:1.54)
      if(type==='leafImpact'){
        // Same pool, emission count and RNG budget as the prior contact.
        s.v.multiplyScalar(.83).addScaledVector(f,-1.63)
        s.time=s.t=s.time*.72
        s.size*=.73
        s.tint.set(j%7===0?0xffc578:j%3?0x49f8b2:0xd0fff3).multiplyScalar(1.13)
      }
      if(type==='hit'){
        s.time=s.t=s.time*.68;s.size*=j%4?.49:.81
        s.tint.set(ember?0xf18444:stage===3&&j%2?0xffce72:j%4?0x7ed9bc:0xe2eee9).multiplyScalar(1.06)
      }
      if(type==='heal'){s.v.multiplyScalar(.27);s.v.y+=4.4}
    }
  }
  private arc(o:Vector3,u:Vector3,v:Vector3,x:number,y:number,a:number,span:number,w:number,alpha:number,gold=0,n=26) {
    this.brush.line(n,w,alpha,gold,(p,t)=>offset(p,o,u,v,x*cos(a+span*t),y*sin(a+span*t)))
  }
  private star(o:Vector3,u:Vector3,v:Vector3,r:number,alpha:number,gold=1,a=0) {
    for(let i=0;i<2;i++){
      const t=a+PI*.5*i,k=r*(i?.64:1)
      this.brush.line(6,.043+.022*k,alpha,gold,(p,s)=>offset(p,o,u,v,(2*s-1)*k*cos(t),(2*s-1)*k*sin(t)))
    }
  }
  private fork(o:Vector3,u:Vector3,v:Vector3,a:number,len:number,alpha:number,seed:number,w=.061) {
    const dx=cos(a)*len,dy=sin(a)*len,branch=vec()
    this.brush.line(13,w,alpha,1,(p,t,i)=>{
      const q=.123*sin(i*13.14+seed*7.73)*sin(i*7.38+seed)*sin(PI*t)
      offset(p,o,u,v,dx*t-dy*q,dy*t+dx*q)
      if(i===6)branch.copy(p)
    })
    const da=a+.64*sin(7.02*seed)+.31,d=.46*len
    this.brush.line(7,w*.61,alpha*.81,1,(p,t,i)=>{
      const k=t*d,q=.094*sin(i*14.31+seed)*sin(PI*t)*d
      offset(p,branch,u,v,cos(da)*k-sin(da)*q,sin(da)*k+cos(da)*q)
    })
  }
  begin(dt:number,time:number,feet:Vector3,yaw:number) {
    this.time=time
    this.bambooClearance.begin()
    this.fanAge=Infinity
    this.chargeAmount=0
    this.viewPlane.set(-sin(yaw),0,cos(yaw))
    this.glints.clear()
    this.brush.begin()
    this.blades.count=this.lights.count=0
    this.flask.visible=false;this.membrane.visible=false
    this.membrane.material.uniforms.impulse.value=1
    this.flash.intensity*=exp(-16*dt)
    let n=0
    if(this.sparks.count||this.marks.length)for(const s of this.sparkPool){
      if(s.t<=0)continue
      s.t-=dt
      const q=sat(s.t/s.time),r=s.size*sqrt(q)
      s.v.multiplyScalar(exp(-2.81*dt));s.v.y-=dt*8.86
      this.temp.position.copy(s.p.addScaledVector(s.v,dt))
      this.temp.quaternion.setFromUnitVectors(up,this.dir.copy(s.v).normalize())
      this.temp.scale.set(r,r*(1.41+.69*s.v.length()),r)
      this.temp.updateMatrix()
      s.slot=n
      this.sparks.setMatrixAt(n,this.temp.matrix)
      this.sparks.setColorAt(n++,this.col.copy(s.tint).multiplyScalar(q))
    }
    this.sparks.count=n
    this.blades.material.uniforms.phase.value=this.lights.material.uniforms.phase.value=time
    for(let j=this.marks.length-1;j>=0;j--){
      const e=this.marks[j];e.age+=dt
      if(e.age>=e.life)this.marks.splice(j,1)
      else if(!e.anchor)this.paint(e,e.age/e.life,feet,yaw)
    }
  }
  private paint(e:Mark,t:number,feet:Vector3,yaw:number) {
    const {origin:o,u,f,stage}=e,b=1-t,l=1-b*b
    if(e.type==='heal'){
      const a=ease(t*9)*ease(b*3.5),side=right(yaw),forwardVec=forward(yaw)
      this.flask.visible=true
      this.flask.position.copy(feet).addScaledVector(up,1.26+.35*a+.047*sin(t*13.8)).addScaledVector(side,-.68).addScaledVector(forwardVec,.23)
      this.flask.rotation.set(.2,t*4,.22*cos(t*8))
      this.flask.scale.setScalar(1.29*a)
      for(let i=0;i<3;i++){
        this.brush.line(41,.073,a*(.76+.19*i),0,(p,s)=>{
          const q=i*TAU/3+t*7.53+s*4.91,r=.036+.95*sin(s*2.83)
          offset(p,feet,side,forwardVec,r*cos(q),r*sin(q))
          p.y+=.12+2.27*(1-s)
        })
        const v=feet.clone().addScaledVector(up,.093)
        this.arc(v,side,forwardVec,1.37*a,1.37*a,i*TAU/3-3*t,1.91,.072,a)
      }
      this.star(this.flask.position,side,up,.53*a,.84*a,0,.5*t)
    }else if(e.type==='slash'&&stage>0){
      // Rendered by BladeTrace after the arm/hand IK has been resolved.
      return
    }else if(e.type==='cast'){
      // Give the launch hand its own short recoil, not a second full-sized
      // wave hovering at the actor after the moving one has struck.
      const fade=1-ease(t/.72),expansion=1-(1-t)**3
      if(fade<.013)return
      const pulse=o.clone().addScaledVector(u,.26).addScaledVector(up,.093).addScaledVector(f,.53+expansion)
      this.glints.flare(pulse,.68*fade,1,.35,fade*.81)
      for(const side of [-1,1]){
        this.brush.line(19,.057,fade*.65,1,(p,s)=>{
          const r=(.24+.83*expansion)*s
          offset(p,pulse,u,up,r*side,r*(side*.45+.125*sin(6*s)))
          p.addScaledVector(f,-.59*r)
        })
        this.fork(pulse,u,up,side>0?.25:PI+.35,.42+.62*expansion,fade*.67,side+floor(t*9),.055)
      }
    }else if(e.type==='slash'){
      // Fallback for a caller without a bound rig.
      for(let i=0;i<3;i++){
        this.brush.line(39,i===0?.29:i===1?.053:.035,(i?.77:.97)*ease(b*1.64),0,(p,s)=>{
          const a=(s-.5)*2.67+.74*t-.26
          const reach=2.07*(.81+.281*l+.092*i+.03*sin(11*s))
          offset(p,o,u,f,reach*sin(a),reach*cos(a))
          p.y+=sin(a)*-.78+.097*i+.133*t
        })
      }
    }else if(e.type==='parry'){
      const r=.32+1.24*l
      this.glints.flare(o,1.64*sqrt(b),1,.11+.4*t,.89*b*b)
      for(let j=0;j<6;j++){
        const a=TAU*j/6+.28*t
        this.arc(o,u,up,r,r,a,.935,.073,b*.78,1,13)
        if(t<.52&&j%2===0)this.fork(o,u,up,a+.1,r*1.31,1-t/.52,j+floor(t*8))
      }
      this.star(o,u,up,1.06*b,.87*b*b,1,.176)
    }else if(e.type==='fall'){
      for(let j=0;j<2;j++){
        const k=sat((t-.073*j)/.76),r=(8.2-1.32*j)*k*(2-k)
        if(k<=0)continue
        for(let i=0;i<4;i++)this.arc(o,u,f,r,r,i*PI/2+(j?-1:1)*t,1.61,j?.11:.213,b*1.19,j?0:1)
      }
      for(let i=0;i<8;i++){
        const a=TAU*i/8,d=vec(cos(a),0,sin(a))
        this.brush.line(17,.093,.91*b,i%2,(p,s)=>offset(p,o,d,up,(4.26*l*s+.57*t),2.18*sqrt(b)*sin(PI*s)+1.31*b*s))
        if(t<.7)this.fork(o,d,up,.196,1.72+4.16*l,.9*b,i+floor(t*6),.08)
      }
    }else if(e.type==='dodge'){
      for(const side of [-1,1])this.brush.line(17,.076,b*.79,0,(p,s)=>{
        offset(p,o,u,f,side*(.28+s*.35),s*3.49)
        p.y+=1.14-.84*s+.084*sin(s*5.3)
      })
    }else if(e.type==='hit'){
      // Hit marks require the final animated blade, see pose().
      return
    }else if(e.type==='hurt'||e.type==='deflect'){
      const c=e.type==='deflect'?1:e.type==='hurt'?2:0
      const tilt=stage===3?1.13:stage===2?.14:-.69
      this.glints.flare(o,.84*b,c,tilt,b*b)
      for(let i=0;i<2;i++){
        const d=i===0?1:-1
        this.brush.line(9,.113*b,b,c,(p,s)=>{
          const r=d*(s*(.55+.72*l)+l*.17)
          offset(p,o,u,up,r*cos(tilt),r*sin(tilt))
          p.addScaledVector(f,-.24-.24*sin(PI*s))
        })
      }
    }else if(e.type==='bankThunder'){
      // Here stage is the available radius. The two bent strokes recede
      // towards the caster; their local centre lines stay in the unit ball.
      for(const sign of [-1,1])this.brush.line(12,.078*b,.93*b,1,(p,s)=>{
        const nick=.085*sin(6*PI*s)*sin(PI*s)
        offset(p,o,u,up,sign*stage*(.66*s+nick),stage*(.22*s-.3*l+nick))
        p.addScaledVector(f,stage*(.5-.56*s-.44*l))
      })
    }else if(e.type==='fizzle'||e.type==='intercept'){
      // Empty air unravels. A wall folds the light back on itself. Neither
      // receives the cross, flash or sound used for an actual enemy contact.
      const bank=e.type==='intercept'
      for(let i=-1;i<=1;i+=2)this.brush.line(10,bank?.049:.032,b*(bank?.94:.61),bank?-.78:0,(p,s)=>{
        const d=s*.26+l*.38
        offset(p,o,u,up,i*d*(bank?.92:.5),bank?d*(.52+i*.24)-l*l*.48:d*.9)
        p.addScaledVector(f,-(bank?.68:1.87)*d)
      })
    }else if(e.type==='wardImpact'){
      // Two ripples centered on the side that took the blow. Only receive()
      // can trigger this; raising or expiring a ward cannot imply a counter.
      const shield=this.membrane.material.uniforms
      if(t<shield.impulse.value){
        shield.impulse.value=t
        // The rim travels with the player. Sample its struck side once:
        // dashing past the world-space spark must not imply a blow from behind.
        if(!e.pin)e.pin=o.clone().sub(feet).addScaledVector(up,-1.05).normalize()
        shield.sideHit.value.copy(e.pin)
      }
      if(this.wardVeil)return
      for(const i of [-1,1]){
        const r=.18+.69*l
        this.arc(o,u,up,r,r*1.13,i*PI*.5-.92,1.84,.063*b,.98*b,0,16)
        this.brush.line(14,.078,b,0,(p,s)=>{
          const a=s*2.57-1.28
          offset(p,o,u,up,i*.76*sin(a),i*.46*cos(a))
          p.addScaledVector(f,.08-.61*sin(a)**2+l*.24)
        })
      }
      this.glints.flare(o,1.18*sqrt(b),0,.38,.96*b)
    }else if(e.type==='leafImpact'){
      // A real hit folds into a bamboo rosette. Tangent arcs pick up the
      // incoming heading; no thunder halo or extra light blades on F.
      const rise=ease(t*3.9),k=.72+.54*rise,fade=b*b
      const tilt=(stage%12<6?-1:1)*(.31+.068*(stage%6))
      this.glints.flare(o,1.83*k,0,tilt,fade*.91)
      if(this.still?.matches)return
      for(let side=-1;side<=1;side+=2){
        const a=tilt+(side===1?0:PI),dx=cos(a),dy=sin(a)
        const length=k*(1.27+.13*side)
        for(let j=0;j<3;j++){
          const ink=j===0?-2:j===1?-1:0
          this.brush.line(13,j===0?.158:.056,fade*(j?.84:.96),ink,(p,t)=>{
            const s=length*(.08+.26*rise+t*(.94-.18*j))
            const flap=(j===1?-1:1)*(.15+.28*j)*sin(t*PI*.77)*rise
            offset(p,o,u,up,s*dx-flap*dy,s*dy+flap*dx)
            p.addScaledVector(f,-.098-.28*t*t)
          })
        }
        this.arc(o,u,up,k*.9,k*.66,a+1.24-.54*rise,.99+.32*rise,.062,fade*.72,1,13)
      }
    }else if(e.type==='swordImpact'){
      // Anchored to the swept contact, not the centre of the actor or an
      // estimated target position. Separate marks belong to separate blades.
      const split=stage>0,sign=stage%2?-1:1,a=split?sign*(.82+.081*stage):.48
      const reach=(split?.85:1.06)*(.52+.48*ease(t*4))
      this.glints.flare(o,reach*1.26,0,a,b*b)
      for(const side of [-1,1]){
        const r=reach*(.27+.52*l)
        this.arc(o,u,up,r,r,a+side*PI*.5-.44+t*.61,.88,.048,b*b*.87,0,12)
        this.brush.line(11,.099*b,b,0,(p,s)=>{
          const d=side*reach*(l*.23+.86*s)
          offset(p,o,u,up,d*cos(a),d*sin(a)+.044*sin(PI*s))
          p.addScaledVector(f,-.14-.35*s)
        })
      }
    }else if(e.type==='thunder'){
      this.thunderCrown(e,t)
    }else if(e.type==='counter'){
      // A reflected eye splits its painted rim into four outward arcs.
      // This remains legible against the sun without a full-screen flash.
      for(let i=0;i<4;i++){
        const a=i*PI*.5+.31+t*.82,r=.86+1.37*l
        this.arc(o,u,up,r,r,a,1.18,.162,b*.97,i%2,18)
        this.fork(o,u,up,a+.15,1.94+l*.95,b,i+13,.088)
      }
      this.star(o,u,up,2.81*sqrt(b),b,0,.45)
    }else{
      const bolt=e.type==='blast'
      this.star(o,u,up,(bolt?1.36:.91)*sqrt(b),.91*b,bolt?1:0,stage*.92)
      if(bolt){
        for(let i=0;i<4;i++)this.fork(o,u,up,i*PI/2+.39,1.87-.42*t,b,7*i+floor(t*6))
        this.arc(o,u,up,.5+l,.5+l,1.8*t,5.94,.067,b*.93,1,32)
      }
    }
  }
  private thunderCrown(e:Mark,t:number){
    const {origin:o,u,f}=e,b=1-t,l=1-b*b
    if(e.specimen){
      // A specimen isn't an enemy. The silhouettes come from receive(),
      // so a dry cast, blocked shot or cooldown can never break the veil.
      if(e.specimen==='ordinary'){
        // Two short returns crawl across the copper and gutter out.
        for(const side of [-1,1])this.brush.line(18,.076,.89*b,1,(p,s,i)=>{
          const a=side*(.14+s*2.49),r=(.38+.34*l)*(.96+.07*sin(i*4.31+side))
          offset(p,o,u,up,r*sin(a),r*cos(a))
          p.addScaledVector(f,.21*s)
        })
      }else if(e.specimen==='resisted'){
        // The remaining layer closes back over the point of impact.
        for(const side of [-1,1]){
          const r=.75+.27*sin(PI*t)
          this.arc(o,u,up,r,r*1.15,side*PI*.5-1.31+side*.31*b,2.62,.11,b,1,24)
          this.brush.line(12,.086,.9*b,1,(p,s,i)=>{
            const a=PI*(s-.5)*.91
            offset(p,o,u,up,side*(.26+.58*b+.105*sin(7.73*i))*cos(a),r*sin(a))
            p.addScaledVector(f,-.18*(1-s))
          })
        }
      }else{
        // A dispersed film opens in six widening gaps. Never reuse the
        // intact ring or a live-target stagger star for this event.
        for(let j=0;j<6;j++){
          const theta=j*TAU/6+.33,r=.56+1.18*l
          this.arc(o,u,up,r,r,theta+.36*l,.83-.48*l,.105,b,1,12)
          this.fork(o,u,up,theta,.73+1.22*l,b,j*7.1,.105)
        }
      }
      return
    }
    if(e.bamboo){
      // Equipped Q already supplies its own bolt and postural branches.
      // Keep a short spark at the contact rather than painting a second
      // bright crown over the live guard's entire front silhouette.
      this.star(o,u,up,.46*sqrt(b),.63*b,1,.74)
      return
    }
    // Leave the chest and weapon visible between the filaments. Two
    // diagonal forks commit to the actual hit location, then recede.
    const r=.93+l*.84,k=1-ease((t-.17)/.83)
    for(const side of [-1,1]){
      const a=side>0?.76:PI+.33
      this.fork(o,u,up,a,r*1.54,k,side*3+floor(t*9),.093)
      this.arc(o,u,up,r,r*.83,a+.23,1.77,.102,k*.98,1)
      this.brush.line(26,.085,.91*k,1,(p,s,i)=>{
        const thorn=.085*sin(27*i+side*19+floor(t*7))*sin(PI*s)
        offset(p,o,u,up,side*(.12+.49*s+thorn),1.13-2.33*s)
        p.addScaledVector(f,-.13-.39*sin(PI*s))
      })
    }
    this.star(o,u,up,1.35*sqrt(b),.83*b,1,.74)
  }
  private chargeBamboo=false
  charge(feet:Vector3,yaw:number,t:number,bamboo=false) {
    // Queue energy now, but take the actual focus from the animated
    // weapon after the shoulder and wrist have both reached this frame.
    this.chargeAmount=t;this.chargeYaw=yaw;this.chargeBamboo=bamboo
    this.chargeCentre.copy(feet).addScaledVector(up,1.73)
      .addScaledVector(right(yaw),.58).addScaledVector(forward(yaw),.91)
  }
  private prime(blade:Object3D|null){
    const t=this.chargeAmount,c=this.chargeCentre
    const u=right(this.chargeYaw),f=forward(this.chargeYaw)
    if(blade?.visible)c.set(0,1.147,0).applyMatrix4(blade.matrixWorld)
    const k=ease(t*4)
    if(this.chargeBamboo){
      // A rising spark has already formed up the blade. Show two short
      // angular fibres converging onto the actual animated tip, not the
      // previous full loops that can sweep back across the caster's head.
      this.star(c,u,up,.12+.18*t,.76*t,1,.36+this.time*1.44)
      for(const side of [-1,1])this.brush.line(12,.036+.019*t,k*(.31+.33*t),1,(p,s,i)=>{
        const r=1-s,step=r*Math.sin(i*6.01+side)*.066
        offset(p,c,u,up,side*(.36+.12*t)*r+step,.24*r-.09*sin(s*PI)*side)
        p.addScaledVector(f,.12+.26*r)
      })
      return
    }
    this.star(c,u,up,.24+.26*t,.86*t,1,.36+this.time*1.97)
    for(let i=0;i<3;i++){
      this.brush.line(23,.048+.034*t,k*(.43+.47*t),1,(p,s)=>{
        const r=(1-s)*(.91-.41*t+.103*i),a=i*TAU/3+s*2.32+this.time*5.1
        offset(p,c,u,up,r*cos(a),r*sin(a))
        p.addScaledVector(f,.46*r+.12*r*sin(a))
      })
    }
    // A fork grows from the tip away from the face, leading the cast.
    if(t>.34)this.fork(c,f,up,.09+.11*sin(this.time*8),.76*t,t,floor(this.time*14),.067)
  }
  shield(feet:Vector3,yaw:number,age:number){
    const u=right(yaw),v=feet.clone().addScaledVector(up,1.12).addScaledVector(forward(yaw),.56)
    const k=sat(age/.22)
    for(let i=0;i<2;i++)this.arc(v,u,up,.88-.09*k,.9-.09*k,PI*i+.53*k,2.74,.061,.84-.52*k,1-k)
  }
  swordWard(feet:Vector3,left:number,yaw:number,canCover=true,down=false){
    if(this.wardVeil){
      const u=this.membrane.material.uniforms
      this.wardVeil.update({time:this.time,feet,remaining:left,canCover,down,impulse:u.impulse.value,pin:u.sideHit.value})
      return
    }
    if(left<=0)return
    const c=feet.clone().addScaledVector(up,1.05)
    const age=2.4-left,fade=sat(left/.22),rise=ease(age/.14),size=.79+.21*rise
    this.membrane.position.copy(c)
    this.membrane.scale.set(.8*size,.93*size,.8*size)
    this.membrane.material.uniforms.fade.value=fade
    this.membrane.visible=true
    const horizontal=right(yaw),front=forward(yaw)
    // The closing arcs are an in-world expiry gauge, not extra protection.
    for(const side of [-1,1]){
      const span=PI*sat(left/2.4)
      this.arc(c,horizontal,front,size,size,-PI*.5,side*span,.044,fade*.89,0,29)
      const edge=c.clone().addScaledVector(horizontal,side*sin(span)*size).addScaledVector(front,-cos(span)*size)
      this.glints.flare(edge,.23,0,side*.22,fade*.66)
      if(rise<1)this.arc(c,horizontal,up,size,size*1.1,side*PI*.5-1.31,2.62,.066,(1-rise)*.84,0,22)
    }
    for(let i=0;i<31;i++){
      const y=1-2*(i+.5)/31,a=i*2.399963
      const r=sqrt(1-y*y)
      const d=new Vector3(r*cos(a),1.18*y,r*sin(a))
      const glint=.76+.20*sin(i*1.92+this.time*13)
      this.brush.line(5,.027,fade*.74*glint,0,(p,s)=>{
        p.copy(c).addScaledVector(d,size*(.79+s*(.23+.14*glint)))
      })
    }
    for(const tilt of [0,.88,2.26]){
      const u=new Vector3(cos(tilt),0,sin(tilt))
      this.arc(c,u,up,size*.80,size*.93,this.time*.43+tilt,TAU,.020,.28*fade,0)
    }
  }
  diving(feet:Vector3){
    for(let i=0;i<4;i++)this.brush.line(19,i?.069:.11,.89,i%2,(p,s)=>{
      const a=this.time*6.11+PI*.5*i-s*3.33,r=.18+1.04*s
      p.set(feet.x+r*cos(a),feet.y-.16+(4.32+sin(i*8.43))*s,feet.z+r*sin(a))
    })
  }
  private readonly silkPulse={edge:-1,fraction:0,at:-1}
  private readonly daGengPose=new DaGengPresentation()
  private readonly silkFinish={edge:-1,fraction:0,at:-1}
  private readonly silkRip={edge:-1,fraction:0,at:-1}
  clearSilkContact(){
    this.resonance.clearWeave()
    if(this.contactBrush&&!this.resonance.active)this.contactBrush.mesh.visible=false
    for(const pin of [this.silkPulse,this.silkFinish,this.silkRip]){pin.edge=-1;pin.at=-1}
  }
  silkBreak(edge:number,fraction:number,now:number){
    // One local break accent, never an expanding shield ring.
    const pin=this.silkRip
    if(now-pin.at<silkLife)return
    pin.edge=edge;pin.fraction=fraction;pin.at=now
  }
  silkClose(edge:number,fraction:number,now:number){
    const pin=this.silkFinish
    if(now-pin.at<.36)return
    pin.edge=edge;pin.fraction=fraction;pin.at=now
  }
  silkContact(edge:number,fraction:number,now:number){
    // One local gold accent at a time, even if multiple enemies touch at once.
    const pin=this.silkPulse
    if(now-pin.at<silkLife)return
    pin.edge=edge;pin.fraction=fraction;pin.at=now
  }
  daGeng(field:DaGengFormation,sleeve:Vector3,caster:Vector3,yaw:number){
    // Triple each of the 36 gold silhouettes at the crown; the two
    // reflections collapse onto the real support before the weave can hit.
    const split=field.phase==='laying'?ease((field.age-.15)/.16)*ease((1.28-field.age)/.42):0
    for(const [i,node] of field.blades.entries()){
      const b=this.daGengPose.blade(field,i,sleeve,caster,yaw)
      if(b.size>.001)this.sword(b.position,b.direction,i,b.size*1.17,false,'station')
      if(split>.01&&b.size>.001){
        for(let sign=-1;sign<=1;sign+=2){
          const a=i*TAU/field.blades.length+yaw+sign*.31
          const o=this.lightOrigin.set(sin(a)*sign*1.51,sign*.54+.25*sin(a*3),cos(a)*sign*1.51)
          o.multiplyScalar(split).add(b.position)
          const v=this.lightDir.copy(b.direction).addScaledVector(node.tangent,sign*.37*split).normalize()
          this.sword(o,v,i,b.size*1.17*split,false,'station',undefined,true)
        }
      }
      if(b.flight>.03&&b.position.distanceToSquared(b.trail)>.001){
        this.brush.line(8,.033,.64*b.flight,1,(p,t)=>p.lerpVectors(b.trail,b.position,t))
      }
      if(field.phase!=='laying'||!node.placed||i%3!==0)continue
      // Small divided sight marks, not a damaging ring. Their radius is
      // sampled from the real anchor layout, and they cannot outlive setup.
      const next=field.blades[(i+1)%field.blades.length],y=node.groundY+.044
      this.brush.line(5,.028,.62,1,(p,t)=>{
        p.lerpVectors(node.place,next.place,.12+t*.60)
        p.y=y+(next.groundY-node.groundY)*(.12+t*.60)
      })
    }
    if(field.phase!=='armed')return
    // Thin crossing strands, stronger outer weave. Sweep only the highlight;
    // no strand, gap or endpoint is invented, extended or held after expiry.
    for(const [i,edge] of field.thread.entries()){
      if(!field.visible(i))continue
      const a=field.blades[edge.from].place,b=field.blades[edge.to].place
      const shine=.5+.5*cos(edge.from*2*TAU/field.blades.length-field.coverage*4)
      const outer=i%3===0,alpha=(outer?.54:.24)+.30*shine**4
      this.brush.line(8,outer?.058:.023,alpha,1,(p,s)=>p.copy(a).lerp(b,s))
      const end=this.silkFinish,age=(this.time-end.at)/.36
      if(end.edge===i&&age>=0&&age<1){
        // Four scissoring gold sweeps, rooted at the actual third cut.
        const at=this.dir.lerpVectors(a,b,end.fraction),fade=1-ease((age-.35)/.65)
        const reach=1.96-.70*ease(age)
        for(let j=0;j<4;j++){
          const angle=j*PI*.5+age*1.52
          this.brush.line(16,.18*fade,fade,1,(p,s)=>{
            const t=angle+s*.88,r=reach*(1-s)
            p.set(cos(t)*r,r*((j%2?1:-1)*1.28+.16*sin(t)),sin(t)*r).add(at)
          })
        }
        this.glints.flare(at,1.81*sqrt(fade),1,.94,fade)
      }
      const pin=this.silkPulse
      if(pin.edge!==i)continue
      const t=(this.time-pin.at)/silkLife
      if(t<0||t>=1)continue
      const fade=1-ease((t-.28)/.72),grow=ease(t*2.15)
      const span=(.51+.27*grow)/a.distanceTo(b)
      const lo=max(0,pin.fraction-span),hi=min(1,pin.fraction+span)
      this.brush.line(9,.13*fade,.98*fade,1,(p,s)=>p.lerpVectors(a,b,lo+(hi-lo)*s))
      // A short curl on one side, anchored at the exact contact and
      // depth-tested even when the body obscures the strand itself.
      const at=this.dir.lerpVectors(a,b,pin.fraction),reach=.89+.19*grow
      this.brush.line(8,.23*sqrt(fade),.99*fade,1,(p,s)=>
        offset(p,at,field.blades[edge.from].tangent,up,1.12*reach*sin(1.52*s),1.3*reach*s*(.54+.46*s)))
      this.glints.flare(at,.89*sqrt(fade),1,.82,.98*fade)
    }
    // A hostile orb tears a short span in the gold. Two tiny shreds pull
    // apart along the old support, but never bridge the gap, hide the orb
    // head, fall through a wall, or survive restoration of the real strand.
    const rip=this.silkRip,t=(this.time-rip.at)/silkLife
    if(t<0||t>=1||!field.dispersed(rip.edge))return
    const link=field.thread[rip.edge],a=field.blades[link.from].place,b=field.blades[link.to].place
    const k=ease(t),reach=1.28/a.distanceTo(b)
    for(const side of [-1,1]){
      const span=min(reach,side<0?rip.fraction:1-rip.fraction)
      if(span<.001)continue
      this.brush.line(6,.061-.027*k,.89*(1-k),1,(p,s)=>
        p.lerpVectors(a,b,rip.fraction+side*span*(.12+.64*k+s*(.53-.30*k))))
    }
  }
  private gather(hand:Vector3,yaw:number,t:number,ray?:Vector3,space=.42){
    // Ch. 217: a short, cold light first appears on a fingertip. This
    // anticipation neither casts nor selects a target on its own.
    const v=ray??forward(yaw),u=vec().crossVectors(v,up)
    if(u.lengthSq()<.00001)u.copy(right(yaw));else u.normalize()
    const n=vec().crossVectors(u,v).normalize()
    const draw=ease(t),room=sat(space/.42)
    this.glints.flare(hand,.23+draw*.21,0,.2+t*.51,.78+draw*.18)
    for(const side of [-1,1])this.brush.line(16,.045-.018*draw,.74,0,(p,s)=>{
      const a=side*PI*.5+s*2.3+t*1.7,r=(.066+.17*(1-draw))*room*(1-s)
      offset(p,hand,u,n,r*cos(a),r*sin(a))
      p.addScaledVector(v,.21*room*(1-s))
    })
    const length=min(.33,space)*ease(t/.86)
    if(!ray||length<.016)return
    this.brush.line(9,.061,.78,0,(p,s)=>p.copy(hand).addScaledVector(v,length*s))
    this.brush.line(9,.024,.91,-1,(p,s)=>p.copy(hand).addScaledVector(v,length*s))
  }
  splitRise(feet:Vector3,yaw:number,t:number,shadows:number,mask=15,flare=true){
    const u=right(yaw),v=forward(yaw),out=ease(t/.58),fold=ease((t-.52)/.48)
    const width=shadows===3?.62:1
    // Identical jade blades open as a fan and fold down into the actual
    // launch lanes. Pure anticipation: no projectiles or hits until release.
    for(let i=0;i<=shadows;i++){
      if(!(mask&(1<<i)))continue
      const j=i-shadows*.5,lane=.52*j
      // Do not fan open into another lane blocked by a side wall.
      const spread=flare?(j<0?-1:j>0?1:0)*out*(1-fold):0
      const o=feet.clone().addScaledVector(up,1.35+.17*out*(1-fold))
        .addScaledVector(u,lane*(.4+.6*out)+spread*.43*width)
      const d=v.clone().multiplyScalar(.19+.81*fold)
        .addScaledVector(up,(1-fold)*.87).addScaledVector(u,spread*width*(.34+.32*abs(j))).normalize()
      this.sword(o,d,i,.11+out*.70,false,false,0)
      this.brush.line(16,.034,.77*out*(1-fold),0,(p,s)=>{
        p.copy(o).addScaledVector(d,-.27).addScaledVector(u,-lane*s*1.21)
        p.addScaledVector(v,.16+.33*s);p.y+=.12*s-.21*sin(PI*s)
      })
    }
  }
  swordQi(o:Vector3,v:Vector3,age:number,returning=false,covered=0){
    const length=min(3.55,covered),u=vec().crossVectors(v,up)
    if(u.lengthSq()<.00001)u.set(1,0,0);else u.normalize()
    const n=vec().crossVectors(u,v).normalize()
    this.glints.flare(o,returning?.42:.58,0,returning?-.68:.31,.96)
    if(returning){
      // Twin points stay at the travelling head. The long, curved return
      // is sampled from approved movement in SwordResonance.
      for(const side of [-1,1])this.brush.line(9,.051,.87,-1,(p,s)=>{
        const r=side*.13*sin(PI*s),a=age*6-s*.83
        offset(p,o,u,n,cos(a)*r,sin(a)*r)
        p.addScaledVector(v,-s*min(.36,length))
      })
      return
    }
    // The ray stretches from the finger and only detaches after the
    // leading point has travelled the whole luminous length. Never guess
    // backwards from frame age: the visible tip cannot outrun contact.
    if(length<.001)return
    this.brush.line(16,.108,.86,0,(p,s)=>p.copy(o).addScaledVector(v,-length*s))
    this.brush.line(16,.036,.92,-1,(p,s)=>p.copy(o).addScaledVector(v,-length*s))
    const growth=ease(length/1.4)
    const a=.29+age*3.2
    for(const side of [-1,1])this.brush.line(18,.037,.79,0,(p,s)=>{
      const r=side*.148*sin(PI*s*s)*growth
      offset(p,o,u,n,cos(a)*r,sin(a)*r)
      p.addScaledVector(v,-length*s)
    })
  }
  wave(o:Vector3,v:Vector3,age:number,bamboo=false){
    const u=vec().crossVectors(v,up).normalize()
    if(u.lengthSq()<.01)u.set(1,0,0)
    const normal=vec().crossVectors(u,v).normalize()
    // Grow after separating from the caster. A fully expanded crescent
    // on the first frame would travel backwards through the actor's head.
    const reach=.23+.77*ease((age+.012)/.067)
    const travel=min(1,(age+.009)*19)
    if(bamboo){
      // The separate Bixie ribbon owns the bright spine on the accepted ray.
      // Two uneven forks open behind its live tip; a weaker return on each
      // leaves clear air between the filaments rather than a six-stroke net.
      for(const side of [-1,1]){
        const span=side*(side<0?.74:.97)*reach,tail=travel*(side<0?1.43:1.79)
        const root=vec()
        let joined=false
        this.brush.line(12,.077,.70,1,(p,t,i)=>{
          const notch=sin(i*5.12+side*2.17)*sin(PI*t)
          offset(p,o,u,v,span*(t*t+.111*notch),-tail*t)
          p.addScaledVector(normal,reach*(.32*side*t+.111*notch))
          if(i===6){root.copy(p);joined=true}
        })
        if(!joined)continue // The batch could fit a return but not its parent.
        this.brush.line(7,.041,.47,1,(p,t,i)=>{
          const notch=sin(i*5.81+side)*sin(PI*t)
          offset(p,root,u,normal,span*(.56*t+.071*notch),reach*side*(-.28*t+.056*notch))
          p.addScaledVector(v,-tail*.49*t)
        })
      }
      return
    }
    for(let i=0;i<3;i++){
      this.brush.line(42,i===0?.27:.085,i===2?.76:.97,i===2?0:1,(p,s)=>{
        const a=(s-.5)*(i?2.91:2.57)
        offset(p,o,u,v,(2.56+.112*i)*sin(a)*reach,(2.53*(cos(a)-1)-.35*i)*travel)
        p.addScaledVector(normal,(.75*sin(a)+.083*sin(s*TAU+age*7.6)-.117*i)*reach)
      })
    }
    for(const side of [-1,1]){
      const forkAxis=v.clone().addScaledVector(normal,.43*side).normalize()
      this.fork(o,u,forkAxis,-side*.33+(side<0?PI:0),2.55*reach,.91,6.5*side+floor(age*15),.084)
    }
  }
  formation(center:Vector3,yaw:number,age:number,rad:number){
    const u=right(yaw), f=forward(yaw).addScaledVector(up,.63/2.77)
    const a=ease(age*6)*ease((1.38-age)*2.51)
    for(let i=0;i<6;i++){
      const angle=i*TAU/6+1.36*age
      this.arc(center,u,f,rad,rad,angle,.98,.072,a,1,16)
      this.arc(center,u,f,rad*.92,rad*.92,angle-.16,.88,.046,a*.8,0,15)
      this.brush.line(12,.034,.58*a,1,(p,s)=>{
        const n=angle+2*PI/3
        offset(p,center,u,f,rad*(cos(angle)*(1-s)+cos(n)*s),rad*(sin(angle)*(1-s)+sin(n)*s))
        p.y+=.136*sin(s*PI)
      })
    }
  }
  fan(center:Vector3,yaw:number,age:number,folded=0){
    // A blocked lower member may depart first. Do not spring its five
    // neighbours sideways as soon as the simulator clears that bit.
    if(age<this.lastFanAge)this.fanMask=0
    this.fanAge=this.lastFanAge=age;this.fanMask|=folded
    this.fanHeart.copy(center)
    this.portrait.begin(center,yaw,age,this.bambooClearance,!!this.still?.matches)
    if(this.still?.matches)return
    const u=right(yaw),f=forward(yaw)
    for(let rank=0;rank<6;rank++){
      const first=leavesAt[rank*12]
      const rise=ease((age-rank*.029)/.255)
      const turn=ease((age-first+.18)/.19)
      // A pair of short sweeps only as a rank is drawn or turns. No
      // permanent concentric rings behind the stationary swords.
      const ink=.68*sin(rise*PI)+.85*sin(turn*PI)
      if(ink<.025)continue
      const r=1.40+.71*rank
      const a=.022*sin(age*3.6+rank)+.102*(rank%2-.5)
      for(const s of [-1,1]){
        if(this.fanMask&(1<<(rank*2+(s<0?0:1))))continue
        for(const high of [-1,1]){
          this.brush.line(16,.085,.73*ink,-2,(p,t)=>{
            const w=a+high*(.14+1.04*t)
            const pull=1-(.08+.27*turn+.16*sin(t*PI))/r
            offset(p,center,u,f,s*r*cos(w)*rise*pull,(.23+.228*rank-.19*cos(w))*rise)
            p.y+=(.14+(.48+.319*r)*sin(w)*pull)*rise+.037*sin(age*4.8+rank)
            if(this.portrait.amount){
              const step=2.5+high*(.28+2.22*t)
              this.portrait.guide(p,rank,s,step,rise,pull,age-first-.018*step)
            }
          })
        }
      }
    }
  }
  // The actual cast checks from hand to grip to point, but a turning
  // quillon can project past that line. Fit only the cosmetic mesh to
  // the existing side face. Never query a new collider or move contact.
  private fitGuard(o:Vector3,v:Vector3,w:Box3,size:number,flying:boolean){
    const a=w.min,b=w.max,c=this.fanHeart
    if(o.y<a.y-.16||o.y>b.y+.16)return size
    let gap=Infinity,d=0
    if(o.z>=a.z-.16&&o.z<=b.z+.16){
      if(c.x<a.x&&o.x<=a.x){gap=a.x-o.x;d=v.x}
      else if(c.x>b.x&&o.x>=b.x){gap=o.x-b.x;d=-v.x}
    }
    if(o.x>=a.x-.16&&o.x<=b.x+.16){
      if(c.z<a.z&&o.z<=a.z&&a.z-o.z<gap){gap=a.z-o.z;d=v.z}
      else if(c.z>b.z&&o.z>=b.z&&o.z-b.z<gap){gap=o.z-b.z;d=-v.z}
    }
    if(gap>=size*(flying?1.85:1.45))return size
    // Axial support of the blade, pommel and swept leaves, measured
    // from the same pivot as the instanced draw.
    const s=sqrt(max(0,1-d*d))
    const extent=max(1.416*d,-.40*d,.071*s-.354*d,.32*s+max(.10*d,-.05*d),
      .111*s+max(.09*d,1.25*d))-(flying?1.416*d:0)
    return extent>0?min(size,max(.0001,gap*.998/extent)):size
  }
  sword(o:Vector3,v:Vector3,slot:number,size:number,flying:boolean,squad:boolean|'station'=false,echoAge?:number,light=false) {
    const mesh=light?this.lights:this.blades
    if(mesh.count>=mesh.instanceMatrix.count||size<=.001)return
    // F, V and the lower schools are exclusive. Switch the existing
    // instanced draw only when it is empty; retain both buffers for reuse.
    const leaf=squad===true&&!light&&echoAge==null
    if(!light&&!mesh.count)mesh.geometry=leaf?(this.bamboo??=bambooBlade()):this.originalBlade
    const fromLaunch=leaf&&Number.isFinite(leavesAt[slot])?this.fanAge-leavesAt[slot]:Infinity
    const rank=floor(slot/12),side=slot%12<6?-1:1
    const clear=leaf&&!flying&&Number.isFinite(fromLaunch)&&!this.still?.matches&&
      !(this.fanMask&(1<<floor(slot/6)))
    if(Number.isFinite(fromLaunch)){
      // With the game's minimum step (1/120 s), the leading contact
      // moves 0.55 m on launch. Gather to <=0.51 m at the last held
      // frame, then grow behind the moving tip, not through the target.
      if(clear)size*=1+.12*ease((-fromLaunch-.17)/.12)
      const short=min(size,.36)
      if(flying)size=short+(size-short)*ease(fromLaunch/.077)
      else size-=(size-short)*ease((fromLaunch+.115)/.103)
      const row=floor(slot/6)
      // A turning row can be just clear along the axis while its next
      // same-side neighbour still reports the very same side face.
      const cover=this.parkedCover[row]??this.parkedCover[row^2]
      if(cover)size=this.fitGuard(o,v,cover,size,flying)
    }
    // Flat ground can fold a lower sword while its entire upper fan
    // remains in open air; the room gate rules out intervening walls.
    const upright=leaf&&!flying&&Number.isFinite(fromLaunch)?this.portrait.weight(fromLaunch):0
    if(upright){
      // Do not delay a tiny blade at the material's 0.034 threshold
      // by shrinking it again while the initial draw is still growing.
      const ratio=this.portrait.pose(o,v,rank,slot%6,side,upright)
      size*=1+(ratio-1)*ease((size-.056)/.078)
      o=this.portrait.grip
      v=this.portrait.tangent
    }
    // Keep the assembled fan readable from the chase view. Let the lit side
    // of the blade twist into view; only the released swords spin freely.
    if(squad&&!flying&&this.frameX.crossVectors(v,this.viewPlane).lengthSq()>.00001){
      this.frameX.normalize()
      this.frameZ.crossVectors(this.frameX,v)
      this.temp.quaternion.setFromRotationMatrix(this.basis.makeBasis(this.frameX,v,this.frameZ))
      this.temp.rotateY(.27*sin(slot+this.time*3.62))
      if(clear){
        // Alternate rank tilt while parked only. The half-rank's
        // existing obstruction bit suppresses it, with no extra casts.
        // Outer ranks can brush the floor on the last beats of rising.
        // Give those probes time to settle before adding the small tilt.
        const onset=rank<3?.100+rank*.048:.356+(rank-3)*.036
        const unfold=ease((this.fanAge-onset)/.183)
        const settle=1-ease((fromLaunch+.161)/.14)
        // Lower tips lift into a pair of feathered fans. Only the
        // cosmetic pose changes; positions and release bearings are fixed.
        const rake=.438-.085*(slot%6)+(rank%2?.13:-.13)
        this.temp.rotateZ(side*rake*unfold*settle*(1-upright))
      }
    }else{
      this.temp.quaternion.setFromUnitVectors(up,v)
      this.temp.rotateY(.61*slot+this.time*2.4)
    }
    if(leaf){
      size=this.bambooClearance.fit(o,this.basis.makeRotationFromQuaternion(this.temp.quaternion),
        size,flying,mesh.geometry.getAttribute('position').array)
    }
    // Projectile position is the leading contact, not the grip: no tip
    // continuing an extra blade-length through a target or an obstacle.
    if((echoAge!=null||squad)&&flying)o=o.clone().addScaledVector(v,-size*1.416)
    this.temp.position.copy(o)
    if(squad)this.temp.scale.set(size*1.56,size,size*1.33)
    else this.temp.scale.setScalar(size)
    this.temp.updateMatrix()
    const index=mesh.count++
    mesh.setMatrixAt(index,this.temp.matrix)
    if(light){
      this.lights.geometry.getAttribute('arrayAlloy').setX(index,squad==='station'?1:0)
      return
    }
    if(leaf){
      const draw=ease((fromLaunch+.16)/.18)
      this.arrayAlloy.setX(index,-1-draw)
      // An unsheathing stroke catches the actual steel from guard to
      // tip. Once the rank turns in, keep only the measured flight ribbon.
      if(!flying&&size>=.034&&!this.still?.matches){
        const axis=this.lightDir.setFromMatrixColumn(this.temp.matrix,1)
        const opening=ease((this.fanAge-rank*.029-.08)/.21)
        const gleam=sin(PI*opening)
        const focus=sin(PI*draw)
        const strength=max(.58*gleam,focus)
        if(clear&&opening>.03){
          this.brush.line(9,.35*size,(.52+.22*focus)*opening,-3,(p,t)=>
            p.copy(o).addScaledVector(axis,-.21+1.62*t))
        }
        // A short inward ink tail follows each unblocked grip along
        // the already accepted centre-to-socket line. Not a flight.
        if(clear&&rank>0&&slot%6!==0){
          const alpha=(.51+.32*focus)*(1-draw)*opening
          const tail=this.lightOrigin.copy(o).addScaledVector(axis,-.30)
          this.brush.line(8,.117,alpha,-2,(p,t)=>
            p.lerpVectors(this.fanHeart,tail,1-(1-t)*(.177+.041*(slot%3))))
        }
        if(strength>.045){
          this.brush.line(9,.074*size,strength*.83,-1,(p,t)=>
            p.copy(o).addScaledVector(axis,.065+1.329*t))
          if(slot%3===0&&strength>.47){
            const tip=this.lightOrigin.copy(o).addScaledVector(axis,.08+1.30*(focus>gleam?draw:opening))
            this.glints.flare(tip,.81*size,-1,.18+.21*(slot%5),.74*strength)
          }
        }
      }
      return
    }
    this.arrayAlloy.setX(index,squad==='station'?1:0)
    if(squad==='station')return // Stationary supports do not have the volley’s golden helix.
    if(echoAge!=null){
      // Same profile for every shadow. Avoid golden thunder or a trail
      // extending behind the actor before the projectile has moved.
      const tip=o.clone().addScaledVector(v,size*1.38)
      this.glints.flare(tip,.43*size,0,.28,.91)
      this.brush.line(10,.072*size,.95,0,(p,s)=>p.copy(o).addScaledVector(v,(s*1.46-.08)*size))
      // Resonance now draws only the path actually flown. A backwards
      // projection from the last direction crossed cover when turning.
      return
    }
    const u=vec().crossVectors(v,up)
    if(u.lengthSq()<.00001)u.set(1,0,0);else u.normalize()
    const c=vec().crossVectors(u,v).normalize()
    this.brush.line(14,.053,.85*size,1,(p,t,i)=>{
      const a=t*8.38+slot+this.time*12.8
      const r=size*sin(PI*t)*(.19+.084*sin(i*7.32+slot+floor(this.time*17)))
      offset(p,o,u,c,r*cos(a),r*sin(a))
      p.addScaledVector(v,(1.64*t-.15)*size)
    })
    // The six-flight fan uses its measured route, not a backward extrapolation.
    if(flying&&!squad)this.brush.line(12,.067,.91,1,(p,t)=>{
      offset(p,o,u,v,.091*sin(t*11+slot),-t*2.94)
    })
  }
  private eyeStroke(e:Enemy) {
    const gem=e.globe
    if(!gem?.visible||e.boltAge<0||!e.alive)return false
    const o=gem.position,v=e.boltDir,back=e.reflected,age=e.boltAge
    const len=min(back?5.06:2.65,age*(back?28:10.5))
    if(len<.09||v.lengthSq()<.001)return false
    const u=this.frameX.crossVectors(v,up)
    if(u.lengthSq()<.00001)u.set(1,0,0);else u.normalize()
    const b=this.frameZ.crossVectors(u,v).normalize()
    const rise=ease(len/(back?1.41:.76))
    for(const side of [-1,1]){
      // A hostile ember coils inward. The reflected bolt opens into a
      // two-tined swallowtail. Neither depends on the colour of the core.
      this.brush.line(31,back?.102:.089,.97,back?0:2,(p,t)=>{
        const a=back?.45+1.23*t+.19*sin(age*15):1.33*t*PI-age*2.37
        const r=side*(back?.066+sin(t*2.37)*1.17:.26+.18*sin(t*4.55))*rise
        offset(p,o,u,b,r*cos(a),r*sin(a))
        p.addScaledVector(v,-len*(back?t*(.53+.47*t):t))
      })
      this.brush.line(23,back?.064:.052,.86,back?1:1.6,(p,t)=>{
        const a=back?.65+1.01*t+.19*sin(age*15):1.33*t*PI-age*2.37+.47
        const r=side*(back?.043+.81*sin(t*3.17):.31+.135*sin(t*4.94))*rise
        offset(p,o,u,b,r*cos(a),r*sin(a))
        p.addScaledVector(v,-len*t*.92)
      })
      if(back){
        this.brush.line(21,.123,.94,0,(p,t)=>{
          const a=.31+side*(.21+t*1.89)
          offset(p,o,u,b,.71*sin(a)*rise,.71*cos(a)*rise)
          p.addScaledVector(v,-.31*len*t*t)
        })
      }
    }
    return true
  }
  // Contact is solved once on the first posed frame, never predicted in
  // advance. Hit tests have already run. This only moves the paint and its
  // associated dust from the target's centre onto the visible cut.
  private contact(e:Mark,blade:Object3D|null){
    if(!e.pin){
      const face=e.origin.clone().addScaledVector(e.f,-.28)
      const at=e.pin=face.clone()
      if(blade?.visible){
        const low=this.frameX.set(0,.122,0).applyMatrix4(blade.matrixWorld)
        const axis=this.frameZ.set(0,1.147,0).applyMatrix4(blade.matrixWorld).sub(low)
        const k=sat(this.dir.subVectors(face,low).dot(axis)/max(.00001,axis.lengthSq()))
        const point=low.addScaledVector(axis,max(.15,k))
        // A distant or incidental target keeps its own surface contact:
        // never draw a remote slash across the space between actors.
        if(point.distanceToSquared(face)<.74*.74){
          at.copy(point)
          this.flash.position.copy(at).addScaledVector(e.f,-.107)
        }
      }
      const dx=at.x-face.x,dy=at.y-face.y,dz=at.z-face.z
      const m=this.sparks.instanceMatrix
      for(const s of this.sparkPool){
        if(s.burst!==e||s.t<=0||s.slot<0)continue
        s.p.x+=dx;s.p.y+=dy;s.p.z+=dz
        const start=16*s.slot+12
        m.array[start]=s.p.x;m.array[start+1]=s.p.y;m.array[start+2]=s.p.z
      }
      if(this.sparks.count)m.needsUpdate=true
    }
    const t=e.age/e.life,at=e.pin,k=1-ease(t/.87)
    if(k<.012)return
    const tilt=e.stage===1?-.873:e.stage===2?.179:1.184
    const sign=e.stage===2?-1:1,stage=e.stage
    const r=stage===3?.618:stage===2?.368:.482
    const lead=.24+.76*ease(t/.48)
    this.glints.flare(at,r*1.34*k,stage===3?-3:stage===2?-2:-1,tilt,.886*(1-ease(t/.416)),1)
    // The two short facets head back over the front plate. A fleck in the
    // direction of travel outlasts the narrow catchlight, not the costume.
    for(let j=0;j<3;j++){
      const a=j===2?tilt+sign*.392:tilt
      const l=sign*(j===1?-.54:j===0?1:.72)*r
      const ink=j===2?(stage===3?1:0):-1
      this.brush.line(9,j===2?.039:.059,k*(j===2?.705:.923),ink,(p,s)=>{
        const span=l*(s*lead+.54*t)
        offset(p,at,e.u,up,span*cos(a),span*sin(a))
        p.addScaledVector(e.f,-.023-(j===2?.292:.148)*s*lead)
      })
    }
  }
  end(){
    if(this.resonance.active){
      if(!this.contactBrush){
        this.contactBrush=new StrokeBatch(this.root)
        this.contactBrush.mesh.name='青元·剑路与绞丝'
        this.contactBrush.mesh.renderOrder=12
      }
      const ink=this.contactBrush
      ink.begin();this.resonance.paint(ink,this.time);ink.commit()
    }else if(this.contactBrush)this.contactBrush.mesh.visible=false
    this.glints.seal()
    this.brush.seal()
    this.brush.commit()
    for(const mesh of [this.sparks,this.blades,this.lights]){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor])if(attr){
        attr.clearUpdateRanges();attr.addUpdateRange(0,attr.itemSize*mesh.count);attr.needsUpdate=true
      }
    }
    if(this.lights.count)this.lights.geometry.getAttribute('arrayAlloy').needsUpdate=true
    if(this.blades.count){
      const alloy=this.arrayAlloy
      alloy.clearUpdateRanges();alloy.addUpdateRange(0,this.blades.count);alloy.needsUpdate=true
    }
  }
  pose(time:number,blade:Object3D|null,action:CombatAction|null,enemies:readonly Enemy[],
    focus?:{hand:Vector3,yaw:number,amount:number,ray?:Vector3,space?:number}){
    this.trace.update(time,blade,action)
    // Redrawing a frozen frame should never stack copies of a stroke.
    this.glints.restore()
    let extra=this.brush.restore()
    for(const e of this.marks)if(e.type==='hit'){this.contact(e,blade);extra=true}
    for(const e of this.marks){
      if(!e.anchor?.visible||!e.pin)continue
      e.anchor.localToWorld(e.origin.copy(e.pin))
      this.thunderCrown(e,e.age/e.life);extra=true
    }
    if(this.trace.silver(this.brush,blade,action))extra=true
    if(this.trace.mesh.visible){this.trace.edge(this.brush);extra=true}
    if(this.chargeAmount>0){this.prime(blade);extra=true}
    if(focus){this.gather(focus.hand,focus.yaw,focus.amount,focus.ray,focus.space);extra=true}
    for(const e of enemies)if(e.kind==='orb'&&this.eyeStroke(e))extra=true
    if(extra)this.brush.commit()
    this.glints.commit(blade,action,enemies)
  }
  clear(){
    this.fanAge=Infinity;this.lastFanAge=-1;this.fanMask=0
    this.parkedCover.fill(undefined)
    this.resonance.clear()
    this.clearSilkContact()
    this.marks.length=0;this.flash.intensity=0;this.chargeAmount=0
    this.trace.clear();this.glints.clear();this.footing.clear()
    this.flask.visible=false;this.membrane.visible=false;this.wardVeil?.reset()
    for(const s of this.sparkPool){s.t=0;s.burst=undefined;s.slot=-1}
    this.brush.begin();this.sparks.count=this.blades.count=this.lights.count=0;this.end()
  }
  dispose(){
    this.trace.dispose();this.glints.dispose();this.brush.dispose();this.contactBrush?.dispose();this.footing.dispose();this.wardVeil?.dispose()
    this.blades.geometry=this.originalBlade;this.bamboo?.dispose()
    for(const o of [this.blades,this.lights,this.sparks,this.flask,this.membrane]){o.geometry.dispose();o.material.dispose()}
    this.blades.dispose();this.lights.dispose();this.sparks.dispose()
    this.root.removeFromParent()
  }
}

