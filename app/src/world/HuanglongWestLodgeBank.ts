/** Dry, west-facing shoulder outside the guest lodge. The bent pine is an
 * asymmetrical landmark beside the quiet stair; its roots and fallen slate
 * sit below the rail and beyond all walking / cutscene marks. Static scenery,
 * deliberately not an interactable, obstacle, sign, or separate draw call. */
import {seeded,type Point,type StoneBatch} from './HuanglongGeometry';
type Height=(x:number,z:number)=>number;

export function westLodgeBank(b:StoneBatch,ground:Height,compact:boolean){
 const noise=seeded(72873),tau=Math.PI*2;
 function shelf(x:number,z:number,rx:number,rz:number,h:number,angle:number,n:number){
  const floor=ground(x,z),a=Math.cos(angle),s=Math.sin(angle);
  const channels:[Point,Point,Point][]=[];
  for(let j=0;j<n;j++){
   const phase=tau*j/n, k=.88+.18*noise(), u=rx*k*Math.cos(phase),v=rz*k*Math.sin(phase), dx=u*a+v*s,dz=-u*s+v*a;
   const ex=x+dx,ez=z+dz,gy=ground(ex,ez);
   channels.push([[ex,gy-.085,ez],[x+dx*.88,Math.max(gy+.055,floor+h*(.66+.12*noise())),z+dz*.88],
      [x+dx*.68,floor+h*(.94+.17*noise()),z+dz*.68]]);
  }
  const top:Point=[x-.19*rx,floor+h*1.04,z+.09*rz];
  for(let j=0;j<n;j++){
   const [lo,m,r]=channels[j],[lo2,m2,r2]=channels[(j+1)%n],k=.80+.17*noise();
   b.quad(lo,m,m2,lo2,0x5d645e,k,1.04);b.quad(m,r,r2,m2,0x838277,.79+.18*noise(),1.09);
   b.tri(r,top,r2,j%4===1?0x747b63:0x77806f,.85,1.10,.96);
  }
 }
 // Stones run along the fall line rather than forming a garden wall.
 for(const [x,z,rx,rz,h,a] of [[-25.8,29.76,1.51,.85,.59,.44],[-24.85,28.45,1.34,.71,.43,.99],
  [-24.18,27.18,.78,.51,.31,1.18],[-25.86,26.48,.90,.51,.27,.32],[-25.07,24.98,.44,.59,.22,-.2]])
  shelf(x,z,rx,rz,h,a,compact?5:7);
 const x=-25.18,z=28.90,base=ground(x,z),pt=(dx:number,y:number,dz:number):Point=>[x+dx,base+y,z+dz];
 const bark=0x51483e, branch=(a:Point,c:Point,r:number,t:number)=>b.beam(a,c,r,bark,t,compact?5:7);
 const root=pt(0,-.03,0),joint=pt(.15,.96,-.05),elbow=pt(-.39,1.72,.13),high=pt(-.51,2.37,.39),tip=pt(-.23,2.91,.49);
 branch(root,joint,.137,.109);branch(joint,elbow,.111,.075);branch(elbow,high,.077,.055);branch(high,tip,.059,.024);
 for(const [dx,dz] of [[.51,-.14],[-.46,-.31],[-.19,.44]]){
  branch(pt(.052,.38,-.04),[x+dx,ground(x+dx,z+dz)-.021,z+dz],.084,.014);
 }
 // Wind-pruned horizontal fans with openings beneath the boughs; each pad
 // has its own lit cap and cool needle underside, not a stack of cones.
 const crown=(c:Point,rad:number,deep:number,seed:number)=>{
   const slices=compact?7:10,rim:Point[]=[];
   for(let j=0;j<slices;j++){
    const a=tau*j/slices+seed,k=1+.11*Math.sin(3*a+.47*seed)+.10*(noise()-.5);
    rim.push([c[0]+Math.cos(a)*rad*k,c[1]+.09*Math.sin(2*a+seed)+.035*noise(),c[2]+Math.sin(a)*deep*k]);
   }
   const peak:Point=[c[0]-.16*rad,c[1]+.12+.19*rad,c[2]+.09*deep],low:Point=[c[0],c[1]-.12*rad,c[2]];
   for(let j=0;j<slices;j++){
    const next=rim[(j+1)%slices],q=rim[j];
    b.tri(q,peak,next,j%3===0?0x516454:0x476052,.90+.12*noise(),1.15,.88);
    b.tri(next,low,q,0x314b46,.98,.68,1);
   }
 };
 for(const [origin,bend,end,rad,depth] of [
  [joint,pt(.54,1.29,-.33),pt(.96,1.51,-.58),.56,.46],
  [elbow,pt(-.83,1.72,-.26),pt(-1.28,1.93,-.51),.72,.51],
  [high,pt(.13,2.18,.06),pt(.52,2.38,-.20),.68,.47],
  [high,pt(-.95,2.38,.34),pt(-1.36,2.56,.45),.64,.46],
  [tip,pt(-.26,2.89,.56),pt(-.37,2.98,.51),.59,.47]
 ] as [Point,Point,Point,number,number][]){
  branch(origin,bend,.055,.034);branch(bend,end,.035,.013);
  crown(end,rad,depth,noise()*5);
  if(!compact) crown([end[0]-.21*rad,end[1]+.115,end[2]+.31*depth],rad*.65,depth*.73,noise()*5);
 }
}
