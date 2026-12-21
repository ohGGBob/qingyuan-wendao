import * as T from 'three';
type Counter={stage:string;page:number;elapsed:number};
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const {smootherstep:s}=T.MathUtils;
export const twinRoots=[v(1.69,24.38,-22.86),v(5.91,24.42,-22.79)] as const;
export function twinView(q:Counter,aspect:number,reduced:boolean,beast:T.Vector3,crown:T.Vector3){
 const a=Number.isFinite(aspect)?Math.max(.30,aspect):1.6,n=1-s(a,.48,1.40);
 const {stage,page,elapsed:t}=q,u=reduced?0:s(t,.18,1.48);
 const shot=(label:string,eye:T.Vector3,focus:T.Vector3,fov:number,min=.42)=>({
  eye,focus,fov:360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,min/a)),
  shot:'huanglong-twins-'+label,allowReduced:true,blend:1
 });
 if(stage==='siegeDrive'){
  if(page===0)return shot('ring-flight',v(10.40+1.25*n,54.91+.77*n,-55.25+2.53*n),
   v(3.52,50.53-.39*(1-n),-63.34),47+30*n+3.2*(1-n),.54);
  if(page===1){
   const p=Number.isFinite(beast.x+beast.y+beast.z)?beast:v(3.8,21,-29.05);
   if(p.z<-49)return shot('cloud-current',p.clone().add(v(11.2+1.6*n,8.9+1.8*n,17.4+2.2*n)),
    p.clone().add(v(0,2.75,2.1)),54+28*n,.55);
   if(p.z<-34.8){
    // Track the descent with the intended green veil instead of cropping
    // the head away on the first beat of the fixed horizontal take.
    const f=s(p.z,-49,-34.8);
    return shot('covered-run',v(19.2+3.18*n,37.2+8.97*(1-f),-26.86+1.25*n-2.29*(1-f)),
     v(3.85,Math.max(23.8,p.y+1.94+.29*(1-f)),p.z+2.16-.76*f),55+23*n,.48);
   }
   return shot('arriving-hole',v(10.4+1.77*n,29.32+1.5*n,-22.4+2.32*n),v(3.80,22.70-.21*(1-n),-30.74),44+27*n+2.1*(1-n),.49);
  }
  return shot('files',v(7.94+2.18*n,31.62+1.36*n,-27.26+2.28*n),v(3.92,22.15,-30.76),57+23*n,.46);
 }
 if(stage==='twinRole')return shot('the-siblings',v(-.68-1.5*n,27.44+.65*n,-27.8-.54*n),
  v(3.73,25.25,-22.95),46+30*n,.56);
 if(stage==='twinFlight')return shot('lead-pair',v(3.80+.37*u,29.66+.94*n,-18.52+1.23*n),
  v(3.80,25.16-.39*(1-n),-27.41),52+30*n+3.25*(1-n),.54);
 const at=Number.isFinite(crown.x+crown.y+crown.z)?crown:v(3.8,25.98,-27.71);
 return shot('strike',at.clone().add(v(-4.58-1.16*n,3.34+.52*n,5.72+1.45*n)),
  at.clone().add(v(.06,-1.48-.27*(1-n),.32)),45+33*n+5.2*(1-n),.55);
}
