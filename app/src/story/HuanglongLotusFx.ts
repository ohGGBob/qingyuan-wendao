import * as T from 'three'

export type HuanglongLotusMode='off'|'pearl'|'bloom'|'hold'|'crescent'|'depart'|'collapse'
export type HuanglongLotusState=Readonly<{
  mode:HuanglongLotusMode; age:number; clock:number; pearl?:T.Vector3; pearlSize?:number; windAge?:number;
  lotus?:T.Vector3; veil?:T.Vector3; radius?:number; breathFrom?:T.Vector3; breathAge?:number;
  hand?:T.Vector3; aim?:T.Vector3; crescentAge?:number; crush?:number; presence?:number;
}>
export type HuanglongLotusReceipt=Readonly<{
  pearl:boolean;wind:number;lotus:boolean;breath:boolean;veil:boolean;released:boolean;
  entered:boolean;slowed:boolean;caught:boolean;shattered:boolean;
}>

export const lotusVeilSize=2.16
export const lotusVeilUp=.395
export const lotusVeilDown=.68
export const lotusBreathArrives=.13
export const lotusVeilForms=.28
export const lotusCrescentEnters=.42
export const lotusCrescentStops=1.04

const v=()=>new T.Vector3()
const up=new T.Vector3(0,1,0), right=new T.Vector3(0,0,1)
type CrescentStroke={entry:number;depth:number;scaleX:number;scaleY:number;scaleZ:number}
const tau=2*Math.PI
const cap=(x:number)=>Math.min(1,Math.max(0,x))
const s=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b)
const hide=(out:T.Vector3)=>out.set(NaN,NaN,NaN)
const finite=(p:T.Vector3|undefined):p is T.Vector3=>!!p&&Number.isFinite(p.x+p.y+p.z)
const at=(x:number|undefined,fallback=-1)=>Number.isFinite(x)?x!:fallback
const NONE:HuanglongLotusReceipt=Object.freeze({
  pearl:false,wind:0,lotus:false,breath:false,veil:false,released:false,entered:false,slowed:false,caught:false,shattered:false,
})

/** Normalized ellipsoid distance. The upper and lower blossom have different profiles. */
export function lotusVeilDistance(p:T.Vector3,c:T.Vector3,r:number){
  if(!(r>0)||!finite(p)||!finite(c))return Infinity
  const x=(p.x-c.x)/r,z=(p.z-c.z)/r,y=p.y-c.y
  return Math.sqrt(x*x+z*z+(y/((y>=0?lotusVeilUp:lotusVeilDown)*r))**2)
}
function shellGeometry(){
  const g=new T.SphereGeometry(1,40,24)
  const p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){const y=p.getY(i);p.setY(i,y*(y>=0?lotusVeilUp:lotusVeilDown))}
  p.needsUpdate=true;g.computeVertexNormals()
  return g
}

// Material contours are drawn on the same curved surface used for the entry test;
// the ripples never displace the contact crest by a vertex or billboard offset.
const veilM=new T.ShaderMaterial({
  name:'黄龙山 · 留形白莲',
  transparent:true,depthTest:true,depthWrite:false,forceSinglePass:true,
  uniforms:{veilGain:{value:0},veilCrush:{value:0},lotusClock:{value:0},
    cutPoint:{value:v()},cutWave:{value:-1}},
  vertexShader:/* glsl */`
    varying vec3 veilLocal;
    varying vec3 veilNormal;
    varying vec3 veilEye;
    void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      veilLocal=position;veilNormal=normalMatrix*normal;veilEye=-eye.xyz;
      gl_Position=projectionMatrix*eye;
    }`,
  fragmentShader:/* glsl */`
    uniform float veilGain;
    uniform float veilCrush;
    uniform vec3 cutPoint;
    uniform float cutWave;
    uniform float lotusClock;
    varying vec3 veilLocal;
    varying vec3 veilNormal;
    varying vec3 veilEye;
    void main(){
      vec3 p=veilLocal;
      float lat=p.y/(p.y>0.?.395:.68);
      float a=atan(p.z,p.x);
      // Two offset rows of tapering petals, with a translucent centre.
      // Keep these on the actual measured shell instead of a screen flash.
      float phi=8.*a+.36*sin(2.*a)+.56*lat;
      float petal=pow(.5+.5*cos(phi),.60);
      float rear=pow(.5-.5*cos(phi+.25*lat),.66);
      float mid=lat+.69-.93*petal;
      float top=lat+.09-.78*rear;
      float aa=clamp(.55*fwidth(lat),.002,.025);
      float low=1.-smoothstep(.003,.027+aa,abs(mid));
      float crown=1.-smoothstep(.004,.025+aa,abs(top));
      float rib=pow(.5+.5*cos(2.*phi+1.8*lat),12.);
      float rim=pow(1.-clamp(dot(normalize(veilNormal),normalize(veilEye)),0.,1.),2.1);
      float vertical=1.-smoothstep(.72,1.,abs(lat));
      float shell=(.8+.2*cos(2.*lat+lotusClock*.45));
      float fold=smoothstep(.06,.61,-mid)*vertical;
      float ink=.038+.24*low+.23*crown+rim*(.18+.17*petal);
      ink+=.14*fold+.063*rib*vertical*shell;
      float fault=abs(sin(phi+.67*sin(5.6*lat+a)))*abs(sin(6.*lat+phi*.5));
      float fracture=veilCrush*(1.+.41*lat);
      float breaks=1.-smoothstep(.07,.48,fracture)*smoothstep(.025,.31,fault);
      if(abs(lat)>.982)breaks=1.;
      float glow=max(rim*.6,max(.58*low,.64*crown));
      vec3 shade=mix(vec3(.035,.13,.15),vec3(.66,.85,.98),glow);
      shade+=fold*vec3(.10,.18,.19)+fault*veilCrush*vec3(.13,.17,.21);
      if(cutWave>=0.){
        // A ripple fans out from the measured point of entry. The surface
        // never displaces, and a missed or unreleased crescent has no wave.
        float d=length(vec3(p.x,lat,p.z)-cutPoint);
        float pressure=1.-smoothstep(.015,.28,d);
        float wave=abs(d-(.012+1.73*cutWave));
        float sweep=1.-smoothstep(.0,.021+aa,wave);
        float trail=1.-smoothstep(.0,.12,wave);
        float echo=1.-smoothstep(.0,.016+aa,abs(d-.94*cutWave));
        float resistance=(.52*sweep+.15*trail+.25*echo)*(1.-smoothstep(.23,.96,cutWave));
        shade=mix(shade,vec3(.63,.097,.14),.53*pressure);
        shade+=vec3(.39,.77,.94)*resistance;
        ink+=.25*pressure+.69*resistance;
      }
      gl_FragColor=vec4(shade,min(.74,ink*veilGain*breaks));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
})

const jadeM=new T.ShaderMaterial({
  name:'黄龙山 · 青珠原辉',
  depthTest:true,depthWrite:true,
  uniforms:{lotusClock:{value:0}},
  vertexShader:/* glsl */`
    varying vec3 jadeLocal;
    varying vec3 jadeNormal;
    varying vec3 jadeEye;
    void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      jadeLocal=position;jadeNormal=normalMatrix*normal;jadeEye=-eye.xyz;
      gl_Position=projectionMatrix*eye;
    }`,
  fragmentShader:/* glsl */`
    uniform float lotusClock;
    varying vec3 jadeLocal;
    varying vec3 jadeNormal;
    varying vec3 jadeEye;
    void main(){
      vec3 p=normalize(jadeLocal),n=normalize(jadeNormal),eye=normalize(jadeEye);
      float a=sin(13.*p.y+3.*p.x+lotusClock*.96+1.9*sin(7.*p.z));
      float lines=pow(1.-abs(sin(5.3*p.x+9.9*p.y+4.*p.z+a*1.65-lotusClock*1.12)),8.);
      float column=.54+.46*sin(6.1*p.z+4.4*p.x-.64*lotusClock+a);
      float rim=pow(1.-max(0.,dot(n,eye)),2.06);
      float glint=pow(clamp(dot(reflect(-normalize(vec3(-.47,.67,.64)),n),eye),0.,1.),34.);
      vec3 jade=mix(vec3(.013,.17,.075),vec3(.073,.81,.36),column*.72+lines*.22);
      jade+=rim*vec3(.06,.49,.34)+glint*vec3(.85,1.33,.98);
      gl_FragColor=vec4(jade,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
})

function petalGeometry(){
  const geom=new T.BufferGeometry(), ps:number[]=[], tex:number[]=[], tris:number[]=[]
  const rows=9,columns=6
  for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
    const t=i/rows,u=j/columns*2-1
    const breadth=.016+.984*Math.pow(Math.sin(Math.PI*t),.84)*(.83+.17*t)
    ps.push(u*breadth,t,Math.sin(Math.PI*t)*(.20-.21*u*u)+.20*t*t)
    tex.push(u,t)
    if(i<rows&&j<columns){const k=i*(columns+1)+j;tris.push(k,k+1,k+columns+1,k+1,k+columns+2,k+columns+1)}
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(ps,3))
  geom.setAttribute('uv',new T.Float32BufferAttribute(tex,2));geom.setIndex(tris);geom.computeVertexNormals()
  return geom
}
const petalM=new T.ShaderMaterial({
  name:'黄龙山 · 真莲与残瓣',
  side:T.DoubleSide,forceSinglePass:true,transparent:true,depthTest:true,depthWrite:false,
  vertexShader:/* glsl */`
    attribute vec4 petalInk;
    varying vec4 petalTint;
    varying vec3 petalNormal;
    varying vec3 petalEye;
    varying vec2 petalStamp;
    void main(){
      vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
      petalNormal=normalize(normalMatrix*mat3(instanceMatrix)*normal);
      petalEye=-eye.xyz;petalTint=petalInk;petalStamp=uv;
      gl_Position=projectionMatrix*eye;
    }`,
  fragmentShader:/* glsl */`
    varying vec4 petalTint;
    varying vec3 petalNormal;
    varying vec3 petalEye;
    varying vec2 petalStamp;
    void main(){
      vec2 a=petalStamp;
      vec3 n=normalize(petalNormal);
      float light=abs(dot(n,normalize(vec3(-.52,.72,.45))));
      float rim=pow(1.-clamp(abs(dot(n,normalize(petalEye))),0.,1.),2.);
      float edge=max(smoothstep(.69,1.03,abs(a.x)),smoothstep(.81,1.0,a.y));
      float ribs=pow(.5+.5*cos(a.x*28.6+sin(a.y*5.5)*a.x*2.1+petalTint.y),12.)*sin(3.14159*a.y);
      float base=1.-smoothstep(.03,.47,a.y);
      float fragmentKind=step(1.5,petalTint.z);
      vec3 throat=mix(vec3(.21,.57,.50),vec3(.34,.55,.68),fragmentKind);
      vec3 tint=mix(vec3(.13,.23,.25),vec3(.72,.86,.91),(.23+.77*light));
      tint=mix(tint,throat,base*.83)+(.31*edge+.17*rim)*vec3(.60,.65,.73);
      tint+=ribs*.10*vec3(.57,.66,.74);
      gl_FragColor=vec4(tint,petalTint.x*(.81+.15*rim+.04*edge));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
})

const trailM=new T.ShaderMaterial({
  name:'黄龙山 · 青丝/白息/阴魔残弧',
  side:T.DoubleSide,forceSinglePass:true,transparent:true,depthTest:true,depthWrite:false,
  vertexShader:/* glsl */`
    attribute vec3 silkDirection;
    attribute vec4 silkInk;
    varying vec4 silkFragment;
    void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      vec3 d=mat3(modelViewMatrix)*silkDirection;
      vec2 tVec=d.xy*(-eye.z)+eye.xy*d.z;
      vec2 vPerp=vec2(-tVec.y,tVec.x)*inversesqrt(max(1.e-9,dot(tVec,tVec)));
      float width=max(abs(silkInk.y),-.00041*eye.z);
      eye.xy+=vPerp*sign(silkInk.y)*width;
      silkFragment=vec4(silkInk.x,sign(silkInk.y),silkInk.z,silkInk.w);
      gl_Position=projectionMatrix*eye;
    }`,
  fragmentShader:/* glsl */`
    varying vec4 silkFragment;
    void main(){
      float u=silkFragment.x,h=abs(silkFragment.y);
      float aa=min(.12,.16*fwidth(h));
      float core=1.-smoothstep(.041,.29+aa,h);
      float halo=1.-smoothstep(.20,1.,h);
      float textureBand=.54+.46*sin(29.*u+6.*h);
      vec3 dye=mix(vec3(.008,.22,.13),vec3(.055,.82,.42),core);
      if(silkFragment.z>.5)dye=mix(vec3(.22,.47,.55),vec3(.79,1.12,1.22),core);
      if(silkFragment.z>1.5)dye=mix(vec3(.084,.005,.023),vec3(.64,.02,.07),core);
      if(silkFragment.z>2.5)dye=mix(vec3(.09,.16,.25),vec3(.83,.91,1.10),core);
      if(silkFragment.z>3.5)dye=mix(vec3(.066,.35,.29),vec3(.44,.96,.63),core);
      gl_FragColor=vec4(dye,(.48*halo+.48*core)*(.75+.25*textureBand)*silkFragment.w);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
})

const crescentM=new T.ShaderMaterial({
  name:'黄龙山 · 阴魔斩黑红半月',
  side:T.DoubleSide,forceSinglePass:true,transparent:true,depthTest:true,depthWrite:false,
  uniforms:{crescentGain:{value:0},crescentAgeFrame:{value:0},crescentPressure:{value:0}},
  vertexShader:/* glsl */`
    varying vec2 bladeUV;
    void main(){
      bladeUV=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:/* glsl */`
    uniform float crescentGain;
    uniform float crescentAgeFrame;
    uniform float crescentPressure;
    varying vec2 bladeUV;
    void main(){
      float u=bladeUV.x,b=bladeUV.y;
      float flicker=.42+.58*pow(abs(sin(34.*u+10.*b-crescentAgeFrame*12.+sin(17.*u)*1.5)),1.7);
      float edge=(1.-smoothstep(.115,.256,b))*(.67+.33*flicker);
      float seam=exp(-230.*pow(abs(b-.385+.044*sin(24.*u+crescentAgeFrame*8.)),2.));
      float red=.012+.73*edge+.046*flicker*(1.-b)+seam*.24;
      vec3 shadow=vec3(.007,.001,.010);
      vec3 spectral=mix(shadow,vec3(1.17,.035,.121),red);
      spectral=mix(spectral,vec3(.021,.003,.031),smoothstep(.24,.82,b)*.90);
      spectral+=vec3(1.2,.27,.34)*exp(-380.*pow(abs(b-.095),2.))*(.22+crescentPressure*.31);
      float taper=.78+.22*sin(3.14159*u);
      float alpha=(.83+.14*edge)*taper*(1.-smoothstep(.81,1.01,b))*crescentGain;
      gl_FragColor=vec4(spectral,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
})

function crescentShape(){
  const g=new T.BufferGeometry(), ps:number[]=[], uvs:number[]=[], indices:number[]=[]
  const segments=40,bands=6
  for(let i=0;i<=segments;i++){
    const angle=Math.PI*(i/segments-.5)
    const side=Math.sin(angle),depth=Math.cos(angle),width=Math.max(.002,depth)**.68
    for(let j=0;j<=bands;j++){
      const l=j/bands
      // Every point is behind the leading meridian, which is the measured contact point.
      ps.push(-.47*(1-depth)-l*.29*width,.515*side,.088*side+.050*l*width)
      uvs.push(i/segments,l)
      if(i<segments&&j<bands){
        const k=i*(bands+1)+j
        indices.push(k,k+1,k+bands+1,k+1,k+bands+2,k+bands+1)
      }
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(ps,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices)
  return g
}

// With two hemispheres, each quadratic candidate is kept only if the hit belongs to that
// hemisphere. This is a real intersection, not a distance-to-centre/proximity trigger.
function nearVeil(from:T.Vector3,dir:T.Vector3,center:T.Vector3,r:number){
  const a=from.x-center.x,b=from.y-center.y,c=from.z-center.z
  let near=Infinity
  for(const isUpper of [true,false]){
    const rr=r*r,yr=r*(isUpper?lotusVeilUp:lotusVeilDown),yy=yr*yr
    const A=(dir.x*dir.x+dir.z*dir.z)/rr+dir.y*dir.y/yy
    const B=2*((a*dir.x+c*dir.z)/rr+b*dir.y/yy)
    const C=(a*a+c*c)/rr+b*b/yy-1
    const dd=B*B-4*A*C
    if(dd<0||A<1e-9)continue
    const along=Math.sqrt(dd)
    const first=(-B-along)/(2*A),last=(-B+along)/(2*A)
    if(first>1e-5&&(isUpper?b+dir.y*first>=-1e-5:b+dir.y*first<=1e-5))near=Math.min(near,first)
    if(last>1e-5&&(isUpper?b+dir.y*last>=-1e-5:b+dir.y*last<=1e-5))near=Math.min(near,last)
  }
  return near
}

/** No input, damage or stage transitions. Only local art and geometric custody witnesses. */
export class HuanglongLotusFx {
  private readonly group=new T.Group()
  private readonly wFront=Array.from({length:8},v)
  private readonly lotusAt=v()
  private readonly veilAt=v()
  private readonly veilCrest=v()
  private readonly arcAt=v()
  private readonly wind=v()
  private readonly work=v()
  private readonly out=v()
  private readonly worldUp=v()
  private readonly forward=v()
  private readonly vertical=v()
  private readonly binormal=v()
  private readonly target=v()
  private readonly op=new T.Matrix4()
  private readonly stamp=new T.Object3D()
  private readonly body=new T.Mesh(shellGeometry(),veilM.clone())
  private readonly pearlMesh=new T.Mesh(new T.SphereGeometry(1,24,16),jadeM.clone())
  private readonly arc=new T.Mesh(crescentShape(),crescentM.clone())
  private readonly petalGeo=petalGeometry()
  private readonly petalInk=new T.InstancedBufferAttribute(new Float32Array(56*4),4).setUsage(T.DynamicDrawUsage)
  private readonly petals=new T.InstancedMesh(this.petalGeo,petalM.clone(),56)
  private readonly ribbons=new T.BufferGeometry()
  private readonly limit=1120
  private readonly silk=this.flag('position',3)
  private readonly tangent=this.flag('silkDirection',3)
  private readonly ink=this.flag('silkInk',4)
  private readonly order=new T.BufferAttribute(new Uint16Array(6*this.limit),1).setUsage(T.DynamicDrawUsage)
  private readonly trails=new T.Mesh(this.ribbons,trailM.clone())
  private readonly ray=new T.Ray()
  private readonly a=v()
  private readonly b=v()
  private readonly c=v()
  private readonly hit=v()
  private pathMemo?:{
    start:T.Vector3;center:T.Vector3;aim?:T.Vector3;radius:number;
    forward:T.Vector3;vertical:T.Vector3;binormal:T.Vector3;
    stroke?:CrescentStroke;
  }
  private lines=0
  private indexes=0
  private numPetals=0
  private disposed=false

  constructor(parent:T.Object3D,private readonly reduced:boolean,private readonly compact:boolean){
    this.group.name='黄龙山 · 青珠、真莲与留形'
    this.body.name='白莲旧影的实际壳面'
    this.pearlMesh.name='青珠'
    this.arc.name='阴魔斩 · 可追溯月尖'
    this.petals.name='真莲细瓣与旧影碎瓣'
    this.trails.name='青丝、白气与收束余迹'
    this.body.renderOrder=22;this.arc.renderOrder=20;this.petals.renderOrder=23;this.trails.renderOrder=21
    this.petalGeo.setAttribute('petalInk',this.petalInk)
    this.petals.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.ribbons.setIndex(this.order)
    for(const m of [this.body,this.pearlMesh,this.arc,this.petals,this.trails]){m.frustumCulled=false;this.group.add(m)}
    parent.add(this.group)
    this.reset()
  }

  windFront(i:number,out:T.Vector3){const p=this.wFront[i];return p?out.copy(p):hide(out)}
  lotusPoint(out:T.Vector3){return out.copy(this.lotusAt)}
  veilPoint(out:T.Vector3){return out.copy(this.veilAt)}
  veilTop(out:T.Vector3){return out.copy(this.veilCrest)}
  crescentPoint(out:T.Vector3){return out.copy(this.arcAt)}

  private flag(name:string,size:number){
    const a=new T.BufferAttribute(new Float32Array(this.limit*size*2),size).setUsage(T.DynamicDrawUsage)
    this.ribbons.setAttribute(name,a)
    return a
  }

  private reset(){
    this.group.visible=false
    for(const m of [this.body,this.pearlMesh,this.arc,this.petals,this.trails])m.visible=false
    this.body.material.uniforms.cutWave.value=-1
    this.numPetals=this.lines=this.indexes=0;this.petals.count=0;this.ribbons.setDrawRange(0,0)
    this.wFront.forEach(hide)
    hide(this.lotusAt);hide(this.veilAt);hide(this.veilCrest);hide(this.arcAt)
  }

  private strandPoint(p:T.Vector3,u:number,width:number,kind:number,gain:number,first:boolean){
    const step=2*this.lines++
    this.silk.setXYZ(step,p.x,p.y,p.z);this.silk.setXYZ(step+1,p.x,p.y,p.z)
    this.ink.setXYZW(step,u,-width,kind,gain);this.ink.setXYZW(step+1,u,width,kind,gain)
    if(!first){
      const b=this.order.array,k=this.indexes
      b[k]=step-2;b[k+1]=step-1;b[k+2]=step
      b[k+3]=step;b[k+4]=step-1;b[k+5]=step+1
      this.indexes+=6
    }
  }

  private finishStrand(first:number){
    const p=this.silk.array
    for(let i=first;i<this.lines;i++){
      const a=6*Math.max(first,i-1),b=6*Math.min(this.lines-1,i+1)
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
      this.tangent.setXYZ(2*i,x,y,z);this.tangent.setXYZ(2*i+1,x,y,z)
    }
  }

  private stageWind(pearl:T.Vector3,t:number,clock:number){
    if(t<0||t>3.8)return 0
    const duration=this.reduced?12:19,gain=1.-s(2.44,3.74,t)
    let visible=0
    for(let i=0;i<8;i++){
      const lead=s(.055*i,1.27+.057*i,t)
      if(lead<.019||gain<.035)continue
      const angle=-.86+i*.252, length=8.8+.67*Math.sin(i*2.68)+.48*(i%3)
      for(let j=0;j<(this.reduced?2:3);j++){
        const first=this.lines
        for(let q=0;q<=duration;q++){
          const u=q/duration,range=lead*u,fork=j-1
          const drift=.24*Math.sin(i+clock*.51+range*5.6)
          const spread=fork*.196*Math.sin(Math.PI*range*.85)
          const curve=angle+.30*range+.22*range*range+spread+drift*.19*range
          this.wind.set(
            pearl.x+Math.cos(curve)*length*range,
            pearl.y-.56*range-1.93*range*range+drift*1.9*Math.sin(Math.PI*range)+fork*.19*range,
            pearl.z+Math.sin(curve)*length*range+.22*fork*range*range,
          )
          if(j===1&&q===duration)this.wFront[i].copy(this.wind)
          const fade=.16+.84*Math.sin(Math.PI*(.12+u*.87))**.65
          this.strandPoint(this.wind,u,.025*(1.10-.65*u)*(j===1?1.34:.66),0,gain*fade*(.75+.25*Math.sin(clock*1.4+i+u*4.2)**2),q===0)
        }
        this.finishStrand(first)
      }
      visible++
    }
    return visible
  }

  private stageBreath(mouth:T.Vector3,lotus:T.Vector3,t:number,clock:number){
    if(t<0||t>=.42||mouth.distanceToSquared(lotus)<.01)return
    const front=s(0,lotusBreathArrives,t)
    const fade=1-s(.19,.42,t)
    if(front<.026||fade<.025)return
    for(let j=0;j<(this.reduced?3:5);j++){
      const a=j*2.39996,first=this.lines
      for(let k=0;k<=13;k++){
        const u=k/13,p=u*front,amp=Math.sin(Math.PI*p)*(.065+.048*p)*(.84+.16*Math.sin(clock*4.+j))
        this.work.lerpVectors(mouth,lotus,p)
        this.work.x+=Math.cos(a+p*5.1)*amp
        this.work.z+=Math.sin(a+p*4.8)*amp
        this.strandPoint(this.work,u,.028+.075*Math.sin(Math.PI*u)*front,1,fade*(.22+.38*u),k===0)
      }
      this.finishStrand(first)
    }
  }

  // Two separated eddies around the observed disappear/reappear poses. No
  // straight or curved flight path is painted between the unobserved positions.
  private departWind(lotus:T.Vector3,center:T.Vector3,t:number,presence:number,clock:number){
    const moved=Math.hypot(lotus.x-center.x,lotus.z-center.z)>.85
    const first=moved?1.817:1.444,last=moved?2.216:1.771
    if(t<first||t>=last)return
    const step=cap((t-first)/(last-first))
    const opacity=s(0,.27,step)*(1-s(.67,1,step))*(.88+.12*(1-presence))
    if(opacity<.024)return
    const size=this.reduced?17:25,ways=this.reduced?2:4
    // Use the current small true lotus as a height reference, not an
    // estimated route or a new pose for the escaping actor.
    for(let i=0;i<ways;i++){
      const begin=this.lines,phase=i*2.118,rise=.40+.76*step
      for(let j=0;j<=size;j++){
        const u=j/size,turn=phase+u*5.38+(moved?-.88:1.92)*step
        const flare=Math.sin(Math.PI*u)**.63
        const swing=moved?.69-.31*step:.43+.38*step
        const distance=.17+swing*(.36+.64*flare)*(.83+.14*Math.sin(i*2.37+.9))
        const climb=moved?.18-1.43*u:-1.59+rise*u
        this.work.set(lotus.x+Math.cos(turn)*distance+.092*Math.cos(5*u+phase)*flare,
          lotus.y+(moved?-.46:-.18)+climb+.13*Math.sin(turn+phase),
          lotus.z+Math.sin(turn)*distance+.11*Math.sin(u*4.9+.23*clock+phase)*flare)
        const thickness=.04+(.082-.012*i)*flare
        this.strandPoint(this.work,u,thickness,4,opacity*(.39+.11*Math.sin(phase)**2)*flare,j===0)
      }
      this.finishStrand(begin)
    }
  }

  private petalStamp(p:T.Vector3,az:number,lift:number,sx:number,sy:number,sz:number,kind:number,alpha:number,seed:number){
    const i=this.numPetals++
    const horizontal=Math.sqrt(Math.max(0,1.-lift*lift))
    this.forward.set(Math.cos(az)*horizontal,lift,Math.sin(az)*horizontal)
    this.binormal.set(Math.sin(az),0,-Math.cos(az))
    this.worldUp.crossVectors(this.binormal,this.forward).normalize()
    this.op.makeBasis(this.binormal,this.forward,this.worldUp)
    this.stamp.position.copy(p);this.stamp.quaternion.setFromRotationMatrix(this.op);this.stamp.scale.set(sx,sy,sz);this.stamp.updateMatrix()
    this.petals.setMatrixAt(i,this.stamp.matrix);this.petalInk.setXYZW(i,alpha,seed,kind,0)
  }

  private stageLotus(mid:T.Vector3,age:number,clock:number,bloom:boolean,presence:number){
    const open=bloom?.83+.17*s(0,.44,age):1
    const glance=.023*Math.sin(clock*.85),twist=.075*Math.sin(clock*.52)
    for(let ring=0;ring<3;ring++){
      const amount=ring===0?9:ring===1?7:5
      for(let i=0;i<amount;i++){
        const a=tau*i/amount+.235*ring+twist
        const ridge=.007*Math.sin(i*4.237+ring)
        const rim=ring===0?.11:ring===1?.075:.05
        this.work.set(mid.x+Math.cos(a)*rim,mid.y+.025*ring,mid.z+Math.sin(a)*rim)
        this.petalStamp(this.work,a,(ring===0?.23:ring===1?.58:.89)+glance+ridge,
          (ring===0?.169:ring===1?.124:.061)*open,(ring===0?.53:ring===1?.44:.21)*open,
          (ring===0?.40:ring===1?.34:.21),ring===0?0:1,presence*(.80+.08*ring),i*.7529+ring)
      }
    }
  }

  private fragments(center:T.Vector3,radius:number,t:number){
    const alpha=(1-s(.78,1,t))*s(.015,.33,t)
    if(alpha<.018)return
    for(let i=0;i<(this.reduced?14:24);i++){
      const a=i*2.399963+.06*Math.cos(i),layer=.48*Math.sin(i*2.372)+.13
      const open=radius*Math.sqrt(1.-layer*layer)
      const travel=s(.06,.95,t)*(.52+.40*Math.sin(i*4.85)**2)
      this.work.set(center.x+Math.cos(a)*(open+travel),center.y+radius*layer*(layer>0?.395:.68)-(.22+.50*Math.sin(i)**2)*t*t,
        center.z+Math.sin(a)*(open+travel))
      this.petalStamp(this.work,a+.55*t,(.48*Math.sin(i*1.84)+.22)*Math.cos(t*6.+i),.063+.10*Math.sin(i*4.82)**2,
        .14+.22*Math.sin(i*1.73)**2,.17,2,alpha*(.60+.35*Math.cos(i*4.16)**2),i*.47)
    }
  }

  private castingHand(hand:T.Vector3,clock:number){
    for(let j=0;j<(this.reduced?2:3);j++){
      const first=this.lines
      for(let k=0;k<=16;k++){
        const u=k/16,a=j*2.39+u*4.8+clock*3.05,r=(.115+.087*u)
        this.work.set(hand.x+Math.cos(a)*r,hand.y+.043+Math.sin(a+.8)*r*.69,hand.z+Math.sin(.98*a)*r)
        this.strandPoint(this.work,u,.028+.025*u,2,.54*Math.sin(Math.PI*u),k===0)
      }
      this.finishStrand(first)
    }
  }

  private seedVeil(lotus:T.Vector3,crest:T.Vector3,t:number,clock:number){
    const gain=s(.108,.16,t)*(1-s(.26,.41,t)),head=s(.117,.251,t)
    if(gain<.02||head<.04)return
    for(let j=0;j<(this.reduced?3:5);j++){
      const first=this.lines
      for(let k=0;k<=15;k++){
        const u=k/15,p=u*head,a=clock*1.17+j*2.39996+p*3.4
        const bend=(.036+.29*Math.sin(Math.PI*p))*Math.sin(Math.PI*u)*head
        this.work.lerpVectors(lotus,crest,p)
        this.work.x+=Math.cos(a)*bend;this.work.z+=Math.sin(a)*bend
        this.strandPoint(this.work,u,.027+.035*gain,3,gain*(.42+.45*u),k===0)
      }
      this.finishStrand(first)
    }
  }

  private nearVeilTriangles(hand:T.Vector3,center:T.Vector3,radius:number,estimate:number){
    this.ray.origin.subVectors(hand,center).multiplyScalar(1./radius)
    this.ray.direction.copy(this.forward)
    const g=this.body.geometry,p=g.getAttribute('position'),idx=g.index!
    let nearest=Infinity
    const range=.035/radius
    for(let k=0;k<idx.count;k+=3){
      this.a.fromBufferAttribute(p,idx.getX(k))
      this.b.fromBufferAttribute(p,idx.getX(k+1))
      this.c.fromBufferAttribute(p,idx.getX(k+2))
      if(!this.ray.intersectTriangle(this.a,this.b,this.c,true,this.hit))continue
      const d=this.hit.distanceTo(this.ray.origin)*radius
      if(Math.abs(d-estimate)<range*radius){nearest=Math.min(nearest,d)}
    }
    return nearest
  }

  private path(hand:T.Vector3,center:T.Vector3,radius:number,aim:T.Vector3|undefined){
    const memo=this.pathMemo,validAim=finite(aim)?aim:undefined
    const sameAim=validAim&&memo?.aim?validAim.equals(memo.aim):validAim===memo?.aim
    if(memo&&sameAim&&radius===memo.radius&&memo.start.equals(hand)&&memo.center.equals(center)){
      this.forward.copy(memo.forward);this.vertical.copy(memo.vertical);this.binormal.copy(memo.binormal)
      return memo.stroke
    }
    const stroke=this.pathRaw(hand,center,radius,validAim)??(validAim?this.pathRaw(hand,center,radius,undefined):undefined)
    this.pathMemo={start:hand.clone(),center:center.clone(),radius,aim:validAim?.clone(),
      forward:this.forward.clone(),vertical:this.vertical.clone(),binormal:this.binormal.clone(),stroke}
    return stroke
  }

  private pathRaw(hand:T.Vector3,center:T.Vector3,radius:number,aim:T.Vector3|undefined){
    this.target.copy(center)
    if(finite(aim)){
      this.work.subVectors(aim,center)
      this.work.y=T.MathUtils.clamp(this.work.y,-.14,.14)
      if(this.work.length()>.81)this.work.setLength(.81)
      this.target.add(this.work)
    }
    this.forward.subVectors(this.target,hand).normalize()
    this.vertical.copy(up).addScaledVector(this.forward,-this.forward.y)
    if(this.vertical.lengthSq()<.06)this.vertical.copy(right).addScaledVector(this.forward,-this.forward.z)
    this.vertical.normalize()
    this.binormal.crossVectors(this.forward,this.vertical).normalize()
    const estimate=nearVeil(hand,this.forward,center,radius)
    if(!Number.isFinite(estimate)||estimate<.65||estimate>27)return
    const entry=this.nearVeilTriangles(hand,center,radius,estimate)
    if(!Number.isFinite(entry))return
    const positions=this.arc.geometry.getAttribute('position'),scale=this.arcScale(radius)
    // A wide travelling arc compresses in the visible resistance. Final dimensions are
    // selected against the real blade samples, not by making an invisible center-only hit.
    const profiles=[[.91,.76,.98],[.84,.70,.94],[.76,.63,.90],[.67,.56,.88]]
    for(const [x,y,z] of profiles)for(const fraction of [.47,.435,.49,.40,.365,.32,.28]){
      const depth=fraction*radius,scaleX=x*scale,scaleY=y*scale,scaleZ=z*scale
      let fine=true
      for(let i=0;i<positions.count;i++){
        this.work.copy(hand).addScaledVector(this.forward,entry+depth+scaleX*positions.getX(i))
           .addScaledVector(this.vertical,scaleY*positions.getY(i)).addScaledVector(this.binormal,scaleZ*positions.getZ(i))
        if(Math.hypot(this.work.x-center.x,this.work.z-center.z)<1.025||lotusVeilDistance(this.work,center,radius)>.986){fine=false;break}
      }
      if(fine)return {entry,depth,scaleX,scaleY,scaleZ}
    }
    return undefined
  }

  private arcScale(radius:number){return Math.min(1.145,radius*.51)*(this.compact?.98:1.)}

  private crescentDistance(t:number,entry:number,depth:number){
    if(t<lotusCrescentEnters){
      const p=cap(t/lotusCrescentEnters)
      return entry*p*(.74+.26*p)
    }
    const x=1.-cap((t-lotusCrescentEnters)/(lotusCrescentStops-lotusCrescentEnters))
    return entry+depth*(1-.58*x**14-.42*x**3)
  }

  private drawArc(hand:T.Vector3,center:T.Vector3,radius:number,aim:T.Vector3|undefined,age:number,clock:number,fade:number,breathStart:number,veilReady:boolean){
    if(age<0||lotusVeilDistance(hand,center,radius)<1.075)return NONE
    const stroke=this.path(hand,center,radius,aim)
    if(!stroke)return NONE
    const {entry,depth}=stroke
    const truth=breathStart>=0&&breathStart<=.22001
    const meet=truth?Math.max(lotusCrescentEnters,breathStart+lotusVeilForms+.005):lotusCrescentEnters
    // Keep the point that was already shown at the breath sample. Only spread out
    // the *remaining* flight to a full-size shadow when a low-rate frame was late.
    const cue=(t:number)=>!truth||t<=breathStart?t:
      t>=meet?t-(meet-lotusCrescentEnters):breathStart+(t-breathStart)*(lotusCrescentEnters-breathStart)/(meet-breathStart)
    const travelAge=cue(age),distance=this.crescentDistance(travelAge,entry,depth)
    this.arcAt.copy(hand).addScaledVector(this.forward,distance)
    const entered=truth&&veilReady&&distance>entry+1e-5&&travelAge>lotusCrescentEnters
    const speed=(distance-this.crescentDistance(cue(age-1./600.),entry,depth))*600.
    const slowed=entered&&speed<.30*entry/lotusCrescentEnters
    const caught=slowed&&travelAge>=lotusCrescentStops&&Math.abs(speed)<.005
    if(!truth)fade*=1-s(.43,.64,age)
    this.op.makeBasis(this.forward,this.vertical,this.binormal)
    this.arc.position.copy(this.arcAt);this.arc.quaternion.setFromRotationMatrix(this.op)
    const open=.27+1.12*s(0,.145,travelAge),pinch=s(lotusCrescentEnters,.88,travelAge)
    const scale=this.arcScale(radius)
    this.arc.scale.set(T.MathUtils.lerp(scale*open,stroke.scaleX,pinch),
      T.MathUtils.lerp(scale*open*1.16,stroke.scaleY,pinch),T.MathUtils.lerp(scale*open,stroke.scaleZ,pinch))
    this.arc.visible=fade>.016
    this.arc.material.uniforms.crescentAgeFrame.value=this.reduced?0:clock
    this.arc.material.uniforms.crescentGain.value=fade*(.72+.28*s(0,.055,age))
    this.arc.material.uniforms.crescentPressure.value=entered?1:0
    if(this.arc.visible){
      if(entered&&this.body.visible){
        const u=this.body.material.uniforms
        const point:T.Vector3=u.cutPoint.value
        point.copy(hand).addScaledVector(this.forward,entry).sub(center).multiplyScalar(1/radius)
        point.y/=point.y>=0?lotusVeilUp:lotusVeilDown
        u.cutWave.value=this.reduced?1:s(lotusCrescentEnters,lotusCrescentStops,travelAge)
      }
      const plume=s(.017,.14,travelAge)*(1-s(.43,.77,travelAge))
      if(plume>.03){
        for(let j=0;j<(this.reduced?2:4);j++){
          // Follow the two heels of the moving crescent. At contact the
          // wake closes behind the edge rather than knotting in its centre.
          const first=this.lines,side=j%2?-1:1,inner=j>=2
          const height=inner?.198:.406
          for(let k=0;k<=19;k++){
            const u=k/19
            const trailTime=Math.max(0,travelAge-(1-u)*(inner?.144:.117))
            const span=Math.max(0,this.crescentDistance(trailTime,entry,depth)-
              (inner?.16:.237)*this.arc.scale.x)
            const curl=Math.sin(Math.PI*u)*(.094+.047*Math.sin(u*6+j))
            const reach=s(.01,.14,trailTime)*(.24+.76*Math.sqrt(u))
            this.out.copy(hand).addScaledVector(this.forward,span)
              .addScaledVector(this.vertical,side*(height*this.arc.scale.y*reach+curl))
              .addScaledVector(this.binormal,side*(.17*height*this.arc.scale.z+curl*.31))
            this.strandPoint(this.out,u,.013+u*(inner?.042:.071),2,
              plume*fade*stdTrail(u)*(inner?.42:.92),k===0)
          }
          this.finishStrand(first)
        }
      }
    }else hide(this.arcAt)
    return {...NONE,released:true,entered,slowed,caught}
  }

  update(q:HuanglongLotusState):HuanglongLotusReceipt{
    this.reset()
    if(this.disposed||q.mode==='off'||!Number.isFinite(q.age)||q.age<0)return NONE
    const clock=at(q.clock,0),age=q.age,presence=cap(at(q.presence,1))
    let pearl=false,wind=0,lotus=false,breath=false,veil=false,shattered=false,arc=NONE
    if(q.mode==='pearl'&&finite(q.pearl)){
      pearl=true;this.pearlMesh.visible=true;this.pearlMesh.position.copy(q.pearl)
      this.pearlMesh.scale.setScalar(T.MathUtils.clamp(at(q.pearlSize,this.compact?.144:.127),.045,.195))
      this.pearlMesh.material.uniforms.lotusClock.value=clock
      wind=this.stageWind(q.pearl,at(q.windAge),clock)
    }
    if(q.mode!=='pearl'&&finite(q.lotus)&&presence>.02){
      this.lotusAt.copy(q.lotus);lotus=true
      this.stageLotus(q.lotus,age,clock,q.mode==='bloom',presence)
    }
    const breathAge=at(q.breathAge),cAge=at(q.crescentAge)
    if(q.mode==='hold'&&finite(q.hand)&&cAge<0)this.castingHand(q.hand,clock)
    const armed=q.mode==='crescent'||q.mode==='hold'||q.mode==='depart'||q.mode==='collapse'
    if(armed&&finite(q.lotus)&&finite(q.breathFrom)&&breathAge>=0&&cAge>=0&&breathAge<=cAge+1e-6){
      this.stageBreath(q.breathFrom,q.lotus,breathAge,clock)
      breath=breathAge>=lotusBreathArrives&&q.lotus.distanceToSquared(q.breathFrom)>.01
    }
    if(armed&&finite(q.veil)){
      const r=T.MathUtils.clamp(at(q.radius,lotusVeilSize),1.70,2.75)
      const breakage=q.mode==='collapse'?cap(at(q.crush,0)):0
      const progress=s(lotusBreathArrives,lotusVeilForms,breathAge)
      const breathStart=finite(q.breathFrom)&&cAge>=0&&breathAge>=0&&breathAge<=cAge+1e-6?Math.max(0,cAge-breathAge):-1
      if(breath&&progress>.022){
        const departed=q.mode==='collapse'||q.mode==='depart'&&(presence<.98||finite(q.lotus)&&Math.hypot(q.lotus.x-q.veil.x,q.lotus.z-q.veil.z)>.072)
        const gain=progress*(1-s(.20,.64,breakage))*(departed?.77:1)
        const activeScale=r*(.505+.495*progress)
        if(gain>.016&&breakage<.64){
          this.veilAt.copy(q.veil)
          if(breathAge>=lotusVeilForms){
            this.veilCrest.copy(q.veil);this.veilCrest.y+=r*lotusVeilUp
          }
          if(q.mode==='crescent'&&finite(q.lotus)){
            this.target.copy(q.veil);this.target.y+=activeScale*lotusVeilUp
            this.seedVeil(q.lotus,this.target,breathAge,clock)
          }
          veil=true;this.body.visible=true
          this.body.position.copy(q.veil);this.body.scale.setScalar(activeScale)
          this.body.material.uniforms.veilGain.value=gain
          this.body.material.uniforms.veilCrush.value=breakage
          this.body.material.uniforms.lotusClock.value=clock
        }
        if(breakage>0){this.fragments(q.veil,r,breakage);shattered=breakage>=.64}
      }
      if(q.mode==='depart'&&veil&&finite(q.lotus))this.departWind(q.lotus,q.veil,age,presence,this.reduced?0:clock)
      if(finite(q.hand)){
        const fade=q.mode==='crescent'?1:q.mode==='hold'?.77:q.mode==='depart'?(.32+.42*presence)*(.88+.12*Math.cos(clock*.65)):0
        arc=this.drawArc(q.hand,q.veil,r,q.aim,cAge,clock,fade,breathStart,veil&&progress>=.999)
      }
    }
    if(this.numPetals){
      this.petals.visible=true;this.petals.count=this.numPetals
      this.petals.instanceMatrix.needsUpdate=true;this.petalInk.needsUpdate=true
    }
    if(this.indexes){
      this.silk.needsUpdate=this.tangent.needsUpdate=this.ink.needsUpdate=this.order.needsUpdate=true
      this.ribbons.setDrawRange(0,this.indexes);this.trails.visible=true
    }
    this.group.visible=pearl||lotus||veil||this.arc.visible||this.trails.visible||this.petals.visible
    return {pearl,wind,lotus,breath,veil,shattered,released:arc.released,entered:arc.entered,slowed:arc.slowed,caught:arc.caught}
  }

  dispose(){
    if(this.disposed)return
    this.reset();this.disposed=true;this.pathMemo=undefined;this.petals.dispose()
    for(const m of [this.body,this.pearlMesh,this.arc,this.petals,this.trails]){m.geometry.dispose();m.material.dispose()}
    this.group.removeFromParent()
  }
}

const stdTrail=(u:number)=>.57*Math.sin(Math.PI*u)**.7
