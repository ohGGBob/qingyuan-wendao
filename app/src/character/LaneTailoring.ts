import * as T from 'three'
import type {PortraitRole} from './PortraitPerformance'
import type {Atelier} from './DockTailoring'

type LaneRole='blueGuest'|'ochreGuest'|'huntRider'
export function isLaneRole(role?:PortraitRole):role is LaneRole{
  return role==='blueGuest'||role==='ochreGuest'||role==='huntRider'
}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {PI,sin,cos,pow}=Math,tau=2*PI
const {lerp:mix,smoothstep:smooth}=T.MathUtils

/** Cut the facings onto the same cloth surface as the inner shirt. Woven
 * borders, loops and disks share the shirt's dyes; none needs a texture. */
export function laneCoat(role:LaneRole,chest:T.Object3D,fabric:T.Material[],
  surface:(a:number,y:number,pad:number)=>T.Vector3,{patch,mesh,strip,join}:Atelier){
  const [outer,dark,linen,edge,brass]=fabric
  const g=new T.Group();chest.add(g)
  if(role==='blueGuest'){
    g.name='靛缎 · 云肩'
    // A short over-robe lifts away from the inner layer towards the shoulder.
    // Two parallel pale borders and a small, non-heraldic folded reed pattern.
    for(const s of [-1,1]){
      const panel=(u:number,v:number,pad=0)=>{
        const seam=.193+.412*v+.331*smooth(v,.58,1)+.062*pow(1-v,3)
        const a=s*mix(seam,PI,u)
        const y=mix(.059+.04*pow(cos(a),2),.499+.013*cos(a),v)
        return surface(a,y,.019+.003*cos(9*a+.9*v)*(1-v)+.003*sin(PI*u)+pad-.041*smooth(.242,.393,u)*(1-smooth(.419,.621,u)))
      }
      mesh(g,patch(44,33,panel),dark)
      mesh(g,patch(44,2,(u,v)=>panel(u,.041*v,.002)),edge)
      mesh(g,patch(7,33,(u,v)=>panel(.129*u,v,.0023+.0013*sin(PI*u))),outer)
      mesh(g,patch(3,33,(u,v)=>panel(.031*u,v,.0045)),edge)
      mesh(g,patch(2,33,(u,v)=>panel(.036+.008*u,v,.0044)),linen)
      mesh(g,patch(3,33,(u,v)=>panel(.122+.038*u,v,.0031)),edge)
      for(const d of [-1,1]){
        for(let k=0;k<3;k++){
          mesh(g,patch(3,13,(u,v)=>{
            const t=.48-.032*k+.023*sin(PI*v)
            return panel(.068+.048*v+.011*(u-.5)*sin(PI*v),t+d*.026*v,.0069)
          }),edge)
        }
      }
      const knot=surface(s*.297,.206,.025)
      const ring=mesh(g,new T.TorusGeometry(.009,.0023,6,16),brass)
      ring.position.copy(knot);ring.rotation.y=-.233*s
      strip(g,linen,[[s*.005,.201,-.158],[s*.032,.209,-.159],[knot.x,knot.y,knot.z-.004]],.0028,.001,false,V(0,1))
    }
    mesh(g,new T.OctahedronGeometry(.0114,1),brass,0,.202,-.161)
    strip(g,edge,[[.001,.197,-.16],[.005,.158,-.161],[-.003,.116,-.147],[.004,.097,-.138]],.009,.0034,true)
  }else if(role==='ochreGuest'){
    g.name='栀子黄 · 斜襟'
    // Ochre, closed to the side. The tall rolled facing catches top light.
    const lapel=(u:number,v:number,pad=0)=>{
      const a=mix(.927,-.526,v)+(.28+.12*sin(PI*v))*(u-.5)-.25*sin(PI*v)
      const y=mix(.074,.466,v)+.021*(.5-u)
      return surface(a,y,.023+.0025*sin(PI*u)+.0013*sin(19*u+v)+pad)
    }
    mesh(g,patch(18,46,lapel),edge)
    for(const s of [0,1]){
      mesh(g,patch(3,46,(u,v)=>lapel(s?.863+.137*u:.137*u,v,.002)),dark)
      mesh(g,patch(2,46,(u,v)=>lapel(s?.797+.035*u:.173+.035*u,v,.0027)),linen)
    }
    for(let j=0;j<3;j++){
      const v=.146+.21*j
      const loop=mesh(g,new T.TorusGeometry(.009,.0021,5,13),brass)
      loop.position.copy(lapel(.512,v,.0061));loop.rotation.y=-.72+.35*j
      const bar=mesh(g,new T.CylinderGeometry(.0034,.0028,.031,9),dark)
      bar.position.copy(lapel(.519,v,.007));bar.rotation.set(0,-.72+.35*j,-.957)
    }
    const wrap=(u:number,v:number,pad=0)=>{
      const a=tau*u
      const drift=.019*sin(a+.44)+.006*sin(3*a+v)
      const p=.0046*cos(7*a+1.2*v)*sin(PI*v)+.0033*sin(21*v+sin(4*a))
      const y=mix(.457-.039*cos(a)+drift,.537-.01*cos(a)+.003*sin(a),v)
      return surface(a,y,.038+.006*sin(PI*v)+p+pad-.020*smooth(.72,1,v))
    }
    mesh(g,patch(82,22,wrap,true),dark)
    mesh(g,patch(82,4,(u,v)=>wrap(u,.152*v,.0018),true),edge)
    mesh(g,patch(82,2,(u,v)=>wrap(u,.174+.031*v,.0022),true),linen)
    mesh(g,patch(82,3,(u,v)=>wrap(u,.947+.053*v,.0018),true),outer)
    mesh(g,patch(82,6,(u,v)=>wrap(u,.46+.022*v+.129*sin(2*PI*u),.0032),true),edge)
    mesh(g,patch(82,8,(u,v)=>{
      const hem=wrap(u,1)
      return hem.lerp(V(.059*sin(tau*u),.521,-.058*cos(tau*u)),v)
    },true),edge)
  }else{
    g.name='缃边紫氅 · 双绦'
    // A mantle that remains on the shoulders when its hood drops. The opening
    // is longer on the back, very short at the front, so elbows stay clear.
    const mantle=(u:number,v:number,pad=0)=>{
      const slit=.282+.621*pow(1-v,1.32)
      const a=mix(slit,tau-slit,u),side=sin(a),z=cos(a)
      const back=pow((1-z)*.5,1.25)
      const shoulder=smooth(v,.42,1)
      const pleat=(.007*sin(13*a+.48*v)+.0043*cos(21*a-1.42*v)+.003*sin(7*a+.33))*(1-.73*shoulder)
      const y=mix(.373-.514*back+.018*sin(4*a+.811)+.007*sin(11*a),.57-.025*z,v)
      const r=.317-.207*shoulder-.026*v+pleat+pad
      const d=.183-.093*shoulder+.021*back*(1-v)+pleat+pad
      return V(side*r,y,-d*z)
    }
    mesh(g,patch(98,24,mantle),edge)
    mesh(g,patch(98,3,(u,v)=>mantle(u,.041*v,.003)),dark)
    mesh(g,patch(98,2,(u,v)=>mantle(u,.055+.009*v,.002)),brass)
    for(const s of [1,-1]){
      mesh(g,patch(4,24,(u,v)=>mantle(s>0?.027*u:1-.027*u,v,.0028)),dark)
      mesh(g,patch(2,24,(u,v)=>mantle(s>0?.014+.004*u:1-.014-.004*u,v,.004)),brass)
      // A small double loop, drawn with a proper width even in side view.
      const k=mesh(g,new T.TorusGeometry(.012,.0032,7,18),brass,.018*s,.443,-.157)
      k.scale.set(1.46,.71,.91);k.rotation.z=.39*s
      strip(g,dark,[[s*.136,.465,-.149],[s*.078,.451,-.156],[s*.013,.442,-.157],
        [s*.028,.391,-.161],[s*.035,.358+s*.029,-.154],[s*.017,.277+s*.018,-.148]],.006,.0025,true)
    }
    mesh(g,new T.OctahedronGeometry(.0105,1),linen,0,.442,-.158)
    // Low, folded hood behind the neck, visible from the horse's side.
    const cowl=(u:number,v:number,pad=0)=>{
      const a=mix(.729+.741*(1-v),tau-.729-.741*(1-v),u)
      const f=.0045*sin(14*v+1.77*sin(3*a))+.004*sin(7*a+v)
      const r=.132+.036*sin(PI*v)-.038*v+f+pad
      const fold=smooth(.15,.76,cos(a))
      return V(sin(a)*r,.43+.153*v-.035*cos(a)-.045*fold+.009*sin(2*a+v),
        -cos(a)*(.13+.036*sin(PI*v)-.035*v+f+pad)+.02)
    }
    mesh(g,patch(69,18,cowl),edge)
    mesh(g,patch(69,3,(u,v)=>cowl(u,.078*v,.0025)),dark)
    mesh(g,patch(69,2,(u,v)=>cowl(u,.089+.017*v,.0029)),brass)
  }
  join(g)
}

type Row=[height:number,radius:number,front:number,back:number,opening:number]
const hoodPattern:Row[]=[
  [-.212,.154,.116,.139,.43],[-.157,.134,.139,.144,.434],[-.085,.128,.174,.145,.466],
  [-.047,.12,.209,.143,.405],[-.012,.119,.214,.14,.226],[.005,.112,.214,.132,.014],
  [.054,.11,.19,.127,.004],[.086,.104,.162,.122,.001],[.118,.089,.12,.115,0],
  [.153,.065,.071,.092,0],[.168,.036,.021,.066,0],[.171,.001,-.021,.024,0]
]
const seams=hoodPattern.map(row=>new T.Vector3(row[0],row[1],row[2]))
const crown=new T.CatmullRomCurve3(seams,false,'catmullrom',.43)
const lining=new T.CatmullRomCurve3(hoodPattern.map(r=>V(r[3],r[4],0)),false,'catmullrom',.41)

/** Head-local ties and raised riding hood. The wet edge of the opening is
 * returned into the hood rather than ending at a zero-thickness rim. */
export function laneHeadwear(role:LaneRole,hair:T.Object3D,pony:T.Object3D,w:number,
    fabric:T.Material[],ink:T.Material,{patch,mesh,strip,loft,join}:Atelier){
  const [robe,dark,linen,edge,brass]=fabric
  if(role==='blueGuest'){
    const g=new T.Group();pony.add(g);g.name='双折 · 靛色束发'
    loft(g,dark,[[.005,.055,.052],[.036,.057,.059],[.062,.061,.059],[.071,.058,.056],[.078,.047,.048],[.081,.01,.002]],30,.006)
    loft(g,edge,[[.026,.059,.061],[.04,.059,.062],[.044,.057,.061]],26)
    loft(g,linen,[[.03,.06,.062],[.034,.06,.063]],26)
    const stone=mesh(g,new T.OctahedronGeometry(.013,1),edge,0,.043,-.063)
    stone.scale.set(.77,1.18,.45)
    for(const s of [1,-1]){
      strip(g,robe,[[.014*s,.03,.04],[.035*s,.035,.039],[.041*s,.014,.062],
        [.051*s,-.061,.10],[.044*s,-.217+.027*s,.115],[.054*s,-.291+.042*s,.092]],.016,.0019,true)
    }
    join(g)
    return
  }
  if(role==='ochreGuest'){
    const g=new T.Group();hair.add(g);g.name='裹额 · 缃色细边'
    const band=(u:number,v:number,pad=0)=>{
      const a=tau*u
      const n=.0031*sin(13*a+v)+.0023*sin(5*a+2.1*v)
      return V(sin(a)*(.094*w+n+pad),.005+.03*cos(a)+.035*v+.005*sin(2*a+v),
        .007-cos(a)*(.123+n+pad))
    }
    mesh(g,patch(58,8,band,true),dark)
    mesh(g,patch(58,3,(u,v)=>band(u,.127+.113*v,.0018),true),edge)
    mesh(g,patch(58,2,(u,v)=>band(u,.78+.052*v,.0018),true),brass)
    for(const s of [-1,1])strip(g,dark,[[.069,.035,.069],[.089,.032,.096],
      [.078,-.025,.136],[.092+.021*s,-.107+.01*s,.134],[.079+.028*s,-.151+.018*s,.133]],.014,.003,true)
    join(g)
    return
  }
  const raised=new T.Group();raised.name='紫氅 · 兜帽';hair.add(raised)
  const hood=(u:number,v:number,pad=0)=>{
    const {x:y,y:size,z:front}=crown.getPoint(v)
    const {x:back,y:opening}=lining.getPoint(v)
    const slit=v>.494?0:Math.max(0,opening)*(1-smooth(.406,.494,v))
    const a=mix(slit,tau-slit,u),z=cos(a)
    const n=(.0036*sin(12*a+1.62*v)+.0025*cos(19*a-2*v))*(1-smooth(v,.49,1))
    const depth=.5*(back-front)-(.5*(back+front)+n+pad)*z
    return V(sin(a)*(size+n+pad),y+.0036*sin(5*a+.719*v)*(1-v),depth)
  }
  mesh(raised,patch(88,44,hood),edge)
  for(const s of [1,-1]){
    const rim=(u:number,v:number,pad=0)=>hood(s>0?u:1-u,v*.453,pad)
    mesh(raised,patch(6,36,(u,v)=>rim(.032*u,v,.0017)),dark)
    mesh(raised,patch(3,36,(u,v)=>rim(.020+.004*u,v,.0029)),brass)
    mesh(raised,patch(3,36,(u,v)=>rim(.004*u,v,-.006*(1-u))),dark)
    mesh(raised,patch(7,36,(u,v)=>rim(.062*u,v,-.0058)),dark)
    // Loose sections are tucked behind the hood before the first approach.
    strip(hair,ink,[[s*.036,.113,.039],[s*.073,.058,-.032],[s*.078,-.031,-.045],
      [s*.078,-.099,-.061],[s*.092,-.163,-.103],[s*.107,-.21+.027*s,-.12]],.0093,.0066,true)
  }
  mesh(raised,patch(3,26,(u,v)=>hood(.006*(u-.5),.455+.544*v,.0011)),edge)
  join(raised)
  const bow=new T.Group();pony.add(bow);bow.name='回环 · 结发'
  for(const s of [-1,1]){
    const loop=mesh(bow,new T.TorusGeometry(.034,.013,7,23),ink,.034*s,.029,.03)
    loop.scale.set(.57,1.08,.87);loop.rotation.z=-1.02*s
    const clasp=mesh(bow,new T.TorusGeometry(.015,.002,6,17),brass,.046*s,.029,-.021)
    clasp.scale.set(1.32,.82,.69);clasp.rotation.z=.39*s
    if(s===1){
      for(let j=0;j<5;j++){
        const a=tau*j/5
        const petal=mesh(bow,new T.OctahedronGeometry(.0094,1),linen,s*.04+.012*sin(a),.022+.012*cos(a),-.039)
        petal.scale.set(.6,1,.39);petal.rotation.z=-a
      }
      mesh(bow,new T.OctahedronGeometry(.006,1),brass,s*.04,.022,-.042)
    }
    strip(bow,robe,[[.018*s,.038,.037],[.06*s,.054,.062],[.064*s,-.018,.096],
      [.077*s,-.097,.113],[.070*s,-.179,.13],[.088*s,-.276+.063*s,.137]],.01,.0023,true)
  }
  join(bow)
  return raised
}

