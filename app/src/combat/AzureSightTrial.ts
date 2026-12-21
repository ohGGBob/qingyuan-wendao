import {
  Box3, BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide,
  Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, PlaneGeometry, ShaderMaterial, Vector3, type Material
} from 'three'
import {seeing} from './LowArts'
import type {Player} from '../types'

type Kind='thin'|'sealed'
type Aim=Kind|'mist'
type Glimpse='fast'|'off'|'aligned'
type Field={ground(x:number,z:number,y?:number):number;colliders:{box:Box3}[]}
type Screen={kind:Kind;place:Vector3;root:Group;veil:Mesh<PlaneGeometry,ShaderMaterial>
  outline:LineSegments<BufferGeometry,LineBasicMaterial>;back:Mesh<PlaneGeometry,ShaderMaterial>}
type Target={kind:Aim;place:Vector3}
type Tone='conceal-eye'|'conceal-gather'|'conceal-seen'|'conceal-rank'
const {sin,cos,PI,abs}=Math
const up=new Vector3(0,1,0)
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const smooth=(x:number)=>clamp(x)**2*(3-2*clamp(x))
const angular=(a:number)=>Math.atan2(sin(a),cos(a))
const v=(x:number,y:number,z:number)=>new Vector3(x,y,z)
const peakTime=2.52

const paintVertex=`
varying vec2 st;
void main(){
  st=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const silk=`
varying vec2 st;
uniform float clockS;
uniform float focus;
uniform float alpha;
uniform float peak;
uniform float motion;
uniform float side;
uniform float aimX;
float hash2(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
  vec2 id=floor(p),t=fract(p);t=t*t*(3.-2.*t);
  return mix(mix(hash2(id),hash2(id+vec2(1.,0.)),t.x),
    mix(hash2(id+vec2(0.,1.)),hash2(id+vec2(1.)),t.x),t.y);
}
float mist(vec2 p){return .56*noise2(p)+.29*noise2(2.11*p)+.15*noise2(4.09*p);}
float ring(vec2 p,float radius,float line){return 1.-smoothstep(line,line+.008,abs(length(p)-radius));}
float ink(float x,float width){return 1.-smoothstep(.0,width,abs(x));}
`
// The thin surface cross-fades into an opaque, low-frequency ink backing.
// Never sample the frame buffer or entities behind it, even at grazing angles.
const backPaint=`
void main(){
  vec2 p=st-.5;
  float v=mist(st*3.6+vec2(.05,-.09)*clockS);
  float plume=exp(-7.*pow(abs(p.y-.29*sin(3.6*p.x+v*3.)),2.));
  vec3 col=mix(vec3(.013,.038,.098),vec3(.21,.468,.68),v*.76+plume*.22);
  col+=vec3(.026,.14,.176)*exp(-8.*dot(p,p));
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
const panelPaint=`
void main(){
  vec2 p=(st-.5)*vec2(1.,1.31);
  vec2 q=p*vec2(1.58,1.34);
  float r=length(q);
  float a=atan(q.y,q.x);
  float fleck=noise2(st*91.);
  float silkBase=mist(st*4.1);
  float pressed=smoothstep(.07,.14,min(st.x,1.-st.x))*smoothstep(.0,.18,min(st.y,1.-st.y));
  #ifdef HEAVY
    vec3 paper=mix(vec3(.024,.036,.062),vec3(.082,.107,.12),silkBase);
    vec3 leaf=vec3(.48,.32,.15);
    float pat=ring(q,.69,.009)+ring(q,.593,.005);
    pat+=ink(r-.432-.082*cos(8.*a),.012);
    pat+=ring(q,.185,.011);
    float weave=abs(fract((st.x+st.y*1.31)*8.)-.5);
    float weft=abs(fract((st.x-st.y*1.31)*8.)-.5);
    pat+=.18*(ink(weave-.34,.044)+ink(weft-.34,.044))*smoothstep(.74,.79,r);
    float flash=focus*.4*ink(r-(.89-.21*focus),.16);
    vec3 col=mix(paper,leaf,clamp(.74*pat,0.,.97))+flash*vec3(.23,.32,.47);
  #else
    vec3 paper=mix(vec3(.038,.12,.128),vec3(.205,.322,.292),silkBase);
    vec3 leaf=vec3(.84,.726,.44);
    float hills=1.-smoothstep(.405,.42,st.y+.076*sin(11.*st.x)+.19*noise2(vec2(11.*st.x,.52)));
    float hills2=1.-smoothstep(.52,.55,st.y-.071*sin(8.3*st.x)+.16*noise2(vec2(8.*st.x,.04)));
    paper*=1.-.22*hills2-.26*hills;
    float pat=ring(q,.672,.006)+.56*ring(q,.706,.003);
    vec2 sun=vec2(.095,.189);
    pat+=.69*(1.-smoothstep(.061,.066,length(p-sun)));
    pat+=.37*ring(p-sun,.079,.002);
    float ripple=.115*sin(17.*p.x+9.3*p.y)-.08*cos(12.*p.x-3.5*p.y);
    pat+=.46*ink(p.y-ripple+.35,.008)+.25*ink(p.y-ripple+.389,.006);
    pat*=1.-smoothstep(0.,.56,focus);
    vec3 col=mix(paper,leaf,clamp(pat,0.,1.));
    float lens=1.-smoothstep(.81,.98,r);
    float bloom=focus*(.61+.39*lens);
    col=mix(col,vec3(.118,.393,.677)+.092*vec3(silkBase),bloom);
  #endif
  col*=.72+.25*pressed+fleck*.055;
  gl_FragColor=vec4(col,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// A non-solid practice patch of mist, NOT a hidden body. Even at maximum
// effort it receives only a broad movement lobe. Never renders a silhouette,
// identity, lock-on reticle, coordinates, trail or name of an actual actor.
const mistPaint=`
void main(){
  vec2 p=st*2.-1.;
  float time=clockS*.51;
  float n=mist(st*4.+vec2(.33*time,-.67*time));
  float air=mist(st*6.+vec2(-.7*time,-.1*time));
  float fog=1.-smoothstep(.42,.99,length(p+vec2(.01,.07))+(n-.5)*.24);
  float veil=clamp((.18+n*.44+air*.12)*fog,0.,1.);
  vec3 col=mix(vec3(.082,.105,.157),vec3(.30,.45,.572),air);
  float turn=peak*(1.-smoothstep(.43,.98,length(p)));
  float halfW=.134+.34*motion;
  float y=.087*sin(.92*time)+.03;
  vec2 drift=vec2((p.x-side+(n-.5)*.19)/halfW,(p.y-y+(air-.5)*.18)/(.27-.095*motion));
  float shade=turn*exp(-dot(drift,drift))*(.98-.42*motion);
  col=mix(col,vec3(.012,.022,.044),shade);
  col+=vec3(.26,.63,.72)*turn*.25*air;
  float rim=ring(p,.716,.007)*focus*(.39+.4*abs(p.y));
  float aperture=ink(abs(p.y)-.33*(1.-p.x*p.x),.019)*(1.-smoothstep(.75,.92,abs(p.x)))*focus;
  float notch=ink(p.x-aimX,.018)*ink(abs(p.y)-.45,.115)*peak;
  col+=vec3(.36,.77,.90)*(rim+aperture+notch);
  gl_FragColor=vec4(col,clamp(veil+.23*focus*fog+.19*peak*fog+.22*shade+rim+aperture+notch,0.,1.));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

function brush(fragment:string,opaque=false,heavy=false){
  return new ShaderMaterial({
    uniforms:{clockS:{value:0},focus:{value:0},alpha:{value:1},peak:{value:0},
      motion:{value:0},side:{value:0},aimX:{value:0}},
    defines:heavy?{HEAVY:1}:{},vertexShader:paintVertex,fragmentShader:silk+fragment,
    side:DoubleSide,transparent:!opaque,depthWrite:opaque,depthTest:true,forceSinglePass:true
  })
}

/** Original observation stands. The opaque back is slightly oversized on all
 * edges, and held exactly .002 behind the viewing pane. */
function makeScreen(kind:Kind,place:Vector3):Screen {
  const root=new Group(),hard=kind==='sealed'
  root.name=hard?'厚禁玄石':'薄禁青屏'
  root.position.copy(place)
  const metal=(color:number,emissive:number)=>new MeshStandardMaterial({color,emissive,roughness:.64,metalness:.12})
  const frame=metal(hard?0x393f55:0x475c5d,hard?0x101221:0x142123)
  const trim=metal(0x9b7952,0x442e17),jade=metal(hard?0x69594c:0x72a5a4,hard?0x211610:0x173e3c)
  const thinGlow=new MeshBasicMaterial({color:hard?0xbc9060:0xa4d2c1})
  const cube=new BoxGeometry(),pyramid=new CylinderGeometry(.5,.82,1,4)
  function part(x:number,y:number,z:number,w:number,h:number,d:number,m:Material,cap=false){
    const a=new Mesh(cap?pyramid:cube,m)
    a.position.set(x,y,z);a.scale.set(w,h,d)
    if(cap)a.rotation.y=PI/4
    a.castShadow=true;a.receiveShadow=true
    root.add(a);return a
  }
  for(const side of [-1,1]) {
    part(side*.776,1.15,0,.134,2.30,.21,frame)
    part(side*.779,1.13,.115,.033,1.93,.017,trim)
    part(side*.775,.197,0,.27,.394,.39,frame)
    part(side*.775,.40,.015,.29,.052,.39,jade)
    part(side*.774,2.287,.01,.18,.181,.18,trim,true)
    part(side*.775,2.398,0,.087,.084,.09,thinGlow,true)
  }
  part(0,.143,0,1.82,.236,.343,frame)
  part(0,.298,0,1.65,.094,.238,trim)
  part(0,2.134,0,1.73,.163,.244,frame)
  part(0,2.221,0,1.82,.046,.27,trim)
  part(0,2.241,0,1.32,.207,.197,frame,true)
  part(0,2.265,.113,.138,.138,.029,jade).rotation.z=PI/4
  for(const side of [-1,1])for(const y of [.42,2.0]){
    const angle=y<1?1:-1
    part(side*.614,y,.079,.265,.056,.056,trim).rotation.z=PI/4*side*angle
    part(side*.65,y,.098,.076,.076,.025,thinGlow).rotation.z=PI/4
  }
  part(0,1.2,-.048,1.50,1.81,.10,frame)
  const back=new Mesh(new PlaneGeometry(1.476,1.811),brush(backPaint,true))
  back.position.set(0,1.20,.061)
  const veil=new Mesh(new PlaneGeometry(1.452,1.804),brush(panelPaint,false,hard))
  veil.position.set(0,1.20,.063);veil.renderOrder=5
  root.add(back,veil)
  const data:number[]=[]
  for(let j=0;j<72;j++){
    if(j%18>13)continue
    for(let k=0;k<2;k++){
      const t=(j+k)*PI/36
      data.push(.626*cos(t),1.2+.698*sin(t),.077)
    }
  }
  const g=new BufferGeometry().setAttribute('position',new BufferAttribute(new Float32Array(data),3))
  const outline=new LineSegments(g,new LineBasicMaterial({color:0xc7faff,transparent:true,opacity:0,depthWrite:false}))
  outline.visible=false;outline.renderOrder=6;root.add(outline)
  return {kind,place,root,veil,back,outline}
}

/**
 * 中文第643章《大庚剑阵》：灵力灌目才见蓝芒，墙上禁制模糊淡蓝，分神即复原。
 * 第846章《再战魔魂》：极力时疾移仅存淡影，稍慢才勉强跟上，目力不能久持。
 * The stands, timing, visual practice mist and costs are game design. Dense
 * stone is a practice control, not a claim about every concealment in canon.
 */
export class AzureSightTrial {
  readonly root=new Group()
  readonly screens:Screen[]=[]
  readonly blocked:Box3[]=[]
  private readonly eyeOrigin=new Vector3()
  private readonly destination=new Vector3()
  private readonly stance=new Vector3()
  private readonly fog:Mesh<PlaneGeometry,ShaderMaterial>
  private readonly choices:Target[]
  private readonly mist:Target
  private target:Target|null=null
  private nearby:Aim|null=null
  private canConfirm=false
  private age=0
  private clock=0
  private _blue=0
  private blurred=false
  private denseRejected=false
  private confirmed=false
  private disposed=false
  private force=0
  private overdrive=false
  private glimpse:Glimpse='fast'
  private spent=0
  private idle=0
  private seenSlow=false
  private notice=''
  private noticeTime=0
  private sparse=false

  constructor(scene:Object3D,private readonly world:Field,origin:Vector3,
              private readonly words:(s:string)=>void,
              private readonly play:(tone:Tone,volume:number)=>void=()=>{}) {
    this.root.name='明清灵眼 · 双屏辨禁与雾影'
    for(const [kind,dx,dz] of [['thin',-1.88,-4.12],['sealed',1.88,-4.19]] as const) {
      const x=origin.x+dx,z=origin.z+dz,floor=world.ground(x,z,origin.y+.62)
      const place=v(x,Number.isFinite(floor)?floor:origin.y,z)
      const screen=makeScreen(kind,place)
      this.screens.push(screen);this.root.add(screen.root)
      this.blocked.push(new Box3(v(x-.872,place.y,z-.189),v(x+.872,place.y+2.387,z+.207)))
    }
    this.mist={kind:'mist',place:origin.clone().add(v(0,0,-5.22))}
    this.choices=[...this.screens,this.mist]
    this.fog=new Mesh(new PlaneGeometry(2.51,2.66),brush(mistPaint))
    this.fog.position.copy(this.mist.place).addScaledVector(up,1.59)
    this.fog.renderOrder=4
    this.root.add(this.fog)
    scene.add(this.root)
  }

  get active(){return this.target!==null}
  get blue(){return this._blue}
  get complete(){return this.confirmed}
  get action(){return this.target?.kind??null}
  get sawThin(){return this.blurred}
  get rejectedDense(){return this.denseRejected}
  get straining(){return this.overdrive}
  get recovering(){return this.spent>0}
  get followed(){return this.seenSlow}
  get promptKey():'K'|'F'|null {
    if(this.disposed||this.recovering||this.sparse)return null
    if(this.action==='mist')return 'F'
    if(this.active)return 'K'
    if(this.canConfirm)return 'F'
    if(this.complete&&this.nearby!=='mist')return null
    return this.nearby?'K':null
  }
  get cue(){
    if(this.disposed)return ''
    if(this.recovering)return this.spent>.94?'目力不支 · 稍歇再看':'收回目力 · 稍歇再看'
    if(this.sparse)return '灵力不足 · 静候回气'
    if(this.noticeTime>0)return this.notice
    if(this.action==='mist') {
      if(!this.overdrive)return '灵眼未辨 · 极目追影'
      // Live instructions belong to the gaze; a timed toast can outlast it.
      if(this.glimpse==='fast')return '转镜追淡影 · 待它稍缓'
      return this.glimpse==='aligned'?'已对准 · 趁缓辨影':'影势稍缓 · 转镜对准'
    }
    if(this.action==='thin')return this.age<.32?'灌注双目 · 保持注视':'薄禁微蓝 · 收目'
    if(this.action==='sealed')return this.age<.58?'灌注双目 · 保持注视':'厚禁不透 · 收目'
    if(this.canConfirm)return '近察青屏 · 核实所见'
    if(this.complete)return this.nearby==='mist'?'可再看雾中快影':'已核实 · 试演结束'
    if(this.blurred && this.denseRejected)return '到左侧青屏前，收目核实'
    if(this.nearby==='thin')return this.blurred?'已察青屏 · 再看右屏':'注目青屏 · 分神即止'
    if(this.nearby==='sealed')return this.denseRejected?'已察玄屏 · 再看左屏':'注目玄屏 · 分神即止'
    if(this.nearby==='mist')return '两侧辨禁 · 正中雾影可极目'
    return '面向石屏或中央雾影'
  }

  activate(p:Player,yaw:number,pitch?:number) {
    if(this.disposed)return false
    if(this.active){this.clear();return true}
    if(this.recovering||!this.fit(p))return false
    if(p.qi<4.2){this.sparse=true;return false}
    const hit=this.pick(p,yaw,8.2,pitch)
    if(!hit){this.words('双目所及并无可验之物，转向两侧石屏。');return false}
    if(this.confirmed&&hit.kind!=='mist')return false
    p.qi-=4
    this.idle=0;this.age=0;this.target=hit;this.stance.copy(p.position)
    this.nearby=hit.kind;this.noticeTime=0;this.canConfirm=false;this.sparse=false
    this.play('conceal-eye',.38)
    return true
  }

  confirm(p:Player,yaw:number,pitch?:number) {
    if(this.disposed||this.recovering||!this.fit(p))return false
    if(this.target===this.mist) {
      if(!this.trained(p,yaw,pitch)){this.clear();return false}
      if(!this.overdrive){
        if(p.qi<10.3){this.clear();this.hint('需留些灵力，稍歇再试');return false}
        p.qi-=10
        this.overdrive=true;this.force=0;this.noticeTime=0
        this.play('conceal-gather',.45)
        return true
      }
      // The player has to turn towards the dim movement and choose the moment.
      // No actor is marked or returned, even for an accurate observation.
      this.glimpse=this.glanceAt(this.cursor(p,yaw))
      if(this.glimpse==='fast'){this.hint('影掠得太急 · 等它稍缓');return false}
      if(this.glimpse==='off'){this.hint('目光偏了 · 对准再辨');return false}
      this.seenSlow=true
      this.clear();this.play('conceal-rank',.48)
      this.words('只跟上了这一瞬。淡影一动，便辨不准方位了。')
      return true
    }
    if(this.active||this.confirmed||!this.blurred||!this.denseRejected)return false
    if(this.pick(p,yaw,2.8,pitch)?.kind!=='thin')return false
    this.confirmed=true;this.canConfirm=false;this.noticeTime=0
    this.words('薄禁只显淡蓝，厚禁始终不透。目力和神识并不相同。')
    this.play('conceal-rank',.49)
    return true
  }

  /** A fatigued gaze does not refresh by cancelling, blurring or opening F8. */
  clear() {
    if(this.disposed)return
    if(this.overdrive)this.spent=Math.max(this.spent,.30+1.27*clamp(this.force/peakTime))
    this.target=null;this._blue=0;this.age=0
    this.overdrive=false;this.force=0;this.noticeTime=0;this.glimpse='fast'
    this.resetEffects()
  }

  tick(p:Player,yaw:number,dt:number,pitch?:number) {
    if(this.disposed||!Number.isFinite(dt)||dt<0)return
    this.clock+=dt
    this.noticeTime=Math.max(0,this.noticeTime-dt)
    this.spent=Math.max(0,this.spent-dt)
    this.fog.material.uniforms.clockS.value=this.clock
    if(!this.active){
      this.idle+=dt
      // Main excludes this trial from global qi regen. Let an isolated
      // player retry here instead of hard-locking a trial after many misses.
      if(this.fit(p)&&this.idle>.94&&Number.isFinite(p.maxQi)&&p.qi<p.maxQi) {
        p.qi=Math.min(p.maxQi,p.qi+5.2*dt)
      }
      this.sparse=p.qi<4.2
      this.nearby=this.fit(p)?this.pick(p,yaw,8.2,pitch)?.kind??null:null
      this.canConfirm=!this.confirmed&&this.blurred&&this.denseRejected&&this.nearby==='thin'&&
        this.pick(p,yaw,2.8,pitch)?.kind==='thin'
      return
    }
    if(!this.trained(p,yaw,pitch)||p.qi<=0) {this.clear();return}
    const t=this.target!
    this.age+=dt
    if(this.overdrive)this.force+=dt
    p.qi=Math.max(0,p.qi-dt*(this.overdrive?7.6:.83))
    if((this.age>=(t.kind==='mist'?4.4:2.65)&&!this.overdrive) || this.force>=peakTime || p.qi<=0){
      this.clear()
      return
    }
    const amount=smooth((this.age-.095)/.255)
    this._blue=smooth(this.age/.215)*(t.kind==='mist'&&!this.overdrive?.53:1)
    if(t.kind==='mist'){
      const u=this.fog.material.uniforms
      u.focus.value=amount
      if(this.overdrive) {
        const at=this.trace(),cursor=this.cursor(p,yaw),now=this.glanceAt(cursor,at)
        if(this.glimpse!==now)this.noticeTime=0
        this.glimpse=now
        u.peak.value=smooth(this.force/.18)*smooth((peakTime-this.force)/.43)
        u.side.value=at.x
        u.motion.value=at.speed
        u.aimX.value=Math.max(-.93,Math.min(.93,cursor))
      }
      return
    }
    const s=t as Screen
    const u=s.veil.material.uniforms
    u.clockS.value=s.back.material.uniforms.clockS.value=this.clock
    u.focus.value=amount
    if(s.kind==='thin'){
      // Cross-fade between two owned paintings, never through the wall.
      u.alpha.value=s.veil.material.opacity=1-.57*amount
      s.outline.visible=amount>.15
      s.outline.material.opacity=.66*amount
      if(!this.blurred&&amount>.94){
        this.blurred=true
        this.words('青屏的山纹已散成淡蓝，仍看不见屏后的东西。')
        this.play('conceal-seen',.32)
      }
    }else if(!this.denseRejected&&this.age>.58){
      this.denseRejected=true
      this.words('瞳中虽有蓝芒，玄屏依旧密不透光。')
      this.play('conceal-gather',.30)
    }
  }

  private hint(line:string){this.notice=line;this.noticeTime=.20}
  // The card and a fresh F press use the same instant; neither steers the view.
  private glanceAt(cursor:number,at=this.trace()):Glimpse {
    if(this.force<=.21 || this.force>=peakTime-.215 || at.speed>.51)return 'fast'
    return abs(cursor-at.x)>.23?'off':'aligned'
  }
  private trace() {
    // Synthetic exercise speed, not a quoted technique duration or recorded path.
    const a=this.force*PI/.98
    return {x:.615*sin(a),speed:abs(cos(a))}
  }
  private cursor(p:Player,yaw:number) {
    return (p.position.x-this.mist.place.x+Math.tan(yaw)*(p.position.z-this.mist.place.z))/1.255
  }
  private resetEffects() {
    for(const s of this.screens){
      const u=s.veil.material.uniforms
      u.focus.value=0;u.alpha.value=s.veil.material.opacity=1
      s.outline.visible=false;s.outline.material.opacity=0
    }
    const u=this.fog.material.uniforms
    u.focus.value=u.peak.value=u.motion.value=u.side.value=u.aimX.value=0
  }
  private fit(p:Player){
    return p.mode==='ground'&&p.health>0&&Number.isFinite(p.position.x+p.position.z+p.position.y+p.qi)
  }
  private trained(p:Player,yaw:number,pitch?:number) {
    return this.fit(p)&&p.position.distanceToSquared(this.stance)<=.29**2&&
      this.pick(p,yaw,8.2,pitch)===this.target
  }
  private pick(p:Player,yaw:number,maxDistance:number,pitch?:number):Target|null {
    if(!Number.isFinite(yaw)||pitch!==undefined&&(!Number.isFinite(pitch)||pitch<-.91||pitch>.47))return null
    this.eyeOrigin.copy(p.position).addScaledVector(up,1.43)
    let best:Target|null=null,score=Infinity
    for(const t of this.choices){
      const dx=t.place.x-p.position.x,dz=p.position.z-t.place.z,n=Math.hypot(dx,dz)
      const mist=t.kind==='mist'
      if(n>maxDistance||dz<(mist?1.82:.315))continue
      const gap=abs(angular(Math.atan2(dx,dz)-yaw))
      const aperture=mist?.211:.317
      if(gap>=score||gap>aperture)continue
      this.destination.copy(t.place).addScaledVector(up,mist?1.58:1.14)
      if(!mist)this.destination.z+=.223
      if(!seeing(this.eyeOrigin,this.destination,this.world))continue
      if(mist) {
        // Both sides of the faint exercise must be in clear view. No sweep
        // through an intervening solid or around the backs of the stands.
        this.destination.x=t.place.x-.79
        if(!seeing(this.eyeOrigin,this.destination,this.world))continue
        this.destination.x=t.place.x+.79
        if(!seeing(this.eyeOrigin,this.destination,this.world))continue
      }
      best=t;score=gap
    }
    return best
  }

  dispose() {
    if(this.disposed)return
    this.clear();this.disposed=true
    for(let i=this.world.colliders.length-1;i>=0;i--){
      if(this.blocked.includes(this.world.colliders[i].box))this.world.colliders.splice(i,1)
    }
    const items=new Set<Material|BufferGeometry>()
    this.root.traverse(o=>{
      if(o instanceof Mesh||o instanceof LineSegments){
        items.add(o.geometry)
        for(const m of Array.isArray(o.material)?o.material:[o.material])items.add(m)
      }
    })
    this.root.removeFromParent();this.root.clear()
    for(const item of items)item.dispose()
  }
}
