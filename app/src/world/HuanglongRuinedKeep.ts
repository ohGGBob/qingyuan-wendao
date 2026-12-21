import * as T from 'three';
import {StoneBatch,seeded,type Point} from './HuanglongGeometry';
import {dressStone} from './HuanglongPatina';

export type RuinSite=Readonly<{x:number;z:number;w:number;d:number;storeys:number;seed:number}>;
export const FRONT_COURTS:readonly RuinSite[]=[
 {x:-12.3,z:.6,w:3.46,d:3.24,storeys:2,seed:713},
 {x: 12.3,z:.6,w:3.46,d:3.24,storeys:2,seed:567},
 {x:-24.6,z:-3.2,w:3.63,d:3.04,storeys:1,seed:177},
 {x: 24.6,z:-3.2,w:3.63,d:3.04,storeys:1,seed:884},
];
const {abs,sin,cos,PI,pow}=Math;
const char=0x30292a,coal=0x201e20,brick=0x635652,plaster=0x9d9381;
const timber=0x573c32,earth=0x423737,cut=0x966545,ash=0x84766b;
const tile=0x35424a,slate=0x546268,ceramic=0x6e787b,metal=0x976e43;

// Kept bricks are short, irregular spandrels with chipped plaster and a
// blackened top. Fallen rafters and the remaining roof use the same bays
// as their intact counterparts. No billboards or pasted-on blast mark.
export function brokenCourts(parent:T.Group,stone:T.Material,terrain:(x:number,z:number)=>number,compact:boolean){
 const b=new StoneBatch();
 for(const site of FRONT_COURTS){
  const {x,z,w,d,seed}=site;
  const rng=seeded(seed);
  const y=terrain(x,z)+.46;
  const handed=x<0?-1:1;
  const tall=site.storeys===2;
  const lean=seed===713||seed===884;
  const at=(u:number,h:number,v:number):Point=>[x+handed*u,y+h,z+v];
  const block=(u:number,h:number,v:number,bx:number,by:number,bz:number,ink:number,f=1)=>
   b.box(x+handed*u,y+h,z+v,bx,by,bz,ink,f);
  const beam=(a:Point,c:Point,r:number,ink:number,t=r)=>
   b.beam(a,c,r,ink,t,compact?4:6);
  const rand=(a:number,c:number)=>a+(c-a)*rng();
  const h=tall?3.89:3.46;
  const k=lean?.88:.62;
  // Blackened flooring with a narrow, exposed stone lip.
  block(0,.015,0,2*w+.06,.026,2*d+.05,earth,.86);
  for(let i=0;i<8;i++){
   const a=(i+.5)*w/4-w;
   block(a,.04,0,w/4-.033,.03,2*d-.43,rng()<.45?char:timber,rand(.55,.80));
  }
  const garden=(u:number,v:number)=>.37+.54*(1+u/w)+.40*(v/d+1);
  for(let j=0;j<4;j++){
   const columns=j===0?15:11;
   const vwall=j%2===0;
   const face=(a:number,t:number,q:number):Point=>vwall?
    at(a*w,t,(j===0?-1:1)*(d+q)):at((j===1?1:-1)*(w+q),t,a*d);
   const gap=j===0?(lean?.13:-.27):j===3?.30:9;
   let last=rand(.26,.9);
   for(let i=0;i<columns;i++){
    const l=2*i/columns-1,r=2*(i+1)/columns-1,m=(l+r)/2;
    if(abs(m-gap)<.28){last=.21;continue;}
    const wallHeight=(vwall?garden(m*w,j===0?-d:d):garden(j===1?w:-w,m*d))*k;
    const t0=last,t1=last=.13+wallHeight*rand(.49,1.15);
    const faceLight=.47+.19*rng();
    const layer=(lo:number,hi:number,p:number,ink:number,a:number,c:number)=>{
     b.quad(face(l,t0*lo,p),face(r,t1*lo,p),face(r,t1*hi,p),face(l,t0*hi,p),ink,a,c);
    };
    layer(0,.63,.114,plaster,faceLight,faceLight*1.25);
    layer(.63,.93,.114,brick,.90,.56);
    layer(.93,1,.114,coal,.86,.68);
    layer(0,1,-.114,char,.84,.59);
    b.quad(face(l,t0,-.114),face(l,t0,.114),face(r,t1,.114),face(r,t1,-.114),brick,.88,.53);
    b.quad(face(l,0,-.114),face(l,0,.114),face(l,t0,.114),face(l,t0,-.114),char,.85,.57);
    b.quad(face(r,0,-.114),face(r,0,.114),face(r,t1,.114),face(r,t1,-.114),char,.94,.63);
    if(!compact&&t1>.47){
     const f0=face(l,t0*.6,.118),f1=face(r,t1*.5,.118);
     b.tri(f0,face(m,t0*.77,.118),f1,char,.7,1,.84);
     b.tri(face(m,.086,.12),face(m+.029,.13,.12),face(r,t1*.34,.12),brick,.37,.66,.64);
    }
   }
  }
  // Surviving rear partition, charred rafters and splintered mortises.
  for(let row=0;row<3;row++){
   for(let col=0;col<3;col++){
    const u=(col-1)*w,v=(row-1)*d;
    const upright=row>0&&col>0;
    const high=upright?h+(tall&&row===2?rand(.65,2.82):.21):
     col===2?rand(2.1,3.4):rand(.49,1.55);
    const [xx,yy,zz]=at(u,0,v);
    b.pillar(xx,yy,zz,.29,.24,.31,ash,compact?5:8);
    b.pillar(xx,yy+.31,zz,.22,.18,high-.31,timber,compact?6:9);
    b.pillar(xx,yy+high-.39,zz,.226,.135,.47,coal,6);
    b.pillar(xx,yy+.39,zz,.237,.237,.09,metal,6);
    for(let j=0;j<(compact?2:4);j++){
     const a=2*PI*j/4,du=.108*cos(a),dv=.108*sin(a);
     beam(at(u+du,high-.04,v+dv),at(u+du*1.25,high+rand(.09,.45),v+dv*1.18),.063,j===1?cut:char,.008);
    }
   }
  }
  block(.47*w,h-.23,d,1.29*w,.35,.32,char);
  block(.49*w,h-.12,d,1.31*w,.078,.39,ash,.76);
  block(w,h-.23,.45*d,.28,.38,1.31*d,timber);
  block(w,h-.11,.45*d,.37,.075,1.34*d,char);
  block(.46*w,h-.22,0,1.14*w,.33,.34,brick);
  block(.49*w,1.47,d,w-.11,.105,.19,char);
  block(.49*w,h-.55,d,w-.11,.153,.18,char);
  for(let i=1;i<8;i++){
   if((i+seed)%5===0)continue;
   const q=i*w/8;
   block(q,(h+.92)/2,d,.052,h-2,.079,i%3?timber:cut,.82);
  }
  // Remaining folded roof corner: layered eaves and hanging ribs.
  const width=tall?4.62:3.74;
  const slope=(s:number,v:number,j:number):Point=>{
   const u=w+1.04-width*s;
   const q=d+.89-v*(3.13+.27*s);
   const arch=.31*pow(1-s,3)*pow(1-v,2);
   const drop=.24*s+.33*s*s;
   return at(u,h+.14+arch+.77*v+.47*v*v-drop+j*.014,q);
  };
  const rows=compact?9:15;
  for(let r=0;r<rows;r++){
   const a=r/rows,c=(r+1)/rows;
   const cap=1-(r>=rows*.69?rand(.01,.6):0);
   const lip=r===rows-2?.28:0;
   const p=(s:number,u:number,o=0)=>slope(s,lip+u*(cap-lip),r%2+o);
   for(let k=0;k<3;k++){
    const j=k/3,l=(k+1)/3;
    b.quad(p(a,j),p(c,j),p(c,l),p(a,l),r%3===0?slate:tile,.68,1.1);
    beam(p(a,j,1),p(a,l,1),.045,r%3===1?ceramic:char,.042);
   }
   b.quad(p(a,0,-1),p(c,0,-1),p(c,0,-13),p(a,0,-13),timber,.81,.58);
   if(r%3===0)beam(p(c,0,-12),p(c,.96,-14),.092,char);
  }
  beam(at(w+.66,h+.13,d+.68),at(w+1.26,h+.91,d+1.05),.143,metal,.034);
  beam(at(w-.2,1.67,d),at(w-1.9,h-.24,d),.125,coal);
  // The opposite pitch slipped down onto two joists. Ceramic fragments
  // follow the slanted timbers instead of hovering at a common height.
  for(const u of [-2.96,-1.70,-.64]){
   beam(at(u,.24,-d+.54),at(u+.28,h-.34,d-.12),.131,char,.088);
  }
  const incline=(u:number,t:number):Point=>at(u+.26*t,.37+(h-.56)*t,-d+.54+(2*d-.66)*t);
  for(let j=0;j<4;j++){
   const l=.03+j*.183,r=l+.173;
   const u=-3.01+rand(.02,.55),q=-.91+rand(-.44,.10);
   b.quad(incline(u,l),incline(q,l),incline(q,r),incline(u,r),j%2?tile:slate,.66,1.03);
   beam(incline(u,l),incline(q,l),.05,char);
  }
  const a=lean?-1:1;
  beam(at(-w,.24,1.11*a),at(w,1.66,-d+.23),.139,coal,.09);
  beam(at(w,1.12,d),at(-w*.45,.25,-d-.11),.121,earth,.078);
  if(tall){
   beam(at(.02,h+.78,d),at(w,h+.18,d),.116,ash,.074);
   beam(at(w,h-.31,.24),at(w-.17,1.23,-d),.16,char,.09);
  }
  const debris=compact?20:44;
  for(let i=0;i<debris;i++){
   const u=rand(-w+.38,w-.38),v=rand(-d+.27,d-.27);
   const wide=rand(.08,.36),t=rand(.08,.33);
   const r=rand(-PI,PI);
   const p=(s:number,q:number,h:number)=>at(u+wide*s*cos(r)+.55*wide*q*sin(r),.058+h*t,v+wide*s*sin(r)-.55*wide*q*cos(r));
   const col=i%4===0?ceramic:i%3===0?brick:i%2===0?earth:ash;
   const top=p(-.15,.11,1),p0=p(-1,-1,0),p1=p(1,-.74,0),p2=p(.84,1,0),p3=p(-.81,.76,0);
   b.tri(p0,p1,top,col,.73,.69,1.04);b.tri(p1,p2,top,col,.75,.64,.86);
   b.tri(p2,p3,top,col,.71,.43,.80);b.tri(p3,p0,top,col,.45,.52,.77);
  }
 }
 const mesh=b.finish(parent,'前山 · 焦柱与断檐',stone,true);
 dressStone(mesh,2.44);
 return mesh;
}
