import * as T from 'three'
import {Sculpt} from './HuanglongWitnessArt'

type Palette={coat:number;cloth:number;trim:number;skin:number;hair:number}
type Dye=T.Color
type Row=[number,number,number,Dye,number?,number?]
type XYZ=[number,number,number]
const {sin,cos,PI,abs}=Math
const {lerp}=T.MathUtils
const col=(hex:number)=>new T.Color(hex)
const mix=(a:Dye,b:Dye,w:number)=>a.clone().lerp(b,w)
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const turn=PI*2
const mm=(x:number,y:number,z:number)=>V(.001*x,.001*y,.001*z)
const eye=(m:Sculpt,x:number,y:number,z:number,w:number,h:number,d:number,c:Dye)=>m.oval(mm(x,y,z),mm(w,h,d),c,w>16?12:8,w>16?5:4)
const point=(p:T.Vector3):XYZ=>[p.x,p.y,p.z]

/** One continuous roll for a sleeve edge, boot sole or belt. Rows use
 * local millimetres: height, half-width, depth, dye, z-offset, x-offset.
 * Reversed rows at rims close the hem and return into the lining. */
function roll(m:Sculpt,rows:Row[],n=20,fold=0){
 m.surface(n,rows.length-1,(u,t)=>{
  const [y,w,d,c,z=0,x=0]=rows[Math.round(t*(rows.length-1))],a=turn*u
  const rib=sin(7*a+y*.018)+.42*cos(9*a-y*.028)
  const r=1+fold*rib
  return [mm(x+w*sin(a)*r,y,z+d*cos(a)*r),c.clone().multiplyScalar(1+2*fold*rib)]
 })
}

/** The two duelists share shoulder, elbow and scroll anchors with every
 * other guest. Tailor around these anchors; never stretch the actor root. */
export class DuelTailor {
 private readonly silk:Dye
 private readonly dark:Dye
 private readonly lining:Dye
 private readonly edge:Dye
 private readonly bronze:Dye
 private readonly inlay:Dye
 private readonly brocade:Dye
 private readonly n:number
 constructor(readonly elder:boolean,p:Palette,small:boolean,private readonly crossed=false){
  this.silk=mix(col(p.coat),col(elder?0xd4bc92:0x9a2b24),elder?.49:.38)
  this.dark=col(elder?0x284e50:0x40252a)
  this.lining=mix(col(p.cloth),this.dark,.53)
  this.edge=col(p.trim)
  this.bronze=mix(this.edge,this.lining,.69)
  this.inlay=col(elder?0x72b7a4:0xef5727)
  this.brocade=col(elder?0xddd8ba:0x77362e)
  this.n=small?30:44
 }

 // A seated votary folds each trouser leg separately. The cuffs roll
 // back over the shins and the rounded upper leg covers the open knee.
 seatedLeg(thigh:boolean){
  if(!this.crossed)return
  const {silk,lining,dark,edge,bronze,brocade,n}=this
  const m=new Sculpt()
  const rows:Row[]=thigh?[
   [-475,0,0,silk],[-470,27,26,silk],[-456,52,51,silk],[-435,69,70,silk],
   [-412,81,83,silk],[-386,85,88,silk],[-364,85,89,silk],[-344,84,88,dark],
   [-339,85,90,edge],[-335,85,90,bronze],[-331,84,88,dark],[-320,84,87,lining],
   [-308,84,87,lining],[-304,86,89,bronze],[-300,86,89,dark],[-292,85,88,silk],
   [-252,87,89,silk],[-207,91,91,silk],[-173,94,89,brocade],[-161,95,89,silk],
   [-138,91,84,brocade],[-88,78,79,lining],[-32,62,68,lining],[39,42,50,dark],
  ]:[
   [-349,47,47,dark],[-312,60,58,dark],[-279,63,64,dark],[-272,67,68,bronze],
   [-268,67,68,edge],[-264,65,66,dark],[-256,63,65,lining],[-243,64,64,lining],
   [-228,61,61,lining],[-219,66,68,bronze],[-214,66,68,dark],[-210,62,63,lining],
   [-191,63,64,brocade],[-158,69,71,brocade],[-118,69,69,brocade],[-72,73,73,lining],
   [-54,78,78,brocade],[-29,77,77,silk],[7,75,74,silk],[28,64,64,lining],[44,31,32,dark],
  ]
  roll(m,rows,n>30?22:16,thigh?.039:.023)
  return m.finish()
 }

 private lap(){
  const {silk,lining,dark,edge,bronze,n}=this,m=new Sculpt()
  // Close the mantle under the raised shins. Its waist tucks inside the
  // girdle while the side returns fall just behind the two knees.
  const rows:Row[]=[
   [546,0,0,dark],[552,172,119,dark],[561,227,139,dark],[573,247,146,bronze],
   [578,253,147,edge],[585,261,148,dark],[604,269,151,lining],[619,264,150,lining],
   [661,252,155,silk],[692,236,156,silk],[741,218,149,silk],[783,203,141,silk],
   [808,186,136,silk],[840,161,127,silk],[867,149,117,lining],[888,137,113,lining],[918,122,101,dark],
  ]
  roll(m,rows,n,.029)
  // A folded front tab has to turn over the upper boot before tucking
  // behind the shin. A flat tab would pierce the heel during the seal.
  const fall:[number,number,number,number][]=[
   [-46,908,102,45],[-49,893,112,49],[-54,882,129,53],[-58,864,152,57],
   [-62,855,175,61],[-67,851,202,65],[-73,844,224,68],[-80,832,246,70],
   [-84,813,261,72],[-86,791,268,73],[-84,768,269,69],[-81,759,258,60],
   [-79,748,252,57],[-76,741,241,55],[-72,732,222,53],[-68,713,218,51],[-65,685,214,48],
  ]
  const rib=[-1,-.95,-.89,-.82,-.76,-.47,-.13,.27,.56,.76,.82,.89,.95,1]
  const dye=[dark,edge,bronze,dark,lining,lining,lining,lining,lining,lining,dark,bronze,edge,dark]
  m.surface(dye.length-1,fall.length-1,(u,t)=>{
   const [x,y,z,w]=fall[Math.round(t*(fall.length-1))]
   const a=rib[Math.round(u*(rib.length-1))],h=Math.sin(PI*t)
   const fold=h*(3.4*sin(PI*a*1.6)-4*a*a)
   const c=dye[Math.round(u*(dye.length-1))].clone().multiplyScalar(.97+fold*.046)
   return [mm(x+a*w+26*h,y+fold+5*a*h,z+2.7*h*sin(PI*a)),c]
  },true)
  return [m.finish()]
 }

 skirt(){
  if(this.crossed)return this.lap()
  const m=new Sculpt(),{silk,dark,lining,edge,bronze,elder:e,n}=this
  // Pleat lines meet at the belt. Leave enough clearance for the upper
  // thighs: the old narrow cone had two flat trouser cuts at hip level.
  const cloth=(a:number,t:number,lift=0)=>{
   const wave=sin(7*a+1.62*t)+.36*cos(11*a-1.41*t)
   const root=t*t*t
   const w=lerp(e?242:210,169,t)-38*root**4
   const d=lerp(156,131,t)-17*root**2.4
   const tip=(1-t)**3
   const hem=tip*((e?12:29)*cos(a+1.22)+8*sin(4*a+.5))
   const r=(1-.68*t)*9.2*wave+lift
   const p=mm((w+r)*sin(a)+tip*(e?-15:9),lerp(e?95:128,930,t)+hem,
     (d+r)*cos(a)-tip*(e?38:19))
   return {p,light:.89+.149*wave+.13*t-.15*root**4}
  }
  const scarf=(a:number,t:number,offset:number,c:Dye):[T.Vector3,Dye]=>{
   const {p,light}=cloth(a,t,offset)
   return [p,c.clone().multiplyScalar(light)]
  }
  const hem=[0,.016,.022,.035,.041,.079,.19,.36,.56,.71,.80,.87,.92,.955,1]
  m.surface(n,hem.length-1,(u,v)=>{
   const j=Math.round(v*(hem.length-1))
   const c=j===2?bronze:j===3?edge:j<5?dark:lining
   return scarf(turn*u,hem[j],0,c)
  })
  // Two cutaway outer leaves, dark facing, woven piping and a weighted
  // bias. The back seam is a narrow vent rather than a mirrored decal.
  const stop=n>30
   ?[0,.016,.03,.057,.080,.124,.17,.218,.267,.315,.365,.416,.467,.518,.567,.62,.676,.73,.784,.838,.892,.934,.956,.981,1]
   :[0,.016,.03,.057,.080,.15,.218,.31,.4,.49,.58,.67,.76,.84,.908,.956,.981,1]
  const ribs=n>30?[0,.009,.016,.024,.071,.127,.19,.25,.31,.37,.43,.49,.55,.61,.67,.73,.79,.85,.90,.95,1]:[0,.009,.016,.024,.13,.24,.35,.47,.59,.70,.81,.91,1]
  for(const s of [-1,1]){
   m.surface(stop.length-1,ribs.length-1,(u,t)=>{
    const j=Math.round(u*(stop.length-1)),a=stop[j]
    const fall=e?.035+.031*a:.054+.22*a+.032*sin(2*PI*a)
    const k=Math.round(t*(ribs.length-1)),v=lerp(fall,.987,ribs[k])
    const slit=(e?.49:.67)*(1-v)**1.21+.098+(s<0?.03:0)
    const q=s*lerp(slit,PI-.025-.092*(1-v),a)
    const border=j<4||j>stop.length-3
    const c=j===1||j===stop.length-2||k===1?edge:k===2?bronze:border||k===0?dark:mix(silk,lining,e?.21:.12)
    return scarf(q,v,9+4*(1-v)*sin(PI*a)+1.3*sin(PI*u),c)
   },s<0)
  }
  // The narrow hanging panels pick up the colours of collar and girdle.
  for(const s of [-1,1]){
   m.surface(6,n>30?14:10,(u,t)=>{
    const a=2*u-1
    const end=e?(s<0?.18:.32):(s<0?.37:.49)
    const v=lerp(end+.024*a*s,.995,t)
    const q=a*(e?.083:.110)+s*(.094+.19*(1-v))+.049*sin(5*v+s)
    const c=abs(a)>.8?bronze:t===0?edge:Math.round(t*(n>30?14:10))===2?bronze:e?dark:lining
    return scarf(q,v,17+2.2*cos(a*PI),c)
   })
  }
  // Cord and pendant live on the skirt, so their lower ends follow the
  // same compression and sway. They do not drift when the chest turns.
  const sign=e?1:-1
  const path=(offset:number)=>[.98,.93,.87,.817,.775].map((t,i)=>
    point(cloth(sign*(.73+.074*sin(i*1.2))+offset*(1-i/4),t,14).p))
  for(const q of [-.08,.09])m.cord(path(q),[.002,.002,.0022,.002,.002],bronze,edge,1,5,8)
  const jewel=V(...path(0)[4])
  jewel.y-=.014
  // Let the cord actually meet the upper edge of the jade ring.
  // Three tapered threads take the weight from its lower edge.
  const knot=jewel.clone().add(mm(0,-18,0))
  eye(m,knot.x*1000,knot.y*1000,knot.z*1000,5,7,5,edge)
  for(const drift of [-1,0,1]){
   const middle=knot.clone().add(mm(drift*3,-28,6))
   const end=knot.clone().add(mm(drift*5-8,-73+9*drift,8))
   m.cord([point(knot),point(middle),point(end)],[.002,.003,0],e?dark:lining,bronze,1,5,6)
  }
  const decor=new Sculpt()
  decor.surface(16,6,(u,t)=>{
   const a=turn*u,r=15+4*cos(t*turn)
   return [mm(sin(a)*r,cos(a)*r,4*sin(t*turn)),e?this.inlay:edge]
  },true)
  const loop=decor.finish().rotateY(sign*.66).translate(...point(jewel))
  const clothMesh=m.finish()
  return [clothMesh,loop]
 }

 tunic(){
  const m=new Sculpt(),{elder:e,dark,lining,brocade,silk,edge,bronze,n}=this
  const rows:Row[]=[
   [20,134,111,dark],[86,134,111,lining],[132,136,111,silk],
   [152,e?139:143,113,silk],[179,e?142:151,111,silk],[207,e?143:157,114,silk],
   [249,e?151:171,e?116:122,silk],[297,e?161:183,e?120:130,silk],
   [383,e?177:199,e?125:135,silk],[431,e?193:214,120,silk],
   [462,e?188:213,106,silk],[483,161,96,silk],[498,126,84,silk],
   [511,92,70,brocade],[523,68,61,brocade],[533,59,55,lining],
  ]
  const body=(a:number,y:number,lift=0)=>{
   let i=0
   while(i<rows.length-2&&rows[i+1][0]<y)i++
   const [h,w,d]=rows[i],[H,W,D]=rows[i+1],f=(y-h)/(H-h)
   const crease=sin(5.1*sin(a)-y*.032)*Math.exp(-(((y-193)/93)**2))
   const fold=(1-.82*(y-20)/513)*(4.4*sin(a*11+y*.017)+1.5*sin(a*19-y*.011))+2.5*crease
   const x=(lerp(w,W,f)+fold+lift)*sin(a)
   const z=(lerp(d,D,f)+fold+lift)*cos(a)
   return mm(x,y,z)
  }
  m.surface(n,rows.length-1,(u,t)=>{
   const a=turn*u,[y,,,c]=rows[Math.round(t*(rows.length-1))]
   const hem=sin(5.1*sin(a)-y*.032)*Math.exp(-(((y-193)/93)**2))
   const shadow=.065*cos(11*a+y*.017)+.04*cos(7*a-y*.03)+.058*hem
   return [body(a,y),c.clone().multiplyScalar(.8+.2*sin(t*PI)+shadow)]
  })
  // Cross-collar: the wearer's left lapel passes over the right and
  // continues down to the opposite hip, instead of ending at a V.
  m.surface(16,12,(u,t)=>{
   const y=303+225*t,a=(2*u-1)*t*(.71+.36*t)
   const shade=.16+.24*(1-t)+.12*sin(13*u+t*3)+.13*abs(2*u-1)
   return [body(a,y,4.3),mix(brocade,dark,shade)]
  })
  // The inner placket is sewn UNDER the crossed collar. A return seam
  // and its narrow occlusion line break up the flat bib at the throat.
  m.surface(5,9,(u,t)=>{
   const y=398+130*t,a=-.34+.89*t-.041*sin(PI*t)+.14*(u-.5)
   const dyer=[.52,.54,.27,.14,.28,.31][Math.round(5*u)]
   return [body(a,y,5.55+.8*sin(PI*u)),mix(brocade,dark,dyer)]
  })
  for(const s of [-1,1]){
   const top=s>0
   const line=top?[73,97,130,175,218,254,278,298]:[303]
   line.push(320,344,369,394,417,437,451,463,477,489,498,506,514,521,529)
   const x=[-1,-.94,-.73,-.67,-.33,.09,.52,.72,.82,1]
   m.surface(x.length-1,line.length-1,(u,t)=>{
    const y=line[Math.round(t*(line.length-1))]
    const j=Math.round(u*(x.length-1))
    const a=(y-303)/225
    const shift=a>0?s*a*(.72+.27*a+.19*a**6):s*a*(1.09-.16*a)
    const b=shift+x[j]*(.179+.058*a*a)
    const c=(s>0?j:9-j)
    const dye=[brocade,brocade,edge,edge,dark,dark,dark,bronze,bronze,lining][c]
    return [body(b,y,(top?11:6.5)+1.7*sin(PI*u)),dye]
   })
  }
  if(e){
   // A brocade wind-knot on the back. Lift every point along the
   // garment's own silhouette; a flat disk clips as the torso tapers.
   const weave=(q:number,r:number,lift:number)=>body(PI-sin(q)*r/159,263+r*cos(q),lift)
   const outline=[0,13,17,22,44,48,54,59,62]
   m.surface(n>30?36:24,outline.length-1,(u,t)=>{
    const j=Math.round(t*(outline.length-1)),q=turn*u
    const c=[this.inlay,dark,bronze,dark,dark,bronze,dark,bronze,silk][j]
    return [weave(q,outline[j],6+.6*sin(PI*t)),mix(c,silk,.22)]
   },true)
   for(let i=0;i<8;i++){
    const phase=i*PI/4
    const braid=[24,28,33,38,42].map((r,j)=>point(weave(phase+.24*sin(j*.86),r,8)))
    m.cord(braid,[.001,.0022,.0024,.002,.0007],edge,bronze,1,5,8)
   }
  }
  // A short fitted yoke behind the shoulders. Restrict embroidery to
  // the two visible rails; the chest is kept clear for the object held.
  for(const s of [-1,1]){
   const lines=[0,.06,.12,.23,.55,.82,.94,1]
   m.surface(n>30?17:10,lines.length-1,(u,t)=>{
    const a=lerp(1.36,PI,u),j=Math.round(t*(lines.length-1))
    const bottom=(e?417:389)-66*u**2-19*sin(PI*u)
    const y=lerp(bottom,505,lines[j])
    const colour=j===1?edge:j===2?bronze:j===0||j===7?dark:e?mix(silk,dark,.38):lining
    return [body(s*a,y,7+2*sin(PI*t)),colour]
   },s<0)
  }
  roll(m,[[-9,129,105,dark],[4,141,116,dark],[12,146,119,bronze],[17,147,120,edge],[22,145,119,dark],
   [45,143,118,lining],[62,145,118,dark],[78,146,121,dark],[82,147,122,edge],[86,146,121,bronze],
   [93,143,118,dark],[97,134,112,lining]],32,.008)
  // Girdle: octagonal jade boss for the scholar, repeated metal studs
  // for the fire master. The clasp seat projects beyond the lapel end.
  for(const s of [-1,1]){
   for(const angle of e?[.54,1.2]:[.54,.88,1.22,1.58]){
    const q=s*angle
    eye(m,144*sin(q),49,119*cos(q),12,15,9,bronze)
    eye(m,149*sin(q),49,124*cos(q),7,10,7,edge)
   }
  }
  eye(m,0,49,123,47,34,10,bronze)
  eye(m,0,49,130,39,28,7,edge)
  eye(m,0,49,135,31,23,6,dark)
  eye(m,0,49,140,e?18:12,e?18:20,5,this.inlay)
  return m.finish()
 }

 shoulder(side:number){
  const m=new Sculpt(),{elder:e,dark,lining,brocade,silk,edge,bronze}=this
  const c=e?silk:brocade
  // Taper the cap into the neck rather than overlapping two spherical
  // shoulders. Rows wrap behind the elbow, preserving full flexion.
  const slope=e?.9:1.04
  roll(m,[[-321,0,0,lining],[-305,43,43,lining],[-281,56,58,c],
    [-267,59,59,c],[-265,78,78,lining],[-261,78,78,bronze],[-256,76,76,c],
    [-242,74,74,c],[-225,72*slope,72,c],[-205,73*slope,70,c],[-160,69*slope,66,c],
    [-114,68*slope,69,c],[-79,72*slope,74,c],[-41,80*slope,81,c,0,-side*9],
    [-13,79*slope,75,c,0,-side*19],[8,68*slope,62,c,0,-side*29],
    [23,44,43,c,0,-side*42],[32,0,0,c,0,-side*64]],this.n>30?22:16,.032)
  if(e){
   roll(m,[[-125,61,66,silk],[-119,68,73,dark],[-114,69,74,edge],
     [-109,70,76,bronze],[-91,72,79,dark],[-86,64,72,lining]],this.n>30?20:14,.017)
  }else{
   // Overlapping laminae leave the inner shoulder free. The second
   // upper leaf is shorter on the side supporting the serpent's neck.
   for(let layer=0;layer<(side<0?3:2);layer++){
    const start=-155+layer*41
    const tag=[0,3,8,13,24,42,58,65]
    m.surface(this.n>30?21:15,tag.length-1,(u,t)=>{
     const a=(u-.5)*3.67+side*PI/2,j=Math.round(t*(tag.length-1))
     const r=82+layer*4+7*sin(PI*t)-18*t**5
     const y=start+tag[j]-14*cos(turn*(u-.5))*(1-t)
     return [mm(sin(a)*r,y,cos(a)*r),[dark,edge,bronze,dark,lining,dark,bronze,dark][j]]
    })
   }
  }
  return m.finish()
 }

 cuff(){
  const m=new Sculpt(),{elder:e,dark,lining,brocade,silk,edge,bronze}=this
  // A continuous lining turns from the wrist opening to the outer roll;
  // no coplanar trims, and no daylight into a raised sleeve.
  const rows:Row[]=e?[
   [-213,0,0,lining],[-213,34,31,dark],[-212,39,36,brocade],[-192,40,37,brocade],
   [-163,48,43,dark],[-194,80,61,lining],[-196,89,67,dark],[-190,91,68,edge],
   [-186,91,68,bronze],[-182,91,69,dark],[-154,90,72,dark],[-149,89,73,edge],
   [-146,89,73,bronze],[-141,88,73,silk],[-102,81,70,silk],
   [-56,74,68,silk],[-48,73,68,bronze],[-43,73,68,dark],[-39,72,67,edge],[-36,72,67,bronze],[-30,71,67,silk],
   [-11,68,66,silk],[5,67,65,silk],[20,66,64,silk],[31,63,62,silk],[45,48,47,silk],[58,0,0,lining],
  ]:[
   [-208,0,0,lining],[-208,34,32,dark],[-206,44,39,bronze],[-202,46,41,edge],
   [-199,45,41,dark],[-179,46,43,dark],[-174,47,44,bronze],[-164,47,45,dark],
   [-112,59,53,dark],[-102,62,54,bronze],[-98,64,58,edge],[-91,63,57,bronze],
   [-84,68,61,brocade],[-61,75,70,silk],[-42,71,67,silk],[-36,70,67,bronze],[-30,70,67,brocade],
   [-15,69,66,brocade],[9,69,66,brocade],[23,67,65,brocade],[31,65,62,brocade],[45,46,45,brocade],[58,0,0,dark],
  ]
  roll(m,rows,this.n>30?22:16,e?.032:.011)
  if(e&&this.n>30)for(let i=0;i<6;i++){
   // Fine contrasting twill is built into the cuff trim, not a decal.
   const q=i*turn/6
   const thread=[0,.2,.4,.6,.8,1].map(t=>{
    const a=q+.76*t,y=-168+9*sin(t*turn)
    const r=1+.032*(sin(7*a+y*.018)+.42*cos(9*a-y*.028))
    return point(mm((90.5*r+1.5)*sin(a),y,(71*r+1.2)*cos(a)))
   })
   m.cord(thread,[.0005,.0017,.002,.0013,.0005],bronze,brocade,1,5,8)
  }
  if(!e)for(let i=0;i<8;i+=this.n>30?1:2){
   const a=i*PI/4
   eye(m,54*sin(a),-138,49*cos(a),5,11,5,bronze)
  }
  return m.finish()
 }

 boot(){
  const m=new Sculpt(),ink=col(0x202331),toe=col(0x343039)
  roll(m,[[-57,0,0,ink,43],[-54,53,113,ink,43],[-47,55,116,this.lining,43],
   [-42,55,117,this.bronze,43],[-39,55,117,ink,43],[-14,54,115,toe,44],
   [3,56,104,ink,35],[14,57,88,ink,23],[26,58,72,toe,8],
   [45,63,67,ink,2],[68,68,69,ink,1],[74,70,71,this.bronze],[81,70,71,this.lining],
   [96,69,71,ink,4],[107,68,73,ink,5],[112,51,51,ink,5]],this.n>30?16:12)
  return m.finish()
 }
}

export function duelTailor(name:string,colours:Palette,segments:number){
 if(name==='马姓老者')return new DuelTailor(true,colours,segments<=20)
 if(name==='缠蟒法士'||name==='窟耀 · 缠蟒法士'||name==='窟耀 · 火灵阵')return new DuelTailor(false,colours,segments<=20,name==='窟耀 · 火灵阵')
 return undefined
}
