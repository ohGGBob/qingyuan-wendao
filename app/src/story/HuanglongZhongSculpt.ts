import * as T from 'three'
import {Sculpt} from './HuanglongWitnessArt'
import {makeSupportingRole} from './NascentWitnesses'
import {DuelHand} from './HuanglongDuelHand'

/** Zhong, not Han or Le. Vertex-coloured original game sculpture; no footage,
 * screenshot, network dependency, shader, light, transform or cue ownership.
 * Local +Z is front. Actor and garment stations match the live witness rig. */
const C=(n:number)=>new T.Color(n), V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {sin,cos,exp,max,min,abs,sqrt,PI}=Math
const {lerp,clamp,smootherstep:step}=T.MathUtils, two=2*PI
type Pt=[number,number,number];type Col=T.Color
interface Band{y:number;w:number;d:number;z:number}
const band=(y:number,w:number,d:number,z=0):Band=>({y,w,d,z})
const cmp=(x:number,c:number,h:number)=>exp(-((x-c)**2)/(h*h))
const interpolate=(a:Band[],y:number)=>{
 let k=0;while(k+2<a.length&&y>a[k+1].y)k++
 const m=a[k],n=a[k+1],t=clamp((y-m.y)/(n.y-m.y),0,1)
 return band(y,lerp(m.w,n.w,t),lerp(m.d,n.d,t),lerp(m.z,n.z,t))
}
const pal={skin:C(0xbd947e),lip:C(0x9c655b),warm:C(0xb57f69),brow:C(0x302925),hair:C(0x201f26),
 ink:C(0x272a35),hairLight:C(0x57535b),hat:C(0x333440),hatLight:C(0x42454d),pin:C(0xa15539),
 metallic:C(0xa9a69a),silver:C(0xc6bfb0),gold:C(0xb4a485),eye:C(0x322922),white:C(0xcbc6b6),sclera:C(0xbeb5a2),
 blue:C(0x345b76),blueLight:C(0x47697f),indigo:C(0x3c4560),charcoal:C(0x464748),hem:C(0x344758),
 robeLight:C(0x686663),whiteCloth:C(0xd2cabc),ivory:C(0xe3d9bf),brown:C(0x784932),cord:C(0x9b4d38),jade:C(0x687c70)}
const ring=(b:Band,a:number,fold=0)=>{const f=1+fold*(.68*cos(a*7+b.y*4)+.32*sin(a*11+b.y*3));return V(b.w*sin(a)*f,b.y,b.z+b.d*cos(a)*f)}
const tube=(a:Sculpt,p:Pt[],r:number[],col:Col,col2=col,d=1,n=7)=>a.cord(p,r,col,col2,d,n,p.length*3)
const hw=[
 band(-.111,.001,.001,.050), band(-.107,.026,.032,.044),band(-.096,.046,.045,.037),band(-.082,.061,.062,.024),
 band(-.060,.078,.078,.009),band(-.032,.089,.093,.001),band(-.003,.098,.105,-.007),
 band(.025,.099,.112,-.010),band(.051,.096,.116,-.014),band(.083,.096,.116,-.017),
 band(.111,.094,.110,-.020),band(.136,.083,.101,-.020),band(.153,.068,.079,-.018),band(.164,.003,.008,-.022)]
// Render face & eyelids from the same surface function so eyes do not float in profile.
function front(x:number,y:number){const m=interpolate(hw,y),u=clamp(x/max(.001,m.w),-.999,.999),k=sqrt(1-u*u)
 const q=abs(x),f=step(k,.24,.86)
 let d=.0125*cmp(q,.046,.032)*cmp(y,.043,.022)       // high straight eyebrow shelves
       -.0093*cmp(q,.044,.029)*cmp(y,.018,.015)     // adult superior orbit
       +.0096*cmp(q,.071,.027)*cmp(y,-.009,.029)+.0028*cmp(q,.047,.031)*cmp(y,.005,.009)    // restrained cheek plane
       -.0055*cmp(q,.072,.023)*cmp(y,-.055,.028)-.0030*cmp(q,.025,.007)*cmp(y,-.050,.017)
       +.011*cmp(q,0,.038)*cmp(y,-.056,.022)+.012*cmp(q,.005,.038)*cmp(y,-.093,.014)
       -.0028*cmp(q,.029+.15*max(0,-.035-y),.0044)*cmp(y,-.048,.025)
       +.023*cmp(q,0,.0162)*cmp(y,.018,.047)+.024*cmp(q,0,.019)*cmp(y,-.023,.019)+.0082*cmp(q,.001,.012)*cmp(y,-.029,.012)
       +.016*cmp(q,.020,.008)*cmp(y,-.030,.009)-.004*cmp(q,.014,.011)*cmp(y,-.040,.010)
 // The superior rim is fuller towards the nose, not a dark round socket below a shelf.
 // Support is strictly local: all skin stations outside the anterior orbital rectangle stay put.
 const orbitalMask=step(q,.010,.020)*(1-step(q,.073,.081))*step(y,-.001,.009)*(1-step(y,.051,.062));
 d+=orbitalMask*(.0024*cmp(q,.043,.028)*cmp(y,.019,.015)
    -.00385*cmp(q,.048,.035)*cmp(y,.046,.019)
    +.00265*cmp(q,.030,.018)*cmp(y,.034,.012)-.00115*cmp(q,.065,.017)*cmp(y,.030,.010));
 return m.z+m.d*k+d*f
}
function head(compact:boolean){
 const a=new Sculpt(),h=compact?56:76,rows=compact?44:60
 a.surface(h,rows,(u,t)=>{const ang=u*two,y=lerp(hw[0].y,hw[hw.length-1].y,t),m=interpolate(hw,y),inner=1-.22*step(y,.103,.153),x=m.w*sin(ang)*inner,k=cos(ang),xx=abs(x);
  const z=(k>=0?front(x,y):m.z+m.d*k)*inner
  let color=pal.skin.clone().lerp(pal.warm,.24*cmp(xx,.069,.028)*cmp(y,-.014,.026));
  color.multiplyScalar(1-k*.008-.075*max(0,k)*cmp(xx,.041,.038)*cmp(y,.020,.012)
      -.070*max(0,k)*cmp(xx,.030,.009)*cmp(y,-.049,.020)-.065*max(0,k)*cmp(xx,.048,.028)*cmp(y,.007,.006)
      -.16*max(0,k)*cmp(xx,.014,.007)*cmp(y,-.034,.010)
      -.085*max(0,k)*cmp(xx,.031+.20*max(0,-.035-y),.0048)*cmp(y,-.050,.021)
      -.056*max(0,k)*cmp(xx,.047,.026)*cmp(y,-.001,.004)
      -.045*max(0,k)*cmp(xx,.010,.004)*cmp(y,.043,.016)-.036*max(0,k)*cmp(xx,.005,.023)*cmp(y,-.076,.012))
  return [V(x,y,z),color]})
 const surf=(x:number,y:number,raise=0):Pt=>[x,y,front(x,y)+raise]
 for(const sign of [-1,1]){
  const ear=V(sign*.094,-.007,-.014);a.oval(ear,V(.0165,.031,.019),pal.warm,12,10)
  a.oval(V(sign*.103,-.005,.000),V(.006,.012,.0042),pal.lip,10,7)
  tube(a,[[sign*.100,.016,-.010],[sign*.107,.021,-.006],[sign*.114,.009,-.004],[sign*.113,-.005,-.003],[sign*.104,-.024,-.007]],
   [.001,.0018,.0029,.0028,.0006],pal.skin,pal.warm,.71,6)
  // Each globe has an anterior dome spanning the two canthi.  The iris no longer
  // follows the rake of the face mesh straight into the underside of the brow.
  const s=sign,q0=.019,q1=.069,eyex=.0445*s,ey=.0206;
  const xeye=(t:number)=>s*lerp(q0,q1,t), cy=(t:number)=>.01865+.0027*t;
  const z0=front(xeye(0),cy(0))+.00215,z1=front(xeye(1),cy(1))+.00170;
  const eye=(t:number,v:number):Pt=>{
   const x=xeye(t),k=sin(PI*t),c=cy(t),under=.00685*(.86+.27*t),over=.00905*(1.13-.28*t);
   const y=c+k*lerp(-under,over,v),curve=1-(2*v-1)**2;
   // Analytic convexity in both tangents; a small lid-junction allowance near the
   // canthi prevents the white from clipping into the skin/tear junction.
   // Tilt-compensate the globes at the pupil: both visual axes look forward,
   // not away from one another along the sides of the tapered face.
   const z=lerp(z0,z1,t)+k*(.00665+.00105*(1-2*t)+.00118*curve)+.0275*(t-.50)*k*k;
   return[x,y,max(z,front(x,y)+.00066+.0004*k)]};
  a.surface(compact?18:24,compact?5:7,(t,v)=>{const k=sin(PI*t);return[V(...eye(t,v)),
   C(0xc2b6ab).lerp(C(0xe2d5c4),(.38+.48*k)*(.56+.44*(1-v))) ]},s<0)
  // Neutral, convergent gaze. Iris and pupil stay clipped underneath both lids;
  // the warm reflected lower iris and limbal edge have no emissive material.
  for(const [radius,base,lift] of [[.01045,0x47392f,.00032],[.0081,0x684c38,.00052],[.00455,0x282524,.00074]]){
   a.surface(compact?18:23,compact?5:7,(u,r)=>{const h=2*u-1,x=eyex+radius*h,t=clamp((s*x-q0)/(q1-q0),0,1);
    const yl=eye(t,0)[1],yh=eye(t,1)[1],vv=radius*sqrt(max(0,1-h*h));
    const y=lerp(max(yl+.00020,ey-vv),min(yh-.00021,ey+vv),r),row=clamp((y-yl)/(yh-yl),0,1);
    return[V(x,y,eye(t,row)[2]+lift),C(base).multiplyScalar(.80+.23*(1-r))]})
  }
  {const x=eyex-.00255,y=ey+.0021,t=(s*x-q0)/(q1-q0),v=(y-eye(t,0)[1])/(eye(t,1)[1]-eye(t,0)[1]);
   a.oval(V(x,y,eye(t,v)[2]+.00101),V(.00148,.00108,.00045),C(0xd9d0bf),10,6)}
  // Solid upper pretarsal plate and thinner lower rolled lid, joined at the canthi:
  // the lashes are the edge of a visible fold, never the outline of an empty slit.
  for(const top of [false,true]){
   a.surface(compact?17:23,compact?4:6,(t,v)=>{const e=eye(t,top?1:0),k=sin(PI*t),w=top?v:1-v;
    const breadth=(top?(.0063+.0013*(1-t)):(.0036+.0008*t))*k+.00018;
    const y=e[1]+(top?1:-1)*w*breadth,lip=e[2]+.00073*k+.00010;
    const z=lerp(lip,front(e[0],y)+.00020,w)+.00192*k*sin(PI*w)*(top?1:.69);
    const tone=pal.skin.clone().lerp(pal.warm,(top?.16:.23)+.13*(1-w));
    return[V(e[0],y,z),tone]},s<0)
  }
  const arc=(row:number)=>Array.from({length:9},(_,i)=>{const t=i/8,k=sin(PI*t),p=eye(t,row);p[2]+=.00072*k+.00016;return p});
  tube(a,arc(1),[0,.00049,.0009,.00120,.00132,.00134,.00119,.0007,0],pal.brow,pal.hair,.60,7)
  tube(a,arc(0),[0,.00040,.00049,.00054,.00061,.00059,.00047,.00033,0],
   pal.warm.clone().lerp(pal.lip,.18),pal.warm,.52,6)
  // Upper lid's crease is local flesh in relief, not a second thick painted brow.
  const crease:Pt[]=Array.from({length:8},(_,i)=>{const t=.07+i*.123,p=eye(t,1),k=sin(PI*t);
   return surf(p[0],p[1]+k*(.0065-.0017*t),.00046)});
  tube(a,crease,[0,.00040,.00066,.00079,.00074,.00061,.00039,0],
   pal.skin.clone().lerp(pal.lip,.37),pal.warm,.45,6)
  // A low, mostly straight medial brow supports the deliberate expression. Its
  // denser inner body breaks into a finer temporal tail; no smooth tattoo arch.
  const brow=(t:number,v:number):Pt=>{
   const q=lerp(.0155,.0765,t),x=s*q;
   const yMid=.0390+.00235*t+.0027*sin(PI*t*.77)-.00665*t**3
             -.00060*cmp(t,.145,.19)+.0003*(s>0?1:-1)*sin(PI*t);
   const spread=(.0079-.0021*t)*(.29+.71*step(t,0,.12))*(1-step(t,.69,1));
   const y=yMid+(v-.49)*spread;
   return surf(x,y,.0008+.00116*sin(PI*v)*(.4+.6*sin(PI*t)))};
  a.surface(compact?18:25,compact?4:5,(t,v)=>{const edge=(1-abs(2*v-1)),hairline=.051*cos(2*PI*(22*t-.65*v))+.035*sin(2*PI*(13*t-v));
   return[V(...brow(t,v)),pal.brow.clone().lerp(pal.hair,.14+.27*edge)
    .lerp(pal.warm,.085+.085*(1-edge)+hairline)]},s<0)
  for(let j=0;j<(compact?4:6);j++){
   const t=.11+j*(compact?.145:.093),p0=brow(t,.24),p1=brow(t+.028,.52),p2=brow(t+.073,.78);
   p0[2]+=.00055;p1[2]+=.00057;p2[2]+=.00020;
   tube(a,[p0,p1,p2],[.00009,.00034,0],pal.brow,pal.hair,.50,5)
  }
  // Two individual ala marks in the inferior plane rather than painted tip dots.
  tube(a,[surf(.009*s,-.034,.0015),surf(.015*s,-.0358,.0021),surf(.021*s,-.0352,.0022),surf(.024*s,-.0337,.0007)],
   [.0002,.0017,.00155,0],C(0x784f43),pal.lip,.55)
  // Narrow, neatly groomed split moustache and short under-lip hair visible in the labelled art.
  a.surface(16,4,(u,t)=>{const x=s*(.003+.0268*u),y=lerp(-.0498,-.0444,t)-.0068*u**1.54+(.0028*u**3)*(1-t);
   return [V(...surf(x,y,.0023*(1-abs(2*t-1))+.0015)),pal.lip.clone().lerp(pal.brow,.42+.36*sin(PI*t)*sin(PI*u))]},s<0)
  // Silver hoop hangs below ear and catches side- and back-light at a real angle.
  a.surface(7,21,(u,t)=>{const an=two*t,d=two*u,r=.013*(1+.09*cos(an)),margin=.00165;
   return [V(s*(.105+.0032*sin(an)+margin*cos(d)),-.048+(r+margin*sin(d))*cos(an),
    -.013+(r+margin*sin(d))*sin(an)),pal.silver.clone().lerp(pal.metallic,.4+.3*sin(d))]})
  a.oval(V(.104*s,-.069,-.014),V(.0033,.0072,.0035),pal.silver,8,7)
 }
 for(const isUpper of [false,true]){
  a.surface(28,6,(u,t)=>{const x=lerp(-.028,.028,u),q=abs(2*u-1),center=-.0594-.0010*q+.0011*cmp(q,.29,.20);
   const top=center+(.003+.0019*cmp(q,.28,.18))*(1-q*q),bottom=center-.0045*(1-q*q);
   const y=lerp(isUpper?center:bottom,isUpper?top:center,t),profile=sin(PI*t)*(1-q*q);
   return[V(...surf(x,y,.0018+.0014*profile)),pal.warm.clone().lerp(pal.lip,isUpper?.90-.12*t:.69-.15*profile)]})
 }
 const path:Pt[]=[surf(-.028,-.061,.0017),surf(-.017,-.059,.0024),surf(-.006,-.058,.0030),surf(0,-.059,.0032),
 surf(.006,-.058,.003),surf(.017,-.059,.0024),surf(.028,-.061,.0017)];
 tube(a,path,[.0003,.0015,.0016,.00125,.0016,.0015,.0003],C(0x754c46),pal.lip,.58)
 tube(a,[surf(-.019,-.063,.001),surf(0,-.0655,.0026),surf(.019,-.063,.001)],[0,.0030,0],pal.lip,pal.warm,.55)
 for(let j=-5;j<=5;j++){const x=j*.00124,d=abs(j/5);
  tube(a,[surf(x,-.0773+.0015*d,.0011),surf(x*.78,-.082+.0022*d,.0012),surf(x*.67,-.086+.0031*d,.0002)],
  [.00058,.00072,0],pal.lip.clone().lerp(pal.brow,.58),pal.warm,.80,5)}
 // Black scholar's gauze crown: a smooth front band and a cloth pouch folded
 // backwards above the original transverse pin. The labelled design looks
 // slightly higher on one side; the forehead edge is a shallow arc, not a V.
 // This is an original silhouette study, not a claim of a traced episode model.
 const cap=[band(.067,.097,.112,-.015),band(.073,.101,.117,-.015),band(.092,.102,.118,-.016),band(.117,.099,.113,-.020),
  band(.132,.092,.106,-.026),band(.144,.083,.092,-.034),band(.158,.087,.084,-.044),band(.184,.079,.074,-.050),
  band(.204,.053,.053,-.055),band(.217,.017,.020,-.059),band(.2190,.001,.001,-.060)];
 const capPoint=(b:Band,i:number,phi:number,fold:number)=>{
  const p=ring(b,phi,fold),h=i/(cap.length-1),sx=sin(phi),cz=cos(phi);
  const pouch=step(h,.42,.95),edge=1-step(h,.72,1),waist=cmp(h,.545,.106);
  // Broader lower band, a tucked waist and a slightly off-centre upper ridge;
  // a coherent single crease, shared by shell and rolled edges. Fade its angular
  // variation at the apex instead of dragging the tiny final ring into a spike.
  p.x-=.0140*pouch;
  p.y+=edge*(.0072*max(0,cz)-.0028*sx-.0024*max(0,cz)**4)
      +waist*(.0042*sx-.0030*cz+.0011*sx*cz)
      -.0071*pouch*edge*sx;
  p.z-=.0018*waist*(1-cz*cz);
  return p;
 };
 a.surface(compact?52:82,cap.length-1,(u,t)=>{const i=Math.round(t*(cap.length-1)),p=capPoint(cap[i],i,u*two,.003);
  return [p,(i<=3?pal.hat:pal.ink).clone().lerp(pal.hatLight,.16+.11*cos(u*two*3+t)).multiplyScalar(i<=2?.81+.17*sin(29*two*u-.6*t)**2:.91+.09*cos(u*two*9+.72*t))]})
 for(const i of [1,4,5]){const b=cap[i];a.surface(38,2,(u,t)=>{const p=capPoint({...b,w:b.w+.0008,d:b.d+.0008},i,u*two,.002);p.y+=(t-.5)*.003;
  return[p,i===4?pal.hair:pal.hatLight]})}
 tube(a,[[-.119,.151,-.044],[-.078,.151,-.036],[.029,.159,-.039],[.117,.167,-.045]],
  [.001,.0030,.0034,.0020],pal.pin,C(0xaf6946),.9,9)
 a.oval(V(.117,.167,-.045),V(.005,.0038,.006),pal.pin,10,7)
 // Fan of straight long black hair visible underneath the cap and over the collar.
 for(let k=-4;k<=4;k++){const f=k/4,x=f*.068;
  const path:Pt[]=[[x,.112,-.089],[f*.095,.043,-.093],[f*.095,-.068,-.095],[f*.109,-.171,-.099],
   [f*.139,-.269,-.096],[f*.13,-.336+abs(f)*.069,-.076]];
  tube(a,path,[.009,.026,.028,.026,.017,.001],pal.hair,pal.ink,.52,compact?7:9)}
 for(const s of [-1,1]){
  const path:Pt[]=[[.084*s,.086,-.028],[.091*s,.042,-.033],[.102*s,-.049,-.045],
    [.112*s,-.119,-.019],[.114*s,-.190,.063],[.124*s,-.260,.096],[.108*s,-.335,.114],[.099*s,-.422,.120],[.116*s,-.492,.116],[.120*s,-.520,.113]]
  tube(a,path,[.008,.016,.016,.015,.013,.011,.010,.009,.005,.0002],pal.hair,pal.hairLight.clone().lerp(pal.hair,.57),.42)
 }
 return a.finish()
}
function layer(a:Sculpt,stations:Band[],dye:Col,fold:number,compact:boolean,accent?:Col){
 a.surface(compact?32:48,stations.length-1,(u,t)=>{const b=stations[Math.round(t*(stations.length-1))],phi=two*u,p=ring(b,phi,fold);
  return[p,dye.clone().lerp(accent||dye,.19*(.5+.5*cos(5*phi+t))).multiplyScalar(.92+.08*cos(phi*7+b.y*4))]})
}
const torso=[band(-.057,.121,.090),band(.016,.129,.101),band(.099,.140,.107),band(.204,.153,.106),
 band(.322,.168,.109),band(.414,.193,.109),band(.459,.193,.098),band(.492,.145,.083),band(.521,.070,.061),band(.538,.060,.058)]
const skirt=[band(.099,.241,.151,-.026),band(.13,.233,.148,-.019),band(.265,.218,.144,-.017),band(.54,.180,.136,-.004),
 band(.740,.150,.116),band(.885,.130,.100),band(.974,.130,.103)]
function applique(a:Sculpt,k:(u:number,t:number)=>T.Vector3,c:Col,c2:Col,n:number,m:number,rev:boolean){
 a.surface(n,m,(u,t)=>[k(u,t),c.clone().lerp(c2,.12+.21*u+.18*t)],rev)
}
function upper(compact:boolean){
 const a=new Sculpt();layer(a,torso,pal.blue,.026,compact,pal.blueLight)
 a.oval(V(0,.548,.001),V(.052,.092,.054),pal.skin,18,11)
 const at=(angle:number,y:number,lift=.004)=>{const p=ring(interpolate(torso,y),angle,.026);p.x+=sin(angle)*lift;p.z+=cos(angle)*lift;return p}
 // White undercollar with a geometric blue/pewter band placed directly on the curved front.
 a.surface(15,20,(u,t)=>{const y=lerp(.424,.537,t),half=.005+.74*t;
  return[at(lerp(-half,half,u),y,.0046),pal.whiteCloth.clone().lerp(pal.ivory,.14+.13*u)]});
 for(const s of [-1,1]){
  const run=(u:number,t:number)=>{const end=s>0?-.74:.002;return at(lerp(s*.74,end,t)+.18*(u-.5),lerp(.530,s>0?.303:.433,t),.0075+(s>0?.002:0))};
  applique(a,run,pal.indigo,pal.ink,4,22,true);
  const border=(u:number,t:number)=>{const p=run(.09+u*.096,t);p.z+=.0008;return p};applique(a,border,pal.metallic,pal.blueLight,2,19,true)
 }
 // Long charcoal sleeveless outer robe leaves a clearly visible column of blue, not the green doublet.
 for(const s of [-1,1]){
  const edge=(t:number)=>s*(.54+.06*sin(PI*t)+.16*t**3);
  const atPanel=(u:number,t:number)=>{const angle=lerp(edge(t),s*PI,u),y=lerp(-.047,.522,t);
   const p=at(angle,y,.010+.003*cos(u*PI*5));p.y-=.029*u*t**3;p.x+=s*.022*sin(PI*u)*cmp(t,.88,.22);return p}
  applique(a,atPanel,pal.charcoal,pal.robeLight,19,23,s<0)
  const facing=(u:number,t:number)=>{const p=atPanel(lerp(.001,.095,u),t);p.z+=.0018;return p}
  applique(a,facing,pal.ink,pal.indigo,3,23,s<0)
  for(let i=0;i<3;i++){
   const p0=.914-.065*i;
   const sew=(u:number,t:number)=>{const p=atPanel(.18+.54*u,p0+.020*sin(u*PI*2)+.012*t);p.multiply(new T.Vector3(1.009,1,1.012));return p}
   applique(a,sew,pal.ink,pal.hatLight,11,2,s<0)
  }
 }
 // The official standing design has a nested rhombus with a red stone on the lower collar.
 const jewel=(x:number,y:number,w:number,h:number,high:number,c:Col)=>{
  const cx=x,cy=y;const ringPts:Pt[]=[[cx,cy+h,0],[cx+w,cy,0],[cx,cy-h,0],[cx-w,cy,0],[cx,cy+h,0]]
  a.surface(4,4,(u,t)=>{const pt=ringPts[Math.round(4*u)],xx=lerp(cx,pt[0],t),yy=lerp(cy,pt[1],t),b=interpolate(torso,yy);
   const angle=Math.asin(clamp(xx/b.w,-.95,.95)),p=at(angle,yy,high+.003*(1-t));return[p,c.clone().multiplyScalar(.86+.14*(1-t))]})
 }
 for(let j=0;j<5;j++){const t=j/4,x=lerp(-.026,.098,t),y=lerp(.282,.425,t);jewel(x,y,.0084,.0099,.0098,pal.metallic);jewel(x,y,.0052,.0066,.0113,pal.ink)}
 {const x=-.031,y=.271;jewel(x,y,.036,.050,.011,pal.ink);jewel(x,y,.032,.046,.014,pal.gold);jewel(x,y,.027,.039,.017,pal.indigo);
  jewel(x,y,.021,.032,.019,pal.metallic);jewel(x,y,.015,.024,.021,pal.ink);jewel(x,y,.009,.015,.024,C(0x9c593d))}
 for(let j=0;j<3;j++){
  const path=(u:number,t:number)=>{const y=lerp(.117+j*.012,.224+j*.045,t),ph=lerp(-.56,.52,t)+.034*(u-.5);
    return at(ph,y,.0024+(1-abs(2*u-1))*.0012)};
  applique(a,path,pal.blue.clone().multiplyScalar(.82),pal.blueLight,3,14,false)
 }
 const belt=[band(.016,.137,.114),band(.031,.140,.118),band(.045,.141,.119),band(.078,.140,.118),band(.090,.138,.117),band(.101,.139,.116)];
 layer(a,belt,pal.brown,.017,compact,pal.cord)
 // Separate sloping cape yoke meets the arm at its true shoulder rather than ending at a detached hub.
 for(const side of [-1,1]){
  const strip=(u:number,t:number)=>{const start=.49*Math.PI+lerp(-1.06,.98,u),a0=side*start;
   const inner=at(a0,.511,.001),outer=V(side*(.190+.049*sin(start)),.438+.021*(1-sin(start)),-.005+.069*cos(start));
   const k=inner.lerp(outer,t);k.y+=.007*sin(PI*t);return k}
  applique(a,strip,pal.charcoal,pal.robeLight,18,7,side>0);
  for(let n=0;n<3;n++){
   const stitch=(u:number,t:number)=>{const k=strip(.10+.12*n+.36*u,.19+.15*n+.20*sin(PI*u)+t*.028);
    k.y+=.0015;return k};applique(a,stitch,pal.hat,pal.robeLight,12,2,side>0)
  }
 }
 for(const y of [.020,.088])layer(a,[band(y,.141,.120),band(y+.006,.141,.120)],pal.jade,.01,compact,pal.gold)
 a.oval(V(.015,.063,.122),V(.033,.009,.004),pal.gold,14,7)
 return a.finish()
}
function hem(compact:boolean){
 const a=new Sculpt();layer(a,skirt,pal.whiteCloth,.073,compact,pal.ivory)
 const panel=(f:(ang:number)=>number,lo:number,hi:number,c:Col,c2:Col,rad:number)=>{
  a.surface(compact?27:43,21,(u,t)=>{const ang=lerp(lo,hi,u),y=lerp(f(ang),.977,t),b=interpolate(skirt,y),p=ring(b,ang,.057);
   p.x+=rad*sin(ang);p.z+=rad*cos(ang);return[p,c.clone().lerp(c2,(.45+.36*cos(ang*7+y*1.7))*(1-.44*t))]})}
 panel(a=>.215+.067*sin(a-.20)+.030*cos(a*2),0,two,pal.blue,pal.indigo,.003)
 for(const s of [-1,1]){
 const low=(an:number)=>.105+.035*cos(an*1.7-.79*s)+.083*(1-abs(sin(an)))**2;
 panel(low,s>0?.68:-PI,s>0?PI:-.68,pal.charcoal,pal.hem,.016)
 panel(low,s>0?.68:-.833,s>0?.833:-.68,pal.ink,pal.indigo,.0195)
 }
 // Amulets and cinnamon-red tassel cluster on one side of the sash; not new combat props.
 const at=(x:number,y:number,lift=.011):Pt=>{const b=interpolate(skirt,y),ang=Math.asin(clamp(x/b.w,-.99,.99)),p=ring(b,ang,.057);return[x,y,p.z+lift]}
 tube(a,[at(.069,.955,.027),at(.067,.892,.018),at(.077,.838),at(.068,.775)], [.003,.006,.004,.003],pal.cord,pal.brown,.75)
 for(const [x,y,r] of [[.068,.875,.017],[.082,.814,.016],[.074,.784,.012]]){
  a.oval(V(...at(x,y,.019)),V(r,r*1.05,.005),pal.gold,13,7);a.oval(V(...at(x,y,.025)),V(r*.64,r*.65,.003),pal.jade,10,6)}
 tube(a,[at(.074,.785,.020),at(.079,.735),at(.078,.672),at(.083,.625)],[.002,.008,.007,.002],pal.cord,C(0xb76c42),.52,8)
 return a.finish()
}
function shoulder(compact:boolean){
 const a=new Sculpt();layer(a,[band(-.30,.072,.068),band(-.268,.078,.072,-.005),band(-.203,.084,.076,-.006),
 band(-.103,.088,.075,-.008),band(-.032,.084,.070,-.007),band(.005,.073,.062,-.006),band(.017,.055,.053),band(.022,.002,.002)],pal.charcoal,.059,compact,pal.robeLight)
 return a.finish()
}
function cuff(compact:boolean){
 const a=new Sculpt();
 // Wide outside, slim ivory under-sleeve. The wrist and prop-gripping fingers stay outside the opening.
 const c=[band(-.206,.117,.092,-.018),band(-.195,.114,.091,-.018),band(-.127,.101,.085,-.014),band(-.045,.089,.078,-.006),band(.024,.080,.071),band(.046,.069,.063)];
 layer(a,c,pal.indigo,.056,compact,pal.robeLight);
 a.surface(32,3,(u,t)=>{const phi=two*u,p=ring(band(lerp(-.199,-.206,t),lerp(.117,.048,t),lerp(.092,.043,t),lerp(-.016,.005,t)),phi,.050);
 return[p,pal.ink.clone().lerp(pal.whiteCloth,.28*t)]},true)
 layer(a,[band(-.229,.040,.033,.005),band(-.224,.049,.044,.005),band(-.195,.058,.053),band(-.172,.056,.051)],pal.whiteCloth,.037,compact,pal.ivory)
 return a.finish()
}
// Net fingers curl around a vertical knot. Basket is supported from underneath,
// never gripped through its wall. Only finger morph + wrist mesh orientation change;
// the two-bone chain, wrist anchor and the prop timeline remain owned by the scene.
class ScholarGrip extends DuelHand {
 private readonly palmAxis=new T.Quaternion(); private readonly handMatrix=new T.Matrix4()
 private readonly upW=V(0,1,0);private readonly wristX=V();private readonly wristY=V()
 private readonly armToWorld=new T.Quaternion()
 constructor(private readonly joint:T.Group,private readonly holdsNet:boolean,side:number,m:T.Material,small:boolean){
  super(joint,side,pal.skin,m,false,small)
 }
 override seal(amount:number){
  const m=this.mesh,weights=m.morphTargetInfluences!;
  weights[0]=0;weights[1]=this.holdsNet?.76:.12+.10*clamp(amount/.51,0,1)
  if(this.holdsNet)return;
  this.joint.updateWorldMatrix(true,false);this.joint.getWorldQuaternion(this.armToWorld)
  this.wristY.set(0,1,0).applyQuaternion(this.armToWorld);this.wristY.y=0
  if(this.wristY.lengthSq()<1e-8)this.wristY.set(0,0,-1);this.wristY.normalize()
  this.wristX.crossVectors(this.wristY,this.upW).normalize()
  this.palmAxis.setFromRotationMatrix(this.handMatrix.makeBasis(this.wristX,this.wristY,this.upW))
  m.quaternion.copy(this.armToWorld.invert()).multiply(this.palmAxis)
 }
}
const replace=(m:T.Mesh,g:T.BufferGeometry,name:string)=>{m.geometry.dispose();m.geometry=g;m.name=name}
const direct=(o:T.Object3D)=>{const m=o.children.find(x=>x instanceof T.Mesh);if(!(m instanceof T.Mesh))throw Error('Zhong expected the original witness rig mesh');return m}
export function makeZhongScholar(compact:boolean){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.84});
 const actor=makeSupportingRole('仲神师',{coat:0x41454c,cloth:0x35556f,trim:0x9d937e,skin:0xbd947e,hair:0x252531},mat,false,false,compact?20:30)
 replace(direct(actor.head),head(compact),'仲神师 · 中年儒生/黑纱冠横簪');
 replace(direct(actor.upper),upper(compact),'仲神师 · 黛蓝交领与炭灰外袍');
 replace(actor.skirt,hem(compact),'仲神师 · 双层衣摆/腰间坠饰');
 for(const arm of actor.arms){
  replace(direct(arm.shoulder),shoulder(compact),'仲神师 · 阔袖');
  replace(direct(arm.elbow),cuff(compact),'仲神师 · 宽袖与月白内袖');
  const hand=new ScholarGrip(arm.elbow,arm.side<0,arm.side,mat,compact);
  hand.mesh.name='仲神师 · '+(arm.side<0?'执网手':'托篮手');arm.hand=hand
 }
 return actor
}
