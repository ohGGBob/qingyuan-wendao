import * as T from 'three';
import {HarborKit,EMBANKMENT,WALL_Z,PI,sin,cos,min,max,pow,abs,rot,patch,type XYZ} from './HarborKit';

export const quayTop=(z:number)=>z>-.62?0:z>-2.35?.19*(-.62-z)/1.73:z>-7.1?.19:Math.min(EMBANKMENT,.19+.38*(-7.1-z)/3.4);
export const bowDepth=(x:number)=>1.54*(1-.58*pow(abs((x+3.7)/5.2),3));
const paperGlow=new T.Color(1,.265,.055).multiplyScalar(2.44);
const brass=0x95744d;

export function lantern(k:HarborKit,x:number,y:number,z:number,s=1,light=false){
  const c=new T.Color(1,.83,.72).multiplyScalar(1.81);
  if(!light)k.glow(x,y,z,.899);
  k.at('绢灯',k.paper,k.silk,c,x,y,z,.205*s,.296*s,.205*s,undefined,false);
  for(const sign of [-1,1]){
    k.at('灯架',k.post,k.flat,0x45291c,x,y+sign*.271*s,z,.11*s,.073*s,.11*s,undefined,false);
    k.at('灯箍',k.post,k.flat,brass,x,y+sign*.237*s,z,.135*s,.016*s,.135*s,undefined,false);
  }
  for(let i=0;i<6;i++){
    const a=i*PI/3,dx=.209*cos(a)*s,dz=.209*sin(a)*s;
    const center:XYZ=[x+dx,y,z+dz];
    for(const sign of [-1,1])k.beam(center,[x+dx*.56,y+sign*.246*s,z+dz*.56],.006*s,0x813619,false,false);
  }
  k.beam([x,y-.30*s,z],[x+.01*s,y-.48*s,z],.013*s,0x9e3129);
  k.at('流苏',k.taper,k.flat,0xb7381f,x+.017*s,y-.506*s,z,.036*s,.132*s,.036*s,rot(0,0,PI+.12),false);
  if(light) {
    const lamp=new T.PointLight(0xff8f36,7.8,5.2,1.72);
    lamp.position.set(x,y,z);k.root.add(lamp);
    k.animations.push(t=>{lamp.intensity=7.5+.38*sin(t*3.1+x)+.19*sin(t*5.2+x);});
  }
}

const lathe=(rings:[number,number][])=>new T.LatheGeometry(rings.map(p=>new T.Vector2(...p)),15);
function samples(k:HarborKit){
  const pot=lathe([[.26,0],[.33,.06],[.40,.54],[.36,.69],[.26,.75],[.24,.86],[.28,.875],[.275,.91],[.21,.91],[.20,.87],[.20,.78]]);
  const barrel=lathe([[.35,0],[.365,.08],[.40,.34],[.38,.64],[.344,.76],[.315,.76],[.311,.68]]);
  const hoop=new T.TorusGeometry(1,.048,5,17);
  function cask(x:number,y:number,z:number,s:number,jar=false){
    k.at(jar?'陶瓮':'旧木桶',jar?pot:barrel,k.cloth,jar?0x503c36:0x926444,x,y,z,s,s,s);
    k.at('桶盖',k.post,k.flat,jar?0x231611:0x725642,x,y+(jar?.75:.71)*s,z,.321*s,.034*s,.321*s);
    for(const [h,r] of (jar?[[.782,.244],[.865,.26]]:[[.06,.37],[.18,.379],[.59,.38],[.71,.36]]))
      k.at('箍',hoop,k.flat,jar?0xb8935e:0x343337,x,y+h*s,z,r*s,r*s,r*s,rot(0,PI/2),false);
    if(!jar)for(let i=0;i<14;i++){
      const a=2*i*PI/14;
      k.beam([x+.363*cos(a)*s,y+.073*s,z+.363*sin(a)*s],[x+.369*cos(a)*s,y+.663*s,z+.369*sin(a)*s],.016*s,0x493526,false,false);
    }
    k.solid(x,y,z,s*.59,s*(jar?.88:.77),s*.59);
  }
  function crate(x:number,y:number,z:number,s:number){
    for(let i=0;i<5;i++)k.box(0x987358,x,y+(.08+.159*i)*s,z,.99*s,.151*s,.8*s,undefined,k.plank);
    for(const sign of [-1,1]){
      for(const dx of [-1,1])k.box(0x594334,x+dx*.444*s,y+.4*s,z+sign*.409*s,.097*s,.8*s,.073*s);
      k.box(0x634939,x,y+.398*s,z+sign*.418*s,1.105*s,.084*s,.05*s,rot(0,0,sign*.614));
      k.box(0x634939,x+sign*.49*s,y+.4*s,z,.047*s,.085*s,1.009*s,rot(0,sign*.778));
    }
    k.solid(x,y,z,.98*s,.8*s,.83*s);
  }
  return {cask,crate};
}

// Share hull and awning vertices across every moored vessel.
function boatyard(k:HarborKit){
  const half=(u:number)=>1.54*(1-.58*pow(abs(u/5.2),3));
  const sheer=(u:number)=>.094+.16*pow(abs(u/5.2),5);
  const strakes=patch(20,12,(u,v)=>{
    const dx=(u-.5)*10.4,arch=PI*(v-.5);
    return [dx,sheer(dx)-1.08*pow(max(0,cos(arch)),.66),half(dx)*sin(arch)];
  });
  const bottom=patch(14,1,(u,v)=>{const dx=(u-.5)*10.4;return [dx,-.023,(v*2-1)*half(dx)]});
  const vault=(u:number,v:number):XYZ=>[-3.57+4.36*u,.37+1.715*sin(v*PI),1.31*cos(v*PI)];
  const awning=patch(8,15,vault);
  return function ferry(x:number,y:number,z:number,s:number,angle:number,detailed=false){
    const q=rot(angle);
    const at=(u:number,v:number,w:number):XYZ=>[x+s*(u*cos(angle)+w*sin(angle)),y+s*v,z+s*(-u*sin(angle)+w*cos(angle))];
    const line=(u:XYZ,v:XYZ,r:number,c:number)=>k.beam(at(...u),at(...v),r*s,c,false,detailed);
    const plank=(u:number,v:number,w:number,l:number,h:number,d:number,c:number,mat=detailed?k.plank:k.flat)=>
      k.box(c,...at(u,v,w),l*s,h*s,d*s,q,mat,detailed);
    k.at('乌篷船 · 舷身',strakes,k.cloth,0x402c25,x,y,z,s,s,s,q,detailed);
    k.at('甲板',bottom,k.cloth,0x6b4c36,x,y,z,s,s,s,q,detailed);
    for(let i=0;i<38;i++){
      const dx=(i+.5)/38*10.4-5.2;
      if(detailed)plank(dx,-.044,0,.264,.085,half(dx)*1.963,i%3===1?0x9a7353:0xa77f58);
      if(i%2===0){
        const l=dx-.136,r=l+.547;
        for(const sign of [-1,1]){
          if(detailed||i%4===0){
            const r2=min(r+(detailed?0:.547),5.2);
            line([l,sheer(l),sign*half(l)],[r2,sheer(r2),sign*half(r2)],.054,0xa57242);
            line([l,sheer(l)-.17,sign*half(l)*.991],[r2,sheer(r2)-.17,sign*half(r2)*.991],.04,0x936144);
          }
        }
      }
    }
    for(const sign of [-1,1]){
      plank(sign*5.16,-.31,0,.095,.985,1.29,0x63412a);
      plank(sign*5.19,.222,0,.113,.12,1.4,0xaf855a);
    }
    k.at('竹席蓬',awning,k.cloth,0x6a5642,x,y,z,s,s,s,q,detailed);
    for(let i=0;i<=6;i++){
      const u=i/6,n=detailed?14:7;
      for(let j=0;j<n;j++)line(vault(u,j/n),vault(u,(j+1)/n),i===6||i===0?.065:.032,i===0||i===6?0x392a20:0xb09463);
      for(const sign of [-1,1]){
        line([-3.57+4.36*u,.37,sign*1.31],[-3.57+4.36*u,0,sign*1.27],.045,0x432b19);
      }
    }
    for(const sign of [-1,1]){
      plank(-1.4,.22,1.27*sign,4.53,.44,.12,0x423326);
      plank(-1.4,.49,1.32*sign,4.54,.09,.095,0x9d7650);
    }
    if(detailed){
      for(let i=1;i<40;i++){
        if(i%5===0)continue;
        line(vault(.01,i/40),vault(.99,i/40),.015,i%2?0x997e60:0x422c1b);
      }
      for(let i=0;i<7;i++){
        const r=.20+i*.029;
        let start:XYZ=[2+r,.025,.46];
        for(let j=1;j<=16;j++){
          const t=PI*j/8,end:XYZ=[2+cos(t)*r,.025,.46+sin(t)*r*.71];
          line(start,end,.0135,0xad9066);start=end;
        }
      }
      line([.786,.058,1.27],[.786,1.84,1.27],.04,0x8a6a45);
      line([.656,1.749,1.27],[1.143,1.749,1.27],.032,0x896540);
      line([1.032,1.749,1.27],[1.032,1.62,1.27],.021,0x493221);
      lantern(k,...at(1.032,1.36,1.27),.825);
      line([-4.22,.05,-.52],[-5.88,1.15,.97],.043,0x976744);
      k.solid(x-1.39,0,z,4.44,1.98,2.61);
    }
  };
}

function turnstones(k:HarborKit){
  const stone=[0x81807b,0x94948a,0x777770,0x8e8e8a];
  const rand=k.rand;
  k.box(0x475359,0,-.625,WALL_Z-18,245,2.18,35.93);
  k.box(0x70746a,0,.234,-82.9,255,.638,132);
  for(let i=0;i<4;i++)for(let j=-29;j<29;j++){
    const x=j*1.66-(i%2?.83:0);
    k.box(stone[Math.floor(rand(0,3.99))],x,EMBANKMENT-.26-i*.5,WALL_Z-.208+rand(-.014,.012),1.649,.493,.442,undefined,k.stone,false);
  }
  for(let j=-24;j<=24;j++){
    const x=j*1.87;
    k.box(0xaaa698,x,EMBANKMENT-.077,WALL_Z-.31,1.851,.142,.715,undefined,k.stone);
  }
  for(let j=0;j<31;j++)for(let i=-32;i<=32;i++){
    if(j>=9&&abs(i)>2)continue;
    const x=i*1.443-(j%2?.73:0);
    k.box(stone[Math.floor(rand(0,3.99))],x,EMBANKMENT-.064+rand(-.009,.009),WALL_Z-1.05-j*.714,1.433,.121,.706,undefined,k.stone,false);
  }
  for(let j=0;j<8;j++){
    const h=EMBANKMENT-(j+1)*.159;
    const z=WALL_Z+.194+j*.384;
    for(let a=-1;a<=1;a++){
      k.box(stone[(j+4+a)%4],5.96+a*1.123,h-.85,z,1.116,1.70,.381,undefined,k.stone,false);
    }
    for(const a of [-1,1])k.box(0x726e68,5.96+a*1.81,h-.71,z,.204,1.637,.381);
  }
}

function dock(k:HarborKit){
  const r=k.rand;
  // Curved fissured side boards, two different trestle heights and a slope.
  const top=(z:number)=>quayTop(z);
  const segments=[[-10.54,-7.1,12],[-7.1,-2.35,17],[-2.35,-.61,7]];
  for(const [start,end,n] of segments){
    const g=(end-start)/n,tilt=Math.atan2(top(start)-top(end),end-start);
    for(let j=0;j<n;j++){
      const z=start+(j+.5)*g,l=z>-2.35?.93:1.48;
      const c=new T.Color(0xa98155).multiplyScalar(r(.72,1.16));
      k.box(c,r(-.021,.021),top(z)-.071+r(-.006,.006),z,l*2+r(-.064,.064),.141,g-.008,rot(0,tilt,r(-.003,.003)),k.plank);
      for(const sign of [-1,1]){
        k.at('道钉',k.post,k.flat,0x302823,sign*l*.811,top(z)+.005,z,.018,.013,.018,undefined,false);
      }
    }
    for(const sign of [-1,1])k.box(0x4e3828,sign*(start>=-2.35?.72:1.21),.5*(top(start)+top(end))-.21,(start+end)/2,.161,.22,end-start+.05,rot(0,tilt));
  }
  for(const sign of [-1,1])for(let j=0;j<4;j++){
    const z=-2.54-j*2.52,x=sign*1.428, h=top(z)+r(.66,.81);
    k.at('埠头柱',k.post,k.flat,0x674832,x,h/2-.56,z,.118,h+1.12,.118);
    k.at('柱头',k.post,k.flat,0xb39976,x,h+.021,z,.13,.053,.13);
    for(let i=0;i<4;i++)k.at('缆箍',k.post,k.flat,i%2?0x957e58:0xb79a71,x,h-.164-i*.035,z,.133,.034,.133);
    if(j<3)k.snag([x,h-.211,z],[x,top(z-2.52)+.531,z-2.52],.31,.027,0xa68a5f);
    k.solid(x,-.7,z,.20,h+.7,.20);
  }
  for(const [sign,z] of [[-1,-2.51],[1,-7.57]]){
    const x=sign*(sign>0?1.954:1.43),h=top(z)+2.91;
    if(sign>0){
      k.beam([1.19,.19,z],[x+.12,.19,z],.096,0x634532);
      k.beam([1.19,-.471,z],[x,.19,z],.066,0x6e4b36);
    }
    k.beam([x,.11,z],[x,h+.20,z],.079,0x553721,true);
    k.beam([x-sign*.15,h,z],[x+sign*.83,h,z],.049,0x99653b);
    k.beam([x,h-.524,z],[x+sign*.427,h,z],.038,0x6c4a2a);
    k.beam([x+sign*.614,h,z],[x+sign*.614,h-.192,z],.014,0x2e2821);
    lantern(k,x+sign*.614,h-.535,z,1.14,true);
  }
  k.snag([-1.39,.7,-2.54],[-3.19,.15,-.82],.48,.029);
  k.snag([1.405,.72,-2.54],[1.24,.12,.14],.34,.031);
  // Dried cotton net slung over one side instead of filling both edges.
  for(let i=0;i<=10;i++){
    const t=i/10,x=-1.521-.04*sin(PI*t),z=-5.06-2.5*t;
    k.snag([x,top(z)+.51-.92*t*(1-t),z],[x-.11,-.19+.12*sin(i),z-.2],.045,.009,0x846b4e);
  }
  for(let j=0;j<5;j++)k.snag([-1.52-.02*j,.69-j*.18,-5.06],[-1.52-.02*j,.74-j*.18,-7.58],.24,.008,0x948467);
}
export function buildQuay(k:HarborKit){
  turnstones(k);
  dock(k);
  const ferry=boatyard(k);
  k.moored(-3.7,.65,true,()=>ferry(-3.7,0,.65,1,0,true));
  for(const [x,z,s,yaw] of [[-12.5,-6.35,.83,.058],[25.1,-3.18,.93,-.101],[44.5,10.64,.94,.22],[-43,28.5,.77,-.425],[69,72,1.13,.3],[-21,71.8,1.06,-.303]]){
    k.moored(x,z,false,()=>{
      ferry(x,.67*(s-1),z,s,yaw);
      k.at('泊火',k.paper,k.fire,paperGlow,x+.85,.88,z,.086,.129,.085,undefined,false);
    });
  }
  // One mast and one partly furled sail across the water. Low wherries stay
  // close to the camera so the arc of the distant stone bridge reads clearly.
  const rig=(u:number,t:number):XYZ=>[
    -.393 + u*(4.471-t*2.402)-t*1.725,
    1.874+t*5.114+u*(.228+t*.793),
    .448*sin(u*PI)*(.624+.376*cos(t*PI))+.0714*sin(t*PI*12)
  ];
  const sail=patch(8,18,rig);
  for(const [x,z,s,yaw] of [[-27.4,49.81,1.21,-.319],[69.82,48.17,1.04,.534],[-59.4,14.41,.94,-1.176]]){
    k.moored(x,z,false,()=>{
      const at=(a:XYZ):XYZ=>[x+s*(a[0]*cos(yaw)+a[2]*sin(yaw)),s*a[1],z+s*(-a[0]*sin(yaw)+a[2]*cos(yaw))];
      const rope=(a:XYZ,b:XYZ,r:number,c:number)=>k.beam(at(a),at(b),r*s,c,false,false);
      k.box(0x48372f,...at([0,-.33,0]),11.2*s,1.435*s,2.83*s,rot(yaw),k.flat,false);
      k.box(0x97754c,...at([0,.416,0]),11.41*s,.195*s,3.036*s,rot(yaw),k.flat,false);
      k.box(0x694537,...at([-3.611,1.054,0]),3.031*s,1.213*s,2.195*s,rot(yaw),k.flat,false);
      k.box(0x323237,...at([-3.615,1.725,0]),3.261*s,.262*s,2.39*s,rot(yaw),k.flat,false);
      for(const sign of [-1,1])for(let i=0;i<3;i++)k.box(0xb8976e,...at([-4.581+i*.94,1.19,sign*1.131]),.799*s,.484*s,.061*s,rot(yaw),k.flat,false);
      rope([0,.48,0],[0,8.76,0],.085,0x5b4338);
      k.at('晨帆',sail,k.cloth,x>0?0xc19770:0xbdab91,x,0,z,s,s,s,rot(yaw),false);
      for(let i=0;i<=6;i++)rope(rig(0,i/6),rig(1,i/6),.049,0x805f41);
      rope(rig(0,0),rig(0,1),.041,0x564338);rope(rig(1,0),rig(1,1),.041,0x564338);
      rope([0,8.49,0],[5.54,.44,0],.025,0x584439);
      rope([0,8.49,0],[-5.42,.44,0],.025,0x584439);
      rope(rig(.104,1),[0,8.48,0],.021,0x584439);
    });
  }
  const {cask,crate}=samples(k);
  crate(-2.07,EMBANKMENT,-11.14,1.08);crate(-3.242,EMBANKMENT,-11.14,.92);
  crate(-2.61,EMBANKMENT+.865,-11.14,.743);
  cask(-4.77,EMBANKMENT,-11.10,1.18);cask(-5.63,EMBANKMENT,-11.72,1,true);
  cask(8.53,EMBANKMENT,-11.13,.91,true);cask(9.18,EMBANKMENT,-11.39,.76,true);
  crate(12.36,EMBANKMENT,-11.24,.91);
}
