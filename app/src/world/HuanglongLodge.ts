/** The side court is part of the same ridge, not a teleport or a cutscene.
 * No dialogue, character identities, or later battle state lives here. */
import {StoneBatch,seeded,type Point} from './HuanglongGeometry';

const base=24;
const point=(x:number,y:number,z:number)=>({x,y:base+y,z});
export const HL_ROUTE={
  meet:{x:0,z:17.6},fork:{x:0,z:26},west:{x:-8,z:26},east:{x:8,z:26},
  lodge:{x:-15.2,z:24.6},other:{x:13,z:23.6}
} as const;
export const HL_ROOM={
  foot:point(-20.7,0,24.6),landing:point(-20.7,3.4,32),door:point(-18.9,3.4,32),
  mat:point(-15.2,3.4,31.7),eye:point(-17.1,4.8,28.55),
  window:point(-11.2,5.1,31.7), outside:point(-10.46,5.25,31.7),note:point(-14.6,4.4,31.7)
} as const;

const stairs={x:-20.7,half:1.16,bottom:25.30,top:31.15,h:3.4,n:20};
const rise=stairs.h/stairs.n, tread=(stairs.top-stairs.bottom)/stairs.n;
const cx=-15.2, fz=26.45, bz=34.75, left=-19.2, right=-11.2;
const ink=0x24343b, blue=0x37515a, grey=0x60747a, jade=0x47746e;
const dark=0x392622, oak=0x683f2c, ochre=0x9c6340, brass=0xc59c56, paper=0xd4c4a4;
const {abs,sin,cos,PI,ceil,hypot,min,max}=Math;

// Keep the moving capsule on a ramp; each tread differs by at most half a
// rise. The upper storey covers the lower room, not the door or the stair.
export function lodgeGround(x:number,z:number,fromY:number,terrain:number){
  if(x>=stairs.x-stairs.half && x<left && z>=stairs.bottom && z<=33.13)
    return base+min(stairs.h,max(0,(z-stairs.bottom)/tread*rise));
  if(x>=left && x<=right && z>=fz && z<=bz)
    return fromY>=base+stairs.h-.17 ? base+stairs.h : base;
  return terrain;
}

// Sole coordinates, not the actor centre: one boot can be on a timber
// tread while its partner is still on paving. Never classify the ground
// underneath the upper landing as the deck, or a heel outside the boards.
export function lodgeFootfall(x:number,y:number,z:number):'wood'|'reed'|undefined{
  const on=(height:number)=>abs(y-(base+height))<.19;
  if(abs(x-stairs.x)<=stairs.half&&z>=stairs.bottom&&z<stairs.top){
    if(on((z-stairs.bottom)*rise/tread))return 'wood';
  }
  if(abs(x+20.46)<=1.32&&z>=31.15&&z<=33.13&&on(stairs.h))return 'wood';
  if(x>=left&&x<=right&&z>=fz&&z<=bz&&(on(.036)||on(stairs.h))){
    if(on(stairs.h)&&hypot(x-HL_ROOM.mat.x,z-HL_ROOM.mat.z)<=1.13)return 'reed';
    return 'wood';
  }
}

type Obstacle=(x:number,y:number,z:number,w:number,h:number,d:number)=>void;
type Roof=(b:StoneBatch,x:number,y:number,z:number,w:number,d:number,h:number,detail:boolean)=>void;
type Lantern=(b:StoneBatch,l:StoneBatch,x:number,y:number,z:number,s:number)=>void;

export function buildHuanglongLodge(b:StoneBatch,l:StoneBatch,block:Obstacle,roof:Roof,lantern:Lantern,lite:boolean){
  const random=seeded(727);
  // Model in local metres, submit in world coordinates to the existing static
  // summit batches. No new texture, per-frame visitor, light or draw call.
  const at=([x,y,z]:Point):Point=>[x,y+base,z];
  const house={
    box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,k=1){b.box(x,y+base,z,w,h,d,c,k);},
    beam(a:Point,p:Point,r:number,c:number,n=6,t=r){b.beam(at(a),at(p),r,c,t,n);},
  };
  const solid=(x:number,y:number,z:number,w:number,h:number,d:number)=>block(x,y+base-h*.5,z,w,h,d);
  function wall(x:number,y:number,z:number,w:number,h:number,d:number,c:number){
    house.box(x,y,z,w,h,d,c);solid(x,y,z,w,h,d);
  }
  // The same paving as the central hall continues along the western branch.
  for(let x=-22;x< -16;x+=2)for(let z=23;z<27;z++){
    const v=.92+.16*random(),y=24.012;
    b.quad([x+.011,y,z+.011],[x+1.989,y,z+.011],[x+1.989,y,z+.989],[x+.011,y,z+.989],0x939c92,v,v*.95);
  }
  cloudPaving(b);
  stairApron(b);

  function fence(x0:number,z0:number,x1:number,z1:number,y:number) {
    const count = ceil(hypot(x1-x0,z1-z0)/1.82);
    for(let i=0;i<=count;i++){
      const x=x0+(x1-x0)*i/count,z=z0+(z1-z0)*i/count;
      house.box(x,y+.4,z,.145,.8,.145,blue);
      house.box(x,y+.82,z,.195,.09,.195,grey);
      house.box(x,y+.90,z,.114,.083,.114,brass);
    }
    for(const h of [.32,.7]) house.beam([x0,y+h,z0],[x1,y+h,z1],.055,blue,6);
    solid((x1+x0)*.5,y+.41,(z1+z0)*.5,abs(x1-x0)+.12,.82,abs(z1-z0)+.12);
  }
  // Quiet room. The eaves of the lower floor stop at the corner to leave the
  // outside stair and its landing open. Thick sills never bridge an entrance.
  house.box(cx,-.54,30.6,8.4,1.035,8.42,0x555e5a);
  // The old plaza paving sits 12 mm above the height grid. A 36 mm
  // threshold and backing board cover it, including the joints. Keep this
  // inside the doorway so no part of the old departure route is affected.
  house.box(cx,.012,30.6,7.98,.025,8.26,dark);
  for(const h of [.036,3.4]){
    for(let i=0;i<20;i++) house.box(cx,h-.073,26.6575+i*.415,8,.146,.411,0x916447,.87+.24*random());
    for(let i=-3;i<=3;i++)house.box(cx+i,h-.195,30.6,.13,.17,8.32,dark);
  }
  solid(cx,3.26,30.6,8,.28,8.3);
  // Western gallery with a separate stair opening, rail and hard return.
  for(let i=0;i<stairs.n;i++){
    const z=stairs.bottom+(i+.5)*tread, y=(i+.5)*rise;
    house.box(stairs.x,y-.088,z,2*stairs.half,.176,tread+.002,0x926342,.87+.24*random());
    // A brass bar across every nosing reads as a ladder from the summit.
    // Keep a warm oak lip on every real tread, and reserve metal for a pair
    // of short end straps every five steps. The clear timber centre reads in
    // either direction even when the character hides one side of the flight.
    // Stand the lip proud of the tread: unlike coincident faces these do
    // not break into dotted lines as the following camera changes angle.
    house.box(stairs.x,y-.022,z-tread*.5+.013,2*stairs.half,.058,.05,0x735039);
    if(i%5===0 || i===stairs.n-1)for(const side of [-1,1]){
      const x=stairs.x+side*.835, near=z-tread*.5;
      house.box(x,y-.020,near+.012,.31,.064,.058,0xb58e50);
      house.box(x+side*.108,y+.011,near+.077,.094,.011,.105,0xb58e50);
    }
  }
  for(const sign of [-1,1]) {
    const x=stairs.x+sign*1.12;
    for(const h of [-.21,.34,.83]) house.beam([x,h,stairs.bottom],[x,3.4+h,stairs.top],h<0?.132:.056,h<0?dark:oak,7);
    for(let i=0;i<=stairs.n;i+=4){
      const z=stairs.bottom+tread*i, y=i*rise; house.box(x,y+.331,z,.135,1.108,.135,oak);
      house.box(x,y+.93,z,.183,.065,.183,brass);
    }
    // Five open-work panels, each shaped like a rising cloud step. Built
    // within the existing rail line, not across the exit or walking capsule.
    // Unequal lengths keep a direction to the profile rather than a grid.
    for(let bay=0;bay<5;bay++){
      const start=stairs.bottom+bay*4*tread, level=bay*4*rise;
      const p=(z:number,h:number):Point=>[x,level+h,start+z];
      const a=p(.08,.55), c=p(.49,.55), d=p(.49,.91), e=p(1.09,.91);
      house.beam(a,c,.055,jade,4); house.beam(c,d,.055,jade,4); house.beam(d,e,.055,jade,4);
    }
    // A small swallowtail-cut jade newel sets the stair apart from the
    // rectangular posts of the lower hall. The taller pair frame the landing.
    for(const top of [false,true]){
      const z=top?stairs.top:stairs.bottom,h=top?stairs.h:0;
      const scale=top?1:.78, foot=base+h+.963, width=.073;
      const profile=(sg:number,dy:number,dz:number):Point=>[x+sg*width,foot+dy*scale,z+dz*scale];
      const rim:[[number,number],[number,number],[number,number],[number,number],[number,number]]=
        [[0,-.072],[0,.072],[.25,.172],[.195,0],[.25,-.172]];
      for(let j=0;j<rim.length;j++){
        const [h0,z0]=rim[j],[h1,z1]=rim[(j+1)%rim.length];
        b.quad(profile(-1,h0,z0),profile(1,h0,z0),profile(1,h1,z1),profile(-1,h1,z1),j===1||j===3?brass:jade);
        for(const s of [-1,1]){
          const mid=profile(s,.104,0), a=profile(s,h0,z0), c=profile(s,h1,z1);
          if(s===-1)b.tri(mid,a,c,blue);else b.tri(mid,c,a,blue);
        }
      }
    }
    solid(x,2.04,(stairs.bottom+stairs.top)*.5,.154,5.38,stairs.top-stairs.bottom+.06);
  }
  // Undercroft, top deck and the opening at x=left,z=32.
  for(let i=0;i<6;i++)house.box(-20.46,3.303,31.317+i*.33,2.64,.194,.326,0x926444,.87+.24*random());
  solid(-20.46,3.30,32.14,2.64,.2,1.98);
  for(const x of [-21.77,-19.4])for(const z of [31.3,33.07]) house.box(x,1.64,z,.186,3.28,.186,oak);
  fence(-21.84,31.15,-21.84,33.13,3.4); fence(-21.84,33.13,left,33.13,3.4);
  for(const y of [0,3.4]){
    const upstairs=y>0;
    for(const x of [left,cx-1.36,cx+1.36,right])for(const z of [fz,bz]){
      house.beam([x,y,z],[x,y+3.28,z],.14,oak,lite?6:10);
      for(const [a,w,h,c]of [[.105,.36,.21,blue],[.24,.31,.06,brass],[2.72,.32,.09,brass],[2.95,.49,.24,jade],[3.14,.68,.12,ochre]])
        house.box(x,y+a,z,w,h,w,c);
      solid(x,y+1.60,z,.27,3.2,.27);
    }
    for(const z of [fz,bz]) house.box(cx,y+3.08,z,8.63,.22,.35,dark);
    for(const x of [left,right]) house.box(x,y+3.08,30.6,.33,.22,8.83,dark);
    wall(cx,y+1.5,bz,8,3,.16,0x978672);
    // Side door only at the top landing. Windows on the east admit daylight
    // and a messenger spirit; no paper, mullion, or fake collision in the gap.
    if(!upstairs)wall(left,1.50,30.6,.15,3,8.3,paper);
    else {
      wall(left,y+1.51,28.775,.15,3.02,4.65,paper);
      wall(left,y+1.51,33.825,.15,3.02,1.85,paper);
      wall(left,y+2.855,32,.15,.33,1.8,dark);
    }
    if(!upstairs)wall(right,1.50,30.6,.15,3,8.3,paper);
    else {
      wall(right,y+1.51,28.575,.15,3.02,4.25,paper);
      wall(right,y+1.51,33.725,.15,3.02,2.05,paper);
      wall(right,y+.375,31.7,.15,.75,2,oak); wall(right,y+2.735,31.7,.15,.57,2,oak);
      for(const h of [4.13,5.90])house.box(right,h,31.7,.36,.115,2.32,dark);
      for(const z of [30.62,32.78])house.box(right,5.02,z,.22,1.83,.129,oak);
    }
    for(const s of [-1,1]){
      const mid=cx+s*2.68;
      wall(mid,y+.344,fz,2.52,.688,.132,dark);
      house.box(mid,y+.397,fz-.072,2.19,.396,.041,oak);
      house.box(mid,y+.76,fz,2.58,.14,.224,ochre);
      house.box(mid,y+1.75,fz,2.54,1.94,.069,upstairs?0xdec89f:paper);
      solid(mid,y+1.75,fz,2.54,1.94,.11);
      house.box(mid,y+2.83,fz,2.57,.28,.16,jade);
      for(let i=-5;i<=5;i++)house.box(mid+i*.233,y+1.755,fz-.071,.033,1.91,.068,dark);
      for(const h of [.94,1.17,2.32,2.55])house.box(mid,y+h,fz-.069,2.48,.037,.075,dark);
      for(const k of [-1,0,1]) {
        const xx=mid+k*.7;
        for(const m of [-1,1])for(const n of [-1,1])
          house.beam([xx,y+1.75+m*.33,fz-.103],[xx+n*.345,y+1.75,fz-.103],.024,oak,4);
      }
      if(!upstairs) {
        // Folded-back doors never occupy the walking aperture.
        const x=cx+s*1.412;
        house.box(x,1.37,27.25,.095,2.70,1.34,oak);
        house.box(x-s*.056,1.36,27.25,.028,2.23,1.10,dark);
        solid(x,1.37,27.25,.09,2.70,1.34);
      }
    }
    if(!upstairs) wall(cx,2.862,fz,2.6,.316,.197,jade);
    else {
      wall(cx,y+.45,fz,2.53,.90,.16,oak);
      wall(cx,y+2.82,fz,2.53,.34,.21,jade);
      for(const h of [.55,.87])house.box(cx,y+h,fz-.13,2.76,.096,.165,brass);
    }
  }
  // The overhanging canopy is one roof, not two sealed keeps. Two short
  // tilted courses below the balcony are suspended above walking height.
  roof(b,cx,base+6.79,30.6,5.39,5.46,1.98,!lite);
  house.box(cx,6.53,30.6,8.42,.16,8.74,dark);
  solid(cx,6.53,30.6,8.42,.16,8.74);
  for(const x of [left,right]) {
    for(const z of [fz,bz]) for(const side of [-1,1]){
      house.beam([x,5.85,z],[x+side*.78,6.46,z],.073,ochre,5,.096);
      house.box(x+side*.44,6.38,z,.58,.112,.24,jade);
    }
    house.beam([x,3.37,fz-.11],[x,3.07,fz-1.05],.113,dark);
  }
  const n=lite?15:30;
  for(let i=0;i<n;i++){
    const edge=(k:number,t:number):Point=>{
      const q=2*k/n-1;
      return [cx+q*(4.24+.49*t),base+3.60-.51*t+.26*t*t+.37*t*q**6,fz-.108-1.12*t];
    };
    for(const t of [0,.5])b.quad(edge(i,t),edge(i+1,t),edge(i+1,t+.5),edge(i,t+.5),i%2?ink:blue);
    b.beam(edge(i,1),edge(i+1,1),.081,brass,.081,5);
    if(!lite) b.beam(edge(i,0),edge(i,1),.033,grey,.047,5);
  }
  for(const side of [-1,1]){
    const x=cx+side*1.43;
    lantern(b,l,x,base+2.29,fz-.63,.73);
    house.beam([x,2.66,fz-.63],[x,3.36,fz-.63],.023,brass);
    // Exposed joins at the base of each door; two soft-lit brass handles.
    b.pillar(x,base+.55,fz-.13,.137,.12,.28,brass,6);
    b.pillar(x,base+2.23,fz-.10,.137,.12,.12,brass,6);
  }
  // Side rail underneath the landing rules out walking into the stairs from
  // the rear and being projected to the room above.
  house.box(-20.49,1.6,33.07,2.66,3.2,.12,dark);
  solid(-20.49,1.6,33.07,2.66,3.2,.12);
  solid(-21.83,1.63,32.03,.15,3.24,2.08);
  // A paper screen, a low table with stacked folios, and an inlaid reed mat
  // distinguish the unoccupied guest room from the public lower floor.
  for(const h of [0,stairs.h]){
    const partition=h>0?jade:blue;
    for(let i=-2;i<=2;i++){
      const x=cx+i*1.04;
      house.box(x,h+1.52,34.60,1.02,2.51,.078,partition);
      house.box(x,h+1.58,34.544,.89,2.12,.042,h===0?0xaa9671:0xc4ba90);
      for(const y of [.44,2.72])house.box(x,h+y,34.54,.96,.041,.075,brass);
      landscape(b,h,i);
    }
    const tz=h===0?32.6:33.81,tx=h===0?cx:cx+2.16;
    house.box(tx,h+.54,tz,2.56,.13,.83,oak);
    house.box(tx,h+.458,tz,2.32,.06,.66,brass);
    for(const i of [-1,1])for(const k of [-1,1])house.box(tx+i*1.1,h+.25,tz+k*.27,.124,.50,.13,dark);
    solid(tx,h+.31,tz,2.56,.62,.83);
    for(let i=0;i<4;i++){
      house.box(tx-.45+i*.042,h+.645+i*.071,tz,.52,.065,.374,i===3?blue:paper);
      house.box(tx-.45+i*.042,h+.677+i*.071,tz,.53,.013,.381,blue);
    }
    b.pillar(tx+.54,base+h+.606,tz,.205,.14,.158,jade,9);
    b.pillar(tx+.54,base+h+.758,tz,.106,.12,.16,brass,8);
    lantern(b,l,tx+.54,base+h+1.12,tz,.41);
  }
  const y=base+stairs.h;
  b.pillar(cx,y,31.7,1.15,1.13,.026,0xb39360,lite?24:44);
  for(let i=0;i<12;i++) b.ring(cx,y+.027,31.7,.22+i*.076,.022,i%3===2?brass:0x906b3b,lite?22:44);
  b.ring(cx,y+.03,31.7,1.025,.074,jade,48);
  b.ring(cx,y+.031,31.7,1.082,.017,brass,48);
  easternGallery(b,l,block,lite);
  forkScreens(b,lite);
  forkGarden(b,l,block,lite);
}

// The side wall is the first thing the player sees when turning the corner.
// Recessed paper lights, mortised frames, a roof drip and planted bamboo carry
// the same palette as the summit, without a second set of scene lights.
function easternGallery(b:StoneBatch,l:StoneBatch,block:Obstacle,lite:boolean){
  const x=right+.115;
  const panel=(z:number,y:number,w:number,h:number)=>{
    const y0=base+y;
    b.box(x,y0,z,.073,h+.21,w+.17,oak);
    b.box(x+.054,y0,z,.043,h+.059,w+.049,dark);
    l.quad([x+.095,y0-h*.5,z-w*.5],[x+.095,y0+h*.5,z-w*.5],
      [x+.095,y0+h*.5,z+w*.5],[x+.095,y0-h*.5,z+w*.5],0xe2bb77,.28,.60);
    const n=lite?6:9;
    const slat=(yy:number,zz:number,dy:number,dz:number,xx:number)=>b.quad(
      [xx,yy-dy,zz-dz],[xx,yy+dy,zz-dz],[xx,yy+dy,zz+dz],[xx,yy-dy,zz+dz],dark,.89,1.1);
    for(let i=1;i<n;i++)slat(y0,z+w*(i/n-.5),h*.5,.017,x+.128);
    for(const v of [-.35,0,.35])slat(y0+h*v,z,.019,w*.5+.021,x+.14);
    for(const v of [-1,1])b.box(x+.045,y0+v*(h+.153)*.5,z,.187,.069,w+.24,v===1?jade:ochre);
  };
  panel(28.62,1.69,2.85,1.37);
  panel(32.64,1.69,2.85,1.37);
  panel(28.48,4.95,2.28,1.21);
  b.box(x+.018,base+3.22,30.6,.456,.165,8.51,blue);
  b.box(x+.072,base+3.12,30.6,.389,.072,8.53,brass);
  for(const z of [26.79,30.6,34.43]){
    b.pillar(x,base,z,.125,.104,3.04,oak,6);
    b.box(x,base+.232,z,.378,.446,.37,blue);
    b.box(x,base+.466,z,.33,.049,.33,brass);
    b.box(x,base+2.871,z,.388,.117,.636,jade);
    b.box(x,base+2.968,z,.431,.076,.705,ochre);
  }
  const bx=right+.699,bz=29.89;
  b.box(bx,base+.242,bz,.701,.484,1.26,blue);
  b.box(bx,base+.464,bz,.753,.087,1.32,grey);
  b.box(bx,base+.512,bz,.638,.018,1.17,dark);
  block(bx,base,bz,.72,.54,1.28);
  const rng=seeded(72607);
  for(let i=0;i<4;i++){
    const a:Point=[bx+.17*sin(i*2),base+.48,bz+(i-1.5)*.26];
    const h=1.56+.87*rng(),k=rng()*.53;
    const pos=(u:number):Point=>[a[0]+k*u*u,a[1]+u*h,a[2]+(i-1.55)*.26*u];
    b.beam(a,pos(1),.029,0x4c6651,.013,4);
    for(let j=0;j<(lite?3:5);j++){
      const root=pos(.31+.68*(j+1)/(lite?3:5)),side=j%2?1:-1;
      const v:Point=[root[0]+rng()*.29,root[1]+.19+rng()*.22,root[2]+side*(.29+.24*rng())];
      b.beam(root,v,.013,0x627342,.005,3);
      for(let k=0;k<6;k++){
        const u=k/5,sg=k%2?-1:1;
        const tail:Point=[v[0]-.08+u*.38,v[1]+.32*cos(u*3+.2)-.09,v[2]+sg*(.15+.29*rng())];
        const mid:Point=[.5*(tail[0]+v[0])+.023,.5*(v[1]+tail[1])+.086,.5*(tail[2]+v[2])];
        const other:Point=[mid[0]-.053,mid[1]-.011,mid[2]+.045*sg];
        b.quad(v,mid,tail,other,k%3?0x52765b:0x81a06b,.61,1.13);
      }
    }
  }
}

// Lattice on the back hall is at visible size during the fork shot. Share
// the wall underneath; only the thin engraved front faces are required.
function forkScreens(b:StoneBatch,lite:boolean){
  const z=32.008;
  const strip=(x:number,y:number,w:number,h:number,color:number,depth=0)=>{
    const zz=z-depth;
    b.quad([x-w*.5,y-h*.5,zz],[x-w*.5,y+h*.5,zz],[x+w*.5,y+h*.5,zz],[x+w*.5,y-h*.5,zz],color,.77,1.10);
  };
  for(let j=0;j<4;j++){
    const x=(j-1.5)*4.35,y=24+4.7*.55;
    for(const sign of [-1,1]){
      strip(x,y+sign*.733,3.675,.125,oak);
      strip(x,y+sign*.801,3.761,.029,brass,.012);
      strip(x+sign*1.751,y,.127,1.57,oak);
      strip(x,y+sign*.418,3.385,.037,oak,.011);
      if(!lite)strip(x,y+sign*.522,3.384,.022,oak,.011);
    }
    for(let k=-4;k<=4;k++)strip(x+k*.352,y,k===0?.079:.041,1.351,dark,.021);
    for(const shift of [-.697,.697])for(const a of [-1,1])for(const c of [-1,1]){
      const i=x+shift;
      b.quad([i,y+.338*a,z-.006],[i+.34*c,y,z-.006],[i+.29*c,y,z-.006],[i,y+.285*a,z-.006],dark);
    }
    for(const h of [24.668,25.289])b.box(x,h,32.015,4.355,.085,.126,oak);
    for(let k=-2;k<=2;k++)strip(x+.73*k,24.974,.652,.492,0x756451);
  }
  for(let i=-2;i<=2;i++){
    const x=i*4.35;
    b.box(x,26.255,31.989,.22,3.58,.218,oak);
    b.box(x,24.73,31.966,.372,.54,.386,blue);
    b.box(x,25.018,31.966,.299,.063,.311,brass);
    b.box(x,28.03,31.95,.671,.224,.32,jade);
  }
}

// The hall opens into a carved stone apron rather than a combat reticle:
// two cloud scrolls unwind into the east and west paths. Inlays use the
// existing masonry batch, not glowing circles or camera-facing indicators.
// The lodge's old gold inlay ends at its entrance. A short, quieter
// stone apron continues round the blind corner to the western flight.
// All vertices are on the existing level court; no prop, light, rail
// or collider to get in the way of the capsule or a return shot.
function stairApron(b:StoneBatch){
 const course=[[-14.86,24.57,.29],[-15.48,24.48,.39],[-16.30,24.395,.49],
  [-17.17,24.357,.56],[-18.02,24.379,.56],[-18.92,24.427,.56],
  [-19.70,24.478,.52],[-20.28,24.62,.46],[-20.60,24.885,.41],
  [-20.70,25.10,.39],[-20.70,25.266,.43]] as const;
 const cut=.018;
 const point=(i:number,across:number):Point=>{
  const [x,z,wide]=course[i],a=course[max(0,i-1)],c=course[min(i+1,course.length-1)];
  const dx=c[0]-a[0],dz=c[1]-a[1],d=hypot(dx,dz);
  return [x-dz/d*wide*across,base+.021,z+dx/d*wide*across];
 };
 const facet=(a:Point,c:Point,t:number):Point=>[a[0]+(c[0]-a[0])*t,a[1],a[2]+(c[2]-a[2])*t];
 const stones=[0xb1a58d,0xb5aa94,0xb5a78f,0xb2a28a];
 for(let i=0;i<course.length-1;i++){
  for(const [a,c,tone] of [[-1,-.79,0x7f8273],[-.79,.79,stones[i%stones.length]],[.79,1,0x838576]] as const){
   const l=point(i,a),r=point(i,c),ll=point(i+1,a),rr=point(i+1,c);
   const gap=i<8?cut:.035;
   b.quad(facet(l,ll,gap),facet(r,rr,gap),facet(r,rr,1-gap),facet(l,ll,1-gap),tone,
    .89+.044*sin(.3+i*1.8),.99+.038*cos(i*1.97));
  }
 }
}
function cloudPaving(b:StoneBatch){
  const y=base+.026,at=(x:number,z:number,h=0):Point=>[x,y+h,26+z];
  for(const side of [-1,1]){
    const end=side===1?HL_ROUTE.other:HL_ROUTE.lodge;
    const point=(i:number,k:number):Point=>{
      const u=i/21,x=1.63+(abs(end.x)-1.63)*u;
      const turn=max(0,(x-8)/(abs(end.x)-8));
      const z=.106*sin(u*PI*5)+(end.z-26)*turn*turn*(3-2*turn);
      const wave=cos(10*u*PI),fine=.022+.013*wave;
      // On the playable west branch the thin waists shrink below a pixel
      // in the low, following camera on short screens. Keep the same
      // etched centre and masonry batch; taper back into the old scroll
      // and doorway joins. The east branch is still ornamental.
      const blend=min(1,8*u,8*(1-u)),flare=side<0?blend*blend*(3-2*blend):0;
      const width=fine+flare*(.069+.009*wave-fine);
      return at(x*side,z+k*width,.003);
    };
    for(let i=0;i<21;i++)b.quad(point(i,-1),point(i,1),point(i+1,1),point(i+1,-1),brass,.76,1.12);
    for(const i of [3,11,19]){
      const [x,,z]=point(i,0);
      for(const t of [-1,1]){
        b.quad(at(x-.34*side,z-26+.12*t),at(x,z-26+.047*t),at(x+.12*side,z-26+.069*t),
          at(x-.05*side,z-26+.153*t),t>0?jade:ochre,.73,1.36);
      }
    }
    // Forward-facing scroll and its smaller trailing curl.
    for(const reverse of [false,true]){
      const dir=reverse?-1:1;
      const curl=(i:number,k:number):Point=>{
        const f=i/20,angle=f*PI*2.46,r=.063+.37*f,thick=.011+.027*f;
        const u=.685+(r+k*thick)*cos(angle),v=.333+(r+k*thick)*sin(angle);
        return at(side*u,side*dir*v,reverse?-.003:.003);
      };
      for(let i=0;i<20;i++)b.quad(curl(i,-1),curl(i,1),curl(i+1,1),curl(i+1,-1),
        reverse?jade:brass,.87,1.20);
      b.quad(curl(20,-1),curl(20,1),at(side*1.45,side*dir*.49),at(side*1.43,side*dir*.38),
        reverse?jade:brass,.71,1);
      b.tri(at(side*1.45,side*dir*.49),at(side*1.43,side*dir*.38),at(side*1.63,0),ochre);
      b.tri(at(side*.012,side*dir*1.18),at(side*.38,side*dir*.62),at(side*.157,side*dir*.552),brass,.65,1.14,1.05);
    }
  }
}

// Keep the middle of this arcade clear. Camera and actors pass through it
// on the fork reverse shot; both planter footprints stay behind z=31.1.
function forkGarden(b:StoneBatch,l:StoneBatch,block:Obstacle,lite:boolean){
  const rng=seeded(473);
  b.box(0,27.87,31.66,17.62,.162,.775,dark);
  b.box(0,27.975,31.39,17.8,.062,.38,jade);
  b.box(0,27.80,31.28,17.69,.046,.042,brass);
  for(const x of [-8.66,-4.35,0,4.35,8.66]){
    b.box(x,27.66,31.745,.489,.21,.535,blue);
    for(const side of [-1,1]){
      const a:Point=[x+side*.107,27.43,31.78],p:Point=[x+side*.705,27.76,31.78];
      b.beam(a,p,.094,oak,.072,4);
      b.tri([a[0],27.74,31.75],a,p,jade,.76,.87,1.24);
    }
  }
  for(const side of [-1,1]){
    const x=4.35*side,z=31.395;
    // Woven amber pendant, brass cap and narrow vermilion tassel.
    b.pillar(x,27.438,z,.016,.016,.375,brass,5,false);
    b.pillar(x,27.33,z,.191,.061,.118,dark,8,false);
    l.pillar(x,26.958,z,.116,.156,.372,0xe6aa50,8,false);
    b.pillar(x,26.89,z,.076,.177,.084,oak,8,false);
    b.pillar(x,26.844,z,.055,.076,.071,brass,6,false);
    b.pillar(x,26.67,z,.038,.013,.174,0xa73923,5,false);
    // A low bronze pot with leaf silhouettes at varied depths breaks
    // the repeated four-panel façade, without covering either speaker.
    const bx=side*(side===1?3.57:5.19),bz=31.40;
    b.pillar(bx,24.022,bz,.279,.412,.453,blue,8);
    b.pillar(bx,24.405,bz,.428,.421,.047,brass,8,false);
    b.pillar(bx,24.465,bz,.371,.37,.022,dark,8);
    block(bx,24,bz,.845,.54,.616);
    for(let j=0;j<(lite?4:6);j++){
      const spread=side*(j/(lite?3:5)-.5);
      const x0=bx+spread*.489,z0=bz+.171*cos(j*4),top=25.56+.69*rng();
      const pos=(f:number):Point=>[x0+spread*.71*f*f,24.48+f*(top-24.48),z0+.053*sin(PI*f)];
      b.beam(pos(0),pos(1),.019,0x496346,.009,3);
      for(let k=1;k<=(lite?3:5);k++){
        const f=.39+k*(lite?.17:.113),a=pos(f),t=k%2?-1:1;
        const p:Point=[a[0]+t*(.16+rng()*.21),a[1]+.104+.12*rng(),a[2]-.112];
        b.tri(a,[a[0]+.012,a[1]-.039,a[2]],p,0x617148);
        for(let u=-1;u<=1;u++){
          const {0:px,1:py,2:pz}=p;
          const tip:Point=[px+t*(.189+.14*rng()),py+.149*u-.059,pz+.10*u];
          const mid:Point=[px+.092*t,py+.052+.063*u,pz+.067*u];
          b.tri(p,mid,tip,k%2?0x466d5f:0x7d904d,.58,1.1,.95);
        }
      }
    }
  }
}

// Paint across the five paper leaves with the same stone batch. The lightest
// section lies behind the seated head in the fire / recall reverse angles.
// The wood mullions interrupt the panorama; never paint the empty gaps.
function landscape(b:StoneBatch,h:number,i:number){
  const upstairs=h>0;
  const p=(u:number,y:number,z:number):Point=>[cx+i*1.04+u,base+h+y,z];
  const wash=upstairs?0xd9c89c:0xb7a47c;
  const strip=(lo:number,hi:number,a:number,d:number)=>
    b.quad(p(.444,lo,34.52),p(-.444,lo,34.52),p(-.444,hi,34.52),p(.444,hi,34.52),wash,a,d);
  strip(.521,1.35,.64,1.06);
  strip(1.35,2.639,1.06,.69);
  // Distant sun on the window side of the screen. Recede behind the ridge.
  if(i===2){
    const o=p(.026,1.85,34.516);
    const arc=(k:number)=>p(.026+.127*cos(k*PI/9),1.85+.127*sin(k*PI/9),34.516);
    for(let k=0;k<18;k++)b.tri(o,arc(k+1),arc(k),upstairs?0xc46a48:0xd7c797,1.17,.87,.87);
  }
  const far=[
    [1.75,1.8,1.70,2.08,2.01,2.11,1.88,1.91,1.62],
    [1.51,1.61,1.56,1.72,1.67,1.47,1.37,1.41,1.29],
    [1.25,1.31,1.51,1.49,1.38,1.27,1.23,1.15,1.14],
    [1.09,1.06,1.11,1.01,.98,1,1.05,1.03,1.07],
    [1.09,1.18,1.43,1.35,1.49,1.75,1.70,1.84,1.81],
  ];
  const near=[
    [1.54,1.45,1.38,1.4,1.15,1.23,1.06,1.21,1.39],
    [1.43,1.35,1.13,1.14,.97,1.01,.85,.89,.82],
    [.8,.82,.9,.8,.78,.7,.67,.7,.64],
    [.66,.63,.69,.77,.8,.76,.8,.9,.84],
    [.9,1.05,1.23,1.14,1.21,1.04,1.27,1.51,1.54],
  ];
  const range=(line:number[],z:number,color:number)=>{
    const x=(k:number)=>.111*k-.444;
    for(let k=0;k<8;k++)
      b.quad(p(x(k+1),.521,z),p(x(k),.521,z),p(x(k),line[k],z),p(x(k+1),line[k+1],z),
        color,1.46,.77);
  };
  range(far[i+2],34.512,upstairs?0xabaa88:0x8b9279);
  range(near[i+2],34.508,upstairs?0x687b72:0x646657);
  // Broken ink ledges and strokes; the folds vary in scale and pitch.
  const peak=near[i+2];
  for(const k of [1,2,5,7]){
    const x=.111*k-.444,y=peak[k];
    b.tri(p(x,y-.004,34.504),p(x+.019,y-.072,34.504),p(x-.05,.535+.35*(y-.55),34.504),
      0x445148,.81,1,2.18);
  }
  if(i===-2||i===2){
    const sign=i>0?1:-1,tree=upstairs?0x425249:0x3f453a;
    // At the outer edges only: clusters of tapering pines beside the gorge.
    for(const [u,y,s] of [[.35,1.49,.46],[.295,1.37,.32],[-.27,1.03,.19]]){
      const stem=(a:number,d:number,z:number)=>p(sign*(u+a*s),y+d*s,z);
      b.tri(stem(-.035,-.3,34.501),stem(-.069,.95,34.501),stem(.035,-.3,34.501),tree);
      for(let n=0;n<4;n++){
        const w=(4-n)*.048,t=.24+n*.18;
        b.tri(stem(-w-.045,t,34.498-n*.003),stem(-.053,t+.26,34.498-n*.003),
          stem(w,t+.046,34.498-n*.003),tree,1.21,.77,1);
      }
    }
  }
}
