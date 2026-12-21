/**
 * The upper receiving room of the moonlit garden. Not a new map. No story
 * decisions, characters, animations of actors or held items, or combat here.
 * The host opens the doors after an invitation. The two door leaves hinge in;
 * one persistent collider is raised above the ceiling, so physics and an
 * already-constructed camera still see the same collider object after opening.
 * Points and camera shots are WORLD positions; figures below are local metres.
 */
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Collider} from '../../types';
import {WardAtelier,bronze,ink,soot} from './WardAtelier';
import {V,rot,patch,texture,seedGenerator,PI,sin,cos,abs,min,max,pow,type XYZ} from './HarborKit';

const floor=3.9, facade=-45.4, doorX=-3.12, half=1.11;
const back=-54.44, edge=7.82, overhead=7.188;
const wood=0x653627, frame=0x48251f, brass=0xc29156;
const anchors={
  sill:[-.65,floor,-44.45],door:[-3.10,floor,-44.6],threshold:[doorX,floor,facade],
  inside:[doorX,floor,-46.94],audience:[-2.34,floor,-49.14],give:[-2.34,floor,-50.25],
  chair:[-2.34,floor,-51.46],behind:[-1.46,floor,-52.28],
  pierce:[-.651,5.72,-45.188],drop:[-.50,3.925,-49.10],knock:[-2.877,5.249,-45.188],
  ringPair:[-2.295,4.97,-51.08],letter:[-2.34,4.945,-50.868],
  passEast:[.074,floor,-48.15],study:[3.89,floor,-47.93],
  passWest:[-5.844,floor,-48.12],west:[-5.844,floor,-50.52]
} as const;
export type AudienceMark=keyof typeof anchors;
const paths={
  signal:['door','sill','door'],
  enter:['door','threshold','inside','audience','give'],
  east:['inside','passEast','study'],
  west:['inside','passWest','west']
} as const satisfies Record<string,readonly AudienceMark[]>;
type Shot={eye:T.Vector3;focus:T.Vector3;fov:number};
const lenses={
  signal:[[-2.899,5.365,-43.579],[-.618,5.636,-45.181],54],
  knock:[[-1.488,5.522,-43.321],[-3.083,5.372,-45.263],55],
  welcome:[[-3.22,5.533,-44.703],[-2.393,5.006,-51.373],58],
  arrival:[[-3.996,5.521,-47.085],[-2.077,4.991,-51.69],58],
  audience:[[-.302,5.518,-48.479],[-2.597,5.021,-51.15],52],
  rings:[[-1.272,5.475,-50.191],[-2.295,4.97,-51.08],41],
  letter:[[-.604,5.295,-49.829],[-2.34,4.945,-50.868],47],
  garden:[[-2.574,5.423,-49.408],[-3.437,4.947,-43.752],57]
} as const;
export interface WardAudienceRoom {
  readonly root:T.Group;
  readonly markers:Record<AudienceMark,T.Vector3>;
  readonly shots:Record<keyof typeof lenses,Shot>;
  readonly routes:Record<keyof typeof paths,T.Vector3[]>;
  readonly seats:{center:T.Vector3;width:number;depth:number;direction:T.Vector3}[];
  readonly floor:number;
  readonly blocker:Collider;
  readonly sideTable:Collider;
  readonly whiteCandlesChair:Collider;
  setSideTableIntact(value:boolean):void;
  setWhiteCandlesVisible(value:boolean):void;
  readonly open:boolean;
  readonly pierced:boolean;
  readonly swing:number;
  /** Set immediately on restore. With animate=true the leaves swing in over .46s. */
  setOpen(value:boolean,animate?:boolean):void;
  setPierced(value:boolean):void;
  /** Valid on the upper floor only, and only if already admitted. */
  contains(point:T.Vector3):boolean;
  update(time:number):void;
  dispose():void;
}

/** Same tear on the two sides of a single thin sheet. The centre falls in a
 * gap between bars: x=-.744 and x=-.558. Physical holes are cut in the frame,
 * not painted over a solid wall. No other window shares this uniform. */
export function paperTear(material:T.MeshBasicMaterial,puncture:{value:number},inward=false){
  const previous=material.onBeforeCompile;
  material.customProgramCacheKey=()=>inward?'ward-pierced-inner':'ward-pierced-outer';
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(material,shader,renderer);
    shader.uniforms.puncture=puncture;
    shader.fragmentShader='uniform float puncture;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 cut=vec2((${inward?'1.-vMapUv.x':'vMapUv.x'}-.5)*2.641+.651,(vMapUv.y-.5)*2.02+.146);
      if(puncture>.5 && dot(cut,cut)<.005){
        float a=atan(cut.y,cut.x);
        float d=length(cut)/(.043+.006*sin(a*5.)+.004*sin(a*11.)+.002*cos(a*19.));
        if(d<1.)discard;
        outgoingLight*=1.+(1.-smoothstep(1.12,1.4,d))*(.35+.21*sin(a*6.));
      }
      #include <opaque_fragment>
    `);
  };
  return material;
}

// Flush separately only for transforms/visibility that actually differ.
// Materials and pooled lamplight stay shared with the garden.
function batch(k:WardAtelier,name:string,draw:()=>void){
  const index=k.root.children.length;
  draw();k.flush();
  const group=new T.Group();group.name=name;
  for(const obj of k.root.children.slice(index))group.add(obj);
  return group;
}
function leaf(k:WardAtelier,side:number,cut:T.MeshLambertMaterial){
  const hinge=doorX+half*side;
  const center=doorX+.5*half*side;
  const contents=batch(k,side<0?'西扇 · 梅枝':'东扇 · 梅枝',()=>{
    const f=k.near(center,facade);
    f.b(0x341d19,0,5.285,.093,half-.007,2.765,.105,k.plank);
    for(let j=-2;j<=2;j++){
      k.box(j%2?0x512f2a:0x4d2928,center+.2212*j,5.283,facade+.153,
        2.752,.2199,.094,rot(0,0,PI/2),k.plank);
    }
    for(const sign of [-1,1]){
      f.b(soot,sign*.529,5.281,.21,.048,2.752,.042,k.plank);
      f.b(brass,sign*.508,5.281,.234,.011,2.701,.011,k.brass,false);
      f.b(frame,sign*.517,5.281,.029,.063,2.761,.042,k.plank);
    }
    for(const y of [4.098,4.416,6.66]){
      f.b(frame,0,y,.212,half-.011,.066,.049,k.plank);
      f.b(0xa4753b,0,y+.048,.234,half-.029,.012,.015,k.brass,false);
      f.b(wood,0,y,.019,half-.012,.123,.049,k.plank);
    }
    const halfPainting=k.face.clone(),uv=halfPainting.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*.5+(side>0?.5:0));
    k.at('阴刻 · 梅枝',halfPainting,cut,0xc4a585,center,5.548,facade+.208,1.075,2.105,1,undefined,false);
    for(const h of [4.528,6.534]){
      f.line([side*.308,h,.244],[side*.454,h,.244],.009,0x976649);
      f.line([side*.454,h,.244],[side*.454,h+(h<5?.161:-.161),.244],.009,0x976649);
      k.at('雕角 · 花钉',k.pole,k.brass,0x79563b,center+side*.453,h,facade+.252,.029,.029,.029,rot(0,PI/2),false);
    }
    for(const up of [-1,1]){
      const zz=facade+.1+up*.124;
      k.at('门钹',k.pole,k.brass,0xa6753e,center-side*.421,5.081,zz,.106,.031,.106,rot(0,PI/2),false);
      k.at('小铜环',k.medallion,k.brass,brass,center-side*.421,5.025,zz+up*.037,.059,.078,.059,undefined,false);
    }
  });
  // Keep the matrices in local courtyard coordinates. Rotate about the hinge,
  // not about a hinge at the projected world origin.
  const pivot=new T.Group();
  pivot.position.set(hinge,floor,facade+.099);
  contents.position.copy(pivot.position).negate();
  pivot.add(contents);k.root.add(pivot);
  return pivot;
}
function envelope(k:WardAtelier){
  const bits=(x:number,z:number,w:number,d:number)=>k.solid(x,floor,z,w,overhead-floor+.3,d);
  // These boxes stay live for both halves of the facade, even with no invitation.
  for(const s of [-1,1]){
    const a=doorX+half*s,b=8.01*s;
    bits((a+b)/2,facade-.137,abs(a-b),.274);
    bits(s*(edge+.093),-49.955,.186,9.11);
    // Hinged leaf when swung fully inward. Inside the wall while locked.
    bits(a,facade-.473,.166,1.139);
  }
  bits(0,back-.166,16.02,.332);
  k.solid(doorX,6.686,facade-.127,2*half,overhead-6.686,.254);
  k.solid(0,overhead,-49.986,16.02,.651,9.184);
  const blocker:Collider={box:new T.Box3(
    new V(doorX-half,floor,facade-.186),new V(doorX+half,6.703,facade)
  ).translate(k.origin),climbable:false};
  k.colliders.push(blocker);
  const f=k.near(doorX,facade);
  f.b(0x4f2d26,0,7.16,.023,3.13,.952,.25,k.plank);
  f.b(0x473025,0,6.754,.21,2.726,.121,.135);
  for(const sign of [-1,1]){
    f.b(wood,sign*1.333,5.314,.06,.453,2.861,.276,k.plank);
    f.b(frame,sign*1.145,5.309,.19,.074,2.825,.147,k.plank);
    f.b(brass,sign*1.126,5.312,.27,.015,2.842,.011,k.brass,false);
  }
  f.b(0x9e6242,0,3.879,.063,2.236,.069,.462,k.plank);
  f.b(0x976431,0,3.911,.278,2.227,.016,.017,k.brass,false);
  // The other window bays retain their wooden backing. This bay's backing is
  // deliberately hollow from both sides of the paper.
  const p=k.near(0,facade);
  p.b(wood,0,4.355,.044,3.13,.945,.173,k.plank);
  p.b(wood,0,7.262,.041,3.13,.788,.169,k.plank);
  for(const s of [-1,1])p.b(frame,s*1.445,5.876,.138,.255,2.085,.158,k.plank);
  return blocker;
}

function roomShell(k:WardAtelier,puncture:{value:number}){
  const rng=seedGenerator(912612);
  const floorMat=k.mat(k.plank.map);
  floorMat.emissive.setRGB(.009,.003,.002);
  // Worn lacquer: muted paper and lantern reflections broken by the grain.
  // Only upward deck surfaces catch a sheen; no second mirror pass.
  const timberLight=floorMat.onBeforeCompile;
  floorMat.customProgramCacheKey=()=> 'ward-lacquer-floor';
  floorMat.onBeforeCompile=(shader,renderer)=>{
    timberLight.call(floorMat,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 rLac=normalize(toEye)*vec3(-1.,1.,-1.);
      float grainLac=dot(surfaceColor,vec3(.9,1.3,.8));
      float grazingLac=pow(1.-abs(rLac.y),2.);
      vec3 slitLac=wardLocal+rLac*clamp((-45.28-wardLocal.z)/max(.02,rLac.z),0.,24.);
      float paperLac=smoothstep(.15,.29,rLac.z)*(1.-smoothstep(.89,1.63,abs(slitLac.y-5.8)));
      paperLac*=1.-smoothstep(.33,.54,abs(fract(slitLac.x/3.12+.5)-.5));
      float warmLac=pow(max(0.,dot(normalize(vec3(-3.98,5.42,-51.23)-wardLocal),rLac)),48.);
      warmLac+=pow(max(0.,dot(normalize(vec3(-.04,6.41,-49.84)-wardLocal),rLac)),92.);
      warmLac+=pow(max(0.,dot(normalize(vec3(6.027,5.23,-51.73)-wardLocal),rLac)),65.);
      outgoingLight+=upward*grainLac*(.25+grazingLac)*(vec3(.044,.071,.135)*paperLac+vec3(.228,.094,.035)*warmLac);
      #include <opaque_fragment>
    `);
  };
  for(let j=0;j<33;j++){
    const count=j%2?5:4;
    const length=15.717/count;
    for(let b=0;b<count;b++){
      const hue=new T.Color(j%4?0x915339:0x774533).multiplyScalar(rng(.8,1.21));
      k.box(hue,-7.859+(b+.5)*length,3.864,-45.539-j*.278,length-.004,.072,.274,undefined,floorMat,false);
    }
  }
  k.box(0x3a231f,0,7.458,-49.99,15.88,.344,9.18,undefined,k.plank);
  const f=k.near(0,back),w=15.78;
  f.b(0xdac59e,0,5.61,-.092,w,3.421,.193,k.lime);
  for(const side of [-1,1]){
    const panel=k.near(side*edge,-49.927,-side*PI/2);
    panel.b(0xcab796,0,5.61,-.081,9.111,3.421,.193,k.lime);
    for(const y of [4.1,4.81,6.743,7.093])panel.b(wood,0,y,.052,9.08,.123,.137,k.plank);
    for(let j=-2;j<=2;j++){
      panel.post(0x632c24,j*2.131,3.902,.042,.092,3.426);
      panel.b(0x8b4c35,j*2.131+1.066,4.391,.042,1.96,.712,.07,k.plank);
    }
  }
  for(const y of [4.071,4.66,6.842,7.095])f.b(wood,0,y,.052,w,.14,.158,k.plank);
  for(let j=-2;j<=2;j++){
    const x=j*3.12;
    f.b(0x7c4632,x,4.312,.013,3.005,.747,.12,k.plank);
    for(const dx of [-1.47,1.47])f.b(frame,x+dx,5.502,.081,.104,3.202,.108,k.plank);
    f.b(0x83452a,x,6.932,.092,3.041,.062,.125,k.brass,false);
    const inner=k.near(x,facade,PI);
    if(j===-1){
      for(const s of [-1,1]){
        inner.b(wood,s*1.31,5.31,.13,.422,2.865,.26,k.plank);
        inner.post(0x563123,s*1.171,3.904,.224,.081,2.894,true);
      }
      inner.b(frame,0,6.824,.132,3.162,.275,.247,k.plank);
    }else{
      inner.b(wood,0,4.382,.14,3.134,.966,.284,k.plank);
      for(const dx of [-1.439,1.439])inner.b(wood,dx,5.781,.132,.272,2.25,.252,k.plank);
      inner.b(frame,0,7.127,.136,3.138,.636,.276,k.plank);
      inner.b(frame,0,4.77,.238,2.774,.174,.317,k.plank);
      for(let n=-7;n<=7;n++)inner.b(n%3?wood:frame,n*.186,5.87,.131,n%3?.027:.057,2.13,.043,k.flat,false);
      for(const d of [-1.03,-.631,.631,1.03])inner.b(frame,0,5.868+d,.164,2.763,.052,.072,k.flat,false);
    }
  }
  // Cool, uneven sky fill transmitted by the paper, seen by the room only.
  const washi=texture(256,256,c=>{
    const g=c.createLinearGradient(0,0,0,256);
    g.addColorStop(0,'#4e678a');g.addColorStop(.6,'#91b4c9');g.addColorStop(1,'#524a57');
    c.fillStyle=g;c.fillRect(0,0,256,256);
    for(let i=0;i<1400;i++){
      c.fillStyle=i%2?'#ccc2a31e':'#091c310b';c.fillRect(rng(0,256),rng(0,256),rng(.7,2.9),.66);
    }
    c.filter='blur(4px)';
    for(let n=0;n<48;n++){
      const x=rng(-39,43),y=rng(0,274);
      c.beginPath();c.ellipse(x,y,rng(13,46),rng(2,7),rng(-.71,.06),0,PI*2);c.fillStyle='#221d3896';c.fill();
    }
  },{willReadFrequently:true});
  const paper=new T.MeshBasicMaterial({map:washi,fog:false});
  const torn=paperTear(new T.MeshBasicMaterial({map:washi,fog:false}),puncture,true);
  for(const i of [-2,0,1,2]){
    k.at('月白窗纸',k.face,i===0?torn:paper,0xf2e2d6,i*3.12,5.866,i===0?facade+.212:facade-.061,2.641,2.02,1,rot(PI),false);
  }
  for(let i=-4;i<=4;i++){
    const x=i*1.753;
    k.box(0x5d322a,x,7.187,-49.931,.132,.212,9.06,undefined,k.plank,false);
    k.box(0xb77c45,x,7.078,-49.931,.071,.019,9.06,undefined,k.brass,false);
  }
  for(let i=-1;i<=1;i++){
    const z=-49.943+i*3.45;
    k.box(wood,0,7.083,z,15.71,.227,.245,undefined,k.plank,false);
    k.box(0x2d615d,0,6.957,z,15.704,.044,.24,undefined,k.flat,false);
  }
}

function readingLight(k:WardAtelier,shade:T.CylinderGeometry,x:number,y:number,z:number,pendant=false){
  const emission=new T.Color(1.31,.987,.812);
  const r=pendant?.229:.158,h=pendant?.484:.357;
  k.at('灯屏 · 暖绢',shade,k.lattice,emission,x,y,z,r,h,r,undefined,false);
  for(const side of [-1,1]){
    k.at('灯檐',k.pole,k.flat,frame,x,y+side*h*.54,z,r*1.106,.041,r*1.106,undefined,false);
    k.at('灯箍',k.pole,k.brass,brass,x,y+side*h*.44,z,r*1.018,.021,r*1.018,undefined,false);
  }
  for(let i=0;i<8;i++){
    const a=i*PI*.25,c=sin(a),s=cos(a);
    k.beam([x+r*c,y-h*.48,z+r*s],[x+r*c*.881,y+h*.48,z+r*s*.881],.009,frame,false,false);
  }
  if(pendant){
    k.beam([x,y+.27,z],[x,7.214,z],.012,brass,false,false);
    k.at('流苏绾',k.paper,k.brass,bronze,x,y-.331,z,.042,.063,.042,undefined,false);
    k.at('流苏',k.taper,k.flat,0x9a3121,x,y-.434,z,.049,.182,.049,undefined,false);
  }else{
    k.at('灯托',k.taper,k.brass,0x947351,x,y-.346,z,.082,.256,.082,undefined,false);
    k.at('灯盘',k.pole,k.brass,0x87532c,x,y-.482,z,.157,.059,.157,undefined,false);
  }
  k.glow(x,y,z,.507);
}
function consoleTable(k:WardAtelier,x:number,z:number,w:number,h:number,d:number){
  k.solid(x,floor,z,w,h,d);
  k.contact(x,3.93,z,w*1.72,d*1.66);
  const top=floor+h;
  k.box(0x743d2b,x,top-.037,z,w,.073,d,undefined,k.plank);
  k.box(frame,x,top-.084,z,w-.028,.041,d-.011);
  k.box(0xb27945,x,top-.057,z,w+.009,.012,d+.009,undefined,k.brass,false);
  for(const a of [-1,1]){
    k.box(0x67321f,x,top-.161,z+a*(d*.5-.094),w-.14,.147,.066,undefined,k.plank);
    k.box(0x4d2928,x+a*(w*.5-.098),top-.16,z,.079,.142,d-.138);
    for(const b of [-1,1]){
      const u=x+a*(w*.5-.086),v=z+b*(d*.5-.089);
      k.box(wood,u,floor+(h-.069)*.5,v,.091,h-.069,.091);
      k.box(0xa67841,u,floor+.114,v,.103,.026,.103,undefined,k.brass,false);
      k.box(0x533028,u,floor+.058,v,.112,.09,.112);
      k.beam([u,top-.36,v],[u-a*min(w*.207,.24),top-.16,v],.026,wood,false,false);
    }
  }
}
/** One uninterrupted mineral-pigment panorama. The six physically hinged
 * leaves crop the same painting; a fold changes the grazing light instead
 * of restarting the landscape at every joint. */
function giltLake(){
  return texture(1536,720,c=>{
    const rng=seedGenerator(61435);
    const wash=c.createLinearGradient(0,0,0,720);
    for(const [p,t] of [[0,'#638491'],[.28,'#cdb689'],[.51,'#f8dda5'],[.68,'#f2dba8'],[.88,'#789497'],[1,'#22464b']] as const)wash.addColorStop(p,t);
    c.fillStyle=wash;c.fillRect(0,0,1536,720);
    const sun=c.createRadialGradient(619,194,42,619,194,231);
    sun.addColorStop(0,'#ffcc8cba');sun.addColorStop(1,'#f1d58900');c.fillStyle=sun;c.fillRect(320,0,630,520);
    c.fillStyle='#cd6041';c.beginPath();c.arc(619,194,56,0,PI*2);c.fill();
    for(let i=0;i<270;i++){
      c.fillStyle=i%2?'#ffdfab17':'#6b756d0d';c.beginPath();
      c.ellipse(rng(0,1536),rng(0,441),rng(71,302),rng(.7,6),rng(-.02,.017),0,PI*2);c.fill();
    }
    function crest(x:number,y:number,w:number,h:number,shade:string,foot:string,n:number,flank:number){
      const paint=c.createLinearGradient(0,y-h,0,y);
      paint.addColorStop(0,shade);paint.addColorStop(1,foot);c.beginPath();
      const top=(u:number)=>{
        const shoulder=pow(1-abs(u),1.05)*(.86+.14*cos(6.36*u+n));
        return y-h*max(0,shoulder+(.047*sin(u*16+n)+.039*sin(u*33+2*n)+.015*sin(u*71)+.009*sin(u*186+n))*pow(shoulder,.37));
      };
      c.moveTo(x-w,y);
      for(let i=-200;i<=200;i++)c.lineTo(x+w*i/200,top(i/200));
      c.lineTo(x+w,y);c.closePath();c.fillStyle=paint;c.fill();
      c.save();c.clip();
      for(let j=0;j<512;j++){
        const u=rng(-1,1),a=x+w*u,b=top(u)+rng(2,h*.28),len=rng(.09,.71)*(y-b);
        c.strokeStyle=j%3?'rgba(10,40,42,.07)':'rgba(255,218,139,.13)';c.lineWidth=rng(.4,3);c.beginPath();
        c.moveTo(a,b);c.bezierCurveTo(a-10*flank,b+len*.59,a+len*.14,b+len*.46,a+len*flank,b+len);c.stroke();
      }
      c.restore();
      c.strokeStyle='#efd6939a';c.lineWidth=.95;c.beginPath();
      for(let i=-200;i<=20;i++)c.lineTo(x+w*i/200,top(i/200)+.5);c.stroke();
    }
    for(let i=0;i<10;i++)crest(i*172+52,402,rng(170,342),rng(77,176),'#92967f','#e9d7ae',i,.62);
    crest(344,434,324,286,'#51716c','#c0c0a0',.14,-.31);
    crest(145,440,376,262,'#365b5d','#9aa789',1.41,-.47);
    crest(1313,411,498,365,'#254c59','#b3b59b',5.3,.124);
    crest(1043,448,271,263,'#345462','#adab8d',1.15,.77);
    crest(1492,494,436,337,'#163942','#7a9585',3.2,.35);
    crest(28,532,482,244,'#284844','#5e7c73',4.67,-.71);
    for(let i=0;i<1407;i++){
      const x=rng(0,1536),y=rng(443,708);
      c.fillStyle=abs(x-619)<rng(4,109)?'#f5b35aad':i%4?'#fcdea338':'#20434242';
      c.fillRect(x,y,rng(1,43),rng(.32,1.4));
    }
    // A single ferry below the rust-coloured sun, two tiny sails, and geese.
    for(const [x,y,s] of [[708,537,1],[857,463,.48],[876,458,.36]]){
      c.save();c.translate(x,y);c.scale(s,s);c.fillStyle='#293d3d';c.beginPath();c.moveTo(-26,-4);c.lineTo(31,-4);
      c.lineTo(19,2);c.lineTo(-17,2);c.fill();c.fillRect(-3,-52,2,49);
      c.fillStyle='#9a613b';c.beginPath();c.moveTo(-5,-49);c.lineTo(-5,-8);c.lineTo(-21,-9);c.quadraticCurveTo(-24,-35,-5,-49);c.fill();
      c.strokeStyle='#854b31';c.lineWidth=.9;c.beginPath();c.moveTo(-1,-49);c.lineTo(23,-3);c.stroke();c.restore();
    }
    for(let i=0;i<9;i++){
      const a=791+i*16,b=183+abs(i-5)*7+rng(-3,11);
      c.lineWidth=rng(1.2,2.4);c.strokeStyle='#36483f';c.beginPath();c.moveTo(a-8,b-6);c.quadraticCurveTo(a,b,a,b+3);c.quadraticCurveTo(a+2,b-3,a+9,b-5);c.stroke();
    }
    // Gnarled ink-pines frame rather than bisect the line of sight.
    const needles=(x:number,y:number,s:number)=>{
      for(let i=0;i<42;i++){
        const d=rng(-1,1),h=pow(1-abs(d),.5);
        c.fillStyle=i%4?'#173638c4':'#35594dd6';
        c.beginPath();c.ellipse(x+d*s,y+s*rng(-.45,-.07)*h,s*rng(.09,.34),s*rng(.05,.17),rng(-.3,.3),0,PI*2);c.fill();
        if(i%3===1){c.fillStyle='#e7b76ec7';c.beginPath();c.ellipse(x+d*s,y-.43*s*h,2,.92,rng(-.8,.8),0,PI*2);c.fill()}
      }
    };
    const pine=(x:number,y:number,s:number,flip:number)=>{
      c.save();c.translate(x,y);c.scale(flip*s,s);
      const limbs=[
        [0,0,29,-27,19,-103,17],[19,-103,-44,-144,21,-181,13],[21,-181,92,-204,62,-274,7],
        [62,-274,54,-304,100,-329,5],[36,-245,-35,-242,-76,-251,7],[18,-178,91,-175,156,-220,6],
        [16,-109,62,-144,122,-142,6],[-19,-221,-50,-191,-121,-209,5],[54,-256,24,-263,-16,-300,4]
      ];
      for(const [a,b,d,e,g,j,w] of limbs){
        c.lineCap='round';c.strokeStyle='#172e31';c.lineWidth=w;c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(d,e,g,j);c.stroke();
        c.lineWidth=.98;c.strokeStyle='#c39357';c.stroke();
      }
      for(const [a,b,s] of [[99,-333,95],[151,-225,77],[101,-151,75],[-82,-252,78],[-113,-209,48],[-29,-294,56]])needles(a,b,s);
      c.restore();
    };
    crest(1290,746,517,182,'#234340','#132e34',.11,.5);
    crest(26,758,421,139,'#203b38','#142932',1.474,.43);
    // Anchor the pine above the water to the left bank where the fan turns.
    c.beginPath();c.moveTo(118,641);c.bezierCurveTo(95,666,69,642,45,685);
    c.lineCap='round';c.lineWidth=15;c.strokeStyle='#172e31';c.stroke();
    c.lineWidth=.96;c.strokeStyle='#c39357';c.stroke();
    pine(118,641,.83,1);pine(1466,667,1.35,-1);pine(1188,635,.67,-1);pine(317,735,.59,1);
    for(let i=0;i<28711;i++){
      c.fillStyle=i%3?'#62331f0e':'#ffe9b331';c.fillRect(rng(0,1536),rng(0,720),rng(.62,3.17),rng(.4,2.2));
    }
    c.fillStyle='#9c3e32';c.fillRect(493,120,16,21);c.fillStyle='#dfa661';c.fillRect(496,124,10,2);c.fillRect(502,126,2,11);c.fillRect(496,127,2,7);
  },{willReadFrequently:true});
}
function screens(k:WardAtelier){
  const map=giltLake(),silk=k.mat(map),w=.807,angle=.16;
  if(map){silk.emissiveMap=map;silk.emissive.setRGB(.29,.242,.188)}
  const pitch=w*cos(angle),cx=-2.35,z=-53.57;
  k.solid(cx,floor,z,6*pitch+.08,2.767,.318);
  const surfaces:T.BufferGeometry[]=[];
  for(let leaf=0;leaf<6;leaf++){
    const yaw=(leaf%2?1:-1)*angle,f=k.near(cx+(leaf-2.5)*pitch,z,yaw);
    f.b(frame,0,5.371,0,w-.002,2.575,.061,k.plank,false);
    const panel=k.face.clone(),uv=panel.attributes.uv;
    for(let n=0;n<uv.count;n++)uv.setX(n,(leaf+uv.getX(n))/6);
    surfaces.push(panel.scale(w-.042,2.058,1).rotateY(yaw).translate(...f.at(0,5.547,.04)));
    f.b(0x683023,0,4.331,.037,w-.051,.273,.036,k.plank,false);
    f.b(0x613628,0,6.666,.018,w,.042,.081,k.plank,false);
    for(const s of [-1,1]){
      f.b(0x47231d,.5*s*(w-.019),5.377,.047,.028,2.575,.038,k.flat,false);
      f.b(brass,s*(w*.5-.022),5.54,.054,.007,2.122,.014,k.brass,false);
      f.b(brass,0,5.547+s*1.037,.051,w-.027,.02,.023,k.brass,false);
      f.b(0x2b2520,s*.321,4.069,0,.064,.329,.099,k.flat,false);
      f.b(brass,s*.321,3.931,0,.069,.054,.11,k.brass,false);
      f.b(brass,s*.346,4.337,.058,.014,.212,.012,k.brass,false);
      f.b(brass,0,4.337+s*.106,.058,.692,.014,.012,k.brass,false);
      f.b(0xa17449,s*.153,4.337,.058,.284,.014,.012,k.brass,false);
    }
    k.at('护屏金环',k.medallion,k.brass,bronze,...f.at(0,4.337,.074),.079,.079,.027,rot(yaw),false);
    k.contact(...f.at(0,3.906,0),1.5,.68);
  }
  k.at('金碧六扇屏 · 江晚',mergeGeometries(surfaces),silk,0xfffdea,0,0,0,1,1,1,undefined,false);
  surfaces.forEach(g=>g.dispose());
  // Silk cords leave the centre light enough for the seated figures.
  const cloth=patch(24,17,(u,v)=>{
    const bow=pow(abs(v-.622),1.42),side=pow(abs(v-.622),1.21);
    return [(.5-u)*(.211+1.746*bow)+side*.386,(7.006-2.982*v)+.047*v*v*(1+sin(u*PI*7)),.047*sin(u*PI*9)*(1.3+bow)-.074*cos(PI*v)];
  });
  for(const s of [-1,1]){
    const x=cx+s*2.815;
    k.at('挽帘',cloth,k.cloth,0x377378,x,0,z+.716,1,1,1,s<0?rot(PI):undefined,false);
    k.at('帘轴',k.pole,k.brass,brass,x,6.996,z+.716,.024,1.366,.024,rot(0,0,PI/2),false);
    k.at('帘绦',k.pole,k.brass,bronze,x,5.146,z+.717,.154,.093,.129,undefined,false);
    k.beam([x,5.13,z+.82],[x-s*.153,4.791,z+.88],.012,brass,false,false);
    k.at('金穗',k.taper,k.brass,0xbc7138,x-s*.152,4.705,z+.88,.039,.196,.042,undefined,false);
    k.solid(x,floor,z+.716,.357,3.01,.293);
  }
}

function rug(k:WardAtelier){
  const atlas=texture(704,960,c=>{
    const r=seedGenerator(801295);
    c.fillStyle='#827656';c.fillRect(0,0,704,960);
    c.fillStyle='#215159';c.fillRect(3,3,698,954);
    c.fillStyle='#81352d';c.fillRect(16,16,672,928);
    c.fillStyle='#28484c';c.fillRect(62,62,580,836);
    for(const offset of [6,11,16,20,58,63,66,83]){
      c.lineWidth=offset===16?4:1.7;c.strokeStyle=offset!==83?'#e0b473':'#9e8a66';
      c.strokeRect(offset,offset,704-offset*2,960-offset*2);
    }
    const bud=(x:number,y:number,n:number,s:number,colour:string)=>{
      c.save();c.translate(x,y);
      for(let j=0;j<n;j++){
        c.rotate(2*PI/n);
        c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-.46*s,-.61*s,-.135*s,-.623*s,0,-s);
        c.bezierCurveTo(.135*s,-.623*s,.46*s,-.61*s,0,0);
        c.lineWidth=s/15;c.strokeStyle='#c5995d';c.fillStyle=colour;c.fill();c.stroke();
      }
      c.fillStyle='#e8b467';c.beginPath();c.arc(0,0,.18*s,0,PI*2);c.fill();c.restore();
    };
    for(const a of [40,664])for(let i=0;i<=22;i++)bud(a,40+i*40,6,14,i%2?'#ce7f45':'#458680');
    for(const b of [40,920])for(let i=1;i<16;i++)bud(40+i*39,b,6,14,i%2?'#ce7f45':'#458680');
    for(const x of [0,704])for(const y of [0,960]){
      c.save();c.translate(x,y);c.scale(x?-1:1,y?-1:1);
      c.strokeStyle='#d9ae71';c.lineWidth=3.1;
      for(const d of [0,6]){
        c.beginPath();c.moveTo(83+d,244+d);c.lineTo(116+d,244+d);c.lineTo(116+d,191+d);
        c.lineTo(191+d,191+d);c.lineTo(191+d,116+d);c.lineTo(244+d,116+d);c.lineTo(244+d,83+d);c.stroke();
      }
      bud(135,135,8,42,'#8e4234');bud(226,238,6,23,'#834031');c.restore();
    }
    for(const y of [195,765])bud(352,y,8,53,'#a34c33');
    for(const radius of [217,208,204,175,153,147,71]){
      c.beginPath();c.arc(352,480,radius,0,PI*2);c.lineWidth=[208,175].includes(radius)?4.7:2;
      c.strokeStyle=radius===175?'#ab5942':'#c28e59';c.stroke();
    }
    for(let i=0;i<24;i++){
      const phi=i*PI/12;bud(352+183*cos(phi),480+183*sin(phi),8,16,'#c46138');
    }
    bud(352,480,12,141,'#86462e');bud(352,480,8,87,'#2f6667');bud(352,480,6,41,'#ae4d35');
    for(let i=0;i<960;i++){c.fillStyle=i%2?'#2a040825':'#fff1d612';c.fillRect(0,i,704,.6)}
    for(let i=0;i<9500;i++){c.fillStyle=i%2?'#110f0e1f':'#eccca033';c.fillRect(r(0,704),r(0,960),r(.5,3.8),.73)}
  },{willReadFrequently:true});
  const mat=k.mat(atlas);
  if(atlas){mat.emissiveMap=atlas;mat.emissive.setRGB(.054,.078,.093)}
  k.at('缂丝 · 团花地衣',k.face,mat,0xfffff0,-2.42,3.911,-49.891,3.04,4.141,1,rot(0,-PI/2),false);
  for(let n=0;n<89;n++)for(const s of [-1,1]){
    const x=-3.916+n*.034;
    k.box(n%4?0xc59e6d:0x755241,x,3.906,-49.891+s*2.096,.023,.008,.051+sin(n*8.3)*.015,undefined,k.flat,false);
  }
}

/** Chamber joinery and objects. Only the two deepest pieces split the route:
 * one can go straight towards the host, left to a side table or through the
 * openwork partition into the writing bay. Nothing covers the fallen ring. */
function study(k:WardAtelier){
  const rng=seedGenerator(28313);
  // The overhanging sweep of the two adjoining roofs ends inside these solid
  // storage recesses. Their door plane, not a plaster cut-out, is walkable up to.
  for(const side of [-1,1]){
    const f=k.near(7.442*side,-46.572,-side*PI/2);
    f.solid(0,floor,0,1.916,2.902,.774);
    f.b(frame,0,5.365,0,1.915,2.849,.749,k.plank);
    f.b(wood,0,6.706,0,1.997,.115,.831,k.plank,false);
    f.b(brass,0,6.634,.387,1.985,.025,.025,k.brass,false);
    for(const h of [4.009,4.673,6.541])f.b(wood,0,h,.376,1.916,.121,.086,k.flat,false);
    for(const s of [-1,1]){
      f.b(0x773628,s*.436,5.592,.376,.846,1.754,.065,k.plank,false);
      f.b(0x672821,s*.436,4.347,.376,.846,.452,.065,k.plank,false);
      for(const u of [s*.1,s*.764]){
        f.b(0xa96132,u,5.592,.413,.012,1.552,.014,k.brass,false);
        f.b(0xa96132,u,4.347,.413,.012,.324,.014,k.brass,false);
      }
      for(const y of [4.185,4.509,4.816,6.368])f.b(0x9a5b33,s*.433,y,.413,.671,.013,.014,k.brass,false);
      for(const y of [4.347,5.258]){
        k.at('柜鼻',k.pole,k.brass,brass,...f.at(s*.092,y,.427),.102,.039,.102,rot(f.yaw,PI/2),false);
        k.at('吊环',k.medallion,k.brass,bronze,...f.at(s*.092,y-.035,.463),.048,.066,.038,rot(f.yaw),false);
      }
    }
  }
  // Real cut-through moon roundel and key fret, not an opaque flat wall.
  const screen=k.near(1.775,-51.672,PI/2);
  screen.solid(0,floor,0,4.471,3.164,.243);
  screen.b(0x472528,0,4.318,0,4.45,.836,.155,k.plank);
  screen.b(0x292022,0,6.885,0,4.51,.319,.204,k.plank,false);
  for(const y of [4.071,4.674,6.743]){
    screen.b(wood,0,y,0,4.571,.086,.236,k.plank,false);
    screen.b(0xc68c5c,0,y+.046,0,4.57,.013,.239,k.brass,false);
  }
  for(let i=-2;i<=2;i++){
    const u=i*1.096;
    screen.post(frame,u,floor,0,.073,3.183,true);
    for(const s of [-1,1]){
      const a=u+s*.11;
      if(abs(a)>2.2)continue;
      screen.b(wood,a,5.701,0,.022,2.041,.047,k.flat,false);
      for(const y of [4.843,6.556]){
        const dy=y>5?-1:1;
        screen.b(wood,a+s*.141,y,0,.294,.035,.044,k.flat,false);
        screen.b(wood,a+s*.289,y+dy*.096,0,.032,.205,.044,k.flat,false);
        screen.b(wood,a+s*.216,y+dy*.186,0,.166,.036,.044,k.flat,false);
        screen.b(wood,a+s*.139,y+dy*.121,0,.026,.124,.044,k.flat,false);
        screen.b(brass,a+s*.067,y+dy*.317,0,.151,.023,.046,k.brass,false);
      }
    }
  }
  for(let j=0;j<4;j++){
    const u=(j-1.5)*1.096;
    k.at('圆窗花',k.medallion,k.flat,wood,...screen.at(u,5.714,0),.413,.41,.198,rot(PI/2),false);
    k.at('铜饰',k.glazeRing,k.brass,brass,...screen.at(u,5.714,0),.478,.478,.464,rot(PI/2),false);
    for(const d of [-1,1]){
      screen.line([u,5.714+d*.399,0],[u,5.714+d*1.029,0],.019,wood);
      screen.line([u,5.714+d*.509,0],[u+.249,5.714+d*.406,0],.014,brass);
      screen.line([u,5.714+d*.509,0],[u-.249,5.714+d*.406,0],.014,brass);
      screen.b(0x9d6732,u,4.329+d*.207,0,.747,.013,.172,k.brass,false);
      screen.b(0x9d6732,u+d*.37,4.329,0,.012,.421,.172,k.brass,false);
    }
  }
  // Book cloth, deckle edges and silk stitches share the room's box batches.
  const cases=[0x235963,0x446353,0x59473a,0x3b424e,0x27334b,0x7f3826,0x684d36];
  function books(x:number,y:number,z:number,n:number,w:number,theme:number){
    for(let i=0;i<n;i++){
      const h=rng(.042,.082),width=w*rng(.85,1.07),d=width*.682;
      const col=cases[(theme+Math.floor(i/2))%cases.length];
      const a=x+rng(-.021,.021),b=z+rng(-.05,.05);
      const f=k.near(a,b,rng(-.174,.174));
      f.b(0xd7be8c,0,y+h*.5,0,width,h-.006,d,k.flat,false);
      for(const j of [.061,.939])f.b(col,0,y+h*j,0,width+.016,.009,d+.009,k.flat,false);
      f.b(col,0,y+h*.5,d*.5,width+.016,h,.011,k.flat,false);
      f.b(0xf5e7c4,width*.216,y+h+.002,-d*.271,width*.354,.004,d*.149,k.flat,false);
      for(let j=-2;j<=2;j++)f.b(0xbb9967,width*.19*j,y+h*.5,d*.487,.006,h+.007,.042,k.flat,false);
      y+=h+.004;
    }
  }
  const vase=new T.LatheGeometry([[0,0],[.26,0],[.29,.037],[.27,.086],[.281,.143],[.39,.318],[.424,.448],
    [.41,.555],[.384,.629],[.308,.723],[.143,.792],[.128,.886],[.154,.971],[.178,.987],[.177,1],[.143,1],
    [.11,.966],[.102,.902],[.11,.806],[0,.779]].map(([x,y])=>new T.Vector2(x,y)),24);
  function porcelain(x:number,y:number,z:number,h:number,body=0xe6ecdd,pattern=true){
    k.contact(x,y+.001,z,h*1.41,h*1.37);
    k.at('瓷瓶',vase,pattern?k.porcelain:k.tea,body,x,y,z,h,h,h,undefined,false);
    for(const [level,rad] of [[.06,.288],[.795,.143],[.995,.174]]){
      k.at('瓷口',k.glazeRing,k.brass,brass,x,y+h*level,z,h*rad,h*rad,h*rad,rot(0,PI/2),false);
    }
  }
  // Floor-facing sleeves of paper / counters. Bound volumes remain horizontal.
  const racks=[{x:5.494,w:3.656,n:5},{x:2.837,w:1.224,n:2}];
  for(const {x,w,n} of racks){
    const z=-54.011;
    k.solid(x,floor,z,w,2.839,.638);
    k.box(0x482720,x,5.354,z-.233,w,2.676,.086,undefined,k.plank,false);
    for(let i=0;i<=n;i++){
      k.box(0x693427,x+w*(i/n-.5),5.316,z,.062,2.81,.542,undefined,k.plank,false);
    }
    for(let j=0;j<=5;j++){
      const y=4.091+j*.509;
      k.box(wood,x,y,z,w+.106,.061,.584,undefined,k.plank,false);
      k.box(brass,x,y-.011,z+.297,w+.12,.011,.014,undefined,k.brass,false);
      if(j===5)break;
      for(let i=0;i<n;i++){
        const a=x+w*((i+.5)/n-.5);
        if([7,11,19].includes(i+j*5))porcelain(a,y+.03,z,.356,j===1?0x6b9590:0xe7dfc1,j!==1);
        else if((j===2&&i===1)||j===0){
          k.box(0x853e28,a,y+.231,z,w/n-.096,.398,.527,undefined,k.plank,false);
          k.box(brass,a,y+.271,z+.268,.089,.063,.023,undefined,k.brass,false);
          k.box(ink,a,y+.271,z+.282,.03,.022,.016,undefined,k.flat,false);
        }else if((j+n+i)%5!==0)books(a,y+.031,z+.064,Math.floor(rng(2,7)),w*.65/n,i+j);
      }
    }
    k.box(0x67382c,x,6.682,z,w+.134,.091,.678,undefined,k.plank,false);
    k.contact(x,3.91,z,w*1.46,1.413);
  }
  // A working desk, rather than a second receiving seat. No duplicate letter.
  const top=4.721;
  books(3.681,top,-51.757,3,.464,1);
  books(-.086,4.757,-51.935,2,.341,0);
  books(-5.531,4.878,-53.736,3,.456,3);
  k.box(0x284438,4.873,top+.006,-51.602,1.61,.014,.911,undefined,k.tea,false);
  for(const side of [-1,1]){
    k.box(0xb59758,4.873,top+.014,-51.602+side*.423,1.569,.005,.012,undefined,k.brass,false);
    k.box(0xb59758,4.873+side*.784,top+.014,-51.602,.012,.005,.851,undefined,k.brass,false);
  }
  k.box(0xa88758,4.65,top+.052,-51.786,.586,.067,.328,rot(-.082),k.flat,false);
  for(let i=0;i<4;i++){
    const z=-51.902+i*.078;
    k.at('手卷',k.pole,k.flat,0xd7c6a2,4.639,top+.117,z,.037,.63,.037,rot(-.082,0,PI/2),false);
    k.at('缚带',k.pole,k.flat,i===2?0x8b4034:0x384a53,4.646,top+.117,z,.041,.039,.041,rot(-.082,0,PI/2),false);
    k.at('轴头',k.pole,k.brass,0x93613b,4.315,top+.117,z-.027,.024,.084,.024,rot(-.082,0,PI/2),false);
  }
  k.at('笔筒',k.pole,k.plank,wood,5.428,top+.129,-51.907,.114,.226,.114,undefined,false);
  k.at('笔筒口',k.pole,k.flat,ink,5.428,top+.24,-51.907,.103,.009,.103,undefined,false);
  for(let i=0;i<7;i++){
    const a=i*.897;const tip:XYZ=[5.428+.131*cos(a),top+rng(.32,.491),-51.907+.112*sin(a)];
    k.beam([5.428+.055*cos(a),top+.176,-51.907+.05*sin(a)],tip,.009,i%2?brass:frame,false,false);
    k.beam(tip,[tip[0]+.026*cos(a),tip[1]+.062,tip[2]+.02*sin(a)],.012,i%2?0xf0d2a5:ink,true,false);
  }
  k.at('砚',k.pole,k.tea,0x343635,5.31,top+.048,-51.379,.189,.067,.114,undefined,false);
  k.at('砚池',k.pole,k.tea,0x111e21,5.31,top+.08,-51.379,.126,.003,.068,undefined,false);

  // A sprig from the garden. Every branch divides independently; the porcelain
  // at the foot remains visible even on the opposite, unlit side of the room.
  const fleck=new T.IcosahedronGeometry(1);
  const blossom=(x:number,y:number,z:number,scale:number)=>{
    const base:XYZ=[x,y+.275*scale,z];
    porcelain(x,y,z,.394*scale);
    const twig=(point:XYZ,angle:number,length:number,order:number)=>{
      const [a,b,d]=point,t:XYZ=[a+length*sin(angle),b+length*cos(angle),d+rng(-.15,.12)*length];
      k.beam(point,t,(.0027+order*.003)*scale,0x52392c,true,false);
      if(order===0){
        const r=rng(.033,.053)*scale;
        for(let i=0;i<5;i++){
          const t0=i*PI*.4;
          k.at('折枝梅',fleck,k.flat,i%2?0xe69789:0xffcac3,t[0]+cos(t0)*r,t[1]+sin(t0)*r,t[2]+i*.001,.754*r,.433*r,.41*r,rot(rng(-.41,.44),0,t0),false);
        }
        k.at('花心',fleck,k.brass,0xc58c46,...t,.325*r,.35*r,.414*r,undefined,false);
      }else{
        for(let i=0;i<2;i++){
          const a=angle+(i===0?1:-1)*rng(.11,.875);
          twig(t,a,length*rng(.477,.834),order-1);
        }
        k.at('折枝 · 叶',fleck,k.flat,rng()<.52?0x467158:0x749065,t[0]-.029*scale,t[1]+.04*scale,t[2],.018*scale,.067*scale,.023*scale,rot(.176,.114,.866),false);
      }
    };
    for(const a of [-.578,-.14,.31])twig(base,a,rng(.241,.365)*scale,3);
  };
  blossom(-6.302,4.876,-53.698,1.03);
  porcelain(-6.714,4.876,-53.514,.225,0x61918b,false);
  porcelain(6.371,top,-51.309,.281);
  // The foreground tray is deliberately low; the hand and ring camera rays
  // never have to pass through it.
  const x=-.391,z=-51.66;
  k.at('小茶盘',k.pole,k.plank,wood,x,4.782,z,.344,.047,.271,undefined,false);
  k.at('铜沿',k.glazeRing,k.brass,brass,x,4.801,z,.346,.266,.562,rot(0,PI/2),false);
  const cup=new T.LatheGeometry([[0,0],[.481,0],[.509,.051],[.513,.191],[.884,.642],[.97,.931],[1,1],[.911,1],[.803,.702],[.43,.366],[0,.131]].map(([x,y])=>new T.Vector2(x,y)),22);
  for(const [u,v] of [[-.161,.098],[.106,.118]]){
    k.contact(x+u,4.806,z+v,.183,.167);
    k.at('盏',cup,k.porcelain,0xf4fbfa,x+u,4.808,z+v,.082,.103,.082,undefined,false);
    k.at('茶',k.pole,k.tea,0xaa5a1a,x+u,4.892,z+v,.072,.003,.072,undefined,false);
    k.at('碗沿',k.glazeRing,k.brass,brass,x+u,4.911,z+v,.081,.081,.067,rot(0,PI/2),false);
  }
  porcelain(x-.071,4.804,z-.084,.229,0x629781,false);
  k.at('盖',k.paper,k.tea,0x90b8a6,x-.071,5.039,z-.084,.047,.018,.047,undefined,false);
  k.at('钮',k.paper,k.brass,brass,x-.071,5.059,z-.084,.014,.016,.014,undefined,false);
}

function hangingScrolls(k:WardAtelier){
  const wash=texture(512,960,c=>{
    const rand=seedGenerator(741208);
    c.fillStyle='#4a796e';c.fillRect(0,0,512,960);
    c.fillStyle='#ae9459';c.fillRect(25,78,462,805);c.fillStyle='#eee3bb';c.fillRect(30,83,452,795);
    c.save();c.beginPath();c.rect(30,83,452,795);c.clip();
    for(let j=0;j<5;j++){
      let x=rand(-220,374),y=895,a=rand(-.144,.61),w=rand(5,15);
      const bark=j<3?'#6377689a':'#223633';
      for(let i=0;i<8;i++){
        const u=rand(118,224),nextX=x+u*sin(a),nextY=y-u*cos(a);
        c.lineWidth=w;c.strokeStyle=bark;c.beginPath();c.moveTo(x,y);c.lineTo(nextX,nextY);c.stroke();
        c.lineWidth=1.8;c.strokeStyle='#b7a66d';
        c.beginPath();c.moveTo(nextX-.77*w,nextY);c.lineTo(nextX+.77*w,nextY);c.stroke();
        for(let n=-1;n<=1;n+=2){
          c.strokeStyle=bark;c.lineWidth=1.81;c.beginPath();c.moveTo(nextX,nextY);
          c.quadraticCurveTo(nextX+n*47,nextY-66,nextX+n*124,nextY-47);c.stroke();
          for(let m=0;m<9;m++){
            const t=rand(.18,1),l=rand(48,105),leaf=n*rand(.21,1.45);
            c.save();c.translate(nextX+118*n*t,nextY-47*t*(1.72-.72*t));c.rotate(leaf);
            c.fillStyle=m%4?bark:'#997639af';c.beginPath();c.moveTo(0,0);
            c.quadraticCurveTo(-11,-l*.3,0,-l);c.quadraticCurveTo(9,-l*.4,0,0);c.fill();c.restore();
          }
        }
        x=nextX;y=nextY;a+=rand(-.06,.11);w*=.909;
      }
    }
    c.restore();
    for(let i=0;i<5530;i++){c.fillStyle=i%2?'#5a321a20':'#ffeece1b';c.fillRect(rand(0,512),rand(0,960),2,.96)}
    c.fillStyle='#8e2e21';c.fillRect(418,763,27,43);
    c.strokeStyle='#eeb472';c.lineWidth=2.3;c.strokeRect(422,768,19,32);
  });
  const m=k.mat(wash);
  if(wash){m.emissiveMap=wash;m.emissive.setRGB(.072,.066,.054)}
  for(const [x,z,yaw] of [[-7.628,-51.021,PI/2],[7.628,-50.984,-PI/2]]){
    const f=k.near(x,z,yaw);
    k.at('竹影立轴',k.face,m,0xf4f6eb,x,5.786,z,.944,1.77,1,rot(yaw),false);
    for(const sign of [-1,1]){
      k.at('轴杆',k.pole,k.flat,wood,...f.at(0,5.786+sign*.875,0),.023,1.008,.023,rot(yaw,0,PI/2),false);
      for(const s of [-1,1])k.at('封头',k.pole,k.brass,brass,...f.at(s*.54,5.786+sign*.875,0),.034,.076,.034,rot(yaw,0,PI/2),false);
    }
    for(const s of [-1,1])f.line([s*.326,6.68,0],[0,6.873,-.022],.006,brass);
  }
}

function furnish(k:WardAtelier){
  const shade=new T.CylinderGeometry(.855,1,1,8);
  consoleTable(k,-3.98,-51.23,.873,1.01,.793);
  readingLight(k,shade,-3.98,5.42,-51.23);
  readingLight(k,shade,-.04,6.41,-49.84,true);
  consoleTable(k,-5.99,-53.71,2.073,.978,.894);
  consoleTable(k,4.932,-51.584,3.501,.821,1.217);
  readingLight(k,shade,6.027,5.23,-51.73);
  for(const [x,y,z] of [[-6.022,6.45,-49.077],[1.577,6.38,-53.459],[4.861,6.408,-47.213]])readingLight(k,shade,x,y,z,true);
  // The seat model belongs to the cast. Only permanent player contact and the
  // shadow footprint of the chair are included in the static furniture.
  k.solid(-2.34,floor,-51.46,.66,.911,.6);
  k.contact(-2.34,3.931,-51.46,1.34,1.176);
  for(const [x,y,z,strength,reach,color] of [
    [-3.98,5.42,-51.23,5.9,5.31,0xffbd78],[-.04,6.41,-49.84,6.2,5.68,0xffd196],
    [5.917,5.379,-51.713,3.43,4.75,0xffb167]
  ]){
    const lamp=new T.PointLight(color,strength,reach,1.83);
    lamp.position.set(x,y,z);k.root.add(lamp);
    k.animations.push(t=>lamp.intensity=strength*(.35+.65*k.night.value)*(1+.023*sin(3.32*t+x)+.014*sin(6.438*t-.621*z)));
  }
}

/** Host must have flushed its static garden batch first. All collision volumes
 * exist before this returns; the host can copy their references just once. */
export function makeWardAudienceRoom(k:WardAtelier,carving:T.MeshLambertMaterial,puncture:{value:number}):WardAudienceRoom{
  const pos=(a:readonly [number,number,number])=>new V(...a).add(k.origin);
  const markers={} as WardAudienceRoom['markers'],routes={} as WardAudienceRoom['routes'],shots={} as WardAudienceRoom['shots'];
  for(const name of Object.keys(anchors) as AudienceMark[])markers[name]=pos(anchors[name]);
  for(const name of Object.keys(paths) as (keyof typeof paths)[])routes[name]=paths[name].map(t=>markers[t].clone());
  for(const name of Object.keys(lenses) as (keyof typeof lenses)[]){
    const [eye,focus,fov]=lenses[name];shots[name]={eye:pos(eye),focus:pos(focus),fov};
  }
  const blocker=envelope(k);k.flush();
  const west=leaf(k,-1,carving),east=leaf(k,1,carving);
  const root=batch(k,'月窗内 · 花厅',()=>{
    roomShell(k,puncture);furnish(k);screens(k);rug(k);study(k);hangingScrolls(k);
  });
  const tableIndex=k.colliders.length;
  const table=batch(k,'东侧小几',()=>consoleTable(k,-.274,-51.754,.974,.857,.851));
  const sideTable=k.colliders[tableIndex],intactBox=sideTable.box.clone();
  root.add(table);
  const candlesticks=batch(k,'西案上两支白烛',()=>{
    const candleShape=k.pole.clone();
    for(const [x,h] of [[-6.22,.174],[-5.861,.194]]){
      const y=floor+.978,z=-53.455;
      k.at('墨釉烛托',k.pole,k.flat,0x3b3230,x,y+.016,z,.092,.032,.092);
      k.at('白蜡烛身',candleShape,k.flat,0xe9e4d6,x,y+.032+h*.5,z,.046,h,.046);
      k.at('焦烛芯',k.pole,k.flat,0x393138,x,y+.038+h,z,.007,.016,.007,rot(.13,0,.10));
    }
  });
  const flameShape=new T.SphereGeometry(1,12,8);
  const flameOuter=new T.MeshBasicMaterial({color:new T.Color(4.2,1.08,.18),toneMapped:false});
  const flameInner=new T.MeshBasicMaterial({color:new T.Color(5.2,3.62,1.43),toneMapped:false});
  const flames:[T.Mesh,T.Mesh][]=[];
  for(const [x,h] of [[-6.22,.174],[-5.861,.194]]){
    const y=floor+.978+.037+h,z=-53.455;
    const outer=new T.Mesh(flameShape,flameOuter),inner=new T.Mesh(flameShape,flameInner);
    outer.position.set(x,y+.028,z);inner.position.set(x,y+.018,z+.011);
    outer.scale.set(.011,.030,.011);inner.scale.set(.006,.015,.006);
    candlesticks.add(outer,inner);flames.push([outer,inner]);
  }
  candlesticks.visible=false;root.add(candlesticks);
  const seat=new T.Group(),seatSurface=new T.MeshStandardMaterial({color:0x513023,roughness:.83});
  const seatCushion=new T.MeshStandardMaterial({color:0x71645a,roughness:.94});
  seat.name='花厅西侧单椅';seat.position.set(-3.91,3.9,-47.98);seat.rotation.y=-.72;
  const block=(w:number,h:number,d:number,x:number,y:number,z:number,mat=seatSurface)=>{
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=true;seat.add(m);return m;
  };
  block(.55,.062,.45,0,.362,0);
  block(.50,.038,.40,0,.405,0,seatCushion);
  for(const x of [-.209,.209])for(const z of [-.166,.166])block(.051,.341,.054,x,.17,z);
  for(const x of [-.223,.223])block(.048,.401,.052,x,.585,.201);
  block(.48,.051,.05,0,.785,.201);
  for(const x of [-.141,0,.141])block(.048,.237,.019,x,.604,.201);
  seat.visible=false;root.add(seat);
  const chairIndex=k.colliders.length;
  k.solid(-3.91,3.9,-47.98,.66,.91,.60);
  const chair=k.colliders[chairIndex],chairBounds=chair.box.clone();
  const movable=(obj:Collider,value:boolean,box:T.Box3)=>{
    obj.box.copy(box);
    if(!value){obj.box.min.y+=overhead-floor+1;obj.box.max.y+=overhead-floor+1;}
  };
  movable(chair,false,chairBounds);
  root.visible=false;k.root.add(root);
  let open=false,done=false,progress=0,clock=0,began=0;
  const pose=(amount:number)=>{
    progress=amount;
    const turn=amount*amount*(3-2*amount)*PI*.499;
    // Queueing a forward stride before the invitation finishes must not let
    // the player run through the painted doors. Release only after the actual
    // hinge angle leaves a passage wider than the capsule and both handles.
    const passable=half*(1-cos(turn))>.532;
    const base=passable?overhead+.16:floor;
    blocker.box.min.y=k.origin.y+base;blocker.box.max.y=k.origin.y+base+2.803;
    west.rotation.y=turn;east.rotation.y=-turn;
    west.updateMatrixWorld(true);east.updateMatrixWorld(true);
  };
  const update=(t:number)=>{
    if(done||!Number.isFinite(t))return;
    clock=t;
    if(candlesticks.visible)for(const [i,[outer,inner]] of flames.entries()){
      const f=1+.09*sin(t*8.4+i*2.4)+.06*sin(t*12.2+i*.65);
      outer.scale.y=.030*f;
      inner.scale.y=.015*f;
      outer.rotation.z=.095*sin(t*3.58+i*1.46);
    }
    if(open&&progress<1)pose(t<began?1:min(1,(t-began)/.46));
  };
  const setOpen=(state:boolean,animate=false)=>{
    if(done||state===open)return;
    open=state;
    root.visible=open||puncture.value===1;
    began=clock;pose(state&&!animate?1:0);
  };
  return {
    root,markers,shots,routes,floor:floor+k.origin.y,blocker,sideTable,whiteCandlesChair:chair,
    setSideTableIntact(value){
      if(done)return;
      table.visible=value;
      // Keep the actual registered collider reference for physics, camera
      // and the story. A repeat/cancel restores the exact original bounds.
      movable(sideTable,value,intactBox);
    },
    setWhiteCandlesVisible(value){if(!done){candlesticks.visible=seat.visible=value;movable(chair,value,chairBounds)}},
    seats:[{center:pos([-2.34,4.35,-51.46]),width:.59,depth:.54,direction:new V(0,0,1)}],
    get open(){return open},get swing(){return progress},get pierced(){return puncture.value===1},
    setOpen,update,
    setPierced(s){if(!done){puncture.value=s?1:0;root.visible=open||s}},
    contains(p){
      const x=p.x-k.origin.x,y=p.y-k.origin.y,z=p.z-k.origin.z;
      return !done&&open&&abs(x)<=edge+.04&&y>=floor-.14&&y<overhead+.11&&z>=back-.03&&z<=facade+.016;
    },
    // The common atlas, renderables, geometries and textures are disposed once
    // by the garden owner, after both static and hinged groups are traversed.
    dispose(){if(!done){setOpen(false);puncture.value=0;root.visible=false;done=true}}
  };
}
