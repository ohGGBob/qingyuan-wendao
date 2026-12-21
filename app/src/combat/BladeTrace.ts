import {
  BufferAttribute,BufferGeometry,DoubleSide,DynamicDrawUsage,Mesh,Object3D,
  ShaderMaterial,Vector3,
} from 'three'
import type { CombatAction } from './CombatSystem'

const count=33,substeps=3,rows=(count-1)*substeps+1
const vec=()=>new Vector3()
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
const smooth=(x:number)=>{const q=clamp(x);return q*q*(3-2*q)}
const record=()=>({root:vec(),tip:vec(),time:0,travel:0})
type RecordPoint=ReturnType<typeof record>
interface InkBrush {
  line(n:number,width:number,alpha:number,gold:number,at:(p:Vector3,t:number,index:number)=>void):void
}

// A world-space, substepped ribbon. Row 1 of each cross section is always
// the true edge of the animated blade. Only rows 0/2 carry the soft spill.
const sweepVertex=/*glsl*/`
  attribute vec4 ink;
  varying vec4 vInk;
  void main() {
    vInk=ink;
    vec4 p=modelViewMatrix*vec4(position,1.);
    vInk.w*=smoothstep(.45,1.55,-p.z);
    gl_Position=projectionMatrix*p;
  }
`
const sweepFragment=/*glsl*/`
  varying vec4 vInk;
  uniform float pull;
  uniform float temper;
  float fibre(float x) {
    return sin(x*7.61)*.48+sin(x*19.47+.93)*.34+sin(x*36.42+1.31)*.18;
  }
  float hair(float gap,float size,float aa) {
    return (1.-smoothstep(size,size+aa,abs(gap)))*min(1.,1.72*size/aa);
  }
  void main() {
    float d=vInk.x,v=vInk.y,stage=vInk.z,t=vInk.w;
    float back=step(1.5,stage)-step(2.5,stage),lift=step(2.5,stage);
    float pressure=smoothstep(.03,.97,t);
    float wobble=fibre(d+.12*v);
    float u=v+wobble*(.003+.047*abs(v-1.));
    float aa=clamp(fwidth(u)*.68,.004,.116);
    // The hard silver glint is the tip path. All split whiskers lie on
    // the inboard side; no second luminous arc outside the actual cut.
    float edge=hair(u-1.,.014+.007*temper,aa);
    float body=.31+.17*back+.05*lift+.30*(1.-pressure)+.046*wobble;
    float density=smoothstep(body,.976,u)*(1.-smoothstep(.984,1.117,u));
    float grain=.5+.5*sin(137.*u+4.*fibre(1.6*u+d*.064)-.84*d);
    float vein=hair(u-.887-.026*fibre(d*.36),.008+.003*back,aa);
    float echo=hair(u-.745-.034*fibre(d*.62),.006+.005*back,aa);
    float split=hair(u-.57-.045*fibre(d*.49),.012,aa);
    float wick=.45+.55*smoothstep(-.78,.48,fibre(.733*d-u));
    float palm=.17+.58*pressure+.17*temper;
    float dry=mix(1.,.36+.57*grain,pull);
    vec3 jade=mix(vec3(.013,.513,.323),vec3(.014,.417,.439),back);
    vec3 silk=mix(vec3(.487,1.079,.796),vec3(.414,.966,1.037),back);
    vec3 leaf=mix(jade,vec3(.91,.566,.143),lift*temper);
    vec3 dye=mix(vec3(.003,.014,.019),jade,.72*smoothstep(.61,.974,u));
    // Broken malachite glaze on the travel-facing side of the silver rim.
    float pool=smoothstep(.679,.948,u)*(1.-smoothstep(.96,1.005,u));
    dye+=jade*((.18+.17*grain)*density+pool*(.62+.46*wick));
    dye+=silk*edge*(.777+.57*temper)+leaf*(vein*.86+.39*split*wick);
    dye+=silk*echo*wick*(.37+.56*back);
    float coverage=density*(.38+.20*grain)+pool*.21+edge*.55+vein*.29+echo*(.119+.16*back);
    coverage*=smoothstep(.055,.52,t)*smoothstep(.16,.34,v);
    gl_FragColor=vec4(dye,min(.89,coverage*palm*dry));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

// Subdividing the sweep rather than smoothing the motion avoids delaying the
// sword tip. The final row, including a paused collision frame, is exact.
function cat(out:Vector3,a:Vector3,b:Vector3,c:Vector3,d:Vector3,t:number) {
  const t2=t*t,t3=t*t2
  return out.copy(b).multiplyScalar(1+1.5*t3-2.5*t2)
    .addScaledVector(a,t2-.5*t3-.5*t)
    .addScaledVector(c,2*t2-1.5*t3+.5*t)
    .addScaledVector(d,.5*t3-.5*t2)
}

export class BladeTrace {
  private readonly samples=Array.from({length:count},record)
  private readonly position=new BufferAttribute(new Float32Array(rows*9),3).setUsage(DynamicDrawUsage)
  private readonly ink=new BufferAttribute(new Float32Array(rows*12),4).setUsage(DynamicDrawUsage)
  private readonly geo=new BufferGeometry()
  readonly mesh=new Mesh(this.geo,new ShaderMaterial({
    side:DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    uniforms:{pull:{value:0},temper:{value:0}},
    vertexShader:sweepVertex,fragmentShader:sweepFragment,
  }))
  private readonly root=vec()
  private readonly tip=vec()
  private readonly side=vec()
  private first=0
  private n=0
  private lastStroke:CombatAction|null=null
  private stage=0
  private life=.17
  private strength=0
  private rowCount=0
  private edgeStart=0
  private edgeWeight=0
  constructor(parent:Object3D) {
    const indices=[]
    for(let j=0;j<rows-1;j++){
      for(let i=0;i<2;i++){
        const v=j*3+i
        indices.push(v,v+1,v+3,v+3,v+1,v+4)
      }
    }
    this.geo.setIndex(indices)
    this.geo.setAttribute('position',this.position)
    this.geo.setAttribute('ink',this.ink)
    this.mesh.name='行锋 · 腕迹'
    this.mesh.frustumCulled=this.mesh.visible=false
    this.mesh.renderOrder=9
    parent.add(this.mesh)
  }

  private at(i:number):RecordPoint{return this.samples[(this.first+i)%count]}
  private drop(){this.first=(this.first+1)%count;this.n--}
  private record(t:number,blade:Object3D,action:CombatAction){
    if(this.lastStroke!==action) {
      this.clear()
      this.lastStroke=action
      this.stage=action.name==='slash1'?1:action.name==='slash2'?2:3
      this.life=this.stage===3?.137:this.stage===2?.103:.126
    }
    this.tip.set(0,1.147,0).applyMatrix4(blade.matrixWorld)
    this.root.set(0,.122,0).applyMatrix4(blade.matrixWorld)
    let distance=0
    if(this.n){
      const prev=this.at(this.n-1)
      distance=prev.tip.distanceTo(this.tip)
      if(t<=prev.time+1.e-6)return
      if(distance<.003&&t-prev.time<.068){
        prev.tip.copy(this.tip);prev.root.copy(this.root);prev.time=t
        return
      }
      // A restore/warp is not a sword stroke. Do not span across the map.
      if(distance>1.8||t-prev.time>.068){this.n=this.first=this.strength=0;distance=0}
    }
    if(this.n===count)this.drop()
    const dest=this.at(this.n)
    dest.tip.copy(this.tip)
    dest.root.copy(this.root)
    dest.time=t
    dest.travel=this.n?this.at(this.n-1).travel+distance:0
    this.n++
    this.strength=Math.max(this.strength,clamp(dest.travel/.735))
  }
  update(t:number,blade:Object3D|null,action:CombatAction|null) {
    // Only the live, articulated sword owns a trail. The return-to-idle
    // animation crosses back over the body: cut off before that reversal.
    if(!blade?.visible||!action?.name.startsWith('slash')){
      if(this.n||this.lastStroke)this.clear()
      return
    }
    const stage=action.name==='slash1'?1:action.name==='slash2'?2:3
    const begin=action.windup*(stage===3?.425:stage===2?.356:.364)
    const stop=action.windup+action.duration*(stage===3?.316:stage===2?.295:.292)
    if(this.lastStroke&&this.lastStroke!==action)this.clear()
    if(action.age<begin||action.age>=stop){if(this.n)this.clear();return}
    this.record(t,blade,action)
    while(this.n&&t-this.at(0).time>=this.life)this.drop()
    const first=this.at(0)
    if(this.n<2||this.at(this.n-1).travel-first.travel<.034){
      this.mesh.visible=false
      this.rowCount=0
      this.geo.setDrawRange(0,0)
      return
    }
    this.mesh.visible=true
    const wind=smooth((action.age-begin)/(action.windup-begin))
    const after=clamp((action.age-action.windup)/(stop-action.windup))
    // Different brush pressure without driving or predicting the hit clock:
    // hanging diagonal, short doubled return, gathered low-to-high lift.
    const release=smooth((after-.28)/.72)
    const gathered=stage===3?.45:stage===2?.57:.69
    const pulse=action.fired?1-smooth(after/.65):0
    const pressure=action.fired?.84+.16*pulse:gathered*(.34+.66*wind)
    this.mesh.material.uniforms.pull.value=release
    this.mesh.material.uniforms.temper.value=pulse
    this.edgeWeight=this.strength*pressure*(1-release)
    const tipTravel=this.at(this.n-1).travel
    const reach=stage===3?1.06+1.45*smooth(after/.43):stage===2?1.76:2.51
    const bank=this.strength*(1-release)*(.48+pressure*.52)
    let rows=0,trail=0
    for(let i=0;i<this.n-1;i++){
      const a=this.at(Math.max(i-1,0)),b=this.at(i),c=this.at(i+1),d=this.at(Math.min(this.n-1,i+2))
      const span=c.travel-b.travel
      const steps=span>.256?substeps:span>.118?2:1
      for(let j=i?1:0;j<=steps;j++){
        const f=j/steps,dist=b.travel+f*span
        const remaining=clamp(1-(t-b.time-f*(c.time-b.time))/this.life)
        cat(this.tip,a.tip,b.tip,c.tip,d.tip,f)
        cat(this.root,a.root,b.root,c.root,d.root,f)
        this.side.copy(this.tip).sub(this.root)
        const spatial=clamp(1-(tipTravel-dist)/reach)
        if(spatial<.14||remaining<.20)trail=rows
        const weight=remaining*bank*smooth((dist-first.travel)/.258)*smooth(spatial*1.74)
        for(let k=0;k<3;k++){
          const v=k===2?1.132:k
          const r=this.root,s=this.side
          this.position.setXYZ(3*rows+k,r.x+v*s.x,r.y+v*s.y,r.z+v*s.z)
          this.ink.setXYZW(3*rows+k,dist,v,this.stage,weight)
        }
        rows++
      }
    }
    this.geo.setDrawRange(0,(rows-1)*12)
    this.rowCount=rows
    this.edgeStart=trail
    for(const attr of [this.position,this.ink]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,rows*3*attr.itemSize);attr.needsUpdate=true
    }
  }
  // Only a short, camera-facing glint at the weighted edge. This keeps an
  // edge-on return visible without a neon halo behind the actor.
  edge(brush:InkBrush){
    if(!this.mesh.visible||this.rowCount<2)return
    const start=this.edgeStart,count=this.rowCount-1-start,w=this.edgeWeight
    if(count<1||w<.025)return
    const peak=this.mesh.material.uniforms.temper.value as number
    const breadth=this.stage===2?.036:this.stage===3?.052:.047
    brush.line(count,breadth+.015*peak,.78*w,-1,(point,_t,i)=>{
      point.fromBufferAttribute(this.position,3*(start+i)+1)
    })
    if(this.stage!==2&&count>3&&w>.17){
      brush.line(count,.047,.535*w,0,(point,s,i)=>{
        const row=3*(start+i)
        point.fromBufferAttribute(this.position,row+1)
        this.root.fromBufferAttribute(this.position,row)
        point.lerp(this.root,.032+.048*Math.sin(Math.PI*s))
      })
    }
    if(this.stage!==2||count<4)return
    brush.line(count,.023,.53*w,0,(point,s,i)=>{
      const row=3*(start+i)
      point.fromBufferAttribute(this.position,row+1)
      this.root.fromBufferAttribute(this.position,row)
      point.lerp(this.root,.094+.053*Math.sin(s*Math.PI))
    })
  }
  // A travelling bevel, solved on the posed blade itself. It starts before
  // any sweep geometry is emitted, then vanishes into the contact glint.
  silver(brush:InkBrush,blade:Object3D|null,action:CombatAction|null){
    if(!blade?.visible||!action?.name.startsWith('slash')||action.fired)return false
    const stage=action.name==='slash1'?1:action.name==='slash2'?2:3
    const wind=clamp(action.age/action.windup),rise=smooth((wind-.08)/.28)
    const k=rise*(1-smooth((wind-.83)/.17))
    if(k<.04)return false
    const u=stage===1?.18+.59*wind:stage===2?.72-.31*wind:.16+.65*wind*wind
    const half=stage===2?.136:stage===3?.228:.196
    brush.line(9,stage===3?.044:.033,.87*k,-1,(p,s)=>{
      const v=clamp(u+(2*s-1)*half)
      p.set(0,.145+.986*v,0).applyMatrix4(blade.matrixWorld)
    })
    return true
  }
  clear(){
    this.first=this.n=this.strength=this.rowCount=this.edgeWeight=this.edgeStart=0
    this.mesh.material.uniforms.pull.value=this.mesh.material.uniforms.temper.value=0
    this.lastStroke=null
    this.mesh.visible=false
    this.geo.setDrawRange(0,0)
  }
  dispose(){this.mesh.removeFromParent();this.geo.dispose();this.mesh.material.dispose()}
}
