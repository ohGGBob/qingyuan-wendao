import {MathUtils,Quaternion,Vector3,type Bone} from 'three'
import type {Player} from '../types'

type Cue={name:string;age:number;duration:number;windup?:number}
type Key=readonly number[]
const {smoothstep:soft,lerp,clamp}=MathUtils
const down=new Vector3(0,-1,0)
const v=()=>new Vector3()
const h=(dt:number)=>Math.max(0,dt)
// This stage follows the existing 0.55 s first volley and its remaining
// dispatch window. Positions are offsets from the shoulder in rig units;
// this class neither triggers nor aims a sword. No asset or solver change.
const right=[
  [0, .152,-.474,-.129, .60,-.33,.74, -.12,.01],
  [.16, .208,-.349,-.201, .57,.39,.72, -.20,.13],
  [.32, .245,-.223,-.264, .42,.89,.13, -.24,.18],
  [.48, .278,-.222,-.258, .47,.88,-.08, -.21,.14],
  [.585,.308,-.126,-.452, .55,.54,-.63, -.10,.08],
  [.77, .291,-.173,-.434, .68,.51,-.39, -.05,-.04],
  [1.03,.303,-.233,-.356, .77,.50,.08, -.12,-.02],
  [1.25,.275,-.225,-.371, .63,.70,-.09, -.17,.07],
  [1.53,.248,-.266,-.397, .67,.51,-.32, -.12,.04],
  [1.71,.206,-.372,-.274, .67,.04,.64, -.19,.03],
  [1.94,.152,-.474,-.129, .60,-.33,.74, -.12,.01]
] as const
const left=[
  [0, -.078,-.578,-.085, 0,-.62,-.76, 0],
  [.19, .029,-.279,-.290, .15,.43,-.82, -.35],
  [.36, .115,-.154,-.333, .19,.64,-.75, -.58],
  [.52, .121,-.093,-.356, .12,.63,-.77, -.44],
  [.637,.028,-.092,-.509, -.06,.22,-.97, -.08],
  [.85, -.039,-.163,-.490, -.09,.17,-.98, .14],
  [1.11,-.086,-.228,-.413, -.15,.09,-.98, .21],
  [1.35,-.018,-.219,-.373, -.02,.36,-.92, -.05],
  [1.58, .014,-.252,-.356, .06,.28,-.96, -.14],
  [1.78,-.042,-.389,-.224, .03,-.32,-.95, -.20],
  [1.94,-.078,-.578,-.085, 0,-.62,-.76, 0]
] as const
// x/y/z hip load, hip yaw, and chest pitch / yaw / roll. Lower-body IK
// gets the authored pelvis, but planted feet and the capsule stay with the old solver.
const balance=[
  [0,0,0,0,0,0,0,0],
  [.18,-.024,-.029,.025,.048,-.018,-.068,-.045],
  [.41,-.033,-.045,.035,.080,-.064,-.126,-.065],
  [.51,-.020,-.046,.019,.057,-.092,-.114,-.040],
  [.62,.023,-.034,-.047,-.039,-.122,.071,.050],
  [.83,.026,-.015,-.064,-.073,-.084,.107,.048],
  [1.08,.007,-.008,-.029,-.035,-.024,.059,.010],
  [1.31,-.016,-.012,-.020,.028,-.046,.031,-.026],
  [1.55,-.004,-.014,-.032,.022,-.050,.052,-.008],
  [1.78,.005,-.004,-.011,-.011,-.012,.008,.008],
  [1.94,0,0,0,0,0,0,0]
] as const
function slope(keys:readonly Key[],i:number,j:number){
  if(!i||i===keys.length-1)return 0
  const a=keys[i-1],b=keys[i],c=keys[i+1],left=b[0]-a[0],right=c[0]-b[0]
  const x=(b[j]-a[j])/left,y=(c[j]-b[j])/right
  if(x*y<=0)return 0
  // Limit each tangent through a reversal, rather than overshooting the
  // reach of the elbow or moving at constant speed between two marks.
  const wa=2*right+left,wb=right+2*left
  return (wa+wb)/(wa/x+wb/y)
}
function sample(keys:readonly Key[],age:number,out:number[]){
  let i=0
  while(i<keys.length-2&&age>keys[i+1][0])i++
  const a=keys[i],b=keys[i+1],span=b[0]-a[0]
  const t=clamp((age-a[0])/span,0,1),u=t*t,w=u*t
  for(let j=1;j<out.length+1;j++){
    out[j-1]=(2*w-3*u+1)*a[j]+(w-2*u+t)*span*slope(keys,i,j)
      +(-2*w+3*u)*b[j]+(w-u)*span*slope(keys,i+1,j)
  }
}
export class NascentVolleyPose{
  private owned:Cue|null=null
  private prior:Cue|null=null
  private mix=0
  private fall=0
  private age=0
  private travel=0
  private retainsBase=false
  private groundHandoff=false
  private readonly lastHip=v()
  private readonly lastWaist=new Quaternion()
  private readonly lastChest=new Quaternion()
  private readonly lastArms=[v(),v()]
  private readonly lastBlade=v()
  private readonly r=Array<number>(8).fill(0)
  private readonly l=Array<number>(7).fill(0)
  private readonly b=Array<number>(7).fill(0)
  private readonly target=v()
  private readonly wristGuide=new Quaternion()
  private readonly invArm=new Quaternion()
  reset(){this.owned=this.prior=null;this.mix=this.fall=this.travel=0;this.retainsBase=this.groundHandoff=false}
  get replacesOldVolley(){return this.retainsBase}
  advance(dt:number,p:Player,a:Cue|null,metresPerSecond:number,blocked:boolean){
    if(blocked){this.reset();return}
    const full=a?.name==='ultimate'&&Math.abs(a.duration-1.94)<.001&&Math.abs((a.windup??0)-.55)<.001
    if(full&&p.mode==='ground'&&(this.owned===a||this.prior!==a&&a.age<.12)){
      this.owned=a
      this.age=clamp(a.age,0,1.94)
      this.mix=soft(this.age,0,.211)*(1-soft(this.age,1.63,1.94))
      this.fall=0;this.retainsBase=true;this.groundHandoff=false
      sample(right,this.age,this.r);sample(left,this.age,this.l);sample(balance,this.age,this.b)
    }else{
      const leaving=!!this.owned
      this.owned=null
      this.retainsBase=false
      // On a dodge or a guard, use one short visual crossover. An aimed
      // follow-up (notably G, whose real fingertip is used by combat) owns
      // arm and torso immediately and never receives residual F offsets.
      const canEase=p.mode!=='climb'&&p.mode!=='plunge'&&(!a||a.name==='guard'||full)
      if(!canEase){this.mix=this.fall=0;this.groundHandoff=false}
      else if(leaving)this.groundHandoff=p.mode==='ground'&&this.mix>.08
      if(canEase&&this.mix>0)this.fall=Math.min(1,this.fall+dt/(a?.name==='guard'?.115:.147))
    }
    this.prior=a
    this.travel=lerp(this.travel,soft(metresPerSecond,1.05,6.95),1-Math.exp(-17*h(dt)))
  }
  private get influence(){return this.mix*(1-soft(this.fall,0,1))}
  private get carry(){return this.groundHandoff&&this.mix>0?.91*(1-soft(this.fall,0,1)):0}
  rememberTorso(hips:Bone,waist:Bone,chest:Bone){
    if(!this.retainsBase)return
    this.lastHip.copy(hips.position);this.lastWaist.copy(waist.quaternion);this.lastChest.copy(chest.quaternion)
  }
  rememberArm(goal:Vector3,blade:Vector3,s:number){
    if(!this.retainsBase)return
    this.lastArms[(s+1)/2].copy(goal)
    if(s>0)this.lastBlade.copy(blade).normalize()
  }
  torso(hips:Bone,waist:Bone,chest:Bone){
    const carry=this.carry
    if(carry>0){
      // A dash changes the nominal torso in one simulation tick. Keep
      // a short tail of the previous rendered balance, not an extra
      // locomotion step. Foot IK still settles on today's ground.
      hips.position.lerp(this.lastHip,carry)
      waist.quaternion.slerp(this.lastWaist,carry*.91)
      chest.quaternion.slerp(this.lastChest,carry*.97)
      return
    }
    const w=this.influence*(1-.74*this.travel)
    if(w<1e-5)return
    const [x,y,z,yaw,pitch,twist,roll]=this.b
    hips.position.x+=x*w;hips.position.y+=y*w;hips.position.z+=z*w
    waist.rotation.y+=yaw*w
    chest.rotation.x+=pitch*w;chest.rotation.y+=twist*w;chest.rotation.z+=roll*w
  }
  arm(goal:Vector3,blade:Vector3,s:number){
    const carry=this.carry
    if(carry>0){
      goal.lerp(this.lastArms[(s+1)/2],carry)
      if(s>0)blade.lerp(this.lastBlade,carry)
      return
    }
    const w=this.influence*(1-.19*this.travel)
    if(w<1e-5)return
    const [x,y,z,bx,by,bz]=s>0?this.r:this.l
    goal.lerp(this.target.set(x,y,z),w)
    if(s>0)blade.lerp(this.target.set(bx,by,bz).normalize(),w)
  }
  elbow(pole:Vector3,s:number){
    const w=this.influence
    if(w<1e-5)return
    const prep=soft(this.age,.08,.29)*(1-soft(this.age,.47,.65))
    const send=soft(this.age,.44,.64)*(1-soft(this.age,1.47,1.83))
    pole.lerp(this.target.set(s*(.61+.14*prep),-.58-.16*send,.68-.45*prep+.17*send),w*.83)
  }
  wrist(arm:Bone,elbow:Bone,hand:Bone,fingers:Bone,s:number){
    const w=this.influence
    if(w<1e-5)return
    if(s>0){
      hand.rotateX((this.r[6]+.121)*w)
      hand.rotateZ(this.r[7]*w)
      fingers.rotation.z-=.04*w
    }else{
      this.target.set(this.l[3],this.l[4],this.l[5]).normalize()
      this.wristGuide.setFromUnitVectors(down,this.target)
      this.invArm.copy(arm.quaternion).multiply(elbow.quaternion).invert().multiply(this.wristGuide)
      hand.quaternion.slerp(this.invArm,w*.87)
      fingers.rotation.z+=this.l[6]*w*.48
    }
  }
}
