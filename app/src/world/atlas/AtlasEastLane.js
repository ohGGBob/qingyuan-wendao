// A small, authored stretch of the atlas east road. This module has no
// collision objects or route data. Everything is rooted in the existing
// grade and stays beyond the shoulder of the walkable lane.
import {gradeHeight} from './AtlasGrade.js';
import {ATLAS_BOUNDS, atlasGroundHeight, atlasRoadAt} from './AtlasCore.js';

const pi=Math.PI, tau=2*pi;
const clamp=(x)=>Math.min(1,Math.max(0,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
function hash(i,j){
  let n=Math.imul((i|0)^0x2393d191,0x27d4eb2d)^Math.imul((j|0)^0x71fce12d,0xa3c593bd);
  n^=n>>>15;n=Math.imul(n,0x85ebca6b);n^=n>>>13;n=Math.imul(n,0xc2b2ae35);
  return ((n^(n>>>16))>>>0)/4294967296;
}
export function eastLaneBlend(x,z,road){
  if(road?.s.road.id!=='east-road'||x<=156||x>=232||z<=-171||z>=-118)return [0,0];
  const {s,px,pz,distance}=road;
  const lateral=(s.dx*(z-pz)-s.dz*(x-px))/s.len;
  const weight=ease(156,170,x)*(1-ease(214,232,x))*(1-ease(6,15,distance));
  return [weight,lateral];
}

// The active high-resolution terrain tile uses 28 subdivisions and splits
// each square along this same diagonal. Fit beds/leaves to what is drawn,
// even on a steep tier where the analytical terrain curves under the tile.
export function meshGround(x,z,tileSize){
  if(tileSize===56){
    const h=gradeHeight(x,z);
    if(h!==null)return h;
  }
  const b=ATLAS_BOUNDS;
  const x0=b.west+Math.floor((x-b.west)/tileSize)*tileSize;
  const z0=b.north+Math.floor((z-b.north)/tileSize)*tileSize;
  const dx=(Math.min(x0+tileSize,b.east)-x0)/28,dz=(Math.min(z0+tileSize,b.south)-z0)/28;
  const ix=Math.floor((x-x0)/dx),iz=Math.floor((z-z0)/dz);
  const a=x0+ix*dx,c=z0+iz*dz,fx=(x-a)/dx,fz=(z-c)/dz;
  const h10=atlasGroundHeight(a+dx,c),h01=atlasGroundHeight(a,c+dz);
  if(fx+fz<1)return atlasGroundHeight(a,c)*(1-fx-fz)+h10*fx+h01*fz;
  return atlasGroundHeight(a+dx,c+dz)*(fx+fz-1)+h10*(1-fz)+h01*(1-fx);
}
function surface(T){
  const xyz=[],color=[];
  const tri=(a,b,c,t,u=t,v=t)=>{
    xyz.push(...a,...b,...c);color.push(t.r,t.g,t.b,u.r,u.g,u.b,v.r,v.g,v.b);
  };
  function finish(parent,name,side,emissive,level){
    if(!xyz.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    g.computeVertexNormals();g.computeBoundingSphere();
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,side,emissive,emissiveIntensity:level});
    const m=new T.Mesh(g,mat);m.name=name;m.receiveShadow=true;parent.add(m);
  }
  return {tri,finish};
}
function groundProbe(x,z,minGap=1.3){
  const q=atlasRoadAt(x,z);
  return q&&q.distance>=q.s.road.width+minGap;
}

export function addYueEastLane(T,parent,low=false,tileSize=56){
  const group=new T.Group();group.name='镜州东路 · 山村田埂';parent.add(group);
  const ground=(x,z)=>meshGround(x,z,tileSize);
  const tone=(hex)=>new T.Color(hex);
  const beds=surface(T),grain=surface(T),stone=surface(T),culms=surface(T),leaves=surface(T);
  const dry=tone(0x756343),deep=tone(0x4e5036),dust=tone(0x978768),green=tone(0x758349),hay=tone(0xa99755),young=tone(0x556d3e);
  // Two small household plots, not uniform props scattered across the map.
  // The opened furrows retain the existing slope and the old bamboo fences.
  const plots=[
    {x:194.3,z:-135.0,length:14.8,rows:7,angle:-.058,gold:.8},
    {x:201.15,z:-165.6,length:9.55,rows:5,angle:.052,gold:.37},
  ];
  for(let p=0;p<plots.length;p++){
    const f=plots[p];
    for(let row=0;row<f.rows;row++){
      const rz=f.z+row*(p?.87:1.06);
      const width=(p?.33:.41)+.055*hash(p,row);
      const ridge=(u,v)=>[f.x+u*f.length+(row%3-1)*.22,rz+f.angle*u*f.length+.28*Math.sin(pi*(u+.05)+row*.41)+v*width];
      const bed=(u,v)=>{
        const [x,z]=ridge(u,v), edge=(1-Math.abs(v))*(.35+.65*Math.sin(pi*u));
        return [x,ground(x,z)+.029+.10*edge,z];
      };
      const n=Math.ceil(f.length/1.02);
      for(let j=0;j<n;j++){
        const u=j/n,v=(j+1)/n;
        const a=bed(u,-1),b=bed(u,0),c=bed(u,1),d=bed(v,-1),e=bed(v,0),far=bed(v,1);
        if([a,b,c,d,e,far].some(([x,,z])=>!groundProbe(x,z)))continue;
        const s=deep.clone().lerp(dry,.37+.41*hash(row,j+3*p));
        const top=dry.clone().lerp(dust,.19+.23*hash(row,j+11*p));
        beds.tri(a,b,d,s,top,s);beds.tri(b,e,d,top,top,s);
        beds.tri(b,c,e,top,s,top);beds.tri(c,far,e,s,s,top);
      }
      const stride=low?1.55:1.22,count=Math.floor(f.length/stride);
      for(let j=0;j<count;j++){
        const u=(j+.31+.37*hash(j,row+p*13))/count;
        const [x,z]=ridge(u,(hash(row,j+41)-.5)*.6);
        if(!groundProbe(x,z,1.55))continue;
        const y=ground(x,z)+.08,s=(.61+.31*hash(p*107+row,j))* (p?.82:1);
        const pigment=green.clone().lerp(hay,f.gold*(.55+.45*hash(row+31,j+p*6)));
        const blades=low?5:7, phase=hash(row,j)*tau;
        for(let k=0;k<blades;k++){
          const a=phase+k*2.39996,dx=Math.cos(a),dz=Math.sin(a),h=s*(.55+.44*hash(k,row+j*3));
          const bx=x+dx*.086,bz=z+dz*.086,base=[bx,y-.03,bz],
            left=[bx-dz*.035+dx*.07,y+h*.44,bz+dx*.035+dz*.07],
            right=[bx+dz*.035+dx*.07,y+h*.44,bz-dx*.035+dz*.07],
            tip=[bx+dx*(.16+.21*hash(k,j+52)),y+h,bz+dz*(.16+.21*hash(k,j+52))];
          grain.tri(base,left,right,young,pigment,pigment);
          grain.tri(right,left,tip,pigment,pigment,pigment.clone().lerp(hay,.30));
          if(k%3===0){
            const h0=y+h*.78,h1=y+h*1.14,w=.028+hash(k,j+7)*.017;
            const stalk=[bx+dx*.14,h0,bz+dz*.14],end=[bx+dx*.19,h1,bz+dz*.19];
            const l=[bx+dx*.165-dz*w,h0+(h1-h0)*.46,bz+dz*.165+dx*w];
            const r=[bx+dx*.165+dz*w,h0+(h1-h0)*.46,bz+dz*.165-dx*w];
            grain.tri(stalk,l,r,pigment,hay,hay);grain.tri(l,end,r,hay,pigment.clone().lerp(hay,.64),hay);
          }
        }
      }
    }
  }
  beds.finish(group,'顺坡田垄 · 深沟与湿土',T.FrontSide,0x362b17,.09);
  grain.finish(group,'近路田穗 · 曲叶与浅金穗尖',T.DoubleSide,0x52452b,.12);

  // Weathered ribs emerge from the actual cut slope. The dark planes meet
  // the turf rather than putting a high wall or a blocking lip on the road.
  const outcrops=[
    [208.7,-154.2,2.25,1.14,.19],[206.3,-154.6,2.99,1.61,.18],[202.6,-154.1,2.88,1.66,.22],
    [200.1,-154.8,2.16,1.35,.34],[197.3,-154.3,2.61,1.15,.23],
    [192.4,-154.5,1.72,1.09,.12],[189.8,-154.7,2.48,1.37,.27],[187.4,-155.04,1.86,1.16,.32],
    [183.8,-154.3,2.79,1.18,.18],[180.3,-154.4,2.28,1.32,.32],
    [174.1,-152.5,2.50,1.06,.19],[171.0,-152.1,1.85,1.23,.12],
  ];
  const baseRock=tone(0x59645e), topRock=tone(0x889184), seamRock=tone(0x687263), lichen=tone(0x7d8d59);
  outcrops.forEach(([x,z,l,w,h],i)=>{
    if(low&&i%7===3)return;
    const ring=(a,b,tip)=>{
      const pts=[];
      const n=low?6:8;
      for(let j=0;j<n;j++){
        const u=tau*j/n+.37,broken=.86+.23*hash(i,j);
        const px=x+Math.cos(u)*l*a*broken+Math.sin(u)*.14;
        const pz=z+Math.sin(u)*w*a*broken+Math.cos(u)*.23+(b-1)*.26;
        pts.push([px,ground(px,pz)+tip*(.79+.30*hash(i,j+78)),pz]);
      }
      return pts;
    };
    // Low skirt plus a brighter break at the top of each shelf.
    const a=ring(1,0,-.13),b=ring(.91,.5,.30+h),c=ring(.52,1,.45+h);
    const top=[x+.09,ground(x+.09,z+.22)+.51+h,z+.22];
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length,t=hash(i,j+4);
      const d=baseRock.clone().lerp(seamRock,t*.55);
      const m=baseRock.clone().lerp(topRock,.38+t*.43);
      const u=topRock.clone().lerp(lichen,.12+.46*hash(j,i+81));
      const along=(l,r,sig)=>l.map((v,axis)=>lerp(v,r[axis],sig));
      const jBed=.48+.12*hash(i,j+109), kBed=.48+.12*hash(i,k+109);
      const jl=along(a[j],b[j],jBed),kl=along(a[k],b[k],kBed);
      // A darker exposed bedding plane across the middle of each ledge.
      // Keep the seam welded to its facets: no extra coplanar overlay.
      const dark=m.clone().multiplyScalar(.77);
      stone.tri(a[j],jl,a[k],d,dark,d);stone.tri(a[k],jl,kl,d,dark,dark);
      stone.tri(jl,b[j],kl,dark,m,dark);stone.tri(kl,b[j],b[k],dark,m,m);
      stone.tri(b[j],c[j],b[k],m,u,m);stone.tri(b[k],c[j],c[k],m,u,u);
      stone.tri(c[j],top,c[k],u,topRock,u);
    }
  });
  stone.finish(group,'山脚风化页岩 · 细层断面',T.FrontSide,0x33433a,.13);

  // A few bends and leaf fans identify the small farm's bamboo even before
  // approach. Airy culms do not wall off the bridge sightline.
  const sets=[[207.2,-157.45,4.55],[199.2,-157.45,5.48],[189.3,-158.15,4.15],[180.7,-156.7,5.15],[170.6,-155.75,4.45]];
  const baseBamboo=tone(0x5f7047),ringBamboo=tone(0x889175),tipBamboo=tone(0x87965d);
  const olive=tone(0x506943),early=tone(0x839566),lit=tone(0xa4a976);
  sets.forEach(([bx,bz,H],stand)=>{
    const n=low?3:4;
    for(let i=0;i<n;i++){
      const seed=stand*11+i,theta=hash(seed,21)*tau+2.4*i,r=.33+.44*hash(seed,6);
      const x=bx+r*Math.cos(theta),z=bz+r*Math.sin(theta),y=ground(x,z)-.06;
      const h=H*(.71+.31*hash(seed,8)),bend=.42+.84*hash(seed,3);
      const p=(t)=>[x+Math.cos(theta)*bend*t*t,y+h*t,z+Math.sin(theta)*bend*t*t];
      const radius=.040+.031*hash(seed,33),sides=low?4:5,steps=low?6:8;
      const caneRing=(t,w)=>Array.from({length:sides},(_,j)=>{
        const [px,py,pz]=p(t),a=tau*j/sides;
        const r=radius*w*(1-.77*t);
        return [px+Math.cos(a)*r,py,pz+Math.sin(a)*r];
      });
      function stem(a,b,c,d){
        for(let j=0;j<a.length;j++){
          const k=(j+1)%a.length;
          culms.tri(a[j],b[j],a[k],c,d,c);culms.tri(a[k],b[j],b[k],c,d,d);
        }
      }
      for(let j=0;j<steps;j++){
        const t=j/steps,q=(j+1)/steps,p1=caneRing(t,1),p2=caneRing(q-.004,1);
        const colour=baseBamboo.clone().lerp(tipBamboo,t*.62);
        stem(p1,p2,colour,colour.clone().lerp(ringBamboo,.19));
        stem(p2,caneRing(q,1.12),colour,ringBamboo);
      }
      const branchN=low?4:6;
      for(let f=0;f<branchN;f++){
        const t=(low?.52:.48)+.45*(f/(branchN-1));
        const at=p(t),a=theta+f*2.39996,dx=Math.cos(a),dz=Math.sin(a),L=(1.19-.55*t)*(.73+.44*hash(seed,f+35));
        const elbow=[at[0]+dx*L*.47,at[1]+.115,at[2]+dz*L*.47],end=[at[0]+dx*L,at[1]+.21,at[2]+dz*L];
        culms.tri(at,[elbow[0]-dz*.016,elbow[1],elbow[2]+dx*.016],end,baseBamboo);
        const qN=low?4:5;
        for(let j=0;j<qN;j++){
          const s=(j+.55)/(qN-.18);
          const anchor=[lerp(at[0],end[0],s),at[1]+.24*s,lerp(at[2],end[2],s)];
          const yaw=a+(.34+1.35*hash(seed+f,j+66))*(j%2?1:-1),vx=Math.cos(yaw),vz=Math.sin(yaw);
          const len=.40+.34*hash(seed+f,j+1),width=len*(.134+.09*hash(seed,j+f));
          const tip=[anchor[0]+vx*len,anchor[1]+.082-len*.31,anchor[2]+vz*len];
          const cx=anchor[0]+vx*len*.45,cz=anchor[2]+vz*len*.45;
          const l=[cx-vz*width,anchor[1]+.012,cz+vx*width],r=[cx+vz*width,anchor[1]-.018,cz-vx*width];
          const rib=[cx,anchor[1]+.036,cz];
          const c=olive.clone().lerp(early,.25+.64*hash(seed+f,j+87));
          const hi=c.clone().lerp(lit,.31+.44*hash(seed+f,j+94));
          leaves.tri(anchor,rib,l,olive,hi,c); leaves.tri(anchor,r,rib,olive,c,hi);
          leaves.tri(l,rib,tip,c,hi,c); leaves.tri(rib,r,tip,hi,c,c);
        }
      }
    }
  });
  culms.finish(group,'村旁疏竹 · 节间与斜枝',T.DoubleSide,0x35402a,.13);
  leaves.finish(group,'村旁疏竹 · 分层竹叶',T.DoubleSide,0x3e5632,.15);
  return group;
}
