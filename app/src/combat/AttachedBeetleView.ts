import {
  Group,Vector3 as V,Mesh,Object3D,MeshStandardMaterial,MeshBasicMaterial,
  BoxGeometry,DodecahedronGeometry,SphereGeometry,RingGeometry,DoubleSide,AdditiveBlending,
  type Material,type BufferGeometry,
} from 'three'
import {makeTrialFigure} from './LowArts'
import {beetleTiming as T,type AttachedBeetleCore as Rules} from './AttachedBeetleCore'
const {PI,sin,cos,min,max}=Math
const stone=new DodecahedronGeometry(1,0),block=new BoxGeometry(),orb=new SphereGeometry(1,12,8)
const rim=new RingGeometry(.93,1,42)
const tint=(color:number,emissive=0)=>new MeshStandardMaterial({color,emissive,roughness:.83})
const glow=(color:number,opacity=1)=>new MeshBasicMaterial({color,opacity,transparent:opacity<1,side:DoubleSide,
  ...(opacity<1?{blending:AdditiveBlending,depthWrite:false}:{})})
function mesh<M extends Material>(root:Object3D,g:BufferGeometry,m:M,x:number,y:number,z:number,a:number,b:number,c:number){
  const o=new Mesh(g,m);o.position.set(x,y,z);o.scale.set(a,b,c);root.add(o);return o
}
const group=(root:Object3D)=>{const g=new Group();root.add(g);return g}
const shoesOf=(figure:Group)=>figure.children.filter((o):o is Mesh<BoxGeometry> =>
  o instanceof Mesh&&o.geometry instanceof BoxGeometry&&o.position.y<.2)
const vec=(x=0,y=0,z=0)=>new V(x,y,z)

/** All props are private to this rehearsal. The camera never enters the cave. */
export class AttachedBeetleView{
  readonly root=new Group()
  readonly walkers=[makeTrialFigure(0x287f74),makeTrialFigure(0x9b6b4f),makeTrialFigure(0x606777)]
  readonly shoes=shoesOf(this.walkers[0])
  readonly soles=this.shoes.map(o=>({rest:o.position.clone(),half:vec(o.geometry.parameters.width,o.geometry.parameters.height,o.geometry.parameters.depth).multiplyScalar(.5)}))
  private readonly followers=this.walkers.slice(1).map(shoesOf)
  readonly insect=group(this.root)
  readonly marker=group(this.root)
  readonly door=group(this.root)
  private readonly leaves:Group[]=[]
  private readonly lamps=[glow(0xffc566),glow(0xffc566)]
  private readonly iris=glow(0x79bead,.56)
  private readonly highlight=glow(0xffde81,.62)
  private readonly light=glow(0xffd776,.17)
  private readonly gold=glow(0xffe692)
  private readonly wisp=glow(0xfdfa9e,.68)
  private readonly vein=glow(0xe2f6bc,.58)
  private readonly trail=Array.from({length:10},()=>mesh(this.root,orb,this.wisp,0,0,0,.042,.042,.042))
  private readonly motes=Array.from({length:12},()=>mesh(this.root,orb,this.vein,0,0,0,.03,.03,.03))
  private readonly echoes=Array.from({length:3},()=>mesh(this.root,rim,glow(0xeed790,.81),0,0,0,.2,.22,1))
  private readonly thread=Array.from({length:22},()=>mesh(this.marker,orb,this.highlight,0,0,0,.021,.014,.063))
  private readonly lens=mesh(this.marker,rim,this.highlight,0,0,0,.31,.31,1)
  private readonly point=mesh(this.marker,orb,this.gold,0,0,0,.032,.032,.032)
  private readonly track=vec()
  private t=0
  private timeInPhase=0
  private last=''
  constructor(){
    if(this.shoes.length!==2)throw new Error('Companion shoes missing')
    this.root.name='神念附灵・山门外'
    this.walkers.forEach((w,i)=>{
      this.root.add(w)
      for(const p of w.children){
        if(p instanceof Mesh&&p.material instanceof MeshStandardMaterial)p.material.emissive.copy(p.material.color).multiplyScalar(.27)
      }
      mesh(w,block,tint(i?0xa19888:0xfcde93,0x453012),0,.95,-.211,.08,.68,.024)
    })
    const ochre=tint(0x915c1f,0x6b3903),shell=tint(0xd4a448,0x8c6209),wing=glow(0xffce64,.42)
    mesh(this.insect,orb,ochre,0,0,.075,.043,.03,.03)
    mesh(this.insect,orb,shell,0,0,0,.057,.04,.079)
    mesh(this.insect,orb,this.gold,0,.035,0,.008,.007,.064)
    mesh(this.insect,orb,this.light,0,0,0,.135,.115,.14)
    for(const s of [-1,1]){
      const g=group(this.insect);this.leaves.push(g)
      mesh(g,orb,wing,s*.063,.013,-.022,.079,.006,.038).rotation.y=s*.4
    }
    const rock=tint(0x505e61,0x141b1b),slate=tint(0x354955),lintel=tint(0x6e5135),brass=tint(0x977954,0x3c2e12)
    // Recessed porch with two distinct amber lamps. Their fall marks elapsed
    // practice time, not a live indicator of who is speaking.
    for(const s of [-1,1]){
      mesh(this.door,stone,rock,s*2.34,1.01,-.69,1.31,2.15,1.39).rotation.z=s*.22
      mesh(this.door,stone,slate,s*2.93,.48,.35,.87,1.28,.76)
      mesh(this.door,block,lintel,s*1.35,1.18,0,.18,2.89,.34)
      mesh(this.door,block,brass,s*1.35,.24,.008,.26,.085,.39)
      mesh(this.door,block,brass,s*1.35,2.34,.008,.30,.081,.41)
      mesh(this.door,block,brass,s*1.08,2.34,.28,.02,.48,.024)
      mesh(this.door,orb,this.lamps[s<0?0:1],s*1.08,2.05,.28,.12,.207,.12)
      mesh(this.door,block,brass,s*1.08,1.84,.28,.16,.037,.16)
      mesh(this.door,block,lintel,s*1.08,1.737,.28,.024,.17,.025)
    }
    mesh(this.door,block,glow(0x121f20),0,1.18,-.47,2.85,2.92,.12)
    mesh(this.door,block,lintel,0,2.58,0,3.36,.163,.53)
    mesh(this.door,block,slate,0,2.79,0,3.9,.28,1.43)
    mesh(this.door,block,brass,0,2.67,.74,3.88,.048,.04)
    mesh(this.door,stone,rock,0,3.04,-.77,2.49,.81,1.15)
    mesh(this.door,block,this.iris,0,1.18,.04,2.49,2.47,.027)
    this.lens.rotation.x=-PI/2
  }
  update(r:Rules,p:V,yaw:number,dt:number){
    if(this.last!==r.phase){this.timeInPhase=0;this.last=r.phase}
    this.timeInPhase+=dt;this.t+=dt
    const phase=r.phase,t=this.t,inGate=r.age>=T.enter-1e-7,age=this.timeInPhase
    this.door.position.copy(r.gate)
    this.iris.visible=inGate;this.iris.opacity=.33+.08*cos(t*2.3)
    for(let i=0;i<2;i++){
      const dim=inGate&&r.age>=T.enter+(i+1)*T.wait/2-1e-7
      this.lamps[i].color.set(dim?0x624024:0xffc566)
    }
    const lead=this.walkers[0]
    lead.visible=!inGate;lead.position.copy(r.carrier);lead.rotation.y=r.facing
    this.shoes.forEach((shoe,i)=>shoe.position.copy(r.shoes[i].local))
    this.followers.forEach((shoes,i)=>{
      const o=this.walkers[i+1],u=min(1,r.age/(T.enter-1.55+i*.80))
      o.visible=u<1
      o.position.copy(r.gate);o.position.x+=(i?.75:-1.52)*(1-u);o.position.z+=(i?3.02:2.24)*(1-u)
      o.position.y=r.field.ground(o.position.x,o.position.z)
      o.rotation.y=PI+(i?.23:-.51)
      shoes.forEach((foot,k)=>{
        const swing=r.age*6.8+k*PI
        foot.position.z=.042-.079*cos(swing)
        foot.position.y=.083+.039*max(0,sin(swing))
      })
    })
    this.marker.visible=phase==='primed'||phase==='idle'
    if(this.marker.visible){
      // A player-facing ground projection, never a snap-to-carrier marker.
      const sx=sin(yaw),sz=-cos(yaw)
      const along=(o:Object3D,d:number,up:number)=>{
        const x=p.x+sx*d,z=p.z+sz*d
        o.position.set(x,r.field.ground(x,z)+up,z)
      }
      const depth=sz<-.4?max(2.3,min(6.7,(r.origin.z-T.row-p.z)/sz)):T.row
      const active=phase==='primed'
      this.highlight.opacity=active?.84:.29
      this.thread.forEach((o,i)=>{along(o,1.07+((i/22+t*.21)%1)*(depth-1.07),.037);o.rotation.y=-yaw})
      along(this.lens,depth,.044);along(this.point,depth,.051);this.point.visible=active
    }
    const moving=phase==='outbound'||phase==='returning',attached=phase==='riding'
    this.insect.visible=phase==='primed'||moving||attached||phase==='underDoor'&&age>.42
    this.insect.position.copy(r.bug)
    this.insect.rotation.y=moving&&this.track.distanceToSquared(r.bug)>.00001?Math.atan2(r.bug.x-this.track.x,r.bug.z-this.track.z):yaw
    this.insect.scale.setScalar(attached?.48:1)
    this.light.opacity=attached?.72:.26+.10*cos(10*t)
    this.leaves.forEach((g,i)=>{g.rotation.z=(i?1:-1)*(attached?1.46:.9*sin(51*t))})
    // The trail is made of previously occupied positions. It stops at the
    // threshold; no hidden locus, path, line or subtitle is exposed indoors.
    for(let i=this.trail.length-1;i>=0;i--){
      const o=this.trail[i]
      o.visible=moving&&age>.013*i
      if(o.visible)o.position.copy(i?this.trail[i-1].position:r.bug)
      else o.position.copy(r.bug)
      o.scale.setScalar(.038*(1-.074*i))
    }
    this.track.copy(r.bug)
    const burst=phase==='primed'||phase==='riding'||phase==='sleeved'||phase==='heard'
    this.motes.forEach((o,i)=>{
      o.visible=burst&&age<.68
      if(o.visible){
        const d=sin(PI*age/.68)*(.135+(i%3)*.06),a=i*2.399+age*4
        o.position.copy(r.bug);o.position.x+=cos(a)*d;o.position.z+=sin(a)*d;o.position.y+=age*.42+sin(i*5)*d*.7
      }
    })
    this.echoes.forEach((o,i)=>{
      const progress=age*1.06-i*.15
      o.visible=phase==='heard'&&progress>=0&&progress<1
      if(o.visible){
        o.position.copy(r.bug);o.rotation.y=-yaw;o.position.y+=.1+progress*.39
        o.scale.setScalar(.053+.43*progress);o.material.opacity=.84*(1-progress)
      }
    })
  }
}
