import * as T from 'three'
import type {MapMarker, Player} from '../types'
import type {WorldBuilder} from '../world/WorldBuilder'
import type {CharacterSculptor} from '../character/CharacterSculptor'
import {SkeletonAnimator} from '../character/SkeletonAnimator'
import {canonSpawn, canonTrail} from '../world/CanonRegion'

/**
 * Research reference, not an episode-to-chapter mapping:
 * 2020 original, Bilibili ep734362 / BV1mC4y1h7Nm, official episode synopsis.
 * The two ways around the maple, waymarks, bell and timings are *our*
 * interactive interpretation. A walk has no rewards and cannot touch a save.
 */
type Land = Pick<WorldBuilder,'terrain'|'ground'|'colliders'>
type Foot = Pick<Player,'mode'|'position'>
type XZ = readonly [x:number,z:number]
type Branch = 'maple'|'stone'
type Stop = {name:string; at:XZ; radius:number; alt?:XZ}
const home:XZ=[-151,683],north:XZ=[-43.8,633.4],south:XZ=[-43,641.5]
const stops:readonly Stop[]=[
  {name:'村口辞家',at:home,radius:2.15},
  {name:'出村林道',at:canonTrail[2],radius:7.2},
  {name:'穿过长街',at:canonTrail[3],radius:7.1},
  {name:'枫林岔口',at:canonTrail[4],radius:6.3},
  {name:'绕过老枫',at:south,alt:north,radius:4.08},
  {name:'两径汇合',at:[-23,630.5],radius:5.7},
  {name:'崖脚应试',at:canonTrail[6],radius:2.18},
  {name:'半山牌楼',at:[-6.31,607],radius:3.15},
  {name:'登上崖顶',at:canonTrail[7],radius:2.08},
]
// All three representations (physical way, trail sheet, acceptance points)
// share the actual XZ coordinates of the mountain, not a level select.
export const hillTrails = {
  road:[canonTrail[0],home,canonTrail[1],canonTrail[2],canonTrail[3],canonTrail[4]],
  maple:[canonTrail[4],[-51.5,643],[-49.9,636.8],north,[-37.6,632],[-32.9,631.5],canonTrail[5]],
  stone:[canonTrail[4],south,canonTrail[5]],
  climb:[canonTrail[5],stops[5].at,canonTrail[6],[-8.66,614],stops[7].at,[-3.66,599],canonTrail[7]]
} as const satisfies Record<string,readonly XZ[]>
const captions:Partial<Record<number,{action:string;line:string;button:string;delay:number}>>={
  0:{action:'向家里告别',line:'家里的灯还亮着。朝那扇窗再行一礼，就该沿石路进山了。',button:'动身',delay:1.25},
  6:{action:'看清上山的路',line:'两道木栏之间是上山的石阶。穿过半山牌楼，再往上走一段，才到崖顶报到处。',button:'登崖',delay:.5},
  8:{action:'在崖顶报到',line:'最后一级石阶走完，山钟的余音也散了。报到的时辰已过，去留还没有定。',button:'在此收卷',delay:.7}
}
const {hypot,abs,sin,cos,PI}=Math
const planar=(p:T.Vector3,a:XZ)=>hypot(p.x-a[0],p.z-a[1])
const valid=(v:T.Vector3)=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z)
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const lay=(w:Land,[x,z]:XZ)=>v(x,w.terrain(x,z),z)
const branchName=(b:Branch|null)=>b==='maple'?'枫荫小径':b==='stone'?'旧石道':'两路都可走'
type TrackPoint = {x:number;z:number;start:boolean}

/** Input consists only of real player observations. In particular there is
 * no "set beat", no position setter, no award and no clock-based victory.
 * Footprints have pen lifts for jumps, reloads and discontinuities. */
export class HillWalk {
  readonly ink:TrackPoint[]=[]
  private index=0
  private side:Branch|null=null
  private previous=canonSpawn.clone()
  private lastFoot=false
  private lost=false
  private lastSite:XZ=canonTrail[0]
  private metres=0
  private lastGood=canonSpawn.clone()
  private recordCarry=0
  constructor(private readonly land:Land){
    this.previous.y=land.terrain(this.previous.x,this.previous.z)
    this.lastGood.copy(this.previous)
  }
  get beat(){return this.index}
  get branch(){return this.side}
  get interrupted(){return this.lost}
  get distance(){return this.metres}
  get finished(){return this.index===stops.length}
  get rang(){return this.index>=8}
  get last(){return this.lastGood}
  get mark():Stop|undefined {
    return this.lost?{name:'折回上一处脚印',at:this.lastSite,radius:2.05}:stops[this.index]
  }
  get text(){return this.lost?undefined:captions[this.index]}
  private legal(p:Foot){
    const a=p.position
    if(p.mode!=='ground'||!valid(a))return false
    return abs(this.land.terrain(a.x,a.z)-a.y)<.12 &&
      abs(this.land.ground(a.x,a.z,a.y+.12)-a.y)<.12
  }
  private reach(p:Foot){
    const s=this.mark
    if(!s||!this.legal(p))return null
    const a=p.position
    const chosen=s.alt&&planar(a,s.alt)<planar(a,s.at)?s.alt:s.at
    return planar(a,chosen)<=s.radius?chosen:null
  }
  near(p:Foot){
    return !!this.text&&!!this.reach(p)&&p.position.distanceToSquared(this.previous)<.0025
  }
  /** Only three locations need confirmation. Walking through the other
   * gates never blocks the camera or asks the player to click a list. */
  accept(p:Foot){
    if(!this.near(p))return false
    this.lastSite=stops[this.index++].at
    return true
  }
  observe(p:Foot,dt:number){
    const a=p.position
    if(this.finished||!Number.isFinite(dt)||dt<0)return
    if(!valid(a)){
      this.lost=true;this.lastFoot=false;return
    }
    const step=hypot(a.x-this.previous.x,a.z-this.previous.z)
    const dy=abs(a.y-this.previous.y)
    // Physics takes up to one pending substep per rendered frame.
    const frame=Math.min(dt,.12)+1/90
    const vault=p.mode==='climb'||(!this.lastFoot&&dy<.92&&step<1.1)
    const gap=step>Math.max(vault?1.11:0,10.1*frame+.028)||dy>Math.max(vault?1.25:0,22*frame+.07)
    this.previous.copy(a)
    if(gap||p.mode==='fly'||p.mode==='plunge')this.lost=true
    const grounded=this.legal(p)
    if(grounded){
      this.lastGood.copy(a)
      if(this.lost&&this.reach(p))this.lost=false
      const continued=!gap&&this.lastFoot
      if(continued){this.metres+=step;this.recordCarry+=step}
      if(!continued||this.recordCarry>=.64){
        this.ink.push({x:a.x,z:a.z,start:!continued})
        this.recordCarry=0
        if(this.ink.length>2048)this.ink.splice(0,256)
      }
      if(!this.lost&&!this.text&&continued&&step>1e-7){
        const at=this.reach(p)
        if(at){
          if(this.index===4)this.side=at===north?'maple':'stone'
          this.lastSite=at
          this.index++
        }
      }
    }
    this.lastFoot=grounded
  }
}

/** Brush-stone markers and a small bell at the crest. All local geometry,
 * including the secondary track, is sampled from the real heightfield.
 * No extra floors or invisible route walls are installed. */
class HillScenery {
  readonly root=new T.Group()
  private readonly rings:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>[]=[]
  private readonly bell=new T.Group()
  private readonly rope=new T.Group()
  private readonly contacts:Land['colliders']=[]
  private readonly shade=new T.MeshStandardMaterial({roughness:.64,metalness:.27,color:0x695233})
  private marked?:XZ
  
  private flutter=0
  private flags:T.InstancedMesh
  private flagFrames:T.Matrix4[]=[]
  private work=new T.Matrix4()
  constructor(private readonly land:Land){
    this.root.name='入山试 · 枫径与余钟'
    const bronze=new T.MeshStandardMaterial({roughness:.49,metalness:.5,color:0xbf9155})
    const wood=new T.MeshLambertMaterial({color:0x70442b})
    const p=lay(land,[1.84,590.72])
    this.bell.position.copy(p).y+=2.14
    this.root.add(this.bell)
    const add=(into:T.Group,g:T.BufferGeometry,m:T.Material,at:T.Vector3)=>{
      const o=new T.Mesh(g,m);o.position.copy(at)
      o.castShadow=o.receiveShadow=true;into.add(o);return o
    }
    // A waist, flared lip and transverse ribs read at the uphill distance.
    const profile=[[.04,-.016],[.186,-.05],[.236,-.126],[.279,-.386],[.338,-.599],[.387,-.653],[.386,-.69],[.327,-.694],[.25,-.558],[.141,-.106],[.04,-.084]]
    add(this.bell,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),32),this.shade,v())
    for(const [r,y] of [[.247,-.16],[.255,-.206],[.323,-.544],[.339,-.591],[.381,-.675]])
      add(this.bell,new T.TorusGeometry(r,.011,6,32).rotateX(PI/2),bronze,v(0,y,0))
    add(this.bell,new T.TorusGeometry(.088,.025,7,20),bronze,v(0,.045,0))
    this.bell.add(this.rope)
    add(this.rope,new T.SphereGeometry(.079,10,9),bronze,v(0,-.624,0))
    add(this.rope,new T.CylinderGeometry(.012,.016,1.095,8),wood,v(0,-.56,0))
    add(this.rope,new T.CylinderGeometry(.023,.071,.235,7),new T.MeshLambertMaterial({color:0xa6452f}),v(0,-1.187,0))
    const coll=(x:number,z:number,l:number,h:number,half:number)=>{
      const c={climbable:false,box:new T.Box3(v(x-half,l,z-half),v(x+half,h,z+half))}
      this.contacts.push(c);land.colliders.push(c)
    }
    for(const s of [-1,1]){
      const x=p.x+s*.81,y=land.terrain(x,p.z)
      add(this.root,new T.BoxGeometry(.142,3.04+p.y-y,.161),wood,v(x,(y+p.y+1.69)*.5,p.z))
      add(this.root,new T.BoxGeometry(.254,.351,.262),this.shade,v(x,y+.072,p.z))
      add(this.root,new T.BoxGeometry(.185,.067,.184),bronze,v(x,p.y+2.1,p.z))
      coll(x,p.z,y-.12,p.y+2.49,.127)
    }
    coll(p.x,p.z,p.y+.77,p.y+2.4,.383)
    add(this.root,new T.BoxGeometry(2.20,.19,.203),wood,v(p.x,p.y+2.34,p.z))
    // A fork that reads as two genuine paths even with all HUD hidden.
    const field:number[]=[],tints:number[]=[]
    const line=hillTrails.maple
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,b]=line[i]
      const len=hypot(u-x,b-z),n=Math.ceil(len/.74),dx=(u-x)/len,dz=(b-z)/len
      for(let j=0;j<n;j++){
        const f=(j+.5)/n,k=j*7.231+i*2.71
        const px=x+f*(u-x)+.14*sin(k),pz=z+f*(b-z)+.1*cos(k)
        const c=new T.Color(0xb8ad8f).multiplyScalar(.88+.128*sin(k))
        const point=(a:number,r:number)=>{
          const X=px+dx*a-dz*r,Z=pz+dz*a+dx*r
          field.push(X,land.terrain(X,Z)+.035,Z);tints.push(c.r,c.g,c.b)
        }
        for(let h=0;h<7;h++){
          const node=(f:number)=>point(.349*cos(f*2*PI/7),(.62+.136*sin(k+f*2*PI/7))*sin(f*2*PI/7))
          point(0,0);node(h+1);node(h)
        }
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(field,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
    geo.computeVertexNormals()
    const stones=add(this.root,geo,new T.MeshLambertMaterial({vertexColors:true}),v())
    stones.name='枫下浅石';stones.castShadow=false
    this.flags=this.waymarks()
    for(let i=0;i<2;i++){
      const ring=new T.Mesh(new T.RingGeometry(.54,.58,53).rotateX(-PI/2),
        new T.MeshBasicMaterial({color:i?0x99ebde:0xffdb8c,transparent:true,depthWrite:false,side:T.DoubleSide}))
      ring.name='山试落脚 · '+i;ring.visible=false;ring.renderOrder=2
      this.rings.push(ring);this.root.add(ring)
    }
  }
  private waymarks(){
    const pins=[[-147,678],[-121,672.4],[-85.5,655],[-55.1,649.96],[-44.2,643.4],[-24.5,629.5],[-13.7,622.8],[-53.4,643],[-45,632.4],[-33,630]]
    const pegs=new T.InstancedMesh(new T.CylinderGeometry(.033,.054,1.36,7),new T.MeshLambertMaterial({color:0x7d5030}),pins.length)
    // A sewn, forked tip rather than an opaque rectangle. The inner hem is
    // pinned on x=0, so a gust rotates the cloth around the actual pole.
    const cloth=new T.PlaneGeometry(.56,.31,10,10)
    const {uv,position}=cloth.attributes,threads:number[]=[]
    for(let j=0;j<uv.count;j++){
      const u=uv.getX(j),h=uv.getY(j),tip=u*u*u*(1-Math.abs(2*h-1))
      position.setXYZ(j,.56*u-.075*tip,.31*(h-.5)*(1-.15*u)+.028*sin(5*u)-.04*u*u,u*.068*sin(7*u+.45*h))
      const shade=h<.12||h>.88||u<.12?.44:1
      threads.push(shade,shade,shade)
    }
    cloth.setAttribute('color',new T.Float32BufferAttribute(threads,3))
    cloth.computeVertexNormals()
    const pennants=new T.InstancedMesh(cloth,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,emissive:0x120c07}),pins.length)
    pennants.frustumCulled=false
    pegs.castShadow=true;pegs.receiveShadow=true
    pins.forEach(([x,z],i)=>{
      const y=this.land.terrain(x,z)
      pegs.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y+.60,z))
      this.flagFrames.push(new T.Matrix4().makeTranslation(x,y+1.09,z))
      pennants.setColorAt(i,new T.Color(i<7?0xdc672c:0x21988b))
    })
    pegs.name='林下木签';pennants.name='双径风旗'
    this.root.add(pegs,pennants)
    return pennants
  }
  private fit(m:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>,at:XZ){
    // The original steps sit 13 cm above the mathematical terrain.
    const a=m.geometry.attributes.position
    const y=this.land.terrain(...at)
    const raise=at===stops[7].at||at===canonTrail[7]||at===canonTrail[6] ? .282 : .062
    for(let i=0;i<a.count;i++){
      const x=at[0]+a.getX(i),z=at[1]+a.getZ(i)
      a.setY(i,this.land.terrain(x,z)-y+raise)
    }
    a.needsUpdate=true;m.position.set(at[0],y,at[1])
    m.geometry.computeBoundingSphere()
  }
  show(mark:Stop|undefined,hide:boolean){
    if(mark&&this.marked!==mark.at){
      this.fit(this.rings[0],mark.at)
      if(mark.alt)this.fit(this.rings[1],mark.alt)
      this.marked=mark.at
    }
    this.rings[0].visible=!!mark&&!hide
    this.rings[1].visible=!!mark?.alt&&!hide
  }
  animate(t:number,since:number){
    const pulse=since<0?0:Math.exp(-1.14*since)
    this.bell.rotation.x=.23*pulse*sin(since*9.4)
    this.rope.rotation.x=-.4*pulse*sin(since*11.6)+.023*sin(t*1.6)
    this.rings.forEach(r=>r.material.opacity=.72+.18*sin(2.48*t))
    if(this.flutter>0&&t-this.flutter<1/24)return
    this.flutter=t
    this.flagFrames.forEach((m,i)=>{
      this.work.makeRotationY(-.67+.31*sin(t*3.13+i*.84)).copyPosition(m)
      this.flags.setMatrixAt(i,this.work)
    })
    this.flags.instanceMatrix.needsUpdate=true
  }
  dispose(){
    this.root.removeFromParent()
    for(const c of this.contacts){
      const i=this.land.colliders.indexOf(c)
      if(i>=0)this.land.colliders.splice(i,1)
    }
    const mats=new Set<T.Material>()
    this.root.traverse(item=>{
      if(item instanceof T.Mesh){
        if(item instanceof T.InstancedMesh)item.dispose()
        item.geometry.dispose()
        for(const m of Array.isArray(item.material)?item.material:[item.material])mats.add(m)
      }
    })
    mats.forEach(m=>m.dispose())
  }
}

/** J opens a local-scale field sketch. Planned paths are dashed. Solid
 * gold is a projection of actual ground contacts, never a path completion. */
function sketch(land:Land,walk:HillWalk){
  const canvas=document.createElement('canvas')
  const W=620,H=320
  canvas.width=W*2;canvas.height=H*2
  canvas.style.cssText='display:block;width:100%;height:auto;margin:.45em 0 .72em;'
  canvas.setAttribute('role','img')
  canvas.setAttribute('aria-label','北在上，村口在左下，崖顶在右上。虚线为两条山径，金线为走过的地面，朱点为最后落脚处。')
  const c=canvas.getContext('2d')
  if(!c)return canvas
  c.scale(2,2)
  const X=(x:number)=>59+(x+151)*3.37,Z=(z:number)=>28+(z-591)*2.6
  const route=(p:readonly XZ[],ink:string)=>{
    c.beginPath()
    for(const [i,[x,z]] of p.entries()){
      if(i)c.lineTo(X(x),Z(z));else c.moveTo(X(x),Z(z))
    }
    c.strokeStyle=ink;c.lineWidth=2;c.setLineDash([4,4]);c.stroke()
  }
  // Elevation banding uses the game's actual sampled mountain. No map image.
  c.fillStyle='#183335';c.fillRect(0,0,W,H)
  for(let x=0;x<W;x+=3)for(let z=0;z<H;z+=3){
    const h=land.terrain((x-59)/3.37-151,(z-28)/2.6+591)
    const k=T.MathUtils.clamp(Math.floor((h-20)/2.25),0,13)
    c.fillStyle='rgb('+(21+3*k)+','+(47+3*k)+','+(49+2*k)+')'
    c.fillRect(x,z,3,3)
  }
  c.lineJoin=c.lineCap='round'
  route(hillTrails.road,'#eadabe');route(hillTrails.maple,'#8ae0d2')
  route(hillTrails.stone,'#eea27e');route(hillTrails.climb,'#eadabe')
  c.setLineDash([]);c.lineWidth=3.1;c.strokeStyle='#ffdc84';c.beginPath()
  for(const [i,p] of walk.ink.entries()){
    if(i===0||p.start)c.moveTo(X(p.x),Z(p.z));else c.lineTo(X(p.x),Z(p.z))
  }
  c.stroke()
  c.font='bold 15px "Songti SC",serif';c.textBaseline='middle'
  const label=(word:string,x:number,y:number,color='#eee1bd')=>{
    c.lineWidth=4;c.strokeStyle='#193336';c.strokeText(word,x,y);c.fillStyle=color;c.fillText(word,x,y)
  }
  label('北',24,27);label('↑',27,50)
  label('村口',23,260);label('长街',261,225)
  label('枫荫小径',346,111,'#8ae0d2');label('旧石道',420,189,'#eeab8d')
  label('崖脚',540,126);label('崖顶',508,24)
  for(const s of [stops[0],stops[2],stops[6],stops[8]]){
    c.beginPath();c.arc(X(s.at[0]),Z(s.at[1]),3.8,0,2*PI);c.fillStyle='#edda9d';c.fill()
  }
  const m=walk.mark
  if(m)for(const at of m.alt?[m.at,m.alt]:[m.at]){
    c.beginPath();c.arc(X(at[0]),Z(at[1]),9,0,2*PI);c.strokeStyle='#fff1ad';c.lineWidth=1.6;c.stroke()
  }
  const {x,z}=walk.last,px=X(x),pz=Z(z)
  c.beginPath();c.arc(T.MathUtils.clamp(px,6,W-6),T.MathUtils.clamp(pz,6,H-6),5.5,0,2*PI)
  c.fillStyle='#e55e40';c.fill();c.lineWidth=1.8;c.strokeStyle='#fff8d7';c.stroke()
  if(px<0||px>W||pz<0||pz>H)label('已离开图幅，朱点标示方向',224,295)
  return canvas
}
const theme=`
.qy-story.hill-sheet:not(.journal){font-size:clamp(14px,1.68vh,17px);line-height:1.53;width:min(625px,92vw);padding:12px 18px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.32em 1.1em;align-items:center;background:linear-gradient(105deg,#142d30f6,#1b302eef 69%,#3b3026f3);border:none;border-top:1px solid #e9c08191;border-bottom:1px solid #e9c0815f}
body:has(>.hill-sheet:not([hidden])) .ink-note,body:has(>.hill-sheet.journal:not([hidden])) .qy-trial-banner{visibility:hidden}
.qy-story.hill-sheet:not(.journal) small{grid-area:1/1;letter-spacing:.106em}
.qy-story.hill-sheet:not(.journal) p{grid-area:2/1;margin:0;letter-spacing:.034em}
.qy-story.hill-sheet:not(.journal) .qy-story-actions{grid-area:1/2/3/3}
.qy-story.hill-sheet button{font:inherit;color:#ffdfa4;background:#97734321;min-height:42px}
.qy-story.hill-sheet button:disabled{color:#cebea5;border-color:transparent;background:transparent}
.qy-story.hill-sheet.journal{padding:16px 21px;width:min(685px,95vw);background:#112829f8;line-height:1.45;overscroll-behavior:contain;touch-action:pan-y}
.qy-story.hill-sheet.journal p{margin:.35em 0 .54em}
.qy-story.hill-sheet.journal small{font-size:12px;letter-spacing:.09em}
.qy-story.hill-sheet.journal .qy-story-actions{position:sticky;bottom:0}
@media(max-width:600px){.qy-story.hill-sheet:not(.journal){padding:6px 12px;gap:.14em .4em}.qy-story.hill-sheet:not(.journal) p{grid-area:2/1/3/3}.qy-story.hill-sheet:not(.journal) .qy-story-actions{grid-area:1/2}.qy-story.hill-sheet.journal{padding:12px}}
@media(max-height:535px){.qy-story.hill-sheet:not(.journal){padding:7px 16px;line-height:1.37}.qy-story.hill-sheet.journal canvas{max-height:53vh;object-fit:contain}}
`

/** Implements the common isolated episode stage protocol. The game owns
 * the avatar, input, collision mover, sound bus and return-to-F8 action. */
export class Episode1 {
  readonly id='e001-hill' as const
  readonly title='2020 原版第 1 话 · 入山试'
  readonly walk:HillWalk
  private readonly dressing:HillScenery
  private readonly panel?:HTMLElement
  private readonly css?:HTMLStyleElement
  private readonly key?:HTMLButtonElement
  private actor?:CharacterSculptor
  private animator?:SkeletonAnimator
  private button?:HTMLButtonElement
  private player?:Player
  private journal=false
  private hidden=false
  private closed=false
  private held=0
  private sinceBell=-1
  private notified=false
  private readonly lens={eye:v(),focus:v(),fov:50,shot:'hill',blend:1}
  constructor(scene:T.Scene,private readonly world:Land,
    private readonly onModal:(open:boolean)=>void,private readonly notify:(line:string)=>void,
    private readonly ring:()=>void=()=>{}){
    this.walk=new HillWalk(world)
    this.dressing=new HillScenery(world)
    this.dressing.animate(0,-1)
    scene.add(this.dressing.root)
    if(typeof document!=='undefined'){
      this.css=document.createElement('style');this.css.textContent=theme;document.head.append(this.css)
      this.panel=document.createElement('section');this.panel.className='qy-story hill-sheet'
      this.panel.setAttribute('role','dialog');this.panel.setAttribute('aria-label','入山试')
      this.panel.hidden=true;document.body.append(this.panel)
      const hud=document.querySelector('.ink-hud .ink-safe')
      if(hud){
        this.key=document.createElement('button')
        this.key.type='button';this.key.className='qy-journal-key'
        this.key.textContent='足迹 · J'
        this.key.onclick=()=>{if(!this.hidden&&!this.active)this.toggleJournal()}
        hud.append(this.key)
      }
    }
    this.show()
  }
  bindActor(actor:CharacterSculptor){
    this.actor=actor
    this.animator=new SkeletonAnimator(actor,(x,z,y)=>this.world.ground(x,z,y))
  }
  get active(){return !!this.player||this.journal}
  get canFinish(){return !!this.player&&!!this.walk.text&&this.held>=this.walk.text.delay}
  get snapshot(){
    const w=this.walk
    return {fixture:this.id,beat:w.beat,phase:w.mark?.name??'done',finished:w.finished,active:this.active,
      canFinish:this.canFinish,branch:w.branch,interrupted:w.interrupted,bell:w.rang,
      footsteps:w.ink.length,metres:w.distance,held:this.held,journal:this.journal}
  }
  entryPoint(){return lay(this.world,canonTrail[0])}
  markers():MapMarker[]{
    const m=this.walk.mark
    if(!m||this.closed)return []
    // The global atlas scale cannot separate the labels of two adjacent
    // trails. Draw a single fork there; the J survey shows the two aprons.
    const at=m.alt?(planar(this.walk.last,m.alt)<planar(this.walk.last,m.at)?m.alt:m.at):m.at
    return [{id:this.id+'-'+this.walk.beat,kind:'story',label:m.name,x:at[0],z:at[1]}]
  }
  prompt(p:Player){return !this.active&&!this.closed&&this.walk.near(p)?this.walk.text!.action:''}
  interact(p:Player){
    if(!this.prompt(p))return false
    this.player=p;this.held=0
    p.velocity.set(0,0,0)
    this.animator?.resetContacts()
    if(this.walk.beat===0)this.animator?.gesture('salute')
    this.onModal(true);this.draw();this.show()
    return true
  }
  next(){
    if(this.journal){this.close();return}
    if(!this.canFinish||!this.player||!this.walk.accept(this.player))return
    this.close()
    this.notify(this.walk.finished?'入山试止于崖顶 · F8 返回试游行卷':
      this.walk.beat===1?'沿石路向右出村，穿过长街 · J 看足迹':'循木栏上山，穿过半山牌楼')
  }
  close(){
    if(!this.active)return
    if(this.player&&this.actor){
      this.actor.root.rotation.y=PI-this.player.yaw
      this.animator?.resetContacts()
      this.animator?.update(0,this.player,null,0,false,true)
    }
    this.player=undefined;this.journal=false;this.held=0;this.button=undefined
    if(this.panel)this.panel.hidden=true
    this.onModal(false);this.show()
  }
  toggleJournal(){
    if(this.closed)return
    if(this.active){this.close();return}
    this.journal=true;this.onModal(true);this.draw();this.show()
  }
  private draw(){
    if(!this.panel)return
    const el=(tag:string,s:string)=>{const a=document.createElement(tag);a.textContent=s;return a}
    const w=this.walk,panel=this.panel
    const row=el('div','');row.className='qy-story-actions'
    panel.classList.toggle('journal',this.journal)
    if(this.journal){
      const state=w.finished?'崖顶收卷':w.mark?.name
      panel.replaceChildren(el('small','入山试　／　2020 原版第 1 话 · 片段改编'),
        el('h2',state+'　·　'+Math.round(w.distance)+' 米'),
        el('p','虚线是山路，金线是实际足迹，朱点为最近落脚处。'+branchName(w.branch)+'。'),
        sketch(this.world,w),
        el('p',w.finished?'本段到此为止。按 F8 可回试游行卷，不改主线进度。':
          w.interrupted?'足迹中断，请回到图上金圈所在的上一处路标。':
          '村口、崖脚和崖顶按 F，其余直接走过。听见钟声也能继续上山。'),
        el('small','依据原版第 1 话韩立离家与山试的经历。两条山径、钟声和沿途所见为本作演绎。'),row)
    }else{
      panel.replaceChildren(el('small','入山试　·　'+w.mark!.name),el('p',w.text!.line),row)
    }
    this.button=document.createElement('button');this.button.type='button'
    this.button.onclick=()=>this.next();row.append(this.button)
    panel.hidden=false;panel.scrollTop=0;this.refreshButton()
  }
  private refreshButton(){
    const b=this.button
    if(!b)return
    const ready=this.journal||this.canFinish
    const text=this.journal?'收起舆图':ready?this.walk.text!.button:
      this.walk.beat===0?'回礼中':this.walk.beat===6?'望向山路':'听余音'
    if(text===b.textContent)return
    b.textContent=text;b.disabled=!ready
    if(ready)b.focus({preventScroll:true})
  }
  private show(){
    if(this.closed)return
    const hide=this.hidden||this.active
    this.dressing.show(this.walk.mark,hide)
    if(this.key)this.key.hidden=hide
  }
  hideButton(hide:boolean){this.hidden=hide;this.show()}
  update(time:number,p:Player,dt:number){
    if(this.closed||!Number.isFinite(dt)||dt<0||!Number.isFinite(time))return
    if(this.sinceBell>=0)this.sinceBell+=dt
    if(this.player){
      if(p!==this.player||!this.walk.near(p)){this.close();return}
      this.held+=Math.min(.10,dt);this.refreshButton()
    }else if(!this.journal){
      const w=this.walk,beat=w.beat,lost=w.interrupted
      w.observe(p,dt)
      if(!this.notified&&!this.hidden&&beat===0&&time>.45){
        this.notified=true;this.notify('走到村口，按 F 辞家 · J 看足迹')
      }
      if(lost!==w.interrupted){
        this.notify(w.interrupted?'足迹中断，先折回上一个路标 · J 查看':'接上脚印，继续上山')
      }else if(beat!==w.beat){
        if(w.beat===4)this.notify('左绕枫荫，右行石道 · 两路都到崖脚')
        else if(w.beat===5)this.notify(branchName(w.branch)+' · 前方汇合')
        else if(w.beat===6)this.notify('在木栏前停步，按 F 应试')
        else if(w.beat===8){
          this.sinceBell=0;this.ring()
          this.notify('钟响，时限到了。继续上山，走完最后一段。')
        }
      }
      this.show()
    }
    this.dressing.animate(time,this.sinceBell)
  }
  subject(){return null}
  poseBreath(dt:number,time:number){
    if(!this.player||!this.actor||!this.animator)return
    const p=this.player,a=this.actor
    a.root.position.copy(p.position)
    const turn=this.walk.beat===0?-1.43:this.walk.beat===6 ? .32 : 1.33
    const diff=turn-p.yaw
    a.root.rotation.y=PI-p.yaw-Math.atan2(sin(diff),cos(diff))*T.MathUtils.smoothstep(this.held,0,.59)
    this.animator.update(dt,p,null,time,false,true)
  }
  afterBreathCloth(){/* On the trail both hands stay empty. */}
  stageView(){
    if(!this.player)return null
    const p=this.player.position,k=T.MathUtils.smoothstep(this.held,0,1.55)
    const s=this.lens
    s.shot='hill-'+this.walk.beat
    if(this.walk.beat===0){
      s.eye.set(p.x+2.23,p.y+1.7,p.z+3.26-.32*k)
      s.focus.set(p.x-.8,p.y+.94,p.z-.64);s.fov=48
    }else if(this.walk.beat===6){
      s.eye.set(p.x-.66,p.y+1.36,p.z+3.36)
      s.focus.set(p.x+.74,p.y+1.92+.42*k,p.z-2.19);s.fov=56
    }else{
      s.eye.set(p.x-.91,p.y+1.56,p.z+3.12)
      s.focus.set(p.x+.95,p.y+1.19,p.z-.45);s.fov=52
    }
    return s
  }
  dispose(){
    if(this.closed)return
    this.close();this.closed=true
    this.dressing.dispose();this.css?.remove();this.panel?.remove();this.key?.remove()
  }
}
