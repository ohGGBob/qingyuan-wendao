import * as T from 'three';
import {seeded,type Point} from './HuanglongGeometry';

type Ridge=Readonly<[x:number,z:number,height:number,spread:number]>;
const north:readonly Ridge[]=[
 [-108,-24,26,24],[-88,-44,39.8,17],[-77,-62,47.4,14],[-62,-70,40.9,12],
 [-51,-74,46.1,19.1],[-38,-81,42.1,16.2],[-23,-89,34.7,19.2],[-11,-91,32.8,16.7],
 [2,-92,40.2,14.6],[14,-89,48.3,16.6],[26,-85,42.9,16.6],[38,-81,34.5,15.7],
 [50,-75,46.1,19.2],[66,-67,40.5,20.1],[80,-54,36.6,15.7],[98,-43,29,23.4],
];
const west:readonly Ridge[]=[
 [-81,-49,27.8,19.7],[-77,-31,37.1,11.2],[-66,-17,49.3,13.9],[-68,-6,42.6,12],
 [-70,8,31.9,15.4],[-69,23,35.8,17],[-68,36,47.1,18.6],[-74,48,42.5,19],
 [-80,58,45.3,17.9],[-85,70,35.3,16.8],[-102,82,26.1,21.1],
];
const bridge:readonly Ridge[]=[
 [61,-27,20.3,11.4],[70,-40,33.1,13.6],[80,-57,37.7,13.1],[95,-70,28.2,17.8],[109,-81,18.3,20.3],
];
const {sin,cos,abs,max,min,PI}=Math;
const {lerp:mix,smoothstep:step}=T.MathUtils;

// A strip shares its samples along and across each ridge. The joined seam
// also shares a normal. The sheer bedrock skirt is deliberately hard edged.
export class HorizonBands {
 private xyz:number[]=[];
 private rgb:number[]=[];
 private index:number[]=[];
 point(p:Point,c:T.Color,gain:number){
  this.xyz.push(...p);this.rgb.push(c.r*gain,c.g*gain,c.b*gain);
 }
 strip(count:number,levels:number,closed:boolean,column:(i:number)=>void){
  const first=this.xyz.length/3;
  for(let i=0;i<count+(closed?0:1);i++)column(i);
  for(let i=0;i<count;i++){
   const a=first+i*levels,b=closed&&i===count-1?first:a+levels;
   for(let k=0;k<levels-1;k++){
    this.index.push(a+k,b+k,b+k+1,a+k,b+k+1,a+k+1);
   }
  }
 }
 // Tiny groups rooted at actual crest samples. They remain volumes when
 // seen from above or from behind, with a spare crown kicked to the east.
 grove(crest:Point[],count:number,seed:number,near=false){
  const rnd=seeded(seed),green=new T.Color(0x254641),tips=new T.Color(0x39594a);
  const tuft=(x:number,y:number,z:number,r:number,h:number,c:T.Color)=>{
   const first=this.xyz.length/3;
   for(let n=0;n<4;n++){
    const a=n*PI*.5+.31;
    this.point([x+r*cos(a),y,z+r*.71*sin(a)],c,.78);
   }
   this.point([x+.24*h,y+h,z+.11*h],c,1.14);
   for(let n=0;n<4;n++)this.index.push(first+n,first+(n+1)%4,first+4);
  };
  // Only the nearest skyline can resolve the tree forms. Use a tapering,
  // visibly bent trunk and separated, unequal needle pads instead of the
  // two identically oriented cones. Far groves keep the cheaper silhouette.
  const bark=new T.Color(0x49443c), shade=new T.Color(0x263e38);
  const pine=(x:number,y:number,z:number,h:number,tree:number)=>{
   // Use a private stream: different crown shapes cannot shift the next
   // tree group or change the existing hand-selected crest positions.
   const rng=seeded(28976+seed*19+tree*53), theta=rng()*6.28,cu=cos(theta),su=sin(theta);
   const p=(u:number,v:number,up:number):Point=>[x+h*(u*cu+v*su),y+h*up,z+h*(v*cu-u*su)];
   const stick=(a:Point,b:Point,r0:number,r1:number)=>{
    const i=this.xyz.length/3;
    for(const [c,r] of [[a,r0],[b,r1]] as [Point,number][])for(let j=0;j<3;j++){
     const ang=theta+2*PI*j/3;
     this.point([c[0]+r*h*cos(ang),c[1],c[2]+r*h*sin(ang)],bark,.87+j*.085);
    }
    for(let j=0;j<3;j++){const u=(j+1)%3;this.index.push(i+j,i+3+u,i+u,i+j,i+3+j,i+3+u)}
   };
   const pad=(u:number,v:number,up:number,r:number,d:number,depth:number)=>{
    const i=this.xyz.length/3,ang=rng()*.55;
    // Jagged needles along the windward rim. The two sloping upper
    // centres deliberately break the equilateral cap silhouette.
    const rim=9;
    for(let j=0;j<rim;j++){
     const a=j*2*PI/rim+ang,k=(j%3===1?.70:1)*(.85+.20*rng());
     const across=cos(a),aft=sin(a);
     this.point(p(u+r*k*across,v+d*k*aft,
       up+depth*(.11*across-.08*aft-.09+.52*(rng()-.5))),green,.89+.11*rng());
    }
    const l=i+rim,r0=l+1,under=r0+1;
    this.point(p(u-.40*r,v+.01*d,up+depth*.76),tips,1.03);
    this.point(p(u+.28*r,v-.11*d,up+depth*.45),tips,1.10);
    this.point(p(u-.03*r,v-.10*d,up-depth*.44),shade,.86);
    for(let j=0;j<rim;j++){
     const k=(j+1)%rim,cap=cos((j+.5)*2*PI/rim+ang)<0?l:r0,
       next=cos((k+.5)*2*PI/rim+ang)<0?l:r0;
     this.index.push(i+j,cap,i+k,i+k,under,i+j);
     if(cap!==next)this.index.push(i+k,cap,next);
    }
   };
   const bend=.21+.22*rng(),side=tree%2===0?1:-1,compression=.83+.17*rng();
   const foot=p(0,0,-.26),mid=p(bend*.40,-.04,.40),main=p(bend,.12,.71*compression);
   const tip=p(bend+.19,.15,.94*compression);
   stick(foot,mid,.084,.052);stick(mid,main,.054,.034);stick(main,tip,.036,.018);
   const low=p(-.33,.14,.37),far=p(bend+.29,.07,.57*compression);
   stick(mid,low,.045,.016);stick(main,far,.033,.014);
   // Pale negative spaces split these masses instead of one acorn-shaped
   // card. Mixed pads overlap off-centre on tall and wind-pruned trees.
   pad(-.30,.13,.41,.37+.12*rng(),.24+.035*rng(),.23);
   pad(bend+.23,.05,.62*compression,.39+.085*rng(),.25+.05*rng(),.25);
   pad(bend+.15,.12,.93*compression,.34+.09*rng(),.29+.06*rng(),.27);
   if(tree%3===1)pad(.09,-.20*side,.70*compression,.23,.23,.19);
  };
  const groups=Math.ceil(count/3);
  for(let i=0;i<groups;i++){
   const k=Math.floor((i+.24+.53*rnd())*crest.length/groups);
   for(let n=0;n<3&&3*i+n<count;n++){
    const [x,y,z]=crest[(k+n)%crest.length];
    const h=(.75+1.18*rnd())*(n===1?1.3:.92);
    if(near){pine(x,y,z,h,3*i+n);continue}
    tuft(x,y-.42*h,z,.64*h,1.30*h,green);
    tuft(x+.23*h,y+.33*h,z+.10*h,.48*h,.87*h,tips);
   }
  }
 }
 quad(a:Point,b:Point,c:Point,d:Point,k:number){
  const i=this.xyz.length/3,color=new T.Color(k);
  for(const p of [a,b,c,d])this.point(p,color,1);
  this.index.push(i,i+1,i+2,i,i+2,i+3);
 }
 finish(parent:T.Group,name:string,material:T.Material){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
  // Use the existing weathering texture. World-space shear keeps a single
  // continuous grain across the shared seam and around narrow spurs.
  const uv=new Float32Array(2*this.xyz.length/3);
  for(let i=0,j=0;i<this.xyz.length;i+=3){
   const x=this.xyz[i],y=this.xyz[i+1],z=this.xyz[i+2];
   uv[j++]=.042*x-.027*z+.009*y;
   uv[j++]=.012*x+.038*y+.014*z;
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setIndex(this.index);
  g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,material);mesh.name=name;parent.add(mesh);
  return mesh;
 }
}

// Reassign the old vertical subdivisions to the skyline. A few large
// asymmetric, weathered spurs interrupt long cool folds. Keep the low
// northern saddle open to the flying cast; this is not walkable terrain.
export function foldBattleHorizon(b:HorizonBands,compact:boolean){
 const sections=compact?270:392,levels=compact?[0,.64,1]:[0,.44,.8,1];
 const color=new T.Color();
 for(let j=0;j<(compact?3:4);j++){
  const radius=[76,113,161,227][j];
  const dark=new T.Color([0x465f61,0x445f65,0x395566,0x3c5569][j]);
  const light=new T.Color([0x94886d,0x81907e,0x778c8d,0x748994][j]);
  const trees:Point[]=[];
  b.strip(sections,levels.length,true,(i)=>{
   const a=2*PI*i/sections,t=a+2.31*j;
   const open=sin(a)<0?step(abs(cos(a)),.03,.57):1;
   const wide=sin(5*t)+.74*cos(9*t+.4)+.46*cos(14*t+2);
   const fold=sin(16*t+1.32*cos(7*t))+.58*cos(27*t+.67*sin(12*t));
   const shelf=max(0,cos(11*t+.42*sin(9*t)))**5;
   const notch=abs(sin(32*t+.93*cos(13*t)))+.39*abs(cos(63*t+.48*sin(29*t)));
   const above=open*(12+j*5.2)+(4.44+j*1.16)*wide;
   const spur=(1.4+open*(3.6+j))*shelf;
   const h=22.2+j*8.35+above+spur+fold*(1.56+.29*j)+notch*(1.34+.44*j);
   const r=radius*(1+.048*cos(9*t)+.021*sin(21*t)+.015*cos(35*t));
   for(const v of levels){
    const dip=sin(v*PI),rise=1-v;
    const rr=r-radius*(.095*rise+.19*rise**3)+dip*(1.1*fold-.95*notch);
    const twist=.024*sin(3*t)*rise+.012*cos(11*t)*dip;
    const y=mix(6,h,v)+dip*(1.61*sin(11*t+3*v)+.67*fold);
    const vein=sin(33*t+.35*fold+v)*cos(17*t+v*.7);
    const stain=step(.39*wide+.22*fold+.53*vein+.72*v,-.53,1.88);
    const gain=.94+.06*v+.14*fold+.13*vein+.12*notch;
    if(v===1)trees.push([rr*cos(a),y,rr*sin(a)]);
    b.point([rr*cos(a+twist),y,rr*sin(a+twist)],color.lerpColors(dark,light,stain),gain);
   }
  });
  if(j<2)b.grove(trees,j===0?(compact?24:72):(compact?6:20),711+j,j===0);
 }
}

const frac=[-1,-.76,-.52,-.31,-.126,0,.14,.29,.49,.73,1] as const;
const cross=[0,.27,.54,.76,.925,1,.978,.83,.58,.30,0] as const;

// Below the distant rings, run broken shoulders down *both* sides of the
// authored north, west and return lines. Their ridges are continuous but the
// cuts drift sideways down-slope rather than painting horizontal stripes.
export function foldFarSaddles(b:HorizonBands,compact:boolean){
 const color=new T.Color();
 for(const [i,nodes] of [north,west,bridge].entries()){
  const center=new T.CatmullRomCurve3(nodes.map(([x,z,y])=>new T.Vector3(x,y,z)),false,'catmullrom',.44);
  const N=(compact?[39,27,12]:[90,56,27])[i];
  const levels=compact?[0,2,5,7,10]:[0,1,4,5,6,8,10];
  const foot=new T.Color([0x4a6669,0x3b545f,0x586d70][i]);
  const sun=new T.Color([0x8f9583,0x768982,0x88958c][i]);
  const trees:Point[]=[];
  b.strip(N,levels.length,false,(q)=>{
   const t=q/N,c=center.getPoint(t),d=center.getTangent(t);
   d.y=0;d.normalize();
   const j=t*(nodes.length-1),k=min(nodes.length-2,j|0);
   const w=mix(nodes[k][3],nodes[k+1][3],j-k);
   const u=j+.73*i;
   const fold=.68*cos(3.11*u+.38*sin(1.8*u))+.37*sin(5.98*u)+.43*sin(1.27*u+2.4*i);
   const cut=abs(sin(6.97*u+.89*sin(2.6*u)));
   const low=11.3+i*.83;
   for(const n of levels){
    const f=frac[n],h=cross[n],left=f<0?1:.90;
    const rib=sin(4*u+5.8*f)*cos(2.02*u-3.2*f);
    const tilt=(.50+.65*abs(f))*fold+max(0,.75-h)*rib*.97;
    const reach=w*f*left+(1-h)*1.78*fold+h*.42*sin(t*12+i)+f*h*2.1*rib;
    const ridge=h*(1.47*fold+1.5*(cut-.58)+1.43*abs(f)*rib);
    const lit=step(h*.62+fold*.29+rib*.36+cut*.27,-.3,1.69);
    const strength=.86+.12*h+.14*fold+.11*cut+.10*rib;
    const point:Point=[
     c.x+d.z*reach+d.x*(f*h*2.14+tilt*.64),
     low+(c.y-low)*(h-(1-h)*.028*cos(17.8*t))+ridge,
     c.z-d.x*reach+d.z*(f*h*2.14+tilt*.64)
    ];
    if(n===5)trees.push(point);
    b.point(point,color.lerpColors(foot,sun,lit),strength);
   }
  });
  b.grove(trees,(compact?[8,6,2]:[24,16,6])[i],719+i);
 }
}
