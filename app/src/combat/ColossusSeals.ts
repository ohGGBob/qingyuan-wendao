import {
  DoubleSide,DynamicDrawUsage, InstancedBufferAttribute,InstancedMesh,Matrix4,
  Object3D,PlaneGeometry,ShaderMaterial
} from 'three'
import type { Enemy } from './EnemyManager'

// Unit radius is the real contact boundary. The extra annulus accommodates
// the nib of the luminous edge without changing the playable radius.
const sealVertex=/*glsl*/`
  attribute vec4 omen;
  varying vec2 xy;
  varying vec4 state;
  varying float scaleM;
  void main(){
    xy=vec2(position.x,-position.z);
    state=omen;
    scaleM=instanceMatrix[0].x;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }
`
const sealFragment=/*glsl*/`
  varying vec2 xy;
  varying vec4 state;
  varying float scaleM;
  const vec3 ember=vec3(2.62,.183,.023),amber=vec3(2.71,1.02,.18);
  float pen(float d,float width,float aa){
    return 1.-smoothstep(max(0.,width-aa),width+aa,abs(d));
  }
  float spoke(float a,float branches,float w,float aa){
    return pen(sin(a*branches),w,aa*branches);
  }
  void main(){
    float type=state.x,age=state.y;
    float r=length(xy),a=atan(xy.x,xy.y+.000001);
    float aa=clamp(fwidth(r)*.67,.0012,.062);
    float pulse=smoothstep(.64,1.,age);
    float gate=1.-smoothstep(1.06,1.119,r);
    float edge=pen(r-1.,.009,aa);
    float body=0.,gold=0.,opacity=1.;
    if(type<2.){
      if(type<.5){
        // Quake wind: the narrow inner ring converges just before the slam.
        float inner=.83-.37*age;
        float lobe=abs(sin(6.*a+2.*age));
        body=.5*edge+.56*pen(r-inner,.011,aa);
        body+=.28*smoothstep(inner-.03,inner+.01,r)*(1.-smoothstep(inner,.99,r));
        gold=pen((r-inner)*1.67-.18*lobe,.016,aa)*(.29+.47*pulse);
        gold+=pen(r-.918,.006,aa)*smoothstep(.33,.68,lobe);
        opacity=.48+.49*age;
      }else{
        // Outgoing front; fade in metres rather than thickening with range.
        float behind=(1.-r)*scaleM;
        float curl=.25*sin(15.*a+13.*age)+.11*sin(31.*a-20.*age);
        float rim=pen(behind,.159,aa*scaleM);
        body=rim+.74*pen(behind-.68-curl,.069,aa*scaleM);
        body+=.24*smoothstep(-.18,.13,behind)*(1.-smoothstep(.19,2.72,behind));
        gold=.62*rim+.45*pen(behind-1.42+curl,.052,aa*scaleM)*smoothstep(-.22,.6,sin(8.*a));
        opacity=1.-smoothstep(.75,1.,age);
      }
    }else if(type<4.){
      // Skyfall: perimeter never moves. A shrinking iris marks time, not
      // damage extent. Five separate seals cost the same one draw.
      float spokeA=a*4.-1.17*age;
      float leaf=.5+.5*sin(spokeA);
      float mid=.792-.24*leaf*leaf;
      float teeth=spoke(a+.16,12.,.23,aa)*pen(r-.908,.04,aa);
      float inside=1.-smoothstep(.974,1.004,r);
      float expiring=type<2.5?1.:1.-smoothstep(.01,1.,age);
      float shut=type<2.5?age:1.;
      body=1.28*edge+.42*teeth+.15*inside+.56*pen(r-.81,.006,aa);
      gold=.51*pen(r-mid,.008,aa)+.83*pen(r-.881*(1.-shut),.014,aa);
      gold+=spoke(a,4.,.147,aa)*pen(r-.881,.088,aa);
      gold+=exp(-18.*r*r)*(.21+shut*.8);
      opacity=(.55+.38*shut)*expiring;
    }else{
      // Laser: show the chord at the frozen target altitude. Use wrap-safe
      // angular distance, so a sweep near +/-pi never jumps to its backside.
      float delta=(a-state.z)*state.w;
      float u=atan(sin(delta),cos(delta))/2.12+.5;
      float dist=(r-1.)*scaleM;
      float px=aa*scaleM;
      gate*=smoothstep(-.009,.009,u)*(1.-smoothstep(.996,1.008,u));
      float sweep=type<4.5?0.:age;
      float ahead=smoothstep(sweep-.034,sweep+.025,u);
      float teeth=smoothstep(.72,.96,cos(u*84.+4.*abs(dist)-22.*age));
      body=.71*pen(dist,.08,px)+.14*pen(dist,1.3,px);
      gold=.62*pen(abs(dist)-1.3,.054,px)+.63*teeth*pen(dist,1.19,px);
      opacity=type<4.5?.48+.33*age:.55*ahead;
    }
    float ink=min(.9,body+.87*gold)*opacity*gate;
    if(ink<.007)discard;
    gl_FragColor=vec4(mix(ember,amber,clamp(gold+.25*body*pulse,0.,1.)),ink);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export class ColossusSeals {
  private readonly matrix=new Matrix4()
  private readonly omen=new InstancedBufferAttribute(new Float32Array(20),4).setUsage(DynamicDrawUsage)
  readonly mesh:InstancedMesh<PlaneGeometry,ShaderMaterial>
  constructor(parent:Object3D){
    const geo=new PlaneGeometry(2.24,2.24).rotateX(-Math.PI/2)
    geo.setAttribute('omen',this.omen)
    const mat=new ShaderMaterial({
      transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
      vertexShader:sealVertex,fragmentShader:sealFragment,
    })
    const m=this.mesh=new InstancedMesh(geo,mat,5)
    m.name='镇殿 · 落点与余震';m.frustumCulled=false;m.visible=false;m.count=0;m.renderOrder=2
    m.instanceMatrix.setUsage(DynamicDrawUsage)
    parent.add(m)
  }
  private press(x:number,y:number,z:number,r:number,type:number,t:number,yaw=0,sign=1){
    const m=this.mesh
    this.omen.setXYZW(m.count,type,t,yaw,sign)
    this.matrix.makeScale(r,1,r).setPosition(x,y,z)
    m.setMatrixAt(m.count++,this.matrix)
  }
  update(e:Enemy){
    const m=this.mesh;m.count=0;m.visible=false
    const wind=e.mode==='wind'
    if(!e.alive||!e.duration||(!wind&&e.mode!==e.attack))return
    const t=Math.min(1,Math.max(0,1-e.timer/e.duration))
    const p=e.position
    if(e.attack==='quake'){
      this.press(p.x,p.y+.161,p.z,wind?14-8*t:e.sweepRadius,wind?0:1,t)
    }else if(e.attack==='thunder'){
      for(let i=0;i<1+2*(e.phase-1);i++){
        const pos=e.sigils[i]
        this.press(pos.x,pos.y+.145,pos.z,3.28+.23*(e.phase-1),wind?2:3,t)
      }
    }else if(e.attack==='laser'){
      const r=Math.max(4,Math.hypot(p.x-e.aim.x,p.z-e.aim.z))
      this.press(p.x,e.aim.y-1.011,p.z,r,wind?4:5,t,e.windHeading,e.attackSide)
    }
    if(!m.count)return
    m.visible=true
    for(const attr of [m.instanceMatrix,this.omen]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,attr.itemSize*m.count);attr.needsUpdate=true
    }
  }
}
