import * as T from 'three';
import {HarborKit,EMBANKMENT,FAR_Z,PI,sin,cos,min,max,pow,sqrt,abs,rot,patch,texture,type XYZ} from './HarborKit';
import {lantern} from './Quay';

function warehouses(k:HarborKit){
  const r=k.rand;
  // Four slopes of one lifted eave. Tile channels run down the roof, not along it.
  const rise=(u:number,v:number)=>pow(1-v,1.62)+.302*pow(abs(2*u-1),5)*pow(v,2.24);
  const slope=(u:number,v:number,side:number):XYZ=>{
    const a=(u-.5)*(.52+.48*v),b=v*.5;
    return [a,rise(u,v),b*side];
  };
  const tileInk=texture(640,240,c=>{
    c.fillStyle='#999e9f';c.fillRect(0,0,640,240);
    for(let j=0;j<8;j++)for(let i=0;i<32;i++){
      const x=i*20,y=j*30,g=c.createLinearGradient(x,y,x+20,y);
      g.addColorStop(0,'#383943');g.addColorStop(.39,'#b4b5b2');g.addColorStop(.72,'#ded6c5');g.addColorStop(1,'#706d69');
      c.globalAlpha=r(.7,.96);c.fillStyle=g;c.fillRect(x,y,20,31);
      c.fillStyle='rgba(22,19,17,.71)';c.fillRect(x,y+28,20,2);
    }
  });
  const tile=k.mat(tileInk,true),front=patch(12,5,(u,v)=>slope(u,v,1)),back=patch(12,5,(u,v)=>slope(u,v,-1));
  const end=patch(8,4,(u,v)=>[.26+.24*v,rise(u<=.5?2*u:2-2*u,v)+.216*pow(abs(u*2-1),4)*pow(v,2.24),(u-.5)*v]);
  const lit=new T.Color(1,.46,.142).multiplyScalar(1.41);
  const darkInk=0x393c42;
  function roof(x:number,y:number,z:number,w:number,h:number,d:number,detail=false){
    const shade=new T.Color(0x646678).multiplyScalar(r(.84,1.08));
    for(const side of [-1,1]){
      k.at('歇山瓦',side===1?front:back,tile,shade,x,y,z,w,h,d,undefined,detail);
      k.at('檐角',end,tile,shade,x,y,z,w,h,d,rot(side===1?0:PI),detail);
      if(detail){
        // Slightly thickened fly rafters, ridge ends, uplifted corner hips.
        const pos=(u:number,v:number):XYZ=>{
          const p=slope(u,v,side);
          return [x+p[0]*w,y+p[1]*h,z+p[2]*d];
        };
        for(let i=0;i<12;i++){
          const a=pos(i/12,1),b=pos((i+1)/12,1);
          k.beam(a,b,.074,0x292833);
          a[1]-=.109;b[1]-=.109;k.beam(a,b,.084,0x6e4830);
        }
        for(const edge of [0,1])for(let j=0;j<5;j++){
          const a=pos(edge,j/5),b=pos(edge,(j+1)/5);
          k.beam(a,b,.089,0x3c3b3e);
          if(j===4)k.beam(b,[b[0]+(edge*2-1)*.19,b[1]+.209,b[2]+side*.166],.074,0x414143,true);
        }
        for(let j=0;j<19;j++){
          const u=.16+.68*j/18;
          const [a,b,c]=pos(u,1);
          k.beam([a,b-.21,c],[a,b-.069,c-.83*side],.051,0x573727,false,false);
        }
      }
    }
    k.box(darkInk,x,y+h,z,w*.552,.126*h,.245,undefined,k.flat,detail);
    for(const s of [-1,1])k.beam([x+s*w*.263,y+h,z],[x+s*w*.312,y+h*1.198,z],h*.062,0x3b3941,true,detail);
    k.box(0x382928,x,y+.032,z,w*.842,.20,d*.808,undefined,k.flat,detail);
  }
  const chalk=[0xe2cba6,0xc1b99f,0xceb694,0xb5a68b,0xcabdae];
  const wood=[0x59382a,0x553930,0x644331,0x604435];
  function house(x:number,y:number,z:number,w:number,d:number,floors:number,detail=false,reverse=false){
    const facing=reverse?-1:1,f=facing*d*.505+z,tails=wood[Math.floor(r(0,4))],wall=chalk[Math.floor(r(0,5))];
    const height=floors*3.135;
    k.box(wall,x,y+height*.5,z,w,height,d,undefined,detail?k.stone:k.flat,detail);
    k.box(0x6b6661,x,y+.235,z,w+.14,.47,d+.12,undefined,k.flat,detail);
    if(detail)k.solid(x,y,z,w,height+.32,d);
    for(let j=0;j<floors;j++){
      const a=y+j*3.135;
      k.box(tails,x,a+2.91,f,w+.25,.246,.286,undefined,k.flat,detail);
      k.box(tails,x,a+.687,f,w+.165,.14,.221,undefined,k.flat,detail);
      if(j>0&&detail){
        k.box(0x47362b,x,a,f,w+.286,.168,1.83);
        for(const level of [.26,.868])k.box(tails,x,a+level,f+facing*.83,w+.28,.095,.092);
        for(let i=0;i<=22;i++)k.box(tails,x-w*.5+w*i/22,a+.49,f+facing*.83,.062,.862,.064);
      }
      if(detail){
        for(const sign of [-1,1]){
          k.box(tails,x+sign*w*.5,a+1.58,z,.174,3.15,d*.104);
          k.box(tails,x+sign*w*.5,a+2.84,z,.211,.187,d);
          k.box(tails,x+sign*w*.5,a+1.51,z-d*.482,.19,3.02,.24);
        }
      }
      const bays=max(2,Math.round(w/2.61)),b=w/bays;
      for(let i=0;i<=bays;i++){
        const sx=x-w/2+i*b;
        k.box(tails,sx,a+1.525,f,.147,3.05,.228,undefined,k.flat,detail);
        if(detail){
          k.box(0x6b4931,sx,a+2.754,f+.132,.34,.226,.449);
          k.box(0x866044,sx,a+2.963,f+.201,.527,.118,.67);
        }
        if(i===bays)break;
        const u=sx+b*.5,windowWidth=b*.79;
        const door=!j&&i===Math.floor(bays*.5);
        const on=!door&&r()<.26;
        if(door&&detail){
          k.box(0x412d24,u,a+1.23,f+.054,windowWidth,2.49,.112,undefined,k.plank);
          for(let n=0;n<8;n++)k.box(n%2?0x7f563a:0x664533,u+windowWidth*(-.435+n*.125),a+1.246,f+.15,windowWidth*.117,2.454,.081,undefined,k.plank);
          for(const level of [.33,1.986])k.box(0x543526,u,a+level,f+.202,windowWidth,.119,.044);
          for(const sign of [-1,1])k.at('门钉',k.paper,k.flat,0xb28941,u+sign*.119,a+1.15,f+.204,.045,.045,.036);
        }else{
          k.box(on?lit:detail?0x75573c:0x493e39,u,a+1.72,f+facing*.065,windowWidth,1.64,.066,undefined,on?k.lattice:k.flat,false);
          if(detail){
            if(on&&abs(x)<15)k.glow(u,a+1.72,f+.377,.996);
            for(let n=0;n<=9;n++)k.box(tails,u+windowWidth*(n/9-.5),a+1.72,f+.132,n%3===0?.07:.029,1.68,.059);
            for(const dy of [.89,1.15,2.31,2.54])k.box(tails,u,a+dy,f+.138,windowWidth,.059,.069);
          }else for(const sign of [-1,1])k.box(tails,u+sign*windowWidth*.18,a+1.72,f+facing*.114,.063,1.67,.056,undefined,k.flat,false);
        }
      }
    }
    roof(x,y+height,z,w+1.997,1.56,d+2.18,detail);
    if(detail&&(abs(x)<8||r()<.78)) {
      const sx=x-w/2+min(1.14,w*.159);
      k.beam([sx,y+2.80,f],[sx,y+2.80,f+.847],.035,tails);
      lantern(k,sx,y+2.391,f+.702,.83);
    }
  }
  function tower(x:number,y:number,z:number,width:number,stories:number,detailed=false){
    const base=width*.651;
    k.box(0x87817b,x,y+base*.288,z,width*.84,base*.58,width*.77,undefined,k.flat,detailed);
    let h=y+base*.58;
    for(let j=0;j<stories;j++){
      const w=width*pow(.854,j),dy=w*(j===0?.311:.237);
      k.box(0x89513a,x,h+dy*.5,z,w*.611,dy,w*.523,undefined,k.flat,detailed);
      for(const s of [-1,1]){
        k.box(0x322f32,x,h+dy*.595,z+s*w*.265,w*.546,dy*.55,.114,undefined,k.flat,false);
        for(let i=-2;i<=2;i++){
          k.box(0x83503a,x+i*w*.117,h+dy*.5,z+s*w*.273,w*.029,dy,.144,undefined,k.flat,detailed);
          if(i!==2&&r()<.47)k.box(lit,x+(i+.5)*w*.117,h+dy*.63,z+s*w*.274+s*.115,w*.029,dy*.32,.064,undefined,k.fire,false);
        }
      }
      roof(x,h+dy,z,w,w*.203,w*.839,detailed&&j<2);
      h+=dy+w*.106;
    }
    k.beam([x,h,z],[x,h+width*.298,z],width*.015,0x433a30,true,false);
    k.at('攒尖',k.paper,k.flat,0xb59c53,x,h+width*.254,z,width*.034,width*.055,width*.034,undefined,false);
  }
  // Low, closed storehouses at the near bend, a gap onto a narrow stone lane.
  for(const [x,z,w,d,n] of [[-20,-20.3,8.67,7,1],[-11.88,-20.36,7.63,7.4,2],[-5.15,-20.8,5.55,6.8,1],[7.16,-20.56,8.93,7.44,2],[16.4,-21.29,9.03,7.32,1],[25.82,-20.05,9.32,6.78,2],[37.59,-21.77,8.58,7.08,1]])
    house(x,EMBANKMENT,z,w,d,n,true);
  for(let i=-3;i<=3;i++)if(i!==0)house(i*9,.535,-29.69,8.9,7.81,i%2?2:1);
  for(const sign of [-1,1]){
    const x=sign*2.57;
    k.box(0x796e5e,x,EMBANKMENT+.38,-26.54,.71,.76,.75);
    k.at('巷口立柱',k.post,k.flat,0x783d29,x,2.84,-26.54,.146,4.341,.146);
    k.box(0x95472a,x,4.477,-26.54,.733,.29,.806);
    lantern(k,x*.804,3.464,-26.13,.972);
    k.solid(x,EMBANKMENT,-26.54,.608,4.53,.692);
  }
  k.box(0x6a4032,0,4.255,-26.542,6.214,.403,.516);
  roof(0,4.73,-26.54,7.6,1.328,2.74,true);
  tower(-1.4,.512,-56.7,12.61,4,false);
  tower(92.4,.23,-61.8,21.96,5,false);
  tower(37.71,.54,103.56,18.27,6,false);
  tower(-47.28,.8,125.63,13.73,4);
  tower(115.8,1,73.4,12.33,5);
  for(let row=0;row<3;row++){
    const reverse=row===0,offset=reverse?FAR_Z+5.69:row===1?FAR_Z+20.1:-44.6;
    for(let x=-134;x<155;){
      const w=r(6,13),z=r(-1.04,1.04)+offset;
      if((row!==2||abs(x)>7)&&!(row===0&&abs(x-85)<9))house(x,.32,z,w,r(5.7,8.41),Math.floor(r(1,3.56)),false,reverse);
      x+=w+r(.1,2.3);
    }
  }
  for(const sign of [-1,1])for(let x=52;x<129;x+=10.42)house(sign*x,.43,-20,9.96,7.04,Math.floor(r(1,3.59)));
  k.box(0x817873,0,-1.096,FAR_Z+17,442,2.877,34,undefined,k.flat,false);
  for(let x=-138;x<131;x+=9.6){
    k.at('临河栓缆',k.post,k.flat,0x644833,x-.541,.365,FAR_Z-2.21,.124,2.211,.124,undefined,false);
    k.box(0x715338,x,.242,FAR_Z-1.313,1.33,.18,2.764,undefined,k.flat,false);
  }
}

function bridge(k:HarborKit){
  const x=83.2,z0=37.5;
  // One uninterrupted hump running over five water gates. No flat steps from
  // arch to arch: side walls, deck, coping stones and balusters share a profile.
  const top=(z:number)=>.66+9.44*pow(max(0,cos((z-z0)*PI/103.2)),1.18);
  const spans=[[-12,1.9],[1.9,20.2],[20.2,54.8],[54.8,73.1],[73.1,87]];
  for(const [start,end] of spans){
    const center=.5*(start+end),w=end-start;
    const span=(t:number)=>start+t*w;
    const arch=(z:number)=>{
      const n=2*(z-center)/w;
      return -.736+(top(center)-.76)*sqrt(max(0,1-n*n));
    };
    const face=patch(36,1,(a,b)=>{
      const z=span(a);
      return [0,b*top(z)+(1-b)*arch(z),z];
    });
    const vault=patch(36,1,(a,b)=>[(b-.5)*5.8,arch(span(a)),span(a)]);
    k.at('桥洞',vault,k.cloth,0x4c4c55,x,0,0,1,1,1,undefined,false);
    for(const sign of [-1,1]){
      k.at('石拱',face,k.cloth,0x988977,x+sign*2.9,0,0,1,1,1,undefined,false);
      for(let j=0;j<24;j++){
        const a=span(j/24),b=span((j+1)/24);
        k.beam([x+sign*2.958,arch(a),a],[x+sign*2.958,arch(b),b],.339,0x635f58,false,false);
      }
    }
    for(let j=0;j<12;j++){
      const a=span(j/12),b=span((j+1)/12),y=(top(a)+top(b))*.5;
      const angle=Math.atan2(top(a)-top(b),b-a);
      k.box(0x978879,x,y-.131,(a+b)/2,6.18,.357,(b-a)/cos(angle)+.035,rot(0,angle),k.flat,false);
      for(const sign of [-1,1]){
        const u=x+2.827*sign;
        k.box(0x9b897d,u,top(a)+.613,a,.261,1.15,.241,undefined,k.flat,false);
        for(const h of [.29,1.02])k.beam([u,top(a)+h,a],[u,top(b)+h,b],.103,0x7e7168,false,false);
      }
    }
    const h=top(start);
    k.box(0x746d64,x,h*.5-.106,start,6.448,h+.434,1.58,undefined,k.flat,false);
    for(const sign of [-1,1]){
      k.at('分水尖',k.taper,k.flat,0x756858,x+sign*3.149,h*.4-.819,start,1.32,h*.76+1.58,1.15,undefined,false);
      k.box(0x967c64,x+sign*2.878,h+.841,start,.367,1.682,.367,undefined,k.flat,false);
      if(start>0){
        const i=x+sign*2.87;
        k.beam([i,h+1.29,start],[i,h+3.727,start],.105,0x462c20,false,false);
        k.beam([i,h+3.53,start-.19],[i,h+3.53,start+.96],.083,0x583419,false,false);
        k.at('桥上孤灯',k.paper,k.fire,new T.Color(1.4,.439,.077),i,h+3.08,start+.714,.211,.33,.211,undefined,false);
      }
    }
  }
}

function willows(k:HarborKit){
  const rand=k.rand;
  // Long tapered straps cut from hand-drawn sprays of leaves.
  const leaves=texture(112,336,c=>{
    for(let i=0;i<7;i++){
      const root=rand(17,96),a=rand(-31,31),length=rand(173,328);
      c.strokeStyle='#697553';c.lineWidth=1.32;c.beginPath();c.moveTo(root,0);c.quadraticCurveTo(root+a*.719,length*.317,root+a,length);c.stroke();
      for(let j=0;j<26;j++){
        const v=j/26,x=root+a*(1.43*v-.43*v*v),y=length*v;
        const s=j%2?1:-1,w=rand(6,17),h=rand(9,36);
        c.fillStyle=['#6f9b81','#749978','#aac878','#608e7d','#92a959'][Math.floor(rand(0,5))];
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+w*s,y+h*.282,x+w*.813*s,y+h);c.quadraticCurveTo(x+w*.23*s,y+h*.48,x,y);c.fill();
      }
    }
  });
  const mat=k.mat(leaves,true);mat.alphaTest=.42;
  const prev=mat.onBeforeCompile;
  mat.onBeforeCompile=(s,r)=>{
    prev.call(mat,s,r);
    s.uniforms.gust=k.time;
    s.vertexShader='uniform float gust;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float seed=instanceMatrix[3].z+instanceMatrix[3].x*.732;
      transformed.x+=pow(1.-uv.y,1.62)*(.24*sin(gust*.89+seed)+.115*sin(gust*1.89-uv.y*3.+seed));
    `);
  };
  const strap=patch(2,6,(a,b)=>[(a-.5)*(1-.68*b),-b,b*b*.207-.107*b]);
  for(const [x,z,h] of [[-7.87,-11.88,6.19],[10.3,-11.62,5.21],[-23.82,-12.25,7.12],[32.01,-11.61,6.89],[-15.92,86.8,7.92],[64.74,86.21,8.71],[-2.98,86.13,7.19],[29.4,86.53,6.85],[77.89,-12.17,6.96],[-42.1,-11.78,5.88]]){
    const close=z<0&&abs(x)<35,b=close?EMBANKMENT:.21;
    const axis:XYZ=[x+rand(-.47,.478),b+h*.41,z+.49];
    const knee:XYZ=[x-.276,b+h*.211,z+.241];
    k.beam([x,b-.25,z],knee,.333,0x574a38,true,close);
    k.beam(knee,axis,.208,0x503e2e,true,close);
    for(let m=0;m<5;m++){
      const a=m*PI*.4;
      k.beam([x-.091,b+.319,z+.066],[x+.59*sin(a),b+.022,z+.453*cos(a)],.12,0x524132,true,close);
    }
    if(close)k.solid(x,b,z,.448,h*.526,.444);
    for(let j=0;j<8;j++){
      const a=PI*j/4+.319,dx=cos(a),dz=sin(a),size=h*rand(.28,.597);
      const split:XYZ=[axis[0]+dx*size*.492,b+h*rand(.602,.797),axis[2]+dz*size*.503];
      const shoulder:XYZ=[axis[0]*.51+split[0]*.49,axis[1]*.36+split[1]*.64,axis[2]*.51+split[2]*.49];
      k.beam(axis,shoulder,.126,0x493d35,true,close);
      k.beam(shoulder,split,.083,0x503e2d,true,close);
      if(close)for(let m=0;m<3;m++){
        const u=shoulder[0]+dx*.321,v=split[1]+.622+.219*m,w=shoulder[2]+dz*.311;
        k.at('柳冠',strap,mat,0xbdd8a4,u,v,w,1.193,1.93,.76,rot(a+m*1.61,-.21,.08),false);
      }
      for(let n=0;n<3;n++){
        const end:XYZ=[split[0]+dx*size*.53+rand(-.71,.71),split[1]+rand(.038,1.57),split[2]+dz*size*.52+rand(-.5,.5)];
        k.beam(split,end,.061,0x554b38,true,close);
        for(let m=0;m<(close?5:3);m++){
          const s=rand(.33,1.124),u=split[0]*(1-s)+end[0]*s,v=split[1]*(1-s)+end[1]*s,w=split[2]*(1-s)+end[2]*s;
          k.at('垂柳',strap,mat,new T.Color(0xe3f1ca).multiplyScalar(rand(.68,1.18)),u,v+.09,w,rand(.59,1.42),rand(.9,1.8)+s*h*.281,rand(.81,1.34),rot(a+rand(-1.78,1.31),rand(-.285,.204),rand(-.31,.24)),false);
        }
      }
    }
  }
  const reed=patch(2,3,(u,v)=>[(u-.5)*(.18+.83*v),1-v,pow(1-v,2)*.44]);
  for(const [x,z] of [[-6.3,-9.41],[10.33,-9.22],[18.65,-9.47],[-26.8,-8.97],[-16.71,-9.49],[3.64,-9.85]]){
    for(let j=0;j<57;j++){
      const u=x+rand(-1.196,1.196),v=z+rand(-.41,.447),h=rand(.45,1.336);
      k.at('岸苇',reed,k.cloth,j%4===2?0xbb963e:0x677b3b,u,-.799,v,rand(.047,.082),h,.659,rot(rand(0,2*PI),rand(-.31,.31)),false);
      if(j%7===0){
        k.beam([u,-.788,v],[u+.136,h-.437,v],.014,0x8d7846,false,false);
        k.at('芦苇穗',k.paper,k.flat,0xefd492,u+.137,h-.389,v,.03,.119,.031,rot(0,0,-.122),false);
      }
    }
  }
}

export function banks(k:HarborKit){
  warehouses(k);bridge(k);willows(k);
}
