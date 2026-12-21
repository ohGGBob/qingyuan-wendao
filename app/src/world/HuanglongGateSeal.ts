import type {Point,StoneBatch} from './HuanglongGeometry';

// Unlike the main hall's wheel, the gate is a stop on the brink of the
// ramp (the first sloping cell begins at z=-3). Keep the stone lip level.
export const gateSeal={z:0,lip:3} as const;
const {cos,sin,PI}=Math;
const slate=0x29434b,edge=0x162f36,brass=0xb78f51,gold=0xe2b975,jade=0x43817a;
const tau=2*PI;

// One unbroken jade filament just INSIDE the interaction radius (2.03 m).
// Both approaches see the same mark; no screen arrows or extra draw passes.
export function inlayGate(stone:StoneBatch,light:StoneBatch,low:boolean){
 const {z,lip}=gateSeal,n=low?40:52;
 const p=(r:number,a:number,y:number):Point=>[r*cos(a),y,z+r*sin(a)];
 const q=(x:number,d:number,y:number):Point=>[x,y,z+d];
 const ring=(radius:number,width:number,color:number,y:number)=>
  stone.ring(0,y,z,radius,width,color,n);
 ring(lip-.27,.265,slate,24.029);
 ring(lip-.213,.032,brass,24.033);
 ring(lip-.071,.037,gold,24.033);
 ring(1.797,.329,edge,24.031);
 ring(1.846,.034,brass,24.035);
 ring(2.047,.029,brass,24.035);
 light.ring(0,24.039,z,1.924,.075,0xa1ecd5,n);

 // Broad dark breaks keep the outer band from reading as a second target.
 for(let j=0;j<8;j++){
  const a=j*PI/4,f=(r:number,t:number)=>p(r,a+t,24.033);
  stone.ring(0,24.031,z,2.394,.048,slate,4,a+.17,a+.615);
  stone.ring(0,24.032,z,2.52,.022,brass,4,a+.20,a+.586);
  stone.quad(f(2.18,0),f(2.45,-.109),f(2.69,0),f(2.45,.109),brass,.8,1.03);
  const m=(r:number,t:number)=>p(r,a+t,24.037);
  stone.quad(m(2.25,0),m(2.45,-.073),m(2.62,0),m(2.45,.073),jade);
  const tip=(r:number,t:number)=>p(r,a+t,24.042);
  light.tri(tip(2.33,0),tip(2.5,-.027),tip(2.5,.027),0xe8bb6d);
 }
 // A cut-stone mountain and low cloud in place of the repeated hall rosette.
 for(let i=0;i<n;i++){
  const a=tau*i/n,b=tau*(i+1)/n;
  stone.tri(q(0,0,24.028),p(1.64,a,24.028),p(1.64,b,24.028),slate,.86,.97,.97);
 }
 ring(1.605,.039,brass,24.032);
 const peaks=[[-1.33,.34],[-.73,-.51],[-.53,-.28],[-.06,-1.08],
   [.33,-.39],[.56,-.65],[1.26,.34]] as const;
 for(let i=0;i<peaks.length-1;i++){
  const [x,u]=peaks[i],[t,v]=peaks[i+1];
  const a=q(x,u,24.034),b=q(t,v,24.034);
  stone.tri(a,b,q((x+t)*.5,.48,24.034),i%2?0x385554:jade,1.02,.95,.71);
  stone.quad(q(x,u,24.038),q(t,v,24.038),q(t,v+.074,24.038),q(x,u+.074,24.038),gold);
 }
 for(const [x,w,d] of [[0,1.33,.58],[-.11,.87,.84],[.09,.39,1.06]]){
  stone.quad(q(x-w,d,24.033),q(x-.06,d-.055,24.033),q(x+w,d,24.033),q(x+.06,d+.055,24.033),brass);
 }
}
