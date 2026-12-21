import * as T from 'three';
import type {CanonAction,TrainingMode} from '../story/CanonRules';
export type CanonPlace={id:CanonAction;name:string;actor:string;x:number;z:number;y?:number;route?:TrainingMode};
export const canonSpawn=new T.Vector3(-151,26,690);
export const canonPlaces:CanonPlace[]=[
 {id:'leave',name:'山边小村',actor:'韩父',x:-151,z:683},
 {id:'town',name:'青牛镇',actor:'韩三叔',x:-84,z:654},
 {id:'trial',name:'炼骨崖 · 山脚',actor:'七玄门弟子',x:-12,z:624},
 {id:'trialResult',name:'炼骨崖 · 崖上',actor:'七玄门弟子',x:-1,z:591},
 {id:'teach',name:'神手谷 · 药堂',actor:'墨大夫',x:45,z:561},
 {id:'train',name:'神手谷 · 练功石坪',actor:'石坪',x:37,z:548,route:'stone'},
 {id:'train',name:'神手谷 · 药圃静处',actor:'药圃',x:57,z:567,route:'garden'},
 {id:'exam',name:'神手谷 · 药堂',actor:'墨大夫',x:45,z:561},
 {id:'iron',name:'神手谷 · 谷中石坪',actor:'张铁',x:38,z:549},
 {id:'bottle',name:'神手谷 · 谷口小径',actor:'泥土里的东西',x:29,z:575},
 {id:'night',name:'神手谷 · 弟子房',actor:'屋内窗边',x:54,z:554},
 {id:'drop',name:'神手谷 · 弟子房',actor:'窗边的小瓶',x:54,z:554},
];
export const canonTrail=[[-151,690],[-145,679],[-119,670],[-85,657],[-57,649],[-29,634],[-12,624],[-1,591],[18,573],[32,571],[45,561],[54,554]] as const;
import {Atelier,PI,max,min,abs,sin,cos,hypot,rot,type GeometryOps,type XYZ} from './CanonAtelier';
import {raiseHouses} from './CanonHouses';
import {plantValley} from './CanonGrove';
import {fracturedBanks,looseShale,uplift} from './CanonEscarpments';
import {cutStones} from './CanonRoad';
import {lightWind} from './CanonWind';
import {addCanonGroundDetails} from './CanonGroundDressing';

const heights=[26,26,25.5,24.5,27,29,31,48,42,37,37,37];
const mainTrail=canonTrail.slice(1).map(([bx,bz],k)=>{
  const [ax,az]=canonTrail[k],dx=bx-ax,dz=bz-az;
  return {ax,az,dx,dz,k,inv:1/(dx*dx+dz*dz)};
});
const smooth=T.MathUtils.smoothstep, mix=T.MathUtils.lerp;
const marks:[[number,number,number,number],...[number,number,number,number][]]=[
  [-190,546,38,11],[-148,521,32,12],[-110,537,34,19],[-52,574,28,17],
  [-21,580,20,11],[88,518,37,21],[15,646,24,8],[46,636,44,23],
  [-127,728,31,12],[-196,695,31,10],[-229,553,38,-9]
];
/** A sight line down the northern valley replaces the previous 180 m rock
 * directly behind the village. Within the path the same heights and nodes
 * are authoritative for both walking and rendering. */
export function canonTerrain(x:number,z:number,original:number){
 let d2=Infinity,y=0;
 if(x < -465 || x>358 || z<240 || z>1005)return {height:original,path:Infinity};
 for(const {ax,az,dx,dz,k,inv} of mainTrail){
   const rx=x-ax,rz=z-az,t=max(0,min(1,(rx*dx+rz*dz)*inv));
   const q=(rx-dx*t)**2+(rz-dz*t)**2;
   if(q<d2){d2=q;y=mix(heights[k],heights[k+1],t)}
 }
 const d=Math.sqrt(d2);
 if(d<12)return {height:y,path:d};
 if(d>292)return {height:original,path:d};
 // Suppress sharp Voronoi breaks between the foothills and the high trail.
 const plateau=smooth(x,-99,21);
 const b=26+plateau*(11.15+4.4*(1-smooth(z,555,621)));
 const edge=smooth(d,12,37);
 let folds=1.2*sin(.095*x+.041*z)+1.8*cos(.088*z-.029*x)+1.28*sin(.089*z+.093*x);
 for(const [u,v,r,h] of marks){
   const t=((x-u)**2+(z-v)**2)/(r*r);
   if(t<1)folds+=h*(1-t)*(1-t);
 }
 const shoulder=mix(y,b+folds,edge);
 const wild=smooth(d,51,296);
 // Keep the distant silhouettes uneven, leaving a notch for late afternoon light.
 const sunGap=1-smooth(abs(x+151+.322*(685-z)),12,106);
 const ridge=mix(.16,.04,sunGap)*(original-b);
 const damped=b+max(-12,ridge)+folds+max(0,d-90)*.027;
 const relief=mix(shoulder,damped,smooth(d,21,85));
 const fade=smooth(d,126,292)*(1-sunGap*.55*(1-smooth(d,245,292)));
 let h=mix(relief,original,fade*max(wild,.85));
 // Graded courtyards are part of the same heightfield as player footfalls.
 // A flat paving prop over an ungraded hillside would leave feet below it.
 if(x>2&&x<98&&z>516&&z<632){
   const court=(1-smooth(abs(x-24),13.2,21.8))*(1-smooth(abs(z-602),14.3,23.0));
   const clinic=(1-smooth(abs(x-53),26.2,42))*(1-smooth(abs(z-555),22.2,35.7));
   h=mix(h,44.53,court*smooth(d,12,16.0));
   h=mix(h,37,clinic*smooth(d,12,15.8));
 }
 return {height:uplift(x,z,d,h),path:d};
}
const lane=[[-151,693],[-151,683],...canonTrail.slice(1)] as const;
const training=[[14,582],[22,599],[-1,591]] as const;
const clinic=[[67,546],[59,548],[54,554],[45,561],[37,548],[38,549]] as const;
const plots=[[45,561],[57,567],[60,569],[67,546]] as const;
export type Trail=ReadonlyArray<readonly [number,number]>;
const walkways:Trail[]=[lane,training,clinic,plots];
export const pathDistance=(x:number,z:number)=>{
 let d=Infinity;
 for(const list of walkways)for(let i=1;i<list.length;i++){
   const [ax,az]=list[i-1],[bx,bz]=list[i],dx=bx-ax,dz=bz-az;
   const t=max(0,min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
   d=min(d,(x-ax-t*dx)**2+(z-az-t*dz)**2);
 }
 return Math.sqrt(d);
};

function buildWay(a:Atelier,trail:Trail,main:boolean,stone:ReturnType<typeof cutStones>,chip:ReturnType<typeof looseShale>){
 const {terrain,rnd}=a;
 const rubble=[0xfaf2dd,0xf3debc,0xe2dccb,0xe3c59e,0xe2d2bd];
 // Each slab's slope is measured on the terrain instead of leaving its
 // downhill corner in the air. Tall rock steps use a short retaining face.
 for(let i=1;i<trail.length;i++){
   const [x,z]=trail[i-1],[u,v]=trail[i],dx=u-x,dz=v-z;
   const dist=hypot(dx,dz),th=Math.atan2(dx,dz),cliff=main&&z===624;
   a.district=x<-119?'五里沟':x<-29?'青牛镇':'彩霞山';
   const pitch=cliff?.63:main?.66:.89;
   const steps=Math.ceil(dist/pitch);
   for(let j=0;j<steps;j++){
     const progress=(j+.5)/steps;
     const px=x+dx*progress,pz=z+dz*progress;
     const count=cliff?2:main?3:2;
     const tilt=cliff?0:-Math.atan2(terrain(px+dx*.38/dist,pz+dz*.38/dist)-terrain(px-dx*.38/dist,pz-dz*.38/dist),.76);
     const bend=.48*sin(px*.4+pz*.22)+.14*sin(px*1.7);
     for(let c=0;c<count;c++){
       if(!cliff&&rnd()<(!main?.46:x<-110?.22:.09))continue;
       const width=cliff?1.59:main?.678:.59;
       const offset=(c-(count-1)/2)*width+(cliff?0:bend+rnd(-.12,.12));
       const cx=px+dz*offset/dist,cz=pz-dx*offset/dist;
       const depth=cliff?.56:.12;
       const h=terrain(cx,cz)+rnd(.011,.034)+(cliff?.13:0);
       stone(rubble[Math.floor(rnd(0,rubble.length))],cx,h-depth*.5,cz,width*rnd(.81,1.04),depth,dist/steps*rnd(cliff?.97:.72,1.05),rot(th+rnd(-.13,.13)*(cliff?.25:1),tilt),87);
     }
     if(!cliff&&main)for(const s of [-1,1]){
       const offset=s*rnd(1.08,1.97)+bend,cx=px+dz*offset/dist,cz=pz-dx*offset/dist;
       const r=rnd(.036,.137);chip(cx,terrain(cx,cz),cz,r,j);
     }
   }
   if(cliff){
     for(const side of [-1,1]){
      let last:XYZ|undefined;
      for(let k=0;k<=12;k++){
        if(k===6){last=undefined;continue}
        const x0=x+dx*k/12+side*2.56,z0=z+dz*k/12-side*.84,y0=terrain(x0,z0);
        a.box(0x736044,x0,y0+.33,z0,.152,1.42,.152,rot(th));
        a.box(0xa79978,x0,y0+.079,z0,.276,.363,.276,rot(th));
        a.box(0x9a743d,x0,y0+.995,z0,.198,.097,.198,rot(th),false,78);
        const point:XYZ=[x0,y0+.87,z0];if(last)a.line(last,point,.056,0x785537);
        last=point;
      }
     }
   }
 }
}

export function buildCanonRegion(ops:GeometryOps,scene:T.Scene){
 const a=new Atelier(scene,ops),{terrain}=a;
 const {structures,flues,jar,lamp}=raiseHouses(a);
 const stone=cutStones(a,pathDistance),chip=looseShale(a);
 buildWay(a,lane,true,stone,chip);
 for(const way of walkways.slice(1))buildWay(a,way,false,stone,chip);
 // The old gate's western pier was right in the ascent path. Align the opening
 // to the climb, and carry the columns down to the actual side grade.
 for(const [x,z,w,h] of [[-6.31,607,13,7],[12.36,577.65,10.37,5.7]]){
   const y=terrain(x,z);
   ops.gate(x,y,z,w,h);
   for(const s of [-1,1]){
     const u=x+s*w*.367;
     const ground=terrain(u,z);
     if(ground<y)ops.slab(u,z,y+.03,w*.14,w*.14,y-ground+1,0x786d5d);
     lamp(x+s*w*.29,y+h*.82,z+.93, .56);
   }
 }
 // Stone seams at the rehearsal court, garden and high practice terrace.
 for(const [cx,cz,rows,cols] of [[37,548,5,5],[22,599,9,9]]){
   for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
     const x=cx+(i-(rows-1)/2)*1.32, z=cz+(j-(cols-1)/2)*1.32;
     const h=terrain(x,z);
     stone((i+j)%3===0?0xcecab9:0xe8e2d1,x,h-.151,z,1.307,.38,1.309,rot(0,-Math.atan2(terrain(x,z+.6)-terrain(x,z-.6),1.2),Math.atan2(terrain(x+.6,z)-terrain(x-.6,z),1.2)),92);
   }
 }
 for(const [x,z] of [[57,573],[59,573],[61,573],[63,573],[65,573]]){
    ops.slab(x,z,terrain(x,z)+.14,1.32,5.73,.31,x%4===1?0xa57446:0x815338);
    for(let j=0;j<11;j++)for(const s of [-1,1]){
      const p=z-2.57+.498*j;
      for(let t=0;t<4;t++)a.at('药草',a.ball,a.mat,t===2?0x84ad51:0x548a50,x+s*.234+.064*sin(t),terrain(x,z)+.267,p+.064*cos(t),.084,.23,.091,rot(j*4.6+t*1.58,.85),false,68);
    }
 }
 for(let k=0;k<=8;k++){
    const x=65.8,z=569.8+.78*k;
    a.box(0x715034,x,terrain(x,z)+.42,z,.08,1.12,.08,rot(0,0,.052*cos(k)));
 }
 for(const y of [.28,.71])a.line([65.8,terrain(65.8,569.7)+y,569.7],[65.8,terrain(65.8,576.37)+y,576.37],.036,0xaa864b);
 for(let j=0;j<4;j++)jar(47.35+j*.54,terrain(47.35+j*.54,556.6),556.6,.68-(j%2)*.18,j%2?0x845635:0x69866e);
 plantValley(a,structures,pathDistance,()=>addCanonGroundDetails(a,pathDistance,structures).covers);
 fracturedBanks(a,pathDistance,structures);
 lightWind(a,flues);
 a.finish();
}

