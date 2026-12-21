/**
 * A separate, authored court, not a path through the whole manor. Spawn on the
 * inner side of the wall at (0,0,0) facing north (-Z). No story, NPCs, dialogue,
 * camera movement, loading, or progression live in this module. Entry into the
 * upper room is closed by default. The host explicitly opens the door.
 *
 * In a host Renderer use graphics.setWardLighting() before construction. Pass
 * the same night fraction to update(time,n) and graphics.render(dt,time,p,n).
 * An otherwise empty Three.Scene gets its own removable lighting. One metre
 * per unit. All returned points, boxes and queries use WORLD coordinates.
 */
import * as T from 'three';
import {WardMainGate} from './WardMainGate';
import {bindCourtBounce} from '../../shaders/CourtBounce';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Collider} from '../../types';
import {V,rot,patch,texture,seedGenerator,PI,sin,cos,abs,min,max,pow,sqrt,type XYZ} from './HarborKit';
import {WardAtelier,Face,ink,soot,timber,bronze,verdigris} from './WardAtelier';
import {canopyLight} from './WardGarden';
import {canal} from './FirstLight';
import {makeWardAudienceRoom,paperTear,type WardAudienceRoom} from './WardAudienceRoom';

const shore={left:-7.2,right:13.2,south:-13.6,north:-26.4,bed:-.31,water:-.16};
const span={x:4,r:1.82,south:-12.9,north:-27.1};
const extent={left:-19,right:20.4,south:5.2,north:-45.4};
const front={x:.687,halfGap:1.76};
const stairs={x:-9.07,r:1.19,lower:-32.22,upper:-38.7,tread:.39,rise:.195};
const level=1.95, story=3.9, moonGate=-12, hall=extent.north;
const points={
  spawn:[0,0,0], herbs:[-2.6,0,-5.8], fork:[0,0,-9],
  steps:[4,0,-12.13], bridge:[4,.72,-20], end:[4,0,-27.95],
  willow:[-8.18,0,-11.38], shade:[-12,0,-15.67], arch:[-12,0,-19.78],
  moss:[-12,0,-24.66], bend:[-7.4,0,-29.44],
  pavilion:[16.65,0,-20.2], east:[16.65,0,-10.48], bank:[16.65,0,-30.59],
  court:[-1,0,-32], foot:[-4.85,0,-39.9],
  side:[-6.57,0,-31.36], stairFoot:[stairs.x,0,-31.36],
  landing:[stairs.x,level,-37.43], stairTop:[stairs.x,story,-43.55],
  low:[-4.85,level,-41.8], balcony:[-4.85,story,-43.55], listen:[-3.10,story,-44.6]
} satisfies Record<string,XYZ>;
export type InteriorMark=keyof typeof points;
const paths={
  broad:['spawn','herbs','fork','steps','bridge','end','court','foot'],
  slender:['fork','willow','shade','arch','moss','bend','court'],
  lakeside:['fork','east','pavilion','bank','court'],
  stairs:['foot','side','stairFoot','landing','stairTop','balcony','listen']
} as const satisfies Record<string,readonly InteriorMark[]>;
export interface WardInterior{
  readonly root:T.Group;
  readonly spawn:T.Vector3;
  readonly audience:WardAudienceRoom;
  readonly frontGate:WardMainGate;
  readonly markers:Record<InteriorMark,T.Vector3>;
  /** Walk in either direction. The outside staircase needs no jump or climb. */
  readonly routes:Record<keyof typeof paths,T.Vector3[]>;
  /** Optional two-hop route; pause on each tile, or animate between the points. */
  readonly vault:readonly T.Vector3[];
  /** Free spaces beside, never on, the principal walk. No actors are spawned. */
  readonly guardSlots:T.Vector3[];
  readonly colliders:Collider[];
  readonly waterLevel:number;
  readonly worldEdge:number;
  readonly canon:true;
  readonly night:number;
  terrain(x:number,z:number):number;
  ground(x:number,z:number,fromY?:number):number;
  surface(x:number,z:number):'stone'|'water'|'grass';
  ripple(x:number,z:number,amplitude?:number):void;
  setNight(n:number|boolean):void;
  update(time:number,night?:number|boolean):void;
  recover(position:T.Vector3,velocity?:T.Vector3):boolean;
  dispose():void;
}

const guards:XYZ[]=[
  [7.11,0,-11.37],[-8.25,0,-21.16],[14.97,0,-26.81],[-13.48,0,-32],
  [-11.56,0,-38.77],[-2.04,0,-39.29],[1.69,0,-39.29],[6.55,0,-38.61],
  [10.42,0,-35.06],[12.95,0,-30.15]
];
const inPond=(x:number,z:number)=>x>shore.left&&x<shore.right&&z<shore.south&&z>shore.north;
const dryCrossing=(x:number,z:number)=>abs(x-span.x)<=span.r&&z>=span.north&&z<=span.south;
const vine=0x255450,ecru=0xc7c3a7,cedar=0x592f2a,oxide=0x98452c;
type Pair=[number,number];
const eachPath=[
  {route:['spawn','herbs','fork','steps'] as InteriorMark[],width:2.55},
  {route:['end','court','foot'] as InteriorMark[],width:2.81},
  {route:[...paths.slender],width:1.42},
  {route:[...paths.lakeside],width:1.69},
  {route:['side','stairFoot'] as InteriorMark[],width:2.15},
  {route:['side','court'] as InteriorMark[],width:2.28}
];
function pathDistance(x:number,z:number){
  let nearest=1e4;
  for(const line of eachPath)for(let i=1;i<line.route.length;i++){
    const [ax,,az]=points[line.route[i-1]],[bx,,bz]=points[line.route[i]];
    const dx=bx-ax,dz=bz-az,t=max(0,min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    nearest=min(nearest,Math.hypot(x-ax-dx*t,z-az-dz*t)-line.width*.5);
  }
  return nearest;
}

/** Wind-polished slate framed in pebbles. Each row cuts across the path at
 * its bisector, avoiding the overlapping square corners of an extruded road. */
function pathways(k:WardAtelier){
  const r=k.rand;
  const moss=k.mat(texture(512,512,c=>{
    c.fillStyle='#7d8861';c.fillRect(0,0,512,512);
    const mix=seedGenerator(4514);
    for(let i=0;i<14900;i++){
      const x=mix(0,512),y=mix(0,512),a=mix(.012,.092);
      c.fillStyle=i%3?'rgba(12,42,26,'+a+')':'rgba(213,216,155,'+(a*2)+')';
      const radius=i<720?mix(3,31):mix(.4,2.8);
      c.beginPath();c.ellipse(x,y,radius,radius*mix(.25,1),mix(0,PI),0,PI*2);c.fill();
    }
  },{willReadFrequently:true}));
  if(moss.map){moss.map.wrapS=moss.map.wrapT=T.RepeatWrapping;moss.map.repeat.set(4,4)}
  const land=(x1:number,z1:number,x2:number,z2:number,y=0)=>{
    k.box(y?0x606650:0xb8ceb0,(x1+x2)/2,y-.425,(z1+z2)/2,x2-x1,.84,z2-z1,undefined,moss,false);
  };
  land(-21,-47,22,shore.north);land(-21,shore.south,22,6.2);
  land(-21,shore.north,shore.left,shore.south);land(shore.right,shore.north,22,shore.south);
  land(shore.left,shore.north,shore.right,shore.south,shore.bed);
  // Smooth ribbons have independent UV islands per paving stone.
  const pos:number[]=[],uv:number[]=[],indices:number[]=[],color:number[]=[];
  const paint=new T.Color();
  for(const [lane,trail] of eachPath.entries()){
    const knots=trail.route.map(t=>new V(...points[t]));
    if(lane===0){knots.unshift(new V(0,0,extent.south));knots.push(new V(4,0,span.south-.016))}
    if(lane===1){knots.unshift(new V(4,0,span.north+.016))}
    const s=new T.CatmullRomCurve3(knots),length=s.getLength(),w=trail.width*.5;
    const broad=w>1.05,rows=Math.ceil(length/(broad?.668:.43));
    function point(t:number,d:number):Pair{
      const p=s.getPointAt(t),n=s.getTangentAt(t);
      return [p.x-n.z*d,p.z+n.x*d];
    }
    const h=.011+lane*.002;
    for(let row=0;row<rows;row++){
      const a=(row+.008)/rows,b=(row+.992)/rows;
      const breaks=broad?[-1,-.868,row%2?-.49:-.25,row%2?.23:.49,.868,1]:[-1,-.835,row%2?.21:-.19,.835,1];
      for(let j=0;j<breaks.length-1;j++){
        const u=(breaks[j]+.006)*w,v=(breaks[j+1]-.006)*w;
        const q=pos.length/3,e=j===0||j===breaks.length-2;
        paint.set(e?0x858476:broad?0xb8b5a7:0x909a95).multiplyScalar(r(.716,1.08));
        for(const [x,z] of [point(a,u),point(a,v),point(b,u),point(b,v)]){
          pos.push(x,h,z);color.push(paint.r,paint.g,paint.b);
        }
        uv.push(0,0,1,0,0,1,1,1);indices.push(q,q+1,q+2,q+2,q+1,q+3);
      }
    }
  }
  const slab=new T.BufferGeometry();
  slab.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  slab.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  slab.setAttribute('color',new T.Float32BufferAttribute(color,3));slab.setIndex(indices);slab.computeVertexNormals();
  const dress=k.mat(k.paver.map);dress.vertexColors=true;
  const road=new T.Mesh(slab,dress);road.name='花径 · 青石错缝';road.receiveShadow=true;k.root.add(road);
  for(let row=0;row<18;row++)for(let j=0;j<13;j++){
    const x=-7.742+j*1.411+.704*(row%2),z=-31.808-row*.784;
    if((x< -6.86&&row>1)||x>8.0&&row<2)continue;
    k.box(new T.Color(0xa8a39a).multiplyScalar(r(.802,1.066)),x,-.063,z,1.402,.177,.775,undefined,k.paver,false);
  }
  // A carved quatrefoil paving medallion below the dark first floor.
  const quatrefoil=new T.RingGeometry(.96,1.01,56);
  for(let j=0;j<2;j++)k.at('庭心 · 如意边',quatrefoil,k.flat,0x4b5957,2.88,.0301,-36.61,2.29-.113*j,2.29-.113*j,1,rot(0,-PI/2),false);
  for(let j=0;j<8;j++){
    const a=j*PI/4;
    k.at('如意回纹',quatrefoil,k.flat,0x6e6b5c,2.88+sin(a)*1.06,.031,-36.61+cos(a)*1.06,.334,.811,1,rot(a,-PI/2),false);
  }
}

/** A low, dry crossing. The actual bed is only 31 cm lower than the bank so
 * stepping away from the bridge into the pond cannot strand a ground player. */
function crossing(k:WardAtelier){
  const mid=span.x,f=k.near(mid,-20);
  const side=[-1,1];
  for(const i of side){
    const bank=i===1?shore.south:shore.north;
    for(let n=0;n<20;n++){
      const x=shore.left+(n+.5)*1.02;
      if(abs(x-mid)<1.85)continue;
      k.box(n%3?0x727972:0x686f65,x,-.223,bank+i*.055,1.009,.491,.377,undefined,k.stone);
    }
    for(let n=0;n<13;n++){
      const z=shore.north+.98462*(n+.5);
      k.box(0x838478,(i>0?shore.right:shore.left)+i*.039,-.225,z,.381,.506,.975,undefined,k.stone);
    }
  }
  const count=23,len=(span.south-span.north)/count;
  const height=(n:number)=>min(6,n+1,count-n)*.12;
  for(let i=0;i<count;i++){
    const tap=height(i),z=span.south-(i+.5)*len;
    k.solid(mid,-.36,z,span.r*2,.36+tap,len+.0004);
    for(let j=0;j<3;j++)
      k.box((j+i)%4?0xb3b4aa:0x989a92,mid+(j-1)*(2*span.r/3),tap-.097,z,2*span.r/3-.008,.194,len+.001,undefined,k.paver);
    k.box(0x625f58,mid,tap-.237,z,span.r*2,.234,len+.003);
    for(const sign of side){
      const x=mid+sign*(span.r-.057);
      k.box(0x8a9087,x,tap-.057,z,.262,.151,len-.006,undefined,k.stone);
      if(i%2)continue;
      k.box(0x878e86,x,tap+.435,z,.198,.91,.198,undefined,k.stone);
      k.box(0xb9b39f,x,tap+.872,z,.268,.087,.269);
      k.at('望柱 · 莲苞',k.paper,k.flat,0xaba58e,x,tap+.969,z,.092,.13,.092,undefined,false);
      if(i<count-1){
        const next=height(i+2);
        for(const d of [.236,.708])
          k.beam([x,tap+d,z],[x,next+d,z-len*2],.058,0x898778,false,false);
        k.solid(x,min(tap,next)-.17,z-len,.171,1.10+abs(tap-next),2*len);
      }
    }
  }
  for(const sign of side){
    // Load-bearing curved cheek below the capstones.
    for(let j=-1;j<=1;j++){
      const a=patch(16,1,(u,v)=>[0,-.34+(.529+.084*(j===0?1:0))*sin(u*PI)+.24*v,(u-.5)*4.01]);
      k.at('石拱',a,k.cloth,0x666b65,mid+sign*(span.r-.055),-.038,-20+4.09*j,1,1,1);
    }
    f.b(0x676c68,0,-.146,sign*5.96,3.63,.487,1.46);
    for(const s of [-1,1])f.b(0x636c65,0,-.02,s*2.057,3.58,.734,.26);
  }
}

/** A flame behind mulberry paper. Brushwork is generated here, not lifted from
 * an animation. A second silk layer moves at a different speed from the flame. */
function screens(k:WardAtelier){
  const paper=texture(448,416,c=>{
    const r=seedGenerator(917544);
    const g=c.createRadialGradient(232,231,9,211,214,308);
    for(const [d,color] of [[0,'#ffe4a8'],[.28,'#ffc884'],[.79,'#c36a43'],[1,'#74342e']] as const)g.addColorStop(d,color);
    c.fillStyle=g;c.fillRect(0,0,448,416);
    for(let i=0;i<4600;i++){
      c.fillStyle=i%2?'rgba(255,244,216,.051)':'rgba(99,54,40,.086)';
      c.fillRect(r(0,448),r(0,416),r(1,5),r(.3,1.7));
    }
    c.filter='blur(3px)';
    for(const side of [-1,1]){
      c.save();c.translate(side>0?449:0,419);c.scale(-side,1);
      for(let i=0;i<3;i++){
        const x=r(31,117),h=r(137,412);
        c.beginPath();c.moveTo(-32,35);c.quadraticCurveTo(x*.84,-h*.463,x,-h);
        c.lineWidth=3.61;c.strokeStyle='#48292788';c.stroke();
        for(let j=0;j<10;j++){
          const a=r(.1,1);
          c.save();c.translate(x*a,-h*a);c.rotate(r(-1.1,1.41));
          c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(13,-10,9,-52);c.quadraticCurveTo(-7,-27,0,0);
          c.fillStyle='#48212b79';c.fill();c.restore();
        }
      }
      c.restore();
    }
  },{willReadFrequently:true});
  const mat=new T.MeshBasicMaterial({map:paper,fog:false});
  mat.onBeforeCompile=s=>{
    s.uniforms.elapsed=k.time;s.uniforms.skyTime=k.night;
    s.fragmentShader='uniform float elapsed; uniform float skyTime;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float t=elapsed;
      vec2 q=vMapUv;
      float edge=.112*sin(t*.583)+.069*sin(t*1.714)+.092*sin(q.y*4.32+t*.684);
      float billow=.58+.42*cos(9.*q.x+edge-.7*q.y);
      float shadow=.47+.48*smoothstep(0.,.67,q.x+edge);
      float flame=.986+.046*sin(t*3.944)+.021*sin(t*6.639+2.4);
      outgoingLight*=mix(vec3(.721,.623,.51),vec3(2.11,1.41,.927),skyTime);
      outgoingLight*=flame*mix(.86,1.13,billow)*shadow;
      #include <opaque_fragment>
    `);
  };
  return mat;
}

/** A recessed woodcut: dark undercut, then a fine warm ridge where lamplight
 * grazes it. The unlit bay stays visibly distinct from a paper window. */
function carvedPlum(k:WardAtelier){
  const grain=texture(768,768,c=>{
    for(const raised of [false,true]){
      const r=seedGenerator(625336);
      c.save();c.translate(0,raised?-1.65:1.88);
      c.lineCap=c.lineJoin='round';
      c.strokeStyle=c.fillStyle=raised?'#a46e49':'#231313';
      function branch(x:number,y:number,a:number,length:number,width:number,order:number){
        c.save();c.translate(x,y);c.rotate(a);
        const kink=r(-.24,.17)*length;
        c.lineWidth=raised?width*.58:width;
        c.beginPath();c.moveTo(0,0);c.lineTo(kink*.34,-length*.36);
        c.lineTo(kink*.70+.057*length,-length*.49);c.lineTo(kink,-length);c.stroke();
        if(order){
          branch(kink,-length,r(-.49,.49),length*.69,width*.7,order-1);
          branch(kink*.41,-length*.51,r(.51,1.12)*(order%2?1:-1),length*.526,width*.59,order-1);
        }else{
          c.translate(kink,-length);c.rotate(r(0,2));
          const size=r(6.7,15.3);
          c.lineWidth=raised?1.73:2.85;
          for(let i=0;i<5;i++){
            c.rotate(2*PI/5);c.beginPath();
            c.ellipse(0,size*.69,size*.44,size*.572,0,0,2*PI);c.stroke();
          }
          c.beginPath();c.arc(0,0,2.89,0,2*PI);c.fill();
        }
        c.restore();
      }
      branch(15,742,.487,224,11.8,4);
      branch(752,43,3.831,169,7.4,4);
      c.restore();
    }
  });
  const mat=k.mat(grain);
  mat.alphaTest=.17;
  return mat;
}

/** The little hall has its own flared eave profile. All dimensions derive
 * from its existing hip roof; the garden walk, doors and stairs stay fixed.
 * A narrow extra sweep beyond the tile edge exposes the modeled drip lips
 * from ground level, and a true pierced spandrel reads from underneath. */
function sweptHallEaves(k:WardAtelier){
  const w=21.789/2,h=3.223,lip=7.964,front=hall-2.725+14.132/2;
  const clay=0x3f5963,blue=0x22595b,trim=0xc48c4f,beam=0x6d3526;
  const soffit=0x4b261f,shade=0x202b35,glaze=0x537a77;
  // All painted strips share a single material. Bake these local patches
  // together before instancing the repeatable caps, brackets and ornaments.
  const strips:T.BufferGeometry[]=[];
  const strip=(g:T.BufferGeometry,hex:number)=>{
    const tint=new T.Color(hex),rgb=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
    for(let i=0;i<rgb.count;i++)rgb.setXYZ(i,tint.r,tint.g,tint.b);
    g.setAttribute('color',rgb);strips.push(g);
  };
  // The undercut eases into the tiles, then takes off again at the tips.
  const edge=(u:number):XYZ=>{
    const s=abs(u);
    return [u*(w+.177*pow(s,9)),lip+.325*h*pow(s,5.5)+.421*pow(s,18),front+.284+.353*pow(s,9)];
  };
  const course=(u:number,v:number):XYZ=>{
    const t=abs(u),[x,y,z]=edge(u),e=pow(v,1.47);
    return [u*(w-.379+t*.169)*(1-v)+x*v,
      (lip+.325*h*pow(t,5.5)*.866)*(1-v)+y*v-.093*sin(v*PI)-.109*(1-e),
      (front-.835)*(1-v)+z*v];
  };
  // Continuous bell-shaped molding: each external corner turns up smoothly,
  // including the shadow face beneath it and the lip visible from the garden.
  const profile=[
    [-.904,-.193],[0,-.232],[.026,-.215],[.033,-.173],[-.035,-.153],
    [-.044,-.099],[.028,-.07],[.035,-.035],[.019,0],[-.161,.008]
  ];
  const sweep=patch(72,profile.length-1,(u,v)=>{
    const a=u*2-1,[x,y,z]=edge(a),[f,r]=profile[Math.round(v*(profile.length-1))];
    return [x,y+r-min(0,f)*-.127*pow(abs(a),6),z+f];
  });
  strip(sweep,shade);
  const fluted=patch(240,4,(u,v)=>{
    const [x,y,z]=course(u*2-1,v);
    return [x,y+.043+.088*pow(.5-.5*cos(80*PI*u),2),z];
  });
  k.at('弧瓦 · 叠覆',fluted,k.tiles,0x6b8390,0,0,0,1,1,1,undefined,false);
  for(const [up,fwd,height,radius,column] of [
    [-.16,.011,.037,.042,0x3f756d],[-.221,.014,.022,.016,0x9e784f],[-.046,.023,.046,.024,clay]
  ]){
    const curve=patch(64,6,(u,v)=>{
      const [x,y,z]=edge(u*2-1);
      return [x,y+up+height*sin(2*PI*v),z+fwd+radius*cos(2*PI*v)];
    });
    strip(curve,column);
  }
  // A circular tile end sits over each cover tile. Little pendants fill the
  // valleys, rather than an identical strip of boxes under every rafter.
  const cap=new T.LatheGeometry([
    [0,-.168],[.161,-.168],[.161,-.052],[.18,-.036],[.177,-.019],
    [.162,.008],[.171,.041],[.149,.056],[.133,.036],[.105,.037],[0,.032]
  ].map(([r,y])=>new T.Vector2(r,y)),14);
  const lipRing=new T.TorusGeometry(1,.026,3,16);
  const tongue=new T.Shape().moveTo(-.147,.037).lineTo(.147,.037)
    .bezierCurveTo(.148,-.065,.036,-.095,0,-.183)
    .bezierCurveTo(-.036,-.095,-.148,-.065,-.147,.037);
  const drop=new T.ExtrudeGeometry(tongue,{depth:.067,curveSegments:6,bevelEnabled:true,bevelThickness:.01,bevelSize:.009,bevelSegments:1});
  const bud=new T.IcosahedronGeometry(1);
  const slope=(a:number)=>{const p=edge(a-.0001),q=edge(a+.0001);return Math.atan2(q[1]-p[1],q[0]-p[0])};
  for(let j=0;j<40;j++){
    const a=(j+.5)/20-1,[x,y,z]=edge(a),tilt=slope(a);
    const q=rot(0,PI/2,0),v=rot(0,0,tilt);
    k.at('瓦当 · 圆唇',cap,k.flat,clay,x,y-.035,z+.043,1,1,1,q,false);
    k.at('瓦当 · 环',lipRing,k.brass,0x927a4c,x,y-.035,z+.091,.124,.124,.207,undefined,false);
    k.at('瓦当 · 心',bud,k.flat,glaze,x,y-.035,z+.097,.041,.041,.031,undefined,false);
    for(let n=0;n<6;n++){
      const t=n*PI/3+.521;
      k.at('莲瓣',bud,k.flat,glaze,x+.076*cos(t),y-.035+.076*sin(t),z+.093,.043,.023,.015,rot(0,0,t),false);
    }
    if(j<39){
      const [u,b,d]=edge(a+.025);
      k.at('滴水 · 悬瓣',drop,k.flat,0x345565,u,b-.172,d+.027,1,1,1,v,false);
      k.at('滴水 · 桃心',bud,k.brass,0x967245,u,b-.231,d+.102,.031,.056,.021,v,false);
    }
    // Fanned rafters follow the curved surface and terminate inside a true
    // boxed beam. At the ends they diverge rather than hanging unsupported.
    const width=abs(a);
    const base:XYZ=[a*8.615,7.609+.087*pow(width,6),-42.8];
    const end:XYZ=[x,y-.234,z-.096];
    const delta=new V(...end).sub(new V(...base));
    const dir=new T.Quaternion().setFromUnitVectors(new V(0,0,1),delta.clone().normalize());
    const p=new V(...base).lerp(new V(...end),.5);
    k.box(j%2?0x714131:beam,p.x,p.y,p.z,.184,.162,delta.length(),dir,k.plank,false);
    k.box(0x497775,...end,.191,.167,.104,dir,k.flat,false);
    const frontPt=new V(...end).addScaledVector(delta.normalize(),.061);
    k.box(0xa0764a,frontPt.x,frontPt.y,frontPt.z,.124,.099,.026,dir,k.brass,false);
  }
  // Paired ridges curl back over a hollow at the very tip, leaving sky between
  // the horn and its returning hook. A gently swollen spine gives depth even
  // when seen down the blade-thin edge from the side stairs.
  const point=(side:number,x:number,y:number,z:number)=>new V(side*x,y,z);
  const bell=new T.LatheGeometry([[0,-.108],[.161,-.129],[.172,-.112],[.151,-.103],[.128,-.028],[.107,.132],[.048,.171],[0,.176]]
    .map(([a,b])=>new T.Vector2(a,b)),12);
  for(const side of [-1,1]){
    const p=(x:number,y:number,z:number)=>point(side,x,y,z);
    const center=new T.CatmullRomCurve3([
      p(7.01,9.226,-45.881),p(8.732,8.767,-43.916),p(9.983,8.819,-42.161),
      p(10.764,9.176,-41.282),p(11.255,9.521,-40.572),p(11.566,9.981,-40.081),
      p(11.787,10.569,-39.871)
    ]);
    const curl=new T.CatmullRomCurve3([
      p(10.306,8.982,-41.739),p(10.951,9.396,-40.941),p(11.294,9.905,-40.668),
      p(11.298,10.081,-40.813),p(11.13,10.074,-40.97),p(11.091,9.941,-40.939)
    ]);
    function spine(c:T.CatmullRomCurve3,r:number,shiftY:number,col:number){
      const segments=c===center?36:17;
      const {normals,binormals}=c.computeFrenetFrames(segments,false);
      const curve=patch(segments,8,(u,v)=>{
        const j=Math.round(u*segments),t=v*PI*2;
        const radius=r*min(1,1.03-.03*u-.918*pow(u,4));
        const loc=c.getPointAt(u).addScaledVector(normals[j],radius*cos(t)).addScaledVector(binormals[j],radius*sin(t));
        return [loc.x,loc.y+shiftY*(1-.951*pow(u,3)),loc.z];
      });
      strip(curve,col);
    }
    spine(center,.166,0,0x1f3846);spine(center,.084,.133,0x3f756c);spine(center,.042,.201,0xb38751);
    spine(curl,.081,0,0x274b54);spine(curl,.027,.062,trim);
    const tip=center.getPointAt(.876);
    k.at('翘角 · 鎏金箍',k.pole,k.brass,0xb79564,tip.x,tip.y,tip.z,.132,.107,.132,
      new T.Quaternion().setFromUnitVectors(new V(0,1,0),center.getTangentAt(.876)),false);
    const [,y,z]=edge(.964);
    const x=side*10.642;
    k.beam([x,y-.146,z-.13],[x,y-.612,z-.13],.009,0x725037,false,false);
    k.at('檐铃 · 钟',bell,k.brass,0x967045,x,y-.731,z-.13,1,1,1,undefined,false);
    k.at('檐铃 · 舌',bud,k.brass,bronze,x,y-.881,z-.13,.038,.087,.038,undefined,false);
    k.beam([x,y-.95,z-.13],[x-side*.047,y-1.19,z-.115],.008,0x886037,false,false);
    k.at('檐铃 · 风铎',bud,k.flat,0x903c31,x-side*.066,y-1.311,z-.107,.071,.147,.022,rot(.174,0,-side*.174),false);
  }

  const ceramic=k.mat(null,true);ceramic.vertexColors=true;
  k.at('飞檐 · 卷脊与檐口',mergeGeometries(strips),ceramic,0xffffff,0,0,0,1,1,1,undefined,false);
  strips.forEach(g=>g.dispose());
  // Openwork shoulders below the horizontal lintel. Apertures and bevels
  // survive backlighting, unlike a painted shadow on the sky.
  const scroll=new T.Shape().moveTo(0,0).lineTo(1.469,0).lineTo(1.469,-.091)
    .bezierCurveTo(1.168,-.056,1.364,-.326,1.129,-.316)
    .bezierCurveTo(.889,-.326,1.024,-.138,.903,-.176)
    .bezierCurveTo(.671,-.226,.718,-.533,.53,-.563)
    .bezierCurveTo(.321,-.608,.267,-.438,.242,-.551)
    .bezierCurveTo(.229,-.707,.271,-.936,0,-1.063).closePath();
  const hole=new T.Path().moveTo(.22,-.107).lineTo(.836,-.107)
    .bezierCurveTo(.625,-.143,.633,-.36,.473,-.409)
    .bezierCurveTo(.248,-.479,.278,-.231,.22,-.107).closePath();
  scroll.holes.push(hole);
  const piece=new T.ExtrudeGeometry(scroll,{depth:.133,curveSegments:6,bevelEnabled:true,bevelThickness:.014,bevelSize:.016,bevelSegments:1});
  const xs=[-7.73,-3.663,0,3.863,7.73],beamZ=hall+2.696;
  const brace=new T.Shape().moveTo(-.55,.112).lineTo(.55,.112).lineTo(.55,.03)
    .bezierCurveTo(.51,-.064,.43,-.022,.377,-.047)
    .bezierCurveTo(.342,-.084,.323,-.132,.19,-.13)
    .lineTo(-.19,-.13).bezierCurveTo(-.323,-.132,-.342,-.084,-.377,-.047)
    .bezierCurveTo(-.43,-.022,-.51,-.064,-.55,.03).closePath();
  const strut=new T.ExtrudeGeometry(brace,{depth:.18,bevelEnabled:true,bevelSize:.016,bevelThickness:.016,bevelSegments:2,curveSegments:4});
  for(let i=0;i<xs.length;i++){
    const x=xs[i];
    for(const side of [-1,1]){
      if((i===0&&side<0)||(i===4&&side>0))continue;
      k.at('镂花雀替',piece,k.flat,soffit,x,7.395,beamZ+.141-side*.069,1,1,1,side===1?undefined:rot(PI),false);
      for(const [u,dy,r] of [[.486,-.486,.055],[1.142,-.218,.049],[.174,-.211,.031]]){
        k.at('梅钉',k.pole,k.brass,0xb78548,x+side*u,7.395+dy,beamZ+.235,r,.029,r,rot(0,PI/2),false);
      }
    }
    for(const [dh,r,c,h0] of [[6.304,.193,0x674536,.119],[6.38,.188,0xac8146,.026],[6.51,.201,0x3c736a,.148],[6.608,.203,0xae7944,.039]]){
      k.at('柱项锦箍',k.pole,c===0x3c736a?k.flat:k.brass,c,x,dh,hall+2.64,r,h0,r,undefined,false);
    }
    // Stepped bow supports meet the pillar cap, each with a carved return.
    for(let n=0;n<3;n++){
      const span=.536+n*.309,y=6.785+n*.252;
      k.at('斗拱 · 栱眼',strut,k.flat,n===1?0x6b3325:0x285757,x,y,beamZ+.137,span,.914,1.4,undefined,false);
      k.at('斗拱 · 翘',strut,k.flat,n===1?0x275657:0x583126,x-.124,y,beamZ+.236,span,.843,1.41,rot(PI/2),false);
      for(const s of [-1,1]){
        k.box(0x875635,x+s*span*.398,y+.143,beamZ+.244,.127,.082,.21,undefined,k.plank,false);
        k.at('斗拱 · 镶菱',bud,k.brass,0xab8145,x+s*span*.321,y+.024,beamZ+.393,.053,.048,.026,undefined,false);
      }
      k.at('斗拱 · 包铜',k.pole,k.brass,0x9d6e35,x,y+.029,beamZ+.254+span*.55,.067,.031,.067,rot(0,PI/2),false);
    }
    if(i===0)continue;
    const c=(xs[i-1]+x)/2,width=x-xs[i-1]-.314;
    k.box(blue,c,7.603,beamZ+.218,width,.204,.043,undefined,k.flat,false);
    for(const sign of [-1,1]){
      k.box(trim,c,7.603+sign*.103,beamZ+.246,width,.016,.017,undefined,k.brass,false);
      for(let j=0;j<3;j++){
        const u=c+sign*(width*.5-.094-j*.167);
        k.box(0x9d643d,u,7.598,beamZ+.254,.096,.096,.028,rot(0,0,.7854),k.brass,false);
      }
    }
    k.at('梁心 · 菱花',bud,k.brass,0xd19953,c,7.603,beamZ+.262,.237,.097,.036,undefined,false);
    k.at('梁心 · 碧玉',bud,k.flat,0x35786d,c,7.603,beamZ+.297,.062,.051,.021,undefined,false);
  }
}

function upperRoom(k:WardAtelier,puncture:{value:number}){
  const f=k.near(0,hall),film=screens(k);
  // Below the openable room the original ground floor is still solid.
  const target=paperTear(screens(k),puncture);
  f.solid(0,-.13,-4.73,16.02,3.9+.13,9.46);
  f.b(0x4a302a,0,1.89,-4.632,16.02,3.91,9.264,k.plank);
  f.b(0x8c8375,0,.32,-4.447,16.42,.64,9.476,k.stone);
  for(const [y,h,d,c] of [[.731,.138,.204,ink],[3.306,.275,.263,soot],[3.525,.128,.21,verdigris],[3.934,.217,.231,timber],[4.556,.137,.189,timber],[7.092,.322,.26,cedar],[7.411,.133,.255,bronze]])
    if(y>3.8&&y<6.7){
      for(const sign of [-1,1]){
        const a=-3.12+sign*1.11,b=sign*8.145;
        f.b(c,(a+b)/2,y,d*.54,abs(a-b),h,d,k.flat,true);
      }
    }else f.b(c,0,y,d*.54,16.29,h,d,k.flat,true);
  const bay=3.12;
  for(let i=-2;i<=2;i++){
    const x=bay*i;
    if(i!==0&&i!==-1)f.b(0x62352d,x,5.866,.024,bay-.079,2.712,.139,k.plank);
    if(i===-1){
      // A deep carved return hides the listener without crowding the capsule.
      const u=x-1.321;
      f.post(0x49251e,u,story,.94,.093,3.101,true);
      f.b(0x482b25,u,5.43,.31,.121,3.05,.433,k.plank);
      for(const h of [4.12,4.529,6.345,6.924]){
        f.b(0x49251e,u,h,.644,.128,.126,.764,k.plank);
        f.b(0x8d5f35,u,h+.072,.644,.137,.019,.772,k.brass,false);
      }
      for(let j=0;j<4;j++){
        f.b(0x713b2d,u,5.44,.513+.109*j,.074,1.78,.041,k.flat,false);
      }
      for(let j=0;j<8;j++){
        const y=4.6+j*.204;
        f.line([u,y,.5],[u,y+.2,.7],.023,0x694531);
        f.line([u,y+.2,.7],[u,y,.9],.023,0x694531);
      }
      f.bracket(u,6.77,.462,.477);
      f.solid(x-1.321,3.9,.479,.18,3.05,.913);
    }else{
      if(i!==0)f.b(0x412821,x,5.854,.158,2.94,2.34,.099,k.plank);
      k.at('窗纸 · 烛影',k.face,i===0?target:film,0xffffff,x,5.866,hall+.212,2.641,2.02,1,undefined,false);
      for(let j=-7;j<=7;j++){
        const u=x+j*.186;
        f.b(j%3?0x4c3124:0x341f1a,u,5.87,.252,j%3?.027:.059,2.13,.043,k.flat,false);
        if(j%2===0)continue;
        for(const side of [-1,1]){
          const y=5.87+side*.803;
          for(const dir of [-1,1]){
            f.line([u,y+side*.134,.285],[u+dir*.18,y,.285],.015,0x442926);
            f.line([u+dir*.18,y,.285],[u,y-side*.134,.285],.015,0x442926);
          }
        }
      }
      for(const d of [-1.03,-.631,.631,1.03])f.b(0x432823,x,5.868+d,.274,2.763,.052,.063,k.flat,false);
      for(const d of [-.451,0,.451])k.glow(...f.at(x+d,5.533,.286),.38);
      f.b(ink,x,4.771,.216,2.812,.151,.317,k.plank);
      f.b(0xa06c43,x,4.708,.354,2.825,.025,.063,k.brass,false);
    }
    if(i===0){
      for(const sign of [-1,1]){
        f.b(cedar,sign*.693,1.568,.123,1.356,3.02,.217,k.plank);
        f.lattice(sign*.693,2.013,.233,1.096,1.41,ink,false,true);
        f.b(ink,sign*.694,.813,.231,1.053,.711,.079,k.plank);
        k.at('衔环',k.medallion,k.brass,0xa4834a,sign*.262,1.197,hall+.302,.089,.094,.071,undefined,false);
      }
    }else{
      f.b(ecru,x,1.861,.085,bay-.237,2.751,.096,k.lime);
      f.lattice(x,2.045,.17,2.503,1.582,cedar,false,true);
      f.b(ink,x,1.161,.153,2.664,.122,.418);
    }
    for(let j=-4;j<=4;j++)if(j!==0)f.b(0x966c44,x+j*.281,7.301,.198,.131,.133,.146,k.brass,false);
  }
  const face=[-7.8,-4.68,-1.56,1.56,4.68,7.8];
  for(const x of face){
    f.post(0x59281f,x,.361,.17,.157,7.292,true);f.bracket(x,6.971,.154,1.04,true);
  }
  f.b(0x6a3328,0,7.59,2.701,17.797,.367,.425,k.plank);
  f.b(0x3f766d,0,7.831,2.724,17.799,.116,.511);
  for(let j=-20;j<=19;j++)f.b(0x88573b,(j+.5)*8.615/20,7.71,1.263,.167,.181,2.766,k.plank);
  f.roof(0,7.964,-2.725,21.789,3.223,14.132,2,0x405668);
  sweptHallEaves(k);
  f.b(0x697576,0,8.02,-3.48,16.311,.543,12.035,k.tiles);
  // Top walk, uninterrupted along the wall. Dress the lower, forward edge.
  f.b(0x664432,-.957,3.701,1.426,18.641,.288,2.851,k.plank);
  f.solid(-.957,3.458,1.4,18.641,.442,2.8);
  for(let j=0;j<12;j++)
    f.b(j%3?0x926345:0x77452b,-.957,3.847,(j+.5)*2.8/12,18.642,.104,2.8/12-.007,k.plank);
  for(const [h,c,d] of [[3.831,0x46342a,.162],[3.673,0x926649,.239],[3.489,cedar,.28],[3.293,0x7a3828,.228]])
    f.b(c,.089,h,2.811,16.761,.144,d);
  for(const [a,b] of [[-7.795,-5.936],[-3.764,7.837]]){
    f.rail((a+b)/2,story,2.649,b-a,.899,0x703e2d,4);
    f.solid((a+b)/2,story,2.649,b-a,.99,.127);
  }
  for(const x of [-7.73,-3.663,0,3.863,7.73]){
    f.post(oxide,x,0,2.64,.168,7.42,true);
    f.solid(x,0,2.64,.386,7.509,.386);

    if(x!==-7.73)f.bracket(x,2.864,2.512,.745);
    if(x===-7.73||x>=3.8)f.paper(x+.376,6.52,2.635,.94);
  }
  for(const [x,y,z,light] of [[6.45,2.667,1.687,1.063],[1.535,2.874,1.864,.952],[-6.752,2.474,1.65,.723]])
    f.paper(x,y,z,light);
  for(const sign of [-1,1]){
    const side=k.near(sign*8.042,-49.472,sign*PI/2);
    side.b(ecru,0,3.87,.013,7.73,7.525,.087,k.lime);
    for(let i=-1;i<=1;i++){
      side.lattice(i*2.531,1.937,.124,2.113,1.642,cedar,false);
      side.lattice(i*2.531,5.732,.116,2.113,1.742,cedar,i<1,true);
    }
    // The outer edge of the yard is made of real plaster and capped tiles.
    const extentSide=sign<0?extent.left:extent.right;
    const blockWidth=abs(extentSide)-8.0;
    const wing=k.near(extentSide-sign*blockWidth*.5,hall);
    wing.b(0xd5c29b,0,2.575,-.192,blockWidth,5.21,.36,k.lime);
    wing.solid(0,-.13,-.202,blockWidth,5.361,.401);
    wing.roof(0,5.132,-.378,blockWidth+.94,.826,2.017,1);
  }
  // Light local avatars where they pass a lit window. The wooden recess between
  // the two windows receives indirect moonlight only. No extra shadow passes.
  for(const x of [-6.143,.54]){
    const lamp=new T.PointLight(0xff994b,2.21,2.781,1.98);
    lamp.position.set(x,5.51,hall+.565);
    k.root.add(lamp);k.animations.push(t=>{lamp.intensity=(1.755+.078*sin(t*3.62+x))*(.31+.69*k.night.value)});
  }
}

function stairway(k:WardAtelier){
  const x=stairs.x,w=stairs.r*2;
  for(const [start,from] of [[stairs.lower,0],[stairs.upper,level]]){
    for(let i=0;i<10;i++){
      const h=from+(i+1)*stairs.rise,z=start-(i+.5)*stairs.tread;
      k.solid(x,-.148,z,w,h+.148,stairs.tread+.0003);
      k.box(0x686760,x,h*.5-.083,z,w,h+.045,stairs.tread+.001);
      k.box(i%3?0x9a9990:0xb0a596,x,h-.055,z,w+.051,.109,stairs.tread+.011,undefined,k.stone);
      k.box(0x474747,x,h-.099,z+stairs.tread*.51,w+.05,.03,.033,undefined,k.flat,false);
      if(i%2===0){
        const u=x-stairs.r+.055;
        k.box(0x767671,u,h+.368,z,.153,.808,.152,undefined,k.stone);
        k.box(0xc2ae84,u,h+.778,z,.199,.075,.195);
      }
    }
    const left=x-stairs.r+.055;
    k.beam([left,from+.876,start+.07],[left,from+level+.886,start-3.91],.068,0x978974,false,true);
    for(let i=0;i<5;i++){
      const z=start-.39-.78*i;
      k.solid(left,from+.387*i,z,.181,1.234,.781);
    }
  }
  const mid=(stairs.lower-3.9+stairs.upper)/2,depth=stairs.lower-3.9-stairs.upper;
  k.box(0x6c655b,x,.889,mid,w,1.88,depth);
  for(let i=0;i<4;i++)k.box(i%2?0x9c9287:0xb4ab99,x,level-.063,mid+(i-1.5)*depth/4,w,.126,depth/4-.009,undefined,k.paver);
  k.solid(x,-.16,mid,w,level+.16,depth+.001);
  k.near(x-stairs.r+.055,mid,PI/2).rail(0,level,0,depth,.877,0x726754);
  k.solid(x-stairs.r+.055,level,mid,.161,.972,depth);
  for(const side of [-1,1]){
    const sideX=side<0?-10.161:8.251;
    k.near(sideX,-44.016,PI/2).rail(0,story,0,2.755,.924);
    k.solid(sideX,story,-44.016,.162,.983,2.757);
  }
  // Staggered courses preserve the scale of each flight when seen sideways.
  for(let i=0;i<13;i++){
    const z=-32.556-i*.798;
    const h=z>=-36.12?(-z-32.22)*.5:z>=-38.7?level:level+(-z-38.7)*.5;
    for(let j=0;j<Math.floor((h-.131)/.402);j++){
      k.box((i+2*j)%3?0x7c796d:0x666964,x+stairs.r,.202+j*.402,z,.045,.394,.79,undefined,k.stone,false);
    }
  }
  for(const z of [-36.859,-38.12]){
    k.box(0x948574,x+stairs.r+.032,.761,z,.242,1.469,.223,undefined,k.stone);
    k.box(0xb19c7f,x+stairs.r+.053,1.521,z,.313,.126,.288);
  }
  k.near(x+stairs.r-.056,-37.47,PI/2).paper(0,1.353,.399,.71);
  // A lower, flat tiled ledge and the rail gap above it form a second,
  // genuinely jumpable route. No automatic snapping onto the upper floor.
  k.solid(-5.404,-.12,-41.79,4.034,level+.12,1.621);
  k.box(0x5b554e,-5.404,.821,-41.79,4.014,1.883,1.569,undefined,k.lime);
  for(let i=0;i<9;i++)k.box(i%2?0x5d7880:0x648188,-7.198+.451*i,level-.098,-41.79,.451,.196,1.611,undefined,k.tiles);
  k.box(0x9a7c54,-5.41,1.748,-40.97,4.132,.067,.129);
  k.box(0x38383a,-5.41,1.59,-40.99,4.151,.207,.141);
  const screen=k.near(-5.42,-40.972);
  for(let j=-2;j<=2;j++){
    screen.post(0x65382c,j*.917,0,.123,.059,1.58);
    screen.bracket(j*.917,1.295,.133,.414);
  }
  for(let i=0;i<22;i++){
    k.at('低檐 · 瓦当',k.post,k.flat,0xa8a67c,-7.331+i*.184,1.832,-40.979,.073,.174,.073,rot(0,PI/2),false);
  }
  k.glow(-6.671,1.42,-40.799,.228);
  for(let j=0;j<3;j++)screen.lattice((j-1)*1.19,.854,.076,.947,.841,0x483124,false,true);
}

function walls(k:WardAtelier){
  function gardenWall(f:Face,w:number,h:number){
    f.b(0xcac2ab,0,h*.5,-.202,w,h,.4,k.lime);
    f.solid(0,-.13,-.202,w,h+.55,.407);
    f.b(0x6d665d,0,.223,.03,w,.478,.171,k.stone);
    f.b(0x8b8170,0,.497,.082,w,.107,.179);
    f.b(0x605348,0,h-.104,.073,w,.109,.178);
    const count=Math.ceil(w/4.33),s=w/count;
    for(let j=0;j<=count;j++){
      const u=-w*.5+j*s;
      f.b(0x898275,u,h*.49,.067,.268,h*.986,.194,k.stone);
      f.b(0x706658,u,h-.214,.123,.415,.14,.2);
      if(j===count)break;
      if((j+1)%3===0){
        f.lattice(u+s*.5,h*.574,.073,s*.664,1.215,0x533826,false,true);
        f.b(0x776c5f,u+s*.5,h*.574-.684,.106,s*.751,.126,.277,k.stone);
      }
      f.roof(u+s*.5,h+.071,-.124,s+.019,.565,1.087,0,0x637689);
    }
  }
  gardenWall(k.near(extent.left,-20.10,PI/2),50.89,4.251);
  gardenWall(k.near(extent.right,-20.10,-PI/2),50.89,4.525);
  // Keep the same estate perimeter with a sealed, physical front entrance.
  // The earlier night visit still crosses the east-side wall.
  const wallLength=19.876-front.halfGap;
  for(const side of [-1,1])gardenWall(k.near(front.x+side*(front.halfGap+wallLength*.5),extent.south,PI),wallLength,4.002);
  // The small round gate is a true aperture, not a dark disk pasted to plaster.
  const gateZ=points.arch[2],radius=1.943,archH=1.594,hw=3.93;
  const gate=k.near(moonGate,gateZ),cap=4.136;
  const wall=new T.Shape().moveTo(-hw,-.6).lineTo(-hw,cap).lineTo(hw,cap).lineTo(hw,-.6).closePath();
  wall.holes.push(new T.Path().absarc(0,archH,radius,0,2*PI,false));
  const archWall=new T.ExtrudeGeometry(wall,{depth:.438,bevelEnabled:false,curveSegments:44});
  const geo=archWall.getAttribute('position'),uv=archWall.getAttribute('uv');
  for(let i=0;i<geo.count;i++)uv.setXY(i,.5+geo.getX(i)/(2*hw),.12+geo.getY(i)/4.79);
  k.at('月洞门 · 灰墙',archWall,k.lime,ecru,moonGate,0,gateZ-.219);
  for(const sign of [-1,1]){
    const x=sign*(hw+radius)/2;
    gate.solid(x-sign*.136,-.16,0,hw-radius+.272,cap+.21,.467);
    for(const s of [-1,1]){
      const m=k.near(moonGate,gateZ,s===1?0:PI);
      m.b(0x817866,sign*(hw+1.59)/2,.201,.262,hw-1.55,.412,.181,k.stone);
      m.b(0x927450,sign*(hw-.384),1.948,.26,.204,3.89,.133,k.stone);
    }
  }
  const sleeve=patch(52,1,(u,v)=>[cos(u*2*PI)*radius,sin(u*PI*2)*radius,(v-.5)*.489]);
  k.at('月洞门 · 过墙券',sleeve,k.cloth,0x615d55,moonGate,archH,gateZ,.997,.997,1);
  for(const side of [-1,1]){
    for(const [r,w,c] of [[radius,.106,0x514e44],[radius+.08,.041,0xb4a68d],[radius-.034,.035,0x837763]]){
      const band=new T.TorusGeometry(r,w,6,56);
      k.at('月洞门 · 叠石边',band,k.flat,c,moonGate,archH,gateZ+side*.262);
    }
  }
  for(const side of [-1,1]){
    const f=k.near(moonGate,gateZ,side>0?0:PI);
    f.b(0x524e48,0,3.909,.274,2*hw,.159,.211);
    f.b(0xb6a382,0,3.753,.286,2*hw,.079,.141);
    for(let j=-17;j<=17;j++)f.b(0x84674c,j*.221,3.839,.347,.104,.118,.104,k.flat,false);
  }
  gate.solid(0,3.267,0,2*radius,1.176,.476);
  gate.roof(0,4.173,0,8.73,1.083,1.853,1);
  for(const x of [-2.812,2.812])gate.paper(x,2.827,.701,.734);
  gardenWall(k.near(-17.45,gateZ),3.113,3.68);
  gardenWall(k.near(-7.652,gateZ),.886,3.59);
  // A second, open shelter on the far bank. Walking past a post gives layered
  // parallax, unlike a distant mass of roofs drawn on the courtyard fence.
  const p=k.near(points.pavilion[0],points.pavilion[2]);
  p.b(0x857a6a,0,-.138,0,5.694,.331,6.771,k.stone);
  for(const a of [-1,1]){
    const u=a*2.36;
    for(const v of [-2.73,0,2.73]){
      p.post(cedar,u,0,v,.129,3.86,true);p.solid(u,0,v,.291,3.75,.291);
      p.bracket(u,3.288,v,.891,true);
    }
    p.b(0x5e3324,u,3.661,0,.222,.23,6.072);
    p.b(0x45302a,u,.497,0,.47,.189,5.722,k.plank);
    p.solid(u,0,0,.47,.578,5.71);
    p.b(0x62322a,0,3.771,a*2.73,5.116,.233,.291);
    p.b(0x9b7941,0,3.622,a*2.73,4.932,.032,.271);
    p.paper(-1.842,2.839,a*2.88,.868);
  }
  p.roof(0,3.91,0,7.074,2.291,7.891,2);
  p.post(0x654630,0,6.179,0,.076,.724);
  k.at('攒尖 · 铜珠',k.paper,k.brass,bronze,...p.at(0,6.663,0),.159,.254,.159);
  // Cropped pavilions beyond the enclosing wall, never additional playable rooms.
  const distant=(x:number,z:number,yaw:number,w:number,h:number,skin:number)=>{
    const f=k.near(x,z,yaw);
    f.b(skin,0,h*.5,-3.4,w,h,6.8,k.flat,false);
    for(let j=-2;j<3;j++){
      f.b(0x422b25,j*w*.184,h-1.618,.15,w*.147,1.817,.303,k.flat,false);
      f.b(j===1?0xad7745:0x4c4740,j*w*.184,h-1.633,.338,w*.122,1.429,.159,j===1?k.lattice:k.flat,false);
      f.b(0x462e29,j*w*.184,h-1.615,.431,.071,1.431,.085,k.flat,false);
    }
    f.roof(0,h,-3.4,w+1.701,2.556,9.408,0);
  };
  for(const [x,z,yaw,w,h,skin] of [
    [-19.74,-33.65,PI/2,14.62,7.81,0x53423a],[-24.81,-6.72,PI/2,12.65,6.45,0x806859],
    [22.53,-12.5,-PI/2,12.31,6.43,0x6f5843],[25.63,-35.8,-PI/2,16.52,9.842,0x523e30],
    [-13.43,-51.1,0,10.71,8.245,0x6e5445],[14.8,-51.1,0,12.71,7.427,0x9d8564],
    [-12.3,9,PI,10.74,6.434,0x6a5750],[7.51,8.8,PI,16.3,7.54,0xafa07b]
  ])distant(x,z,yaw,w,h,skin);
}

function pool(k:WardAtelier){
  const {left,right,south,north,water}=shore;
  const cx=(right+left)*.5,cz=(south+north)*.5;
  const plane=canal(k),m=plane.mirror;
  m.geometry.dispose();m.geometry=new T.PlaneGeometry(right-left,south-north);
  m.name='月塘 · 屋影与池波';m.position.set(cx,water,cz);
  // A thin, wide pool can be entirely behind a camera at the north bank
  // even when Three's bounding sphere touches the frustum. Test its actual
  // extent before re-rendering the whole garden through the mirror. Using
  // the reflector's world transform makes the test origin-independent.
  m.geometry.computeBoundingBox();
  const sheet=m.geometry.boundingBox!.clone().expandByScalar(.012);
  const clip=new T.Matrix4(),visible=new T.Frustum(),reflect=m.onBeforeRender;
  m.onBeforeRender=function(renderer,scene,camera,geometry,material,group){
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(this.matrixWorld);
    if(visible.setFromProjectionMatrix(clip).intersectsBox(sheet)){
      reflect.call(this,renderer,scene,camera,geometry,material,group);
    }
  };
  const mat=m.material as T.ShaderMaterial;
  mat.uniforms.inkNight=k.night;
  mat.fragmentShader='uniform float inkNight;\n'+mat.fragmentShader
    .replace('vec2 current=vec2(t*.28,-t*.065);','vec2 current=vec2(t*.049,t*.031);')
    .replace('vec2(.0078,.0198)','vec2(.0048,.0082)')
    .replace('min(abs(p.y+10.5),abs(p.y-85.))','min(abs(abs(p.x)-10.2),abs(abs(p.y)-6.4))')
    .replace('gl_FragColor=vec4(water,1.);',`
      vec3 quietPool=vec3(.004,.018,.025)+image*vec3(.594,.651,.716)*(.653+.308*edge);
      vec3 moon=reflect(-v,normalize(vec3(wake.x*.026,1.,wake.y*.036)));
      float ray=max(0.,dot(moon,normalize(vec3(.285,.355,-1.))));
      quietPool+=vec3(.334,.578,.807)*(pow(ray,584.)*.333+pow(ray,1481.)*.734);
      quietPool+=vec3(.034,.067,.078)*(sparkle*.51+.731*max(0.,ring));
      gl_FragColor=vec4(mix(water,quietPool,inkNight),1.);
    `);
  return {
    mirror:m,
    ripple:(x:number,z:number,w=1)=>{
      if(Number.isFinite(x+z+w))plane.ripple(x-cx,z-cz,w);
    }
  };
}

/** The large trees are bent tubes, not cylinders meeting at right angles.
 * Transport a frame along each spur to keep the old bark longitudinal. */
function barkBatch(k:WardAtelier){
  const pos:number[]=[],rgb:number[]=[],ids:number[]=[],uv:number[]=[];
  const paint=new T.Color(),r=seedGenerator(73742);
  function limb(path:XYZ[],wide:number,tail:number,col:number){
    const spline=new T.CatmullRomCurve3(path.map(p=>new V(...p)));
    const t=spline.getTangent(0),u=new V(.67,.075,.78).cross(t).normalize(),v=new V();
    const slices=wide>.15?12:6,rings=path.length+(wide>.17?6:2),origin=pos.length/3;
    const p=new V(),vert=new V(),surface=new V();
    const flutes=Array.from({length:slices},()=>r(.79,1.136));
    for(let i=0;i<=rings;i++){
      const a=i/rings;
      spline.getPoint(a,p);spline.getTangent(a,t);
      v.crossVectors(t,u).normalize();u.crossVectors(v,t).normalize();
      const radius=(wide*(1-a)+tail*a)*(1+pow(1-a,9)*.29);
      for(let j=0;j<=slices;j++){
        const s=j/slices,theta=s*2*PI+.279*a;
        const groove=flutes[j%slices];
        surface.copy(u).multiplyScalar(cos(theta)).addScaledVector(v,sin(theta));
        vert.copy(p).addScaledVector(surface,radius*groove);
        pos.push(vert.x,vert.y,vert.z);uv.push(s,a);
        paint.set(col).multiplyScalar((.77+.19*groove+.12*surface.y)*groove);
        rgb.push(paint.r,paint.g,paint.b);
        if(i&&j){
          const n=origin+i*(slices+1)+j,b=n-slices-1;
          ids.push(b-1,b,n-1,b,n,n-1);
        }
      }
    }
  }
  const finish=()=>{
    if(!pos.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ids);g.computeVertexNormals();
    const bark=k.mat(texture(160,384,c=>{
      const r=seedGenerator(7175);
      c.fillStyle='#dfd8d0';c.fillRect(0,0,160,384);
      for(let i=0;i<1120;i++){
        const x=r(0,160),y=r(-120,384),h=r(8,120);
        c.strokeStyle=i%3?'rgba(48,34,28,.17)':'rgba(253,245,202,.32)';c.lineWidth=r(.22,1.95);
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+r(-3,7),y+h*.47,x+r(-4,4),y+h);c.stroke();
      }
    }),true);
    bark.vertexColors=true;const mesh=new T.Mesh(g,bark);
    mesh.name='古木 · 筋骨';mesh.castShadow=mesh.receiveShadow=true;k.root.add(mesh);
  };
  return {limb,finish};
}

function leafInk(c:CanvasRenderingContext2D,x:number,y:number,a:number,h:number,w:number,color:string){
  c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(0,0);
  c.quadraticCurveTo(w*.73,-h*.38,w*.227,-h);
  c.quadraticCurveTo(-w*.714,-h*.71,0,0);
  c.fillStyle=color;c.fill();c.restore();
}

function crownBrush(pink:boolean){
  return texture(412,332,c=>{
    const r=seedGenerator(pink?49344:1387);
    const twig=(x:number,y:number,b:number,d:number,w:number)=>{
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((b+x)/2,(d+y)/2-7,b,d);
      c.strokeStyle='#62443d';c.lineWidth=w;c.stroke();
    };
    c.translate(206,166);
    for(let i=0;i<17;i++){
      const a=i*2.419,s=sqrt(r(.11,1));
      const x=cos(a)*s*152,y=sin(a)*s*109;
      twig(0,0,x,y,1.95);
      for(let j=0;j<6;j++){
        const d=a+r(-1.74,1.74),h=r(11,42),u=x+cos(d)*h,v=y+sin(d)*h;
        twig(x,y,u,v,.78);
        for(let t=0;t<14;t++){
          const g=d+r(-2.21,2.19),m=r(0,23),b=u+cos(g)*m,l=v+sin(g)*m;
          const light=~~r(99,245);
          if(pink&&t>=5){
            const q=r(2.1,7.21);
            for(let j=0;j<5;j++){
              c.beginPath();c.ellipse(b+q*.65*cos(j*1.257),l+q*.65*sin(j*1.257),q*.774,q*.557,j*1.257,0,2*PI);
              c.fillStyle=t>10?'#fff3ee':j%3?'#ffd2cb':'#ef837c';c.fill();
            }
            c.fillStyle='#ca6458';c.fillRect(b-1,l-1,2,2);
          }else leafInk(c,b,l,g+.72,r(8,29),r(5,12),pink?'#6b8476':'rgb('+light+','+min(255,light+8)+','+light+')');
        }
      }
    }
  },{willReadFrequently:true});
}

function streamers(){
  return texture(206,512,c=>{
    const r=seedGenerator(56834);
    for(let j=0;j<7;j++){
      const x=29+j*24,L=r(314,485),a=r(0,9);
      c.strokeStyle='#625643';c.lineWidth=1.61;c.beginPath();c.moveTo(x,0);
      for(let y=0;y<L;y+=8)c.lineTo(x+7*sin(y*.032+a),y);
      c.stroke();
      for(let y=1;y<L;y+=r(4,12)){
        const v=~~r(126,243);
        leafInk(c,x+7*sin(y*.032+a),y,PI+r(-.73,.73),r(12,39),r(4,11),'rgb('+v+','+v+','+(v-14)+')');
      }
    }
  });
}

function foliageWind(k:WardAtelier,map:T.Texture|null,power:number,shine:number,down=false){
  const m=k.mat(map,true),base=m.onBeforeCompile;
  m.alphaTest=.37;m.fog=false;
  m.customProgramCacheKey=()=>('ward-interior-'+power+'-'+shine+'-'+down);
  m.onBeforeCompile=(s,r)=>{
    base.call(m,s,r);
    s.uniforms.gardenTime=k.time;
    s.uniforms.breeze={value:power};s.uniforms.perl={value:shine};
    s.vertexShader='uniform float gardenTime;uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 stem=instanceMatrix[3].xyz;
      float phase=dot(stem,vec3(.479,.621,.284));
      float freeTip=${down?'1.-uv.y':'uv.y'};
      float swing=breeze*(.64*sin(1.271*gardenTime+phase)+.29*sin(2.46*gardenTime+.73*phase+position.y*2.46));
      transformed+=vec3(swing*freeTip, .073*swing, .38*swing*freeTip);
    `);
    s.fragmentShader='uniform float perl;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.678,.878,1.197)*perl*(.59+.39*vMapUv.y)*(.47+.53*wardNight);
      #include <opaque_fragment>
    `);
  };
  return m;
}

// One instance batch for petals both in flight and at rest. Their fast angular
// motion as they fall is separate from the very slow drift of floating petals.
function petals(k:WardAtelier){
  const r=seedGenerator(441619);
  const petal=patch(2,3,(u,v)=>{
    const a=.073+.36*sin(v*PI);
    return [(2*u-1)*a,.346*(u-.5)**2+.107*v*v,v-.5-.057*sin(u*PI)*v];
  });
  const material=k.mat(null,true),base=material.onBeforeCompile;
  material.onBeforeCompile=(s,renderer)=>{
    base.call(material,s,renderer);
    s.uniforms.drift=k.time;
    s.vertexShader='uniform float drift;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 here=instanceMatrix[3].xyz;
      float w=length(instanceMatrix[0].xyz);
      float seed=dot(here.xz,vec2(1.364,3.769));
      if(here.y>1.){
        float age=fract(seed+drift*(.085+.023*cos(seed)));
        float spin=seed+drift*3.74,fall=age*here.y;
        float co=cos(spin),si=sin(spin);
        transformed.yz=mat2(co,-si,si,co)*position.yz;
        transformed*=smoothstep(.0,.081,age)*(1.-smoothstep(.91,1.,age));
        transformed+=vec3(.65*sin(1.46*drift+seed)+.283*fall,-fall,.411*cos(.81*drift+seed))/w;
      }else if(here.y<-.05){
        transformed.xz+=vec2(.064*cos(seed+.53*drift),.146*sin(seed+.312*drift))/w;
      }
    `);
  };
  material.emissive.setRGB(.038,.014,.019);
  const count=typeof innerWidth==='number'&&innerWidth<650?62:137;
  return (cx:number,cz:number,h:number)=>{
    for(let i=0;i<count;i++){
      const a=r(0,2*PI),radius=r(.47,4.66),x=cx+cos(a)*radius,z=cz+sin(a)*radius;
      const air=i%7===0;
      if(dryCrossing(x,z)||x< -7.87&&z< -31.4)continue;
      const y=air?r(h*.473,h*.726):inPond(x,z)?shore.water+.009:z< -31.4&&x<8?.033:pathDistance(x,z)<.44?.026:.003;
      const size=r(.035,.09);
      k.at('落英',petal,material,i%3?0xffb7ae:0xffe6cb,x,y,z,size,size,size,rot(a),false);
    }
  };
}
function arboretum(k:WardAtelier){
  const r=k.rand,{limb,finish}=barkBatch(k);
  const spray=petals(k);
  const blossom=foliageWind(k,crownBrush(true),.024,.124);
  const leaf=foliageWind(k,crownBrush(false),.022,.128);
  const hanging=foliageWind(k,streamers(),.133,.112,true);
  const crown=patch(3,2,(u,v)=>[u-.5,.53-v-.18*pow(u-.5,2),.127-.55*pow(u-.5,2)-.27*pow(v-.5,2)]);
  const veil=patch(2,4,(u,v)=>[u-.5,-v,.29*pow(u-.5,2)+.17*sin(PI*v)]);
  const bush=[0x4f8d7b,0x4b8d69,0x80ae69,0x385f54,0x628649,0x48905a];
  const tint=new T.Color();
  function tree(x:number,z:number,h:number,bearing:number,kind:'blossom'|'willow'|'green',hero=false){
    const pink=kind==='blossom',willow=kind==='willow';
    const a=cos(bearing),b=sin(bearing),base=h*.0388;
    const bend=pink?.246:willow?.186:.112;
    const t1:XYZ=[x+h*bend*.478*a,h*.227,z+h*bend*.478*b];
    const t2:XYZ=[t1[0]-h*b*.063,h*.394,t1[2]+h*a*.063];
    const t3:XYZ=[x+h*bend*a,.539*h,z+h*bend*b];
    const t4:XYZ=[t3[0]-h*.046*a,h*.764,t3[2]+h*.063*b];
    const t5:XYZ=[t4[0]+h*.16*a,h*.923,t4[2]+h*.136*b];
    if(pink)spray(t3[0],t3[2],h);
    limb([[x,-.25,z],t1,t2,t3],base,base*.726,0x654737);
    limb([t3,t4,t5],base*.755,.048,0x715342);
    if(hero){
      k.solid(x,0,z,base*1.68,h*.522,base*1.68);k.contact(x,.005,z,base*8,base*7.4);
      for(let j=0;j<7;j++){
        const n=j*PI*.286,d=r(.72,1.63);
        limb([[x,.451,z],[x+d*.48*cos(n),.131,z+d*.48*sin(n)],[x+cos(n)*d,-.025,z+sin(n)*d]],base*.464,.025,0x583e32);
      }
    }
    const branches=hero?10:6;
    for(let i=0;i<branches;i++){
      const f=i/branches,s=r(.765,1.171)*h*(.476-.234*f);
      const theta=i*2.399+(.45*f+1)*bearing+r(-.352,.352);
      const m=sin(theta),n=cos(theta);
      const start=i===0?t2:i<4?t3:t4;
      const p:XYZ=[start[0]+s*.384*n,start[1]+s*.116,start[2]+s*.384*m];
      const q:XYZ=[start[0]+s*.629*n-s*.113*m,start[1]+s*.287,start[2]+s*.629*m+s*.094*n];
      const end:XYZ=[start[0]+s*.934*n,start[1]+s*r(.38,.59),start[2]+s*.942*m];
      limb([start,p,q,end],base*(.52-.264*f),.023,0x674c3d);
      for(let j=0;j<(hero?3:2);j++){
        const g=theta+(j-1)*.988,dp=s*r(.14,.39);
        const pivot=j%2?q:end;
        const dir=cos(g),out=sin(g);
        const l:XYZ=[pivot[0]+dp*dir,pivot[1]+dp*.632,pivot[2]+dp*out];
        k.beam(pivot,l,hero?.041:.033,0x775748,true,false);
        for(let u=0;u<(hero?4:2);u++){
          const sz=h*r(.195,.399);
          const hue=pink?u===1?0xffcdbf:u===2?0xffebe2:0xffa5a1:bush[~~r(0,bush.length)];
          tint.set(hue).multiplyScalar(r(.781,1.264));
          k.at('繁枝 · 月下花影',crown,pink?blossom:leaf,tint.clone(),l[0]+r(-.52,.52),l[1]+r(-.328,.324),
            l[2]+r(-.59,.59),sz,sz*r(.612,.891),sz,rot(g+u*2.2,u%2?r(-1.534,-.857):r(-.28,.39),r(-.42,.42)),hero&&u%2===0);
        }
        if(willow)for(let j=0;j<4;j++){
          const angle=g+r(-1.4,1.4);
          const v=r(.28,1.026);
          k.at('垂丝 · 拂水',veil,hanging,j%2?0x69975f:0x94b568,
            l[0]+v*cos(angle),l[1],l[2]+v*sin(angle),r(.531,1.244),min(l[1]-.52,h*r(.274,.603)),1,rot(angle),j===0&&hero);
        }
      }
    }
  }
  tree(-7.24,-4.11,7.73,.4,'blossom',true);
  tree(6.78,-3.89,8.986,3.77,'green',true);
  tree(-8.08,-15.64,8.74,-.56,'willow',true);
  tree(10.27,-12.16,8.057,2.315,'blossom',true);
  tree(-15.61,-24.41,8.01,.81,'green',true);
  tree(-3.58,-27.45,7.16,3.423,'blossom',true);
  tree(10.65,-27.42,8.453,1.091,'willow',true);
  tree(-12.31,-35.79,8.69,3.551,'green',true);
  tree(12.21,-40.475,9.117,2.344,'blossom',true);
  for(const [x,z] of [[-20,-12],[-17,-19],[-21,-29],[-19.11,-44],[-13.8,-49],[11.35,-54],[19.87,-48],[22,-35],[24,-17],[20.01,-5],[2,8]]){
    tree(x,z,r(8.62,15.79),r(-PI,PI),'green');
  }
  finish();
}

function blossoms(type:'herb'|'iris'|'rush'){
  return texture(352,336,c=>{
    const r=seedGenerator(type==='herb'?8881:type==='iris'?291:931);
    const herb=type==='herb',lily=type==='iris';
    for(let i=0;i<(herb?57:85);i++){
      const x=r(54,281),a=r(-1.12,1.12),hi=r(79,212);
      leafInk(c,x,351,a,r(95,herb?179:245),herb?r(23,52):r(8,19),
        'rgb('+~~(hi*.455)+','+~~hi+','+~~(hi*.59)+')');
    }
    if(!herb&&!lily)return;
    for(let j=0;j<9;j++){
      const x=r(52,298),y=r(27,167);
      c.lineWidth=r(1.94,3.31);c.strokeStyle='#5c9254';c.beginPath();c.moveTo((x+162)*.5,334);c.quadraticCurveTo(x,197,x,y);c.stroke();
      for(let b=0;b<5;b++){
        const p=y+(b+1)*27;
        leafInk(c,x+(162-x)*pow(p/336,2)*.23,p,r(.57,1.629)*(b%2?1:-1),r(28,67),r(14,22),'#619651');
      }
      if(herb){
        for(let i=0;i<15;i++){
          const a=i*2.39,g=cos(a),u=x+(3+.45*i)*g,v=y+i*4.007;
          leafInk(c,u,v,(g>0?1:-1)*1.353,r(7,15),r(9,13),i%3?'#e4cdff':'#bda1ea');
        }
      }else{
        for(let t=0;t<6;t++){
          const a=t*PI/3;
          c.beginPath();c.ellipse(x+8*cos(a),y+8*sin(a),r(11,16),r(6,9),a,0,2*PI);
          c.fillStyle=t%2?'#ffebd1':'#fffcea';c.fill();
        }
        c.beginPath();c.arc(x,y,5.66,0,2*PI);c.fillStyle='#ffc435';c.fill();
      }
    }
  });
}

function botany(k:WardAtelier){
  const r=k.rand;
  const leaf=patch(2,3,(u,v)=>[u-.5,1-v,.14*pow(1-v,2)+.39*pow(u-.5,2)]);
  const herbs=foliageWind(k,blossoms('herb'),.059,.217);
  const iris=foliageWind(k,blossoms('iris'),.064,.209);
  const rush=foliageWind(k,blossoms('rush'),.099,.082);
  const blades=patch(2,3,(u,v)=>[(u-.5)*sin(v*PI),.326*sin(v*PI*.88)+.021*(.5-abs(u-.5)),v]);
  const calyx=patch(5,3,(u,v)=>[(u-.5)*sin(v*PI*.867),.503*v*v-.299*v+.19*pow(u-.5,2),v]);
  const largeLeaf=(x:number,z:number,d:number)=>{
    for(let j=0;j<9;j++){
      const a=j*2.39,scale=r(.306,.657)*d;
      k.at('药圃 · 叶脉',blades,k.cloth,j%2?0x669544:0x75a765,x,.052,z,.39*scale,1.32*scale,.786*scale,rot(a,-r(.05,.518)),false);
    }
    const h=r(.429,.598)*d,tip:XYZ=[x+.019,h,z];
    k.beam([x,.016,z],tip,.0077,0x73954c,false,false);
    for(let j=0;j<12;j++){
      const s=.061-.0021*j;
      k.at('药圃 · 花序',calyx,k.cloth,j%2?0xb195d3:0xe6c8ef,x+.019,h-j*.009,z,.72*s,s,s,rot(j*2.397,-.327),false);
    }
  };
  for(const [x,z] of [[-4.72,-6.38],[-5.12,-7.23],[-5.27,-5.383],[-4.39,-4.763],[-4.98,-8.273]]){
    for(let j=0;j<3;j++)largeLeaf(x+r(-.34,.337),z+r(-.17,.17),r(.913,1.25));
  }
  // Pale medicinal spikes stand apart from the round, warmer flower heads.
  // Keep turf out of the walkable paths, even at the turns of the garden wall.
  for(let i=0;i<2730;i++){
    const x=r(-18.911,20.1),z=r(-44.63,4.95);
    if((z< -31.05&&x<8.704&&x> -10.5)||inPond(x,z)||(abs(x-16.65)<2.87&&abs(z+20.2)<3.36))continue;
    const dist=pathDistance(x,z);
    if(dist<.026)continue;
    const close=x< -3.87&&x> -7&&z< -4.4&&z> -9.67;
    const batch=.5+.15*sin(x*1.112+z*1.396)+.24*cos(x*.818-z*.396)+.11*sin(x*2.657+z*.857);
    if(dist>.586&&r()>batch&&!close)continue;
    const d=close?r(.431,.692):min(r(.32,.99),dist+.377)*(.68+.44*batch);
    const material=close?herbs:(batch>.478&&r()<.58?iris:rush);
    for(let j=0;j<2;j++){
      k.at('芳圃 · 草木',leaf,material,j%2?0xdeeebf:0xfffaec,x,-.078,z,d*1.73,d,d,rot(r(-1,1)+j*PI/2),false);
    }
  }
  const pad=patch(14,3,(u,v)=>{
    const a=6.023*u;
    return [cos(a)*v,.092*v*v+.04*sin(a*4)*v,v*sin(a)];
  });
  for(let i=0;i<117;i++){
    const angle=r(-PI,PI),d=r(.131,1.87);
    const [u,v]=[[-5.17,-15.31],[-4.66,-24.31],[10.18,-24.611],[10.83,-15.819],[7.492,-24.475]][i%5];
    const x=u+cos(angle)*d,z=v+sin(angle)*d;
    if(!inPond(x,z)||abs(x-span.x)<2.58)continue;
    const s=r(.109,.428);
    k.at('浮叶 · 莲塘',pad,k.cloth,i%3?0x427d66:0x65975e,x,shore.water+r(.005,.022),z,s,s,s,rot(angle),false);
    if(i%7)continue;
    const p=x+.102,y=shore.water+r(.232,.44);
    k.beam([x,shore.bed,z],[p,y,z],.009,0x567953,false,false);
    for(let j=0;j<16;j++)k.at('睡莲 · 花瓣',calyx,k.cloth,j%3?0xffb6bb:0xffede6,p,y,z,.142,.196,.149,rot(j*2.389,-.19-j*.058),false);
  }
  const stone=new T.DodecahedronGeometry(1,1),vert=stone.attributes.position;
  // Warp shared coordinates identically at all face duplicates (no split seams).
  for(let i=0;i<vert.count;i++){
    const x=vert.getX(i),y=vert.getY(i),z=vert.getZ(i);
    const n=.079*sin(5*x+2.54*y)*sin(4.73*z-2.12*y)+.049*sin(5.86*z-7.81*x);
    vert.setXYZ(i,x*(1+n)+.087*y,y*(.93+n)+.116*x,z*(1-n)-.056*y);
  }
  stone.computeVertexNormals();
  for(let i=0;i<187;i++){
    const [x,z]=i<112?[i%2?r(-7.45,-6.58):r(12.58,13.453),r(-26.4,-13.6)]:[r(-7.2,13.2),i%2?r(-14.035,-13.4):r(-26.6,-25.92)];
    if(abs(x-span.x)<2.424)continue;
    const s=r(.116,.54);
    k.at('汀石',stone,k.flat,i%2?0x687675:0x596866,x,-.153,z,s,s*.617,s*.774,rot(r(-PI,PI),r(-.31,.31)),true);
    if(i%4===0)k.at('水边芦苇',leaf,rush,0xebf7cf,x,-.164,z,.75,.84,.75,rot(i*.354),false);
  }
  for(const [x,z,height] of [[-15.4,-9.72,3.127],[-10.06,-25.11,1.823],[8.24,-7.17,1.764],[13.48,-34.37,2.677],[-15.68,-42.9,3.02],[-1.245,-27.83,.955]]){
    k.solid(x,0,z,1.182,height*.874,.928);
    for(let n=0;n<11;n++){
      const a=n*2.39,d=n===0?0:r(.216,1.51),h=height*max(.12,.7-.34*d)*r(.43,1.05);
      k.at('峭石与苔',stone,k.flat,n%2?0x606868:0x809185,x+cos(a)*d,h*.584,z+sin(a)*d,.338+h*.258,h,.367+h*.126,rot(a,.15,-.19),true);
    }
  }
}

function lampGarden(k:WardAtelier,wicks:T.Vector4[]){
  // The lattice carries the radiance. Stone above it sees moonlight, not
  // a glowing solid column. Only the lower lip catches a little of the wick.
  const stone=new T.MeshLambertMaterial({fog:false,side:T.DoubleSide});
  stone.onBeforeCompile=shader=>{
    shader.uniforms.night=k.night;
    shader.fragmentShader='uniform float night;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 nWorld=(vec4(normal,0.)*viewMatrix).xyz;
      float underside=smoothstep(.35,.85,-nWorld.y);
      outgoingLight+=night*(vec3(.011,.018,.032)+underside*vec3(.141,.068,.021));
      #include <opaque_fragment>
    `);
  };
  const cap=patch(24,5,(u,v)=>{
    const s=sin(u*2*PI),c=cos(u*2*PI),ridge=.924+.097*cos(u*8*PI);
    return [c*v*ridge,pow(1-v,1.37)+.18*ridge*v,s*v*ridge];
  });
  for(const [x,z,h] of [
    [1.49,-4.48,1.024],[-4.486,-6.899,.989],[-1.575,-10.771,1.02],
    [1.66,-12.883,1.36],[6.34,-12.883,1.36],[1.66,-27.25,1.36],[6.34,-27.25,1.36],
    [-9.72,-14.855,.846],[-14.42,-22.963,.971],[-8.712,-27.743,1.063],
    [8.384,-32.476,1.42],[-11.11,-32.419,1.231],[12.76,-8.326,.975],
    [14.702,-31.74,1.04],[18.206,-4.11,.856],[-15.176,-37.13,1.121],
    [4.882,-40.212,1.515],[-2.51,-36.815,1.027]
  ]){
    const s=h/1.15;
    k.solid(x,-.119,z,.358*s,h+.483*s,.358*s);
    k.contact(x,.028,z,1.643*s,1.54*s);
    const body=(c:number,dx:number,y:number,dz:number,w:number,h:number,d:number,face=false)=>
      k.box(c,x+dx*s,y*s,z+dz*s,w*s,h*s,d*s,undefined,stone,face);
    const ring=(name:string,y:number,r:number,t:number,c:number,cap=false)=>
      k.at(name,k.post,stone,c,x,y*s,z,r*s,t*s,r*s,undefined,cap);
    ring('石灯 · 足',.079,.354,.136,0x827e78,true);
    ring('石灯 · 莲座',.158,.282,.067,0xb6a98e);
    ring('石灯 · 莲座',.216,.214,.067,0x756f61);
    ring('石灯 · 仰莲',.762,.175,.047,0x8b867a);
    ring('石灯 · 仰莲',.806,.205,.054,0x989383);
    ring('石灯 · 仰莲',.846,.249,.052,0xa0977a);
    ring('石灯 · 柱',.499,.129,.536,0xb4aca4,true);
    for(const u of [-1,1]){
      body(0xb3ac9d,0,1.15+.211*u,0,.509,.068,.509);
      body(0x8e8172,0,1.15+.269*u,0,.558,.043,.558);
      body(0x47382c,0,1.15+.153*u,0,.393,.014,.391);
      for(let b=-1;b<=1;b++){
        body(0x594c33,u*.181,1.15,b*.081,.021,.324,.012);
        body(0x594c33,b*.081,1.15,u*.181,.012,.324,.018);
      }
      for(const v of [-1,1])body(0x877655,.176*u,1.15,.176*v,.049,.415,.049);
    }
    k.box(0xffc68c,x,h,z,.338*s,.394*s,.342*s,undefined,k.lattice,false);
    k.at('石灯 · 攒檐',cap,stone,0x737b79,x,h+.24*s,z,.443*s,.32*s,.443*s);
    k.at('石灯 · 攒檐',cap,stone,0x484641,x,h+.207*s,z,.439*s,.305*s,.439*s);
    ring('石灯 · 铜箍',1.693,.109,.049,0x988366);
    k.at('石灯 · 宝珠',k.paper,stone,0xb0a28f,x,h+.666*s,z,.079*s,.103*s,.079*s,undefined,false);
    k.at('石灯 · 宝相',k.taper,stone,0xada786,x,h+.793*s,z,.063*s,.115*s,.063*s,undefined,false);
    k.glow(x,h*.913,z,.722*s);
    wicks.push(new T.Vector4(x,h*.913,z,.722*s));
  }
  const map=texture(96,96,c=>{
    const g=c.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'#fffde7');g.addColorStop(.075,'#ffec91cc');g.addColorStop(.189,'#f9d36537');
    g.addColorStop(.492,'#e2d4610f');g.addColorStop(1,'#e2d46100');c.fillStyle=g;c.fillRect(0,0,96,96);
  });
  const mat=new T.ShaderMaterial({
    uniforms:{uTime:k.time,shimmer:{value:map},night:k.night},depthWrite:false,
    blending:T.AdditiveBlending,transparent:true,fog:false,
    vertexShader:`
      uniform float uTime;
      varying vec2 vUV;
      varying float life;
      void main(){
        float seed=instanceMatrix[3].x*1.131+instanceMatrix[3].z;
        float t=uTime*(.687+.114*sin(seed*1.31))+seed;
        life=pow(.5+.5*cos(t*1.851),2.7)*(.456+.54*cos(t*.41));
        vec4 p=instanceMatrix[3];
        p.xyz+=vec3(sin(t*.61),.25*cos(t*1.91),.896*sin(t*.764+1.6));
        vec4 q=modelViewMatrix*p;
        q.xy+=position.xy*instanceMatrix[0].x;vUV=uv;
        gl_Position=projectionMatrix*q;
      }`,
    fragmentShader:`
      uniform sampler2D shimmer;
      uniform float night;
      varying vec2 vUV;
      varying float life;
      void main(){
        vec4 spot=texture2D(shimmer,vUV);
        gl_FragColor=vec4(vec3(1.64,2.,.671)*spot.rgb,spot.a*max(0.,life)*night);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  for(let i=0;i<249;i++){
    const x=k.rand(-16.58,15.701),z=k.rand(-31.7,1.533),size=k.rand(.146,.283);
    if(pathDistance(x,z)<-.485)continue;
    k.at('流萤',k.face,mat,0xffffff,x,k.rand(.41,2.044),z,size,size,1,undefined,false);
  }
  return map;
}

export function makeWardInterior(scene:T.Scene,origin=new V()):WardInterior{
  const o=origin.clone();
  if(!Number.isFinite(o.x+o.y+o.z))throw new RangeError('Invalid garden origin');
  const k=new WardAtelier(o);
  k.root.name='嘉元城 · 园中小楼';
  const puncture={value:0};
  canopyLight(scene,k);pathways(k);crossing(k);upperRoom(k,puncture);stairway(k);walls(k);
  arboretum(k);botany(k);
  const wicks:T.Vector4[]=[];
  const dots=lampGarden(k,wicks),water=pool(k);
  const releaseBounce=bindCourtBounce(scene,o,k.night,wicks);
  k.flush();
  const audience=makeWardAudienceRoom(k,carvedPlum(k),puncture);
  scene.add(k.root);k.root.updateMatrixWorld(true);
  const frontGate=new WardMainGate(k.root,new V(o.x+front.x,o.y,o.z+extent.south),k.colliders);
  const markers={} as WardInterior['markers'],routes={} as WardInterior['routes'];
  for(const id of Object.keys(points) as InteriorMark[])markers[id]=new V(...points[id]).add(o);
  for(const id of Object.keys(paths) as (keyof typeof paths)[])routes[id]=paths[id].map(tag=>markers[tag].clone());
  const guardSlots=guards.map(p=>new V(...p).add(o));
  const vault=[markers.foot,markers.low,markers.balcony,markers.listen].map(p=>p.clone());
  const terrain=(x:number,z:number)=>o.y+(inPond(x-o.x,z-o.z)?shore.bed:0);
  const ground=(x:number,z:number,y=Infinity)=>{
    let top=terrain(x,z);
    for(const {box:b} of k.colliders){
      if(b.max.y<=y+.001&&x>=b.min.x&&x<=b.max.x&&z>=b.min.z&&z<=b.max.z)top=max(top,b.max.y);
    }
    return top;
  };
  const surface=(x:number,z:number)=>{
    x-=o.x;z-=o.z;
    if(dryCrossing(x,z)||abs(x-points.pavilion[0])<=2.847&&abs(z-points.pavilion[2])<=3.3855)return 'stone';
    if(inPond(x,z))return 'water';
    return z< -31&&x> -10.4&&x<8.8||pathDistance(x,z)<0?'stone':'grass';
  };
  let time=0,night=1,done=false;
  const setNight=(n:number|boolean)=>{
    if(!done&&Number.isFinite(Number(n)))k.setLight(time,night=T.MathUtils.clamp(Number(n),0,1));
  };
  setNight(true);
  return {
    root:k.root,spawn:markers.spawn.clone(),markers,routes,audience,frontGate,vault,guardSlots,colliders:k.colliders,
    waterLevel:o.y+shore.water,worldEdge:max(abs(o.x),abs(o.z))+114,canon:true,
    get night(){return night},setNight,terrain,ground,surface,ripple:water.ripple,
    // Doors use the uninterrupted scene clock supplied by WardAudiencePlay.
    update(t,n=night){if(!done&&Number.isFinite(t)){time=t;setNight(n)}},
    recover(p,v){
      if(done||audience.contains(p))return false;
      const x=p.x-o.x,z=p.z-o.z;
      if(Number.isFinite(p.x+p.y+p.z)&&x>=extent.left-.27&&x<=extent.right+.25&&z>=hall-.23&&z<=extent.south+.25&&p.y>o.y-.583)return false;
      const atFront=Math.abs(x-front.x)<1.11&&z>extent.south-.25&&z<extent.south+1.32&&Math.abs(p.y-o.y)<.26;
      if(atFront&&frontGate.isOpen&&frontGate.freeAt(p.x,p.z))return false;
      const target=z< -30?(p.y>o.y+3&&z< -39?markers.balcony:markers.court):markers.spawn;
      p.copy(target);v?.set(0,0,0);return true;
    },
    dispose(){
      if(done)return;
      done=true;releaseBounce();audience.dispose();frontGate.dispose();k.root.removeFromParent();
      const geo=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),images=new Set<T.Texture>();
      k.root.traverse(obj=>{
        if(obj instanceof T.DirectionalLight)obj.shadow.dispose();
        if(!(obj instanceof T.Mesh))return;
        if(obj instanceof T.InstancedMesh)obj.dispose();
        geo.add(obj.geometry);if(obj===water.mirror)return;
        for(const m of Array.isArray(obj.material)?obj.material:[obj.material]){
          mats.add(m);if(m.map instanceof T.Texture)images.add(m.map);
        }
      });
      dots?.dispose();water.mirror.dispose();geo.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());images.forEach(t=>t.dispose());
      k.free();k.root.clear();
    }
  };
}
