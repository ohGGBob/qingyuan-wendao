import * as T from 'three';
import {HarborKit,EMBANKMENT,patch,rot,seedGenerator,type XYZ} from './HarborKit';

/** Two small temporary bamboo shelters, each off the existing boarding → lane
 * corridor. Exact footprints, bundles and count of background workers are
 * game art; the two shelters and shabby cargo scraps are in Ch. 101. */
export function porterSheds(k:HarborKit){
 const rng=seedGenerator(571901),H=EMBANKMENT;
 const bamboo=0x8d744a,weather=0x655a3e,mats=[0x9c8a58,0x8c794c,0x9e9064,0x877b59,0x72684a];
 const usedSack=new T.CapsuleGeometry(.25,.44,3,9);
 const a=usedSack.getAttribute('position');
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),y=a.getY(i),z=a.getZ(i),r=1+.11*Math.sin(x*19+y*7)*Math.cos(z*13-y*6);
  a.setXYZ(i,x*r,y+.037*Math.sin(20*x+2*y),z*r);
 }
 usedSack.computeVertexNormals();
 const basket=new T.LatheGeometry([new T.Vector2(.19,0),new T.Vector2(.21,.025),new T.Vector2(.269,.24),
   new T.Vector2(.269,.255),new T.Vector2(.235,.248),new T.Vector2(.184,.023)],12);
 const hoop=new T.TorusGeometry(.265,.015,5,14);
 const roof=patch(9,5,(u,v)=>[(u-.5),-.024*Math.sin(Math.PI*u)+.063*Math.sin(v*2.2)-.29*v,(v-.5)]);
 for(const [g,x,z,yaw,w,d] of [[0,-4.80,-13.96,-.045,3.15,2.28],[1,5.68,-14.61,.11,3.56,2.50]] as const){
  const cy=Math.cos(yaw),sy=Math.sin(yaw);
  const local=(dx:number,h:number,dz:number):XYZ=>[x+cy*dx+sy*dz,H+h,z-sy*dx+cy*dz];
  const bambooPole=(a:XYZ,b:XYZ,r:number,col:number)=>k.beam(local(...a),local(...b),r,col,false,false);
  for(const xSign of [-1,1])for(const zSign of [-1,1]){
   const xx=xSign*(w/2-.24),zz=zSign*(d/2-.24),hh=2.07-.19*zSign;
   bambooPole([xx,0,zz],[xx+.055*xSign,hh,zz],.048,bamboo);
   for(let i=1;i<6;i++){
    const node=local(xx+.055*xSign*i/6,i*hh/6,zz);
    k.at('竹节',k.post,k.flat,weather,...node,.052,.017,.052,undefined,false);
   }
   for(let i=0;i<3;i++){
    const band=local(xx+.045*xSign,hh-.054-.055*i,zz);
    k.at('麻绳缚竹',k.post,k.flat,0x534536,...band,.058,.021,.058,undefined,false);
   }
   const back=local(xx,.12,zz);
   k.at('旧砖垫脚',k.block,k.stone,0x867e73,...back,.22,.16,.21,rot(yaw),false);
  }
  for(const zSign of [-1,1]){
   const zz=zSign*(d/2-.21),hh=2.07-.19*zSign;
   bambooPole([-w/2,hh,zz],[w/2,hh+.04,zz],.054,bamboo);
   // No enclosing storefront wall; from the lane the sheds read as two
   // low shelters, not two polished shrines or a continuous arcade.
   bambooPole([w*.43,hh-.04,zz],[w*.353,hh-.49,zz],.033,weather);
   bambooPole([-w*.43,hh-.04,zz],[-w*.353,hh-.49,zz],.033,weather);
  }
  for(let i=0;i<9;i++){
   const xx=(i-4)*(w+.23)/9;
   bambooPole([xx,2.37,-d/2-.24],[xx+rng(-.07,.07),1.85,d/2+.25],.035,bamboo);
  }
  for(let i=0;i<8;i++){
   const xx=(i-3.5)*(w+.28)/8,drift=rng(-.055,.052);
   k.at(g?'铁拳会脚夫竹棚':'四平帮脚夫竹棚',roof,k.cloth,mats[(i*3+g)%mats.length],
    ...local(xx,2.236+drift,g?.045:-.02),(w+.22)/8*.95,1.51,d+.48+rng(-.09,.11),rot(yaw),true);
  }
  for(let i=0;i<27;i++){
   const xx=(i-13)*(w+.29)/27,zz=d/2+.19+rng(-.04,.08);
   bambooPole([xx,1.901+rng(-.03,.024),zz-.12],[xx+.071,1.78+rng(-.055,.04),zz+.04],.012,mats[i%mats.length]);
  }
  // Purely dressed peripheral props: leave the world floor and all old
  // bookmark collision volumes byte-for-byte equivalent to the shipped map.
  for(let i=0;i<4;i++){
   const sign=g?1:-1, xx=sign*(w*.26+.43*i),zz=.43-.35*i;
   const q=rot(yaw+sign*(.51+i*.72),.11*i,.105*(i+1));
   const tilt=local(xx,.055,zz);
   k.at('破竹筐',basket,k.flat,i%2?0x887350:0x776544,...tilt,.94+i*.075,.91,1-i*.05,q,false);
   k.at('散开的筐口',hoop,k.flat,0xa28a59,...local(xx,.298,zz),1,1,1,rot(yaw+sign*.14,1.51,.041),false);
   k.at('揉皱的麻袋',usedSack,k.cloth,i%2?0x938572:0xa28a6d,
    ...local(xx+sign*.28,.13,zz+.15),1.15,.85-i*.07,.67,rot(yaw+.29*i,.37,1.40),false);
   const debris=local(xx+.18*i,.05,zz-.34);
   k.box(0x73664f,...debris,.57,.075,.123,rot(yaw+.31*i,.10),k.plank,false);
  }
 }
 // The foremen stand on the far side of this broken stack, out of view
 // of the boarding point. The quay and camera lane never gain a collider.
 for(let i=0;i<5;i++){
  const x=-3.34+(.58-.19*i)*Math.cos(i*2.07),z=-14.67+.37*Math.sin(i*2.12),y=H+.05+Math.max(0,i-2)*.17;
  k.at('摊棚旁的残筐',basket,k.flat,i%2?0x846f49:0x776446,x,y,z,1.22,1.25,.94,rot(.33*i,.09*i,.18*i),false);
  k.at('叠破袋',usedSack,k.cloth,i%2?0x988175:0xaa9270,x+.26,y+.08,z-.07,.97,.68,.64,rot(.36*i,.31,1.44),false);
 }
}
