import * as T from 'three';
import type {Collider} from '../../types';
import {PI,sin,cos,min,max,abs,rot,pow,V,SURFACE,patch,seedGenerator,type XYZ} from './HarborKit';
import {WardAtelier,Face,ink,soot,bronze,verdigris,lacquer,timber} from './WardAtelier';
import {canopyLight,gardens} from './WardGarden';
import {WardMainGate} from './WardMainGate';

/** A self-contained playable exterior, not a map of all Jiayuan. The mansion
 * is closed; no quest flags, time jumps, NPCs or changes to the dock. The
 * routes and metre dimensions are our staging, not claims about the novel.
 *
 * Local (0,0,0) starts past the return gate, facing -Z. All exported points,
 * colliders and area queries use WORLD coordinates. The optional origin is
 * cloned at creation. Call update(clockSeconds, nightFraction) before render;
 * pass the same fraction (0 = noon, 1 = night) to the host renderer.
 *
 * The first lookout is at the second-floor street window. The west balcony
 * and the third-floor gallery are free views, not substitutes for that beat.
 */
export type WardMark='spawn'|'crossing'|'market'|'wide'|'forecourt'|'gate'|'backLane'|'sideDoor'|
  'eastTurn'|'eastArch'|'eastEnd'|'westEnd'|'towpath'|'tavern'|'firstFoot'|'landing'|
  'windowTurn'|'lookout'|'riverView'|'secondFoot'|'top'|'gallery';
export type WardRoute='avenue'|'backWay'|'window'|'upper'|'river'|'returnLane'|'horse';
export interface MoWard{
  readonly root:T.Group;
  readonly spawn:T.Vector3;
  readonly markers:Record<WardMark,T.Vector3>;
  readonly routes:Record<WardRoute,T.Vector3[]>;
  /** Free landing points; the caller owns guards and all dialogue. */
  readonly guardSlots:T.Vector3[];
  readonly colliders:Collider[];
  readonly canon:true;
  readonly waterLevel:number;
  readonly worldEdge:number;
  readonly night:number;
  readonly returnDoor?:WardMainGate;
  terrain(x:number,z:number):number;
  /** Give fromY when testing stairs: the tavern has three real floors. */
  ground(x:number,z:number,fromY?:number):number;
  surface(x:number,z:number):'stone'|'water';
  ripple(x:number,z:number,amplitude?:number):void;
  setNight(fraction:number|boolean):void;
  setSeated(atWindow:boolean):void;
  update(time:number,night?:number|boolean):void;
  /** Post-physics guard only for invalid teleports or a crossed river railing. */
  recover(position:T.Vector3,velocity?:T.Vector3):boolean;
  dispose():void;
}

const STORY=3.9, ANTE=-46, STAIR=-42.26;
const west=-25.99,east=21.61,returnGate=8.45;
const first=-8.57,last=-16.37,flightA=-22.39,flightB=-17.16;
const span=last-first;
const beige=0xbaaa91, iron=0x423630, blueTile=0x506072, redWood=0x813526;

const landmarks:Record<WardMark,XYZ>={
  spawn:[0,0,0],crossing:[0,0,-9],market:[0,0,flightA],
  wide:[0,0,-35.5],forecourt:[-6,0,-35.5],gate:[-6,.972,-45.04],
  backLane:[18.8,0,-55.3],sideDoor:[17.21,0,-55.3],eastTurn:[18.8,0,-9],
  eastArch:[18.8,0,-29.5],eastEnd:[18.8,0,-35.5],westEnd:[-22.21,0,-35.5],
  towpath:[-22.21,0,-23.38],tavern:[-4.14,0,flightA],firstFoot:[-7.2,0,flightA],
  landing:[-17.98,STORY,flightA],windowTurn:[-17.98,STORY,-27.2],
  lookout:[-12.7,STORY,-27.2],riverView:[-19.34,STORY,-25.64],
  secondFoot:[-17.98,STORY,flightB],top:[-7.22,STORY*2,flightB],gallery:[-7.22,STORY*2,-27.05]
};
const itineraries:Record<WardRoute,WardMark[]>={
  avenue:['spawn','crossing','market','wide','forecourt','gate'],
  backWay:['spawn','crossing','eastTurn','eastArch','eastEnd','backLane','sideDoor'],
  window:['spawn','crossing','market','tavern','firstFoot','landing','windowTurn','lookout'],
  upper:['landing','secondFoot','top','gallery'],
  river:['lookout','windowTurn','riverView'],
  returnLane:['backLane','eastEnd','wide','forecourt','westEnd','towpath'],
  horse:['eastEnd','wide','forecourt','westEnd']
};

function paving(k:WardAtelier){
  k.box(0x726f69,2.5,-.586,-25.94,56.8,1.024,77.6,undefined,k.flat,false);
  const r=k.rand;
  // The avenue shows long coursed limestone; the lane has narrower rough courses.
  for(let i=0;i<90;i++){
    const z=8.75-(i+.5)*.811;
    for(let j=0;j<31;j++){
      const x=-25.51+1.612*j+(i%2)*.773;
      if(z< -46.56&&x<15||z>-27.91&&abs(x)>7&&x<15&&x>-19&&abs(z+9)>3.64)continue;
      const lane=x>15.81&&abs(z+36)>6.23;
      const t=new T.Color(lane?0x948e7d:abs(x)<3.117||abs(z+35.5)<3.27?0xc3b39c:0xb0ab9c).multiplyScalar(r(.82,1.139));
      k.box(t,x,-.084+r(-.0035,.0021),z,1.605,.166,.806,undefined,k.paver,false);
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<32;i++)
      k.box(0xa9927e,side*3.71,.006,8-i*1.194,.366,.022,1.183,undefined,k.stone,false);
    for(let i=0;i<38;i++)
      k.box(0x9d947e,-25.13+i*1.238,.005,-35.5+side*3.74,1.228,.025,.289,undefined,k.stone,false);
  }
}

/** The scene-facing and return walls use individually capped piers. */
function screen(f:Face,length:number,h:number,tint:number,side=false){
  const k=f.k;
  f.b(tint,0,h*.5,0,length,h,.446,k.lime);
  f.solid(0,-.12,0,length,h+.74,.492);
  const n=Math.ceil(length/4.6),w=length/n;
  const stone=0x75685a;
  for(let i=0;i<n;i++){
    const x=(i+.5)*w-length/2;
    f.b(0xb69d7b,x,.86,.248,w,.122,.138);
    f.b(0x665348,x,h-.084,.275,w,.191,.193);
    for(let j=0;j<3;j++)for(let t=0;t<3;t++)
      f.b((j+t+i)%3?stone:0x877769,x+w*(t-1)/3,.138+j*.268,.25,w/3-.012,.261,.17,k.stone,false);
    if(side){
      f.b(soot,x,2.034,.261,w*.583,1.321,.111);
      f.lattice(x,2.034,.316,w*.514,1.151,0x56382f,i%3!==1,true);
      f.b(0xb5a288,x,1.331,.336,w*.634,.153,.304);
    }
  }
  for(let i=0;i<=n;i++){
    const x=i*w-length/2;
    f.b(0x8e7e6f,x,h*.5,.188,.367,h+.139,.431,k.stone);
    f.b(0x574641,x,h-.021,.162,.577,.23,.691);
  }
  for(const v of [-1,1]){
    k.box(blueTile,...f.at(0,h+.169,.218*v),length+.338,.125,.82,rot(f.yaw,v*.469));
    k.box(0x3d4149,...f.at(0,h+.359,0),length+.463,.134,.134,rot(f.yaw));
  }
  if(length<35)for(let i=0;i<=Math.floor(length/.237);i++)
    f.line([i*.237-length/2,h+.435,0],[i*.237-length/2,h+.099,.631],.049,0x4f5a6a);
}

function door(f:Face,width:number,h:number,y:number,rich=false,wood=0x673e2f){
  const k=f.k;
  f.b(0x211d21,0,y+h*.5,-.156,width+.14,h+.169,.274);
  const n=rich?26:18;
  for(let i=0;i<n;i++){
    const x=width*((i+.5)/n-.5);
    const c=new T.Color(wood).multiplyScalar(k.rand(.76,1.18));
    f.b(c,x,y+h*.5,0,width/n-.006,h,.139,k.plank);
  }
  for(const s of [-1,1]){
    const x=s*(width/2+.011);
    f.b(soot,x,y+h*.5,.033,.242,h+.047,.268);
    f.b(ink,s*.057,y+h*.5,.078,.097,h,.097);
    const row=rich?7:3,count=rich?5:3;
    for(let j=0;j<row;j++){
      const v=y+h*(j+.575)/(row+.164);
      for(let i=0;i<count;i++){
        if(rich&&j===3&&i<2)continue;
        const u=s*(i+.721)*width/(2*(count+.617));
        k.at('铜门钉',k.paper,k.brass,rich?0xc9934f:0x8c6a46,...f.at(u,v,.09),rich?.069:.044,rich?.069:.044,.04,rot(f.yaw),false);
      }
    }
    const handle=s*width*.091,base=y+h*.508;
    const scale=rich?1:.633;
    k.at('兽面门钹',k.post,k.brass,0xc6944a,...f.at(handle,base,.124),.293*scale,.116,.293*scale,rot(f.yaw,PI/2),false);
    for(let j=0;j<9;j++){
      const a=j*PI*2/9;
      k.at('兽面铜花',k.paper,k.brass,0xa77339,...f.at(handle+sin(a)*.208*scale,base+cos(a)*.209*scale,.187),.064*scale,.064*scale,.069*scale,rot(f.yaw),false);
    }
    k.at('铜环',k.medallion,k.brass,0xe3b463,...f.at(handle,base-.218*scale,.275),.194*scale,.194*scale,.194*scale,rot(f.yaw),false);
  }
  f.b(0x41251e,0,y+h+.049,.077,width+.48,.221,.341);
  f.b(0x8c7a5e,0,y+.056,.105,width+.15,.125,.246);
  f.solid(0,y-.135,-.05,width+.214,h+.807,.373);
}

function moCompound(k:WardAtelier,returnVisit:boolean){
  const f=k.near(-6,ANTE),h=.972;
  const left=k.near(-18.365,ANTE),right=k.near(7.071,ANTE);
  screen(left,14.92,4.41,0xf0d298);screen(right,16.67,4.41,0xe5cfab);
  // The return gate reveals a short visible approach, not a blank facade.
  const nearWings=returnVisit?[[-16.96,-57.32,12.35,8.63,12.31],[6.81,-57.32,17.60,8.63,12.31]]:[[-7,-57.32,31.73,8.63,12.31]];
  for(const [x,z,w,height,depth] of [...nearWings,[-11,-74.13,23.75,15.74,15.21],[7.91,-68.29,12.68,11.57,10.31],[-22,-62,13,10.1,9.6]]){
    const wing=k.near(x,z);
    wing.b(0xbb9d79,0,height/2,0,w-.41,height,depth-.386,k.lime);
    for(let p=0;p<7;p++){
      const sx=w*(p-3)/7;wing.b(timber,sx,height-1.89,depth*.5,w*.126,2.093,.16,k.flat,false);
      wing.b(0xd3aa71,sx,height-1.89,depth*.5+.103,w*.097,1.583,.076,p%2?k.lattice:k.flat,false);
      wing.b(0x5c3829,sx+w/14,height-1.93,depth*.5+.17,.21,3.892,.21);
      for(const sign of [-1,1])wing.b(0x4e3930,sx+sign*w*.018,height-1.868,depth*.5+.149,.078,1.709,.053,k.flat,false);
    }
    wing.roof(0,height,0,w+2.26,3.36,depth+3.18,1,0x45566b);
    if(height>10)wing.roof(0,height-4.32,0,w+3.61,1.523,depth+4.71,0,0x4d6070);
  }
  // Walkable granite steps correspond to the physical contact slabs one for one.
  for(let i=0;i<6;i++){
    const y=.162*(i+1),z=STAIR-.387*(i+.5);
    const w=8.17-.097*i;
    k.box(0xb7aa93,-6,y/2,z,w,y,.385,undefined,k.stone);
    k.solid(-6,-.12,z,w,y+.12,.387);
    k.box(0xd5c39e,-6,y-.045,z+.164,w+.035,.084,.084,undefined,k.stone,false);
  }
  f.b(0xa0907c,0,h/2,.384,10.77,h,2.091,k.stone);
  f.solid(0,-.15,.384,10.77,h+.15,2.091);
  if(returnVisit){
    const gap=3.50,w=(10.63-gap)*.5;
    for(const side of [-1,1]){
      const x=side*(gap+w)*.5;
      f.b(0x64402c,x,h+2.63,-.661,w,5.34,.816);
      f.solid(x,h-.02,-.66,w,6.3,.87);
    }
    f.b(0x64402c,0,h+4.65,-.66,gap+.01,1.31,.816);
  }else{
    f.b(0x64402c,0,h+2.63,-.661,10.63,5.34,.816);
    f.solid(0,h-.02,-.66,10.63,6.3,.87);
    door(f,5.212,4.353,h,true,0x242733);
  }
  for(const s of [-1,1]){
    const m=s*3.954;
    f.b(0x8e3427,m,h+2.37,-.079,2.56,4.73,.393,k.plank);
    f.b(0x541f17,m,h+2.439,.167,1.965,3.776,.097);
    for(const sign of [-1,1])f.b(0xc89345,m+.69*sign,h+2.351,.249,.067,3.61,.054,k.brass,false);
    for(const y of [h+.72,h+3.95])f.b(0xa56e35,m,y,.249,1.441,.056,.054,k.brass,false);
    for(const u of [3.075,4.92]){
      f.post(lacquer,u*s,h,1.102,.216,5.154,true);
      f.bracket(u*s,h+5.03,1.144,1.31,true);
      f.solid(u*s,h,1.102,.454,5.247,.446);
    }
    f.paper(3.974*s,h+3.798,1.615,1.686);
    for(const y of [h+.711,h+3.69])f.b(0xa67547,m,y,.467,1.739,.149,.174,k.brass,false);
    for(let i=0;i<2;i++){
      const x=s*(5.724+i*1.405);
      f.b(0xa6967f,x,2.104,.103,1.403,4.254,.773,k.stone);
      f.b(0xbca483,x,4.219,.154,1.912,.151,1.067,k.stone);
    }
    // Low, carved stone drums framing the stair, well behind the guard line.
    const x=s*4.673;
    for(const [y,w,d,c] of [[.175,1.103,1.33,0xa09381],[.406,1.031,1.21,0xc9b599],[.657,.897,1.065,0x988372],[.938,1.079,1.24,0xd4be9e]])
      f.b(c,x,y,2.721,w,.294,d,k.stone);
    f.solid(x,0,2.721,1.079,2.234,1.244);
    k.at('门枕 · 抱鼓',k.pole,k.flat,0xbca789,...f.at(x,1.576,2.724),.589,.572,.589,rot(0,0,PI/2));
    for(const sign of [-1,1])k.at('抱鼓纹',k.medallion,k.flat,0xd6c5a6,...f.at(x+sign*.289,1.576,2.724),.396,.396,.396,rot(PI/2),false);
    f.line([x,1.692,1.14],[x,1.2,2.29],.134,0x9a8067,true);
    f.b(0x4c2821,4.61*s,4.81,.38,.211,1.563,.186);
    // Inset cap and base moulding tie the tall side pilasters into the wall.
    for(const [a,b,c,w] of [[.39,.773,0x68584d,2.86],[.81,.096,0xb39a76,2.96],[4.037,.13,0xc89956,2.963]]){
      f.b(c,s*6.427,a,.48,w,b,.288,k.stone);
    }
    for(let j=0;j<7;j++){
      f.b(0x8c8171,s*6.427,1.068+j*.444,.472,2.755,.426,.066,k.stone,false);
      f.b(0xc9b496,s*6.427,1.051+j*.444,.503,2.416,.231,.044,k.stone,false);
    }
    f.line([s*5.07,.815,.57],[s*5.07,4.023,.57],.054,0x49372c);
    f.line([s*7.829,.815,.57],[s*7.829,4.023,.57],.054,0x49372c);
    for(const u of [3.075,4.92]){
      const pos=f.at(u*s,h+.001,1.102);k.contact(...pos,1.254,1.118);
    }
  }
  f.b(0x53271f,0,5.472,.551,10.927,.355,1.794);
  f.b(0x3d645c,0,5.823,1.277,10.737,.317,.248);
  f.b(0xb28245,0,6.041,1.339,10.987,.111,.318,k.brass);
  for(let i=-2;i<=2;i++)f.bracket(i*1.123,6.031,.948,1.085,true);
  f.tablet('墨府',0,5.628,1.602,2.729,1.123);
  f.roof(0,6.69,-1.054,14.562,2.816,6.96,2,0x4c5f6e);
  f.b(0x72322a,0,7.52,-1.68,8.662,2.423,2.526);
  f.b(0x392821,0,8.504,-.406,8.938,.322,.373);
  for(let i=-3;i<=3;i++)f.bracket(i*1.312,8.227,-.409,.913,true);
  f.roof(0,8.843,-1.773,11.683,2.854,5.812,2,0x415565);
  // An outside lane runs along the eastern compound wall. The little side
  // door is shut, just like the main door. Neither trigger can open it yet.
  const eastWall=k.near(15.41,-55.43,PI/2);
  screen(eastWall,18.84,4.533,0xd8c198);
  const postern=k.near(15.862,-55.3,PI/2);
  door(postern,2.57,2.899,0,false,0x34262a);
  postern.roof(0,3.15,-.1,4.256,1.029,2.121,1);
  postern.paper(1.505,2.413,.681,.823);
  postern.paper(-1.505,2.413,.681,.823);
  screen(k.near(18.46,-61.46),6.631,3.87,0xcbb38d);
  // Semicircular market-side curbstone. Beyond it: the inner court is scenery.
  if(returnVisit){
    const gap=3.52,w=(39.66-gap)*.5;
    for(const side of [-1,1])f.solid(side*(gap+w)*.5,-.27,-1.254,w,8.257,1.637);
    f.b(0x918478,0,h*.5,-1.07,3.52,h,.91,k.stone);
    f.solid(0,0,-1.07,3.52,h,.91);
    for(let i=0;i<16;i++)for(let j=-1;j<=1;j++)
      f.b(i%2?0xab9c85:0xb9a991,j*.81,i===0?.90:.905-i*.032,-1.20-i*.42,.796,.09,.41,k.stone,false);
    for(const u of [-2.02,2.02]){
      f.b(0x785a3f,u,.31,-3.46,.62,.62,.62,k.stone);
      f.line([u,.48,-3.46],[u+.16,3.21,-3.41],.076,0x5b4833,true);
      for(let j=0;j<8;j++){
        const p=f.at(u+.34*Math.cos(j*2.2),1.46+j*.18,-3.45+.29*Math.sin(j*2.2));
        k.at('门后见绿',k.paper,k.flat,j%2?0x527457:0x6f8051,...p,.68,.59,.27,rot(j*.49),false);
      }
    }
  }else f.solid(0,-.27,-1.254,39.66,8.257,1.637);
}

/** The two straight stairs and their landings are explicit collision solids.
 * The stair void in the slab above the second flight is deliberately open. */
function stairwell(k:WardAtelier){
  for(let i=0;i<2;i++){
    const z=i?flightB:flightA,start=i?last:first,d=i?-span:span,y=i*STORY;
    for(let j=0;j<20;j++){
      const x=start+d*((j+.5)/20),h=y+STORY*(j+1)/20;
      k.box(j%2?0x986047:0xa76b49,x,h-.087,z,.396,.175,3.189,undefined,k.plank);
      k.box(0xce9165,x-d*.008,h-.035,z,.214,.066,3.178,undefined,k.plank,false);
      k.solid(x,-.127,z,.39,h+.127,3.181);
      k.box(0x64341f,x,h-.111,z,.394,.231,3.138);
      for(const side of [-1,1]){
        const a=z+side*1.568;
        if(j%3===0||j===19){
          k.box(0x5a3629,x,h+.512,a,.091,1.109,.115);
          k.box(0xbe9257,x,h+.982,a,.113,.127,.13,undefined,k.brass,false);
        }
        const u=start+d*(j/20);
        k.beam([u,h+.914,a],[u+d/20,h+1.109,a],.064,0x754932,false,true);
        k.beam([u,h+.21,a],[u+d/20,h+.405,a],.039,0x653626,false,false);
      }
    }
    // Closed timber backing to the stair avoids a hollow underside at eye level.
    for(const s of [-1,1]){
      k.box(0x68412e,(first+last)*.5,y+1.98,z+s*1.718,7.839,3.949,.179,undefined,k.plank);
      k.solid((first+last)*.5,y-.207,z+s*1.724,7.81,3.954,.203);
      for(let n=0;n<5;n++){
        const u=(first+last)*.5+(n-2)*1.557;
        k.box(0x4c2922,u,y+1.927,z+s*1.713,.118,3.938,.228);
        if(n%2)k.near(u,z+s*1.546,s===1?PI:0).lattice(0,y+2.384,0,1.261,1.604,0x5d3728,true);
      }
    }
  }
  // Blocking the non-public service alcoves keeps the first flight unambiguous.
  k.box(0x6d4330,-12.47,3.754,-19.856,7.938,7.707,1.508,undefined,k.plank);
  k.solid(-12.47,0,-19.856,7.938,7.754,1.508);
  k.box(0x62432c,-12.47,1.886,-17.116,7.938,3.844,4.403,undefined,k.plank);
  k.solid(-12.47,-.121,-17.116,7.938,4,4.411);
  // West landing: turn north into the second-floor lookout, or south for the upper gallery.
  function deck(x:number,z:number,w:number,d:number,y:number){
    k.box(0x8c563b,x,y-.123,z,w,.246,d,undefined,k.plank);
    k.solid(x,y-.264,z,w,.264,d);
    for(let i=0;i<Math.floor(d/.363)+1;i++){
      const n=Math.floor(d/.363)+1;
      k.box(i%2?0x9b6444:0x956041,x,y-.042,z+d*((i+.5)/n-.5),w,.089,d/n-.008,undefined,k.plank,false);
    }
  }
  deck(-18.365,-19.818,3.992,9.072,STORY);
  deck(-13.006,-26.512,14.718,4.353,STORY);
  deck(-7.097,-19.646,2.946,9.397,STORY*2);
  deck(-18.356,-19.65,3.975,9.397,STORY*2);
  deck(-13,-24.878,14.75,7.629,STORY*2);
  // End wall prevents accidentally walking into the third-floor stair opening.
  k.box(0x5a332a,-12.48,9.342,-20.977,7.804,3.099,.188,undefined,k.plank);
  k.solid(-12.48,7.699,-20.977,7.804,3.253,.167);
  // The narrow strips above and below the flights belong to the building,
  // not floating floor planes which a low character could walk underneath.
  k.solid(-12.444,0,-26.407,7.864,3.884,4.136);
  k.solid(-18.354,0,-19.81,3.928,3.876,9.12);
  k.solid(-7.194,0,-26.407,3.065,3.867,4.156);
  k.solid(-18.36,0,-26.407,3.928,3.886,4.143);
  k.solid(-13,0,-14.22,14.786,11.917,2.296);
  k.box(0x865539,-13,5.959,-14.222,14.786,11.917,2.202,undefined,k.plank);
}

/** Shared tableware. The window seat keeps a bare palm rest and an untaken
 * cup at local (+.28, .76, -.57), in reach of the seated actor. */
function servingTable(k:WardAtelier){
  const r=seedGenerator(15047);
  const wheel=(p:number[][])=>new T.LatheGeometry(p.map(a=>new T.Vector2(a[0],a[1])),32);
  const bottle=wheel([[0,0],[.077,0],[.081,.013],[.113,.028],[.135,.07],[.135,.111],[.116,.157],[.067,.182],[.062,.192],[.076,.2],[.075,.213],[.048,.223],[.013,.226],[.018,.244],[0,.248]]);
  const cup=wheel([[0,0],[.041,0],[.042,.011],[.049,.016],[.059,.032],[.068,.057],[.073,.087],[.075,.093],[.073,.096],[.069,.096],[.059,.054],[.049,.029],[.031,.017],[0,.017]]);
  const plate=wheel([[0,.001],[.093,.001],[.094,.009],[.124,.009],[.153,.022],[.169,.033],[.173,.037],[.175,.042],[.173,.047],[.164,.045],[.125,.023],[.112,.019],[.061,.017],[0,.017]]);
  const nozzle=patch(24,11,(u,t)=>{
    const a=u*2*PI,rr=.024+.017*pow(1.-t,4)+.009*pow(t,5);
    return [.109+.135*t+.69*rr*cos(a),.067+.121*t*t-.71*rr*cos(a),rr*sin(a)];
  });
  const ring=(x:number,y:number,z:number,rad:number,c:number)=>{
    k.at('釉上描金',k.glazeRing,k.brass,c,x,y,z,rad,rad,rad,rot(0,PI/2),false);
  };
  const plateColor=0xeedec5,cobalt=0x225375;
  const slice=new T.CylinderGeometry(.985,1,1,12);
  return function table(x:number,y:number,z:number,windowSeat=false){
    k.contact(x,y+.002,z,2.44,1.394);
    if(windowSeat)y-=.123;
    for(const sign of [-1,1])for(const side of [-1,1]){
      const a=x+sign*.762,b=z+side*(windowSeat?.318:.394);
      k.box(soot,a,y+.392,b,.087,.824,.092);
      k.box(0x673823,a,y+.671,b,.124,.111,.113);
      k.box(0xb38145,a,y+.627,b,.116,.027,.106,undefined,k.brass,false);
      k.box(0x552718,a,y+.349,b,.093,.042,.102);
    }
    // A recessed support and thinner lip at the occupied seat leave 67 cm
    // clear over the knees, without moving the top or its interaction box.
    const thick=windowSeat?.09:.128;
    k.box(0x995c39,x,y+.883-thick*.5,z,1.88,thick,windowSeat?.84:.998,undefined,k.plank);
    k.box(0x542618,x,y+(windowSeat?.7645:.713),z,1.78,windowSeat?.057:.081,windowSeat?.42:.889);
    k.box(0xbd9055,x,y+(windowSeat?.81:.781),z,1.889,.011,windowSeat?.846:1.003,undefined,k.brass,false);
    k.solid(x,y,z,1.884,.888,windowSeat?.732:1.002);
    if(!windowSeat)for(const sign of [-1,1]){
      const u=x+sign*1.281;
      k.box(0x9e6b47,u,y+.429,z,.432,.1,.822,undefined,k.plank);
      for(const t of [-1,1])k.box(soot,u,y+.197,z+.286*t,.303,.405,.09);
      k.solid(u,y,z,.449,.473,.811);
    }
    const top=y+.883;
    const tx=x-.537,tz=z+.068;
    k.contact(tx,top,tz,.398,.326);
    k.at('釉壶',bottle,k.porcelain,0xfff5e3,tx,top,tz);
    k.at('壶耳',k.medallion,k.tea,0xd8d7bf,tx-.139,top+.106,tz,.064,.093,.108,rot(0,0,-.227),false);
    k.at('壶口',nozzle,k.tea,0xe2e3d1,tx,top,tz);
    k.at('壶嘴',slice,k.flat,0x502e1b,tx+.243,top+.187,tz,.025,.003,.025,rot(0,0,-.784),false);
    ring(tx,top+.203,tz,.076,bronze);
    for(const sign of [-1,1]){
      const u=x+(windowSeat&&sign>0?.28:sign*.707);
      const cupZ=z+(windowSeat&&sign>0?.17:-.22);
      k.contact(u,top,cupZ,.166,.146);
      k.at('酒盏',cup,k.porcelain,0xfffaed,u,top,cupZ);
      k.at('酒',k.pole,k.tea,0xbe6517,u,top+.071,cupZ,.066,.006,.066,undefined,false);
      ring(u,top+.0958,cupZ,.0726,cobalt);
      ring(u,top+.074,cupZ,.0645,0xe9a346);
      const px=x+.197*sign,pz=z-.099;
      k.contact(px,top,pz,.42,.431);
      k.at('浅碟',plate,k.porcelain,plateColor,px,top,pz);
      ring(px,top+.047,pz,.17,cobalt);ring(px,top+.042,pz,.158,bronze);
      ring(px,top+.023,pz,.116,cobalt);
      for(let i=0;i<11;i++){
        const a=PI*2*i/11,dx=px+.079*cos(a),dz=pz+.079*sin(a);
        const angle=-a+.48,q=rot(angle,0,.191);
        if(sign<0){
          k.at('酱肉',slice,k.flat,0x872f18,dx,top+.038,dz,.061,.018,.031,q,false);
          k.at('切片',slice,k.tea,i%2?0xe1936f:0xbf6641,dx,top+.046,dz,.056,.009,.026,q,false);
          k.at('切片',slice,k.tea,0xfce0ad,dx-.002,top+.051,dz,.051,.003,.009,q,false);
        }else{
          k.at('瓜皮',slice,k.flat,0x2e6526,dx,top+.042,dz,.055,.022,.033,q,false);
          k.at('瓜片',slice,k.tea,0x9cc74c,dx,top+.052,dz,.05,.006,.029,q,false);
          k.at('瓜心',slice,k.tea,0xe2d996,dx,top+.055,dz,.032,.001,.01,q,false);
        }
      }
      for(let i=0;i<15;i++){
        const a=r()*.62+i*2.36,d=.046*Math.sqrt(i/15);
        k.at('配菜',slice,k.flat,i%7?sign>0?0xe85835:0x91a042:0xf3cf58,px+d*sin(a),top+.062-.013*d/.046,pz+d*cos(a),
          .028,.009,.008,rot(a,r(-.36,.38),r(-.84,.89)),false);
      }
      if(windowSeat&&sign>0)continue;
      for(const side of [-1,1])k.beam([u+.182,top+.01,z+.302+.013*side],[u-.148,top+.01,z+.335+.018*side],.0069,0x421e13,false,false);
      k.box(cobalt,u+.111,top+.004,z+.304,.021,.009,.097,undefined,k.tea,false);
    }
  };
}

function tavern(k:WardAtelier){
  stairwell(k);
  const north=k.near(-13,-28.713,PI),front=k.near(-5.63,-20.871,PI/2),river=k.near(-20.382,-20.902,-PI/2);
  for(const f of [north,front,river]){
    const street=f===front,w=f===north?14.8:15.775;
    for(let j=0;j<3;j++){
      const y=STORY*j,open=!street&&j>0;
      if(!street){
        const sill=f===north&&j===1?.53:.699;
        f.b(0x6f3725,0,y+sill*.5,0,w,sill,.181,k.plank);
        f.solid(0,y-.168,0,w,1.127,.171);
        if(open)f.rail(0,y,.027,w,f===north&&j===1?.562:.814,soot);
        else{
          f.b(0x522d22,0,y+1.912,-.094,w,3.801,.177);
          f.solid(0,-.131,0,w,3.919,.189);
        }
      }
      for(let i=0;i<=4;i++){
        const u=(i/4-.5)*w;
        const picture=f===north&&j===1;
        if(!(picture&&i===2)){
          f.post(redWood,u,y,.086,.135,STORY,true);
          f.solid(u,y,.077,.229,STORY,.235);
          f.bracket(u,y+3.429,.095,.846,true);
        }
        if(picture&&i===2){
          // Bridge the shutters above the open lookout. Nothing divides the
          // actor's line of sight below the upper transom.
          f.b(0x593427,0,y+3.197,.072,.323,.758,.277);
          f.b(0x9b6434,0,y+2.884,.089,.373,.104,.299);
          f.bracket(0,y+3.43,.095,.846,true);
        }
        if(i===4)continue;
        const t=u+w/8;
        const entry=street&&!j&&t>0&&t<3.91;
        if(entry){
          f.b(0x653725,t,y+3.46,0,w/4,.623,.179,k.plank);
          continue;
        }
        if(!open){
          f.lattice(t,y+1.923,.013,w/4-.32,2.34,0x58372a,(j+i)%3!==0,true);
          f.b(0x673928,t,y+.411,.064,w/4-.171,.775,.211,k.plank);
          if(street){
            f.b(0x492e24,t,y+1.931,-.077,w/4,3.838,.065,k.plank);
            f.b(0x713727,t,y+3.34,.024,w/4,.474,.121,k.plank);
            f.b(0xb48849,t,y+3.163,.101,w/4-.137,.046,.028,k.brass,false);
            f.solid(t,y-.116,.057,w/4,STORY+.121,.224);
          }
        }else{
          for(const s of [-1,1]){
            if(picture&&abs(t+s*(w/8-.29))<1)continue;
            f.b(0x7f432b,t+s*(w/8-.29),y+1.981,.051,.357,2.131,.141,k.plank);
            f.b(0xd8a560,t+s*(w/8-.29),y+1.489,.136,.322,.038,.025,k.brass,false);
          }
          f.lattice(t,y+3.211,.038,w/4-.23,.654,0x784231,false,true);
        }
        if((j+i)%2===0&&!(picture&&(i===1||i===2))&&!(street&&j===1&&i===1))f.paper(t,y+2.761,.69,1.044);
      }
      f.b(0x552b1e,0,y+3.79,.021,w+.14,.23,.43);
      f.b(verdigris,0,y+3.598,.321,w+.095,.091,.16);
      if(j>0)f.b(0x6d3b27,0,y+.025,.193,w+.13,.228,.541);
    }
    if(!street)for(let i=0;i<2;i++){
      const y=STORY*(i+1);
      f.b(0x52311f,0,y+.403,.142,w-.061,.097,.143);
    }
  }
  front.tablet('香家酒楼',1.888,3.336,.409,3.125,.819);
  front.paper(.39,2.621,.856,.962);front.paper(3.587,2.621,.856,.962);
  north.tablet('香家酒楼',0,3.31,.305,4.971,1.043);
  const banner=k.near(-4.663,-18.841);
  banner.line([-1.147,6.932,0],[.831,6.932,0],.062,0x57311d,true);
  banner.line([-.965,6.233,0],[.212,6.945,0],.061,0x563528,true);
  banner.tablet('香家酒楼',0,5.007,0,.828,3.645,true);
  for(const side of [-1,1]){
    banner.b(0xc99243,0,5.001+1.861*side,0,1.144,.094,.173);
    banner.line([side*.298,3.164,0],[side*.302,2.774,0],.026,lacquer);
  }
  north.roof(0,11.799,-7.921,17.977,3.229,18.686,2,0x4c5b65);
  k.box(0x4f362d,-12.949,11.719,-20.81,14.76,.276,15.69,undefined,k.plank);
  k.solid(-12.949,11.581,-20.81,14.76,.251,15.69);
  const table=servingTable(k);
  table(-12.7,STORY,-27.94,true);table(-8.452,STORY,-25.393);
  table(-15.504,STORY*2,-26.704);table(-11.08,STORY*2,-23.172);
}

function house(f:Face,w:number,d:number,stories:number,cloth:number,rich=false){
  const k=f.k,c=k.wood(),h=stories*3.44;
  f.b(k.rand()<.54?0xcbb89a:0xe4bd91,0,h*.5,-d/2,w,h,d,k.lime,true);
  f.b(0x6e5f57,0,.235,.139,w,.477,.218,k.stone);
  f.solid(0,-.118,-d*.5,w+.031,h+.358,d+.306);
  const count=max(2,Math.round(w/2.83)),span=w/count;
  for(let j=0;j<stories;j++){
    const y=j*3.44;
    for(let i=0;i<=count;i++){
      const p=w*(i/count-.5);
      f.post(c,p,y,.159,.111,3.426,rich);
      f.bracket(p,y+3.036,.253,.637,rich);
      if(i===count)continue;
      const a=p+span/2,doorway=!j&&i===Math.floor(count/2);
      if(doorway){
        f.b(soot,a,y+1.323,.093,span*.794,2.566,.192);
        for(let n=-4;n<=4;n++)
          f.b(n%3?timber:c,a+span*n*.0834,y+1.27,.211,span*.0799,2.489,.063,k.plank);
        for(const h of [.446,2.325])f.b(soot,a,h,.286,span*.767,.106,.075);
        for(const s of [-1,1])k.at('门环',k.medallion,k.brass,0xcca86c,...f.at(a+s*.157,1.193,.259),.112,.112,.112,rot(f.yaw),false);
      }else{
        f.lattice(a,y+1.813,.101,span-.423,1.675,c,(j+i)%3!==1,rich);
        f.b(timber,a,y+.848,.151,span-.049,.198,.221,k.plank);
      }
      if((i===0||i===count-1)&&j===0)f.paper(a,y+2.844,.871,rich?1.19:.81);
    }
    f.b(iron,0,y+3.293,.204,w+.31,.213,.344);
    if(j===1){
      f.b(soot,0,y,.511,w+.174,.146,1.142);
      f.rail(0,y,1.002,w,.88,c);
      for(let i=0;i<=count;i++){
        const u=w*(i/count-.5);
        f.line([u,y-.647,.21],[u,y-.097,.911],.079,c,true);
      }
    }
  }
  f.roof(0,h+.091,-d/2,w+1.77,2.238,d+2.52,rich?2:1,k.rand()>.55?blueTile:0x646369);
  if(cloth){
    // A shallow curved, striped awning plus stitched valance. The opening
    // beneath it is taller than a running actor.
    const m=Math.ceil(w/.86),width=w-1.13;
    for(let i=0;i<m;i++){
      const u=width*((i+.5)/m-.5),q=i%2?cloth:0xe5ca8c;
      k.at('布篷',k.apron,k.cloth,q,...f.at(u,3.073,.274),width/m+.017,1.45,1.676,rot(f.yaw));
      f.b(q,u,2.438,1.913,width/m+.01,.23,.053,k.flat,false);
    }
    f.b(soot,0,2.526,1.921,width+.128,.076,.084);
    for(const s of [-1,1]){
      const u=s*(width*.5-.059);
      f.line([u,2.059,.074],[u,2.531,1.97],.04,0x683e23);
      f.line([u,3.047,.17],[u,2.522,1.97],.02,0x493215);
    }
  }
}

function stalls(k:WardAtelier){
  const round=new T.LatheGeometry([[.163,0],[.204,.062],[.29,.39],[.271,.5],[.193,.548],[.16,.61],[.191,.655],[.192,.689],[.16,.701],[.147,.623],[.115,.523]].map(p=>new T.Vector2(...p as [number,number])),14);
  const tray=new T.LatheGeometry([[0,0],[.353,.013],[.413,.113],[.463,.269],[.451,.281],[.394,.267],[.359,.126],[.313,.052],[0,.037]].map(([x,y])=>new T.Vector2(x,y)),13);
  function counter(f:Face,w:number,kind:number){
    const count=Math.floor(w/1.01);
    f.b(0x7f482e,0,.863,.065,w,.141,1.117,k.plank);
    f.b(0x945934,0,.298,.065,w-.07,.083,1.06,k.plank);
    for(const side of [-1,1])for(const n of [-1,1])f.b(soot,side*(w/2-.126),.412,.384*n,.14,.861,.134);
    f.solid(0,-.062,.065,w,.994,1.117);
    for(let j=0;j<count;j++){
      const u=w*((j+.5)/count-.5);
      if(kind===0||j%4===0){
        const t=k.rand(.83,1.147),c=j%2?0x73412c:0x57887d;
        k.at('陶罐',round,k.tea,c,...f.at(u,.938,.067),t,t,t);
        for(const [h,r] of [[.549,.2],[.501,.277],[.385,.291]])k.at('釉圈',k.glazeRing,k.brass,0xe4b865,...f.at(u,.938+t*h,.067),r*t,r*t,.361*t,rot(f.yaw,PI/2),false);
        k.at('封口',k.post,k.flat,0xb65739,...f.at(u,.938+t*.695,.067),.191*t,.035,.191*t,undefined,false);
      }else{
        k.at('竹萝',tray,k.cloth,0xcc994a,...f.at(u,.938,.067));
        for(let n=0;n<4;n++)k.at('篾',k.medallion,k.flat,0x815533,...f.at(u,1.039+n*.051,.067),.391+n*.016,.391+n*.016,.113,rot(0,PI/2),false);
        const fruit=[0xfd9d36,0xb33a25,0xbbc147,0xf8c887][(j+kind)%4];
        for(let n=0;n<23;n++){
          const r=.326*Math.sqrt(n/23),a=n*2.392;
          k.at('果子',k.paper,k.flat,new T.Color(fruit).multiplyScalar(k.rand(.78,1.29)),
            ...f.at(u+r*sin(a),1.369-.159*pow(r/.326,2),.067+r*cos(a)),.089,.092,.089,undefined,false);
        }
      }
    }
  }
  counter(k.near(4.47,-3.2,-PI/2),3.637,2);
  counter(k.near(-4.51,-7.08,PI/2),4.248,1);
  counter(k.near(4.499,-20.09,-PI/2),3.168,0);
  counter(k.near(11.027,-29.795,PI),5.41,2);
  for(const [x,z,cloth] of [[-19.23,-31.113,0x317568],[3.771,-15.669,0xb84523],[10.483,-30.616,0xac4728]]){
    const f=k.near(x,z);
    f.post(0x553729,0,0,0,.055,3.219);f.solid(0,0,0,.167,3.09,.154);
    const sail=(u:number,v:number):XYZ=>{
      const rr=.046+u*1.751,alpha=v*PI/8;
      return [rr*sin(alpha),3.117-.755*pow(u,.882)-.103*sin(v*PI)*u,rr*cos(alpha)];
    };
    if(!k.root.userData.parasol)k.root.userData.parasol=patch(3,4,sail);
    for(let j=0;j<16;j++){
      const a=j*PI/8,q=rot(a);
      k.at('罗伞',k.root.userData.parasol,k.cloth,j%4!==0?cloth:0xe9c88d,x,0,z,1,1,1,q);
      f.line([0,3.074,0],[1.795*sin(a),2.352,1.795*cos(a)],.019,0x66432d);
    }
    k.at('伞帽',k.taper,k.brass,bronze,x,3.12,z,.082,.39,.085);
  }
}

function avenues(k:WardAtelier,innParcel=false){
  screen(k.near(-14.45,returnGate,PI),23.34,3.781,0xe4bd99);
  screen(k.near(12.12,returnGate,PI),18.62,3.781,0xe4bd99);
  const returnArch=k.near(0,returnGate,PI);
  door(returnArch,5.63,3.51,0);returnArch.roof(0,3.724,-.174,7.91,1.574,3.462);
  returnArch.paper(-2.32,2.971,.677);returnArch.paper(2.32,2.971,.677);
  for(const [z,w,h,dye] of [[3.075,10.855,2,0x2d807c],[-7.623,10.551,2,0x985729]])
    house(k.near(-5.7,z,PI/2),w,14.87,h,dye,true);
  for(const [z,w,h,dye] of [[4.96,6.994,1,0],[ -2.513,7.973,2,0xae3724],[-15.735,8.156,2,0x376e6b],[-24.32,9.021,3,0]])
    if(!innParcel||z!==4.96)house(k.near(5.70,z,-PI/2),w,10.371,h,dye,h>1);
  // Painted shutters along the southern side of the street, opposite the gate.
  const corner=k.near(10.866,-28.868,PI);
  for(let i=0;i<3;i++){
    corner.lattice(-3.296+3.3*i,2.001,.117,2.594,1.965,0x5f3928,i!==0,true);
    corner.post(timber,-4.942+3.295*i,0,.224,.129,3.452);
  }
  corner.b(iron,0,3.35,.333,10.405,.246,.447);
  corner.roof(0,3.627,.341,11.482,1.155,3.118,1);
  corner.tablet('南货',0,2.93,.588,1.824,.764);
  for(const [x,z,sign,word] of [[-4.149,-4.669,1,'绸缎'],[4.01,-13.441,-1,'药'],[4.571,-25.633,-1,'布庄']] as const){
    const f=k.near(x,z);
    f.line([-sign*1.653,4.326,0],[sign*.541,4.326,0],.054,iron,true);
    f.tablet(word,0,3.325,.084,.772,1.84,true,true);
  }
  for(const [x,z] of [[0,-2.426],[0,-21.732]]){
    const f=k.near(x,z);
    const h=(u:number)=>5.116+.028*u*u;
    for(let i=0;i<12;i++){
      const u=i-6;
      f.line([u,h(u),0],[u+1,h(u+1),0],.014,0x4f3022);
      if(i%2)f.paper(u,h(u)-.446,0,.746);
    }
  }
  screen(k.near(16.09,-20.234,PI/2),17.237,3.42,0xc6a27a,true);
  screen(k.near(16.09,.979,PI/2),14.96,3.66,0xc5a273);
  screen(k.near(10.9,-6.43,PI),10.341,3.67,0xd9bc9a);
  screen(k.near(10.9,-11.65),10.332,3.721,0xc7ae84);
  screen(k.near(east,-8.294,-PI/2),33.701,5.181,0xe4c398,true);
  screen(k.near(east,-43.596,-PI/2),36.949,4.561,0xe0c39f);
  screen(k.near(-20.671,-2.214,-PI/2),21.22,4.268,0xeac9a5,true);
  // A short covered crossing draws a second route, with a clear 4-metre opening.
  const cross=k.near(18.8,-29.32);
  for(const side of [-1,1]){
    const u=2.143*side;
    cross.post(0x553128,u,0,0,.126,3.912,true);cross.bracket(u,3.375,0,.924,true);
    cross.solid(u,0,0,.301,4.01,.301);cross.paper(u*.777,2.964,.552,.724);
  }
  cross.b(0x5f3a27,0,3.501,0,4.824,.318,.49);
  cross.roof(0,3.92,0,6.71,1.31,3.082);
  for(const z of [-3.21,-12.87,-22.77,-37.34,-45.31,-57.68]){
    const f=k.near(east-.215,z,-PI/2);
    f.paper(0,2.813,.898,.834);
    f.line([0,3.156,.11],[0,3.29,.84],.061,soot,true);
  }
  // Roofs beyond the lane are deliberately not additional accessible districts.
  for(let i=0;i<8;i++){
    const f=k.near(21.98,-4.33-i*8.919,-PI/2);
    const h=5.13+k.rand(1,4.257);
    f.b(0xd3bd9c,0,h/2,-5,9.43,h,9.925,k.lime,false);
    for(let j=-3;j<4;j++){
      f.b(soot,j*1.267,h-1.228,.166,.873,1.716,.411,k.flat,false);
      f.b(0xf2b66e,j*1.267,h-1.19,.371,.649,1.388,.04,j%2?k.lattice:k.flat,false);
    }
    f.roof(0,h,-4.326,11.915,2.971,11.745,0);
  }
  stalls(k);
}

function seat(k:WardAtelier){
  const [x,y,z]=landmarks.lookout;
  // The stool tucks beneath the table while the player is walking; no stale
  // collider remains after sitting or after changing the time of day.
  const group=new T.Group();group.name='临窗矮凳';group.position.set(x,y,z-.678);
  const legs=new T.InstancedMesh(k.block,k.plank,5),m=new T.Matrix4();
  let j=0;
  for(const u of [-1,1])for(const w of [-1,1]){
    legs.setMatrixAt(j,m.makeScale(.066,.41,.065).setPosition(.176*u,.205,.175*w));
    legs.setColorAt(j++,new T.Color(soot));
  }
  legs.setMatrixAt(4,m.makeScale(.48,.04,.48).setPosition(0,.43,0));
  legs.setColorAt(4,new T.Color(0x965c37));
  const under=new T.Mesh(k.face,k.tangentShade);
  under.position.y=.006;under.rotation.x=-PI/2;under.scale.set(.827,.792,1);
  legs.castShadow=legs.receiveShadow=true;group.add(legs,under);k.root.add(group);
  return (seated:boolean)=>{group.position.z=seated?z:z-.678};
}

export function makeMoWard(scene:T.Scene,origin=new V(),reserveInnParcel=false,returnVisit=false):MoWard{
  const o=origin.clone();
  if(!Number.isFinite(o.x+o.y+o.z))throw new RangeError('Invalid street origin');
  const k=new WardAtelier(o);
  canopyLight(scene,k);paving(k);moCompound(k,returnVisit);tavern(k);avenues(k,reserveInnParcel);
  const water=gardens(k),setSeated=seat(k);
  k.flush();scene.add(k.root);k.root.updateMatrixWorld(true);
  const returnDoor=returnVisit?new WardMainGate(k.root,new V(-6,.972,ANTE).add(o),k.colliders,-1):undefined;
  function terrain(x:number,z:number){
    return o.y+(x<o.x-26.14&&x>o.x-64.137?SURFACE-.11:0);
  }
  function ground(x:number,z:number,fromY=Infinity){
    let h=terrain(x,z);
    for(const c of k.colliders){
      const b=c.box;
      if(x>=b.min.x&&x<=b.max.x&&z>=b.min.z&&z<=b.max.z&&b.max.y<=fromY+.001)h=max(h,b.max.y);
    }
    return h;
  }
  const markers={} as MoWard['markers'],routes={} as MoWard['routes'];
  for(const tag of Object.keys(landmarks) as WardMark[])markers[tag]=new V(...landmarks[tag]).add(o);
  for(const name of Object.keys(itineraries) as WardRoute[])routes[name]=itineraries[name].map(tag=>markers[tag].clone());
  const guardSlots=[-5.75,-4.5,-3.25,-2,2,3.25,4.5,5.75].map(d=>new V(-6+d,0,-41.5).add(o));
  let ended=false,night=0,clock=0;
  const setNight=(v:number|boolean)=>{
    if(!ended&&Number.isFinite(Number(v)))k.setLight(clock,night=T.MathUtils.clamp(Number(v),0,1));
  };
  setNight(0);
  return {
    root:k.root,spawn:markers.spawn.clone(),markers,routes,guardSlots,colliders:k.colliders,canon:true,
    worldEdge:max(abs(o.x),abs(o.z))+134,waterLevel:o.y+SURFACE,
    terrain,ground,surface:(x,z)=>terrain(x,z)<o.y?'water':'stone',ripple:water.ripple,
    get night(){return night},setNight,setSeated,returnDoor,
    update(t,n=night){if(!ended&&Number.isFinite(t)){clock=t;setNight(n)}},
    recover(p,v){
      const x=p.x-o.x,z=p.z-o.z;
      const outside=!Number.isFinite(p.x+p.y+p.z)||p.y<o.y-.382||x<west-.3||x>east+.32||z>returnGate+.286||
        z< -61.739||(z<ANTE-.61&&x<15.124);
      if(ended||!outside)return false;
      const dst=z< -46?x>15?markers.backLane:markers.forecourt:x<west?markers.westEnd:x>east?markers.eastEnd:markers.spawn;
      p.copy(dst);v?.set(0,0,0);return true;
    },
    dispose(){
      if(ended)return;ended=true;returnDoor?.dispose();k.root.removeFromParent();
      const geo=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),maps=new Set<T.Texture>();
      k.root.traverse(obj=>{
        if(obj instanceof T.DirectionalLight)obj.shadow.dispose();
        if(!(obj instanceof T.Mesh))return;
        if(obj instanceof T.InstancedMesh)obj.dispose();
        geo.add(obj.geometry);
        if(obj===water.mirror)return;
        for(const m of Array.isArray(obj.material)?obj.material:[obj.material]){
          mats.add(m);if(m.map instanceof T.Texture)maps.add(m.map);
        }
      });
      water.mirror.dispose();geo.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());maps.forEach(t=>t.dispose());
      k.free();k.root.clear();delete k.root.userData.parasol;
    }
  };
}
