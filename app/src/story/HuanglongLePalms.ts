import * as T from 'three'
import {Sculpt} from './HuanglongWitnessArt'

const {sin,cos,PI,abs}=Math
const {smootherstep}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const mm=(x:number,y:number,z:number)=>V(x*.001,y*.001,z*.001)
// Once drawn, the bronze lamp stays in the same hand through the bell
// and ember verses; the other palm is free to collect the small flame.
const carryingLamp=new Set(['lotusFlight','lotusShards','lotusSweep','lotusReturn','lotusLamp',
 'lotusFlag','lotusDial','lotusBell','lotusAssault','lotusMelt'])
const secondFlame=new Set(['lotusEscape','lotusShroud','lotusFire','lotusReturnFire',
 'lotusRouse','lotusFuse','lotusCoat','lotusPounce'])
const up=V(0,1,0),flat=V(0,-.258,.006),palm=V(0,-.249,.008)
type Pose='rest'|'pearl'|'tray'|'point'
type Knot=[number,number,number]

/** Palm local: +z pad, -y distal, +x times side thumb. Each form uses
 * identical rows and pole topology. Never compose this over the old
 * oval hand; its replacement cuff terminates above the wrist. */
function form(side:number,skin:T.Color,compact:boolean,pose:Pose){
 const m=new Sculpt(),tray=pose==='tray',pearl=pose==='pearl',point=pose==='point'
 const pink=skin.clone().lerp(new T.Color(0xf99186),.21)
 const shade=skin.clone().multiplyScalar(.71)
 const cuff=tray?-36:pearl?-12:0
 const rows=[
  [91,0,0,cuff],[74,23,18,cuff*.89],[45,22,16,cuff*.46],
  [31,26,15,cuff*.19],[19,30,16,0],[6,33,17.5,0],[-7,34,17.4,0],
  [-19,34,15,1],[-26,32,11.5,1],[-31,24,8.9,1],[-34,0,0,1],
 ]
 m.surface(compact?12:18,rows.length-1,(u,t)=>{
  const a=u*2*PI,[y,w,d,z]=rows[Math.round(t*(rows.length-1))]
  const x=w*sin(a),depth=z+d*cos(a)*(1-.07*sin(a)**2)
  const dye=skin.clone().lerp(pink,(.1+.26*cos(a))*t+.12).lerp(shade,.41*(1-t)**3)
  return [mm(x-(tray?side*.25:0)*Math.max(0,y-10),y,depth),dye]
 },true)
 const knuckle=[0,.94,1,.95,.97,.975,.90,.875,.83,.835,.78,.61,0]
 for(let j=0;j<4;j++){
  const x=side*(1.5-j)*16.5,L=[65,72,66,54][j],r=[8.45,8.58,8.17,7.46][j]
  const y=-18.5+1.55*(j-1)**2
  const outside=abs(x)/25,flex=.57+.132*j
  // Fingers flare very slightly over the rim but stay below the lamp's
  // underside. Around the orb they cup its near hemisphere instead.
  const idle:Knot[]=[
   [x,y,2],[x*1.03,y-.15*L,tray?7.6:pearl?7.5:2],
   [x*1.105,y-.4*L,tray?9:pearl?12+outside:3+flex*4],
   [x*1.17,y-.64*L,tray?9.7:pearl?17+outside*3:4+flex*11],
   [x*1.24,y-.84*L,tray?10.45:pearl?25+outside*3:6+flex*19],
   [x*1.29,y-.962*L,tray?11.35:pearl?34+outside*3:7+flex*25],
   [x*1.30,y-L,tray?13:pearl?39+outside*2:8+flex*29],
  ]
  // Only the index extends. Other fingers fold round the palm without
  // adding geometry or changing the native fingers in other scenes.
  const path:Knot[]=point?(j===0?[
   [x,y,2],[x*1.02,y-11,1],[x*1.06,y-23,1],[x*1.09,y-39,1],
   [x*1.10,y-51,2],[x*1.11,y-61,3],[x*1.11,y-L,3]
  ]:[
   [x,y,2],[x*.994,y-12,7],[x*.99,y-23,15],[x*.975,y-28,27],
   [x*.968,y-22,37],[x*.965,y-10,35],[x*.956,y-3,28]
  ]):idle;
  m.cord(path.map(([x,y,z])=>[x*.001,y*.001,z*.001]),knuckle.map(q=>q*r*.001),
    skin,pink,.91,compact?6:8,compact?9:12)
 }
 const thumb:Knot[]=tray?
  [[19,21,-1],[32,14,4],[44,8,7],[52,-1,8],[56,-14,10],[56,-20,13]]:
  pearl?[[19,18,0],[33,11,9],[41,5,17],[45.8,-3,25.5],[47.25,-14,34.8],[47.25,-20,37.6]]:
   [[18,18,1],[30,10,6],[39,0,11],[43,-11,18],[41,-22,23],[39,-27,25]]
 m.cord(thumb.map(([x,y,z])=>[x*.001*side,y*.001,z*.001]),
  [0,.010,.012,.0106,.0096,.0097,.0085,.0083,.0082,.008,.0076,.0057,0],skin,pink,.93,compact?6:8,12)
 return m.finish()
}

/** The hand, not the relic, adapts to the acting rig. The bead socket
 * follows the forearm, whereas the bronze lamp is vertically balanced. */
export class LePalm {
 readonly mesh:T.Mesh
 private readonly relaxed:T.Quaternion
 private readonly plane=new T.Matrix4()
 private readonly world=new T.Quaternion()
 private readonly tilt=new T.Quaternion()
 private readonly wrist=V()
 private readonly cross=V()
 private readonly axis=V()
 private readonly normal=V()
 constructor(private elbow:T.Group,private side:number,material:T.Material,skin:T.Color,compact:boolean){
  const base=form(side,skin,compact,'rest')
  const forms=[form(side,skin,compact,'pearl'),form(side,skin,compact,'tray'),
    ...(side<0?[form(side,skin,compact,'point')]:[])]
  for(const kind of ['position','normal'] as const)
   base.morphAttributes[kind]=forms.map(g=>g.getAttribute(kind) as T.BufferAttribute)
  for(const g of forms)g.dispose()
  this.mesh=new T.Mesh(base,material)
  this.mesh.name=side>0?'乐上师 · 托灯':'乐上师 · 拢袖'
  this.relaxed=new T.Quaternion().setFromEuler(new T.Euler(.04,-side*1.07,side*.05,'YXZ'))
  this.elbow.add(this.mesh)
  this.relax()
 }
 private relax(){
  this.mesh.position.copy(palm)
  this.mesh.quaternion.copy(this.relaxed)
  const weights=this.mesh.morphTargetInfluences!
  weights[0]=weights[1]=0
  if(weights.length>2)weights[2]=0
 }
 pose(stage:string,page:number,t:number){
  this.relax()
  if(this.side<0){
   if(stage==='lotusMelt'){
    const lift=smootherstep(t,2.66,3.24)*(1-smootherstep(t,4.53,5.18))
    this.level(lift,0,true)
   }else if(secondFlame.has(stage)){
    const lift=stage==='lotusEscape'?smootherstep(t,.2,.64)
     :stage==='lotusPounce'?1-smootherstep(t,1.23,1.85):1
    this.level(lift,0,true)
   }
   return
  }
  const {mesh}=this
  if(stage==='siegeDrive'&&page===0){
   // Show the palm in the centre of the levitating hoop. The fingers
   // soften as the hoop clears the hand; the ring's own curve and
   // the elbow-local departure point are still owned by the trial.
   const lift=smootherstep(t,.08,.42)*(1-smootherstep(t,.61,1.12))
   const open=smootherstep(t,.44,.64)
   mesh.position.y-=.006*lift
   mesh.quaternion.slerp(this.tilt.identity(),lift)
   mesh.morphTargetInfluences![0]=lift*(.77-.65*open)
   return
  }
  if(stage==='lotusEntry'&&page===0){
   // The launch at .46 is driven solely by poseWindBead. The fingers
   // soften later and ease back into the sleeve after the release.
   const w=1-smootherstep(t,.48,.92)
   mesh.morphTargetInfluences![0]=w
   mesh.position.z+=.010*w
   mesh.quaternion.slerp(this.tilt.identity(),1-smootherstep(t,1.6,2.17))
   return
  }
  const p=stage==='lotusGather'?smootherstep(t,0,.30):(carryingLamp.has(stage)||secondFlame.has(stage))?1:0
  const base=stage==='lotusGather'?smootherstep(t,.31,.98):1
  this.level(p,.0215+.003*base,false)
 }
 /** Use the free hand only. Index axis is the existing sculpted wrist's
  * local -Y; return the actual world probe after native morph/rotation. */
 point(target:T.Vector3,weight:number,tip:T.Vector3,wrist:T.Vector3){
  const {mesh,elbow}=this;
  if(this.side>0||weight<=0||!Number.isFinite(weight+target.x+target.y+target.z))return false;
  elbow.localToWorld(wrist.copy(mesh.position));
  this.axis.subVectors(wrist,target).normalize();
  this.cross.crossVectors(this.axis,up).normalize();
  if(this.cross.lengthSq()<.7)return false;
  this.normal.crossVectors(this.cross,this.axis).normalize();
  this.tilt.setFromRotationMatrix(this.plane.makeBasis(this.cross,this.axis,this.normal));
  this.tilt.premultiply(elbow.getWorldQuaternion(this.world).invert());
  mesh.quaternion.slerp(this.tilt,weight);
  mesh.morphTargetInfluences![2]=weight;
  tip.set(this.side*.0289,-.082,.003+.023*(1-weight));
  mesh.localToWorld(tip);
  return true;
 }
 private level(p:number,rise:number,wisp:boolean){
  if(p<=0)return
  const {mesh,elbow}=this
  // Positive pad normal points up. Keep the thumb clear of the stand
  // by turning the wrist around the projected lower-arm direction.
  elbow.getWorldQuaternion(this.world)
  this.axis.set(0,1,0).applyQuaternion(this.world)
  const pitch=wisp?Math.max(-.34,Math.min(0,this.axis.y*.48)):0
  this.axis.y=0
  if(this.axis.lengthSq()<1e-8)return
  this.axis.normalize().applyAxisAngle(up,wisp?.22:-.39)
  this.cross.crossVectors(this.axis,up)
  this.axis.addScaledVector(up,pitch).normalize()
  this.normal.crossVectors(this.cross,this.axis)
  this.tilt.setFromRotationMatrix(this.plane.makeBasis(this.cross,this.axis,this.normal))
  this.tilt.premultiply(this.world.invert())
  this.normal.copy(up).applyQuaternion(this.world)
  // The lamp scales about its own origin, including the first 3 mm
  // of the base. Let the palm rise gently as the metal takes form.
  this.wrist.copy(flat).addScaledVector(this.normal,rise)
  mesh.position.lerp(this.wrist,p)
  mesh.quaternion.slerp(this.tilt,p)
  // The ember floats 42 mm over its original socket. Cup the tips
  // toward it without moving that socket or changing the lamp hand.
  const curl=wisp?.34:0
  mesh.morphTargetInfluences![0]=p*curl
  mesh.morphTargetInfluences![1]=p*(1-curl)
 }
}
