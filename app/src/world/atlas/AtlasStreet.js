// Goods in the arcades are a single, static vertex-painted surface per
// neighbourhood. No model loads, textures or per-frame scenegraph traversal.
// Local +Z faces the adjacent road. Stall centres and widths deliberately
// leave the whole travelled road (including shoulders) accessible.
import {atlasGroundHeight as ground} from './AtlasCore.js';
import {meshGround} from './AtlasEastLane.js';

const pi=Math.PI,tau=2*pi;
export const YUE_STREETS = Object.freeze([
  ['qingniu','青牛镇 · 茶棚',74,-144.9,0,'tea',0x406967],
  ['qingniu','青牛镇 · 果摊',84,-131.44,pi,'fruit',0x9b5b3d],
  ['qingniu','青牛镇 · 陶摊',53,-132.2,pi+.11,'jar',0x986f44],
  ['jiayuan','西市 · 绸庄',78,199.87,pi,'silk',0x933f35],
  ['jiayuan','西市 · 茶摊',86.8,186.10,0,'tea',0x335369],
  ['jiayuan','西市 · 果摊',95.3,200.09,pi,'fruit',0x2e645b],
  ['jiayuan','西市 · 瓷行',99.7,186.25,0,'jar',0x933f35],
  ['ridge','松岭驿 · 路茶',-113.2,39,pi*.76,'tea',0x7e644a],
].map(([site,label,x,z,yaw,kind,hue])=>Object.freeze({site,label,x,z,yaw,kind,hue})));

// Keep the silhouette cues (rolled silk, open pot necks, hanging tassels)
// and drop tiny trim, rib counts and inner goods first on phones.
function paint(T,base) {
  const positions=[],colors=[],palette=new Map();
  const tint=n=>{
    let color=palette.get(n);
    if(!color){color=new T.Color(n);palette.set(n,color);}
    return color;
  };
  let x0=0,y0=0,z0=0,cos=1,sin=0,scale=1;
  const place=(x,z,yaw=0,h=ground(x,z),size=1)=>{
    scale=size;
    x0=x;y0=h;z0=z;cos=Math.cos(yaw);sin=Math.sin(yaw);
  };
  const vertex=([x,y,z],hex,k=1)=>{
    x*=scale;y*=scale;z*=scale;
    const c=tint(hex);positions.push(x0+x*cos+z*sin,y0+y,z0+z*cos-x*sin);
    colors.push(c.r*k,c.g*k,c.b*k);
  };
  function tri(a,b,c,p,k=1,t=k){
    vertex(a,p,k);vertex(b,p,k);vertex(c,p,t);
  }
  function quad(a,b,c,d,p,k=1,t=k){
    // The second edge (c,d) can carry baked eave and base occlusion.
    vertex(a,p,k);vertex(b,p,k);vertex(d,p,t);
    vertex(b,p,k);vertex(c,p,t);vertex(d,p,t);
  }
  function box(p,x,y,z,w,h,d,nocap=false){
    const ring=(a,b)=>[x+a*w*.5,y-h*.5,z+b*d*.5];
    const r=[ring(-1,-1),ring(1,-1),ring(1,1),ring(-1,1)];
    const u=r.map(([a,b,c])=>[a,b+h,c]);
    for(let j=0;j<4;j++){
      const i=(j+1)%4;quad(r[j],r[i],u[i],u[j],p,.69,.94);
    }
    quad(u[3],u[2],u[1],u[0],p);
    if(!nocap)quad(...r,p,.6);
  }
  // Cross sections of a ceramic or woven vessel. y is local to its base.
  function lathe(x,y,z,profile,n,hex){
    const section=(r,h,i)=>[x+r*Math.cos(tau*i/n),y+h,z+r*Math.sin(tau*i/n)];
    for(let j=1;j<profile.length;j++){
      const [r0,h0]=profile[j-1],[r1,h1,p=hex]=profile[j];
      for(let i=0;i<n;i++){
        const a=section(r0,h0,i),b=section(r0,h0,i+1);
        if(!r1)tri(a,b,[x,y+h1,z],p,.86,.60);
        else quad(a,b,section(r1,h1,i+1),section(r1,h1,i),p,.82,1.02);
      }
    }
  }
  function finish(name,mat){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.Mesh(g,mat);m.name=name;m.receiveShadow=true;base.add(m);
    return m;
  }
  return {place,tri,quad,box,lathe,finish};
}

const post=0x4c3626,wood=0x785332,bamboo=0xb28a51,gold=0xe2b961,flax=0xd7bc8b;
function canopy(a,low,spec){
  const {quad,tri,box,lathe}=a,{kind,hue}=spec;
  const n=low?6:10;
  const roof=(u,v)=>[
    2.08*u*(.937+.063*v),3.04-.44*v-.23*Math.sin(pi*v)-.13*(1-u*u),
    -1.06+2.45*v,
  ];
  for(let i=0;i<n;i++){
    const u=i*2/n-1,v=(i+1)*2/n-1;
    const f=(i+1)%2?.95:1.05;
    for(let j=0;j<4;j++){
      const e=j/4,k=(j+1)/4;
      quad(roof(u,e),roof(v,e),roof(v,k),roof(u,k),hue,.94*f,1.04*f);
    }
    const [x,y,z]=roof(u,1),[xx,yy]=roof(v,1),end=.29+.044*Math.sin(i*34.13);
    const edge=(x,y,h)=>[x,y-h,z+.034*h];
    const a=edge(x+.012,y,end),b=edge(xx-.012,yy,end);
    quad(edge(x,y,0),edge(xx,yy,0),b,a,hue,.76,1.03);
    quad(a,b,edge(xx-.014,yy,end+.04),edge(x+.014,y,end+.04),flax);
    if(!low||i%2===0){
      const cx=(x+xx)/2,cy=(y+yy)/2;
      quad([cx-.055,cy-.15,z+.01],[cx,cy-.082,z+.01],[cx+.055,cy-.15,z+.01],[cx,cy-.215,z+.01],gold);
    }
  }
  box(wood,0,2.93,-.9,3.95,.115,.125);
  box(wood,0,2.40,.86,4.02,.125,.13);
  for(const side of [-1,1]){
    for(const s of [-1,1]){
      const high=s>0?2.51:3.03,foot=-.52;
      box(post,side*1.76,(foot+high)/2,s*.86,.106,high-foot,.103,true);
      box(bamboo,side*1.76,high-.19,s*.86,.135,.08,.134);
    }
    const x=side*1.76;
    // One tassel at each outer seam. None over the walking corridor.
    box(wood,x,2.27,.96,.038,.29,.045);
    lathe(x,1.94,.96,[[.025,0],[.09,.07],[.06,.18,gold],[0,.21]],5,0xb04830);
    if(!low){
      for(let j=-1;j<=1;j++){
        tri([x-.016,1.98,.96],[x+.021,1.98,.97],[x+j*.049,1.75,.99],0xb04830);
      }
    }
  }
  box(wood,0,.88,.26,3.29,.15,.97);
  box(post,0,.58,.67,3.01,.48,.067);
  box(bamboo,0,.77,.72,3.26,.052,.08);
  for(const x of [-1.52,1.52])for(const z of [-.08,.59])box(wood,x,.24,z,.14,1.22,.134,true);
  const pot=(x,z,k=1,color=0x699590)=>{
    const y=.955;
    lathe(x,y,z,[[.114*k,0],[.193*k,.23*k],[.119*k,.32*k],[.124*k,.4*k,bamboo],[0,.39*k,post]],low?6:9,color);
  };
  if(kind==='silk'){
    for(let i=0;i<5;i++){
      const x=(i-2)*.57;
      const color=[0x457876,0xa45642,0xd7b173,0x476289,0x9e694a][i];
      box(color,x,.983,.35,.51,.047,.9);
      const l=.29+.21*Math.sin(2.11*i);
      box(color,x,.995-l*.5,.791,.515,l,.039);
      box(gold,x,1.035-l,.816,.515,.033,.022);
      const k=.44+.055*Math.sin(4.32*i);
      lathe(x,1.003,.14,[[.16,0],[.16,k],[.165,k+.028,gold],[0,k+.033,flax]],low?6:9,color);
    }
  }else if(kind==='fruit'){
    for(let i=0;i<3;i++){
      const x=(i-1)*1.02;
      lathe(x,.955,.26,[[.31,0],[.45,.18],[.45,.217,flax],[0,.19,wood]],low?6:9,bamboo);
      const color=[0xc5532a,0xd49b38,0x8a9c49][i];
      for(let j=0;j<(low?5:7);j++){
        const r=j===0?0:.26,b=j*tau/(low?4:6);
        lathe(x+Math.cos(b)*r,1.10+(j===0?.11:0),.26+Math.sin(b)*r,[[.09,0],[.135,.095],[0,.213]],low?4:6,color);
      }
    }
  }else if(kind==='jar'){
    for(let i=-2;i<=2;i++)pot(i*.6,.18,i%2===0?1.58:1.16,i%2===0?0x468882:0xd5ccad);
    if(!low)for(let i=-2;i<=2;i++)pot(i*.59-.14,.557,.6,0xe0ceac);
  }else{
    pot(-.87,.21,1.51,0x655042);pot(-.32,.33,.94,0x978468);
    for(let j=0;j<(low?3:5);j++){
      const x=.23+(j%3)*.42,z=.48-.36*Math.floor(j/3);
      lathe(x,.955,z,[[.068,0],[.142,.162],[.14,.19,flax],[0,.179,0x794c25]],low?6:9,0xb4ba9d);
    }
  }
}

// Woven drying tables by the cottage and the boats' cargo avoid the
// cropped top of the old rectangular props on sloping ground.
export const YUE_OBJECTS=Object.freeze([
  ['home',220,-134,0,'well',2.11,2.03,2.19],
  ['home',211.8,-151.9,-.27,'rack',2.68,1.22,1.8],
  ['shenshou',-188.1,-89,.89,'rack',2.68,1.22,1.8],
  ['shenshou',-187.7,-82,1.87,'rack',2.68,1.22,1.8],
  ['harbor',159,220,-1.49,'freight',3.8,2.07,1.76],
  ['harbor',165,227.76,.19,'freight',3.8,2.07,1.76],
  ['harbor',175.6,217,-1.43,'freight',3.8,2.07,1.76],
].map(([site,x,z,yaw,kind,w,d,h])=>Object.freeze({site,x,z,yaw,kind,w,d,h})));
function rack(a,low,grain){
  const {box,lathe,quad,tri}=a;
  for(const x of [-1.22,1.22]){
    box(wood,x,.41,0,.105,2.35,.12,true);
    for(const z of [-.52,.52])box(post,x,.21,z,.105,1.72,.118,true);
    box(bamboo,x,1.02,0,.108,.086,1.34);
  }
  box(bamboo,0,1.54,0,2.75,.083,.076);
  for(const z of [-.42,.4])box(wood,0,1,z,2.61,.085,.13);
  for(const x of [-.66,.66]){
    lathe(x,1.05,0,[[.496,0],[.55,.12],[0,.08,0x86724c]],low?7:12,bamboo);
    for(let j=0;j<(low?7:13);j++){
      const r=.12+.071*(j%5),k=j*2.39996;
      const u=x+Math.cos(k)*r,v=Math.sin(k)*r;
      quad([u-.095,1.19,v-.033],[u,1.21,v-.071],[u+.124,1.23,v+.049],[u,1.195,v+.053],
        grain?0xc3ae69:(j%3===0?0x9da761:0x688454));
    }
  }
  for(let i=0;i<5;i++){
    const x=(i-2)*.5;
    box(wood,x,1.465,.024,.045,.163,.041);
    for(let j=-1;j<=1;j++){
      tri([x-.032,1.44,.026],[x+j*.071-.06,1.224,.051+j*.11],
        [x+j*.078+.052,1.26,.16+j*.12],grain?0xb69242:0x547047,.84,1.04);
    }
  }
}
function freight(a,low){
  const {box,lathe}=a;
  const crate=(x,y,z,w,d,k)=>{
    box(wood,x,y+.42,z,w,.83,d);
    for(const side of [-1,1]){
      box(k,x+side*w*.36,y+.419,z,.066,.862,d+.045);
      box(post,x,y+.417,z+side*.31*d,w+.04,.865,.057);
    }
  };
  crate(-1.04,-.13,0,1.39,.93,bamboo);
  crate(.12,-.13,0,.89,1.21,post);
  crate(-.77,.76,.01,.91,.81,bamboo);
  for(const z of [-.50,.44]){
    lathe(1.09,-.24,z,[[.31,0],[.39,.36],[.412,.45,post],[.395,.74],[.34,.95,post],[.329,.99],[0,.99,bamboo]],low?6:10,wood);
  }
}
function well(a,low){
  const {box,lathe,quad}=a;
  const stone=0x77766b;
  lathe(0,0,0,[[1.02,-.88],[1.02,.49,0x545a51],[1.11,.53],[1.11,.71],[.81,.72,0xa2a090],
    [.806,.32,0x39352c],[0,.32,0x365554]],low?10:15,stone);
  for(const x of [-.98,.98]){
    box(post,x,1.05,0,.127,2.31,.166);
    box(wood,x,1.87,0,.183,.13,.212);
  }
  box(wood,0,2.09,0,2.37,.125,.16);
  box(post,0,1.61,.01,2.54,.126,.117);
  box(wood,1.23,1.77,.01,.087,.47,.105);
  box(bamboo,1.37,1.97,.01,.31,.108,.105);
  box(wood,0,1.594,0,.55,.25,.26);
  for(let i=-2;i<=2;i++)box(bamboo,i*.084,1.6,0,.057,.255,.271);
  box(bamboo,-.114,1.326,.136,.035,.51,.032);
  for(const s of [-1,1]){
    quad([-.111,1.112,.14],[-.079,1.134,.14],[s*.226-.103,.913,.14],[s*.226-.126,.89,.14],post);
  }
  lathe(-.111,.55,.145,[[.19,0],[.246,.069,post],[.23,.334],[.243,.394,post],[0,.372,0x3d3d34]],low?6:9,wood);
}

export function addYueStreets(T,parent,low,obstruct,tileSize){
  const material=new T.MeshStandardMaterial({roughness:.90,side:T.DoubleSide,vertexColors:true});
  const districts=new Map();
  const district=id=>{
    if(!districts.has(id))districts.set(id,paint(T,parent));
    return districts.get(id);
  };
  function anchor(spec,w,d,h){
    const {site,x,z,yaw}=spec;
    const a=district(site),level=meshGround(x,z,tileSize);
    a.place(x,z,yaw,level);
    obstruct(x,z,w,d,level-.52,level+h,yaw);
    return a;
  }
  for(const spec of YUE_STREETS)canopy(anchor(spec,3.62,1.86,2.77),low,spec);
  for(const spec of YUE_OBJECTS){
    const a=anchor(spec,spec.w,spec.d,spec.h);
    if(spec.kind==='rack')rack(a,low,spec.site==='home');
    else if(spec.kind==='well')well(a,low);
    else freight(a,low);
  }
  const names={qingniu:'青牛镇 · 陶果茶肆',jiayuan:'嘉元城 · 西市绸庄',home:'山村 · 汲水与晾谷',
    shenshou:'神手谷 · 晒药架',harbor:'嘉元码头 · 水运货栈',ridge:'松岭驿 · 檐下茶棚'};
  return [...districts].map(([id,surface])=>surface.finish(names[id],material));
}

// The old medicinal rows were 8.8 m long boxes laid across a 10 m drop.
// Move the beds onto the two gentle shelves and drape each ridge and root
// along the actual triangle under it, with a gap for the drying bamboo.
export function addYueHerbs(T,parent,low,tileSize=56){
  const a=paint(T,parent),{quad,tri}=a;
  const h=(x,z)=>meshGround(x,z,tileSize);
  for(let row=0;row<9;row++){
    const upper=row<3;
    const z=upper?-95.04+row*1.06:-91.18+(row-3)*1.08;
    const x=(upper?-191.9:-193.54)+Math.sin(row*3.7)*.076;
    const len=upper?4.33:3.62;
    const root=(u,d)=>{
      const X=x+u*len,Z=z+Math.sin(4*u+row*.5)*.073+d*.388;
      return [X,h(X,Z)+.041+.098*(1-Math.abs(d)),Z];
    };
    let prev;
    for(let j=0;j<=7;j++){
      const strip=[root(j/7,-1),root(j/7,0),root(j/7,1)];
      if(prev){
        quad(prev[0],strip[0],strip[1],prev[1],0x6d553b,.61,1.19);
        quad(prev[1],strip[1],strip[2],prev[2],0x73583f,1.09,.68);
      }
      prev=strip;
    }
    const count=low?4:6;
    for(let j=0;j<count;j++){
      const k=row*count+j;
      const [u,y,v]=root((j+.51+.10*Math.cos(k*1.3))/count,.18*Math.sin(k*5.3));
      const green=row%3===0?0x597b42:row%3===1?0x709351:0x527951;
      const size=.87+.18*Math.cos(k*2.19);
      for(let f=0;f<(low?5:7);f++){
        const turn=k*1.69+f*2.4,dx=Math.sin(turn)*size,dz=Math.cos(turn)*size;
        const L=([r,b,s])=>[u+dx*r-dz*b,y+s*size,v+dz*r+dx*b];
        const t=L([.125,.084,.22]),v1=L([.133,-.07,.237]);
        tri(L([0,0,-.058]),t,v1,green,.56,1.03);
        tri(v1,t,L([.31,0,.16+.16*Math.sin(k+f*2.21)]),green,.96,1.54);
      }
      if((row+j)%2===0){
        const top=y+.43*size;
        quad([u-.016,y,v],[u+.016,y,v],[u+.061,top,v],[u+.029,top,v],green);
        for(let i=0;i<5;i++){
          const t=i*tau/5+k,dx=Math.cos(t),dz=Math.sin(t);
          const color=row%2===0?0xe2cf91:0xc48aaa;
          tri([u+.045,top,v],[u+.045+dx*.095-dz*.054,top+.061,v+dz*.095+dx*.054],
            [u+.045+dx*.095+dz*.054,top+.075,v+dz*.095-dx*.054],color,.67,1.25);
        }
      }
    }
  }
  return a.finish('神手谷 · 随坡药畦与草花',
    new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.97}));
}

export {paint as makeStreetPaint};
