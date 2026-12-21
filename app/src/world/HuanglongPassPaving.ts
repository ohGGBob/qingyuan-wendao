import {seeded,type StoneBatch,type Point} from './HuanglongGeometry';

type Height=(x:number,z:number)=>number;
type P2=readonly [number,number];
const {sin,cos,abs,min,max,round}=Math;
const outer=[0x71766d,0x7b8075,0x707970,0x798278,0x808479] as const;
const inner=[0xa49e88,0xa59e8d,0xa99f87,0x969585,0xa29b88] as const;
const tints=[0x777b74,0x7f8177,0x858779,0x858479,0x808175] as const;

// The terrace is laid on the actual one-metre terrain courses. Stone outlines
// meet the existing bands at x = ±4.14; no blend or world-height override is
// needed at the bronze ring. Only the art batch is touched.
export function gorgePaving(b:StoneBatch,ground:Height,row:number,half:number,compact:boolean){
 const rnd=seeded(0x71c80+(row+30)*113),family=(arr:readonly number[])=>arr[Math.floor(rnd()*arr.length)];
 const point=(x:number,z:number,dy:number):Point=>[x,ground(x,z)+dy,z];
 // Weathered joint bed: local fill, not a global material or a dark grid
 // projected through the scene. Height stays below all of the old inlays.
 const at=(x:number,z:number):Point=>point(x,z,.004);
 b.quad(at(-half,row),at(-half,row+1),at(half,row+1),at(half,row),0x72756a,.90,.96);
 const bounds=[-half,-4.55,-3.84,3.84,4.55,half];
 for(let belt=0;belt+1<bounds.length;belt++){
  const left=bounds[belt],right=bounds[belt+1],w=right-left;
  const runner=belt===1||belt===3,centre=belt===2;
  const target=runner?2.2:centre?2.35:2.04;
  const count=runner?1:max(1,round(w/target)),cuts=[left];
  // Shift the head joints between adjacent courses: no long checkerboard
  // seams or repeated pin-prick intersections. Corners are shared boundaries;
  // clipped/chipped edges merely uncover the mortar surface underneath.
  const shift=(row%2===0?.18:-.22)*w/count;
  for(let n=1;n<count;n++)cuts.push(left+w*n/count+shift+(rnd()-.5)*.39*w/count);
  cuts.push(right);
  for(let i=0;i<count;i++){
   // Continuous bedding between courses: a literal hairline strip along z
   // samples down to a line of dark pinpricks at the real gate camera.
   // Butt the courses together and read the joint from the adjoining slab
   // tones instead. Exposed mortar stays at side joints and chipped corners.
   const a=cuts[i]+.007,c=cuts[i+1]-.007,u=row,v=row+1;
   const pick=rnd(),tone=runner?family(outer):centre?family(inner):family(tints);
   const middle=(a+c)/2;
   const washed=.97+.048*sin(row*.31+middle*.28)+.025*cos(middle*.65-row*.17);
   // Small depressed corner, flush with the course; no prop in the foot path.
   const chipSeed=!runner&&pick>.79;
   // Decide the stone itself before picking the detail tier. Skipping a
   // chipped corner on mobile must not move every subsequent head joint.
   const chipSize=chipSeed?min((c-a)*.20,.10+rnd()*.21):0;
   const worn=chipSeed&&(!compact||pick>.95),bite=worn?chipSize:0;
   const top=(x:number,z:number):Point=>point(x,z,.012);
   const p0=top(a+ bite,u),p1=top(a,u+bite*.66),p2=top(a,v),p3=top(c,v),p4=top(c,u);
   const sheen=washed*(.97+.052*rnd());
   if(worn){
    b.tri(p0,p1,p2,tone,sheen*.99,sheen*.96,sheen);
    b.tri(p0,p2,p3,tone,sheen*.99,sheen,sheen*1.025);
    b.tri(p0,p3,p4,tone,sheen*.99,sheen*1.025,sheen*1.01);
   }else{
    b.tri(p1,p2,p3,tone,sheen*.979,sheen*1.010,sheen*1.019);
    b.tri(p1,p3,p4,tone,sheen*.979,sheen*1.019,sheen*.988);
   }
   // A few hand-repaired fractures, never near the black/gold guide stripe.
   // The lines are tapered instead of dark constant-width scratch marks.
   const oldRepair=!runner&&abs(middle)>5.9&&((row+31)*17+i*13+belt*11)%19===0;
   if(!compact&&oldRepair){
    const path:P2[]=[[a+(c-a)*.69,u],[a+(c-a)*.54,u+.29],[a+(c-a)*.59,u+.40],[a+(c-a)*.40,u+.63],[a+(c-a)*.34,u+.71]];
    for(let j=1;j<path.length;j++){
     const [x,z]=path[j-1],[xx,zz]=path[j];
     const d=.012*(1-j*.13);
     b.quad(point(x-d,z,.014),point(xx-d,zz,.014),point(xx+d,zz,.014),point(x+d,z,.014),0x6b7167,.85,.98);
    }
   }
  }
 }
}
