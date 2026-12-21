import {MathUtils,type MeshStandardMaterial,Vector3} from 'three'

const {lerp,smoothstep}=MathUtils
const {abs,sin,cos,PI}=Math
const bell=(x:number,r:number)=>Math.exp(-((x/r)**2))

// The player's default blue-green traveling robe. Custom or narrative dyes
// still belong to the existing wardrobe. These IDs are not stored in saves.
export const riverDye=['#195266','#142c40','#c2dbe1','#648da0','#c0aa77']

// These five materials are merged by type across the shoulder, placket
// and riding panels. Re-dye in place: the merged meshes, sleeve embroidery
// and wardrobe light uniforms must all retain their original references.
export type RiverSeams=[MeshStandardMaterial,MeshStandardMaterial,MeshStandardMaterial,MeshStandardMaterial,MeshStandardMaterial]
const travelSeams=['#194459','#1b485b','#18364a','#85b0c4','#baa778']
export function dyeRiverSeams(seams:RiverSeams,folds:MeshStandardMaterial[],travel:boolean){
  if(travel){
    seams.forEach((m,i)=>m.color.set(travelSeams[i]))
    return
  }
  const [coat,liner,collar,mid,gold]=folds
  const [mantle,cap,panel,edge,cord]=seams
  mantle.color.copy(coat.color).lerp(liner.color,.31)
  cap.color.copy(coat.color).lerp(liner.color,.21)
  panel.color.copy(liner.color).lerp(coat.color,.12)
  edge.color.copy(mid.color).lerp(collar.color,.21)
  cord.color.copy(gold.color).lerp(collar.color,.085)
}

// One section per anatomical station. Metres from the same thorax socket:
//   height / half-breadth / sternum / spine. Smooth tangent interpolation
//   avoids stacking "taper" layers into an hourglass below the ribs.
const stations=[
  [.016,.166,.111,.107], // under the fold of the sash
  [.080,.164,.108,.100],
  [.115,.164,.107,.099],
  [.172,.167,.110,.104],
  [.238,.173,.119,.111],
  [.307,.181,.131,.119],
  [.358,.190,.133,.125],
  [.397,.195,.129,.126],
  [.425,.193,.120,.122],
  [.450,.188,.110,.114],
  [.471,.170,.104,.106],
  [.490,.136,.087,.089],
  [.510,.093,.070,.070]
]
function station(y:number,i:number){
  let k=0
  while(k<stations.length-2&&y>stations[k+1][0])k++
  const a=stations[Math.max(k-1,0)],b=stations[k],c=stations[k+1],d=stations[Math.min(k+2,stations.length-1)]
  const h=c[0]-b[0],t=MathUtils.clamp((y-b[0])/h,0,1)
  const v0=(c[i]-a[i])*h/(c[0]-a[0]),v1=(d[i]-b[i])*h/(d[0]-b[0])
  return lerp(b[i],c[i],t*t*(3-2*t))+t*(1-t)*((1-t)*v0-t*v1)
}
export function riverChest(y:number,a:number,width:number,depth:number){
  if(y>=.497)return {width,depth}
  const fade=smoothstep(y,.463,.497)
  const q=cos(a),spine=station(y,3),sternum=station(y,2)
  const rib=lerp(spine,sternum,.5+.5*q)
  const hollow=.0048*bell(y-.385,.061)*bell(sin(a),.21)
  const pec=.0045*bell(y-.334,.066)*bell(abs(sin(a))-.47,.26)
  return {width:lerp(station(y,1),width,fade),
          depth:lerp(rib+pec-hollow,depth,fade)}
}

// Uninterrupted fabric from the rounded sleeve head to the folded elbow;
// ease diminishes below the elbow, leaving the actual hand binding intact.
export function riverSleeve(y:number){
  return 1-.231*bell(y+.083,.107)-.254*bell(y+.285,.122)
          -.273*bell(y+.443,.084)
}

// Relax the actual sleeve cap before deriving the embroidered layer. The
// long edge now slopes continuously from the clavicle into the sleeve;
// narrowing a rigid pad alone left the upper arm sticking out underneath.
// Keep the elbow, wrist, sleeve binding and hand sockets exactly in place.
export function riverSleeveHead(p:Vector3,y:number,side:number){
  const inward=.019*bell(y+.048,.116)*smoothstep(y,-.208,-.146)
  p.x-=side*inward
  p.y-=.015*smoothstep(y,-.140,.051)
  return p
}
export function riverShoulder(p:Vector3,u:number,v:number,side:number){
  const roll=sin(PI*u)*sin(PI*v)
  p.x+=side*.0024*roll
  p.z-=.0011*roll*cos(PI*u)
  return p
}

// The leather follows the sole exactly at the ankle. Sink its hidden
// upper return inside the trouser so the knee has a single cloth surface
// even when it is visible on the open stride.
export const riverBoot:[number,number,number,number?][]=[
  [-.434,.041,.044],[-.390,.042,.047],[-.369,.040,.046],[-.338,.039,.045],
  [-.290,.042,.049,.002],[-.233,.050,.058,.006],[-.190,.054,.061,.009],
  [-.149,.056,.063,.008],[-.120,.055,.063,.007],[-.088,.052,.059],
  [-.03,.051,.059],[.048,.046,.051]
]
export const riverBreech:[number,number,number,number?][]=[
  [-.143,.060,.064,.007],[-.130,.064,.070,.006],[-.104,.067,.074,.004],
  [-.061,.069,.076],[-.012,.067,.074],[.021,.064,.070],[.043,.051,.055],[.054,.027,.031]
]

// Foot rings: height, toe, heel, half width. Keep Footwork's grounded
// toe and heel probes (and the 67 mm ankle) intact. Only the thin outsole
// spans that envelope; the heel cup and toe box turn in above it. A wider
// ball and a medial hollow replace the uniform oval at the instep.
const outsole=[
  [-.067,-.184,.090,.044],[-.063,-.184,.089,.046],
  [-.058,-.183,.087,.046],[-.054,-.180,.084,.045]
]
const upper=[
  [-.058,-.179,.082,.044],[-.046,-.178,.079,.0445],
  [-.036,-.172,.077,.044],[-.029,-.153,.074,.043],
  [-.019,-.119,.068,.042],[.002,-.087,.060,.041],
  [.022,-.067,.056,.040],[.044,-.054,.052,.0395],
  [.060,-.048,.048,.038],[.070,-.041,.042,.035]
]
export function riverFoot(u:number,v:number,s:number,sole:boolean){
  const rings=sole?outsole:upper
  const [h,toe,heel,breadth]=rings[Math.round(v*(rings.length-1))]
  const angle=2*PI*u,q=cos(angle),l=sin(angle)
  const full=sole?1:1-smoothstep(h,-.039,.022)
  const ball=.013*bell(q-.48,.41)
  const arch=(.003-.002*s*l)*bell(q+.18,.29)
  const width=breadth+full*(ball-arch-.003*bell(q+.58,.3))
  const x=l*width-s*.0032*full*(1-q*q)*smoothstep(q,.03,.7)
  // Keep the sole flat. Cant the leather across the instep, never across
  // the support surface; the small crease follows the turn into the shin.
  const fold=sole?0:bell(h-.022,.027)*(.0031*sin(2*angle+.83*s)+.0017*l)
  return new Vector3(x,h+fold,lerp(heel,toe,.5+.5*q))
}

// A wrap rather than two identical knee-length tubes. The leading edge
// rides high across the forward knee, then both halves rake backward to
// the long split. The upper gussets lie under the wider sash, not beside it.
export function riverSkirt(u:number,v:number,s:number){
  const lead=bell(u-.036,.22),back=smoothstep(u,.38,.81)
  const hem=-.456+.037*lead-.103*back-.03*sin(PI*u)+.027*s*lead
  const freed=1-smoothstep(v,.44,.92)
  const ripple=.0051*sin(22*u+1.2*v+.41*s)+.0034*sin(41*u-.7*v)
  const radius=.106+.013*(1-v)+ripple*(.32+.68*freed)
  const opening=bell(u,.128)*(.045-.008*s)*(1-smoothstep(v,.119,.695))
  return {hem:hem+.013*sin(PI*3*u+.48*s),radius,opening}
}
