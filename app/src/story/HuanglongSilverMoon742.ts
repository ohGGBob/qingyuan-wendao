import * as T from 'three';
import {makeSupportingRole} from './NascentWitnesses';
import {Sculpt,portraitTone} from './HuanglongWitnessArt';
import {DuelHand} from './HuanglongDuelHand';
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),C=(n:number)=>new T.Color(n);
const {cos,sin,PI}=Math,TAU=2*PI,{lerp,smootherstep:s}=T.MathUtils;
const silk=C(0xd5e0e8),hem=C(0x8196ab),plum=C(0x88394b),depth=C(0x49475a),light=C(0xe9e9e8),silver=C(0xc1d3e0),jade=C(0xd0a37e);
const rgb=(a:T.Color,b:T.Color,t:number)=>a.clone().lerp(b,t);
type Row=[number,number,number,T.Color,number?,number?];
function tube(m:Sculpt,rows:Row[],n=40,flute=.018){
 m.surface(n,rows.length-1,(u,t)=>{const [y,w,d,c,h=0,ox=0]=rows[Math.round(t*(rows.length-1))],a=u*TAU;
  const q=cos(7*a+y*.4)+.27*sin(11*a+y*3),radius=1+flute*q;
  return [V(ox+w*radius*sin(a),y,h+d*radius*cos(a)),c.clone().multiplyScalar(1+flute*1.7*q)];
 });
}
function skirt(){
 const m=new Sculpt();
 // An offset blue-grey inside skirt can be seen only where the two
 // pale front panels part. Do not turn the thigh/joint into a painted tube.
 const sample=(a:number,t:number,raise=0)=>{
  const low=1-t,w=lerp(.264,.119,t),d=lerp(.164,.100,t),fold=(.008+.007*low)*(sin(8*a+t)+.4*cos(13*a-1.6*t))*Math.max(.08,low);
  const face=.5+.5*cos(a),left=.5+.5*sin(a),tail=1-face;
  const bottom=.265+.285*face**.62+.077*left-.04*tail**3;
  return V((w+fold+raise)*sin(a)-.018*low**2,lerp(bottom,.938,t)-low**3*(.046*tail+.018*sin(3*a)),(d+fold+raise)*cos(a)-.049*low**2);
 };
 m.surface(56,18,(u,t)=>{const a=TAU*u,p=sample(a,t);return[p,rgb(depth,hem,.62*t+.23*(.5+.5*sin(8*a+t)))];});
 for(const side of [-1,1]){
  const ang=(q:number,t:number)=>side*lerp(.15+.39*(1-t)**2+.10*sin(PI*t),2.99,q);
  m.surface(36,20,(u,t)=>{const a=ang(u,t),z=sample(a,t,.012),edge=Math.min(u,1-u);
   return[z,rgb(silk,hem,.31*(1-s(edge,0,.10))+.17*(.5+.5*cos(9*a+2*t)))];},side<0);
  m.surface(3,25,(u,t)=>{const a=ang(u*.022,t),z=sample(a,t,.014);return[z,u>.60?light:hem];},side<0);
  m.surface(34,3,(u,t)=>{const a=ang(u,.049+.016*t),z=sample(a,.049+.016*t,.013);return[z,t>.45?silver:plum];},side<0);
  // Spun-leaf embroidery climbs the low hem; its highlights follow
  // the folded surface instead of drawing flat decals through it.
  for(let j=0;j<7;j++){
   const angle=side*(.59+j*.34);
   m.surface(4,10,(x,f)=>{const a=angle+side*(.078*f+.045*(2*x-1)*sin(PI*f));
    const t=.095+.16*f+.014*sin(angle*3);return[sample(a,t,.016),rgb(hem,silver,.37+.49*x)];},side<0);
  }
 }
 // A single narrow blue-plum sash falls off-centre from the belt to
 // the inner skirt; the body/legs do NOT inherit its cross-wind swing.
 m.surface(8,20,(u,t)=>{const a=-.67+.13*sin(PI*t)+.135*(2*u-1)*(1.12-.53*t);
  const h=.15+t*.82,p=sample(a,h,.026+.014*sin(PI*t));p.y-=.27*(1-t)**2+.035*u*(1-t)**2;
  return[p,u<.10||u>.90?silver:rgb(plum,depth,.26*t)];});
 for(const side of [-1,1])m.surface(7,24,(u,t)=>{
  const a=side*(.74+.14*sin(PI*t))+(u-.5)*.080;
  const p=sample(a,.07+.88*t,.021+.016*sin(PI*t));
  p.y-=(side<0?.25:.17)*(1-t)**2;
  // The strip runs from lower to upper hem and u always increases in
  // azimuth, even on the longer left drop. Both outsides wind alike.
  return [p,u<.13||u>.87?plum:depth];
 });
 return m.finish();
}
function bodice(skin:T.Color){
 const m=new Sculpt();
 const rows:Row[]=[[-.029,.122,.103,depth],[.032,.129,.106,plum],[.051,.136,.112,plum],[.082,.134,.108,plum],[.105,.125,.102,depth],[.13,.129,.104,hem],[.20,.151,.116,silk],[.32,.161,.119,silk],[.41,.162,.116,silk],[.456,.162,.107,silk],[.479,.148,.095,silk],[.500,.126,.077,silk],[.526,.060,.058,silver]];
 tube(m,rows,44);
 // Small fur-edge collar, integrated into the neck and back, not a rigid ring.
 m.surface(40,7,(u,t)=>{const a=.23+u*(TAU-.46),q=cos(a),r=sin(PI*t),comb=cos(17*a)+.30*cos(27*a+3*t);
  const h=.480+.043*(1-q)*.5+.019*t;
  return[V((.097-.040*t+.012*r+.003*r*comb)*sin(a),h+.003*r*comb,(.111-.028*t+.009*r)*q),rgb(silk,light,.34+.34*r+.12*comb)];
 });
 // Collar arcs wrap behind the shoulder; the crossed lapels follow
 // the actual front depth at each station, so they cannot float.
 const front=(x:number,y:number,out:number)=>{let j=0;while(j<rows.length-2&&rows[j+1][0]<y)j++;
  const a=rows[j],b=rows[j+1],f=T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1),w=lerp(a[1],b[1],f),d=lerp(a[2],b[2],f);
  return V(x,y,d*Math.sqrt(Math.max(.04,1-(x/w)**2))+out);};
 for(const side of [-1,1])m.surface(8,27,(u,t)=>{const y=.502-.378*t;
  const x=side*(.051-.140*t+.019*sin(PI*t))+(u-.5)*(.038+.012*sin(PI*t));
  return[front(x,y,side<0?.014:.010),u<.15?jade:u>.83?light:rgb(plum,hem,.20+.32*t)];},true);
 for(const side of [-1,1])m.surface(16,9,(u,t)=>{const a=side*(.20+1.49*u+.32*t),th=.93+.12*t;
   const y=.454+.064*(1-u)-.037*t;
   // Unlike the upward bodice rings these yokes descend from the collar.
   // Mirror their winding, not the shared single-sided cloth material.
   return[V(.170*sin(a)*th,y,.112*cos(a)*th+.005),rgb(hem,silver,.25+.67*(1-t))];},side>0);
 m.oval(V(0,.548,.004),V(.048,.088,.048),skin.clone().multiplyScalar(.92),20,9);
 m.oval(V(-.053,.061,.112),V(.015,.012,.008),jade,14,8);
 m.oval(V(-.053,.061,.120),V(.007,.008,.004),plum,14,8);
 return m.finish();
}
function upperSleeve(side:number){
 const m=new Sculpt();
 tube(m,[[-.307,.048,.044,hem],[-.295,.056,.056,silk],[-.27,.063,.067,silk],[-.223,.066,.066,silk],[-.129,.068,.067,silk],[-.053,.071,.069,silk,0,-.006*side],[-.017,.076,.072,silver,0,-.016*side],[.016,.066,.057,silk,0,-.016*side],[.045,.012,.015,silk,0,-.022*side]],32,.032);
 return m.finish();
}
function lowerSleeve(){
 const m=new Sculpt();
 tube(m,[[-.223,.038,.035,hem],[-.214,.039,.037,plum],[-.204,.052,.043,silver],[-.18,.060,.057,hem],[-.10,.069,.064,silk],[-.02,.066,.058,silk],[.027,.057,.048,silk]],28);
 // Broad bell cuff on the trailing side, cut high at the thumb so
 // the five-finger seal remains readable from both banks.
 m.surface(42,12,(u,t)=>{const a=TAU*u,b=.5*(1-cos(a)),drop=.045*b+.014;
  const w=lerp(.087,.059,t),d=lerp(.100,.058,t),pleat=.004*(1-t)*cos(6*a+t);
  const p=V((w+pleat)*sin(a),lerp(-.186-drop,-.042,t),-.022*(1-t)+(d+pleat)*cos(a));
  return [p,t<.10?plum:t<.19?silver:t<.25?jade:rgb(silk,hem,.12+.18*b)];});
 return m.finish();
}
function hose(){
 const m=new Sculpt();
 tube(m,[[-.403,.048,.048,depth],[-.367,.049,.055,depth],[-.28,.055,.059,silk],[-.16,.064,.066,silk],[-.035,.069,.072,hem],[.025,.058,.058,depth]],24,.013);
 return m.finish();
}
function greave(){
 const m=new Sculpt();const rows:Row[]=[[-.392,.046,.046,depth],[-.341,.043,.046,silk],[-.322,.049,.054,depth],[-.287,.048,.052,light],[-.18,.054,.053,silk],[-.094,.055,.054,silk],[-.074,.060,.059,hem],[-.057,.059,.059,silver],[-.046,.056,.055,depth],[.013,.049,.047,silk]];
 tube(m,rows,28,.012);
 for(const side of [-1,1])m.surface(16,2,(u,t)=>{const a=u*TAU, y=-.309+side*.016*sin(a)+.011*t;
  return [V(.050*sin(a),y,.057*cos(a)),t>.83?silver:depth];});
 return m.finish();
}
function moonBoot(side:number){
 const m=new Sculpt();
 m.oval(V(0,-.018,.042),V(.049,.052,.100),silver,24,12);
 m.oval(V(0,-.056,.044),V(.050,.014,.103),depth,22,10);
 m.oval(V(side*.041,-.002,.023),V(.009,.016,.009),plum,11,9);
 return m.finish();
}
function replace(mesh:T.Mesh,geo:T.BufferGeometry){const old=mesh.geometry;mesh.geometry=geo;old.dispose();}
function bodyMesh(group:T.Group){const o=group.children.find(c=>c instanceof T.Mesh);if(!(o instanceof T.Mesh))throw Error('Huanglong supporting rig: missing cloth section');return o;}
// EP195 (handoff, ~09:29): a little oxidised silver sleeve gathers each
// cheek lock. The hair regains volume *below* the sleeve; neither is an earring.
// Keep this attachment specific to the Huanglong 742 costume and its disposal tree.
function cheekTies742(){
 const m=new Sculpt(), pearl=C(0xc3c8d3), shade=C(0x9da5b5), iron=C(0x454d5b), lip=C(0x707987);
 for(const side of [-1,1]){
  const fall=side<0?.002:-.001;
  // Bottom to scalp: y, distance from midline, z, horizontal/depth radii, material.
  // More than one hair below a single sleeve, not two cylindrical sticks.
  type Station=[number,number,number,number,number,number];
  const rows:Station[]=[
   [-.109+fall,.108,.066,.0007,.0007,0],[-.098+fall,.105,.067,.0035,.003,0],
   [-.081+fall,.100,.069,.013,.006,0],[-.063+fall,.097,.069,.017,.009,0],
   [-.044+fall,.093,.070,.013,.008,0],[-.030+fall,.092,.071,.0070,.0056,0],
   [-.026+fall,.092,.071,.0068,.0059,0],[-.0255+fall,.092,.071,.0084,.0069,2],
   [-.0235+fall,.092,.071,.0087,.0070,2],[-.022+fall,.092,.071,.0080,.0067,1],
   [-.006+fall,.093,.072,.0076,.0064,1],[-.0035+fall,.093,.072,.0080,.0069,2],
   [-.002+fall,.093,.072,.0080,.0069,2],[-.0015+fall,.093,.072,.0066,.0058,0],
   [.012,.094,.073,.0095,.0072,0],[.037,.093,.070,.012,.008,0],
   [.056,.087,.077,.007,.005,0],[.067,.084,.080,.0008,.001,0]
  ];
  m.surface(16,rows.length-1,(u,t)=>{
   const i=Math.round(t*(rows.length-1)),[y,x,z,rx,rz,k]=rows[i],a=TAU*u;
   const hair=k===0,comb=cos(5*a+1.1*t)+.31*cos(9*a+1.9*t);
   const fluting=hair?1+.063*comb:1;
   return [V(side*x+rx*sin(a)*fluting,y,z+rz*cos(a)*fluting),
    hair?rgb(shade,pearl,.55+.18*comb+.10*cos(a)):
      (k===2?lip:iron).clone().multiplyScalar(.95+.055*cos(a))];
  });
 }
 return m.finish();
}

export function make742Moon(compact:boolean){
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:0});
 const skin=portraitTone('银月',0xefcabc);
 const actor=makeSupportingRole('银月',{coat:0xd8cdd0,cloth:0xe7e2e0,trim:0xc59772,skin:0xefcabc,hair:0xb7b2c0},material,true,false,compact?26:38);
 const ties=new T.Mesh(cheekTies742(),material);ties.name='银月 · 黄龙山鬓束';actor.head.add(ties);
 const bod=bodice(skin);
 replace(actor.skirt,skirt());replace(bodyMesh(actor.upper),bod);actor.skirt.name='银月 · 破幅双裾';
 for(const a of actor.arms){
  replace(bodyMesh(a.shoulder),upperSleeve(a.side).scale(.92,1,.92));replace(bodyMesh(a.elbow),lowerSleeve().scale(.93,1,.93));
  a.hand=new DuelHand(a.elbow,a.side,skin,material,false,compact);a.hand.mesh.name='银月 · '+(a.side<0?'右手':'左手');
 }
 for(const l of actor.legs){replace(bodyMesh(l.hip),hose());replace(bodyMesh(l.knee),greave());replace(bodyMesh(l.ankle),moonBoot(l.side));}
 // Two neighbouring waist bands of the drawn bodice, not its hidden body centre.
 // Anchor at the seam on the outside flank, just forward of the lateral seam; derive the face and the travel
 // direction of four fingers from that same sloping cloth. No new render node.
 const pos=bod.getAttribute('position'), sectors=44, k=37;
 const hem=(row:number,col:number)=>new T.Vector3().fromBufferAttribute(pos,sectors*row+col);
 const t=(.069-.051)/(.082-.051), at=(col:number)=>hem(2,col).lerp(hem(3,col),t);
 const edge=at(k+1).sub(at(k-1)).normalize(), above=hem(3,k).sub(hem(2,k)).normalize();
 const inside=new T.Vector3().crossVectors(above,edge).normalize();
 const belt={frame:actor.upper,point:at(k),inside,along:edge.addScaledVector(above,.17).normalize()};
 return Object.assign(actor,{belt});
}
