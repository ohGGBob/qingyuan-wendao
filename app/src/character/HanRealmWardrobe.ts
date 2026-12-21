import * as T from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import {fitSilkToCoat} from './SweptLocks'
import type {RiverSeams} from './HanTravelTailor'
import {brocade,drape,Pattern,v3 as V} from './HanBrocade'

// These are session-local fittings, not cultivation levels. Reaching a
// realm does not imply that all scenes in it used the same clothing.
export const realmCuts={travel:'原衣',peak:'结丹巅峰',nascent:'元婴初期'} as const
export type RealmCut=keyof typeof realmCuts
type Worn=Exclude<RealmCut,'travel'>

/** Costume defaults for the two standalone combat cards only. These are
 * fittings, not unlocks or an assertion about every scene at that realm. */
export function combatTrialCut(id:string|undefined):Worn|null{
  return id==='core-combat'?'peak':id==='nascent-combat'?'nascent':null
}
type Body=CharacterSculptor['parts']
type Sheet=(u:number,v:number,pad:number)=>T.Vector3
type DressBlock={
  surface:(a:number,y:number,pad?:number)=>T.Vector3
  opening:(y:number)=>number
  radii:(y:number)=>number[]
  shoulders:Sheet[]
}
const {sin,cos,PI,abs,pow}=Math
const {lerp:mix,smoothstep:smooth}=T.MathUtils
const tau=2*PI
const ochre=0xb3a17c,bright=0xf0e3c4,black=0x141b26,bone=0xb4c9e7
const oldGold=0x887c63,blueGold=0x7f8e91
const palettes={
  peak:{folds:[0x424c5a,0x202a39,0xcddcec,0x687a8e,0xb9ac8e],
    seams:[0x323c4a,0x505c70,0x253242,0x394358,0xa69c81],sleeve:0xb4c3d2},
  nascent:{folds:[0x215774,0x1b2b40,0x203650,0x486478,0xac9c82],
    seams:[0x13546a,0x204964,0x19354b,0x6dabc4,0xb6b396],sleeve:0x192c48}
}
type Outfit={sections:T.Mesh[],flow:T.SkinnedMesh[]}

/** The new layers attach outside the unchanged travelling body. Build only
 * on request. Repeated changes reuse one cut per style and no extra lights. */
export class HanRealmWardrobe{
  current:RealmCut='travel'
  private sets=new Map<Worn,Outfit>()
  // Register the single material with the same cel lighting brush at
  // actor startup; no garment geometry or GPU buffer until an explicit fit.
  readonly cloth=brocade()
  constructor(private body:Body,private block:DressBlock,private oldBuckle:T.Group){}
  wear(style:RealmCut){
    if(this.current===style)return
    if(style!=='travel'&&!this.sets.has(style)){
      this.sets.set(style,makeOutfit(this.body,this.block,this.cloth,style))
    }
    for(const [id,set]of this.sets)for(const m of set.sections)m.visible=id===style
    this.oldBuckle.visible=style==='travel'
    // Keep the two loose locks outside the raised plackets. Only the long
    // silver cloak adds a new rear surface underneath the six tied locks.
    fitSilkToCoat(this.body.head,style==='travel'?0:.0146,style==='peak'?.032:0)
    this.current=style
  }
  finish(folds:T.MeshStandardMaterial[],seams:RiverSeams,sleeve:T.MeshStandardMaterial){
    seams[1].visible=this.current==='travel'
    if(this.current==='travel')return
    const ink=palettes[this.current]
    folds.forEach((m,i)=>m.color.setHex(ink.folds[i]))
    seams.forEach((m,i)=>m.color.setHex(ink.seams[i]))
    sleeve.color.setHex(ink.sleeve)
  }
  fall(t:number,air:number){
    if(this.current==='travel')return
    const set=this.sets.get(this.current)!
    const legs=this.body.legs
    const swing=Math.min(1,Math.abs(legs[0].leg.rotation.x-legs[1].leg.rotation.x)*.71)
    const ease=Math.min(.82,.043+Math.abs(air)*.095+.49*swing)
    for(const cloth of set.flow)cloth.morphTargetInfluences![0]=ease*(.88+.12*sin(t*2.74))
  }
}

function makeOutfit(body:Body,draft:DressBlock,mat:T.Material,kind:Worn):Outfit{
  const peak=kind==='peak',name=realmCuts[kind],sections:T.Mesh[]=[],flow:T.SkinnedMesh[]=[]
  function inset(m:T.Mesh,label:string){
    m.name=name+' · '+label
    // May be sewn after the local avatar's original native-layer scan.
    m.userData.qyTailored=true
    // Folded braid is already edged. The body contour pass would outline
    // each intersecting lapel and every little strand of raised embroidery.
    if(label==='玄交襟'||label==='水纹交领')m.userData.celCard=true
    m.castShadow=m.receiveShadow=true
    sections.push(m)
  }
  function sew(parent:T.Object3D,p:Pattern,label:string){
    const m=new T.Mesh(p.geometry(),mat)
    parent.add(m)
    inset(m,label)
  }
  function hem(p:Pattern,label:string,isBack=false,tabardStart=Infinity){
    const m=drape(p.geometry(),mat,body,isBack?'back':'front',tabardStart)
    inset(m,label);flow.push(m)
  }

  const jacket=new Pattern(),belt=new Pattern(),fall=new Pattern()
  crossedFront(jacket,draft,peak)
  buckle(belt,peak)
  for(const {arm,elbow,s} of body.arms){
    const side=s<0?'左':'右',cap=new Pattern(),wrist=new Pattern()
    const shoulder=draft.shoulders[(s+1)/2]
    if(peak){
      veil(cap,shoulder)
      lappet(fall,draft,s)
    }else{
      cloudMantle(jacket,cap,draft,shoulder,s)
      backYoke(jacket,draft,s)
      damask(fall,s)
    }
    bracer(wrist,s,peak)
    sew(arm,cap,side+(peak?'肩披':'肩叠云'))
    sew(elbow,wrist,side+(peak?'菱护腕':'窄束袖'))
  }
  let tabardStart=Infinity
  if(peak){
    const back=new Pattern()
    cloak(back,draft)
    hem(back,'披风',true)
    tabardStart=fall.vertexCount
    frontSeal(fall)
  }else{
    // A pair of short split streamers over the travelling lining. They
    // swing with the existing fan bones, not the shoulders or the hair.
    const back=new Pattern()
    for(const s of [-1,1])windTails(back,s)
    hem(back,'回澜分裾',true)
  }
  sew(body.chest,jacket,peak?'玄交襟':'水纹交领')
  sew(body.waist,belt,peak?'斜绶环扣':'双股玉绦')
  hem(fall,peak?'霜帔与蔽膝':'双襕',false,tabardStart)
  return {sections,flow}
}

function crossedFront(p:Pattern,b:DressBlock,peak:boolean){
  for(const s of [-1,1]){
    const band:Sheet=(u,v,d)=>{
      // Cut the shorter facing on a bias. Its embroidered edge must end
      // under the long placket, never in a square notch over the chest.
      const lo=s>0?.070:.357-(peak?.053:.066)*Math.max(0,u)
      const y=mix(lo,.519,v),a=Math.min(.369,y)-.369
      // Flatten the overlap at the flask pocket before fanning toward
      // the clavicle. Nothing is allowed to stand above the lip of the fold.
      const flare=s>0?smooth(y,.325,.377):1
      const span=mix(.051,peak?.067:.086,flare)
      const r=b.radii(y)[0]
      const phi=b.opening(y)+a*(2.94-2*a*a)+(u*span-.009)/r
      const bed=s>0?.0165:.010-.003*(1-smooth(v,0,.202))
      return b.surface(s*phi,y,bed+(.0018+.0021*flare)*sin(PI*u)+d)
    }
    const ink=peak?0x232735:0x8cc7e7
    p.grid(11,36,(u,v)=>band(u,v,0),ink,.035,
      (u,v)=>.89+.15*sin(u*PI)+.06*cos(tau*u*2.37+v))
    p.grid(5,35,(u,v)=>band(.8+.2*u,v,.0018),peak?0x43515f:0x2c5272,.09)
    p.cord(35,.0017,t=>band(.814,t,.0027),peak?ochre:0x669ab8,.48)
    p.cord(35,.0022,t=>band(.977,t,.0022),peak?0x85949f:0xc0d7df,.4)
    if(peak){
      // Dark silk interlaced at the neck, not pale cloth with a metal stripe.
      for(let i=0;i<4;i++)p.cord(16,.0019,t=>{
        const v=1-(i+t)*(s>0?.080:.208)
        return band(.526+.169*cos(PI*2*t),v,.0027)
      },i%2?ochre:bright)
      p.cord(18,.002,t=>band(.224,t,.0022),0x716c5e)
    }else{
      // Ice-coloured inner lapels over a dark bias tape. Taper one curl
      // into the next to suggest woven waves rather than polygons.
      const stop=s>0?.42:.05
      // Fold back the dark inner facing along the actual neckline. The
      // broad pale silk reads as cloth, not a gold-edged painted stripe.
      const inner:Sheet=(u,v,d)=>{
        const y=mix(.371,.530,v)
        const start=Math.asin(.039*smooth(y,.41,.534)/b.radii(y)[0])
        return b.surface(s*mix(start,b.opening(y)+.033,u),y,.0032+d)
      }
      p.grid(8,24,(u,v)=>inner(u,v,0),0x192740,.061,
        (u,v)=>.98+.27*sin(96*v+8*u)*cos(17*u+v))
      p.cord(22,.0015,t=>inner(.114,t,.0019),0x726c59,.25)
      p.grid(4,24,(u,v)=>band(mix(-.132,.061,u),mix(stop,1,v),.001),
        0x19304a,.04)
      p.grid(4,36,(u,v)=>band(mix(.062,.205,u),v,.0009),
        0xb0d9f5,.035, (u,v)=>.97+.161*sin(PI*u))
      p.cord(28,.0023,t=>band(.055,t,.0025),0x17324c,.08)
      for(let i=0;i<(s>0?3:1);i++){
        const h=s>0?.175:.412
        for(const channel of [0,.106])p.cord(14,.0021,t=>{
          const a=mix(-2.12,2.99,t)
          return band(.475+.219*mix(1,.22,t)*cos(a)+channel,
            .909-h*(i+.7+.46*sin(a)),.0023)
        },channel?0x69a4c5:0x4c8bb0,.12)
      }
    }
  }
}

function buckle(p:Pattern,peak:boolean){
  // Goldwork wraps the curved sash, including the lower, offset clasp.
  const at=(x:number,y:number,pad:number)=>V(x,y,-.145*Math.sqrt(1-(x/.19)**2)-pad)
  if(peak){
    const belt:Sheet=(u,v,pad)=>{
      const x=mix(-.163,.061,v),y=mix(.131,.021,v)+u*.043-.007*sin(PI*v)
      // Run under the outer silver lap and tuck under the buckle itself.
      // Raw end lies below both the silver front and dark under-robe.
      // Bring it up where the lap opens; a loose knot can then sit proud
      // of the sash without the far end poking through when viewed obliquely.
      const tuck=smooth(v,.22,.416)*(1-.52*smooth(v,.82,1))
      return at(x,y,pad+.002+.009*tuck+.003*sin(u*PI)-.013*(1-tuck)-.048*(1-smooth(v,.22,.377)))
    }
    p.grid(8,28,(u,v)=>belt(u,v,0),0x303646,.13)
    for(const u of [.058,.176,.908])p.cord(28,u===.176?.0016:.0023,t=>belt(u,t,.0017),
      u===.176?0x6b8392:ochre,.62)
    for(const s of [-1,1])p.cord(12,.0022,t=>belt(.53+s*.238*sin(PI*t),.461+.133*t,.0018),oldGold)
    p.grid(22,4,(u,v)=>at(.061+.034*v*sin(tau*u),.022+.034*v*cos(tau*u),.019),black,.37)
    p.cord(26,.007,t=>at(.061+.029*sin(tau*t),.022+.030*cos(tau*t),.022),bright,.96,7)
    p.cord(24,.002,t=>at(.061+.019*sin(tau*t),.022+.019*cos(tau*t),.023),ochre)
  }else{
    for(const s of [-1,1])p.cord(30,.0034,t=>{
      const x=mix(-.14,.14,t)
      return at(x,.036+s*.018*cos(x*14),.0025)
    },blueGold,.32)
    const diamond=(u:number,v:number,d:number)=>at(.056+u*.031,.028+v*.026,d)
    p.grid(22,5,(u,v)=>diamond(v*sin(u*tau),v*cos(u*tau),.013-.009*v*v),0x345e64,.22)
    p.cord(22,.004,t=>diamond(sin(t*tau),cos(t*tau),.006),0xb3ac94)
    for(const s of [-1,1])p.cord(12,.0019,t=>diamond(.5*sin(PI*t),s*.69*cos(PI*t),.014),0x85a199,.41)
  }
}

function bracer(p:Pattern,s:number,peak:boolean){
  const face:Sheet=(u,v,d)=>{
    const a=s*mix(-.65,2.88,u),edge=cos((u-.5)*PI)
    const y=mix(-.241-.022*edge,(peak?-.085:-.134)-.033*(1-edge),v)
    // The back of the sleeve has the deepest gathered silk when
    // bending the elbow. Give only that sector room, not the whole wrist.
    const fold=.015*smooth(u,.59,.97)*smooth(y,-.18,-.141)
    const r=.039+.017*smooth(y,-.267,-.173)+.004*smooth(y,-.183,-.086)
      +.003*edge+.004*Math.exp(-(((y+.15)/.026)**2))+fold+d
    return V(sin(a)*r,y,.001+.008*v-cos(a)*(r+.005+.004*v))
  }
  p.grid(18,12,(u,v)=>face(u,v,0),peak?0x23252f:0x183352,.19,
    (u,v)=>.9+.12*cos(6*PI*u+v)*sin(PI*v))
  // Fold the leather over the cloth. The inside of the elbow is left
  // unarmoured; a short return is enough to close all four cut edges.
  for(const edge of [0,1]){
    p.grid(18,2,(u,v)=>face(u,edge,-v*(edge?.021:.009)),black,.08)
    p.grid(12,2,(u,v)=>face(edge,u,-v*(.007+.011*u)),black,.08)
  }
  for(const y of [.008,.963])p.cord(18,.0026,t=>face(t,y,.0016),peak?ochre:bone,.84)
  for(const x of [.01,.96])p.cord(11,.0024,t=>face(x,t,.0005),0x77746a)
  if(peak){
    for(const [x,y]of [[.25,.35],[.48,.74]]){
      const gem=(u:number,v:number)=>face(x+.145*v*sin(tau*u),y+.17*v*cos(tau*u),.005+.006*(1-v))
      p.grid(4,3,gem,ochre,.84)
      p.cord(4,.0026,t=>gem(t,1),bright)
      p.cord(4,.0014,t=>gem(t,.57),black)
    }
  }else{
    for(let i=1;i<4;i++)p.cord(16,.0018,t=>face(t,.17*i+.15*t,.0019),
      i===3?0xc5b490:0x587d9d,.56)
  }
}

// PEAK · cool silver tippet, separate dark back cape, black/gold cuffs.
// Front strips are sewn continuously from the shoulder to the split below
// the belt. The belt itself stays visible between them while the legs turn.
function lappet(p:Pattern,b:DressBlock,s:number){
  const at:Sheet=(u,v,d)=>{
    const y=mix(-.604-.037*u+.011*s,.500-.018*u,v),w=smooth(-y,-.05,.585)
    const rip=.006*sin(u*PI*3.2+.8*v)+.003*cos(u*PI*7.2-.9*v)
    const q=mix(.094,.178,u)+.018*smooth(y,.12,.445)
    // Dart on the outside of the knee panel: let fingertips pass on
    // the backswing without trimming the long hem or widening the pose.
    const dart=.0135*smooth(u,.16,.96)*Math.exp(-(((y+.254)/.135)**2))
    const thigh=V(s*(q+.031*w+.026*w*u-dart),y,
      -.154+.061*u-.017*sin(u*PI)-.042*w-rip-d)
    if(y<=-.012)return thigh
    const cy=y-.013
    const angle=mix(.598,1.116,u)+.11*smooth(cy,.282,.490)
    const chest=b.surface(s*angle,cy,.019+d+rip)
    chest.y=y
    return thigh.lerp(chest,smooth(y,-.012,.17))
  }
  // An unbroken return over the clavicle. Begin on the same bias and
  // duplicate the final row so the moving chest cannot reveal a cut seam.
  const saddle:Sheet=(u,v,d)=>{
    const start=at(u,1,d)
    const y=mix(start.y,.489-.011*u,v)+(.031-.022*u)*sin(PI*v)
    const a=mix(.706+.518*u,2.36-.521*u,v)
    const to=b.surface(s*a,y-.013,.022+.003*sin(8*u+v)+d)
    to.z+=.022*v*v;to.y=y
    return start.lerp(to,smooth(v,0,.46))
  }
  p.grid(18,12,(u,v)=>saddle(u,v,0),0xafbed0,.093,
    (u,v)=>.89+.113*cos(u*PI*3.2+v))
  for(const x of [.075,.91])p.cord(14,.0027,t=>saddle(x,t,.0023),x===.075?bone:ochre,.5)
  const fold=(u:number,v:number)=>.8+.148*cos(u*PI*3.2+v)+.078*sin(u*PI*7.2)
  p.grid(18,38,(u,v)=>at(u,v,0),0xa9bfdc,.08,fold)
  p.grid(3,38,(u,v)=>at(.88+.118*u,v,.0015),0x70849c,.10)
  p.cord(40,.0029,t=>at(.075,t,.0025),0xe1e8ee,.4)
  p.cord(38,.0022,t=>at(.91,t,.0025),0xb6c4cf,.23)
  p.cord(16,.0028,t=>at(t,.018,.003),0xb4c3d5,.33)
  for(let j=0;j<3;j++)p.cord(15,.0019,t=>{
    const q=t*tau
    return at(.29+.11*cos(q),.059+.068*j+.034*sin(q),.004)
  },0xced7db,.31)
}

function veil(p:Pattern,cap:Sheet){
  const folds:Sheet=(u,v,d)=>{
    const depth=.006+.007*sin(PI*(3*v-.18*sin(u*PI)))**2
    return cap(u,v,depth+d)
  }
  p.grid(27,18,(u,v)=>folds(u,v,0),0xaec5df,.11,(_,v)=>.84+.16*cos(v*tau*3.1))
  p.cord(28,.003,t=>folds(t,.05,.001),0x454b51,.6)
  p.cord(28,.0021,t=>folds(t,.11,.001),ochre)
  for(const v of [.31,.64,.9])p.cord(28,.002,t=>folds(t,v,.0017),0xe5e5e6,.18)
}

function cloak(p:Pattern,b:DressBlock){
  const at:Sheet=(u,v,pad)=>{
    const side=2*u-1
    const y=mix(-.652+.085*side*side+.012*cos(10*side),.506-.027*side*side,v)
    const f=smooth(-y,-.25,.66)
    const fold=(.007+.012*f)*cos(27*side+.56*sin(7*v))+.004*sin(48*side)
    const lower=V(side*(.176+.159*f),y,
      .148+.119*f-.039*side*side+fold+pad)
    if(y<=.035)return lower
    const high=b.surface(PI-1.256*side,y-.013,.018+.5*fold+pad)
    high.y=y
    high.z+=.014+.024*side*side
    return lower.lerp(high,smooth(y,.035,.247))
  }
  p.grid(46,28,(u,v)=>at(u,v,0),0x344565,.036,
    (u,v)=>.86+.19*cos(54*u+.54*sin(7*v))+.11*sin(7*v))
  for(const s of [0,1]){
    const edge=(q:number)=>Math.abs(s-q)
    p.grid(5,30,(u,v)=>at(edge(.058*u),v,.0018),0x798fa8,.10)
    p.cord(30,.0034,v=>at(edge(.059),v,.0023),0x9a8463)
    p.cord(30,.0026,v=>at(edge(.014),v,.0023),bone,.48)
  }
  p.cord(48,.0032,t=>at(t,.025,.0022),ochre)
  // Leave the hilt and shoulder fastening clear. One low vertical register
  // of interwoven loops is legible behind a moving actor.
  for(let i=0;i<4;i++)for(const s of [-1,1])p.cord(23,.0029,t=>{
    const a=t*PI
    return at(.5+s*(.035+.073*sin(a*2)),.080+i*.108+.109*t,.0034)
  },i%2?0x9d956f:0x6c7885,.63)
}

function frontSeal(p:Pattern){
  const at:Sheet=(u,v,d)=>V(-.052+.097*u+.005*sin(v*PI),
    mix(-.509+.044*abs(2*u-1),.017,v),-.161-.021*(1-v)-.003*cos(9*u)-d)
  p.grid(12,19,(u,v)=>at(u,v,0),0x28354b,.2)
  for(const x of [.084,.916])p.cord(18,.0021,v=>at(x,v,.001),blueGold,.57)
  for(let i=0;i<3;i++)for(const s of [-1,1])p.grid(4,23,(u,v)=>{
    const a=v*PI
    const x=.489+s*(.216*sin(a*2)+.037*u+.074*sin(a))
    return at(x,.118+i*.248+.25*v,.002+.0025*sin(PI*u))
  },s>0?0xb9ab92:0x9faec2,.54)
}

// NASCENT · deep blue under-robe, pale crossed collar, concentric swept
// cloud ornaments. No combat carapace or shoulder enlargement.
// A rolled metal binding is a little folded channel, not a tube drawn on
// top of a sleeve. A wide burnished face, dark bevel and turned-under lip
// remain readable when the camera sees a shoulder in profile.
function roll(p:Pattern,steps:number,at:Sheet,depth:number,cold=false){
  const profile=[-.12,.37,.86,1,.74,.17,-.12]
  const bronze=[0x534d42,0x877551,0xd3c39e,0xf4ebd4,0xd9c79f,0x918365,0x665c4a]
  const silver=[0x454a47,0x85836c,0xc3bfaa,0xf5f1db,0xe1ddbd,0x979479,0x6a6253]
  p.grid(steps,6,(u,v)=>at(u,v,profile[Math.round(v*6)]*depth),
    (_,v)=>(cold?silver:bronze)[Math.round(v*6)],.86)
}

function cloudMantle(p:Pattern,arm:Pattern,b:DressBlock,cap:Sheet,s:number){
  // Main teal facing with a broad braided inner fold. Keep a strip of
  // negative space between the collar and folded shoulder ornaments.
  const facing:Sheet=(u,v,d)=>{
    const y=mix(.073+.012*u,.491-.025*u,v)
    const a=mix(.568,.832,v)-.166*sin(v*PI)+mix(-.118,.295,u)
    return b.surface(s*a,y,.012+.004*sin(u*PI)+d)
  }
  p.grid(13,32,(u,v)=>facing(u,v,0),0x144862,.09,
    (u,v)=>.94+.074*sin(PI*6*u+v))
  roll(p,34,(t,k,d)=>facing(.02+.3*k+.022*sin(16*t),t,d+.002),.005,true)
  roll(p,30,(t,k,d)=>facing(.816+.173*k,t,d+.002),.0038)
  for(let i=0;i<3;i++){
    const h=.226
    roll(p,18,(t,k,d)=>{
      const theta=mix(-2.39,4.49,t),r=(1-.835*t)*(.225-.146*k)
      return facing(.557+r*sin(theta),h*(i+.653+2.12*r*cos(theta)),d+.0035)
    },.0034,i===1)
  }
  // Return to the neck from the armhole in three fluted arcs. They hang
  // from the torso, while matching rolls on the other side move with the arm.
  for(let i=0;i<3;i++){
    roll(p,24,(t,k,d)=>{
      // Fold both cut ends invisibly under the yoke rather than leaving
      // open strips at the neck and at the arm seam in a three-quarter view.
      const join=smooth(t,0,.227)*smooth(1-t,0,.185)
      const a=.814+.093*i+(.589+.043*i)*t
      const drop=.065+.017*i
      const width=.017-.0022*i
      const y=.466-.018*i-drop*sin(PI*t)+.009*t
        +(k-.5)*width*(.33+.67*join)
      return b.surface(s*a,y,.0175+.0016*i+d-.024*(1-join))
    },.0047-.0006*i,i!==1)
  }
  const fold:Sheet=(u,v,d)=>{
    const low=.067+.065*sin(PI*u)*sin(PI*u)
    const high=.996-.055*sin(PI*u)
    return cap(u,mix(low,high,v),.004+.0026*sin(PI*v)+d)
  }
  arm.grid(28,17,(u,v)=>fold(u,v,0),0x17536e,.15,
    (u,v)=>.91+.129*cos(v*PI*2.5)+.051*sin(19*u))
  roll(arm,29,(t,k,d)=>fold(t,.745+.22*k,d+.0019),.0064,true)
  roll(arm,29,(t,k,d)=>fold(t,.012+.097*k,d+.0018),.0039)
  for(const offset of [0,.49])for(let i=0;i<3;i++){
    // Each return has a different taper and elevation. The widest lip
    // stands only 7 mm proud of the existing cap, not an extra shoulder.
    roll(arm,23,(t,k,d)=>{
      const f=pow(sin(PI*t),.82),w=(.158-.018*i)*(.58+.42*f)
      const u=offset+.013+.472*t
      const y=.811-(.616-.202*i)*f+.055*t
      const join=smooth(t,0,.117)*smooth(1-t,0,.117)
      return fold(u,y+w*(k-.5),.0014+.00044*i+d-.009*(1-join))
    },.0063-i*.0012,i!==1)
  }
}

function damask(p:Pattern,s:number){
  const at:Sheet=(u,v,d)=>{
    const f=1-v
    const x=.038+.108*u+.024*f
    return V(s*x,mix(-.436-.098*u+.028*s,.011,v),
      -.155+.036*pow(u,2)-.019*f-.008*sin(8*u+2*v)-d)
  }
  p.grid(16,21,(u,v)=>at(u,v,0),0x155573,.074,(u,v)=>.93+.115*cos(13*u+1.8*v))
  for(const x of [.058,.92])p.cord(22,.0024,t=>at(x,t,.002),x===.058?0x6988a0:blueGold,.24)
  p.cord(18,.0029,t=>at(t,.034,.0015),0x96aebc,.32)
  for(let i=0;i<2;i++){
    p.cord(21,.0029,t=>{
      const a=mix(-2.4,5.47,t),r=mix(1,.061,t)
      return at(.508+.34*r*sin(a)+.093*r*cos(a),.172+.15*i+.126*r*cos(a)-.023*r*sin(a),.0028)
    },i===1?0x476f8a:0x658b9d,.21)
  }
}

// Continue the two outermost folds of the cuff-facing yoke round the
// shoulder. Leave the centre uncovered under the tied locks. Fabric and
// thread share the chest batch; neither changes the actor's shoulder width.
function backYoke(p:Pattern,b:DressBlock,s:number){
  const at:Sheet=(u,v,d)=>{
    const turn=smooth(u,.04,.94)
    const a=mix(1.67,2.92,u)-.05*sin(PI*v)
    const y=mix(.358-.154*turn+.034*sin(tau*u),.475-.013*sin(PI*u),v)
    const tuck=.012*(1-smooth(u,0,.075))
    return b.surface(s*a,y,.010+.0026*sin(PI*v)+d-tuck)
  }
  p.grid(24,10,(u,v)=>at(u,v,0),0x16516a,.088,
    (u,v)=>.96+.09*cos(11*u-8*v)+.075*sin(5*u+17*v))
  // On the way back each silver edge divides into a narrow rolled fret and
  // a darker, tapering gouache echo rather than a stripe across the spine.
  roll(p,26,(t,k,d)=>at(t,.008+.069*k,d+.0006),.0036,true)
  for(let j=0;j<2;j++){
    roll(p,28,(t,k,d)=>{
      const loop=.5-.5*cos(PI*t),c=.11+.172*j
      const u=.016+(.893-.215*j)*loop
      const v=.86-c-(.39-.13*j)*sin(PI*t)+.055*k-.228*t
      return at(u,v,.0019+d-.006*(1-smooth(t,0,.151)))
    },.0034-.0006*j,j===0)
  }
  // An open curl on the wider inner panel, drawn towards the spine.
  p.cord(28,.0021,t=>{
    const a=mix(2.91,9.99,t),r=1-.9*t
    return at(.618+.205*r*cos(a),.613+.243*r*sin(a),.0014)
  },0x85a7b4,.44)
}

// The inside edge opens below the saddle. Width remains within the old
// riding skirt beside a passing hand; only the two cut ends extend lower.
// The rendered skin, braid and dye share the SAME warp/weights and morph.
function windTails(p:Pattern,s:number){
  const at:Sheet=(u,v,d)=>{
    const t=1-v,w=smooth(t,.02,.98)
    const foot=.644+.053*sin(PI*u)-.083*u+.015*s
    const x=.008+.114*u+w*(.026+.091*u)-.011*sin(PI*t)
    const roll=(.003+.006*w)*cos(u*11.5+1.4*t)+.002*sin(22*u-2*t)
    const depth=.135+.106*t-.043*u*u+roll+.008*sin(PI*t)+d
    return V(s*x,mix(.025,-foot,t),depth)
  }
  p.grid(15,27,(u,v)=>at(u,v,0),0x154c68,.065,
    (u,v)=>.913+.117*cos(11.5*u-1.4*v)+.077*sin(22*u+2*v))
  p.grid(4,27,(u,v)=>at(.798+.2*u,v,.0014),0x1b344f,.061)
  for(const u of [.03,.794,.948])p.cord(28,u===.794?.0032:.0023,t=>at(u,t,.002),
    u===.794?0xa6bdbb:u===.03?0x7697a8:0xb59b72,u===.948?.71:.33)
  p.cord(19,.0027,u=>at(u,.021,.0021),0x9cb6c6,.39)
  // Two tapering waves in the same measured gap as the embroidered cuffs.
  // Keep the upper half quiet so the knot stays readable behind the sash.
  for(let j=0;j<2;j++){
    const wave:Sheet=(t,k,d)=>{
      const a=mix(-1.36,5.24,t),r=1-.88*t
      const fraction=r*(.315+.064*k)
      return at(.409+fraction*cos(a),.213+.189*j+.403*fraction*sin(a)-.071*r+.009*k,.0023+d)
    }
    p.grid(24,3,(u,v)=>wave(u,v,.0013*sin(PI*v)),j?0x40798d:0x72a4b8,.26)
    p.cord(24,.0019,u=>wave(u,.93,.0007),j?0x6c9fb1:0xb8c1ae,.48)
  }
}
