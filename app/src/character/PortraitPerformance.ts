import * as T from 'three'
import type {CharacterSculptor,FaceParams} from './CharacterSculptor'

export type PortraitRole='father'|'physician'|'broad'|'youth'|'traveller'|'dockBroker'|'dockStrongman'|'coveredPorter'
  |'blueGuest'|'ochreGuest'|'huntRider'|'houseLady'|'youngMiss'
export type PortraitMood='rest'|'listen'|'speak'|'tense'
export type Profile={
  features:Partial<FaceParams>; cloth:string[]; tone:[number,number,number]
  age:number; arch:number; fullness:number; phase:number; brow:string
}

// Original, reusable casting presets. Roles affect only the rendered portrait;
// no editable slider state, quest logic or save data is written here.
export const portraits:Record<PortraitRole,Profile>={
  // These are generic wardrobe/face studies. Fabric cuts, hair fastenings
  // and posture are art direction, not biography or progression metadata.
  // A family likeness: same nasal bridge, hair pigment and cant of the
  // outer eye. The elder's eyes are narrower and her jaw is better defined.
  houseLady:{
    features:{width:-.22,chin:.48,tilt:.018,eyes:.51,brow:-.27,nose:-.30,warm:.09,
      iris:0,hair:1,hairColor:'#211823',build:-.56,shoulder:-.71,height:-.42},
    cloth:['#773c50','#392437','#efd7b2','#975546','#cca061'],
    tone:[.544,.434,.381],age:.192,arch:.729,fullness:.014,phase:1.11,brow:'#34202b'
  },
  youngMiss:{
    features:{width:-.31,chin:.54,tilt:.017,eyes:.994,brow:-.39,nose:-.46,warm:.02,
      iris:0,hair:1,hairColor:'#211823',build:-.94,shoulder:-.93,height:-.95},
    cloth:['#71a495','#1f4146','#f7e3bf','#ae5f4c','#dfb671'],
    tone:[.601,.507,.461],age:0,arch:.672,fullness:.047,phase:3.57,brow:'#34202b'
  },
  blueGuest:{
    features:{width:.37,chin:-.13,tilt:.15,eyes:.71,brow:.21,nose:.29,warm:.15,
      iris:0,hair:1,hairColor:'#20202b',build:.29,shoulder:.38,height:.35},
    cloth:['#386691','#173752','#dbe4db','#769dad','#b5b28b'],
    tone:[.845,.758,.70],age:.13,arch:1.53,fullness:.006,phase:1.29,brow:'#241f23'
  },
  ochreGuest:{
    features:{width:-.17,chin:.044,tilt:-.016,eyes:-.12,brow:-.25,nose:.41,warm:.29,
      iris:0,hair:0,hairColor:'#2b241f',build:-.095,shoulder:.01,height:.076},
    cloth:['#c9984c','#554234','#eee0ad','#b37230','#a69865'],
    tone:[.784,.724,.643],age:.27,arch:1.09,fullness:-.018,phase:4.01,brow:'#39291d'
  },
  huntRider:{
    features:{width:-.425,chin:.71,tilt:.45,eyes:.55,brow:.037,nose:-.44,warm:-.12,
      iris:0,hair:1,hairColor:'#231928',build:-.795,shoulder:-.9,height:-.47},
    cloth:['#b2382f','#36243d','#f6d5ab','#67456e','#b69061'],
    tone:[1.084,1.026,1.014],age:0,arch:.71,fullness:.009,phase:3.02,brow:'#372431'
  },
  dockBroker:{
    features:{width:-.49,chin:.32,tilt:.16,eyes:-.76,brow:.11,nose:.51,warm:.23,
      iris:0,hair:1,hairColor:'#342821',build:-.76,shoulder:-.62,height:-.38},
    cloth:['#997449','#39474a','#bcaa80','#627171','#a9845f'],
    tone:[.712,.639,.577],age:.51,arch:.94,fullness:-.039,phase:5.65,brow:'#382b23'
  },
  dockStrongman:{
    features:{width:.88,chin:-.96,tilt:-.17,eyes:-.40,brow:.32,nose:-.17,warm:.37,
      iris:0,hair:1,hairColor:'#271e1d',build:1.06,shoulder:.67,height:.74},
    cloth:['#464a4f','#2d3034','#b9a683','#754137','#9a764d'],
    tone:[.368,.286,.242],age:.53,arch:1.58,fullness:.064,phase:3.89,brow:'#231d1e'
  },
  coveredPorter:{
    features:{width:.73,chin:-.72,tilt:-.34,eyes:-.51,brow:-.66,nose:-.34,warm:-.26,
      iris:0,hair:2,hairColor:'#1b1b21',build:.94,shoulder:.88,height:1.21},
    cloth:['#355c46','#1e362e','#728873','#527559','#856446'],
    tone:[.604,.547,.479],age:.09,arch:1.15,fullness:.036,phase:.48,brow:'#282226'
  },
  traveller:{
    features:{width:.09,chin:.11,tilt:.03,eyes:-.16,brow:-.14,nose:.12,warm:.14,
      iris:0,hair:1,hairColor:'#29242a',build:.11,shoulder:.12,height:-.16},
    cloth:['#706e57','#4a4535','#d2c6a7','#998761','#694937'],
    tone:[.87,.84,.81],age:.23,arch:1.05,fullness:.012,phase:.2,brow:'#392f28'
  },
  father:{
    features:{width:.68,chin:-.9,tilt:-.62,eyes:-.53,brow:-.61,nose:.32,warm:.53,
      iris:0,hair:1,hairColor:'#483a32',build:.48,shoulder:.45,height:-.24},
    cloth:['#865038','#46362d','#d3bb91','#ac8157','#865b3d'],
    tone:[.68,.64,.62],age:.69,arch:1.24,fullness:.04,phase:.9,brow:'#412e23'
  },
  physician:{
    features:{width:-.54,chin:.08,tilt:.11,eyes:-.83,brow:.37,nose:.92,warm:-.31,
      iris:0,hair:1,hairColor:'#797774',build:-.67,shoulder:-.23,height:-.015},
    cloth:['#304846','#212c30','#b5b2a4','#6a766d','#84694a'],
    tone:[.89,.88,.76],age:1,arch:1.41,fullness:-.061,phase:2.21,brow:'#524f4b'
  },
  broad:{
    features:{width:.94,chin:-.93,tilt:-.44,eyes:.18,brow:-.76,nose:-.47,warm:.55,
      iris:0,hair:0,hairColor:'#28211e',build:.94,shoulder:.92,height:-.56},
    cloth:['#41627a','#1e2c41','#c3bea0','#829999','#845138'],
    tone:[.74,.68,.59],age:0,arch:1.29,fullness:.064,phase:3.57,brow:'#311e1b'
  },
  youth:{
    features:{width:-.33,chin:.67,tilt:.72,eyes:-.23,brow:.68,nose:.16,warm:-.17,
      iris:0,hair:2,hairColor:'#1b1a26',build:.14,shoulder:.26,height:.28},
    cloth:['#772f35','#342333','#e7d8bc','#c48a59','#bb8954'],
    tone:[1.03,.99,.96],age:0,arch:.92,fullness:-.022,phase:4.43,brow:'#251a22'
  }
}
const {sin,cos,max,min,exp}=Math
const bell=(x:number,s:number)=>exp(-x*x/(s*s))
type Rig=CharacterSculptor['parts']
type SculptPoint=(x:number,y:number,pad?:number)=>T.Vector3
type Brow={positions:T.BufferAttribute;rest:Float32Array;up:Float32Array;down:Float32Array}

/** Weighted, actor-local dialogue motion. No audio, timers or per-frame
 * geometry rebuild. The face remains poseable on the existing head bone. */
export class PortraitPerformance{
  readonly profile:Profile
  private cue?:string|number
  private retrigger=false
  constructor(readonly role:PortraitRole){this.profile=portraits[role]}
  private brow?:Brow
  private previous=0
  private mood:PortraitMood='rest'
  private applied:PortraitMood='rest'
  private start=0
  private lift=0
  private gaze=0
  private talk=0
  private focus=0
  private listen=0
  private lastLift=0
  chin:T.Group|null=null
  set(mood:PortraitMood,cue?:string|number){
    if(cue!==this.cue){this.cue=cue;this.retrigger=true}
    this.mood=mood
  }
  bindBrow(face:T.Object3D,pigment:T.Material,pt:SculptPoint,w:number){
    const brush=face.children.find(q=>q instanceof T.Mesh&&q.material===pigment)
    if(!(brush instanceof T.Mesh))return
    const positions=brush.geometry.getAttribute('position') as T.BufferAttribute
    const rest=new Float32Array(positions.array),up=new Float32Array(rest.length),down=new Float32Array(rest.length)
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),y=positions.getY(i)
      const k=T.MathUtils.clamp((Math.abs(x)/w-.012)/.05,0,1)
      const lifted=y+(.00256+.00124*sin(k*Math.PI)-.0017*k)*(x>0?1.15:.87)
      const lowered=y-.00244+.00385*k
      pt(x,lifted,.00085).toArray(up,3*i);pt(x,lowered,.00085).toArray(down,3*i)
    }
    this.brow={positions,rest,up,down};this.lastLift=0
  }
  private brows(level:number){
    if(!this.brow||level===this.lastLift)return
    this.lastLift=level
    const {positions,rest,up,down}=this.brow,goal=level>0?up:down
    const amount=Math.abs(level)
    for(let i=1;i<rest.length;i+=3){
      positions.array[i]=rest[i]+(goal[i]-rest[i])*amount
      positions.array[i+1]=rest[i+1]+(goal[i+1]-rest[i+1])*amount
    }
    positions.needsUpdate=true
  }
  advance(t:number,rig:Rig,skin:T.ShaderMaterial,gaze:T.Vector2){
    const kind=this.role,profile=this.profile
    if(this.retrigger||this.mood!==this.applied||t<this.previous){this.retrigger=false;this.applied=this.mood;this.start=t}
    const dt=Math.max(0,Math.min(.12,t-this.previous))
    this.previous=t
    const age=t-this.start,phase=profile.phase
    const local=t+phase
    const alpha=1-exp(-dt*12)
    const speaking=this.mood==='speak',listening=this.mood==='listen'
    // Two clauses, a breath, and an ending. Do not flap forever when the
    // player lingers over a dialogue page or opens the journal.
    const breath=1-.90*bell(age-1.69,.16)-.96*bell(age-3.05,.19)
    const voice=speaking?breath*(1-T.MathUtils.smoothstep(age,4.5,5.35)):0
    const syllable=.53+.34*sin(age*20.8+.54*sin(4.1*age)+phase)+.13*sin(36*age)
    this.talk+=((voice*syllable)-this.talk)*(1-exp(-dt*24))
    this.focus+=((this.mood==='tense'?1:0)-this.focus)*alpha
    this.listen+=((listening?1:0)-this.listen)*alpha
    this.gaze+=((listening||speaking?1:0)-this.gaze)*alpha
    if(this.focus<.0001&&this.mood!=='tense')this.focus=0
    if(this.listen<.0001&&!listening)this.listen=0
    if(this.talk<.0001&&!voice)this.talk=0
    const attentive=this.listen*(.49+.25*cos(age*2.9))
    this.lift+=(attentive+voice*(.14+.37*sin(age*4.1))-.93*this.focus-this.lift)*alpha
    if(Math.abs(this.lift)<.0005&&this.mood==='rest')this.lift=0
    this.brows(this.lift)
    skin.uniforms.syllable.value=this.talk
    skin.uniforms.focus.value=this.focus
    if(this.chin)this.chin.position.set(0,-.0053*this.talk,.00205*this.talk)
    gaze.x+=.045*sin(local*1.2)*this.gaze
    gaze.y-=.044*this.focus+.045*this.listen
    {
      const broker=kind==='dockBroker',strong=kind==='dockStrongman',covered=kind==='coveredPorter'
      const old=profile.age,broad=kind==='broad'||strong||covered,sage=kind==='physician'
      const breathY=sin(local*2.13)
      rig.chest.rotation.set(-.023-old*.073+.012*breathY,sage?.116:kind==='youth'?-.094:.034,.009*cos(local*1.91))
      const nod=.048*this.listen*sin(3.39*age)+.043*voice*sin(age*5.7)
      rig.head.rotation.set(.038+old*.071+nod+.011*sin(1.84*local)-.071*this.focus,
        -rig.chest.rotation.y+.031*sin(1.17*local),.016*cos(1.31*local)+.048*this.listen*(sage?-1:1))
      // Slightly unequal stance comes from the shoulders and gaze, not a
      // distorted skeleton. Nothing here writes foot positions or locomotion.
      if(broker){
        rig.chest.rotation.z-=.039
        rig.head.rotation.z-=.037+.008*sin(local)
        rig.head.rotation.y+=.069-.037*this.gaze
      }else if(strong){
        rig.head.rotation.x-=.012
        rig.chest.rotation.y+=.045
      }else if(covered){
        rig.head.rotation.x-=.126
        rig.head.rotation.y*=.1
      }
      if(kind==='blueGuest'){
        rig.head.rotation.x+=.022+.03*voice
        rig.chest.rotation.y-=.114
      }else if(kind==='ochreGuest'){
        rig.chest.rotation.y+=.091
        rig.head.rotation.z+=.025
      }else if(kind==='huntRider'){
        rig.head.rotation.x-=.043+.015*this.listen
        rig.chest.rotation.y-=.048
      }
      for(const {arm,elbow,fingers,s} of rig.arms){
        const emphasis=(s===1?1:.25)*voice*(.5+.32*cos(age*4.1))
        arm.rotation.set(sage?.299+s*.025:kind==='youth'?-.15:.098+.16*emphasis,sage?s*.129:0,s*((broad?.236:.164)+.01*breathY))
        elbow.rotation.set(sage?1.125+s*.063:kind==='youth'?.33:.22+.37*emphasis,0,s*(sage?-.776:-.08-.083*emphasis))
        if(broker&&s===1){arm.rotation.x=.16+.27*emphasis;elbow.rotation.set(.83+.23*emphasis,.17,-.42)}
        if(strong){arm.rotation.z+=.007*s;elbow.rotation.x+=.067}
        if(kind==='blueGuest'&&s<0){arm.rotation.x=.17;elbow.rotation.set(.91,.055,.52)}
        if(kind==='ochreGuest'&&s>0){arm.rotation.x=.22;elbow.rotation.set(.75,-.08,-.48)}
        if(kind==='huntRider'){arm.rotation.z-=s*.052;elbow.rotation.x+=.08}
        fingers.rotation.z=-s*((sage?.572:.18)+.05*breathY+.30*this.focus)
      }
    }
    return min(.4,max(0,.221*this.focus+.06*this.listen+.08*this.talk))
  }
}

