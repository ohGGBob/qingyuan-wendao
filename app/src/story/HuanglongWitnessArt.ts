import * as T from 'three'

type Palette={coat:number;cloth:number;trim:number;skin:number;hair:number}
type Vec=T.Vector3
type Hue=T.Color
type Point=[number,number,number]
const {sin,cos,sqrt,exp,abs,min,max,PI}=Math
const {lerp,smootherstep:step,clamp}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const hue=(t:number)=>new T.Color(t)
const bell=(t:number,r:number)=>exp(-.5*(t/r)**2)
const mix=(a:Hue,b:Hue,t:number)=>a.clone().lerp(b,t)

/** Indexed, opaque surfaces. The hall can reuse its vertex-colour material
 * and its original one draw per head. Nothing here owns a light or texture. */
export class Sculpt {
 private readonly xyz:number[]=[]
 private readonly rgb:number[]=[]
 private readonly faces:number[]=[]
 surface(n:number,m:number,emit:(u:number,t:number)=>[Vec,Hue],reverse=false){
  let prev:number[]=[]
  for(let j=0;j<=m;j++){
   const row:number[]=[]
   for(let i=0;i<=n;i++){
    const [p,c]=emit(i/n,j/m),k=row[0]*3,q=this.xyz
    // Weld a closed last edge and a collapsed pole.
    if(i&&abs(p.x-q[k])+abs(p.y-q[k+1])+abs(p.z-q[k+2])<1e-10)row.push(row[0])
    else if(j&&abs(p.x-q[3*prev[i]])+abs(p.y-q[3*prev[i]+1])+abs(p.z-q[3*prev[i]+2])<1e-10)row.push(prev[i])
    else{row.push(q.length/3);q.push(p.x,p.y,p.z);this.rgb.push(c.r,c.g,c.b)}
    if(!i||!j)continue
    const a=prev[i-1],b=prev[i],c1=row[i-1],d=row[i]
    if(a!==b&&a!==c1&&b!==c1)this.faces.push(a,reverse?c1:b,reverse?b:c1)
    if(c1!==d&&b!==c1&&b!==d)this.faces.push(b,reverse?c1:d,reverse?d:c1)
   }
   prev=row
  }
 }
 oval(p:Vec,r:Vec,c:Hue,n=10,m=6){
  this.surface(n,m,(u,t)=>{
   const a=2*PI*u,b=PI*(t-.5),f=cos(b)
   return [V(r.x*sin(a)*f,r.y*sin(b),r.z*cos(a)*f).add(p),c]
  })
 }
 cord(path:Point[],radii:number[],a:Hue,b=a,depth=1,n=7,count=path.length*2){
  const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>V(x,y,z)),false,'catmullrom',.51)
  const normal=V(0,0,1),tangent=V(),wide=V(),origin=V()
  let r=0,dye=a
  this.surface(n,count,(u,t)=>{
   if(u===0){
    curve.getPoint(t,origin);curve.getTangent(t,tangent)
    if(abs(normal.dot(tangent))>.984)normal.set(1,0,0)
    wide.crossVectors(normal,tangent).normalize()
    normal.crossVectors(tangent,wide).normalize()
    const k=t*(radii.length-1),i=Math.floor(k)
    r=lerp(radii[i],radii[min(i+1,radii.length-1)],k-i)
    dye=mix(a,b,t)
   }
   const phi=PI*2*u
   return [origin.clone().addScaledVector(wide,r*cos(phi)).addScaledVector(normal,depth*r*sin(phi)),dye]
  })
 }
 finish(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
  g.setIndex(this.faces);g.computeVertexNormals()
  return g
 }
}

// Ring stations: local height, half-width, front and occiput. Values are
// millimetres. The lip contact plane and eye line are dialogue anchors.
const bands=[
 [-110,0,50,50],[-107,23,72,18],[-102,36,80,-6],[-94,49,85,-29],
 [-83,61,85,-48],[-73,70,83,-61],[-65,77,86,-76],[-58,81,89,-84],
 [-49,85,90,-91],[-40,88,92,-96],[-31,90,93,-101],[-24,92,94,-104],
 [-18,94,95,-106],[-12,95,96,-108],[-5,96,97,-111],[2,96,98,-114],
 [10,95,98,-116],[17,95,98,-118],[24,94,98,-119],[31,94,99,-119],
 [38,94,100,-119],[45,94,101,-118],[58,95,101,-117],[70,96,101,-115],
 [84,95,99,-112],[98,93,94,-108],[112,89,86,-101],[126,80,77,-93],
 [139,68,64,-80],[150,49,46,-64],[157,27,23,-44],[160,0,-12,-12],
]
const surfaceRow=(i:number,t:number,j:number)=>lerp(bands[i][j],bands[min(i+1,bands.length-1)][j],t)*.001
// Soft tissue spans several of the hand-built skull stations. Interpolating
// each station separately produced a stack of horizontal ridges under raking
// light, especially obvious across both cheek and jaw in profile. Use one
// C2 cubic per physical interval (station heights are not equidistant).
const moonStations = [
 [-110,0,51,51],[-106,21,69,19],[-95,43,81,-24],[-76,62,86,-57],
 [-52,79,90,-87],[-23,91,95,-106],[8,95,98,-116],[44,94,101,-119],
 [72,96,101,-114],[99,93,94,-107],[125,81,78,-94],[147,54,51,-67],
 [157,27,23,-44],[160,0,-12,-12],
];
const moonSecond=([1,2,3] as const).map(j=>{
 const a=moonStations,n=a.length, d=Array(n).fill(0) as number[],
  work=Array(n).fill(0) as number[], slope=(k:number)=>(a[k+1][j]-a[k][j])/(a[k+1][0]-a[k][0]);
 for(let k=1;k<n-1;k++){
  const h=a[k+1][0]-a[k-1][0],ratio=(a[k][0]-a[k-1][0])/h,den=ratio*d[k-1]+2;
  d[k]=(ratio-1)/den;work[k]=(6*(slope(k)-slope(k-1))/h-ratio*work[k-1])/den;
 }
 for(let k=n-2;k>=0;k--)d[k]=d[k]*d[k+1]+work[k];
 return d;
});
const moonRow=(i:number,t:number,j:number)=>{
 const y=lerp(bands[i][0],bands[min(i+1,bands.length-1)][0],t);
 if(!j)return y*.001;
 let k=0;while(k<moonStations.length-2&&moonStations[k+1][0]<y)k++;
 const a=moonStations[k],b=moonStations[k+1],h=b[0]-a[0],v=(y-a[0])/h,u=1-v,d=moonSecond[j-1];
 return (u*a[j]+v*b[j]+((u*u*u-u)*d[k]+(v*v*v-v)*d[k+1])*h*h/6)*.001;
}
const typeOf=(name:string)=>name==='银月'?'moon':name.startsWith('乐上师')?'le':name.includes('李姓')?'li':name.includes('谷双蒲')?'gu':
 name.includes('陆姓')?'lu':name.includes('马姓')?'ma':(name.includes('缠蟒法士')||name==='窟耀 · 火灵阵')?'ku':'guest'

export function portraitTone(name:string,skin:number){
 const role=typeOf(name)
 return role==='moon'?hue(0xefcabc):role==='le'?hue(0xe7b7a7):role==='li'?hue(0xf1cbb9):role==='lu'?hue(0xc89f85):role==='gu'?hue(0xc5a28a):
  role==='ma'?hue(0xd3b299):role==='ku'?hue(0xb87b5a):mix(hue(skin),hue(0xe1b39d),.16)
}

export function witnessPortrait(name:string,colours:Palette,older:boolean){
 const role=typeOf(name),le=role==='le',moon=role==='moon',li=role==='li'||le||moon,lu=role==='lu',gu=role==='gu',ma=role==='ma',ku=role==='ku',featured=role!=='guest'
 const age=older||gu||ma
 const skin=portraitTone(name,colours.skin)
 const hair=moon?hue(0xa6adbd):le?hue(colours.hair):li?hue(0x211d2b):lu?hue(0x28242a):gu?hue(0x302e35):ma?hue(0x8e8989):hue(colours.hair)
 const lock=moon?hue(0xebeef1):mix(hair,hue(ma?0xd3d1c7:le?0x607585:0x685761),ma?.42:le?.19:li?.16:.13)
 const shadow=mix(skin,hue(0x783d3b),.39),blush=mix(skin,hue(0xef6364),li?.20:.106)
 const ink=hue(0x281e24),dark=mix(ink,hair,.35)
 const m=new Sculpt()
 const span=moon?.974:le?.921:li?.916:lu?.995:gu?.944:ma?.993:ku?1.064:.971
 const profile=(i:number,t:number)=>{
  const y=surfaceRow(i,t,0),at=(j:number)=>moon?moonRow(i,t,j):surfaceRow(i,t,j),jaw=le?1-step(y,-.066,.023):1-step(y,-.068,.002)
  const w=at(1)*span*(1+jaw*(moon?-.023:le?-.108:li?-.088:lu?.009:gu?-.027:ma?.03:ku?.082:.012))
  // Soft cheek volume and a compact, softly rounded chin for this role only.
  const half=moon?w*(1+.025*bell(y+.047,.033)):w
  return {w:half,y,z:at(2),b:at(3)}
 }
 const section=(y:number)=>{
  const mm=y*1000
  let i=0
  while(i<bands.length-2&&bands[i+1][0]<mm)i++
  return profile(i,clamp((mm-bands[i][0])/(bands[i+1][0]-bands[i][0]),0,1))
 }
 const depth=(x:number,y:number,q:number,z:number,b:number)=>{
  const f=q<0?q:q*(1+.387*(1-q*q))
  const base=(b+z+(z-b)*f)*.5
  if(q<=.15||y<=-.11||y>=.16)return base
  const a=abs(x)
  const bridge=(le?.0126:li?.0114:.01435)*bell(y-.003,.031)*bell(x,le?.0111:li?.0098:.0116)
  const tip=(gu?.0164:moon?.0107:le?.0127:li?.0129:.0152)*bell(y+.018,moon?.0107:.0087)*bell(x,moon?.0089:.0101)
  const wing=(moon?.0059:le?.0086:li?.0073:.0108)*bell(y+.022,.0068)*bell(a-(moon?.0117:.0126),.0055)
  const brow=(ku?.0061:age?.0036:.0028)*bell(y-.047,.0093)*bell(a-.038,.021)
  const socket=(li?.0025:.0031)*bell(y-.024,.0104)*bell(a-.041,.018)
  const cheek=(ku?.0047:li?.0029:.0018)*bell(y+.005,.021)*bell(a-.044,.022)
  const muzzle=.0018*bell(y+.051,.017)*bell(x,.026)
  return base+step(q,.15,.72)*(bridge+tip+wing+brow-socket+cheek+muzzle)
 }
 const face=(x:number,y:number)=>{
  const {w,z,b}=section(y)
  return depth(x,y,sqrt(max(0,1-(x/w)**2)),z,b)
 }
 const n=featured?72:40
 m.surface(n,(bands.length-1)*(moon?3:1),(u,t)=>{
  const q0=t*(bands.length-1),i=moon?Math.min(bands.length-2,Math.floor(q0)):Math.round(q0);
  const {w,y,z,b}=profile(i,moon?q0-i:0)
  const angle=(2*u-1)*PI,x=w*sin(angle),q=cos(angle),a=abs(x)
  const colour=skin.clone()
  if(q>0){
   const orbit=bell(a-.039,.021)*bell(y-.029,.015)
   const flush=bell(a-.052,.022)*bell(y+.009,.023)
   const under=bell(y+.028,.0054)*bell(x,.016)
   const side=bell(a-.014,.006)*bell(y+.011,.023)
   if(ma||lu){
    const trace=bell(y-.074+.007*(x/.072)**2,.0032)+.63*bell(y-.087+.006*(x/.066)**2,.0021)
    colour.lerp(shadow,trace*(ma?.47:.24)*bell(x,.043))
   }
   if(le){
    const warm=bell(a-.047,.026)*bell(y+.014,.019)
    const plane=bell(x,.007)*bell(y+.008,.027)
    colour.lerp(hue(0xe17772),.19*warm).lerp(hue(0xffdcc4),.43*plane)
   }
   const lower=bell(y+.071,moon?.009:.004)*bell(x,.017)
   colour.lerp(blush,moon?.73*flush:flush).lerp(shadow,moon?.37*orbit+.26*side+.22*lower+.44*under:.77*orbit+.48*side+.24*lower+.55*under)
   colour.multiplyScalar(moon?1-.06*under-.032*side-.029*orbit-.045*lower:1-.14*under-.075*side-.081*orbit-.092*lower)
  }
  colour.multiplyScalar(moon?.91+.09*step(y,-.109,-.068)-.05*step(y,.075,.139):.71+.29*step(y,-.109,-.068)-.11*step(y,.075,.139))
  return [V(x,y,depth(x,y,q,z,b)),colour]
 })
 // Lid strips track the local cheek curvature. The cornea is a shallow
 // almond, with the limbal ring and pupil clipped by both lids.
 const browDye=moon?hue(0x877584):ma?hue(0x686367):lu?hue(0x584338):li?hue(0x38232e):hair
 const lip=moon?hue(0xc88479):le?hue(0xac4850):li?hue(0xb45e66):age?hue(0x8e5548):hue(0x9f6252)
 const lift=(x:number,y:number,d:number)=>V(x,y,face(x,y)+d)
 for(const sign of [-1,1]){
  const corner=moon?.00325:le?.0033:li?.0035:gu?.0013:ma?-.0024:ku?.0024:.00045
  const notch=gu?-.0014:age?-.001:0
  const mid=moon?.0387:li?.0395:.0404,w=moon?.0247:le?.0249:li?.0234:lu?.0222:ku?.0221:.0216
  const lids=(u:number)=>{
   const k=2*u-1,h=max(0,sin(PI*u))**.745
   const x=sign*(mid+w*k),cy=.0235+notch+corner*k
   const top=cy+(moon?.0092:le?.0092:li?.0085:ku?.0057:age?.0061:.0071)*h*(1.05-.13*k)
   const low=cy-(moon?.0070:le?.00695:li?.0068:age?.005:.0058)*h
   return {x,top,low,h}
  }
  const white=hue(0xf4e7d5),iris=hue(moon?0x7796ac:le?0x7a4736:li?0x6b392a:0x593526),limb=hue(0x2a1818),pupil=hue(0x160e13)
  m.surface(moon?44:featured?24:16,moon?18:featured?9:6,(u,t)=>{
   const {x,top,low,h}=lids(u)
   const y=lerp(low,top,t)
   const distance=Math.hypot(x-sign*(mid-.0008),(y-.0256-notch)*(moon?.95:1))
   const a=moon?.0104:le?.0107:li?.0098:lu?.0085:.0083
   const dye=moon?mix(hue(0x324653),iris,.74*step(distance,a*.46,a*.73)+.16*(1-t)):
    mix(pupil,iris,.96*step(distance,a*.44,a*.68))
    .lerp(limb,step(distance,a*.76,a*.94)).lerp(white,step(distance,a*1.01,a*1.1))
   if(moon){
    // Soft lower iris, cool charcoal limbus, luminous sclera and one
    // continuous upper-lid shadow (not a white dot painted on a black disk).
    dye.lerp(hue(0x253743),step(distance,a*.78,a)*(.88-.12*(1-t)))
     .lerp(hue(0xffeeea),step(distance,a*.96,a*1.10))
     .lerp(hue(0x161c24),1-step(distance,a*.36,a*.51));
   }
   dye.multiplyScalar((.92+.08*h)*(1-.36*step(t,.54,1)))
   return [lift(x,y,.00145+.0041*h*(.84+.16*sin(PI*t))),dye]
  },sign<0)
  const strip=(kind:'upper'|'lower'|'fold'|'brow')=>{
   m.surface(featured?16:11,kind==='brow'?3:1,(u,t)=>{
    const {x,top,low,h}=lids(u)
    const aft=(2*t-1)
    if(kind==='brow'){
     const bx=sign*(.0148+u*(li?.055:lu?.052:.06))
     const bend=sin(PI*(u*.88-.06))
     const center=(moon?.0448:le?.0438:gu?.046:lu?.043:ku?.038:.048)+(le?.007:li?.007:gu?.009:.0061)*bend+(gu?.004:ku?.012:.0013)*u
     const thick=(moon?.00258:le?.0031:li?.00345:lu?.00255:ku?.0075:age?.0052:.00455)*(.15+.85*h**.58)*(1.31-.65*u)
     const by=center+aft*thick
     return [lift(bx,by,.00145+.0018*h*sin(PI*t)),mix(browDye,shadow,.28*(1-h)+.17*t)]
    }
    const high=kind==='upper',fold=kind==='fold'
    const rad=(fold?.00051:high?le?.00193:li?.00153:.00121:.00072)*(.13+.87*h**.45)
    const y=(fold?top+.004+.0008*h:high?top:low)+rad*aft
    return [lift(x,y,fold?.0011:.0022+.0038*h),fold?shadow:high?ink:mix(lip,ink,.38)]
   },sign<0)
  }
  strip('lower');strip('upper');strip('fold');strip('brow')
  const gx=sign*(mid-.0008)-(moon?.0030:.0021),gy=(moon?.0289:.0282)+notch
  m.oval(lift(gx,gy,.006),V(moon?.00218:le?.00193:.00155,moon?.00176:le?.00175:.00145,.00074),hue(0xfff7df).multiplyScalar(moon?2.0:le?1.67:1.25),7,4)
  if(featured){
   m.oval(lift(gx+.0042,gy-.0057,.0057),V(.00075,.00076,.0005),hue(0xf4ae8f),6,4)
   if(age)m.surface(10,1,(u,t)=>{
    const {x,low,h}=lids(u),y=low-.004-.001*(1-t)*h
    return [lift(x,y,.0012),mix(shadow,skin,.66)]
   },sign<0)
  }
  if(age){
   for(const signY of [-1,1])m.surface(11,1,(u,t)=>{
    const x=sign*(.059+.018*u),y=.021+.003*signY+.0038*signY*u+.00079*t*sin(PI*u)
    return [lift(x,y,.001),mix(shadow,skin,.56)]
   },sign<0)
  }
  if(ku){
   // Worn brass rings, swept temples and a short beard edge distinguish
   // this face at speaking distance without moving the breath socket.
   m.surface(18,5,(u,t)=>{
    const a=PI*2*u,r=.016+.0028*cos(t*PI*2)
    return [V(sign*(.108+r*sin(a)),-.034+r*cos(a),.0028*sin(t*PI*2)),hue(colours.trim)]
   },sign>0)
   for(let j=0;j<3;j++){
    const k=j*.003
    const side=(x:number,y:number):Point=>[x*sign,y,face(x*sign,y)+.002]
    m.cord([side(.009,-.041-k),side(.025,-.042-k),side(.035,-.049-k),
     side(.039,-.062-k),side(.041,-.076-k)],[.001,.0044,.0052,.0024,0],hair,ink,.58,6,9)
   }
  }
  // A shallow crescent under each ala instead of dark circular nostrils.
  m.surface(9,2,(u,t)=>{
   const x=sign*(.0063+.0097*u),y=-.0256+.0019*sin(PI*u)-.0013*(1-t)*sin(PI*u)
   return [lift(x,y,le?.00152:.001),mix(ink,shadow,(moon?.59:le?.36:.13)+.63*abs(t-.5))]
  },sign<0)
  const side=sign*span
  if(!moon){m.oval(V(.099*side,.001,-.004),V(.0155,.029,.017),mix(skin,shadow,.22),11,7)
  m.oval(V(.106*side,.002,.005),V(.007,.017,.008),mix(skin,lip,.46),8,5)
  if(featured)m.cord([[.095*side,.012,.007],[.105*side,.023,.009],[.113*side,.014,.007],[.111*side,-.008,.008],[.104*side,-.021,.005]],
   [.001,.0032,.0033,.0028,.001],mix(skin,lip,.18),skin,.85,5,9)}
 }
 // The two speaking guests and the smiling guide share the existing
 // animation landmarks, including the line at y=-58 mm, z=94 mm.
 const lipWidth=moon?.0224:le?.027:li?.024:age?.028:.0285
 const seam=(u:number)=>{
  const a=2*u-1
  return -.058+(le?.00155:li?.00052:ma?-.0018:gu?-.001:.0002)*a*a+.0009*bell(abs(a)-.27,.21)
 }
 for(const upper of [false,true])m.surface(featured?24:14,4,(u,t)=>{
  const a=2*u-1,x=a*lipWidth,h=1-a*a
  const height=upper?(le?.0065:li?.0061:.0051)*(.76+.26*bell(abs(a)-.35,.19)):le?.0073:li?.00665:.00525
  const y=seam(u)+(upper?t:t-1)*height*h
  const dye=mix(lip,skin,(le?.39:.46)*step(upper?t:1-t,.44,1)+.28*(1-h))
  dye.multiplyScalar(upper?.82:1.06)
  return [lift(x,y,.00081+h*(.00145+.0014*sin(PI*t))),dye]
 })
 m.surface(24,1,(u,t)=>{
  const x=(2*u-1)*lipWidth,y=seam(u)+(t-.5)*.00155*sin(PI*u)
  return [lift(x,y,.00133+.0021*sin(PI*u)),mix(lip,ink,moon?.36:.58)]
 })
 if(ku){
  for(let i=-3;i<=3;i++){
   const x=.008*i,y=-.077-.004*abs(i)
   m.cord([[x,y,face(x,y)+.001],[x,-.093,.087-.002*abs(i)],[x*.8,-.111,.081-.004*abs(i)],
    [x*.7,-.128+.005*abs(i),.076]],[.001,.006,.0055,0],hair,ink,.74,7,9)
  }
 }
 // Salt at the tips of the elder's hair; shorter and darker on the envoy.
 if(age){
  const grey=mix(hair,hue(0xeadfca),ma?.49:.13)
  const bound=(x:number,y:number,d:number):Point=>[x,y,face(x,y)+d]
  for(const sign of [-1,1]){
   m.cord([bound(.002*sign,-.043,.002),bound(.013*sign,-.044,.003),bound(.024*sign,-.047,.003),
    bound(.033*sign,-.052,.003),bound(.039*sign,gu?-.064:-.077,.002)],
    [.001,.0058,.0053,.0037,0],hair,grey,.74,7,11)
  }
  // Follow the chin into the fall. Keep the envoy's shorter wisps
  // slightly apart at the tips instead of closing in a single triangle.
  m.surface(featured?26:16,10,(u,t)=>{
   const q=u*2-1,w=abs(q)
   const len=ma?.097:gu?.051:.055
   const x=gu?q*(.0315-.008*t-.0125*t**2)-.0017*sin(PI*t):q*(.032+.005*sin(PI*t*2.1))*(1-t**1.72)
   const y=gu?-.078-.009*w*w*(1-t)-len*t+.011*w*t+.0014*cos(q*10+t*.8):
    -.076-.010*w*(1-t)-len*t+.0028*sin(PI*t)*cos(PI*q*2)
   const comb=.5+.5*cos(q*12+t)
   const upper=face(x,max(-.102,y))+.0039+.0065*(1-w*w)*step(t,0,.16)
   const lower=.087-.009*t+.006*step(t,.56,1)-.006*w*(1-t)
   const z=lerp(upper,lower,step(t,.10,.52))+.0015*comb*sin(PI*t)
   return [V(x,y,z),mix(hair,grey,.08+.4*t+.42*comb)]
  },true)
  if(ma){
   // Split the grey fall into tapered locks. The jaw, mouth seam and
   // instrument's reference transform stay on the original head mesh.
   for(let i=-2;i<=2;i++){
    const drift=.011*i,k=abs(i)
    m.cord([[drift,-.083-k*.003,.085],[drift*1.15,-.098,.094-k*.004],
      [drift,-.117,.092-k*.002],[drift*.73+.003,-.142+k*.009,.095],
      [drift*.49-.001,-.178+.016*k+.004*sin(i*1.21),.091]],
     [.001,.006,.0056,.0034,0],mix(hair,grey,.29+.13*k),grey,.68,7,10)
   }
  }
  if(gu){
   for(let i=-3;i<=3;i++){
    const q=i/3,k=abs(q)
    const tip=-.138+.013*k+.0033*sin(i*2.1+.3)
    const root=bound(q*.028,-.078-k*.008,-.0012)
    const w=i===0?.0064:.00535
    m.cord([root,[q*.027-.001,-.092,.092-.008*k],[q*.023-.0017,-.104,.085-.006*k],
      [q*.017-.0025,tip+.012,.083-.006*k],[q*.014-.001,tip,.080-.005*k]],
     [.0004,w*.82,w,w*.7,0],mix(hair,grey,.18+.11*cos(i*2)),mix(hair,grey,.68+.15*cos(i)),.61,6,10)
   }
  }else for(const sign of [-1,1]){
   m.cord([bound(.028*sign,-.087,-.002),[.022*sign,-.098,.078],[.014*sign,-.115,.08],
    [.006*sign,ma?-.151:-.131,.079],[.002*sign,ma?-.173:-.141,.078]],
    [.003,.009,.01,.005,0],hair,mix(hair,grey,.58),.47,6,10)
  }
 }
 // Swept temples, a knotted crown and a contour-fitted hairline.
 // Keep the original hairpin and greeting ornament attached to the rig.
 const hairline=(a:number)=>{
  const q=abs(a),start=moon?.089:li?.093:lu?.114:gu?.083:ma?.121:ku?.102:.101
  const peak=bell(a-(moon?.14:li?.19:0),.218)
  return lerp(start-(gu?.013:.007)*peak-.009*bell(q-.86,.215),.036,step(q,.68,1.36))
   -.103*step(q,1.41,2.21)
 }
 const hem=li||gu?1:0
 const rows=featured?17:12
 m.surface(featured?68:33,rows+hem,(u,r)=>{
  const a=2*PI*(u-.5),bottom=hairline(a)
  const t=hem?max(0,(r*(rows+hem)-hem)/rows):r
  const inward=hem&&r===0
  const y=lerp(bottom,.16,t),q=cos(a),fringe=bell(a-(li?.15:0),.54)
  const {w,z,b}=section(y)
  const flow=a+(li?.49:gu?-.36:ma?.149:.23)*sin(t*PI)
  const groove=cos((li?41:33)*flow+.14*cos(t*6)+.56*cos(7*a))
  const pillow=inward?-.005:(.009+.008*sin(t*PI)+(moon?.00040:.0015)*cos(7*flow)+(moon?.00031:.0011)*groove)*sqrt(1-t)
  const x=(w+pillow)*sin(a)
  const back=depth(w*sin(a),y,q,z,b)+q*pillow-.0053*t*t
  const height=y+.011*t*t+fringe*(moon?.009:.015)*sin(PI*t)
  const band=moon?.33+.065*groove+.08*cos(6*flow)+.26*bell(t-.51-.045*sin(a),.115):.19+.22*groove+.19*cos(8*flow)+.35*bell(t-.53,.096)
  return [V(x,height,back),mix(hair,lock,clamp(band,0,1))]
 })
 const bronze=hue(colours.trim)
 const knotY=moon?.103:le?.177:li?.162:gu?.183:ma?.175:lu?.164:ku?.127:.173
 const knotW=moon?.048:le?.058:li?.072:gu?.044:ma?.052:lu?.049:.047
 const knotH=moon?.037:le?.054:li?.052:gu?.052:ma?.054:lu?.039:.046
 const knotZ=moon?-.120:le?-.082:li?-.067:gu?-.049:ma?-.069:lu?-.083:ku?-.113:-.067
 const knotD=moon?.045:le?.074:li?.061:gu?.046:.054
 m.surface(featured?26:16,12,(u,t)=>{
  const a=2*PI*u,b=(t-.5)*PI,twist=cos(a*6+4*t)
  const span=cos(b)*(1+.062*twist)
  return [V(knotW*span*sin(a),knotY+knotH*sin(b),knotZ+knotD*span*cos(a)),mix(hair,lock,.4+.35*twist)]
 })
 if(ku){
  // A close headband follows the actual scalp rather than floating
  // above a spherical cap. The copper front plate sits clear of the brow.
  const cord=hue(0x6e2925),edge=hue(0xc78645)
  m.surface(54,6,(u,t)=>{
   const a=2*PI*(u-.5),q=cos(a),rise=.048+.031*q-.004*Math.cos(2*a)
   const y=rise+t*.025+.003*sin(3*a+.41)
   const {w,z,b}=section(y),x=w*sin(a)
   const r=.007+.012*step(abs(a),.4,1.08)+.0017*sin(PI*t)
   const rim=t===0||t===1?dark:t<.25||t>.75?edge:cord
   return [V(x+sin(a)*r,y,depth(x,y,q,z,b)+q*r),rim]
  })
  m.oval(V(0,.087,.109),V(.019,.015,.004),edge,8,6)
  m.oval(V(0,.087,.112),V(.011,.012,.004),dark,8,6)
  m.oval(V(0,.086,.116),V(.005,.008,.002),hue(0xe76326),8,6)
 }
 const tie=gu?mix(bronze,hue(colours.cloth),.44):bronze
 m.surface(24,4,(u,t)=>{
  const a=2*PI*u,f=(li?1.05:1.005)+.03*sin(t*PI)
  const line=knotY-.36*knotH+(t-.5)*(gu?.019:.012)
  return [V(knotW*f*sin(a),line,knotZ+knotD*f*cos(a)),mix(tie,hue(colours.cloth),t===0||t===1?.51:.04)]
 })
 if(gu||ma){
  const stone=ma?hue(0x556764):hue(0x788f91)
  m.oval(V(0,knotY-.25*knotH,knotZ+knotD),V(.013,.013,.004),tie,10,6)
  m.oval(V(0,knotY-.25*knotH,knotZ+knotD+.004),V(.008,.008,.004),stone,10,6)
 }
 for(const sign of [-1,1]){
  const tip=sign>0?-.087:-.105
  if(le){
   // Gather the front locks into the rear twist, instead of reusing
   // the younger disciple's two looped buns and heavy front braids.
   m.cord([[.061*sign,.127,-.038],[.09*sign,.065,-.071],[.087*sign,-.024,-.086],
    [.074*sign,-.164,-.106],[.087*sign,-.243,-.122]], [.021,.031,.027,.023,0],hair,lock,.94,9,11)
   m.cord([[.064*sign,.116,.018],[.089*sign,.075,.035],[.094*sign,.029,.039],
    [.089*sign,-.016,.035],[.09*sign,-.046,.041]], [.012,.013,.009,.005,0],hair,lock,.57,9,11)
  }else if(moon){
   // Silver forelock and tapered side lengths are separate from the ears.
   // Screen-facing profiles retain the animal ears rather than a human bun.
   const x=sign;
   const base=hue(0xb5b1bf),rim=hue(0xf0e9e9),inside=hue(0xb4849c);
   m.surface(28,20,(u,t)=>{
    const a=u*2*PI,w=.047*(1-t)**.64*(.89+.11*step(t,0,.32)),b=.021*(1-t);
    const lean=.059+.064*t+.006*t*t;
    const p=V(x*(lean+w*sin(a)),.117+.074*t+.013*(1-t)*cos(a),-.020+.019*t+b*cos(a));
    const facing=max(0,cos(a)),inner=step(facing,.52,.90)*step(t,.09,.29)*(1-step(t,.84,.98));
    return [p,mix(mix(base,rim,.35+.38*t+.12*sin(PI*t)),inside,inner*.43)];
   },sign<0)
   const flare=sign>0?1:.76;
   m.cord([[.035*x,.113,.073],[.060*x,.098,.090],[.083*x,.071,.082],
    [.100*x,.028,.057],[.098*x,-.022,.051],[.110*x,-.098,.058]], [.016,.020,.018,.013,.009,0],base,lock,.48,12,22);
   m.cord([[.046*x,.117,-.059],[.084*x,.082,-.065],[.104*x,.007,-.067],
    [.106*x,-.085,-.063],[.117*x,-.167,-.087],[.104*x,-.265*flare,-.125]],
    [.020,.022,.024,.019,.014,0],hair,lock,.73,12,22);
   m.cord([[.044*x,.118,.069],[.069*x,.079,.085],[.090*x,.035,.069],
    [.099*x,-.023,.063],[.110*x,-.085,.068]],
    [.003,.004,.004,.002,0],rim,lock,.43,6,15);
   for(let i=0;i<3;i++){
    const d=i*.007, f=(i-1)*.003;
    m.cord([[x*(.043+d),.103-f,-.075],[x*(.081+d),.048-f,-.081],
      [x*(.096+d),-.060-f,-.086],[x*(.101+d),-.15-f,-.104],
      [x*(.092+d),-.251*flare+f,-.144]],
     [.002,.004,.005,.003,0],hair,mix(base,rim,.73+i*.07),.70,6,16)
   }
   if(sign<0){
    const ornament=hue(0xbe8b64),berry=hue(0x8c4054);
    m.cord([[-.075,.100,-.047],[-.091,.104,-.046],[-.102,.105,-.039]],[.0031,.0041,.001],ornament,ornament,.8,6,7)
    m.oval(V(-.095,.096,-.036),V(.004,.006,.003),berry,8,5)
   }

  }else if(li){
   m.cord([[.095*sign,-.012,-.003],[.104*sign,-.021,-.011],[.108*sign,-.025,-.014]],
    [.0048,.004,.0028],bronze,bronze,.87,7,6)
   m.cord([[.017*sign,.148,-.046],[.084*sign,.153,-.014],[.112*sign,.136,-.004],
    [.11*sign,.109,-.013],[.085*sign,.079,-.044]], [.026,.033,.030,.023,.009],hair,lock,1.1,11,12)
   m.cord([[.082*sign,.097,-.015],[.103*sign,.041,-.022],[.104*sign,-.045,-.039],
    [.085*sign,-.143,-.066],[.098*sign,-.257,-.105]], [.018,.024,.026,.018,0],hair,lock,.83)
   m.cord([[.08*sign,.109,.023],[.098*sign,.028,.054],[.096*sign,-.044,.052],
    [.091*sign,-.116,.042],[.078*sign,-.173,.058],[.087*sign,-.221,.058]],
    [.008,.014,.015,.014,.008,0],hair,lock,.67)
   m.cord([[.043*sign,.128,.046],[.083*sign,.063,.066],[.084*sign,.008,.066],
    [.088*sign,-.046,.058],[.074*sign,tip,.069]], [.019,.011,.006,.004,0],hair,lock,.52)
  }else{
   m.cord([[.059*sign,.113,.008],[.085*sign,.078,.038],[.092*sign,.046,.033],
    [.096*sign,.012,.026],[.093*sign,age?-.033:-.021,.027]], [.017,.013,.009,.006,0],hair,lock,.57)
   m.cord([[.084*sign,.023,-.048],[.091*sign,-.006,-.048],[.086*sign,-.06,-.053],
    [.069*sign,age?-.132:-.091,-.048]], [.018,.017,.014,0],hair,lock,.76)
  }
  if(gu||ma){
   const dye=ma?mix(hair,hue(0xebe4d8),.54):mix(hair,hue(0xb4a9a9),.14)
   m.cord([[.087*sign,.064,.024],[.093*sign,.026,.021],[.091*sign,-.011,.015],[.082*sign,ma?-.063:-.042,.016]],
    [.011,.008,.006,0],hair,dye,.65,6,8)
  }
  if(featured&&!moon){
   const {w}=section(.056)
   const edge=.87*sign
   const r=hairline(edge)
   const root=w*sin(edge)
   m.cord([[root,r+.009,face(root,r+.009)+.006],[.082*sign,.062,.062],
    [.088*sign,.027,.052],[.084*sign,li?-.022:.008,.048]],
    [.008,.008,.005,0],hair,lock,.67,7,9)
  }
 }
 if(moon){
  // Overlapping curtain locks comb away from a single side part. Each
  // lands at a different longitude, so the hairline actually crosses
  // the forehead in silhouette rather than reading as a separate helmet.
  const moonLock=(start:number,span:number,endY:number,half:number,bend:number,shade:number)=>{
   m.surface(11,24,(u,t)=>{
    const r=sin(PI*t),width=half*(.51+.58*r)*(1-t**2.7),
      a=start+span*(.90*t+.10*t*t)+bend*r+(2*u-1)*width,
      y=.149+(endY-.149)*t+.012*r+.004*(2*u-1)*r;
    const {w,z,b}=section(y),q=cos(a),ridge=sin(PI*u),
      lift=.0028+(.011+.001*shade)*r+.0032*ridge*r+.0024*step(t,0,.19);
    const glint=.30+.20*ridge+.15*bell(t-.41,.17)+.09*cos(7*PI*u+t*.9);
    return [V((w+lift)*sin(a),y,depth(w*sin(a),y,q,z,b)+q*lift),mix(hair,lock,glint+.028*shade)];
   },true);
  };
  moonLock(.24,-1.42,.025,.27,-.19,0);
  moonLock(.26,-1.18,.039,.26,-.17,1);
  moonLock(.28,-.90,.053,.23,-.145,2);
  moonLock(.29,-.64,.061,.19,-.12,3);
  moonLock(.32,.78,.050,.25,.08,0);
  moonLock(.34,.99,.036,.21,.10,1);
  moonLock(.37,1.12,.024,.17,.14,2);
  for(const side of [-1,1]){
   const steel=hue(0xc2cad2),soft=hue(0x8393a3)
   m.cord([[side*.104,-.020,.058],[side*.107,-.031,.061],[side*.109,-.041,.061],
     [side*.107,-.056,.063]], [.0025,.004,.0045,.0035],steel,steel,.85,9,12)
   m.oval(V(side*.107,-.044,.065),V(.0034,.008,.0018),soft,8,6)
  }
 }else if(li){
  // Lay the part along the skull, with the root and tip turned into it.
  // Never draw a pin floating over the forehead.
  for(const side of [-1,1]){
   m.surface(7,19,(u,t)=>{
    const a=.17+side*(side<0?1.39:1.08)*t
    const arc=sin(PI*t)
    const y=.109-.033*t**1.44-.013*arc-.021*t**5+(u-.5)*(.012+.024*arc)+
     (side>0?.007:.001)+.003*arc*cos(PI*t)
    const {w,z,b}=section(y),q=cos(a)
    const height=.003+.0051*sin(PI*u)+.00107*cos(u*14+t)*arc+.0034*arc
    const rise=lerp(-.0057,height,step(t,0,.15)*(1-step(t,.9,1))*step(u,0,.23)*(1-step(u,.84,1)))
    return [V((w+rise)*sin(a),y,depth(w*sin(a),y,q,z,b)+q*rise),mix(hair,lock,.3+.21*cos(u*14+t))]
   },side>0)
  }
 }else if(gu||ma){
  const pin=knotY+(ma?.008:.001)
  m.cord([[-.081,pin+.004,knotZ],[-.014,pin+.002,knotZ],[.075,pin-.002,knotZ]],[.0036,.0037,.002],bronze,bronze,1,8)
  m.oval(V(-.08,pin+.004,knotZ),V(.008,.006,.006),bronze,10,5)
 }
 return m.finish()
}
