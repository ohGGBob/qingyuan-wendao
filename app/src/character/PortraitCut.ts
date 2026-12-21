import * as T from 'three'
import type {Atelier} from './DockTailoring'
type Palm={s:number;hand:T.Object3D;fingers:T.Object3D}
const {sin,cos,exp,PI,sqrt,max,min,pow}=Math
const {lerp:mix,smoothstep}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const rise=(x:number,w:number)=>exp(-((x/w)**2))

/** A single radial metacarpal shell, then swept phalanges with soft tips,
 * two joint pads, a shallow nail plate, and the short thenar web.
 * The pads retain the original hand/fingers bone and wrist offsets.
 * Occupies the spare UV regions 5.25–6.25 of the skin shader. */
export function palmStudy({s,hand,fingers}:Palm,skin:T.Material,fine:boolean,{mesh,patch}:Atelier){
  const tau=2*PI,slim=fine?.924:1
  const palm=patch(fine?24:32,fine?11:14,(u,v)=>{
    const a=u*tau,h=sin(a),length=cos(a)
    // The bent index knuckle is the foremost point of the fist. Its
    // metacarpal pad blends into the long axis, away from the thumb web.
    const cap=smoothstep(v,0,.161),flat=rise(v-.353,.24)
    const side=slim*(.023+.0133*flat-.0009*smoothstep(v,.6,.98))
    const base=(.0165+.00435*flat)*slim
    const tendon=rise(v-.36,.246)*(.00054*cos(12*length)-.00028)
    const joint=.00104*rise(v-.201,.097)*(.55+.45*cos(4.12*PI*length))
    const web=(1+length)*rise(v-.51,.24)*cap
    const x=h*(.2+.8*cap)*(base+tendon+joint)-s*.00131*web
    const y=mix(-.083+.0025*(1-length),.016,v)
    const z=-mix(.023,side,cap)*length-.0027*web
    // The plane of support over the last two metacarpals under a letter.
    const upper=(.022735-.310767*z)/.950486
    return V(s*max(-upper,s*x),y,z)
  },true)
  mesh(hand,palm,skin)
  fingers.position.y=-.064
  for(let i=0;i<5;i++){
    const thumb=i===4
    const len=([.061,.066,.061,.05,.058][i])*(fine?.951:1)
    const width=[.00872,.00895,.00827,.00731,.01082][i]*slim
    const pitch=fine?[.091,.172,.247,.32,.244][i]:[.098,.136,.196,.26,.139][i]
    // Local +X on the right hand is the nail side. Use an angular offset
    // instead of a separate rigid nail; fingers stay closed through flexion.
    const g=patch(fine?12:16,fine?14:21,(u,v)=>{
      const a=tau*u
      const r=width*(1.11-.35*v+(thumb?.34*rise(v-.153,.256):0)+.063*rise(v-.423,.091)+.071*rise(v-.754,.075))
      const roll=sqrt(max(0,1-pow(max(0,v-.864)/.136,2)))
      const endcap=.00008+.99992*roll
      const curl=(.47*v+2.46*max(0,v-.35)**2+1.9*max(0,v-.719)**2)*pitch
      const x=-s*len*pitch*(.42*v*v+2.7*max(0,v-.46)**2)
      const spread=thumb?-.011*v*(2-v):(i-1.52)*(fine?.00154:.00251)*v
      const y=.007-(len+.007)*v+.00182*v*v-.00189*rise(v-.969,.09)
      const profile=cos(a)*r*endcap
      return V(x+s*profile*cos(curl),y-profile*sin(curl),spread+sin(a)*r*endcap)
    },true)
    // Monotonic coordinates put the cuticle under the distal joint, not
    // on the back of the hand even after batching applies local transforms.
    const uv=g.getAttribute('uv')
    for(let k=0;k<uv.count;k++){
      const a=uv.getX(k),t=uv.getY(k)
      uv.setXY(k,min(a,1-a),5.25+t)
    }
    const finger=mesh(thumb?hand:fingers,g,skin)
    if(thumb){
      finger.position.set(-s*.005,-.026,-.018)
      finger.rotation.set(fine?.271:.373,.19*s,-s*(fine?.19:.156))
    }else{
      finger.position.set(.0013*s,-.002,(i-1.5)*(fine?.0161:.0171))
      finger.rotation.set((1.5-i)*.025,0,-s*(fine?.144:.238))
      if(i===0&&fine){
        finger.updateMatrix()
        const tip=new T.Object3D()
        tip.name='食指远端 · 扶钗'
        // Pin the witness to an actual distal vertex of the cap.
        tip.position.fromBufferAttribute(g.getAttribute('position'),g.getAttribute('position').count-1)
          .applyMatrix4(finger.matrix)
        fingers.add(tip)
      }
    }
  }
}

/** The skinned sleeve and the rigid wrist facing share the whole stitch
 * row, including tessellation. Their normals may turn at the join but no
 * triangle can cut through the other when the elbow flexes. */
export const cuffSeam=(long:boolean)=>({
  end:long?-.204:-.183,tip:long?-.293:-.258,div:long?32:40,width:.050,depth:.054
})

/** Narrow linen inside a cloth cuff. The lip turns in towards the radius
 * bone, not straight through the arm. The inner skin, facing and bias trim
 * use the same radial sections: even looking down a sharply bent wrist
 * there is no line of sight into the hollow of the sleeve. */
export function boundCuff(parent:T.Object3D,fabric:T.Material[],skin:T.Material,side:number,
  long:boolean,{patch,mesh,loft,strip}:Atelier,travel=false){
  const [,lining,trim,mid]=fabric,tau=PI*2
  const {tip,end,div:sewn,width,depth:back}=cuffSeam(long),div=long?22:32
  if(!travel)loft(parent,skin,[[-.314,.01585,.018,.004],[-.307,.0173,.019,.004],[-.292,.0185,.02,.005],
    [-.272,.021,.0215,.005],[-.236,.023,.024,.003],[-.218,.022,.028]],20)
  // The blind inner facing runs inside the radius of the wrist. Avoid
  // coplanar stitching, especially in the crossed-hands salutation.
  loft(parent,lining,[[tip+.019,.002,.002,.004],[tip+.015,.018,.018,.004],
    [tip+.009,.023,.026,.003],[tip+.001,.028,.031,.001],[tip-.001,.031,.034],
    [tip+.002,.034,.037],[tip+.007,.035,.039]],div)
  loft(parent,trim,[[tip-.001,.0285,.0315],[tip-.003,.0315,.0345],
    [tip-.002,.035,.038],[tip+.001,.036,.04],[tip+.006,.036,.04]],div)
  const cuff=(t:number,v:number,depth=0)=>{
    const r=mix(.035,width,v)+.00082*sin(2*PI*v)+depth
    const y=mix(tip+.004,end,v)
    const turn=sin(t*2+.19)*sin(PI*v)*.001
    return V(r*sin(t),y+turn,-cos(t)*(r+back-width))
  }
  mesh(parent,patch(sewn,4,(u,v)=>cuff(tau*u,v),true),lining)
  const selvedge=(mat:T.Material,center:number,w:number,lean:number,d=.0014)=>{
    mesh(parent,patch(div,3,(u,v)=>cuff(tau*u,center+w*v+lean*sin(tau*u+.235*side),
      d+.00086*sin(PI*v)),true),mat)
  }
  selvedge(mid,.057,.116,.027)
  selvedge(trim,.238,.027,.028)
  selvedge(mid,.344,.213,.096)
  selvedge(trim,.581,.025,.096)
  if(!long){
    // The practitioner's wrap is secured with a flat double-loop knot.
    // Both loops follow the curvature of the raised textile.
    for(const s of [-1,1]){
      const points:number[][]=[]
      for(let j=0;j<=11;j++){
        const a=2*PI*j/11
        points.push(cuff(side*1.61+.172*sin(a)+s*.069*cos(a),
          .51+s*.123*(1-cos(a)),.0036+.0011*sin(a)).toArray())
      }
      strip(parent,trim,points,.0028,.0024,false,V(.25,0,.93*side))
    }
    for(const s of [-1,1]){
      const points=[0,1,2,3].map(j=>cuff(side*1.61+s*(.088*j+.039*sin(j*2.41)),
        .51-.088*j,.0035).toArray())
      strip(parent,mid,points,.0033,.0025,true,V(.3,1,0))
    }
  }
}

/** Single tapered filaments soften the brow from close range. */
export function silkBrow(face:T.Object3D,ink:T.Material,side:number,w:number,
    arch:number,pt:(x:number,y:number,depth:number)=>T.Vector3,{mesh,patch}:Atelier){
  for(let j=0;j<18;j++){
    const start=(j+.36*sin(2.71*j))/20
    mesh(face,patch(5,1,(u,v)=>{
      const k=min(1,start+.14*u)
      const x=side*w*(.0107+.045*k)
      const y=-.00086+side*.00049*(1-k)+k*(.00615+.00632*arch)
        +.00126*sin(PI*k)-.00235*smoothstep(k,.67,1)-.00026*cos(2.71*j)
      const lift=(.00027+.00327*sqrt(max(0,sin(PI*k))))*pow(u,.57)
      return pt(x,y+lift+.00057*v*(1-u*u),.00076)
    }),ink)
  }
}


