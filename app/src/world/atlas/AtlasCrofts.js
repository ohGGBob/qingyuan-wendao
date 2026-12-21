// Keep every added piece on the four existing village houses. Placement,
// plot edges and the walk mesh come from the original foundations.
import {makeStreetPaint} from './AtlasStreet.js';

const wood=0x674630,frame=0x513829,ash=0x99805a,reed=0xc29957;
export function addYueCrofts(T,parent,low,houses){
  const a=makeStreetPaint(T,parent);
  let seed=430;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const plaster=[0xc4aa80,0xcdb38a,0xb9a37a,0xbda073];
  const stones=[0x777361,0x716e61,0x8d8976,0x7c8072,0x8b846e];
  const strip=(x,y,u,v,z,w,tone)=>{
    const m=w*.5/Math.hypot(u-x,v-y),dx=(y-v)*m,dy=(u-x)*m;
    a.quad([x-dx,y-dy,z],[u-dx,v-dy,z],[u+dx,v+dy,z],[x+dx,y+dy,z],tone,.73,1);
  };
  function foundation(length,z,apron){
    const bottom=.44-apron,width=low?1.16:.83,rise=low?.36:.335;
    for(let y=.28,row=0;y>bottom+.05;y-=rise,row++){
      for(let u=-length*.5;u<length*.5-.075;){
        const v=Math.min(length*.5,u+width*(.76+.48*rnd())*(row%2 && u===-length*.5 ? .56 : 1));
        const h=Math.max(bottom+.025,y-rise+.01);
        a.quad([u+.025,h,z],[v-.018,h+.011,z],[v-.04,y-.016,z],
          [u+.026,y-.023*rnd(),z],stones[Math.floor(rnd()*stones.length)],.68,.96);
        u=v;
      }
    }
  }
  function endWall(index,side){
    const face=4.163,wall=plaster[index];
    for(const [y,t,k,q] of [[.49,1.34,.59,1],[1.34,2.22,1,.96],[2.22,2.86,.96,.53]]){
      a.quad([-2.39,y,face],[2.39,y,face],[2.39,t,face],[-2.39,t,face],wall,k,q);
    }
    // Deep reveals and warm paper behind a flying lattice. Braces on the
    // plaster sit behind its outer frame rather than on the same plane.
    a.quad([-.497,1.476,4.274],[.497,1.476,4.274],[.497,2.199,4.274],[-.497,2.199,4.274],0xd3bf91,.89,.59);
    for(const d of [-1,1]){
      a.box(frame,d*2.26,1.65,4.186,.145,2.45,.091);
      a.box(wood,d*.61,1.82,4.251,.078,1.05,.132);
      strip(d*2.26,2.12,d*1.52,2.82,4.245,.118,wood);
      strip(d*2.26,.69,d*1.69,1.13,4.208,.07,ash);
      strip(-2.37,1.83+d*.70,2.37,1.83+d*.70,4.197,.088,wood);
      a.box(wood,0,1.83+d*.466,4.252,1.51,.095,.175);
    }
    for(let i=-1;i<2;i++)strip(i*.246,1.44,i*.246,2.245,4.291,.038,frame);
    strip(-.54,1.84,.54,1.84,4.295,.043,frame);
    if(index===1||!low){
      for(const d of [-1,1]){
        a.box(wood,1.64*d,1.71,4.204,.059,1.39,.085);
        for(let k=0;k<3;k++)strip(d*.82,1.25+k*.078,d*(1.36+.12*rnd()),1.25+k*.08,4.222,.036,ash);
      }
    }
    a.box(frame,0,2.82,4.201,5.15,.118,.19);
    const gable=4.883;
    a.tri([-2.73,3.19,gable],[2.73,3.19,gable],[0,4.636,gable],0x866142,.61,1.03);
    strip(-2.89,3.17,2.89,3.17,4.902,.134,frame);
    for(let i=-2;i<=2;i++)
      strip(i*.77,3.22,i*.77,4.594-Math.abs(i)*.4,4.911,.068,ash);
    for(const d of [-1,1]){
      strip(0,4.67,d*2.904,3.136,4.93,.138,frame);
      strip(0,3.21,d*1.24,3.995,4.923,.108,wood);
      const n=low?12:18;
      for(let j=0;j<n;j++){
        const x=d*(j+.1)*2.90/n,y=4.687-.525*Math.abs(x),t=d*2.70/n;
        a.quad([x,y,4.969],[x+t,y-.513*Math.abs(t),4.969],
          [x+t,y-.147-.124*rnd(),4.953],[x,y-.10-.083*rnd(),4.953],j%3?reed:ash,.96,.66);
      }
    }
    // A pair of corn bundles hangs from a pegged rack on two end walls.
    if((index===1&&side===-1)||(index===2&&side===1)){
      a.box(frame,1.54,2.31,4.35,1.05,.075,.135);
      for(let i=0;i<5;i++){
        const x=1.15+i*.185,k=.20+.42*rnd();
        strip(x,2.30,x-.015,2.13,4.426,.02,0xa98049);
        a.tri([x-.091,2.165,4.43],[x+.074,2.134,4.43],[x-.025,2.13-k,4.44],
          i%2?0xb75d2e:0xc88d36,1.16,.54);
      }
    }
  }
  houses.forEach(({group,apron},i)=>{
    const {position:q,rotation:r,scale:s}=group;
    for(const side of [-1,1]){
      a.place(q.x,q.z,r.y+side*Math.PI*.5,q.y,s.x);
      foundation(5.87,4.699,apron);endWall(i,side);
      a.place(q.x,q.z,r.y+(side===1?0:Math.PI),q.y,s.x);
      foundation(9.34,2.954,apron);
      // Scalloped straw beneath the long eave and exposed rafter tips.
      const n=low?30:48;
      for(let j=0;j<n;j++){
        const x=-4.85+9.7*j/n,u=x+9.68/n;
        a.quad([x,3.26,2.998],[u,3.25,2.998],[u-.016,3.058-.15*rnd(),2.985],
          [x+.02,3.03-.121*rnd(),2.985],j%4?reed:ash,.92,.58);
      }
      if(side===1){
        for(let j=-2;j<=2;j++)strip(j*.22,.53,j*.22,2.33,2.517,.03,0x97714c);
        a.box(frame,0,2.445,2.566,1.82,.109,.177);
        a.box(ash,0,.51,2.546,1.49,.08,.16);
      }
    }
  });
  return a.finish('山村四舍 · 木格山墙与干砌石基',new T.MeshStandardMaterial({
    color:0xffffff,vertexColors:true,roughness:.96,side:T.DoubleSide,emissive:0x302119,emissiveIntensity:.12,
  }));
}
