import * as T from 'three'
import {Sculpt} from './HuanglongWitnessArt'

const {sin,cos,PI,abs}=Math
const {lerp}=T.MathUtils
const turn=PI*2
const mm=(x:number,y:number,z:number)=>new T.Vector3(.001*x,.001*y,.001*z)
const hue=(hex:number)=>new T.Color(hex)
const jade=hue(0x307265),pine=hue(0x16483f),moon=hue(0xb4d4bf),leaf=hue(0x659e83)
const deep=hue(0x173e3d),gold=hue(0xdab16c),metal=hue(0x8d703e),silk=hue(0xddded1)
const sea=hue(0x358f8f),glint=hue(0x98ddd1)
const knot=(p:T.Vector3):[number,number,number]=>[p.x,p.y,p.z]
type Row=[y:number,xRadius:number,zRadius:number,colour:T.Color,x?:number,z?:number]

function roll(m:Sculpt,rows:Row[],n:number,pleat=0){
 m.surface(n,rows.length-1,(u,t)=>{
  const a=u*turn,[y,w,d,c,x=0,z=0]=rows[Math.round(t*(rows.length-1))]
  const q=pleat*(sin(6*a+.017*y)+.38*cos(10*a-.026*y))
  return [mm(x+w*sin(a)*(1+q),y,z+d*cos(a)*(1+q)),c.clone().multiplyScalar(1+2*q)]
 })
}

function jewel(m:Sculpt,x:number,y:number,z:number,r:number,vertical=1){
 for(const [scale,push,dye] of [[1,0,metal],[.87,.15,gold],[.69,.24,deep],[.52,.36,sea]] as const){
  m.oval(mm(x,y,z+push*r),mm(r*scale,r*vertical*scale,r*.18),dye,10,5)
 }
 m.oval(mm(x-r*.14,y+r*.22,z+r*.518),mm(r*.126,r*.155,r*.057),glint,6,4)
}

/** One double collar follows the same fitted chest as the shoulder
 * yoke. Every part remains in the actor's opaque vertex-colour batch. */
export function leTunic(skin:T.Color,compact:boolean){
 const m=new Sculpt()
 const sizes=[
  [23,126,102],[77,125,103],[120,124,99],[165,121,99],[213,128,108],
  [257,137,119],[303,145,125],[341,158,126],[387,166,121],[424,177,111],
  [454,188,99],[472,179,94],[485,152,87],[496,111,73],[504,83,65],[515,62,55],[523,53,52],
 ]
 const surface=(a:number,y:number,float=0)=>{
  let j=0
  while(j<sizes.length-2&&y>sizes[j+1][0])j++
  const [h,w,d]=sizes[j],[H,W,D]=sizes[j+1],f=(y-h)/(H-h)
  const q=(3.2-.0053*y)*(sin(8*a+y*.022)+.43*cos(13*a-y*.033))
  return mm(sin(a)*(lerp(w,W,f)+q+float),y-19*T.MathUtils.smootherstep(y,449,522),cos(a)*(lerp(d,D,f)+q+float))
 }
 m.surface(compact?28:40,sizes.length-1,(u,t)=>{
  const a=u*turn,y=sizes[Math.round(t*(sizes.length-1))][0]
  const dye=jade.clone().lerp(leaf,.21+.35*sin(PI*t)+.063*sin(6*a+y*.017))
    .multiplyScalar(.80+.19*sin(PI*t)+.055*cos(8*a+.022*y))
  return [surface(a,y),dye]
 })
 m.oval(mm(0,542,1),mm(44,103,42),skin.clone().multiplyScalar(.87),18,10)
 // A pale facing stays visible between the two green crossovers.
 m.surface(15,21,(u,t)=>{
  const y=323+192*t,a=(2*u-1)*t*(.81+.39*t)
  return [surface(a,y,4),moon.clone().lerp(silk,.29+.45*t-.18*abs(2*u-1))]
 })
 m.surface(4,18,(u,t)=>{
  const y=402+114*t,a=-.442+1.032*t-.05*sin(PI*t)+.12*u
  return [surface(a,y,5.54+1.89*T.MathUtils.smootherstep(t,.12,.34)),[leaf,pine,leaf,silk,moon][Math.round(4*u)]]
 })
 for(const sign of [-1,1]){
  const fore=sign>0
  const ys=fore?[85,105,122,143,169,197,222,248,274,296,313]:[319]
  ys.push(331,346,362,381,402,422,439,453,467,478,488,498,507,515,521)
  const x=[-1,-.94,-.77,-.72,-.63,-.46,-.14,.19,.48,.66,.71,.81,.86,.94,1]
  const trim=[deep,metal,gold,moon,pine,pine,jade,leaf,jade,pine,deep,metal,gold,moon,deep]
  m.surface(x.length-1,ys.length-1,(u,t)=>{
   const j=Math.round(u*(x.length-1)),y=ys[Math.round(t*(ys.length-1))]
   const b=(y-320)/202
   const a=sign*b*(b>0?.76+.47*b**3:.88-.105*b)+x[j]*(.152+.063*b*b)
   const lift=(fore?11.5:7.6)+1.5*sin(PI*u)
   return [surface(a,y,lift),trim[fore?j:x.length-1-j]]
  })
  // A high collar folds back into a scalloped shoulder rail.
  const hem=[0,.03,.075,.13,.24,.51,.77,.92,.96,1]
  m.surface(compact?18:25,hem.length-1,(u,t)=>{
   const a=sign*(1.04+2.11*u)
   const j=Math.round(t*(hem.length-1))
   const y=lerp(401-40*sin(PI*u)-37*u,505,hem[j])
   const c=[pine,metal,gold,moon,leaf,jade,jade,pine,metal,moon][j]
   const edge=T.MathUtils.smootherstep(u,0,.09)
   return [surface(a,y,(7.8+2.2*sin(PI*t))*edge-2),c]
  },sign<0)
 }
 roll(m,[[492,73,62,pine],[495,72,62,gold],[497,72,62,jade],[507,59,55,pine],
  [510,57,55,moon],[513,56,55,gold],[516,41,43,silk]],26)
 // A hand-embroidered fan on the upper left lapel. The small and
 // large leaves follow the curved fabric, with no decal draw calls.
 for(const [start,end,y,h,bend] of [
  [-.59,-.72,376,45,.021],[-.59,-.92,375,24,-.007],[-.59,-.44,375,32,.013],
  [-.56,-.38,376,9,.05],[-.63,-.88,372,-6,-.012],[-.64,-.80,371,-31,-.026]
 ]){
  m.surface(3,8,(u,t)=>{
   const arc=sin(t*PI),a=lerp(start,end,t)+arc*(bend+(u-.5)*.051)
   const tone=[pine,gold,moon,leaf][Math.round(u*3)].clone().lerp(jade,.18+.41*t)
   return [surface(a,y+h*t+arc*(u-.5)*(end<start?7:-7),4.7+arc),tone]
  },h<0)
 }
 // A slim clasp sits on the underfold away from the flame's path.
 const clasp=surface(-.61,374,11)
 jewel(m,clasp.x*1000,374,clasp.z*1000,13,1.15)
 const pin=[[-.091,.371,clasp.z],[-.09,.354,clasp.z+.012],[-.091,.339,clasp.z+.016]] as const
 m.cord(pin.map(([x,y,z])=>[x,y,z]),[.0014,.0017,.0012],gold,moon,1,6,6)
 m.oval(new T.Vector3(...pin[2]),mm(4,9,4),glint,7,5)
 roll(m,[[0,126,102,deep],[7,134,112,pine],[13,136,113,gold],[16,136,113,metal],[22,135,112,pine],
  [40,134,111,jade],[47,132,110,leaf],[52,133,111,pine],[74,134,111,deep],
  [80,136,113,gold],[85,136,113,moon],[91,129,106,deep]],32)
 jewel(m,0,48,113,30,.88)
 return m.finish()
}

export function leShoulder(side:number,compact:boolean){
 const m=new Sculpt()
 // One continuous surface, not shells over a cone. The satin yoke and
 // both narrow stitch lines share all their edge vertices, even when
 // the arm swings past the camera or folds for the rider's salute.
 const palette=[deep,pine,jade,pine,metal,jade,jade,jade,jade,jade,jade,jade,
   pine,metal,gold,moon,pine,pine,jade,jade,pine,metal,gold,moon,leaf,jade,jade,jade,leaf,jade,pine]
 m.surface(compact?22:32,palette.length-1,(u,t)=>{
  const a=u*turn,rise=.5+.5*side*sin(a),j=Math.round(t*(palette.length-1))
  const h=-79-64*rise**2.31+4.5*sin(3*a),k=h+28+10*rise
  // [height, lateral radius, forward radius, inward sweep, fold]
  const row=[
   [-331,0,0,0,0],[-306,49,50,0,0],[-279,60,60,0,.64],
   [-278,68,69,0,.84],[-276,68,69,0,.88],[-274,68,69,0,.91],
   [-250,65,66,0,.99],[-224,61,63,0,1],[-180,59,62,0,.87],
   [h-20,57,61,2,.49],[h-9,58,61,3,.42],[h-2,59,62,3,.32],
   [h,66,68,4,.33],[h+2,68,69,4,.31],[h+4,68,69,4,.30],
   [h+6,68,69,4,.28],[h+8,67,69,4,.28],[h+13,66,68,4,.26],
   [k-9,64,66,6,.42],[k-3,63,66,7,.43],
   [k,67,70,8,.62],[k+2,69,71,8,.61],[k+4,69,71,8,.57],
   [k+6,69,71,8,.52],[k+9,68,70,8,.51],[k+14,67,69,8,.50],
   [-26-6*rise,63,64,13,.34],[-8-14*rise,58,59,15,.19],
   [9-15*rise,43,42,25,.08],[16-10*rise,31,25,40,.03],[19,0,0,56,0],
  ][j]
  const [y,w,d,inset,fold]=row
  const f=fold*(3.4*sin(7*a+y*.011)+1.6*cos(4*a-y*.014))
  const dye=palette[j].clone().multiplyScalar(1+.031*f)
  return [mm(-side*inset+sin(a)*(w+f),y,cos(a)*(d+f)),dye]
 })
 return m.finish()
}

export function leSleeve(compact:boolean){
 const m=new Sculpt()
 // The inner brocade sits deep inside the flare. The palm skin connects
 // to this lining, not to the bell's lower gold rim.
 roll(m,[[-184,0,0,deep,0,12],[-186,30,36,deep,0,12],[-204,34,39,pine,0,12],[-204,44,51,moon,0,11],[-193,45,51,silk,0,10],
  [-187,45,51,gold,0,9],[-174,49,52,moon,0,6],[-157,54,56,pine],
  [-158,83,75,deep],[-164,89,82,pine],[-162,91,84,metal],[-157,91,84,gold],
  [-154,91,84,moon],[-149,90,83,pine],[-133,88,80,jade],[-126,87,79,deep],
  [-121,86,77,gold],[-117,85,77,moon],[-111,84,76,leaf],
  [-75,75,69,jade],[-39,67,63,jade],[-20,60,59,jade],[9,55,54,jade],[32,48,48,jade],[51,0,0,pine]
 ],compact?18:26,.023)
 return m.finish()
}

/** In the saddle, the left knee sits above the belt and the other knee
 * folds over to the flank. Use the same seams around a draped section
 * (in millimetres), not the standing skirt squashed through both legs.
 * The final hem correction still uses the actual full / compact beast. */
function seated(a:number,t:number,lift:number){
 const q=1-t,fold=T.MathUtils.smootherstep(q,0,.37)
 const center=T.MathUtils.smootherstep(q,0,.34)
 const drift=T.MathUtils.smootherstep(q,.21,.85)
 const x=132+174*center+20*drift+lift
 const z=112+173*center+19*drift+lift
 const cross=(n:number)=>Math.sign(n)*Math.abs(n)**(1-.22*center)
 const p=sin(a),r=cos(a)
 const wave=fold*(sin(a*9+q*1.34)+.38*cos(14*a-q*.58))
 const X=145*center+42*drift+cross(p)*(x+7*wave+17*drift*Math.max(0,p))
 const Z=133*center+3*drift+cross(r)*(z+8*wave)
 const bow=Math.max(0,Math.min(1,(Z+22)/320))
 const gain=Math.exp(-.5*((X-18)/154)**2)
 const knee=bow*(25+70*gain)+15*Math.max(0,p)
 const pleat=Math.max(0,(q-.284)/.716)**1.4
 const crest=892+knee-68*(1-bow)+7*wave
 const hem=670+Z*.186-X*.131+18*wave+14*sin(3*a)-19*(1-r)
 const Y=lerp(lerp(915,crest,T.MathUtils.smootherstep(q,0,.245)),hem,pleat)+
    lift*.83*(1-drift)
 return mm(X,Y,Z)
}

export function leSkirt(compact:boolean,rider=false){
 const m=new Sculpt(),n=compact?28:42
 const shape=(a:number,t:number,lift:number)=>{
  if(rider)return seated(a,t,lift)
  const flare=(1-t)**2,wave=sin(8*a+1.17*t)+.34*cos(13*a-1.83*t)
  const f=(1-.69*t)*7*wave+lift
  const w=lerp(239,164,t)-40*t**10+f
  const d=lerp(162,133,t)-30*t**8+f
  return mm(w*sin(a)+flare*13,lerp(107,932,t)+flare*(13*sin(3*a)+19*cos(a)),d*cos(a)-39*flare)
 }
 const rows=[0,.019,.025,.042,.14,.28,.43,.58,.72,.83,.90,.95,1]
 m.surface(n,rows.length-1,(u,t)=>{
  const j=Math.round(t*(rows.length-1)),a=u*turn
  return [shape(a,rows[j],0),j===1?gold:j===2?moon:deep.clone().lerp(pine,.43+.38*cos(8*a+t))]
 })
 for(const side of [-1,1]){
  const rim=[0,.024,.046,.073,.12,.19,.26,.34,.43,.52,.61,.69,.76,.83,.89,.94,.97,1]
  m.surface(rim.length-1,compact?11:17,(u,t)=>{
   const j=Math.round(u*(rim.length-1)),a=rim[j]
   const base=.04+.07*sin(PI*a)+.035*side
   const v=lerp(base,.996,t)
   const q=side*lerp(.14+.42*(1-v)**1.2,PI-.04,a)
   const c=jade.clone().lerp(leaf,.34+.16*side+.18*cos(q*8-v))
   return [shape(q,v,9+1.5*sin(PI*u)),j===1||t===0?gold:j===2?moon:j<4||j>15?pine:c]
  },side<0)
 }
 m.surface(8,13,(u,t)=>{
  const a=u-.5,v=lerp(.25+.13*abs(a),.98,t)
  const q=.21*(1-t)+a*.235
  return [shape(q,v,17),abs(a)>.45?gold:abs(a)>.3?pine:moon]
 })
 return m.finish()
}

/** Metal and pale stone hairpin. The knot still belongs to the head,
 * so the pendant turns and dips with the speaking actor. */
export function lePin(){
 const m=new Sculpt()
 const gem=mm(-86,146,25)
 m.cord([knot(mm(-115,161,24)),knot(gem),knot(mm(-22,150,-10)),knot(mm(95,132,-46))],
  [.001,.004,.003,.001],gold,metal,1,8,12)
 for(let i=0;i<5;i++){
  const a=i*turn/5
  const p=gem.clone().add(mm(11*sin(a),11*cos(a),2))
  m.oval(p,mm(7,7,4),i%2?gold:moon,8,5)
 }
 m.oval(gem.clone().add(mm(0,0,7)),mm(7,7,5),sea,9,5)
 for(const side of [-1,1]){
  m.cord([knot(mm(side*76,137,-40)),knot(mm(side*55,162,-21)),knot(mm(0,178,-3))],
   [.002,.0036,.0028],metal,gold,1,7,10)
  m.cord([knot(mm(0,162,-7)),knot(mm(side*22,185,-5)),knot(mm(side*38,210,-27))],
   [.003,.005,.0005],gold,moon,1,7,12)
 }
 jewel(m,0,180,-5,9,1.5)
 for(const side of [-1,1]){
  const x=side*105,len=side<0?62:47
  m.cord([knot(mm(side*98,-10,1)),knot(mm(x,-18,9)),knot(mm(x,-len,14))],[.0024,.002,.0014],metal,gold,1,6,8)
  m.oval(mm(x,-len+9,14),mm(4,5,4),gold,8,5)
  m.oval(mm(x,-len,14),mm(5,9,5),glint,8,5)
 }
 return m.finish()
}

/** A pointed cloth slipper with a slightly raised toe. Reuses the
 * ankle, sole plane and existing one-mesh foot articulation. */
export function leShoe(compact:boolean){
 const m=new Sculpt(),sole=hue(0x273033)
 const rows:Row[]=[
  [-58,0,0,sole,0,41],[-58,42,103,sole,0,41],[-54,45,108,sole,0,41],
  [-47,46,110,metal,0,41],[-44,47,111,gold,0,41],[-41,47,111,pine,0,41],
  [-19,46,107,deep,0,40],[-9,44,96,jade,0,34],[-6,43,89,pine,0,33],
  [8,40,58,deep,0,5],[26,39,42,pine],[60,40,41,pine],[63,42,43,metal],
  [69,41,43,gold],[73,39,41,leaf],[86,36,37,deep],[86,0,0,deep]
 ]
 m.surface(compact?14:20,rows.length-1,(u,t)=>{
  const a=u*turn,[y,w,d,c,,z=0]=rows[Math.round(t*(rows.length-1))]
  const tip=Math.max(cos(a),0)**6*(1-Math.min(1,Math.max(0,(y+9)/17)))
  return [mm(w*sin(a),y+15*tip,z+d*cos(a)),c]
 })
 for(const s of [-1,1]){
  m.cord([knot(mm(0,8,126)),knot(mm(s*21,0,109)),knot(mm(s*34,-4,82)),knot(mm(s*41,0,40))],
   [0,.003,.003,.001],gold,moon,1,6,8)
 }
 return m.finish()
}
