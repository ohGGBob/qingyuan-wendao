import {Color,DoubleSide,Float32BufferAttribute,Group,LatheGeometry,MathUtils,Matrix4,Mesh,
  MeshStandardMaterial,Quaternion,SphereGeometry,Vector2,Vector3,type Object3D} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import {FragrantReplyMotion} from './FragrantReplyMotion'
import type {FragrantHolder,FragrantStep,FragrantTone} from '../story/WardFragrantPillsRules'

type Arm=CharacterSculptor['parts']['arms'][number]
const {cos,sin,PI,hypot,sqrt,max,min,abs,exp}=Math
const {clamp,lerp:mix,smoothstep:s,smootherstep:ease}=MathUtils
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const up=V(0,1),down=V(0,-1),sideAxis=V(1)
const rx=new Quaternion().setFromAxisAngle(V(1),PI*.5)
const arc=(u:number)=>4*u*(1-u)
const centreHeight=.05,capHeight=.065,unveil=.215
// Outer radii at heights, in metres. The contact solver and the visible
// lathe use the same profile, including the narrow waist below the lip.
const profile=[
 [-.046,.019],[-.045,.022],[-.041,.022],[-.039,.021],[-.034,.026],[-.026,.0305],
 [-.016,.033],[0,.0338],[.011,.0328],[.018,.0305],[.026,.025],[.032,.0196],
 [.037,.0164],[.041,.0165],[.043,.0196],[.047,.0196],[.05,.018]
]
const top=[[.05,.0204],[.052,.021],[.056,.0209],[.057,.020],[.069,.0195],
 [.072,.0184],[.073,.015],[.0737,.009],[.076,.006],[.078,.0035]]
function radius(y:number,path:number[][]){
  if(y<path[0][0]||y>path[path.length-1][0])return 0
  let i=1
  while(i<path.length-1&&y>path[i][0])++i
  const a=path[i-1],b=path[i]
  return mix(a[1],b[1],(y-a[0])/(b[0]-a[0]))
}

// The borrowed vial has a real hollow lip and interior, not a floating red
// decal. The faint petal slip is baked into the glaze; it emits no light.
function porcelain(bottle:Group,lid:Group){
  const glaze=new MeshStandardMaterial({vertexColors:true,roughness:.245,metalness:.075,side:DoubleSide})
  // Sample the scene's real hemisphere in the reflected direction. A
  // moonlit glaze still catches the sky; without incident light it is dark.
  glaze.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
      `#include <lights_fragment_end>
       #if NUM_HEMI_LIGHTS > 0
         vec3 glazeSky=getHemisphereLightIrradiance(hemisphereLights[0],
           reflect(-geometryViewDir,geometryNormal));
         float rim=1.-saturate(dot(geometryNormal,geometryViewDir));
         reflectedLight.indirectDiffuse+=glazeSky*diffuseColor.rgb*.65;
         reflectedLight.indirectSpecular+=glazeSky*(.023+.21*rim*rim*rim);
       #endif`)
  }
  const red=new MeshStandardMaterial({color:0xe7351a,roughness:.48})
  function wheel(parent:Group,rows:number[][],isCap:boolean){
    const samples:Vector2[]=[]
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i]
      const n=Math.ceil(max(abs(a[1]-b[1])*500,abs(a[0]-b[0])*1450,1))
      for(let j=0;j<n;j++)samples.push(new Vector2(mix(a[1],b[1],j/n),mix(a[0],b[0],j/n)))
    }
    const last=rows[rows.length-1]
    samples.push(new Vector2(last[1],last[0]))
    const geo=new LatheGeometry(samples,56)
    const cols=[]
    for(let i=0;i<geo.attributes.position.count;i++){
      const a=2*PI*Math.floor(i/samples.length)/56,q=samples[i%samples.length]
      const bloom=cos(8*a+4.5*q.y)
      const y=q.y,r=q.x,inside=!isCap&&y>=.009&&r<=.0157
      const gold=isCap?abs(y-.054)<.00072||abs(y-.069)<.00062:
        abs(y-.045)<.0008||abs(y+.0399)<.0008||abs(y-.021)<.00051
      const c=new Color(inside?0x10443b:gold?0xd6b174:isCap?0x147653:0x149d72)
      if(!gold&&!inside){
        c.lerp(new Color(0x99dfae),.12+.12*cos(58*y)+.042*sin(a*13+108*y))
        if(!isCap&&y<.021&&y>-.035){
          const border=abs(y-.007*bloom+.006)
          c.lerp(new Color(0xc1eabe),max(.54*(1-s(border,.0005,.0018)),.42*(1-s(abs(y+.024-.002*bloom),.0006,.0015))))
        }
        if(isCap)c.multiplyScalar(.89+.11*cos(16*a))
      }
      cols.push(c.r,c.g,c.b)
    }
    geo.setAttribute('color',new Float32BufferAttribute(cols,3))
    const piece=new Mesh(geo,glaze);piece.castShadow=piece.receiveShadow=true
    parent.add(piece)
  }
  wheel(bottle,[[-.046,0],...profile,[.05,.0145],[.048,.0135],[.04,.0133],[.032,.0156],[.016,.022],[.009,0]],false)
  wheel(lid,[[.05,0],...top,[.078,0]],true)
  // Put the cap's pivot between the finger pads rather than at the foot.
  ;(lid.children[0] as Mesh).geometry.translate(0,-capHeight,0)
  const bead=new SphereGeometry(.0062,16,10)
  for(let i=0;i<4;i++){
    const a=i*PI*2/3,ball=new Mesh(bead,red)
    ball.position.set(i===3?0:.008*cos(a),i===3?.035:.0246,i===3?0:.008*sin(a))
    bottle.add(ball)
  }
  lid.position.y=capHeight;bottle.add(lid)
}

type Snapshot={o:Object3D;rest:Quaternion;last:Quaternion;input:Quaternion}
type PalmSample={fingers:boolean;vertices:Float32Array}
function samples(a:Arm,actor:CharacterSculptor){
  const data:PalmSample[]=[]
  // Palm and four distal digits have independent rigid transforms. Never
  // include the held vessel or an invisible weapon in these pad samples.
  for(const part of [a.hand,a.fingers])for(const m of part.children){
    if(!(m instanceof Mesh)||m.material!==actor.skin)continue
    m.updateMatrix()
    const pos=m.geometry.getAttribute('position'),v=V(),vertices=new Float32Array(pos.count*3)
    for(let i=0;i<pos.count;i++)v.fromBufferAttribute(pos,i).applyMatrix4(m.matrix).toArray(vertices,3*i)
    data.push({fingers:part===a.fingers,vertices})
  }
  return data
}
class PlayerRig{
  private readonly saved:Snapshot[]=[]
  private readonly inverse=new Matrix4()
  private readonly turn=new Quaternion()
  private readonly basis=new Quaternion()
  private readonly facing=new Quaternion()
  private readonly local=new Quaternion()
  private readonly wrist=new Quaternion()
  private readonly v=V()
  private readonly tip=V()
  private readonly aim=V()
  private readonly pole=V()
  private readonly joint=V()
  private readonly offset=V()
  private readonly rot=new Matrix4()
  private readonly metric=new Matrix4()
  private readonly cloudToWorld=new Matrix4()
  private readonly cache=new Map<Arm,PalmSample[]>()
  readonly right:Arm
  readonly left:Arm
  constructor(readonly actor:CharacterSculptor){
    const {chest,head,neck,arms}=actor.parts
    this.right=arms.find(a=>a.s===1)!
    this.left=arms.find(a=>a.s===-1)!
    for(const o of [chest,head,neck,...arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.fingers])]){
      this.saved.push({o,rest:new Quaternion(),last:new Quaternion(),input:new Quaternion()})
    }
  }
  capture(){
    if(!this.actor.parts.base.visible)this.actor.animateDetail(0,0,0)
    for(const a of this.saved){
      a.rest.copy(a.o.quaternion);a.last.copy(a.rest);a.input.copy(a.rest)
    }
    this.cache.clear()
  }
  restore(release=0){
    for(const a of this.saved){
      const q=a.o.quaternion
      if(!q.equals(a.last))a.input.copy(q)
      q.copy(a.rest).slerp(a.input,release)
    }
  }
  record(){for(const a of this.saved)a.last.copy(a.o.quaternion)}
  finish(){
    const {head}=this.actor.parts
    head.updateMatrix()
    this.actor.skin.uniforms.nape.value.setFromMatrix4(head.matrix).invert()
  }
  clear(){
    this.restore(1);this.actor.setEyeLead(0,0);this.finish()
    this.actor.root.updateMatrixWorld(true)
    this.cache.clear()
  }
  point(out:Vector3,x:number,y:number,z:number){
    return out.set(x,y,z).applyMatrix4(this.actor.parts.base.matrixWorld)
  }
  // The pose is absolute on the original joints. The caller owns facing,
  // leg contacts, idle locomotion, voice, and the expression clock.
  upper(w:number,pitch:number,yaw:number,tilt:number,look:number,gaze:number,release=0){
    const {chest,head,neck,base}=this.actor.parts
    this.restore(release)
    if(w>0){
      this.turn.setFromAxisAngle(V(1),-pitch).multiply(this.basis.setFromAxisAngle(up,yaw))
        .multiply(this.basis.setFromAxisAngle(V(0,0,1),tilt))
      chest.quaternion.slerp(this.turn,w)
      this.turn.setFromAxisAngle(V(1),-.26*look).multiply(this.basis.setFromAxisAngle(up,-.44*yaw))
      neck.quaternion.slerp(this.turn,w)
      this.turn.setFromAxisAngle(V(1),-.74*look).multiply(this.basis.setFromAxisAngle(up,-.6*yaw-gaze*.45))
        .multiply(this.basis.setFromAxisAngle(V(0,0,1),-.72*tilt))
      head.quaternion.slerp(this.turn,w)
      this.actor.setEyeLead(gaze*w,-clamp(look*.63,-.15,.21)*w)
    }
    chest.updateWorldMatrix(true,false)
    this.inverse.copy(chest.matrixWorld).invert()
    this.facing.setFromRotationMatrix(this.rot.extractRotation(base.matrixWorld))
    this.finish()
  }
  // An attentive reply uses the other actor’s eyes, not the global horizon.
  // Solve in the final head frame so stature and two independently turned
  // parents both matter. Keep the nod, then let the pupils lead the last bit.
  attend(target:Vector3,weight:number){
    if(weight<=0)return
    const {head}=this.actor.parts
    const local=head.worldToLocal(this.v.copy(target))
    const x=clamp(Math.atan2(local.x,-local.z),-.39,.39)*weight
    const y=clamp(Math.atan2(local.y,hypot(local.x,local.z)),-.35,.35)*weight
    head.quaternion.multiply(this.turn.setFromAxisAngle(up,-x))
      .multiply(this.basis.setFromAxisAngle(sideAxis,y))
    this.actor.setEyeLead(x*.43,y*.38);this.finish()
  }
  // Find the backmost lateral offset that just rests on the current palm
  // or a curved finger. This compensates for size and sleeve proportions
  // without scaling the ceramic, stretching bones or moving either actor.
  grip(a:Arm,centre:Vector3,pad:Vector3,angle:number,curl:number,w:number,gap=0,isLid=false){
    if(w<=0)return
    const {chest}=this.actor.parts
    const {arm,elbow,hand,fingers,s:side}=a
    const yaw=this.basis.copy(this.facing).multiply(this.turn.setFromAxisAngle(up,side*angle))
    const armAxis=this.local.copy(yaw).multiply(rx)
    // Hold the smaller lid between the thumb web and the finger pads.
    // Both contacts are sampled on the skinned hand, not a second lid.
    if(isLid){
      armAxis.multiply(this.turn.setFromAxisAngle(sideAxis,-.16177))
        .multiply(this.turn.setFromAxisAngle(up,.33237))
    }
    const orient=this.wrist.setFromRotationMatrix(this.rot.extractRotation(chest.matrixWorld)).invert().multiply(armAxis)
    fingers.rotation.z=mix(fingers.rotation.z,-side*curl,w)
    fingers.updateMatrix()
    let pts=this.cache.get(a)
    if(!pts){pts=samples(a,this.actor);this.cache.set(a,pts)}
    this.metric.makeRotationFromQuaternion(orient).premultiply(chest.matrixWorld).setPosition(0,0,0)
    this.metric.premultiply(this.rot.makeRotationFromQuaternion(this.turn.copy(yaw).invert()))
    const size=this.actor.root.scale.y
    const forward=(isLid?.06135:.058)*size,height=isLid?.01725:-.0115
    let shift=0
    pad.set(0,0,0)
    for(const part of pts){
      this.cloudToWorld.copy(this.metric)
      if(part.fingers)this.cloudToWorld.multiply(fingers.matrix)
      const m=this.cloudToWorld.elements,k=part.vertices
      for(let j=0;j<k.length;j+=3){
        const x=k[j],y=k[j+1],z=k[j+2]
        const dz=x*m[2]+y*m[6]+z*m[10]+m[14]+forward
        if(abs(dz)>.034)continue
        const dy=x*m[1]+y*m[5]+z*m[9]+m[13]+height+(isLid?capHeight:0)
        const rr=radius(dy,isLid?top:profile)
        const chord=rr*rr-dz*dz
        if(chord<=0)continue
        const dx=x*m[0]+y*m[4]+z*m[8]+m[12]
        const dist=sqrt(chord)-side*dx
        if(dist>shift){shift=dist;pad.set(dx,dy-(isLid?capHeight:0),dz)}
      }
    }
    pad.x+=side*shift
    pad.applyQuaternion(yaw).add(centre)
    this.offset.set(side*(shift+.00014+gap),height,forward).applyQuaternion(yaw)
    const end=this.tip.copy(centre).add(this.offset).applyMatrix4(this.inverse).sub(arm.position)
    const l=-elbow.position.y,r=-hand.position.y,d=clamp(end.length(),abs(l-r)+.0001,l+r-.0001)
    const u=this.aim.copy(end).normalize(),k=(l*l-r*r+d*d)/(2*d)
    const pole=this.pole.set(side*.66,-.81,.479)
    pole.addScaledVector(u,-pole.dot(u)).normalize()
    const hinge=this.joint.copy(u).multiplyScalar(k).addScaledVector(pole,sqrt(max(0,l*l-k*k)))
    const fore=this.v.copy(u).multiplyScalar(d).sub(hinge).normalize()
    const upper=this.turn.setFromUnitVectors(down,hinge.normalize())
    const lower=this.basis.setFromUnitVectors(down,fore)
    arm.quaternion.slerp(upper,w)
    elbow.quaternion.slerp(upper.invert().multiply(lower),w)
    hand.quaternion.slerp(lower.invert().multiply(orient),w)
    hand.updateWorldMatrix(true,true)
    // Correct the marker to the *rendered* contact, including reach limits.
    pad.addScaledVector(this.offset,-1).add(hand.getWorldPosition(this.tip)).sub(centre)
    pad.add(this.v.set(side*(.00014+gap),0,0).applyQuaternion(this.facing).applyAxisAngle(up,side*angle))
  }
}

const propStages=['draw','toss','catch','explain','open','sniff','close','doubt','verify','resume'] as const
const permitted=new Set<FragrantStep>(propStages)
export type FragrantPose={
  owner:'hidden'|'hero'|'air'|'guide'
  holder:FragrantHolder;flight:number;lid:number;open:number
  center:Vector3;rim:Vector3;cap:Vector3;nose:Vector3;left:Vector3;right:Vector3
}

/**
 * Reversible, silent stage layer for two already positioned, facing rigs.
 * Call after the normal body poses, before any secondary silk. All clocks
 * are supplied by the caller. The result is reused; copy points for replay.
 * Neither root, inventory, portrait sliders nor save state are touched.
 */
export class FragrantPillMotion{
  readonly root=new Group()
  readonly bottle=new Group()
  readonly lid=new Group()
  readonly state:FragrantPose={owner:'hidden',holder:'hidden',flight:0,lid:0,open:0,
    center:V(),rim:V(),cap:V(),nose:V(),left:V(),right:V()}
  readonly reply:FragrantReplyMotion
  private readonly a:PlayerRig
  private readonly b:PlayerRig
  private readonly velocity=V()
  private readonly launch=V()
  private readonly arrival=V()
  private readonly held=V()
  private readonly spare=V()
  private readonly upper=V()
  private readonly local=V()
  private readonly world=new Matrix4()
  private readonly spin=new Quaternion()
  private readonly tilt=new Quaternion()
  private readonly ref=new Quaternion()
  private readonly axis=V()
  private active=false
  private thrown=false
  private readonly flags=[false,false]
  constructor(readonly hero:CharacterSculptor,readonly guide:CharacterSculptor){
    this.reply=new FragrantReplyMotion(hero,guide)
    this.a=new PlayerRig(hero);this.b=new PlayerRig(guide)
    this.root.name='釉瓷 · 空中接驳'
    this.bottle.name='翠釉小瓷瓶';this.lid.name='瓷盖'
    porcelain(this.bottle,this.lid)
    this.root.add(this.bottle)
    this.bottle.matrixAutoUpdate=false
    this.bottle.visible=this.root.visible=false
  }
  private reset(){
    if(this.active){
      this.a.clear();this.b.clear()
      this.hero.parts.sword.visible=this.flags[0];this.hero.parts.sky.visible=this.flags[1]
      this.active=false
    }
    this.thrown=false
    this.bottle.visible=this.root.visible=false
    if(this.bottle.parent!==this.root)this.root.add(this.bottle)
    this.bottle.matrix.identity()
    this.bottle.position.set(0,0,0);this.bottle.quaternion.identity();this.bottle.scale.setScalar(1)
    this.lid.position.set(0,capHeight,0);this.lid.quaternion.identity()
    this.root.updateWorldMatrix(true,true)
    const r=this.state
    r.owner=r.holder='hidden';r.flight=r.lid=r.open=0
    for(const point of [r.center,r.rim,r.cap,r.nose,r.left,r.right])point.set(0,0,0)
  }
  cancel(){this.reply.cancel();this.reset()}
  dispose(){
    this.cancel()
    const materials=new Set<MeshStandardMaterial>()
    this.bottle.traverse(m=>{if(m instanceof Mesh){m.geometry.dispose();materials.add(m.material)}})
    for(const m of materials)m.dispose()
    this.root.removeFromParent()
  }
  private place(parent:Object3D,rotation:Quaternion,twist:number){
    const {bottle,lid,state:r}=this
    if(bottle.parent!==parent)parent.add(bottle)
    parent.updateWorldMatrix(true,false)
    // An ordinary attach() inherits nonuniform torso scale and shears
    // the glaze. Use a counter-transform so its physical size is invariant.
    this.world.makeRotationFromQuaternion(rotation).setPosition(r.center)
    bottle.matrix.copy(parent.matrixWorld).invert().multiply(this.world)
    bottle.matrix.decompose(bottle.position,bottle.quaternion,bottle.scale)
    lid.position.copy(r.cap).sub(r.center).applyQuaternion(this.ref.copy(rotation).invert())
    lid.rotation.set(0,twist,0)
    bottle.updateMatrixWorld(true)
    r.rim.set(0,centreHeight,0).applyMatrix4(bottle.matrixWorld)
  }
  pose(step:FragrantStep,progress:number,dt:number,tone?:FragrantTone|null){
    const r=this.state
    if(!Number.isFinite(dt)||dt<0||!Number.isFinite(progress))return r
    if(!permitted.has(step)){
      if(this.active)this.reset()
      this.reply.pose(step,progress,dt,tone)
      if(step==='follow'||step==='stop'){r.holder='packed';r.flight=1}
      else {r.holder='hidden';r.flight=0}
      return r
    }
    this.reply.cancel()
    const {a,b}=this
    if(!this.active){
      this.active=true
      this.flags[0]=this.hero.parts.sword.visible;this.flags[1]=this.hero.parts.sky.visible
      a.capture();b.capture()
    }
    this.hero.parts.sword.visible=this.hero.parts.sky.visible=false
    const q=clamp(progress,0,1)
    const draw=step==='draw',air=step==='toss',catching=step==='catch',explain=step==='explain'
    const open=step==='open',sniff=step==='sniff',close=step==='close'
    const startle=step==='doubt',verify=step==='verify',resume=step==='resume'
    const packed=verify?ease(q,.61,.94):resume?1:0
    const peek=sniff?ease(q,.015,.44)*(1-ease(q,.64,1)):0
    const inspect=open?ease(q,0,1):sniff?1:close?1-ease(q,0,1):0
    const recoil=catching?q/.053*exp(1-q/.053):0
    const shy=startle?ease(q,0,.12)*(1-ease(q,.38,1)):0
    const brake=catching?ease(q,.05,.47):draw||air?0:1
    // The fitted hand must have its final pad contact on the first frame
    // the ceramic is visible, including a frame landed exactly on the cue.
    const fitted=draw&&this.hero.riverCoat
    const reach=draw?ease(q,0,fitted?unveil:.233):air?1-ease(q,.19,.94):0
    const receive=air?ease(q,.016,.847):draw?0:resume?1-ease(q,0,.36):1
    const steady=catching?ease(q,.074,.38):draw||air?0:1
    const watch=draw?ease(q,.07,.3)*(1-ease(q,.59,.94)):0
    const follow=air?sin(PI*q):0
    const sway=explain?arc(q)*sin(PI*2*q)*.012:0
    const agree=verify?sin(PI*4*q)*arc(q):0
    r.owner=draw?'hero':air?'air':resume?'hidden':'guide'
    r.holder=draw?'player':air?'air':resume?'packed':'guide'
    r.flight=draw?0:air?q:1
    r.open=r.lid=open?s(q,0,1):sniff?1:close?1-s(q,0,1):0
    const wind=draw?ease(q,.46,.778)*(1-ease(q,.812,.994)):0
    const speak=explain?arc(q)*(.5-.5*cos(4*PI*q)):0
    const cough=verify?ease(q,.31,.49)*(1-ease(q,.67,.84))*(.5-.5*cos(PI*10*q)):0
    const walking=resume?ease(q,0,.36):0
    const attentive=catching?ease(q,0,.36):draw||air?0:resume?1-ease(q,0,.31):1
    a.upper(reach+.63*attentive,.061+.064*watch+.07*wind+.04*speak+.112*cough,
      .106-.322*watch-.139*wind+.18*cough,-.021-.031*watch+.074*wind,
      .24*watch-.21*follow+.053*speak+.095*cough,.09*watch,walking)
    b.upper(receive,.062+.117*recoil+.079*peek-.158*shy+.029*packed,
      -.056+.117*peek+.12*shy,.032*recoil+.052*shy+.017*inspect,
      .067+.172*steady+.053*inspect+.033*agree-.359*follow+.205*packed-.063*shy,
      -.09*inspect+.09*shy-.101*packed,walking)
    const gb=this.guide.parts
    // Watch the exchange, then lift the eyes to the speaker. During the
    // brief inspection the attention stays on the stopper instead.
    const answer=catching?ease(q,.63,.936):explain?1-ease(q,.53,.82):
      startle?ease(q,.06,.26):verify?1-ease(q,.5,.81):0
    b.attend(this.hero.parts.head.getWorldPosition(this.upper),.925*answer)
    if(watch>0)a.attend(a.point(this.upper,.136,1.14,-.302),watch*.83)
    else if(attentive>0)a.attend(gb.head.getWorldPosition(this.upper),.72*attentive*(1-.74*cough-.34*speak))
    gb.head.localToWorld(r.nose.set(0,-.0435,-.115))
    if(draw||!this.thrown){
      a.point(this.launch,.148,1.234,-.455)
      b.point(this.arrival,-.105,1.285,-.478)
      this.velocity.subVectors(this.arrival,this.launch).multiplyScalar(1/.64)
        .addScaledVector(up,.5*9.81*.64)
      this.thrown=!draw
    }
    // The shoulders, hand and gaze lead the release. Preserve one object
    // through the entire flight. This is an exact ballistic path with the
    // launch velocity chosen to meet the other hand in 640 ms.
    const center=r.center,held=this.held
    if(draw){
      // The lapel travels with the breathing hip, not the fixed capsule.
      // Carry just that translation while extracting the vial. Leave a
      // little additional clearance for the two raised brocade facings.
      // The first lerp is complete at .54: no shift reaches the release.
      const {body,chest}=this.hero.parts
      const fold=.164+.192*max(0,chest.scale.z-.925)
      if(fitted&&q<.54){
        const bias=this.hero.travelStyle==='travel'?.003:.007
        a.point(center,.092+body.position.x,.234+body.position.y,-fold-bias+body.position.z)
      }else a.point(center,.092,1.164,-fold)
      center.lerp(a.point(this.spare,.138,1.206,-.306),ease(q,.184,.54))
        .lerp(a.point(this.spare,.18,.988,-.258),ease(q,.474,.824))
      // Cubic Hermite lift. Prescribe the true outgoing tangent of the
      // free-flying centre; a stationary eased endpoint reads as a pop.
      const lift=clamp((q-.816)/.184,0,1)
      center.lerp(this.launch,s(lift,0,1))
        .addScaledVector(this.velocity,1.36*.184*lift*lift*(lift-1))
    }else if(air){
      center.lerpVectors(this.launch,this.arrival,q)
      center.y+=.5*9.81*.64*.64*q*(1-q)
    }else{
      b.point(held,-.058,1.173+sway-.028*shy,-.338+.085*shy)
      held.lerp(b.point(this.spare,-.008,1.31,-.351),inspect)
      held.lerp(this.spare.copy(r.nose).add(this.axis.set(.005,0,-.035)
        .applyQuaternion(gb.base.getWorldQuaternion(this.ref))).addScaledVector(up,-.067),peek)
      held.lerp(b.point(this.spare,-.095,1.12,-.179),packed)
      center.lerpVectors(this.arrival,held,brake)
      // Yield in the incoming direction before drawing the parcel in.
      // d/dt[t/tau*exp(1-t/tau)] at contact is e/tau. The first
      // derivative of the catch therefore matches the airborne tangent.
      center.addScaledVector(this.axis.copy(this.velocity).addScaledVector(up,-9.81*.64),
        recoil*.053*1.48/Math.E)
      center.add(this.axis.set(-.026,0,.012).multiplyScalar(recoil*ease(q,0,.14))
        .applyQuaternion(gb.base.getWorldQuaternion(this.ref)))
    }
    // A little angular momentum at the apex, then upright at contact.
    const rotation=this.spin.identity()
    if(air){
      this.axis.subVectors(this.arrival,this.launch).cross(up).normalize()
      rotation.setFromAxisAngle(this.axis,.26*sin(q*PI*2))
      rotation.multiply(this.tilt.setFromAxisAngle(up,.71*arc(q)))
    }
    const away=open?ease(q,.385,.948):sniff?1:close?1-ease(q,.011,.662):0
    const high=open?ease(q,.18,.61):sniff?1:close?1-ease(q,.456,.874):0
    const twist=open?ease(q,.015,.461):sniff?1:close?1-ease(q,.64,.986):0
    r.cap.set(0,capHeight,0).applyQuaternion(rotation).add(center)
      .add(this.axis.set(.151*away,.072*high-.098*peek,-.047*away)
        .applyQuaternion(gb.base.getWorldQuaternion(this.ref)))
    this.root.visible=true
    this.bottle.visible=!resume&&(!draw||q>=unveil)&&packed<.988
    if(reach>0){
      const drop=air?ease(q,.016,.598):0
      const hand=draw?center:this.spare.copy(this.launch).add(
        this.axis.set(.071*drop,-.165*drop,-.065*drop)
          .applyQuaternion(this.hero.parts.base.getWorldQuaternion(this.ref)))
        .addScaledVector(this.velocity,.64*q*exp(-q/.118))
      // A chord between two curled fingertip samples can brush the glaze
      // even when both endpoints clear it. Leave 0.13 mm while the hand is
      // closed, and ease out that allowance before the launch pose.
      const curl=draw?1-ease(q,.82,1):0
      const space=air?.105*(.12*(1-(1-min(1,q/.21))**2)+.88*s(q,0,.21)):fitted?.00013*curl:0
      a.grip(a.right,hand,r.right,-.087+.276*(draw?1-ease(q,.84,1):0)+.236*watch,.1+.51*curl,reach,space)
    }
    if(receive>0){
      const incoming=air?1-s(q,.713,1):0
      const hand=air?this.spare.copy(this.arrival).add(this.axis.set(-.019,-.139,.087)
        .multiplyScalar(incoming).applyQuaternion(gb.base.getWorldQuaternion(this.ref))):center
      const squeeze=air?0:catching?ease(q,0,.095):1
      b.grip(b.left,hand,r.left,-.108+.298*squeeze+.16*steady+.176*packed,.117+.582*squeeze,receive,.098*(air?1-(max(0,1-(1-q)/.25))**2:0))
      const brace=catching?ease(q,.016,.337):air?0:1
      if(brace>0){
        const reachCap=explain?ease(q,.71,1):catching?0:1
        const slack=1-reachCap
        const cap=this.upper.copy(r.cap).add(this.axis.set(.064*slack,.013*slack,.019*slack)
          .applyQuaternion(gb.base.getWorldQuaternion(this.ref)))
        b.grip(b.right,cap,r.right,.453-.65*twist,.19096-.073*slack,brace*receive,0,true)
      }
    }
    a.record();b.record()
    this.place(draw?a.right.hand:air||resume?this.root:b.left.hand,rotation,-.65*twist)
    return r
  }
}
