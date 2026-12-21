import {duelTailor} from './HuanglongDuelTailor';
import {DuelHand} from './HuanglongDuelHand';
import {portraitTone,witnessPortrait} from './HuanglongWitnessArt';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {NascentReceptionState,NascentVisualState} from './NascentEpisodeRules';
import {gateCast,nascentGround} from './NascentRitualSet';
import {phaseRatio} from './NascentDrama';
import type {SurveyPose} from '../combat/PressureFocus';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:step,lerp,clamp}=T.MathUtils;
const pi=Math.PI;
export const NASCENT_STAGING={
 courtX:8.02,courtZ:4.94, // On the existing bank, out of the exit path.
 summitX:-8.0,summitZ:-125.0,
 flightX:-14.1,flightY:10.45,flightZ:-11.1,
} as const;
export type NascentLandmarks={court:T.Vector3;summit:T.Vector3;flight:T.Vector3};
export function stageLandmarks(ground:(x:number,z:number)=>number,anchor:T.Vector3):NascentLandmarks{
 const s=NASCENT_STAGING;
 return {
  court:V(s.courtX,ground(anchor.x+s.courtX,anchor.z+s.courtZ)-anchor.y+.638,s.courtZ),
  summit:V(s.summitX,ground(anchor.x+s.summitX,anchor.z+s.summitZ)-anchor.y+1.07,s.summitZ),
  flight:V(s.flightX,s.flightY,s.flightZ),
 };
}
type G=T.BufferGeometry;
type Palette={coat:number;cloth:number;trim:number;skin:number;hair:number};
type Actor=ReturnType<typeof makeWitness>;
const coating={
 disciple:{coat:0x526f70,cloth:0x2f4b56,trim:0xafa78c,skin:0xcb9e7d,hair:0x27282c},
 school:{coat:0x8c866e,cloth:0x63564b,trim:0xccc6a9,skin:0xb28771,hair:0x26232c},
 silver:{coat:0x73838a,cloth:0x4d596a,trim:0xcac5a7,skin:0xa8826e,hair:0xb8b8af},
 shade:{coat:0x484e65,cloth:0x363a4e,trim:0x968774,skin:0xb08d74,hair:0x33313c},
 mu:{coat:0xa16c78,cloth:0x71637a,trim:0xd3bca9,skin:0xdaa88b,hair:0x2d2532},
 yin:{coat:0xb9bac8,cloth:0x63798f,trim:0xe0d9b2,skin:0xd9ab94,hair:0xc7c5cd},
 lu:{coat:0x757b60,cloth:0x3f544e,trim:0xb7a783,skin:0xba9277,hair:0x303337},
} satisfies Record<string,Palette>;
const makeMaterial=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.FrontSide});
function paint(g:G,color:number){
 const c=new T.Color(color),v=g.getAttribute('position'),arr=new Float32Array(v.count*3);
 for(let i=0;i<v.count;i++){
  const f=.93+.055*Math.sin(v.getX(i)*33.+v.getY(i)*24.)+.015*Math.cos(v.getZ(i)*71.0);
  arr.set([c.r*f,c.g*f,c.b*f],i*3);
 }
 g.setAttribute('color',new T.BufferAttribute(arr,3));return g;
}
/** Tailored ring meshes with folds, real heads and articulated arms. All
 * props and faces are original game art, not screen-cropped reference images. */
function robe(r:readonly (readonly [number,number,number,number?])[],sides:number,color:number,fold=.04){
 const pos:number[]=[],ix:number[]=[];
 for(const [y,w,d,cz=0] of r)for(let j=0;j<sides;j++){
  const a=2*pi*j/sides,b=1+fold*(.69*Math.sin(a*5+4*y)+.31*Math.cos(a*8+2*y));
  pos.push(w*b*Math.sin(a),y,cz+d*b*Math.cos(a));
 }
 for(let i=0;i<r.length-1;i++)for(let j=0;j<sides;j++){
  const o=i*sides+j,n=i*sides+(j+1)%sides;
  ix.push(o,n,o+sides,n,n+sides,o+sides);
 }
 const g=new T.BufferGeometry();g.setIndex(ix);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();
 return paint(g,color);
}
function oval(x:number,y:number,z:number,w:number,h:number,d:number,c:number,sides=12,rings=8){
 return paint(new T.SphereGeometry(1,sides,rings).scale(w,h,d).translate(x,y,z),c);
}
function brick(x:number,y:number,z:number,w:number,h:number,d:number,c:number){
 return paint(new T.BoxGeometry(w,h,d).translate(x,y,z),c);
}
function edge(a:T.Vector3,b:T.Vector3,w:number,d:number,c:number){
 const delta=b.clone().sub(a),m=new T.Quaternion().setFromUnitVectors(V(0,1,0),delta.clone().normalize());
 return paint(new T.BoxGeometry(w,delta.length(),d).applyQuaternion(m).translate(...a.clone().lerp(b,.5).toArray()),c);
}
function batch(node:T.Object3D,material:T.Material,parts:G[]){
 // Match every primitive attribute to keep each rig component one draw.
 for(const p of parts)p.deleteAttribute('uv');
 const geo=mergeGeometries(parts);
 for(const p of parts)p.dispose();
 if(!geo)throw new Error('Witness primitive layouts disagree');
 const mesh=new T.Mesh(geo,material);node.add(mesh);return mesh;
}
function guestHead(skin:number,younger:boolean,old:boolean,segments=36){
 const y=[-.121,-.112,-.091,-.058,-.026,-.012,.006,.024,.045,.069,.092,.118,.144,.162];
 const w=[.009,.040,.067,.090,.103,.105,.107,.105,.104,.106,.103,.094,.069,.008];
 const d=[.015,.046,.061,.075,.083,.081,.082,.086,.085,.09,.087,.076,.058,.011];
 const z=[.036,.026,.023,.015,.011,.014,.013,.010,.008,.002,-.002,-.013,-.023,-.032];
 const n=segments,vertices:number[]=[],idx:number[]=[];
 const ridge=(x:number,width:number)=>Math.exp(-x*x/(width*width));
 for(let i=0;i<y.length;i++)for(let j=0;j<n;j++){
  const a=j*2*pi/n,x=w[i]*Math.sin(a)*(younger?.944:1);
  const front=step(Math.cos(a),.32,.93);
  const bridge=ridge(x,old?.019:.018)*(old?.036:.029)*Math.exp(-(((y[i]+.010)/.026)**2));
  const brow=.009*Math.exp(-(((y[i]-.048)/.020)**2))*ridge(x,.080);
  const eye=.006*Math.exp(-(((y[i]-.025)/.012)**2))*ridge(Math.abs(x)-.043,.028);
  vertices.push(x,y[i],z[i]+d[i]*Math.cos(a)+front*(bridge+brow-eye));
 }
 for(let i=0;i<y.length-1;i++)for(let j=0;j<n;j++){
  const a=i*n+j,b=i*n+(j+1)%n;idx.push(a,b,a+n,b,b+n,a+n);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(idx);g.computeVertexNormals();return paint(g,skin);
}
// In close views follow the actual tunic ring triangles. A straight edge
// between the neck and sternum would dive into the curved cloth.
function crossover(chest:G,colours:Palette){
 const p=chest.getAttribute('position'),sides=24;
 const pos:number[]=[],rgb:number[]=[],ix:number[]=[];
 const cloth=new T.Color(colours.cloth),thread=new T.Color(colours.trim);
 const shade=cloth.clone().multiplyScalar(.52);
 const fold=cloth.clone().lerp(thread,.115),light=thread.clone().lerp(cloth,.16);
 function lay(y:number,angle:number,lift:number,c:T.Color){
  let r=0;
  while(r<4&&p.getY((r+1)*sides)<y)r++;
  const u=(1+angle/(2*pi))*sides,j=Math.floor(u),a=r*sides+j%sides,b=r*sides+(j+1)%sides;
  const t=u-j,h=(y-p.getY(a))/(p.getY(a+sides)-p.getY(a));
  const mix=(k:number)=>{
   const get=(i:number)=>p.getComponent(i,k);
   return t+h<=1?get(a)*(1-t-h)+get(b)*t+get(a+sides)*h:
    get(b)*(1-h)+get(a+sides)*(1-t)+get(b+sides)*(t+h-1);
  };
  pos.push(mix(0)+Math.sin(angle)*lift,y,mix(2)+Math.cos(angle)*lift);
  rgb.push(c.r,c.g,c.b);
 }
 function stitch(start:number,n:number,m:number){
  for(let i=0;i<m;i++)for(let j=0;j<n-1;j++){
   const q=start+i*n+j;
   ix.push(q,q+n,q+1,q+1,q+n,q+n+1);
  }
 }
 // A dark inset and narrow dull-gold seams. The underlap ends at the
 // crossing, beneath the outside fold, which continues to the belt.
 for(let i=0;i<=12;i++){
  const t=i/12;
  for(let j=-7;j<=7;j++)lay(.51-.134*t,j*.128*(1-.95*t),.00305,cloth);
 }
 stitch(0,15,12);
 const ribbons=[shade,light,light,fold,cloth,shade];
 const offsets=[-1,-.84,-.59,-.45,.73,1];
 for(const sign of [-1,1]){
  const n=sign<0?9:21,start=pos.length/3;
  for(let i=0;i<=n;i++){
   const t=i/9,tail=(i-9)/12;
   const y=i<=9?.525-.149*t:.376-.288*tail;
   const angle=i<=9?sign*(1.097-1.11*t):-.013-1.312*tail*(1.37-.37*tail);
   const width=i<=9?.221-.069*t:.152+.013*tail;
   for(let j=0;j<offsets.length;j++){
    const q=sign>0?j:offsets.length-1-j;
    const lift=(sign>0?.0069:.0043)+Math.sin(j*pi/5)*.00118;
    lay(y,angle+offsets[q]*width*sign,lift,ribbons[q]);
   }
  }
  stitch(start,offsets.length,n);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.setIndex(ix);g.computeVertexNormals();return g;
}
// Only the Huanglong cast uses this export. The original scene's
// makeWitness calls below keep their old appearance and skeleton.
export { pose as poseSupportingRole, plantPalm as aimSupportingPalm };
export function makeSupportingRole(name:string,colors:Palette,material:T.Material,longHair=false,old=false,segments=36){
 return makeWitness(name,colors,material,longHair,old,segments,true);
}
function makeWitness(name:string,colors:Palette,material:T.Material,longHair=false,old=false,segments=36,council=false){
 const {coat,cloth,trim,skin,hair}=colors,root=new T.Group(),hips=new T.Group(),upper=new T.Group(),head=new T.Group();
 root.name=name;root.add(hips);hips.add(upper);upper.add(head);
 upper.position.y=.89;head.position.set(0,.655,.006);
 const costume=council?duelTailor(name,colors,segments):undefined;
 const skirt=batch(hips,material,costume?costume.skirt():[
  robe([[.13,.235,.121,-.025],[.22,.226,.142,-.026],[.58,.185,.13],[.88,.126,.10],[1.0,.117,.09]],24,cloth,.075),
  robe([[.15,.246,.124,-.034],[.164,.245,.126,-.035],[.198,.238,.132,-.032]],24,trim,.052),
 ]);
 const neck=council?portraitTone(name,skin).multiplyScalar(.86).getHex():skin;
 const sash=council?new T.Color(trim).lerp(new T.Color(cloth),.58).getHex():trim;
 if(costume){
  batch(upper,material,[costume.tunic(),oval(0,.551,.003,.057,.098,.053,neck,18,11)]);
 }else{
 const tunic=council
  ?robe([[-.056,.117,.094],[.083,.134,.112],[.31,longHair?.157:.166,.114],
    [.45,longHair?.18:.205,.116],[.485,longHair?.145:.163,.096],[.526,.063,.056]],24,coat)
  :robe([[-.056,.117,.094],[.083,.134,.112],[.31,.166,.114],[.479,.222,.116],[.539,.17,.109],[.609,.074,.068]],24,coat);
 batch(upper,material,[
  tunic,
  robe([[.018,.138,.111],[.059,.139,.115],[.09,.137,.115]],20,sash),
  ...(council?[
   robe([[.024,.139,.113],[.03,.14,.114]],20,trim),
   robe([[.08,.14,.117],[.087,.138,.117]],20,trim),
   robe([[.503,.111,.081],[.516,.087,.068],[.531,.064,.061],[.537,.059,.058]],24,cloth,.03),
   robe([[.531,.064,.062],[.534,.062,.061]],24,sash,.03)]:[]),
  council?oval(0,.551,.003,longHair?.048:.057,.098,.053,neck,18,11)
   :oval(0,.613,.002,.072,.1,.067,skin),
  ...(council?[crossover(tunic,colors)]:[
  edge(V(-.066,.574,.078),V(.086,.348,.121),.052,.017,trim),
  edge(V(.072,.571,.084),V(-.065,.394,.119),.036,.018,trim)]),
  ...(council?
    [oval(.031,.057,.114,.045,.024,.008,sash,16,6),
     oval(.031,.057,.121,.036,.018,.006,trim,16,6),
     oval(.031,.057,.125,.024,.012,.006,cloth,16,6)]:
    [brick(.031,.061,.118,.085,.043,.013,0x79694b)]),
 ]);
 }
 if(council){
  batch(head,material,[witnessPortrait(name,colors,old)]);
 }else{
 const hairParts:G[]=[
  oval(0,.082,-.039,.115,.105,.102,hair),
  oval(0,.183,-.057,.047,.045,.045,hair),
  oval(.006,.172,-.054,.050,.014,.046,trim),
  oval(-.094,.061,-.026,.014,.075,.046,hair),
  oval(.096,.066,-.024,.015,.077,.046,hair),
 ];
 if(longHair)hairParts.push(
  oval(.012,-.122,-.076,.070,.292,.063,hair),
  oval(-.106,-.031,.021,.017,.172,.029,hair,10,8),
  oval(.101,-.022,.019,.014,.136,.030,hair,10,8),
  oval(-.068,.131,.044,.042,.013,.023,0xbbab87,9,6),
 );
 if(old)hairParts.push(
  oval(0,-.092,.066,.027,.080,.018,hair,11,8),
  oval(-.023,-.047,.093,.030,.008,.012,hair,9,6),
  oval(.022,-.046,.092,.029,.008,.011,hair,9,6),
 );
 // The two close guests need their eyelid geometry above the true
 // corneal surface; do not bury it in the low-resolution head cage.
 const faceRise=segments<36?.006:0;
 batch(head,material,[
  guestHead(skin,longHair,old,segments),
  oval(-.101,-.007,-.014,.019,.027,.015,skin,10,7),
  oval(.102,-.007,-.014,.019,.027,.015,skin,10,7),
  oval(-.043,.027,.083+faceRise,.018,.0065,.0055,0xc6b5a1,10,6),
  oval(.043,.027,.083+faceRise,.018,.0065,.0055,0xc6b5a1,10,6),
  oval(-.041,.028,.089+faceRise,.007,.007,.0025,0x343333,9,6),
  oval(.041,.028,.089+faceRise,.007,.007,.0025,0x343333,9,6),
  oval(-.043,.034,.085+faceRise,.021,.0035,.0036,0x3a302c,10,6),
  oval(.043,.034,.085+faceRise,.021,.0035,.0036,0x3a302c,10,6),
  oval(-.044,.052,.089+faceRise,.025,.0035,.0031,old?0xaaa99f:hair,9,6),
  oval(.044,.052,.089+faceRise,.025,.0035,.0031,old?0xaaa99f:hair,9,6),
  oval(0,-.058,.093,.022,.0023,.0023,longHair?0xae736d:0x865953,11,5),
  ...hairParts,
 ]);
 }
 const arms=[],legs=[];
 for(const side of [-1,1]){
  const shoulder=new T.Group(),elbow=new T.Group();shoulder.position.set(.198*side,.47,0);
  elbow.position.y=-.276;upper.add(shoulder);shoulder.add(elbow);
  const hand=costume?new DuelHand(elbow,side,portraitTone(name,skin),material,costume.elder,segments<=20):undefined;
  if(costume){
   batch(shoulder,material,[costume.shoulder(side)]);
   batch(elbow,material,[costume.cuff()]);
  }else{
  batch(shoulder,material,[council
   ?robe([[-.292,.062,.058],[-.249,.07,.068],[-.197,.078,.071],[-.125,.074,.069],
    [-.074,.081,.078],[-.028,.076,.073],[.005,.062,.061],[.021,.044,.04],[.027,.008,.01]],20,coat,.052)
     .scale(longHair?.864:1,1,1)
   :robe([[-.29,.059,.058],[-.21,.079,.074],[-.085,.091,.083],[.028,.073,.072]],16,coat,.05),
   ...(council?[
    oval(-.026*side,-.025,0,longHair?.084:.097,.06,.077,coat,18,10),
    oval(0,-.271,0,.062,.061,.058,coat,12,8)]:[])]);
  batch(elbow,material,[
   council?robe([[-.226,.061,.049],[-.189,.068,.06],[-.133,.076,.064],[-.064,.067,.063],
    [.009,.066,.065],[.035,.056,.055]],18,coat,.054)
    :robe([[-.226,.061,.049],[-.176,.08,.062],[-.07,.078,.068],[.021,.072,.066]],16,coat,.06),
   robe([[-.232,.061,.051],[-.207,.063,.051]],14,trim),oval(0,-.249,.008,.042,.072,.029,skin,9,6),
   // Recess the lining from the gold lip; meet the original wrist.
   ...(council?[robe([[-.214,.024,.018,.005],[-.226,.057,.046],[-.232,.061,.051]],14,cloth),
     robe([[-.207,.065,.055],[-.195,.07,.059],[-.186,.07,.061]],18,cloth),
     robe([[-.173,.072,.062],[-.17,.073,.063]],18,trim)]:[]),
  ]);
  }
  const hip=new T.Group(),knee=new T.Group(),ankle=new T.Group();hip.position.set(side*.103,.82,.002);
  knee.position.y=-.388;ankle.position.y=-.367;hips.add(hip);hip.add(knee);knee.add(ankle);
  batch(hip,material,[costume?.seatedLeg(true)??(costume
    ?robe([[-.399,.053,.053],[-.325,.055,.055],[-.08,.048,.053],[.018,.042,.046]],14,cloth)
    :robe([[-.399,.059,.058],[-.325,.065,.067],[-.08,.083,.07],[.018,.076,.067]],13,cloth))]);
  // Keep the trouser inside the turned boot cuff during ankle roll.
  batch(knee,material,[costume?.seatedLeg(false)??(costume
    ?robe([[-.366,.044,.041],[-.302,.046,.043],[-.237,.049,.046],[-.189,.056,.052],[.004,.06,.053]],13,cloth)
    :robe([[-.366,.051,.052],[-.302,.063,.057],[.004,.06,.053]],13,cloth))]);
  batch(ankle,material,costume?[costume.boot()]:[oval(0,0,.036,.058,.054,.121,0x28353d,9,6),oval(0,-.034,.043,.057,.019,.12,0x363a3a,9,6)]);
  arms.push({side,shoulder,elbow,hand});legs.push({side,hip,knee,ankle});
 }
 return {root,hips,upper,head,arms,legs,skirt};
}
const elbowLocal=V(),palmLocal=V(),endVector=V(),pole=V(),wristVector=V(),down=V(0,-1,0);
const inverse=new T.Quaternion(),armAim=new T.Quaternion(),lowerAim=new T.Quaternion();
function plantPalm(actor:Actor,shoulder:T.Group,elbow:T.Group,stageTarget:T.Vector3,mix:number,side=1){
 // Target arrives in set space. Compute the two-bone reach in upper torso
 // space without mutating scene transforms or allocating per render.
 palmLocal.copy(stageTarget).sub(actor.root.position)
   .applyQuaternion(inverse.copy(actor.root.quaternion).invert()).sub(actor.hips.position)
   .applyQuaternion(inverse.copy(actor.hips.quaternion).invert()).sub(actor.upper.position)
   .applyQuaternion(inverse.copy(actor.upper.quaternion).invert());
 endVector.copy(palmLocal).sub(shoulder.position);
 const length=clamp(endVector.length(),.08,.522);
 endVector.normalize();
 const mid=(length*length+.276*.276-.252*.252)/(2*length);
 const bend=Math.sqrt(Math.max(0,.276*.276-mid*mid));
 pole.set(side<0?-.49:.49,-1,-.49);
 pole.addScaledVector(endVector,-pole.dot(endVector)).normalize();
 elbowLocal.copy(endVector).multiplyScalar(mid).addScaledVector(pole,bend);
 armAim.setFromUnitVectors(down,wristVector.copy(elbowLocal).normalize());
 wristVector.copy(endVector).multiplyScalar(length).sub(elbowLocal)
  .applyQuaternion(inverse.copy(armAim).invert()).normalize();
 lowerAim.setFromUnitVectors(down,wristVector);
 shoulder.quaternion.slerp(armAim,mix);elbow.quaternion.slerp(lowerAim,mix);
}
function pose(actor:Actor,yaw:number,look:number,brace:number,kneel:number,wind:number,clock:number,railTarget?:T.Vector3,
              stepMotion=0,salute=0,breath=0,footing=kneel){
 const {root,hips,upper,head,arms,legs,skirt}=actor;
 root.rotation.y=yaw;
 const k=step(kneel,0,1),fluct=.006*Math.sin(4.1*clock+1),stride=stepMotion*Math.sin(9.15*clock);
 hips.position.set(.024*wind,-.388*k-.031*stepMotion+.014*Math.abs(stride),-.077*k);
 hips.rotation.set(.08*wind,0,.195*wind);
 skirt.scale.y=1-.42*k;skirt.position.y=.84*(1-skirt.scale.y);
 upper.rotation.set(.26*brace+.13*k+.18*wind+fluct+.12*salute-.092*breath,.081*wind+.10*stride,.15*wind-.034*k);
 head.rotation.set(-.67*look-.05*brace+.11*salute,.052*wind+.062*Math.sin(.81*clock)*look,.076*wind-.06*brace,'YXZ');
 for(const {side:s,shoulder,elbow,hand} of arms){
  hand?.relax();
  const rail=s<0?brace:brace*.44;
  shoulder.rotation.set(-.76*rail-.58*k-.49*Math.abs(wind)-.055-s*.24*stride-.7*salute,s*(.11-.53*salute),s*(.075+.24*Math.abs(wind)+.19*k+.09*salute));
  elbow.rotation.set(-.16-.75*rail-.42*k-.63*salute,0,s*(.085-.21*salute));
  if(s<0&&railTarget&&brace>.04)plantPalm(actor,shoulder,elbow,railTarget,step(brace,.07,.86));
 }
 for(const {side:s,hip,knee,ankle} of legs){
  // Positive-Z toes; lead foot stays on the tile while trailing knee
  // lowers. Extra ankle flex is for the tilting flying vessel only.
  const planted=step(footing,0,1);
  const fore=lerp(.012*s, s<0?.33:-.44,planted)+wind*(s<0?.079:-.079)+s*.17*stride;
  const up=(s<0?.068:.064+.023*planted)+.018*Math.abs(wind)+.051*Math.max(0,s*stride);
  const y=up-(hips.position.y+hip.position.y),z=fore-(hips.position.z+hip.position.z);
  const a=.388,b=.367,d=clamp(Math.hypot(y,z),.17,a+b-.001);
  const flex=Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1));
  const bend=Math.atan2(-z,-y)-Math.atan2(b*Math.sin(flex),a+b*Math.cos(flex));
  hip.rotation.set(bend,0,0);knee.rotation.x=flex;
  ankle.rotation.set(-bend-flex-(s>0?.16*planted:0)+.12*wind,0,s*.075);
 }
}
export function makeNascentWitnesses(parent:T.Group,ground:(x:number,z:number)=>number,anchor:T.Vector3){
 const root=new T.Group();root.name='落云宗 · 门人与峰顶望者';parent.add(root);
 const m=makeMaterial(),layout=stageLandmarks(ground,anchor),{court,summit,flight}=layout;
 const actors={
  disciple:makeWitness('廊下 · 炼气弟子',coating.disciple,m),
  school:makeWitness('廊下 · 落云宗门人',coating.school,m),
  silver:makeWitness('主峰 · 银发老者',coating.silver,m,false,true),
  shade:makeWitness('主峰 · 远望者',coating.shade,m),
  mu:makeWitness('云中 · 慕姓女修',coating.mu,m,true),
  yin:makeWitness('石门内 · 银月',coating.yin,m,true,false,28),
  lu:makeWitness('石门外 · 吕姓长老',coating.lu,m,false,false,28),
 };
 const {disciple,school,silver,shade,mu,yin,lu}=actors;
 root.add(disciple.root,school.root,silver.root,shade.root,mu.root,yin.root,lu.root);
 const guests=gateCast(ground,anchor);
 const shadow=new T.ShaderMaterial({name:'石门来客 · 地面接触阴影',transparent:true,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4,
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   varying vec2 v;void main(){float r=length(2.*v-1.);float a=(1.-smoothstep(.11,.95,r));
    gl_FragColor=vec4(.041,.058,.060,.47*a*a);
    #include <colorspace_fragment>
   }`,
 });
 const contacts=[yin,silver,lu].map(actor=>{
  const pad=new T.Mesh(new T.PlaneGeometry(.69,.64).rotateX(-Math.PI/2),shadow);
  root.add(pad);pad.visible=false;return {actor,pad};
 });
 const deck=(x:number,z:number)=>court.y+.108*(x-court.x)+.058*(z-court.z);
 const paintWood=0x725445,stone=0x747a73,beam=0xad8d64,tile=0x3b535a;
 const architecture:G[]=[];
 for(let i=-4;i<=4;i++)for(let j=-3;j<=3;j++){
  const x=court.x+i*.72,z=court.z+j*.69,y=deck(x,z);
  architecture.push(brick(x,y-.080,z,.712,.158,.685,(i+j)%3===0?0x889086:stone));
 }
 for(const side of [-1,1]){
  const x=court.x+side*3.24,z=court.z+side*2.42;
  architecture.push(edge(V(x,deck(x,court.z-2.42)-.32,court.z-2.42),V(x,deck(x,court.z+2.42)-.32,court.z+2.42),.54,.17,0x68726c));
  architecture.push(edge(V(court.x-3.23,deck(court.x-3.23,z)-.32,z),V(court.x+3.23,deck(court.x+3.23,z)-.32,z),.54,.17,0x68726c));
 }
 for(let i=0;i<3;i++){
  const x=court.x-3.30-.32*i,z=court.z+.11;
  architecture.push(brick(x,deck(x,z)-.145-.115*i,z,.40,.16,1.8,0x8c8972));
 }
 for(const s of [-1,1]){
  const x=court.x+s*2.79,z=court.z+.67,y=deck(x,z);
  architecture.push(brick(x,y+.13,z,.44,.28,.49,stone));
  architecture.push(brick(x,y+1.52,z,.229,3.05,.237,paintWood));
  architecture.push(brick(x,y+2.88,z,.49,.20,.56,beam));
 }
 // Wood lintel and roof edge behind the actors, with a jade-trimmed
 // rail in front. Narrow poles leave the bending knees legible.
 for(let j=0;j<21;j++){
  const x=court.x-2.96+.296*j,y=court.y+3.27+.21*(Math.abs(j-10)/10)**4;
  architecture.push(brick(x,y,court.z+.69,.31,.12,1.01,tile));
  architecture.push(brick(x,y-.115,court.z+.69,.077,.10,1.022,paintWood));
 }
 architecture.push(edge(V(court.x-2.88,court.y+2.84,court.z+.67),V(court.x+2.88,court.y+2.84,court.z+.67),.193,.17,paintWood));
 const railZ=court.z-.886;
 const railY=(x:number)=>deck(x,railZ)+.861;
 for(let i=-3;i<=3;i++){
  const x=court.x+i*.67,y=deck(x,railZ);
  architecture.push(brick(x,y+.089,railZ,.18,.19,.18,stone));
  architecture.push(brick(x,y+.433,railZ,.097,.87,.103,paintWood));
  if(i<3){
   architecture.push(edge(V(x,railY(x)-.026,railZ),V(x+.67,railY(x+.67)-.026,railZ),.099,.112,paintWood));
   architecture.push(edge(V(x,railY(x)+.019,railZ),V(x+.67,railY(x+.67)+.019,railZ),.018,.105,beam));
  }
 }
 const wall=batch(root,m,architecture);wall.name='落云宗 · 山门廊石、立柱与短瓦檐';wall.receiveShadow=true;
 const rock=robe([[-1.285,1.53,1.18],[-.53,1.43,.99],[-.19,1.42,.88],[-.057,1.15,.82],[0,.002,.002]],10,0x5b666d,.133)
  .translate(summit.x,summit.y,summit.z);
 // Flat top cut natural slate. Exact supported offsets for both actors.
 const peak=batch(root,m,[rock]);peak.name='落云宗 · 主峰托石';
 const board=batch(mu.root,m,[
  robe([[-.132,.011,1.04],[-.106,.155,1.04],[-.014,.198,1.06],[.005,.178,1.065],[.009,.002,.008]],18,0x7aab9d),
  edge(V(0,.010,-1.00),V(0,.010,1.02),.021,.026,0xcfcc8a),
  edge(V(-.124,-.004,-.43),V(-.073,.006,.54),.018,.021,0x5e827b),
  edge(V(.124,-.004,-.43),V(.073,.006,.54),.018,.021,0x5e827b),
 ]);
 board.name='慕姓女修 · 御器';
 const hand=V();
 const rest=V();
 let surveyReady=false,surveyClock=0;
 function update(state:NascentVisualState|null,reduced=false,reception:NascentReceptionState|null=null){
  const phase=state?.phase,p=state?phaseRatio(state):0,t=reduced?1.2:state?.cycleElapsed??0;
  // Only the playable walk and the completed scene lend the idle rigs.
  // The rite, greeting and replay always own their own animation.
  surveyReady=!state&&(reception?.phase==='waiting'||reception?.phase==='complete');
  surveyClock=t;
  // The junior kneels first; the senior disciple stays on his feet.
  const w=phase==='gathering'?step(p,.27,.46):phase==='crossing'||phase==='manifest'||phase==='settling'||reception?1:0;
  const gathering=phase==='gathering',manifest=phase==='manifest';
  // The first wave interrupts breathing; only the second one takes the
  // apprentice all the way to one knee. Release follows the dissolving form.
  const force=gathering?step(p,.40,.515)*(1-.26*step(p,.601,.887)):phase==='crossing'?.74-.36*step(p,.42,1):
     manifest?.38*(1-step(p,.013,.113))+.98*step(p,.281,.42)*(1-.13*step(p,.91,1)):
     phase==='settling'?.8526*(1-step(p,.024,.32)):0;
  const fold=gathering?step(p,.414,.555)*.64:phase==='crossing'?.64-.22*step(p,.51,1):
     manifest?.42+.58*step(p,.302,.473):phase==='settling'?1-step(p,.148,.445):0;
  const breath=gathering&&!reduced?step(p,.522,.573)*(1-step(p,.575,.655)):0;
  // Animate the knee target, not the mesh rotation: pose() solves the legs
  // anew from the planted ankles. Never integrate impulses over pause/replay.
  const tremor=manifest&&!reduced?step(p,.572,.62)*(1-step(p,.84,.937))*
    (.074*Math.sin(12.4*t)+.020*Math.sin(18.8*t+.41)):0;
  const lookAcross=manifest?step(p,.119,.162)*(1-step(p,.175,.217)):0;
  const recognise=gathering?step(p,.796,.864)*(1-step(p,.892,.962)):0;
  const dv=force*.023,z=court.z-.47,maleX=court.x-.46;
  disciple.root.position.set(maleX+dv,deck(maleX,z)+.005,z);
  school.root.position.set(court.x+1.05,deck(court.x+1.05,court.z+.20)+.009,court.z+.20);
  pose(disciple,1.88+1.04*w,w*(1-.30*fold),force,fold,0,t,
    hand.set(maleX+.29,railY(maleX+.29)+.068,railZ+.044),0,0,breath);
  disciple.head.rotation.x+=.134*breath;
  if(gathering){
   const s=step(p,.51,.56)*(1-step(p,.642,.749));
   disciple.arms[1].elbow.rotation.x-=s*(.60+.23*breath);
   disciple.arms[1].shoulder.rotation.y+=.42*s;
  }
  pose(school,-1.50-1.55*w,.86*w,force*.55+.16*tremor,.23*fold+tremor,0,t+.7,undefined,0,0,0,.23*fold);
  const summitShot=phase==='gathering'&&p>=.77||phase==='crossing'||phase==='manifest';
  silver.root.visible=!!summitShot||!!reception;
  shade.root.visible=!!summitShot;
  silver.root.name=reception?'石门外 · 银发长老':'主峰 · 银发老者';
  silver.root.position.copy(summit).add(rest.set(-.40,.007,-.016));
  shade.root.position.copy(summit).add(rest.set(.58,-.009,.26));
  pose(silver,-.13+.34*w,-.28*w,force*.19,.026*force,0,t+.4);
  pose(shade,.63-.24*w,-.21*w,force*.36,.02*force,0,t+.9);
  // Different eyelines on the same two actors, never a second visiting elder.
  silver.upper.rotation.y+=.26*lookAcross;
  silver.head.rotation.y+=.69*lookAcross-.26*recognise;
  silver.head.rotation.x-=.195*recognise+.181*lookAcross;
  shade.upper.rotation.y-=.49*lookAcross;
  shade.head.rotation.y-=.95*lookAcross;
  shade.head.rotation.x-=.087*lookAcross;
  const gate=reception?.progress??0;
  contacts.forEach(({pad})=>{pad.visible=false;});
  yin.root.visible=!!reception&&gate<.36;
  lu.root.visible=!!reception;
  if(reception){
   const back=step(gate,.02,.34),entry=step(gate,.38,.89),walk=step(gate,.38,.47)*(1-step(gate,.79,.93));
   const greet=step(gate,.76,.96),timer=2.8*gate;
   const onSite=(actor:Actor,base:T.Vector3,dx:number,dz:number)=>{
    const x=base.x+dx,z=base.z+dz;
    actor.root.position.set(x,nascentGround(ground,anchor,x,z)+.006,z);
   };
   onSite(yin,guests.yin,1.66*back,.16*back);
   pose(yin,-1.24+2.93*back,-.035,0,0,0,timer,undefined,reduced?0:1.15*back*(1-back),.48*(1-back));
   onSite(silver,guests.elder,-.09*entry,1.42*entry);
   onSite(lu,guests.lu,.08*entry,1.51*entry);
   pose(silver,.13,-.05,.022,0,0,timer,undefined,reduced?0:walk,greet*.77);
   pose(lu,-.21,-.09,.054,0,0,timer+.11,undefined,reduced?0:walk*.81,greet*.37);
   for(const {actor,pad} of contacts){
    const {x,z}=actor.root.position;
    pad.position.set(x,nascentGround(ground,anchor,x,z)+.030,z+.017);
    pad.visible=actor.root.visible;
   }
  }
  mu.root.visible=phase==='gathering'&&p>=.245&&p<.437;
  const swoop=step(p,.26,.337)*(1-step(p,.341,.406));
  mu.root.position.copy(flight).add(rest.set((p-.26)*5.6,reduced?0:-.59*swoop,(p-.26)*-.85));
  pose(mu,1.23+1.1*step(p,.34,.421),.71*step(p,.31,.42),swoop*.64,.05*swoop,reduced?0:-1.33*swoop,t);
  board.rotation.z=reduced?0:-.235*swoop;
  board.rotation.x=reduced?0:.12*swoop;
 }
 update(null);
 // While looking through K the story clock is paused. Drive only the
 // named witness with the actual U envelope and existing planted-feet IK.
 // A release evaluates exactly the idle pose; no additive rotation drift.
 const juniorPose:SurveyPose=s=>{
  if(!surveyReady)return;
  const k=s?.down??0,brace=clamp(.64*(s?.flinch??0)+.96*k,0,1);
  pose(disciple,disciple.root.rotation.y,1-.96*k,brace,k,0,surveyClock);
  disciple.upper.rotation.x+=.20*k;
  disciple.head.rotation.x+=.32*k;
  // Re-solve the supporting arm after the torso bends, against exactly
  // the same rail as in the preceding scene.
  if(brace>.04)plantPalm(disciple,disciple.arms[0].shoulder,disciple.arms[0].elbow,hand,step(brace,.07,.86));
 };
 const seniorPose:SurveyPose=s=>{
  if(!surveyReady)return;
  const catchBreath=.61*(s?.flinch??0)+.16*(s?.level??0);
  pose(school,school.root.rotation.y,.86-.49*catchBreath,catchBreath,0,0,surveyClock+.7);
 };
 const visiblePeople=()=>[
  {id:'luoyun-disciple',actor:disciple,realm:'炼气' as const,surveyPose:juniorPose},
  {id:'luoyun-senior',actor:school,realm:'结丹' as const,surveyPose:seniorPose},
  {id:'luoyun-yin',actor:yin,realm:'元婴' as const},
  {id:'luoyun-elder',actor:silver,realm:'元婴' as const},
  {id:'luoyun-visitor',actor:lu,realm:'元婴' as const},
 ].filter(x=>x.actor.root.visible).map(x=>({id:x.id,at:x.actor.root.getWorldPosition(V()),realm:x.realm,height:1.52,identity:x.actor.root,
   live:surveyReady&&root.visible&&!!root.parent,surveyPose:x.surveyPose}))
 return {root,layout,update,visiblePeople,dispose(){
  juniorPose(null);seniorPose(null);surveyReady=false;
  root.removeFromParent();root.traverse(node=>{if(node instanceof T.Mesh)node.geometry.dispose()});m.dispose();shadow.dispose();root.clear();
 }};
}
