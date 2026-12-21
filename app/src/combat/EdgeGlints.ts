import {
  DynamicDrawUsage,InstancedBufferAttribute,InstancedMesh,Matrix4,Object3D,
  PlaneGeometry,ShaderMaterial,Vector3
} from 'three'
import type { CombatAction } from './CombatSystem'
import type { Enemy } from './EnemyManager'

const limit=48
const {PI,min,max}=Math
const sat=(x:number)=>max(0,min(1,x))

// Radial glints remain legible against a bright sky because their narrow
// highlights sit on an indigo/red ink outline. Depth test remains enabled:
// a warning cannot shine through the mountain it is behind.
const vertexShader=/*glsl*/`
  attribute vec4 style;
  varying vec2 st;
  varying vec4 info;
  void main(){
    vec4 p=modelViewMatrix*instanceMatrix[3];
    float a=style.y,c=cos(a),s=sin(a);
    float w=max(instanceMatrix[0].x,min(1.62,-p.z*.0225));
    st=position.xy;
    info=style;
    info.z*=smoothstep(.45,1.55,-p.z);
    p.xy+=mat2(c,s,-s,c)*st*w;
    gl_Position=projectionMatrix*p;
  }
`
const fragmentShader=/*glsl*/`
  varying vec2 st;
  varying vec4 info;
  void main(){
    float kind=info.x,phase=info.w;
    vec2 p=abs(st);
    float r=length(st);
    float aa=clamp(fwidth(r),.002,.063);
    float core=1.-smoothstep(.009,.052+.52*aa,r);
    float star=exp(-p.y*(77.+224.*p.x)-p.x*3.6)
             +exp(-p.x*(83.+142.*p.y)-p.y*6.6);
    float tint=step(1.5,kind);
    vec3 hue=kind<.5?vec3(.14,.94,.62):kind<1.5?vec3(1.24,.62,.07):vec3(1.42,.145,.017);
    if(kind<-.5){
      // Silver wind-up, cooler doubled return, warmer lifted finish.
      // Confine the edge to metal; enemy shutter warnings stay unmodified.
      float lift=step(2.5,-kind);
      float turn=step(1.5,-kind)-lift;
      hue=mix(vec3(.628,.898,.791),vec3(.347,.786,.777),turn);
      hue=mix(hue,vec3(1.04,.747,.296),lift);
      star*=.68+.24*phase;
      core*=.477+.26*phase;
    }
    float slow=1.-smoothstep(.01,.27,r);
    float streak=1.-smoothstep(.0,.007+.31*aa,p.y);
    float glare=.21*slow+.88*star+.62*streak*(1.-smoothstep(.0,.95,r));
    float edge=(1.-smoothstep(.0,.043+aa,p.y))*(1.-smoothstep(.03,.72,r));
    vec3 col=mix(vec3(.002,.024,.037),vec3(.089,.003,.001),tint);
    col+=hue*glare+vec3(2.3,1.89,1.24)*core;
    float coverage=.35*edge+.46*slow+glare+core;
    // A pair of crescent shutters close onto the enemy's actual striking
    // joint. A pale centre appears only in the last parry window.
    if(tint>.5){
      float ringRadius=mix(.72,.108,phase);
      float y=abs(r-ringRadius);
      float gate=smoothstep(.025,.25,p.y);
      float rim=(1.-smoothstep(.0,.017+.26*aa,y))*gate;
      coverage+=(1.-smoothstep(.018,.054+.3*aa,y))*.63*gate;
      col+=rim*hue*.97+smoothstep(.45,.75,phase)*glare*vec3(.54,.71,.17);
    }
    gl_FragColor=vec4(col,info.z*min(1.,coverage)*(1.-smoothstep(.86,1.,r)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export class EdgeGlints {
  private readonly mat=new ShaderMaterial({
    depthWrite:false,transparent:true,vertexShader,fragmentShader,
  })
  private readonly geo=new PlaneGeometry(2,2)
  private readonly attr=new InstancedBufferAttribute(new Float32Array(4*limit),4).setUsage(DynamicDrawUsage)
  private readonly matrix=new Matrix4()
  private readonly tip=new Vector3()
  readonly mesh=new InstancedMesh(this.geo,this.mat,limit)
  constructor(parent:Object3D){
    this.geo.setAttribute('style',this.attr)
    this.mesh.name='照刃 · 寒星与敌势'
    this.mesh.visible=this.mesh.frustumCulled=false
    this.mesh.renderOrder=13
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    parent.add(this.mesh)
    this.clear()
  }
  private fixed=0
  clear(){this.fixed=this.mesh.count=0;this.mesh.visible=false}
  seal(){this.fixed=this.mesh.count}
  restore(){this.mesh.count=this.fixed}
  flare(pos:Vector3,radius:number,hue:-3|-2|-1|0|1|2,angle:number,alpha:number,phase=0) {
    if(radius<=0||alpha<.015||this.mesh.count>=limit)return
    const i=this.mesh.count++
    this.matrix.makeScale(radius,radius,radius).setPosition(pos)
    this.mesh.setMatrixAt(i,this.matrix)
    this.attr.setXYZW(i,hue,angle,sat(alpha),phase)
  }
  private warning(e:Enemy) {
    if(!e.alive||!e.model.visible)return
    if(e.mode==='wind') {
      const wind=e.telegraph,k=sat(wind*4),timely=e.timer<=.22
      const radius=(.67+.31*wind)*(timely?1.14:.92)
      const angle=e.attackSide*(wind*.69-.43)
      const paint=(at:Vector3,size:number)=>this.flare(at,size*radius,2,angle,k*(timely?.98:.75),wind)
      if(e.kind==='melee'){
        e.hands[0].localToWorld(this.tip.set(0,1.49,0))
        paint(this.tip,1.01)
      }else if(e.kind==='orb') {
        paint(e.target,1.34)
      }else if(e.attack==='laser'){
        e.weak[1].getWorldPosition(this.tip);paint(this.tip,4.1)
      }else{
        for(const hand of e.hands){
          hand.localToWorld(this.tip.set(0,-1.06,1.26));paint(this.tip,3.52)
        }
      }
    }else if(e.kind==='orb'&&e.boltAge>=0&&e.globe?.visible){
      this.flare(e.globe.position,.68,e.reflected?0:2,PI*.25+.61*e.boltAge,.91,1)
    }
  }
  commit(blade:Object3D|null,a:CombatAction|null,enemies:readonly Enemy[]) {
    if(blade?.visible&&a){
      const t=a.windup>0?a.age/a.windup:0
      const point=this.tip.set(0,1.147,0).applyMatrix4(blade.matrixWorld)
      if(a.name.startsWith('slash')){
        const stage=a.name==='slash1'?1:a.name==='slash2'?2:3
        const start=stage===3?.235:stage===2?.316:.115
        const q=a.fired?0:sat((t-start)/.304)*(1-sat((t-.71)/.303))
        const angle=stage===3?.23+1.03*t:stage===2?.16-.44*t:1.113-.61*t
        const scale=stage===3?.301:stage===2?.241:.283
        this.flare(point,.095+scale*q,stage===3?-3:stage===2?-2:-1,angle,.77*q,q)
      }else if(a.name==='charge'||a.name==='thunder'&&!a.fired){
        const q=sat(a.name==='charge'?a.age/a.duration:t)
        this.flare(point,.23+.51*q,1,-.31+q, .57+q*.39)
      }else if(a.name==='guard'||a.name==='parry'){
        const q=1-sat(a.age/.22)
        this.flare(point,.53,a.name==='parry'?1:0,.48,.72*q)
      }
    }
    for(const e of enemies)this.warning(e)
    this.mesh.visible=this.mesh.count>0
    if(!this.mesh.visible)return
    for(const attr of [this.attr,this.mesh.instanceMatrix]){
      attr.clearUpdateRanges()
      attr.addUpdateRange(0,this.mesh.count*attr.itemSize)
      attr.needsUpdate=true
    }
  }
  dispose(){this.mesh.removeFromParent();this.mesh.dispose();this.geo.dispose();this.mat.dispose()}
}
