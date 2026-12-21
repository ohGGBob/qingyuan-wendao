import {HanRealmWardrobe,type RealmCut} from './HanRealmWardrobe'
import type {HanPortrait} from './HanPortrait'
import {ValleyCollar} from './ValleyCollar'
import {faceRigs} from './FaceIdentity'
import {riverForm,riverPads,markRiverFace} from './RiverProfile'
import {animateRiverTail,riverLocks} from './RiverLocks'
import {hanTorso,hanSleeve,hanThigh,hanShin,hanVamp,hanLap} from './HanPhysique'
import {travellingTorso,weaveShoulderBraid} from './HanStature'
import {dyeRiverSeams,riverBoot,riverBreech,riverChest,riverDye,riverFoot,riverSkirt,riverSleeve,riverSleeveHead,riverShoulder,type RiverSeams} from './HanTravelTailor'
import {valleyStudy} from './ValleyStudy'
import {portraitAccent} from './PortraitAccent'
import {PortraitNeck} from './PortraitNeck'
import {portraitLocks,portraitBrow} from './PortraitLocks'
import {createPortraitSkin,createPortraitHair} from './faceShaders'
import {createPortraitIris,createCornea,lensSurface} from './PortraitEyeOptics'
import {FacialField,type CranialRig} from './PortraitAnatomy'
import {StudySurface,heroContour,riverContour,facialPlate,sculptHero,sculptSurface} from './StudyProfile'
import * as T from 'three'
import {mergeAttributes,mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeNeckDepth,paintedSkin,paintedIris,silkLocks,woven as textile} from './PortraitMaterials'
import {PortraitPerformance,type PortraitRole,type PortraitMood} from './PortraitPerformance'
import {dockJacket,dockHeadwear,isPortRole} from './DockTailoring'
import {distantActor,distantGeometry} from './NPCProxy'
import {isSalonRole,salonHair,salonCoat} from './SalonTailoring'
import {isLaneRole,laneCoat,laneHeadwear} from './LaneTailoring'
import {fitHand,WristFrame} from './HanHand'
import {palmStudy,boundCuff,cuffSeam} from './PortraitCut'
import {sleeveWeave,wardrobe,type LifeStage} from './LifeStage'
import type {Drapery} from './ClothSim'

export type FaceParams={
  jaw?:number;browGap?:number;tip?:number;lips?:number
  width:number;chin:number;tilt:number;eyes:number;brow:number;nose:number;warm:number
  iris:number;hair:number;hairColor:string;robe:number;height:number;shoulder:number;build:number
}
export const defaultFace:FaceParams={jaw:0,browGap:0,tip:0,lips:0,width:0,chin:0,tilt:0,eyes:0,brow:0,nose:0,warm:0,iris:0,hair:0,hairColor:'#191e2d',robe:0,height:0,shoulder:0,build:0}
type ClothAnchor={mount:T.Object3D;group:Drapery;length:number;width:number;side:number;color:T.Color;offset:T.Vector3}
type Profile=[number,number,number,number?]
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {sin,cos,sqrt,pow,exp,abs,max,min,PI}=Math,TAU=PI*2
const {clamp,lerp:mix}=T.MathUtils
const smooth=(a:number,b:number,x:number)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)}
const bump=(x:number,s:number)=>exp(-x*x/(s*s))
const pigment=(c:string)=>new T.MeshBasicMaterial({color:c,side:T.DoubleSide})
function frame(o:T.Object3D,name:string,x=0,y=0,z=0,bone=new T.Bone()){
  bone.position.set(x,y,z);bone.name=name;o.add(bone);return bone
}
function mesh<TM extends T.Material>(o:T.Object3D,g:T.BufferGeometry,m:TM,x=0,y=0,z=0){
  const part=new T.Mesh(g,m);part.position.set(x,y,z);part.castShadow=part.receiveShadow=!('isMeshBasicMaterial' in m)
  o.add(part);return part
}
type SkinFn=(u:number,v:number)=>T.Vector3
/** Wrapped, indexed parametric patches. The seam's normals are welded. */
function patch(nx:number,ny:number,sample:SkinFn,closed=false){
  const xyz:number[]=[],uv:number[]=[],idx:number[]=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx,v=j/ny,p=sample(u,v)
    xyz.push(p.x,p.y,p.z);uv.push(u,v)
    if(i<nx&&j<ny){const k=j*(nx+1)+i;idx.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  if(closed){
    const n=g.getAttribute('normal')
    for(let j=0;j<=ny;j++){
      const a=j*(nx+1),b=a+nx,d=V().fromBufferAttribute(n,a).add(V().fromBufferAttribute(n,b)).normalize()
      n.setXYZ(a,d.x,d.y,d.z);n.setXYZ(b,d.x,d.y,d.z)
    }
  }
  return g
}
function loft(o:T.Object3D,m:T.Material,r:Profile[],div=20,fold=0){
  return mesh(o,patch(div,r.length-1,(u,v)=>{
    const q=r[Math.round(v*(r.length-1))],a=u*TAU,wave=1+fold*(1-v)*cos(a*9)
    return V(q[1]*sin(a)*wave,q[0]+fold*(1-v)*cos(a*4)*.21,-q[2]*cos(a)*wave+(q[3]||0))
  },true),m)
}
function strip(o:T.Object3D,m:T.Material,xyz:number[][],width:number,depth:number,thin=false,ax=V(1,0,0)){
  const path=new T.CatmullRomCurve3(xyz.map(v=>V(v[0],v[1],v[2])),false,'catmullrom',.45)
  const y=thin?17:10
  return mesh(o,patch(6,y,(u,v)=>{
    const p=path.getPoint(v),dir=path.getTangent(v)
    const side=ax.clone().addScaledVector(dir,-ax.dot(dir)).normalize(),out=V().crossVectors(dir,side).normalize()
    const fade=thin?.018+pow(1-v,.58)*(.78+.27*sin(v*PI)):1
    return p.addScaledVector(side,(u-.5)*2*width*fade).addScaledVector(out,depth*sin(u*PI)*fade)
  }),m)
}
/** Join the procedural face and outer ears using typed index storage.
 * Standard batch merging allocates an intermediate boxed 300k-index array
 * on every slider update. This path is only for the generated head grid. */
function joinStudy(list:T.BufferGeometry[]){
  const geometry=new T.BufferGeometry()
  const count=list.reduce((n,g)=>n+g.getAttribute('position').count,0)
  const size=list.reduce((n,g)=>n+g.index!.count,0)
  const indices=count>65535?new Uint32Array(size):new Uint16Array(size)
  let offset=0,base=0
  for(const g of list){
    const src=g.index!.array
    if(base===0)indices.set(src)
    else for(let i=0;i<src.length;i++)indices[offset+i]=src[i]+base
    offset+=src.length;base+=g.getAttribute('position').count
  }
  geometry.setIndex(new T.BufferAttribute(indices,1))
  for(const key of Object.keys(list[0].attributes)){
    const parts=list.map(g=>g.getAttribute(key) as T.BufferAttribute)
    geometry.setAttribute(key,mergeAttributes(parts))
  }
  return geometry
}
const identityTransform=new T.Matrix4()
function join(node:T.Object3D){
  const batches=new Map<T.Material,T.Mesh[]>()
  for(const part of node.children){
    if(!(part instanceof T.Mesh)||part instanceof T.SkinnedMesh||part.children.length||part.geometry.index===null)continue
    const list=batches.get(part.material)??[];list.push(part);batches.set(part.material,list)
  }
  for(const [material,list] of batches){
    if(list.length<2)continue
    const gs=list.map(p=>{
      p.updateMatrix()
      return p.matrix.equals(identityTransform)?p.geometry:p.geometry.applyMatrix4(p.matrix)
    })
    const geo=gs[0].hasAttribute('tissue')&&gs[0].getAttribute('position').count>40000?joinStudy(gs):mergeGeometries(gs)
    if(!geo)continue
    for(const part of list){part.removeFromParent();part.geometry.dispose()}
    mesh(node,geo,material)
  }
}
function clean(node:T.Object3D){node.traverse(q=>{if(q instanceof T.Mesh)q.geometry.dispose()});node.clear()}
function skeleton(){
  const root=new T.Group(),base=frame(root,'方向');base.rotation.y=PI
  const body=frame(base,'重心',0,.939),waist=frame(body,'髋'),chest=frame(body,'脊柱',0,.013)
  const neck=new PortraitNeck();neck.position.set(0,.517,0);neck.name='颈';chest.add(neck)
  const head=frame(neck,'头',0,.147,-.012)
  const face=frame(head,'五官'),hair=frame(head,'发冠'),pony=frame(head,'发尾',0,.108,.095)
  const legs=[],arms=[]
  for(const s of [-1,1]){
    const side=s<0?'左':'右',leg=frame(waist,side+'髋',s*.099),knee=frame(leg,side+'膝',0,-.448)
    const foot=frame(knee,side+'踝',0,-.433),fan=frame(waist,side+'袍边',s*.145,-.03)
    legs.push({s,leg,knee,foot,fan})
    const arm=frame(chest,side+'肩',s*.2,.438),elbow=frame(arm,side+'肘',0,-.32)
    const hand=frame(elbow,side+'腕',0,-.305,0,new WristFrame()),fingers=frame(hand,side+'指')
    arms.push({s,arm,elbow,hand,fingers})
  }
  const sword=frame(arms[1].hand,'手中剑'),sky=frame(base,'御剑'),satchel=frame(waist,'行囊',-.193,-.034,.066)
  const scabbard=frame(chest,'背后剑鞘',-.217,-.395,.190),hilt=frame(scabbard,'入鞘剑柄',0,1.02,0);
  scabbard.rotation.z=-.39;
  return {root,base,body,waist,chest,neck,head,face,hair,pony,legs,arms,sword,sky,satchel,scabbard,hilt}
}
/** Front, back and half-width envelopes are interpolated independently
 * before the soft tissue displacement field is evaluated. Units: metres. */
// Planes of the chin, mid-face and cranium are independent cubic sections.
// The jaw turns under the ear rather than tapering to a single point.
const skull=[
 [-.118,.001,-.066,-.066],[-.115,.016,-.08,-.05],[-.109,.030,-.088,-.034],
 [-.101,.042,-.091,-.012],[-.09,.053,-.0915,.016],[-.078,.061,-.093,.043],
 [-.06,.0672,-.094,.079],[-.033,.076,-.095,.098],[-.018,.0766,-.094,.105],
 [.005,.0762,-.094,.108],[.025,.079,-.095,.108],[.048,.080,-.092,.105],
 [.069,.075,-.084,.101],[.091,.065,-.067,.087],[.109,.042,-.039,.063],[.12,.001,.01,.01]
]
function cubicProfile(y:number,k:number,table=skull){
  const skull=table
  let j=0;while(j<skull.length-2&&skull[j+1][0]<y)j++
  const a=skull[max(0,j-1)],b=skull[j],c=skull[j+1],d=skull[min(skull.length-1,j+2)]
  const range=c[0]-b[0],v=clamp((y-b[0])/range,0,1)
  const lead=(c[k]-a[k])*range/(c[0]-a[0]),out=(d[k]-b[k])*range/(d[0]-b[0])
  return mix(b[k],c[k],v*v*(3-2*v))+v*(1-v)*((1-v)*lead-v*out)
}
const irisTones=['#3b281a','#1e5449','#965c1a']
const clothSets=[
 ['#387468','#203c43','#d8d7b9','#567e74','#af8659'],
 ['#384a57','#202c38','#b5bdb0','#516576','#936744'],
 ['#c4cfcb','#405365','#e1e3d4','#819e9b','#a37d52']
]
// This tag survives merging. The skin shader can shade ears and neck separately.
function skinZone(g:T.BufferGeometry,zone:number){
  const uv=g.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)+zone)
  return g
}
type BlinkPatch={side:number;centerX:number;centerY:number;pos:T.BufferAttribute;open:Float32Array;closed:Float32Array;uv?:T.BufferAttribute}
export class CharacterSculptor {
  readonly parts=skeleton()
  readonly root=this.parts.root
  readonly cloth:ClothAnchor[]=[]
  readonly skin:T.ShaderMaterial
  private neckDepth:T.MeshDepthMaterial
  readonly hairMat=silkLocks()
  // Only the main actor owns a separate head. NPC and studio sculpts
  // retain their procedural face, with no async dependency.
  portrait?:HanPortrait
  referenceHairPreview=false
  referenceHairAtelier=false
  referenceHairSweep=false
  referenceHairSilk=false
  private feather?:T.MeshBasicMaterial
  private flyaway?:T.ShaderMaterial
  private crownRim?:T.MeshStandardMaterial
  private iris:T.ShaderMaterial
  private cornea?:T.MeshPhysicalMaterial
  private dark=pigment('#372523')
  private lash=pigment('#4c3028')
  private waterline=pigment('#a96756')
  private eyelid=pigment('#854c3f')
  private folds=clothSets[0].map(textile)
  private riverSeams?:RiverSeams
  private wardrobe?:HanRealmWardrobe
  private ridingTrain?:T.Mesh
  // The fitted cape replaces the travelling coat's rear pendulum.
  // ClothSim still advances it so an in-motion rollback has no stale frame.
  bindRidingTrain(train?:T.Mesh){
    this.ridingTrain=train
    if(train)train.visible=this.travelStyle!=='peak'
  }
  get travelStyle():RealmCut{return this.wardrobe?.current??'travel'}
  wearCut(style:RealmCut){
    if(!this.wardrobe||style===this.wardrobe.current)return
    this.wardrobe.wear(style)
    if(this.ridingTrain)this.ridingTrain.visible=style!=='peak'
    this.tailor()
  }
  private boot=textile('#16212a')
  private leather=textile('#463532')
  private glint=pigment('#bcfff1')
  private jade=textile('#24685a')
  private lids:BlinkPatch[]=[]
  private irisSize=.008
  private gazeBase=new T.Vector2()
  private blinkAt=0
  private blinkOther=0
  private faceRig:CranialRig={}
  private valley=false
  private riverRequested=false
  /** The alternate sculpt belongs to the player model only. Keep this out
   * of FaceParams so loading an old save or changing robes remains lossless. */
  useRiverProfile(active=true,applyNow=true){
    if(this.performance)return
    if(this.riverRequested!==active){
      this.riverRequested=active
      this.lastFace='';this.lastHair=''
    }
    if(applyNow)this.apply(this.params)
  }
  get riverActive(){return !this.performance&&this.valley&&this.riverRequested}
  /** Borrowed material handles; the look controller restores them on dispose. */
  celSurfaces(){
    return {skin:this.skin,hair:this.hairMat,iris:this.iris,flyaway:this.flyaway,
      cornea:this.cornea,brow:this.feather,lash:this.lash,waterline:this.waterline,
      cloth:[...this.folds,this.boot,this.sleeve.cloth,...(this.riverSeams??[]),
        ...(this.wardrobe?[this.wardrobe.cloth]:[])]}
  }
  private undercoat?:ValleyCollar
  private placket:T.Vector3[][]=[]
  private facing?:T.Mesh
  private accent:ReturnType<typeof portraitAccent>
  private readonly study=new StudySurface()
  private scalpAt?:(a:number,y:number)=>T.Vector3
  /** Fresh additive rest shape, kept separate from the editable face. */
  setCranialRig(rig:CranialRig={},applyNow=true){
    this.valley=!this.performance&&rig===faceRigs.han
    if(!this.performance)this.iris.uniforms.ductWeight.value=this.valley?1:0
    this.accent=portraitAccent(rig)
    this.faceRig={...rig}
    this.lastFace='';this.lastHair=''
    if(applyNow)this.apply(this.params)
  }
  private naturalLid=0
  private lastFace='';private lastHair=''
  params={...defaultFace}
  private performance?:PortraitPerformance
  private extra?:T.Mesh
  private dressed=false
  private hooded=true
  private hood?:T.Group
  private stage:LifeStage='boy'
  private storyDye=false
  private sleeve=sleeveWeave()
  constructor(role?:PortraitRole,private readonly cut:{travelCut?:boolean;hanPhysique?:boolean;hanShoulderLine?:boolean;hanRobeStudy?:boolean;hanRiverCut?:boolean}={}){
    this.root.name='行竹客'
    // Art study, player-only: shoulder slope, not wider bones, longer
    // legs or a taller actor. Set rest pivots BEFORE binding the sleeve.
    if(!role&&this.cut.hanShoulderLine)for(const a of this.parts.arms){
      a.arm.position.y+=.014
      a.arm.position.z-=.003
    }
    if(!role&&this.cut.hanRobeStudy)for(const a of this.parts.arms)a.arm.position.x+=a.s*.010
    this.skin=role?paintedSkin():createPortraitSkin(paintedSkin())
    this.neckDepth=makeNeckDepth(this.skin)
    this.iris=role?paintedIris():createPortraitIris(paintedIris())
    this.iris.uniforms.blueFocus={value:0}
    if(!role){
      this.feather=portraitBrow()
      this.cornea=createCornea(this.iris)
      this.flyaway=createPortraitHair(this.hairMat)
      this.crownRim=new T.MeshStandardMaterial({metalness:.33,roughness:.51})
    }
    if(!role){this.apply(defaultFace);return}
    this.performance=new PortraitPerformance(role)
    if(role==='dockStrongman')this.skin.uniforms.stubble.value=1
    if(role==='coveredPorter'){
      this.skin.uniforms.shadeBrim.value=1
      this.iris.uniforms.brim.value=.19
    }
    if(isSalonRole(role)){
      this.skin.uniforms.flush.value=1
      this.iris.uniforms.brim.value=.617
      this.eyelid.color.set(0x76382f)
      this.parts.satchel.visible=false
    }
    if(role==='huntRider'){
      this.skin.uniforms.flush.value=1
      this.skin.uniforms.hoodShade.value=1
      this.iris.uniforms.brim.value=.081
      this.eyelid.color.set(0x231829)
    }
    const profile=this.performance.profile
    this.params={...defaultFace,chin:.12,tilt:.11,eyes:.09,iris:1,...profile.features}
    this.root.scale.setScalar(1+this.params.height*.112)
    this.parts.sword.visible=this.parts.sky.visible=this.parts.scabbard.visible=false
    this.parts.base.visible=false
    this.extra=distantActor(role,profile)
    this.root.add(this.extra)
  }
  // The actor opt-in lives outside the saved FaceParams and never overrides
  // the player's animator. A new line cue restarts the short speech envelope.
  setExpression(mood:PortraitMood,cue?:string|number){this.performance?.set(mood,cue)}
  // Run after animateDetail each frame. Units are fractions of the iris
  // radius, in head-local right/up axes. Reapplying a cue cannot accumulate.
  setSpiritEyes(value:number){this.iris.uniforms.blueFocus.value=clamp(value,0,1)}
  setEyeLead(x:number,y:number){
    const gaze=this.iris.uniforms.gaze.value
    gaze.set(this.gazeBase.x+clamp(x,-.37,.37),this.gazeBase.y+clamp(y,-.26,.26))
  }
  /** Opt-in lip cue on the player. Reset by passing no arguments. */
  setVocalPose(open=0,corner=0){
    if(this.performance)return
    this.skin.uniforms.syllable.value=clamp(open,0,1)
    this.skin.uniforms.smile.value=clamp(corner,-.48,.82)
  }
  /** Safe before first approach and while using the far mesh. Only the
   * riding coat has this fastening; no avatar or dialogue state is modified. */
  setHooded(raised:boolean){
    const act=this.performance
    if(act?.role!=='huntRider'||raised===this.hooded)return
    this.hooded=raised
    if(this.extra)this.extra.geometry=distantGeometry(act.role,act.profile,raised)
    if(this.hood)this.hood.visible=raised
    this.parts.pony.visible=!raised
    this.skin.uniforms.hoodShade.value=raised?1:0
    this.iris.uniforms.brim.value=raised?.081:1
    this.eyelid.color.set(raised?0x231829:0x854c3f)
    this.dark.color.set(raised?0x211824:act.profile.brow)
  }
  // Story maturity is an overlay on the last committed morphs. Replaying a
  // younger beat changes neither slider values nor the saved personal outfit.
  setLifeStage(stage:LifeStage,allowStoryDye=false){
    if(this.performance||this.stage===stage&&this.storyDye===allowStoryDye)return
    this.stage=stage
    this.storyDye=allowStoryDye
    this.tailor()
  }
  get lifeStage(){return this.stage}
  get travelCoatStudy(){return !!this.cut.hanRobeStudy&&!this.performance}
  // A/B switch for the original B40 outfit. Never a persisted face slider.
  get riverCoat(){
    return this.travelCoatStudy&&this.cut.hanShoulderLine===true&&this.cut.hanPhysique===true
      &&this.cut.hanRiverCut!==false
  }
  private tailor(){
    const p=this.params,role=this.performance?.profile
    const older=this.stage==='journey'
    const {chest,waist,neck,head,arms}=this.parts
    // Lengths of the hip/knee/ankle chain are fixed in local space. Growth
    // enters through the uniform root that Footwork already compensates for.
    this.root.scale.setScalar(1+p.height*.112+(older?.035-.010*p.height:0))
    chest.scale.set(1+.123*p.build+(older?.019:0),1,1+.193*p.build+(older?.011:0))
    waist.scale.set(1+.139*p.build,1,1+.138*p.build)
    neck.scale.set(1/chest.scale.x,1,1/chest.scale.z)
    head.scale.set(older?.978:1,older?.992:1,older?.982:1)
    for(const a of arms)a.arm.position.x=a.s*(.2+.03*p.shoulder+(older?.0045:0)+(this.travelCoatStudy?.010:0))
    const dye=this.storyDye&&this.stage!=='boy'&&p.robe===1?wardrobe[this.stage]:undefined
    const shades=role?.cloth??dye?.body??(this.riverCoat&&p.robe===0?riverDye:clothSets[p.robe])??clothSets[0]
    this.folds.forEach((mat,i)=>mat.color.set(shades[i]))
    if(this.riverSeams)dyeRiverSeams(this.riverSeams,this.folds,shades===riverDye)
    // The valley facing derives its vertex colours from these materials.
    // Finalise the fitting first so the old dye cannot bleed into its neck.
    this.sleeve.cloth.color.set(dye?.sleeve??shades[0])
    if(this.riverSeams)this.wardrobe?.finish(this.folds,this.riverSeams,this.sleeve.cloth)
    if(this.facing)this.facing.visible=!this.valley
    if(this.valley){
      this.undercoat??=new ValleyCollar(this.placket)
      this.undercoat.fit(chest,this.folds)
      if(!this.undercoat.mesh.parent)chest.add(this.undercoat.mesh)
    }else this.undercoat?.release()
    this.sleeve.stitch.value=this.travelStyle!=='travel'?0:dye?.stitch??(this.performance?.role==='huntRider'?2:(this.performance?.role==='blueGuest'||isSalonRole(this.performance?.role))?1:0)
  }
  private portraitDistance(distance:number){
    const proxy=this.extra
    if(!proxy)return true
    const close=distance<(this.parts.base.visible?35:28)
    this.parts.base.visible=close
    proxy.visible=!close&&distance<260
    if(close&&!this.dressed)this.apply(this.params)
    return close
  }
  headPoint(out:T.Vector3){return this.parts.head.localToWorld(out.set(0,-.017,-.011))}
  apply(data:FaceParams){
    if(!this.dressed){this.body();this.dressed=true}
    const profile=this.performance?.profile
    // v1 saves predate the additional four profile controls. Resolve missing
    // channels without mutating the caller, the active rig or local storage.
    const channel=(k?:number)=>Number.isFinite(k)?clamp(k!,-1,1):0
    const p=this.params={...data,jaw:channel(data.jaw),browGap:channel(data.browGap),tip:channel(data.tip),lips:channel(data.lips)}
    this.skin.uniforms.age.value=profile?.age??0
    this.skin.uniforms.focal.value=profile?0:1
    this.iris.uniforms.focal.value=profile&&!this.accent?0:1
    if(profile){
      this.dark.color.set(this.performance?.role==='huntRider'&&this.hooded?0x211824:profile.brow)
      this.skin.uniforms.tone.value.fromArray(profile.tone)
    }
    this.tailor()
    this.skin.uniforms.warm.value=p.warm
    this.hairMat.uniforms.color.value.set(p.hairColor)
    this.iris.uniforms.iris.value.set(isSalonRole(this.performance?.role)?'#24191d':irisTones[p.iris]??irisTones[0])
    const key=[p.width,p.chin,p.tilt,p.eyes,p.brow,p.nose,p.jaw,p.browGap,p.tip,p.lips].join()
    if(key!==this.lastFace){this.sculpt(p);this.lastFace=key}
    const hairKey=this.performance?[p.hair,p.width].join():String(p.hair)
    const atelier=this.riverActive&&this.referenceHairPreview&&this.referenceHairAtelier&&p.hair===0
    const fiberKey=hairKey+(atelier?(this.referenceHairSweep?'|sweep':'|atelier'):this.referenceHairPreview?'|original':'')
    if(fiberKey!==this.lastHair){this.coiffure(p);this.lastHair=fiberKey}
    const silk=atelier&&this.referenceHairSilk
    if(Boolean(this.hairMat.defines?.QY_ATELIER_HAIR)!==silk){
      const defines={...this.hairMat.defines}
      if(silk)defines.QY_ATELIER_HAIR=1
      else delete defines.QY_ATELIER_HAIR
      this.hairMat.defines=defines
      this.hairMat.needsUpdate=true
    }
    if(!this.performance){
      // The top knot and pin are rigid independent of temporal breadth.
      const stretch=1+.115*p.width
      this.parts.hair.scale.x=stretch
      const knot=this.parts.hair.getObjectByName('束发')
      if(knot)knot.scale.x=1/stretch
    }
  }
  syncPortrait(){
    if(!this.portrait?.model.visible)return
    this.portrait.pose(this.blinkAt,this.blinkOther,this.skin.uniforms.syllable.value,
      this.iris.uniforms.gaze.value,this.iris.uniforms.blueFocus.value)
  }
  animateDetail(time:number,wind:number,distance=0){
    if(!this.portraitDistance(distance))return
    const acting=this.performance
    const look=this.iris.uniforms.gaze.value
    const local=time+(acting?.profile.phase??0)
    look.set(.018*sin(local*1.48)+.022*Math.tanh(3.1*sin(.863*local)),.013*sin(local*1.92))
    const squint=acting?acting.advance(time,this.parts,this.skin,look):0
    this.gazeBase.copy(look)
    this.hairMat.uniforms.time.value=time;this.hairMat.uniforms.wind.value=wind
    if(this.riverActive)animateRiverTail(this.parts.pony,time,wind)
    this.wardrobe?.fall(time,wind)
    // The nape is the only area of the continuous head that follows the
    // neck instead of the head bone. One rotation drives both colour and depth.
    this.parts.head.updateMatrix()
    this.skin.uniforms.nape.value.setFromMatrix4(this.parts.head.matrix).invert()
    const delay=local%5.11
    const close=max(bump(delay-2.67,.059),.48*bump(delay-2.89,.043))
    this.naturalLid=close<.0002?squint:squint+close*(1-squint)
    this.setLidClosure()
  }
  /** Render-only lid pose. Apply after animateDetail; pass no value to
   * restore the natural blink or expression sampled for this frame. */
  setLidClosure(closure?:number){
    const k=closure===undefined?this.naturalLid:clamp(closure,0,1)
    this.setLidPair(k,k)
  }
  /** A glance narrows the part of the eye left open by a natural blink.
   * This is a composed rendering control, not a write to the saved rig. */
  followLid(weight=0){
    this.setLidClosure(this.naturalLid+(1-this.naturalLid)*clamp(weight,0,1))
  }
  setLidPair(left:number,right:number){
    left=clamp(left,0,1);right=clamp(right,0,1)
    if(left===this.blinkAt&&right===this.blinkOther)return
    for(const {side,centerX,centerY,pos,open,closed,uv} of this.lids){
      const k=side>0?right:left
      const a=pos.array
      for(let j=0;j<a.length;j++)a[j]=mix(open[j],closed[j],k)
      pos.needsUpdate=true
      if(uv){
        for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getX(i)-centerX)/this.irisSize,(pos.getY(i)-centerY)/this.irisSize)
        uv.needsUpdate=true
      }
    }
    this.blinkAt=left;this.blinkOther=right
  }
  private sculpt(p:FaceParams){
    const {face}=this.parts;clean(face);this.lids=[];this.blinkAt=0;this.blinkOther=0
    const w=1+.115*p.width,sharp=p.chin
    const acting=this.performance,profile=acting?.profile,age=profile?.age??0
    const broker=acting?.role==='dockBroker',strong=acting?.role==='dockStrongman'
    const rider=acting?.role==='huntRider'||isSalonRole(acting?.role)
    const focal=!acting,fullness=profile?.fullness??0
    const valley=focal&&this.valley,river=this.riverActive
    if(this.feather&&!acting)this.feather.opacity=river?.93:valley?.853:.96
    const signature=this.accent
    const field=focal?new FacialField(river?riverForm:this.faceRig,p,!river,river?riverPads:valley?valleyStudy:signature?.regions):
      Object.keys(this.faceRig).length?new FacialField(this.faceRig,{width:p.width},false,signature?.regions):undefined
    if(isSalonRole(acting?.role)){
      // Use the same pigmented fibres as the study, but leave the
      // animation driver's live brow lifts and natural blink intact.
      if(signature){
        this.feather??=portraitBrow()
        this.feather.color.copy(this.dark.color)
      }
      this.skin.uniforms.flush.value=signature?0:1
    }
    this.skin.uniforms.registered.value=field?1:0
    const contour=(y:number,k:number)=>cubicProfile(y,k,river?riverContour:focal?heroContour:skull)
    this.hairMat.uniforms.portrait.value=focal?1:0
    this.skin.uniforms.breadth.value=w
    const eyeW=river?.01804*w*(1+.114*p.eyes):(valley?.01441:focal?.01503:.01625)*(1+.135*p.eyes)
    const eyeH=(river?.00606:valley?.00514:focal?.00547:.00513)*(1+.175*p.eyes),center=(river?.03265:focal?.03092:.0311)*w
    this.irisSize=(river?.00751:valley?.00698:focal?.00668:signature?.00626:.00727)*(1+.136*p.eyes)*(rider?1.076:1)
    // Reduce the exaggerated zygomatic-to-jaw width and gently square the
    // chin tip. The slider delta is applied after this neutral-face field.
    const breadth=(y:number)=>contour(y,1)*w*(1-.151*sharp*bump(y+.103,.025)+fullness*bump(y+.057,.032)
      +(focal?-.029*bump(y+.08,.029)+.109*bump(y+.108,.015):0))
    function baseDepth(x:number,y:number){
      const b=breadth(y),fx=abs(x)/w,sx=clamp(abs(x)/b,0,1)
      const front=contour(y,2),rear=contour(y,3)
      if(focal)return facialPlate(x,y,w,b,front,rear,river)
      const z=.5*(front+rear)-.5*(rear-front)*sqrt(max(0,1-pow(sx,2.49)))
      const mound=(dx:number,dy:number,sx:number,sy:number)=>bump(fx-dx,sx)*bump(y-dy,sy)
      // The bony rim carries the brow. The orbit hollows out behind the
      // cornea; the malar pad lifts its lower margin rather than pinching it.
      const orbit=.00691*mound(.031,-.0065,.019,.014)+.0028*mound(.058,.001,.016,.018)
      const brow=.0029*mound(.033,.005,.026,.009)+.0012*mound(.013,.007,.019,.013)
      const cheek=.00352*mound(.044,-.029,.025,.017)-.00146*mound(.052,-.060,.018,.021)
      const lean=broker?.00169*Math.sign(x)*bump(y+.028,.019):0
      const ridge=.0121*mound(lean,-.021,.0111,.030)+.0058*mound(lean,-.036,.0094,.018)
      const tip=.0105*mound(0,-.0433,.011,.0098)+.0065*mound(.0115,-.046,.0061,.0069)
      const septum=.0043*mound(0,-.051,.0051,.005)-.0029*mound(.0085,-.051,.0038,.003)
      const nose=(ridge+tip+septum)*(1+.28*p.nose)+age*.0031*mound(0,-.052,.008,.008)
      const creases=age?age*(.0014*mound(.033,-.021,.02,.006)-.00234*mound(.048,-.055,.016,.021)
        -.00136*mound(.0134-.53*(y+.052),-.063,.003,.016)):0
      const mouth=.00496*mound(0,-.067,.025,.014)+.00069*mound(.0037,-.059,.0039,.0065)
        +.00254*mound(.003,-.066,.016,.0032)+.0032*mound(0,-.072,.015,.0037)
        -.0015*mound(.023,-.069,.0042,.0047)
      const chin=.0037*mound(0,-.096,.022,.015)-.0011*mound(0,-.080,.014,.0056)
      return z-((rider?.59:1)*brow-orbit+cheek+nose+mouth+chin+creases)*smooth(1,.74,sx)
    }
    function pt(x:number,y:number,amount=0){
      const v=V(x,y,baseDepth(x,y))
      if(field)field.deform(v,v)
      v.z-=amount
      return v
    }
    function depth(x:number,y:number){return pt(x,y).z}
    // bindBrow reads x/y from the finished head. Re-project those positions
    // onto the new surface instead of *adding* a second displacement to a
    // brow that has already been fitted. Once per rebuild, never per frame.
    function onBrow(x:number,y:number,amount=0){
      let u=x,v=y
      for(let i=0;i<5;i++){
        const q=pt(u,v)
        u+=x-q.x;v+=y-q.y
        if(Math.abs(x-q.x)+Math.abs(y-q.y)<.000001)break
      }
      return V(x,y,depth(u,v)-amount)
    }
    // One continuous surface from the tunic through the throat to the
    // cheekbone. The mandibular rim descends towards the chin; the return
    // rounds into the neck along a cubic tangent rather than a mesh seam.
    const sides=142,throat=21,rows=throat+119
    const rim:{a:number;y:number;lower:T.Vector3;start:T.Vector3;end:T.Vector3;upper:T.Vector3}[]=[]
    const section=(a:number,y:number)=>{
      const radius=breadth(y),x=radius*sin(a)
      const f=contour(y,2),b=contour(y,3)
      const v=V(x,y,cos(a)<0?(f+b)/2-(b-f)*cos(a)*.5:
        focal?facialPlate(x,y,w,radius,f,b,river):baseDepth(x,y))
      if(focal&&y>.077){
        // Close a round vault by latitude, not a conical interpolation in y.
        const r=sqrt(max(1e-9,1-pow((y-.048)/.072,2)))
        v.lerp(V(.0818*w*r*sin(a),y,.0114-.0967*r*cos(a)),smooth(.077,.096,y))
      }
      return v
    }
    const stem=(a:number,y:number)=>{
      const collar=1-smooth(-.159,.012,y),nape=smooth(-.022,.071,y)
      const tendon=.0019*bump(abs(sin(a))-(.416+.49*nape),.178)
      const x=.0418+.0512*collar+.003*nape+tendon+(strong?.008:0)*smooth(-.052,.029,y)
      const z=.0465+.0565*collar+.0052*nape+tendon-(focal?.049:0)*smooth(.05,.58,-cos(a))*(1-smooth(-.156,-.011,y))
      // Slim the upper neck, never its actual cut into the collar. The
      // projection and arm/leg/cloth/rest-pose attachment frames do not move.
      const trim=river?smooth(-.104,.014,y):0
      return V((x-.0069*trim)*sin(a),y,-(z-.0045*trim)*cos(a)+.008*nape+.0012*trim).sub(this.parts.head.position)
    }
    if(focal&&field){
      this.scalpAt=(a,y)=>field.deform(section(a,y))
      const sculpted=sculptHero(this.study,202,w,sharp,section,stem,field,river)
      mesh(face,skinZone(sculpted,2),this.skin)
    }else{
    for(let i=0;i<=sides;i++){
      const angle=TAU*i/sides,a=angle-.664*sin(angle)
      const front=.5+.5*cos(a),y=-.053-.0565*pow(front,1.28)
      const upper=section(a,y),lower=stem(a,.053-.031*front)
      const tangent=section(a,y+.001).sub(upper).normalize()
      const start=lower.clone().add(V(0,.0256-.015*front,0))
      const end=upper.clone().addScaledVector(tangent,-.0082-.0039*front*front)
      rim.push({a,y,lower,start,end,upper})
    }
    const headMesh=patch(sides,rows,(u,v)=>{
      const {a,y,lower,start,end,upper}=rim[Math.round(u*sides)],row=Math.round(v*rows)
      if(row<9)return stem(a,mix(-.159,lower.y+this.parts.head.position.y,row/9))
      if(row<throat){
        const t=(row-9)/(throat-9),m=1-t
        return V().addScaledVector(lower,m*m*m).addScaledVector(start,3*m*m*t)
          .addScaledVector(end,3*m*t*t).addScaledVector(upper,t*t*t)
      }
      const t=(row-throat)/(rows-throat)
      return section(a,mix(y,.12,t)-.012*sin(t*PI))
    },true)
    if(field)sculptSurface(headMesh,field,sides)
    const anchors=headMesh.getAttribute('uv')
    for(let i=0;i<anchors.count;i++){
      const row=Math.floor(i/(sides+1))
      anchors.setX(i,smooth(4,throat,row)-1)
    }
    mesh(face,skinZone(headMesh,2),this.skin)
    }
    for(const s of [-1,1]){
      // Helix, forked antihelix, tragus and the ear canal. The helix stops
      // above the earlobe; it is not a concentric ridge around a circular bowl.
      const ear=(a:number,r:number,back:number)=>{
        const h=sin(a)*r,q=cos(a)*r
        const rise=h+.062*q*(1-h*h),lateral=q*(.87+.233*rise)+.18*rise
        const relief=(x:number,y:number,sx:number,sy:number)=>bump(q-x,sx)*bump(h-y,sy)
        const rim=.0025*bump(r-.882,.107)*smooth(-.89,-.39,rise)
        const fork=.0021*bump(q-.311+.505*h*h,.18)*bump(h-.023,.546)
            +.00181*bump(q-.486+1.37*h,.138)*bump(h-.438,.248)
        const tragus=.00246*relief(-.58,-.139,.243,.25)
        const bowl=-.00228*relief(-.13,-.086,.285,.33)+.0011*relief(-.2,-.744,.441,.274)
        const x=.075*w+(focal?.0052:.0064)+(focal?.0114:.0104)*lateral+.0021*rise+rim+fork+tragus+bowl
        return V(s*(x-back*.013-(river?.0014:0)),-.028+(river?.024:focal?.0253:.0264)*rise,
          -.0057+(river?.0171:focal?.0182:.0167)*lateral+.0027*rise-.36*rim+.004*back)
      }
      const earShell=(steps:number,inside:boolean)=>{
        const g=patch(36,steps,(u,v)=>ear(u*TAU,inside?1-v:v,inside?v:0),true)
        if(field)sculptSurface(g,field,36)
        const uv=g.getAttribute('uv')
        for(let i=0;i<uv.count;i++){
          const a=uv.getX(i)*TAU,r=inside?1-uv.getY(i):uv.getY(i)
          uv.setXY(i,cos(a)*r,4.5+.5*sin(a)*r)
        }
        mesh(face,g,this.skin)
      }
      earShell(16,false);earShell(4,true)
      const eye=new T.Group();eye.name=s===1?'右眼':'左眼';face.add(eye)
      const base=(k:number)=>-.0108+((signature?.archTilt??(river?.00046:valley?.00024:focal?.00002:.00105))+p.tilt*.0028)*k+(focal?.00017*s:0)+(broker?s*.00059:0)
      const lid=(k:number,upper:boolean)=>{
        const wing=pow(max(0,1-k*k),upper?.74:.96)*(signature?.eyelid(k,upper)??1)
        if(river){
          // A relaxed long canthus, fan-shaped upper corner and a low, much
          // straighter return. Blink surfaces sample the exact same chord.
          const taper=1-.21*smooth(.69,.99,abs(k))
          // The upper rim spans the iris instead of arching over a fully
          // open disc. Taper the outer corner without lowering the brow.
          return base(k)+eyeH*wing*taper*(upper?.957-.054*k+.038*k*k:-.745+.038*k)
        }
        if(valley){
          // Keep a limbal arc, but stop the white at the two canthi instead
          // of stretching a straight triangular wedge beyond the iris.
          const duct=1-.31*smooth(.54,.94,abs(k))-.097*bump(k+.72,.24)
          const curve=upper?1+.114*k+.307*k*k-.134*k*k*k*k:1+.224*k+.046*k*k
          return base(k)+((upper?.851:-.909)*eyeH*curve+(.00017*s+.000068*k)*(upper?1:.52))*wing*duct
        }
        if(focal)return base(k)+(upper?.927:-.825)*eyeH*wing*(upper?1+.029*k+.351*k*k-.151*k*k*k*k:1+.211*k)
          +(.00021*s+.000083*k)*wing*(upper?1:.54)
        return base(k)+(upper?.953:-.826)*eyeH*wing*(upper?1+.113*k:1+.25*k)

      }
      // Fit a spherical corneal cap into the oblique chord through the two
      // canthi. Both eyelids sample this very same arc, not the cheek surface.
      const inside=depth(center-eyeW,base(-1)),outside=depth(center+eyeW,base(1))
      const delta=.5*(outside-inside)
      const radius=(river?.0479*w:focal?.0281:.0392)*(1+.09*p.eyes),chordSq=eyeW*eyeW+delta*delta
      const anchor=sqrt(max(0,radius*radius-chordSq))
      const eyeAt=(k:number,y:number,offset=0)=>{
        const x=s*(center+k*eyeW),dy=y-base(k)
        const sphere=sqrt(max(0,radius*radius-k*k*chordSq-dy*dy))-anchor
        const lens=river?.00081*bump(k,.56)*bump(dy,.0098):focal?.00132*bump(k,.493)*bump(dy,.0069):0
        const z=.5*(inside+outside)+k*delta-sphere*(focal?.896:1)-lens
        const v=pt(x,y);v.z=min(v.z-.0004,z-.0005)-offset;return v
      }
      // Store the projected open and shut curves. Endpoints meet at a softly
      // curved resting line, preserving a full-width eyelash and natural volume.
      const centre=pt(s*(center-(river?.00126:valley?-.000036:focal?.00083:.00102)),river?-.00994:valley?-.00972:focal?-.00948:-.00988)
      const centerY=centre.y
      const blink=(nx:number,ny:number,mat:T.Material,sample:(u:number,v:number,shut:boolean)=>T.Vector3,upperFold=false)=>{
        const g=patch(nx,ny,(u,v)=>sample(u,v,false))
        const pos=g.getAttribute('position') as T.BufferAttribute
        if(mat===this.skin){
          // Filter the lid normals toward their support surface. This retains
          // volume while avoiding a hard white edge along the skin fold.
          const normals=g.getAttribute('normal'),n=V(),support=V(),h=.001
          skinZone(g,upperFold?8:10)
          for(let i=0;i<pos.count;i++){
            const x=pos.getX(i),y=pos.getY(i)
            support.set(depth(x+h,y)-depth(x-h,y),depth(x,y+h)-depth(x,y-h),-2*h).normalize()
            n.fromBufferAttribute(normals,i)
            if(n.z>0)support.negate()
            const blend=g.getAttribute('uv').getY(i)-(upperFold?8:10)
            n.lerp(support,river?.82+.18*smooth(.19,.78,blend):focal?.49+.51*smooth(.19,.78,blend):signature?.70+.30*smooth(.21,.81,blend):.88).normalize()
            normals.setXYZ(i,n.x,n.y,n.z)
          }
        }
        const open=new Float32Array(pos.array),closed=new Float32Array(open.length)
        const uv=mat===this.iris?g.getAttribute('uv') as T.BufferAttribute:undefined
        for(let i=0;i<pos.count;i++){
          sample((i%(nx+1))/nx,Math.floor(i/(nx+1))/ny,true).toArray(closed,3*i)
          if(uv)uv.setXY(i,(pos.getX(i)-centre.x)/this.irisSize,(pos.getY(i)-centerY)/this.irisSize)
        }
        this.lids.push({side:s,centerX:centre.x,centerY,pos,open,closed,uv})
        const piece=mesh(eye,g,mat);piece.castShadow=false
      }
      const seam=(k:number)=>base(k)-(signature?.breath??.00187)*(1-k*k)
      const aperture=(u:number,v:number,shut:boolean)=>{
        const k=u*2-1
        return eyeAt(k,shut?seam(k):mix(lid(k,false),lid(k,true),v))
      }
      if(this.cornea){
        this.iris.uniforms.opticalPlane.value.set(s*centre.x,centre.y,this.irisSize)
        blink(34,12,this.iris,(u,v,shut)=>{
          const pigment=lensSurface(u,v,+shut,aperture,false)
          // A widened, shallower graphic eye is not the old spherical dish.
          // Ease its recess at low brows rather than moving the pupil off-axis.
          if(river&&!shut) pigment.z=mix(aperture(u,v,false).z,pigment.z,.58)
          return pigment
        })
        blink(34,12,this.cornea,(u,v,shut)=>lensSurface(u,v,+shut,aperture,true))
      }else blink(34,8,this.iris,aperture)
      for(const upper of [true,false]){
        const side=upper?1:-1
        // The skin returns to the socket over the convex lid margin. An
        // eyelid folds as the eye closes, leaving the eyebrow unmoved.
        blink(34,5,this.skin,(u,v,shut)=>{
          const k=2*u-1,x=s*(center+k*eyeW),taper=pow(sin(PI*u),.53)
          const a=shut?seam(k):lid(k,upper)
          const b=lid(k,upper)+side*(focal?(upper?.0085:.0063):upper?.0065:.0059)*taper
          const y=mix(a,b,v),edge=eyeAt(k,y,.00036)
          return V(edge.x,edge.y,mix(edge.z,depth(x,y)+.00067,smooth(.1,1,v))-(upper?.00051:signature?.cheek??.00051)*sin(PI*v)*taper)
        },upper)
        blink(36,2,focal?upper?this.lash:this.waterline:upper?this.dark:this.eyelid,(u,v,shut)=>{
          const k=mix(-1,upper?river?1.055:focal||signature?1.037:1.107:1,u),x=clamp(k,-1,1)
          const stroke=river?((upper?.00119:.00022)*(.68+.70*u)*pow(max(.00001,sin(PI*u)),.56)):(signature?.lashes??1)*(upper?(rider?(signature?.00194:.00291):valley?.00097:focal?.00159:.00239):valley?.000157:focal?.00028:.00077)*pow(max(.00001,sin(PI*u)),.71)*(.54+.73*u)
          const y=(shut?seam(x):lid(x,upper))+(k>1?(k-1)*(river?.014:.011):0)+(v-.24)*stroke*side
          return eyeAt(k,y,river?.00106:focal?.000712:.00089)
        })
      }
      // Ink brow in two weights, following the superciliary ridge rather
      // than mirroring the arch of the eye below.
      if(signature){
        const textured=this.feather
        const stroke=mesh(face,patch(48,9,(u,v)=>{
          const [x,y,h]=signature.brow(u,s,focal?p.brow:.36*p.brow)
          const full=textured?1:.023+.30*pow(max(0,sin(PI*pow(u,.696))),.65)
          return pt(x*s*w,y+(v-.5)*h*full,.00056)
        }),textured||this.dark)
        stroke.castShadow=false
      }
      if(!signature&&!focal)mesh(face,patch(36,3,(u,v)=>{
        const x=s*(.0118+.0454*u)*w
        const y=(focal?.00116:-.00135)+(rider?.00231+.0009*sin(u*PI):0)+s*.00036*(1-u)+(broker?s*.0012*(1-.51*u):0)+((focal?.00037:.00677)+.0069*p.brow)*u+(focal?.00073:.00034)*sin(PI*u)-(focal?.00174:.00235)*smooth(.68,1,u)
        const thick=.00026+(profile?.arch??1)*(focal?.00439:.00474)*pow(max(0,sin(PI*pow(u,.657))),.62)*(.94+.1*sin(PI*u))
        return pt(x,y+v*thick,.00059)
      }),this.dark)
      if(!signature&&focal&&this.feather){
        const stroke=mesh(face,patch(48,9,(u,v)=>{
          if(river){
            const x=s*(.0125+.0458*u)*w
            const y=.00655+s*.00013*(1-u)+(.00022+.0053*p.brow)*u+.00080*sin(PI*u)-.00135*smooth(.62,1,u)
            return pt(x,y+(v-.5)*(.00997-.00219*smooth(.55,1,u)),.00069)
          }
          if(valley){
            const x=s*(.01162+.04563*u)*w
            // Inner fibres sit above the socket even in a downward glance.
            const y=.00573+s*.00029*(1-u)+(-.00331+.00594*p.brow)*u+.00086*sin(PI*u)+.00045*bump(u-.608,.2)-.00145*smooth(.61,1,u)
            return pt(x,y+(v-.5)*(.01176+.0007*sin(PI*u)-.00221*smooth(.6,.92,u)),.00048)
          }
          const x=s*(.0108+.0481*u)*w
          const y=.00243+s*.00025*(1-u)+(.00045+.00594*p.brow)*u+.00038*sin(PI*u)-.00092*smooth(.62,1,u)
          return pt(x,y+(v-.5)*.01185,.00049)
        }),this.feather)
        stroke.castShadow=false
      }
      if(!signature&&!focal)for(let j=0;j<7;j++){
        mesh(face,patch(7,1,(u,v)=>{
          const x=s*(.0109+j*.00146+.0048*u)*w
          const y=-.00135+(rider?.00231:0)+s*.00036+.0002*j+.00382*u+.00062*v*(1-.65*u)
          return pt(x,y,.00064)
        }),this.dark)
      }
    }
    // Lip seam and nares are painted in object space under the curvature
    // of this mesh, so they cannot float off a profile or stick through it.
    join(face)
    if(river)markRiverFace(face,this.skin,this.iris,this.cornea,this.feather,this.lash,this.waterline)
    if(acting){
      acting.bindBrow(face,signature&&this.feather?this.feather:this.dark,signature?onBrow:pt,w)
      if(acting.role==='father'||acting.role==='physician'){
        this.whiskers(acting,face,pt,w)
      }else if(broker){
        // Fine double brush of hair, settled above the moving lip.
        const moustache=new T.Group()
        moustache.name='唇上细髭';face.add(moustache)
        for(const side of [-1,1])for(let i=0;i<5;i++){
          mesh(moustache,patch(22,2,(u,v)=>{
            const x=(.0012+u*(.019+.00144*i))*w
            const y=-.0599-.00079*i-.00243*sin(2.16*u)-.0032*u*u*u+.00068*side*u
            return pt(side*x,y+.00182*v*pow(max(0,sin(PI*u)),.48),.00116+.0004*sin(PI*u))
          }),this.hairMat)
        }
        join(moustache)
      }
    }
    for(const part of face.children)if(part instanceof T.Mesh&&part.material===this.skin)part.customDepthMaterial=this.neckDepth
  }
  private whiskers(acting:PortraitPerformance,face:T.Object3D,
                   pt:(x:number,y:number,amount?:number)=>T.Vector3,w:number){
    const old=acting.role==='physician',m=this.hairMat
    const chin=new T.Group(),upper=new T.Group()
    chin.name='颏下胡须';upper.name='唇上髭'
    acting.chin=chin;face.add(chin,upper)
    for(const s of [-1,1]){
      // Moustache grows from the philtrum and splits clear of the lip line.
      for(let j=0;j<5;j++){
        mesh(upper,patch(16,3,(u,v)=>{
          const x=(.00036+u*(.026+.001*j))*w
          const y=-.0606-.0038*sin(u*2.34)-.0012*j-.008*u*u*u
          return pt(s*x,y+.00274*sin(u*PI)*v,.0017+.00052*j+sin(v*PI)*.00127)
        }),m)
      }
      if(old)strip(upper,m,[[s*.021,-.066,-.094],[s*.029,-.081,-.098],
        [s*.033,-.096,-.103],[s*.043,-.122,-.096]],.0046,.0017,true)
    }
    // Continuous beard underlayer hugs the planes of the jaw. Fibres
    // grow along this surface, never through one another or across bare skin.
    const fur=(u:number,v:number,pad=0)=>{
      const t=2*u-1,r=abs(t),farmer=!old
      const rootY=-.0814-.0076*bump(r-.41,.31)+(old?.0018:.0085)*pow(r,3)
        +.00088*sin(29*t)+.00058*sin(53*t)
      const rootX=w*t*(old?.034:.047)
      const edgeX=w*t*(old?.026:.0367),edgeY=-.105+.0092*r*r
      const relief=.00093*sin(32*t+v*2.77)+.00042*sin(t*77-v*5)
      const lower=old?.284:.577
      const inset=.0056+relief
      const rim=pt(edgeX,edgeY,inset)
      if(v<lower){
        const q=v/lower
        const y=mix(rootY,edgeY,q)
        const x=mix(rootX,edgeX,q*q)
        const thickness=mix(.00009,inset,smooth(0,.83,q))+.00079*sin(q*PI)
        return pt(x,y,thickness+pad)
      }
      const q=(v-lower)/(1-lower)
      const taper=pow(r,1.55)
      const tipZ=old?-.115+.023*taper:-.083+.007*taper
      const lipY=old?-.208+.065*taper+.009*bump(t+.08,.2):-.127+.024*taper
      const wisp=(.00116*sin(33.8*t)+.00057*sin(61*t))*(farmer?1:4.5)
      return V(mix(rim.x,rim.x*(farmer?.82:.72),q)+.002*sin(q*PI+r)*q,
        mix(rim.y,lipY+wisp,q),mix(rim.z,tipZ-relief,q)-.00165*sin(PI*q)-pad)
    }
    mesh(chin,patch(98,16,(u,v)=>fur(u,v)),m)
    // A darker return plane follows the chin into the throat; the lateral
    // profile reads as a gathered mass rather than a cut-out triangle.
    mesh(chin,patch(48,12,(u,v)=>{
      const q=fur(u,(old?.163:.403)+v*(old?.837:.597))
      q.z+=pow(sin(PI*u),.42)*sin(v*PI)*(old?.027:.019)
      return q
    }),m)
    for(let i=-9;i<=9;i++){
      const u=.5+i*.051,f=.5+.5*sin(i*2.71)
      const length=old?.91+.16*f:.87+.22*f
      mesh(chin,patch(4,12,(s,t)=>{
        const width=.041*pow(1.001-t,.73)
        const u0=u+.012*sin(i+t*3.7)*t+(s-.5)*2*width
        const p=fur(u0,mix(.016+.074*f,length,t),.00058+.00167*sin(PI*s)*sin(PI*t))
        return p
      }),m)
    }
    join(chin);join(upper)
  }
  private coiffure(p:FaceParams){
    const {hair,pony}=this.parts;clean(hair);clean(pony)
    const w=1+.115*p.width,m=this.hairMat,cord=this.folds[1]
    const role=this.performance?.role
    if(!role&&this.flyaway&&this.crownRim&&this.scalpAt){
      this.crownRim.color.set(p.hair===1?'#c3d4d9':p.hair===2?'#c2c590':'#b38d63')
      const scalp=this.scalpAt
      const arrange: typeof riverLocks=this.riverActive?riverLocks:portraitLocks
      arrange(hair,pony,p.hair,0,this.riverActive?riverForm:this.faceRig,(a,y)=>{
        const q=scalp(a,y);q.x/=w;return q
      },{
        base:m,card:this.flyaway,pin:p.hair===1||this.referenceHairPreview?this.crownRim:this.leather,
        edge:this.crownRim,stone:this.jade,cord
      },{patch,mesh,join},this.valley,this.referenceHairPreview,this.referenceHairAtelier,this.referenceHairSweep)
      return
    }
    const capField=Object.keys(this.faceRig).length?new FacialField(this.faceRig,{width:p.width},false):undefined
    const local=isPortRole(role),salon=isSalonRole(role)
    const wrapped=role==='father'||role==='broad'||local||role==='ochreGuest'
    const low=p.hair===2,knot=p.hair===1
    const cap=(a:number,v:number,amount=0)=>{
      const z=cos(a),side=sin(a)
      const ear=bump(z-.045,.224)
      const root=.0019*sin(5*a+.7)+.00083*sin(11*a+2)+.00037*cos(17*a+.55)
      const fall=role?0:.016*bump(z+.67,.349)+.013*bump(z+.206,.124)+.019*bump(z-.338,.133)
      const end=.055-fall+(wrapped?.011:role==='physician'?.015:0)-.115*pow((1-z)*.5,1.14)-.025*pow(abs(side),3.1)+.033*ear+root-(role?.021:0)*(1-smooth(-.65,.07,z))
      amount-=.0031*(1-smooth(.0,.056,v))*smooth(.14,.79,z)
      const lat=mix(Math.asin(clamp((end-.007)/.131,-.98,.94)),PI*.5-.001,v)
      const depth=1+.023*sin(PI*v)+.009*sin(a*16+v*5)
      const vtx=V(side*cos(lat)*(.086*w*depth+amount),.007+(.131+amount)*sin(lat),
        .005-(z>0?.111:.116)*z*cos(lat)*depth-amount*z-.019*(1-smooth(-.88,-.3,z))*(1-smooth(0,.38,v)))
      return capField?capField.deform(vtx,vtx):vtx
    }
    mesh(hair,patch(116,24,(u,v)=>cap(TAU*u,v),true),m)
    // Downy, irregular hairline. Half the roots recede into the cap rather
    // than ending in a string of identical triangular tips across the temple.
    for(let i=-19;i<20;i++){
      const a=i*.071+.023*sin(6.09*i),sign=a<-.12?-1:1
      const width=.012+.008*cos(1.98*i),flow=sign*(.04+.025*cos(i*2.46))
      const drop=.0015+.00096*sin(i*1.83)
      mesh(hair,patch(3,4,(u,v)=>{
        const angle=a+(u-.5)*width*(.02+v)+flow*(1-v)
        const p=cap(angle,v*.058,.0017*(1-v)+.00016)
        p.y-=drop*(1-v)*(1-v)
        return p
      }),m)
    }
    // Separate swept, elliptical locks. A projected reference vector prevents
    // flips along nearly vertical sections; the ends taper to a fine nib.
    const tress=(node:T.Object3D,path:number[][],width:number,thick:number,
                  axis=V(1,0,0),tail=.015,sub=14)=>{
      const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>V(x*w,y,z)),false,'catmullrom',.48)
      const g=patch(role?8:10,role?sub:sub+5,(u,v)=>{
        const t=curve.getTangent(v),p=curve.getPoint(v),a=TAU*u
        let across=axis.clone().addScaledVector(t,-t.dot(axis))
        if(across.lengthSq()<.005)across=V(0,0,1).cross(t)
        across.normalize()
        const out=V().crossVectors(t,across).normalize()
        const size=(.67+.41*sin(PI*min(1,v*1.46)))*(.22+.78*smooth(0,.213,v))*(1-(1-tail)*pow(v,1.96))
        return p.addScaledVector(across,width*size*cos(a)).addScaledVector(out,thick*size*sin(a))
      },true)
      mesh(node,g,m)
    }
    for(let i=0;i<21;i++){
      const a=TAU*i/21
      const lock=patch(role?6:8,role?17:28,(u,v)=>{
        const t=a+.36*(u-.5)+.35*v+.041*sin(v*PI*2+i)
        const v0=.001+(1+.86*sin(i*57))*.013
        return cap(t,mix(v0,.987,v),(.0005+.005*sin(PI*u))*(1-v*.57)*smooth(0,.162,v))
      })
      mesh(hair,lock,m)
    }
    // An uneven part runs from the temple over the hairline. Left and right
    // locks follow different rhythms; their free ends frame, not cover, the eyes.
    const part=role==='houseLady'?.009:role==='youngMiss'?-.017:role==='huntRider'?-.011:low?-.016:knot?.002:.022
    for(const side of [-1,1]){
      const long=side===(low?1:-1)
      if(!role){
        // Short curved strands continue behind the ear; a broken edge
        // at the temple avoids the conspicuous hard outline of a hair cap.
        for(let j=0;j<9;j++){
          const d=j*.0032,r=sin(j*2.813),x=side*(.076+.004*r)
          tress(hair,[[x*.88,.079,-.047+d],[x*1.08,.028,-.054+d],
            [x*1.059,.004,-.045+d],[x*1.014,-.023-.009*r,-.043+d],
            [x*.951,-.041-.0168*r,-.047+d]],.0041-.0017*r,.00183,V(.38*side,0,1),.007,15)
        }
        for(let j=0;j<11;j++){
          const d=j*.0068,r=sin(1.99*j)
          tress(hair,[[side*.066,.065,.032+d*.53],[side*(.084-.27*d),.01,.024+d],
            [side*(.079-.27*d),-.038,.025+d*.97],[side*(.073-.28*d),-.066,.029+.93*d],
            [side*(.059-.32*d+.004*r),-.109-.025*r,.042+.735*d]],.0063-.00182*r,.0024,V(.76*side,0,1),.015,15)
        }
        // Narrow tapered strands open the broad temple lock. These are
        // swept sections, not transparent cards across the eyelids.
        for(let j=0;j<4;j++){
          const drift=sin(j*7.32+side*.8),left=side<0?.004:0
          tress(hair,[[part*.8,.113,-.052],[part+side*(.014+.008*j),.086,-.092+.001*j],
            [side*(.034+.009*j),.058+.008*drift,-.106+.008*j],
            [side*(.049+.008*j+.004*drift),.029+.009*drift,-.089+.007*j],
            [side*(.057+.006*j),.012+.008*drift-left,-.086+.009*j]],
            .00248-.00023*j,.00082,V(.81,.33*side,-.56*side),.003,17)
        }
      }
      for(let j=0;j<(wrapped||role==='physician'?0:5);j++){
        const n=j/4,arc=(long?.024:.012)+.0021*sin(j*4.34)
        const root=part*(1-n*.4)+side*.01*n,drape=(salon?(role==='youngMiss'?.005:-.017):role==='huntRider'?.001:knot?-.007:low?.011:0)+arc
        const finish=side*(.058+.021*n+.005*sin(j*9.6))
        tress(hair,[[root*.63,.127,.039],[root+side*.012*n,.126,-.040],
          [root+side*(.012+.024*n),.091+.004*n,-.089+.018*n],
          [root+side*(.024+.025*n),.076-drape*(1-n)+.012*n,-.103+.024*n],
          [side*((long?.04:.052)+.025*n),.059-drape*(1.22-n)+.009*n,-.102+.042*n],
          [finish,.025-drape*(1.14-n)+.002*sin(j*5),-.082+.019*n]],
          .0145+.0027*cos(j*2),.0048,V(.56,.43*side,-side*.49),.021,26)
      }
      for(let i=0;i<(wrapped?2:4);i++){
        const d=i*.0049
        tress(hair,[[side*.019,.13,.023],[side*(.059+d),.092,-.056+d],
          [side*((wrapped?.064:.073)+d),.038,-.069+d+(wrapped?.018:0)],[side*(.0719+d),-.005,-.063+d*1.72],
          [side*(.0705+d+.0018*sin(i*2.13)),-.045,-.061+d*1.54],
          [side*(.061+.009*sin(i*2)+d),-.071-i*.008-(wrapped?-.025:low?.064:.004)+.011*sin(i*3.76),-.063+d*2.07]],
          .0092-i*.001,.0036,V(.61*side,0,.81),.009,23)
      }
      if(!knot&&!wrapped){
        // A pair of fine loosely curled wisps breaks up the temple silhouette.
        tress(hair,[[.027*side,.11,-.067],[.068*side,.053,-.073],
          [.076*side,-.006,-.061],[.069*side,-.041,-.067],
          [.071*side,-.064,-.069],[.063*side,-.077+.013*side,-.066]],.0039,.0015,V(.85,0,.51*side),.006,19)
      }
      // Fine strands run from behind the ear, leaving the ear rim exposed.
      for(let i=0;i<3;i++){
        const d=i*.008
        tress(hair,[[side*.028,.131,.022],[side*.076,.079,.036+d],
          [side*(wrapped?.068:.088),.015,.029+d],[side*.08,-.053,.026+d],[side*.065,-.112,.048+d],
          [side*(.081+.031*sin(i*5)),low?-.345:local?-.090-i*.019:-.153-i*.034,.098-d]],
          .0106-i*.002,.0041,V(.61*side,0,.74))
      }
      if(low)for(let i=0;i<4;i++){
        const x=side*(.054+.009*i)
        tress(hair,[[x*.57,.087,.072],[x,.014,.089],[x*1.03,-.117,.103],[x*1.18,-.263,.15],
          [x*1.68,-.469+.072*sin(i*3.78),.174-.009*i]],.026,.012)
      }
    }
    if(!knot&&!wrapped){
      tress(hair,[[part,.121,-.053],[part-.011,.076,-.102],
        [part-.014,.045,-.111],[part-.040,.018,-.106],[part-.049,.008,-.102]],.0071,.0037,V(.8,-.37,.4),.008,23)
      tress(hair,[[part+.005,.1,-.04],[part+.007,.068,-.104],
        [part+.019,.041,-.108],[part+.022,.019,-.099],[part+.019,.009,-.098]],.0052,.0031,V(.8,.37,-.41),.009,18)
      for(let i=0;i<3;i++){
        tress(hair,[[part,.121,-.057],[part-.009+.003*i,.082,-.104],
          [part-.019-.007*i,.052,-.112],[part-.043-.009*i,.031+.004*i,-.108+.006*i],
          [part-.067-.01*i,.004+.012*i,-.105+.006*i]],.0047-i*.0011,.0017)
      }
      tress(hair,[[.028,.12,-.055],[.044,.075,-.102],[.052,.041,-.095],[.049,.012,-.095]],.0021,.0011)
    }
    if(salon){
      pony.visible=false
      salonHair(role,hair,w,this.folds,m,{patch,mesh,join,strip,loft})
      join(hair)
      return
    }
    if(isLaneRole(role)){
      this.hood=laneHeadwear(role,hair,pony,w,this.folds,m,{patch,mesh,join,strip,loft})
      if(this.hood){this.hood.visible=this.hooded;pony.visible=!this.hooded}
    }
    if(local){
      pony.visible=false
      dockHeadwear(role,hair,w,this.folds,{patch,mesh,join,strip,loft})
      join(hair)
      return
    }
    if(wrapped&&role!=='ochreGuest'){
      const scarf=role==='father'?this.folds[1]:this.folds[0]
      // Off-centre folded cloth and the two narrow tails of its knot.
      for(const row of [0,1]){
        mesh(hair,patch(42,6,(u,v)=>{
          const a=u*TAU,q=cos(a)
          const y=.012+q*.023+.004*sin(2*a+.5)+v*(row?.019:.039)+row*.003
          const r=.0027*sin(PI*v)+.0029*row+.0063*smooth(.036,.071,y)+.0022
          const sphere=sqrt(1-pow((y-.007)/.142,2))
          return V(w*sin(a)*(.091+r)*sphere,y,.005-q*(q>0?.1085+r:.121+r)*sphere)
        },true),scarf)
      }
      for(const i of [-1,1])strip(hair,scarf,[[.045,.013,.11],[.066,.011,.117],[.108,-.012,.114],
        [.109+.027*i,-.121+.034*i,.115]],.016,.003,true)
    }
    pony.position.set(0,knot?.128:low?.012:.107,knot?.041:low?.102:.071)
    // A wrapped cloth tie and modest dark wood pin rather than a plated crown.
    const band=new T.Group();band.rotation.x=knot?.21:low?1.27:.71;pony.add(band)
    loft(band,m,[[-.029,.022,.023],[-.013,.041,.039],[.013,.039,.036],[.05,.028,.022],[.064,.001,.001]],18)
    loft(band,cord,[[-.008,.042,.041],[.002,.045,.043],[.02,.043,.04],[.025,.040,.039]],18)
    loft(band,this.folds[3],[[.006,.045,.043],[.011,.045,.043]],18)
    if(knot){
      for(let j=0;j<9;j++){
        const a=TAU*j/9
        tress(pony,[[.017*sin(a),0,.02*cos(a)],[.047*sin(a),.041,.042*cos(a)],
          [.029*sin(a+.61),.072,.033*cos(a+.61)],[0,.062,-.006]],.022,.011,V(cos(a),0,-sin(a)),.35,11)
      }
      if(role!=='huntRider'&&role!=='blueGuest'){
        mesh(pony,new T.CylinderGeometry(.0025,.0037,.163,9),this.leather,0,.035,0).rotation.z=1.41
        mesh(pony,new T.OctahedronGeometry(.009,0),this.jade,-.082,.049,0).scale.set(1.71,.8,.8)
      }
    }else{
      const length=low?.391:.474
      for(let j=0;j<11;j++){
        const a=TAU*j/11,dx=.029*sin(a),dz=.026*cos(a)
        tress(pony,[[dx*.66,.016,.019],[dx*1.12,.049+dz,.074],[dx*1.42,.004+dz,.119+dz],
          [dx*1.39,-.119,.137+dz],[dx*1.35+.017,-.247,.119+dz],
          [dx*1.73+.024*sin(j*3),-length-.05*sin(j*2.8),.16+.039*cos(j*2.42)]],.023,.011,V(cos(a*.44),0,-sin(a*.44)),.018,16)
      }
    }
    if(role==='father')pony.scale.setScalar(.76)
    if(role==='broad')pony.scale.set(1.05,.71,.84)
    join(hair);join(pony);join(band)
  }
  private body(){
    const {waist,chest,arms,legs,satchel,sword,sky,base,pony,neck,scabbard,hilt}=this.parts
    const [robe,lining,trim,mid,gold]=this.folds,boot=this.boot
    const fit=this.cut.hanPhysique===true&&!this.performance
    const line=fit&&this.cut.hanShoulderLine===true
    const structured=line&&this.travelCoatStudy
    const recut=this.riverCoat
    const shoulders:((u:number,v:number,pad:number)=>T.Vector3)[]=[]
    let originalClasp:T.Group|undefined
    // Dye extends from the coat sections down onto the separated riding
    // panels. Rough fibre and narrow braid, not metallic slabs or emissive.
    const mantle=structured?textile(recut?'#194459':'#315a63'):robe
    const panel=structured?textile(recut?'#18364a':'#2b505a'):lining
    const binding=structured?textile(recut?'#85b0c4':'#598780'):mid
    const braid=structured?textile(recut?'#baa778':'#988b6c'):gold
    const threads=recut?{lining:panel.color,border:binding.color,gilt:braid.color}:undefined
    const shoulderWeft=structured?weaveShoulderBraid(textile(recut?'#1b485b':'#315a63'),threads):robe
    if(recut){
      braid.roughness=.57;braid.metalness=.18
      this.riverSeams=[mantle,shoulderWeft,panel,binding,braid]
    }
    const fabric=(mount:T.Object3D,group:Drapery,length:number,width:number,side:number,color:T.Color,offset:T.Vector3)=>{
      this.cloth.push({mount,group,length,width,side,color,offset})
    }
    // A continuous fitted shell. Every lapel is cut from the same surface so
    // adjacent panels follow each other's changing radius, even on broad builds.
    const opening=(y:number)=>{
      // Bias the crossing towards the shoulder. The V follows the garment
      // radius in order to stay fitted as the shoulder falls into the neck.
      const u=clamp((y-.369)/.166,0,1)
      const width=.063*(1-pow(1-u,2.32))
      return Math.asin(min(.981,width/radii(y)[0]))
    }
    const radii=(y:number)=>{
      const taper=smooth(.432,.539,y)
      // Tailor the hero's cloth rather than re-scaling the limbs. Slightly
      // open the upper rib cage and bring the front/side planes in at the
      // waist. Deltoid, clavicle and cuff still share their old contact points.
      const hip=this.cut.travelCut?.0125*bump(y-.124,.105):0
      const rib=this.cut.travelCut?.0048*bump(y-.337,.076):0
      const x=.156+.035*smooth(.078,.31,y)+.015*smooth(.324,.398,y)-.14*taper-hip+rib
      const z=.11+.015*smooth(.08,.274,y)-.011*smooth(.31,.435,y)-.054*taper-.56*hip
      if(!fit)return [x,z]
      const shape=hanTorso(y,0)
      const shoulder=line?.0092*bump(y-.405,.051):0
      const hollow=line?.0054*bump(y-.121,.090):0
      const ribCut=structured?travellingTorso(y,0).width:0
      const width=x+shape.width+shoulder-hollow+ribCut
      return [recut?riverChest(y,0,width,z).width:width,z]
    }
    const surface=(a:number,y:number,pad=0)=>{
      const [x,z]=radii(y),front=cos(a)
      const twist=.39*sin(y*9)+1.36*y
      const pleat=.0039*sin(a*11+twist)+.0027*sin(a*17+2.22*twist)+.0019*sin(24*a+1.6-y*4)
      const gathers=(1-smooth(.094,.31,y))*(.0027*sin(81*y+3.8*sin(a))+.0024*cos(46*y-2*sin(a)))
      const radius=pad+(pleat+gathers)*(1-smooth(.329,.525,y))*(recut?.55:1)
      let depth=fit?z+hanTorso(y,a).depth:z
      if(line)depth+=.0045*bump(y-.354,.053)*max(.14,-front)-.0041*bump(y-.103,.091)
      if(structured)depth+=travellingTorso(y,a).depth
      if(recut)depth=riverChest(y,a,x,depth).depth
      return V((x+radius)*sin(a),y,-(depth+radius)*front+.0009)
    }
    mesh(chest,patch(68,38,(u,v)=>{
      const y=mix(.016,.534,v),a=opening(y)
      return surface(mix(a,TAU-a,u),y)
    }),robe)
    // Save the two true cut edges on the portrait rig before batching.
    const cutEdge=(g:T.BufferGeometry,width:number,offset:number)=>{
      if(this.performance)return
      const p=g.getAttribute('position'),line:T.Vector3[]=[]
      for(let i=offset;i<p.count;i+=width)if(p.getY(i)>.46)line.push(V().fromBufferAttribute(p,i))
      this.placket.push(line)
    }
    // The collar opens into a V. The narrow undercollar sits behind the
    // outer lapel; only the long leading flap continues through to the sash.
    for(const side of [-1,1]){
      const band=(mat:T.Material,start:number,end:number,base:number,depth:number,bulge:number)=>{
        const count=base<.30?38:21
        const strip=mesh(chest,patch(4,count,(u,v)=>{
          const t=base<.30?18/38:3/21
          const y=base>.369?mix(base,.534,v):(v<t?mix(base,.369,v/t):mix(.369,.534,(v-t)/(1-t)))
          const r=radii(y)[0]
          const pre=min(.369,y)-.369
          const a=opening(y)+pre*(2.94-2*pre*pre)+mix(start,end,u)/r
          const pad=depth+(isPortRole(this.performance?.role)?.0085:0)+.0022*sin(PI*v)+bulge*sin(PI*u)-(side===1?0:.016*(1-smooth(.351,.365,y)))
          return surface(side*a,y,pad)
        }),mat)
        if(mat===trim)cutEdge(strip.geometry,5,0)
      }
      const leading=side===1,base=leading?(this.performance?.role==='dockBroker'?.327:.038):.354,pad=leading?.006:.0018
      band(trim,-.014,.001,leading?.368:.373,pad-.001,.0015)
      if(recut){
        // Turn back the pale lapel over a dark, continuous woven underlap.
        // Same cut edges at the neck; fall into the belt on a single bias.
        band(lining,-.005,.050,base,pad+.0024,.0028)
        band(binding,.009,.042,base,pad+.0053,.0026)
        band(mid,.034,.042,base,pad+.0068,.0016)
        band(braid,.044,.048,base,pad+.0051,.0007)
      }else{
        band(lining,-.004,.032,base,pad+.0018,.0027)
        band(mid,.001,.025,base,pad+.004,.0019)
        band(robe,.004,.021,base,pad+.0051,.0017)
        band(mid,.031,.034,base,pad+.003,.0008)
      }
    }
    // Bias-cut undercollar. Both panels are trimmed from the same surface as
    // the coat and turned back along its neck, with no front/back overlap.
    for(const side of [-1,1]){
      const facing=(u:number,v:number,depth:number)=>{
        const y=mix(.365,.534,v),a=opening(y)
        const inner=Math.asin(.039*smooth(.41,.534,y)/radii(y)[0])
        const k=mix(inner,a+.066,u)
        return surface(side*k,y,depth-.005*u)
      }
      const inner=mesh(chest,patch(12,24,(u,v)=>facing(u,v,0)),trim)
      cutEdge(inner.geometry,13,12)
      mesh(chest,patch(3,24,(u,v)=>facing(.184*u,v,.0014)),mid)
    }
    const facing=mesh(chest,patch(34,4,(u,v)=>{
      const k=.797+u*(TAU-1.594)
      const y=.534+.0026*sin(v*PI)
      return surface(k,y,-.007*v)
    }),lining)
    if(!this.performance){facing.removeFromParent();this.facing=facing}
    // Rounded inside fold connects the neck-facing bias tape to the cloth,
    // including oblique and low-angle views down the collar.
    for(const s of [-1,1]){
      mesh(chest,patch(9,20,(u,v)=>{
        const y=mix(.416,.534,v)
        const a=Math.asin(.039*smooth(.41,.534,y)/radii(y)[0])
        const p=surface(s*a,y,.00142)
        return V(p.x*(1-u*.29),p.y-.012*u,p.z+.043*u)
      }),mid)
    }
    if(structured)for(const sign of [-1,1]){
      // These side-seamed vest panels are cut from the same full chest
      // section as the visible lapel. The central V remains soft cloth.
      const ribPanel=(u:number,v:number,pad:number)=>{
        const y=mix(recut?.072:.119,.466,v)+.025*sin(u*PI)*sin(v*PI)
        const a0=recut?mix(.64,.72,v)-.15*sin(v*PI):opening(y)+mix(.36,.15,v)+.13*sin(PI*v)
        const a1=recut?mix(1.21,1.53,v)-.18*pow(v,7):mix(.89,1.415,smooth(.03,.82,v))-.22*pow(v,7)
        const bulge=.0038*sin(u*PI)*sin(v*PI)
        return surface(sign*mix(a0,a1,u),y,pad+bulge)
      }
      mesh(chest,patch(16,26,(u,v)=>ribPanel(u,v,.0053)),mantle)
      mesh(chest,patch(3,26,(u,v)=>ribPanel(.018+.063*u,v,.0063)),binding)
      mesh(chest,patch(3,25,(u,v)=>recut
        ?ribPanel(.020+.056*u,v,.0084)
        :ribPanel(.025+.027*u,.17+.80*v,.0074)),braid)
      if(recut){
        // A turned cord sweeps out over the clavicle and returns along the
        // yoke. Geometry baked into the same material batch as the piping.
        mesh(chest,patch(2,28,(u,v)=>ribPanel(.16+.055*u+.59*pow(v,1.5),.70+.27*v-.031*sin(v*PI),.008)),braid)
        mesh(chest,patch(2,26,(u,v)=>ribPanel(.15+.037*u+.47*pow(v,1.5),.64+.249*v-.034*sin(v*PI),.008)),binding)
      }
      const backPanel=(u:number,v:number,pad:number)=>{
        const y=mix(.172,.472,v)-.039*u*(1-v)
        const a=mix(1.50+v*.04,2.56+.21*sin(PI*v),u)
        return surface(sign*a,y,pad+.003*sin(u*PI)*sin(v*PI))
      }
      mesh(chest,patch(18,22,(u,v)=>backPanel(u,v,.0052)),panel)
      mesh(chest,patch(3,22,(u,v)=>backPanel(.918+.043*u,v,.0064)),binding)
      mesh(chest,patch(12,2,(u,v)=>backPanel(.116+.74*u,.84+.012*v+.084*sin(u*PI),.0069)),braid)
    }
    const port=this.performance?.role
    if(isSalonRole(port))salonCoat(port,chest,this.folds,surface,{patch,mesh,join,strip,loft})
    if(isLaneRole(port))laneCoat(port,chest,this.folds,surface,{patch,mesh,join,strip,loft})
    if(isPortRole(port))dockJacket(port,chest,this.folds,surface,{patch,mesh,join,strip,loft})
    // Cross-wrapped linen at the waist and a single cord. Dark-on-dark
    // raised hems replace hard metallic rings at shoulders, elbows and knees.
    const sash=(mat:T.Material,y0:number,y1:number,thickness:number,slope:number)=>{
      mesh(waist,patch(38,5,(u,v)=>{
        const a=TAU*u,y=mix(y0,y1,v)+slope*sin(a+.2)
        const r=.166+thickness+.003*sin(v*PI)+.002*cos(a*7+v*.75)-.003*smooth(.063,.095,y)-(this.cut.travelCut?.0078:0)
        if(!fit)return V(sin(a)*r,y,-cos(a)*(r-.04))
        const inset=(line?.0070:.0048)*(.74+.26*smooth(.018,.085,y))+(structured?.0057*smooth(.012,.051,y)*(1-smooth(.060,.098,y)):0)
        return V(sin(a)*(r-inset+(recut?.018:0)),y,-cos(a)*(r-.04-inset*.48+(recut?.006:0)))
      },true),mat)
    }
    sash(lining,-.022,.096,.002,-.008)
    sash(mid,.009,.072,.004,.013)
    sash(robe,.015,.061,.006,.013)
    sash(lining,-.002,.035,.008,-.008)
    sash(this.leather,.024,.035,.011,-.009)
    if(structured){
      sash(panel,.029,.063,.008,-.004)
      sash(binding,.058,.064,.010,-.004)
      sash(braid,.035,.038,.011,-.004)
    }
    if(!isPortRole(port)&&!isSalonRole(port)){
      const buckle=new T.Group();buckle.position.set(.073,.025,recut?-.13:this.cut.travelCut?-.122:-.13);buckle.rotation.y=-.45;waist.add(buckle)
      originalClasp=buckle
      mesh(buckle,new T.TorusGeometry(.023,.0024,6,22),gold).scale.set(1,.95,.67)
      mesh(buckle,new T.TorusGeometry(.015,.005,6,20),this.jade,0,0,-.001)
      strip(waist,this.leather,[[.076,.012,-.135],[.089,-.065,-.143],[.088,-.12,-.149],[.106,-.176,-.144]],.0039,.002)
      mesh(waist,new T.OctahedronGeometry(.016,1),this.jade,.106,-.176,-.144).scale.set(.7,1.3,.55)
    }
    // Weighted fabric bends with the two neighbouring joints; compute bind
    // poses once before the animator takes ownership of the skeleton.
    const tailored=(parent:T.Bone,joint:T.Bone,g:T.BufferGeometry,m:T.Material,
                    label:string,start:number,end:number)=>{
      const pos=g.getAttribute('position')
      const indices=new T.Uint16BufferAttribute(new Uint16Array(pos.count*4),4)
      const weights=new T.Float32BufferAttribute(new Float32Array(pos.count*4),4)
      for(let i=0;i<pos.count;i++){
        const weight=smooth(start,end,pos.getY(i))
        indices.setXYZW(i,0,1,0,0)
        weights.setXYZW(i,weight,1-weight,0,0)
      }
      g.setAttribute('skinIndex',indices);g.setAttribute('skinWeight',weights)
      const drape=new T.SkinnedMesh(g,m)
      parent.add(drape);parent.updateWorldMatrix(true,true)
      drape.bind(new T.Skeleton([parent,joint]))
      const sleeve=joint.position.y<-.2
      // Conservatively enclose the entire range of poses for frustum culling.
      drape.boundingSphere=sleeve?new T.Sphere(V(0,-.235,0),.47):new T.Sphere(joint.position.clone(),recut?.72:.61)
      drape.castShadow=drape.receiveShadow=true
      drape.name=label
    }
    for(const s of [-1,1]){
      const a=arms[(s+1)/2],b=legs[(s+1)/2]
      // The deltoid slants into the shoulder. Loose sleeves are gathered at
      // the forearm, showing a narrow woven cuff and a fabric-wrapped wrist.
      // One continuous, weighted sleeve spans each elbow. The old pair of
      // intersecting rigid tubes cut a moving saw-toothed edge into the silk.
      const improved=!port||isSalonRole(port)
      const stitch=improved?cuffSeam(!!port):null
      const end=stitch?a.elbow.position.y+stitch.end:-.562
      const sleeveSample=(u:number,v:number,pad=0)=>{
        const t=u*TAU,y=mix(end,.060,v)
        const puff=smooth(-.561,-.469,y)*(1-smooth(-.39,-.055,y))
        const gather=.0055*sin(6*t+v*3.1)+.0027*cos(11*t-v*4.7)
        const fold=.0048*sin(71*y+sin(t*3)*2.75)+.0028*sin(97*y+3*sin(t+.85))
        const seam=.042+.029*smooth(-.558,-.486,y)+.009*puff
        const bulk=port==='dockStrongman'?.153:port==='dockBroker'?-.105:port==='huntRider'?-.13:isSalonRole(port)?.201-.163*smooth(-.32,-.13,y):0
        const cut=port?0:(.0027*puff+.00498*sin(11*t+30*y+1.842*sin(5*t+4*y))*puff+.0043*bump(y+.467,.023)*sin(6*t-7*y))
        const oldFit=this.cut.travelCut?1-.104*bump(y+.299,.137):1
        const tune=line?(1-.135*bump(y+.271,.113)+.018*bump(y+.101,.077)):1
        const sleeveFit=recut?riverSleeve(y):fit?oldFit*hanSleeve(y)*tune:oldFit
        const radius=sleeveFit*(1+bulk*smooth(-.547,-.348,y))*(1-smooth(-.031,.063,y))*
          (seam+((.58+.42*puff)*gather+fold*puff+cut)*(recut?.57:1))
        const blend=stitch?1-smooth(end,end+.037,y):0
        const foldIn=(.0046+.0018*sin(7*t+1.2))*sin(.5*PI*min(1,(y-end)/.037))
        const fitted=stitch?mix(radius,stitch.width+foldIn,blend):radius
        const back=radius*(1.15+.044*cos(v*4.3))
        const fittedZ=stitch?mix(back,stitch.depth+foldIn,blend):back
        const shift=-s*(.073+(port==='dockStrongman'?.024:0))*smooth(-.071,.061,y)
        // Tuck the last 20 mm of the deltoid lining under the collar.
        // Do not change the drape, seam object or the wrist's contact frame.
        const cap=port?y:y-(line?.0175:.021)*smooth(.01,.06,y)
        const point=V(shift+(fitted+pad)*sin(t),cap+.0035*puff*sin(3*t)*(1-blend),.018*puff*(1-blend)-(fittedZ+pad)*cos(t))
        return recut?riverSleeveHead(point,y,s):point
      }
      const sleeve=patch(stitch?.div??32,port?37:51,sleeveSample,true)
      if(structured){
        // A wrap of two curved pieces on the upper arm. The smooth
        // shoulder envelope below carries the original skin weights.
        const mantleAt=(u:number,v:number,pad:number)=>{
          const a=s*mix(-.199,3.259,u)/TAU
          const y=recut?mix(-.077-.066*bump(u-.49,.29),.035+.009*sin(u*PI),v):
            mix(-.112-.049*bump(u-.58,.255)+.040*(1-u),.023+.015*sin(u*PI),v)
          const point=sleeveSample(a,(y-end)/(.060-end),pad+(recut?.0027:.0098)*sin(u*PI)*sin(v*PI))
          return recut?riverShoulder(point,u,v,s):point
        }
        if(recut)shoulders.push(mantleAt)
        mesh(a.arm,patch(24,18,(u,v)=>mantleAt(u,v,recut?.0038:.0054)),shoulderWeft)
      }
      tailored(a.arm,a.elbow,sleeve,this.sleeve.cloth,'通袖 · '+(s<0?'左':'右'),-.427,-.208)
      if(improved)boundCuff(a.elbow,this.folds,this.skin,s,!!port,{patch,mesh,loft,join,strip},recut)
      else{
        loft(a.elbow,lining,[[-.31,.039,.043],[-.29,.041,.044],[-.254,.047,.051],[-.22,.05,.055],[-.19,.05,.054]],21)
        loft(a.elbow,mid,[[-.292,.044,.047],[-.285,.045,.049],[-.277,.045,.049]],21)
        for(let row=0;row<3;row++){
          mesh(a.elbow,patch(20,3,(u,v)=>{
            const t=TAU*u,y=-.274+row*.025+.009*sin(t*(row===1?-1:1))+.017*v
            const r=.05+.147*(y+.274)+.0013*sin(PI*v)
            return V(sin(t)*r,y,-cos(t)*(r+.003))
          },true),row===1?lining:mid)
        }
        loft(a.elbow,trim,[[-.317,.038,.042],[-.311,.039,.043],[-.301,.038,.043]],19)
      }
      if(recut)fitHand(a,this.skin,{patch,mesh,loft,join,strip})
      else if(improved)palmStudy(a,this.skin,!!port,{patch,mesh,loft,join,strip})
      else{
        loft(a.hand,this.skin,[[-.083,.014,.023],[-.071,.019,.034],[-.049,.021,.036],[-.021,.02,.029],[.012,.021,.029]],16)
        a.fingers.position.y=-.064
        for(let i=0;i<4;i++){
          const z=(i-1.5)*.017,length=[.057,.065,.059,.046][i]
          const finger=loft(a.fingers,this.skin,[[-length,.003,.004],[-length+.005,.006,.007],[-.028,.008,.008],[-.008,.009,.009],[.006,.01,.009]],8)
          finger.position.set(.003*s,-.002,z)
          finger.rotation.set((1.5-i)*.072,0,-s*(.31+i*.043))
        }
        const thumb=loft(a.hand,this.skin,[[-.062,.003,.004],[-.057,.009,.009],[-.036,.011,.012],[-.013,.012,.013],[.004,.009,.01]],10)
        thumb.position.set(-s*.007,-.026,-.024);thumb.rotation.set(.33,0,-s*.35)
      }
      // Open skirt gussets: the hem falls away behind each knee. The fan
      // bones swing independently but are never sealed into rigid cones.
      const gore=(u:number,v:number,pad=0)=>{
        const a=mix(-.3,2.53,u)+.19*sin(v*PI)
        const hem=-.499-.13*u+.054*cos(u*PI*1.83)+(port?0:.057*bump(u-.554,.19)-.04*s*u)
        const y=mix(recut?-.432-.137*u-.027*sin(u*PI)+.006*s:hem,.032,v), spread=1-v
        const fold=.012*spread*sin(21*u+.67*v)+.004*sin(34*u+v*2.4)
        const r=.04+(this.cut.travelCut?.0165:.024)*spread+fold+pad
        if(!fit)return V(s*((r+.005)*sin(a)-.012),y,-(.114+.078*spread+fold+pad)*cos(a)+.025*spread)
        const tailoring=hanLap(u,v,s)
        return V(s*((r+.005+tailoring.fold)*sin(a)-.012)*tailoring.taper,y+tailoring.lift*.52,
          -(.114+.069*spread+fold+pad)*cos(a)+.025*spread+.005*spread*sin(a))
      }
      mesh(b.fan,patch(23,13,(u,v)=>gore(u,v)),robe)
      mesh(b.fan,patch(23,2,(u,v)=>gore(u,.014+.04*v,.002)),mid)
      if(!port)mesh(b.fan,patch(23,2,(u,v)=>gore(u,.067+.008*v,.0027)),mid)
      loft(b.leg,lining,fit?hanThigh:[[-.476,.058,.063],[-.408,.069,.068],[-.353,.076,.078],[-.277,.086,.094],[-.13,.079,.085],[-.074,.072,.077],[-.026,.064,.068],[.018,.054,.061]],18,.031)
      if(recut){
        // The open riding slit exposes the joint on a high step. Both
        // trouser ends tuck into one round knee, not an uncapped cylinder.
        mesh(b.leg,new T.SphereGeometry(1,18,11),lining,0,b.knee.position.y,-.003)
          .scale.set(.066,.069,.072)
      }
      loft(b.knee,boot,recut?riverBoot:fit?hanShin:[[-.434,.048,.052],[-.352,.051,.059],[-.294,.054,.058],[-.194,.061,.074],[-.138,.068,.073],[-.088,.068,.071],[.029,.066,.066],[.051,.051,.057]],18,.028)
      loft(b.knee,lining,recut?riverBreech:fit?[[-.16,.065,.073],[-.127,.068,.077],[-.104,.070,.076]]:[[-.16,.072,.076],[-.127,.074,.078],[-.104,.077,.075]],18)
      mesh(b.knee,patch(16,3,(u,v)=>{
        const t=TAU*u,r=(fit?.063:.068)+.005*v
        if(recut){
          const rim=.059+.005*v
          return V(sin(t)*rim,-.151+v*.013+.009*s*sin(t)+.005*cos(t),.007-cos(t)*(rim+.009))
        }
        return V(sin(t)*r,-.193+v*.023+.027*sin(t),-cos(t)*r*1.1)
      },true),recut?panel:mid)
      if(recut){
        const segments=20
        mesh(b.foot,patch(segments,9,(u,v)=>riverFoot(u,v,s,false),true),boot)
        mesh(b.foot,patch(segments,3,(u,v)=>riverFoot(u,v,s,true),true),lining)
        // Seal the underside against the very same welt. It is visible
        // behind a lifted heel and from below the rider. Batched by join().
        const sole=new T.CircleGeometry(1,segments)
        const points=sole.getAttribute('position')
        points.setXYZ(0,0,-.067,-.047)
        for(let k=0;k<=segments;k++){
          const q=riverFoot(k/segments,0,s,true)
          points.setXYZ(k+1,q.x,q.y,q.z)
        }
        sole.computeVertexNormals()
        mesh(b.foot,sole,lining)
      }else{
        loft(b.foot,boot,fit?hanVamp:[[-.055,.064,.14,-.045],[-.042,.066,.142,-.047],[-.016,.062,.136,-.041],[.007,.056,.103,-.02],[.038,.054,.067],[.069,.05,.058]],19)
        loft(b.foot,lining,[[-.067,.06,.137,-.047],[-.06,.068,.143,-.047],[-.05,.068,.145,-.047],[-.045,.066,.141,-.047]],19)
      }
      if(recut){
        // The sleeve already has a weighted elbow. Sew a small loose fold
        // into it, not a second bell sleeve that hangs over the fingers.
        fabric(a.elbow,'sleeve',.142,.079,s,this.sleeve.cloth.color,V(0,-.054,.039))
        fabric(waist,'belt',s<0?.324:.392,.024,s,mid.color,V(s*.156,.012,.048))
      }else{
        fabric(a.elbow,'sleeve',.21,.115,s,this.sleeve.cloth.color,V(0,-.077,.071))
        fabric(waist,'belt',s<0?.487:.637,.034,s,mid.color,V(s*.169,-.017,.079))
      }
      fabric(pony,'hair',s<0?.409:.333,.019,s,s<0?mid.color:robe.color,V(s*.028,.017,.049))
    }
    // The free back panel starts inside the sash; the fitted jacket
    // above it stays visible when viewed from the follow camera.
    if(recut)fabric(waist,'robe',.537,.266,1,robe.color,V(0,.012,.049))
    else fabric(chest,'robe',1.081,.246,1,robe.color,V(0,.369,.151))
    // Riding slits: the two partially overlapping fronts lift independently
    // when a knee rises. Binding their upper 11 cm to the sash keeps the
    // garment seated during a stride instead of pinning it across both knees.
    for(const {s,leg} of legs){
      const skirt=(u:number,v:number,pad=0)=>{
        const spread=1-v
        const a=mix(-.58,3.86,u)+.091*sin(v*PI)
        const flare=.007*spread*sin(16*u+.69*v)+.0031*sin(31*u+v*2)
          +(port?0:(.0094-.0079*v)*sin(35*u-1.67*v+.5*s)+.0037*(1-v)*sin(53*u+.28*s))
        const inner=smooth(.155,0,u),outer=smooth(.84,1,u)
        const overlap=inner*(-.041-.034*v+(s<0?.021:-.017)*spread)-.027*outer
        const tailoring=fit?hanLap(u,v,s):null
        const cut=recut?riverSkirt(u,v,s):null
        const r=cut?cut.radius+pad:.112+.022*spread+flare+pad+(tailoring?.fold??0)
        const free=structured?pow(1-v,1.4):0
        const seamPull=free*(.047*bump(u-.24,.29)+.020*bump(u-.77,.24))
        const x=s*(.096+(r-.006)*sin(a)+overlap+(cut?.opening??0))*(tailoring?.taper??1)*(1-seamPull)
        const z=-(r+.017*inner+.014*outer+(tailoring?.reach??0))*cos(a)+(s===1?-.016*inner:.016*outer)+free*.011*bump(u-.19,.17)
        const hem=-.38-.067*sin(PI*u)+.026*cos(PI*u*3)-.048*outer-.017*s*inner
          +(port?0:-.078*inner+.036*s*sin(PI*u*1.18)+.036*bump(u-.434,.109)-.041*bump(u-.08,.22))
        const kick=line?(1-smooth(.11,.54,v))*(.023*bump(u-.275,.184)+.007*bump(u-.64,.19)):0
        const cutLine=free*(.042*bump(u-.23,.17)-.026*bump(u-.579,.125))
        const y=cut?mix(cut.hem,.013,v):mix(hem,.013,v)+(tailoring?.lift??0)+kick+cutLine
        const seated=smooth(-.118,.004,y)
        // Ease the two fronts into one oval at the hip.
        const tight=1/Math.max(1,sqrt((x/(recut?.174:.156))**2+(z/(recut?.123:.117))**2))
        return V(x*mix(1,tight,seated),y,z*mix(1,tight,seated))
      }
      tailored(waist,leg,patch(port?32:48,port?16:22,(u,v)=>skirt(u,v)),robe,'骑襟',-.126,-.009)
      if(structured){
        const clothPanel=(u:number,v:number,pad:number)=>{
          const inset=recut?.213-.049*v:.061+.118*(1-v)*sin(.6*PI*v)
          const spread=recut?.187+.037*v:.208-.080*v
          return skirt(inset+u*spread,.015+.929*v,pad)
        }
        tailored(waist,leg,patch(14,22,(u,v)=>clothPanel(u,v,.0035)),mantle,'压骑襟 · 绢',-.126,-.009)
        tailored(waist,leg,patch(3,23,(u,v)=>clothPanel(.025+.060*u,v,.0058)),binding,'压骑襟 · 绲边',-.126,-.009)
        tailored(waist,leg,patch(3,20,(u,v)=>clothPanel(.066+.027*u,.034+.885*v,.0067)),braid,'压骑襟 · 绳',-.126,-.009)
      }
      const selvage=patch(port?32:48,3,(u,v)=>skirt(u,.012+(recut?.023:.037)*v,.0029))
      const leading=patch(4,17,(u,v)=>skirt(.002+.021*u,v,.0023+.002*sin(u*PI)))
      // Two close parallel stitched pleats return into the lapped panel,
      // sewn down to the base skin. No independent sheet can float in a turn.
      const seamParts=[selvage,leading]
      if(!port){
        seamParts.push(patch(46,2,(u,v)=>skirt(u,.072+.008*v,.0027)))
        seamParts.push(patch(3,24,(u,v)=>skirt(.036+.006*u,v,.0021+.00053*sin(PI*u))))
        if(!recut)for(let i=0;i<6;i++){
          seamParts.push(patch(7,1,(u,v)=>skirt(.053+.018*u,.135+i*.043+.0058*v+.021*sin(u*PI),.0036)))
        }
      }
      const welt=mergeGeometries(seamParts);for(const part of seamParts)part.dispose()
      tailored(waist,leg,welt,mid,'压襟',-.126,-.009)
    }
    loft(satchel,this.leather,[[-.16,.021,.025],[-.149,.045,.051],[-.105,.061,.061],[-.069,.055,.051],[-.042,.033,.032],[-.012,.031,.028],[.01,.017,.022]],18,.027)
    loft(satchel,lining,[[-.056,.045,.044],[-.049,.044,.042],[-.043,.038,.036]],17)
    mesh(satchel,new T.OctahedronGeometry(.017,1),this.jade,-.023,-.093,.054).scale.set(.8,1.34,.6)
    for(const [blade,size] of [[sword,1],[sky,2.29]] as const){
      loft(blade,this.jade,[[.122,.049,.012],[.168,.046,.013],[.975,.026,.01],[1.146,.001,.001]],4)
      loft(blade,this.glint,[[.123,.021,.017],[.947,.009,.013],[1.147,.001,.001]],4)
      loft(blade,boot,[[-.218,.019,.021],[.135,.021,.022]],9)
      for(let j=0;j<5;j++)loft(blade,gold,[[-.204+j*.076,.024,.024],[-.195+j*.076,.024,.024]],9)
      for(const s of [-1,1])strip(blade,gold,[[0,.13,.001],[s*.094,.119,.002],[s*.162,.164,.001]],.025,.012,true,V(0,1,0))
      mesh(blade,new T.OctahedronGeometry(.049,0),this.glint,0,.114,-.013).scale.set(.66,1.23,.69)
      blade.scale.setScalar(size)
    }
    loft(scabbard,this.leather,[[.012,.016,.012],[.071,.029,.017],[.234,.031,.021],[.842,.039,.023],[1.015,.045,.025]],14)
    loft(scabbard,lining,[[.018,.018,.015],[.071,.025,.019],[.234,.026,.022],[.842,.033,.025],[1.015,.034,.028]],14)
    for(const y of [.083,.355,.816,.99]){
      const r=.032+y*.015,d=.02+y*.0088
      loft(scabbard,gold,[[y-.009,r,d],[y+.009,r,d]],14)
      loft(scabbard,mid,[[y-.005,r+.001,d+.001],[y+.005,r+.001,d+.001]],14)
    }
    loft(hilt,boot,[[.025,.021,.021],[.135,.020,.022],[.196,.019,.021]],8);
    loft(hilt,gold,[[.026,.052,.029],[.043,.052,.029]],8);
    mesh(hilt,new T.OctahedronGeometry(.026,0),this.jade,0,.194,0).scale.set(.85,1.6,.9);
    join(scabbard);join(hilt);
    sky.position.set(0,-.009,.97);sky.rotation.x=-PI*.5;sky.visible=false
    for(const node of [base,waist,chest,sword,sky,satchel,neck,...arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.fingers]),...legs.flatMap(b=>[b.leg,b.knee,b.foot,b.fan])])join(node)
    if(this.facing)chest.add(this.facing)
    if(recut&&originalClasp)this.wardrobe=new HanRealmWardrobe(this.parts,
      {surface,radii,opening,shoulders},originalClasp)
  }
}


