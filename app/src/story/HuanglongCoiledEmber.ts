import * as T from 'three'
import {Sculpt} from './HuanglongWitnessArt'

const {sin,cos,PI}=Math
const {smoothstep}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const mm=(x:number,y:number,z:number)=>V(x*.001,y*.001,z*.001)
const col=(tint:number)=>new T.Color(tint)

/** One indexed mesh like the old coil. The tail curls under the sash;
 * the rising turn crosses the back, not the attacking arm or the face.
 * Follow the upper-body joint, never the flight controls or VFX origin. */
export function coiledEmber(upper:T.Group){
 const m=new Sculpt()
 const coal=col(0x521b22),lacquer=col(0xaa281e),amber=col(0xf08837)
 const belly=col(0xf7b461),edge=col(0x4d1821),eye=col(0xffdf78)
 const path=[
  mm(-32,-344,166),mm(-67,-356,158),mm(-97,-333,140),mm(-111,-294,135),
  mm(-94,-251,138),mm(-29,-209,167),mm(88,-191,154),mm(164,-179,83),
  mm(193,-156,-17),mm(108,-137,-136),mm(-56,-103,-163),mm(-157,-74,-97),
  mm(-181,-41,14),mm(-120,-19,129),mm(15,3,164),mm(126,29,112),
  mm(160,36,22),mm(136,87,-116),mm(-4,237,-158),mm(-128,354,-146),
  mm(-149,497,-117),mm(-153,569,-3),mm(-126,503,129),mm(-25,451,163),
  mm(74,482,165),mm(177,567,114),mm(243,581,17),
  mm(267,639,-17),mm(256,688,31),mm(247,695,94),
 ]
 const curve=new T.CatmullRomCurve3(path)
 const normal=V(0,0,1),tangent=V(),wide=V(),origin=V()
 const rings=126
 m.surface(16,rings,(u,t)=>{
  if(!u){
   curve.getPoint(t,origin);curve.getTangent(t,tangent)
   wide.crossVectors(normal,tangent).normalize()
   normal.crossVectors(tangent,wide).normalize()
  }
  const a=PI*2*u,spiral=2*PI*t*17
  const spot=cos(spiral+1.64*cos(3*a+t*10))
  const r=(.001+.041*t**.59-.014*smoothstep(t,.82,.995))*(1+.04*spot)
  const p=origin.clone().addScaledVector(wide,r*cos(a)).addScaledVector(normal,r*sin(a))
  const light=cos(a*2+.61+t*12)
  const dye=coal.clone().lerp(lacquer,.6+.37*light).lerp(amber,.71*smoothstep(spot,.54,.94))
  const below=smoothstep(-wide.y*cos(a)-normal.y*sin(a),.49,.94)
  return [p,dye.lerp(belly,below*(.73+.15*cos(t*rings*PI)))]
 })
 // A flat, ridged head, separate jaw line and paired slit pupils.
 // The neck passes into the first two cross-sections.
 const skull=[
  [48,21,21,690],[72,33,32,696],[98,45,39,697],[123,54,39,694],
  [143,50,35,691],[160,43,30,688],[182,37,24,684],[201,32,22,682],
  [209,21,17,681],[212,0,0,680],
 ]
 m.surface(20,skull.length-1,(u,t)=>{
  const [z,w,h,y]=skull[Math.round(t*(skull.length-1))]
  const a=PI*2*u,q=cos(a)
  const colour=q<-.4?belly:q<-.28?edge:q<.13?amber:coal.clone().lerp(lacquer,.58+.34*cos(a*4))
  return [mm(247+w*sin(a),y+h*q,z),colour]
 },true)
 for(const side of [-1,1]){
  const P=(x:number,y:number,z:number)=>mm(247+x*side,y,z)
  const oval=(x:number,y:number,z:number,w:number,h:number,d:number,c:T.Color)=>m.oval(P(x,y,z),mm(w,h,d),c,10,6)
  oval(42,702,152,8,8,12,coal)
  oval(45,703,157,5.3,6.8,8.6,eye)
  oval(49,703,162,1.9,6.2,2.2,edge)
  oval(50,706,163,1.4,1.4,1.4,eye)
  oval(20,689,205,4,2.4,3.3,edge)
  m.cord([[.247+side*.045,.704,.10],[.247+side*.048,.713,.134],[.247+side*.034,.711,.16],
    [.247+side*.017,.704,.18]],[0,.007,.004,0],coal,amber,.8,6,9)
 }
 // One low-amplitude neck target. It tapers out below the raised
 // turn, leaving the fitted coils still when the head tests the air.
 const geometry=m.finish(),base=geometry.getAttribute('position'),tilt=base.clone()
 for(let i=0;i<base.count;i++){
  const weight=smoothstep(base.getY(i),.547,.68)*smoothstep(base.getX(i),.152,.202)
  tilt.setXYZ(i,base.getX(i)-.022*weight,base.getY(i)+.021*weight,base.getZ(i)+.026*weight)
 }
 geometry.morphAttributes.position=[tilt]
 const snake=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.59,metalness:.1}))
 snake.name='焰中蟒影'
 upper.add(snake)
 return snake
}
