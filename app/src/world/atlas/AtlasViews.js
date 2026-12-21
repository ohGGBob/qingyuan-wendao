// Rendering-only landmarks shared by Atlas scenery. No coordinates here
// participate in atlas routing, saved games, elevation or world colliders.
import {atlasGroundHeight,atlasRoadAt,ATLAS_BOUNDS,ATLAS_WATER_LEVEL} from './AtlasCore.js';

const tau=2*Math.PI;
const lerp=(a,b,t)=>a+(b-a)*t;
const hash=(i,j)=>{
  const v=Math.sin(95.913*(i+1)+121.141*(j+3))*43758.5453123;
  return v-Math.floor(v);
};

export function makeBridgeSurface(T,length,halfWidth){
  const x=length*.5,z=halfWidth;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([
    -x,0,-z, -x,0,z, x,0,-z, x,0,z,
  ],3));
  // Coordinates are in bridge-local metres, not scene coordinates; boards
  // remain perpendicular to travel when a span is rotated.
  g.setAttribute('qyAtlasDeck',new T.Float32BufferAttribute([-x,-z,-x,z,x,-z,x,z],2));
  g.setIndex([0,1,2,2,1,3]);g.computeVertexNormals();g.computeBoundingSphere();return g;
}

function surfaceBuilder(T){
  const pos=[],idx=[],cols=[];
  const vertex=(x,y,z,c)=>{pos.push(x,y,z);cols.push(c.r,c.g,c.b);return pos.length/3-1;};
  function geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    g.setIndex(idx);
    g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  return {vertex,idx,geometry};
}
const color=(T,hex)=>new T.Color(hex);

function wingPine(T,low=false){
  const {vertex,idx,geometry}=surfaceBuilder(T);
  const trunkLow=color(T,0x524836),trunkHigh=color(T,0x816b49);
  const pineLow=color(T,0x506b48),pineHigh=color(T,0x8a9962);
  function twig(a,b,ra,rb,i){
    const u=new T.Vector3(...a),v=new T.Vector3(...b),along=new T.Vector3().subVectors(v,u).normalize();
    const p=new T.Vector3().crossVectors(along,Math.abs(along.y)>.91?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize();
    const q=new T.Vector3().crossVectors(along,p), edges=low?5:6;
    const ring=[[],[]];
    for(let m=0;m<2;m++)for(let j=0;j<edges;j++){
      const t=tau*j/edges+i*.8,at=m?v:u,rad=m?rb:ra;
      const C=trunkLow.clone().lerp(trunkHigh,.16+.54*hash(i,j));
      ring[m].push(vertex(at.x+rad*(Math.cos(t)*p.x+Math.sin(t)*q.x),at.y+rad*(Math.cos(t)*p.y+Math.sin(t)*q.y),at.z+rad*(Math.cos(t)*p.z+Math.sin(t)*q.z),C));
    }
    for(let j=0;j<edges;j++){
      const k=(j+1)%edges;
      idx.push(ring[0][j],ring[0][k],ring[1][j],ring[0][k],ring[1][k],ring[1][j]);
    }
  }
  const spine=[[0,-.014,0],[.017,.29,-.019],[.061,.58,-.004],[.124,.81,.025],[.104,1.01,.041]];
  const radius=[.035,.032,.024,.017,.003];
  spine.slice(1).forEach((p,i)=>twig(spine[i],p,radius[i],radius[i+1],2));
  const levels=[
    [.105,.52,-.065,.285,.143,.118,-.12],[-.153,.594,.074,.196,.15,.126,.42],
    [.239,.675,.051,.212,.126,.121,-.30],[-.038,.765,.017,.235,.133,.133,.17],
    [.174,.845,.008,.234,.121,.134,.20],[.078,.935,.043,.176,.093,.131,-.20],
  ];
  const point=(cx,cy,cz,rx,rz,thick,heading,i)=>{
    const seg=low?7:10, rings=[];
    const tiers=[[.49,-.25],[1.,.02],[.79,.60],[.29,.97]];
    for(let r=0;r<tiers.length;r++){
      rings[r]=[];
      for(let j=0;j<seg;j++){
        const theta=tau*j/seg+.34, jag=.78+.35*hash(i,j);
        const s=tiers[r][0]*jag;
        const xx=Math.cos(theta)*rx*s,zz=Math.sin(theta)*rz*s;
        const shade=(r*.185+.21*hash(i,j+2));
        const c=pineLow.clone().lerp(pineHigh,shade);
        rings[r].push(vertex(cx+xx*Math.cos(heading)-zz*Math.sin(heading)-r*.014,
          cy+tiers[r][1]*thick+.027*s*Math.sin(theta*2+i*.37)+(hash(i,j+3)-.5)*.024,
          cz+xx*Math.sin(heading)+zz*Math.cos(heading),c));
      }
    }
    const cap=vertex(cx-.049,cy+thick*1.08,cz,pineHigh.clone().lerp(pineLow,.18));
    const bottom=vertex(cx,cy-thick*.32,cz,pineLow);
    for(let j=0;j<seg;j++){
      const k=(j+1)%seg;idx.push(rings[3][j],cap,rings[3][k],rings[0][j],rings[0][k],bottom);
    }
    for(let t=0;t<3;t++)for(let j=0;j<seg;j++){
      const k=(j+1)%seg;
      idx.push(rings[t][j],rings[t+1][j],rings[t][k],rings[t][k],rings[t+1][j],rings[t+1][k]);
    }
  };
  levels.forEach(([x,y,z,rx,rz,dy,yaw],i)=>{
    const lo=y<.62?spine[1]:y<.81?spine[2]:spine[3];
    if(i<5)twig(lo,[x,y+.015,z],.017-i*.0012,.008,i+4);
    point(x,y,z,rx,rz,dy,yaw,i+8);
  });
  return geometry();
}
function reeds(T,low=false){
  const {vertex,idx,geometry}=surfaceBuilder(T);
  const leaf=color(T,0x738457),base=color(T,0x4d693d),tint=color(T,0xa99d70),cap=color(T,0xa8874e);
  for(let k=0;k<(low?9:13);k++){
    const a=k*2.39996,d=.28+.35*hash(k,0),h=.39+.72*hash(k,1),bow=.28+.27*hash(k,4);
    const sx=Math.cos(a),sz=Math.sin(a),x=sx*d*.33,z=sz*d*.33;
    let at;
    for(let j=0;j<=4;j++){
      const t=j*.25,y=h*t,xx=x+sx*bow*t*t,zz=z+sz*bow*t*t;
      const w=(.031+.024*hash(k,7))*Math.sin(Math.PI*lerp(.16,.996,t));
      const c=base.clone().lerp(k%4?tint:leaf,.18+.63*t);
      const left=vertex(xx+sz*w,y,zz-sx*w,c),right=vertex(xx-sz*w,y,zz+sx*w,c);
      if(j)idx.push(at[0],left,at[1],at[1],left,right);
      at=[left,right];
    }
    if(k%4===0){
      const hw=.035,heel=vertex(x+sx*bow*.79,h*.92,z+sz*bow*.79,tint),tip=vertex(x+sx*bow*1.15,h*1.16,z+sz*bow*1.15,cap);
      const px=x+sx*bow,pz=z+sz*bow;
      const l=vertex(px+sz*hw,h*1.03,pz-sx*hw,cap),r=vertex(px-sz*hw,h*1.03,pz+sx*hw,cap);
      const f=vertex(px+sx*hw,h*1.03,pz+sz*hw,tint),b=vertex(px-sx*hw,h*1.03,pz-sz*hw,tint);
      idx.push(l,heel,f,f,heel,r,r,heel,b,b,heel,l,l,f,tip,f,r,tip,r,b,tip,b,l,tip);
    }
  }
  return geometry();
}
function instances(T,group,label,g,mat,forms){
  const m=new T.InstancedMesh(g,mat,forms.length);
  m.name=label;const d=new T.Object3D();const tint=new T.Color();
  forms.forEach(([x,y,z,sx,sy,sz,turn,t],i)=>{
    d.position.set(x,y,z);d.scale.set(sx,sy,sz);d.rotation.y=turn;d.updateMatrix();
    m.setMatrixAt(i,d.matrix);m.setColorAt(i,tint.setScalar(t));
  });
  m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
  m.computeBoundingSphere();group.add(m);return m;
}
export function addQingniuFraming(T,group,low=false){
  const basis=[
    [101,-156,8.2,.53],[92,-162,6.7,1.39],[73,-150,7.7,-.22],
    [96,-123,9.4,1.64],[87,-117,6.8,.18],[72,-127,7.6,.86],
  ];
  const trees=basis.map(([x,z,h,turn],i)=>[x,atlasGroundHeight(x,z)-.04,z,h*.96,h,h*.92,turn,.94+.12*hash(i,31)]);
  instances(T,group,'青牛镇桥头 · 岸上风松',wingPine(T,low),
    new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.96,side:T.DoubleSide,emissive:0x263423,emissiveIntensity:.16}),trees);
  const shore=[
    [111.1,-149,5,1.48],[112.7,-145.6,4,1.31],[110.5,-154.3,4,1.25],
    [114.6,-129.2,5,1.51],[116.4,-123.9,4,1.34],[111.2,-125.5,4,1.23],
    [136.1,-127.8,4,1.3],[135.5,-149.1,4,1.26],
  ];
  const blades=[];
  shore.forEach(([x,z,qty,h],i)=>{
    for(let j=0;j<qty;j++){
      const px=x+(hash(i,j+34)-.5)*3.5,pz=z+(hash(i,j+53)-.5)*3.1;
      const y=atlasGroundHeight(px,pz);
      if(y<ATLAS_WATER_LEVEL-.42||atlasRoadAt(px,pz).distance<5.85)continue;
      const k=h*(.74+.4*hash(i,j+67));
      blades.push([px,y-.07,pz,k*.93,k,k,hash(i,j+72)*tau,.83+.28*hash(i,j+77)]);
    }
  });
  instances(T,group,'青牛镇桥头 · 沿水芦丛',reeds(T,low),
    new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.95,side:T.DoubleSide,emissive:0x544630,emissiveIntensity:.16}),blades);
}

export function addYueHorizon(T,group){
  const {vertex,idx,geometry}=surfaceBuilder(T);
  // Three fixed panorama depth bands beyond the play boundary. Smooth
  // shoulder/ridge profiles are connected meshes rather than camera planes.
  const cfg=[
    {x:-393,w:84,phase:.65,z0:-680,z1:414,base:35, relief:.75, color:0x658892,peaks:[[-444,80,64],[-341,51,73],[-251,85,45],[-158,112,50],[-62,76,59],[20,94,55],[165,83,67],[285,54,74]]},
    {x:-515,w:112,phase:1.4,z0:-742,z1:490,base:47, relief:.71, color:0x7898a4,peaks:[[-524,116,95],[-393,137,53],[-277,118,56],[-201,163,72],[-93,116,62],[15,137,64],[124,92,57],[271,99,100]]},
    {x:-671,w:127,phase:2.2,z0:-825,z1:572,base:52, relief:.76, color:0x8ca8b4,peaks:[[-647,154,97],[-450,146,72],[-304,162,89],[-167,174,88],[-12,169,113],[175,145,103],[365,124,100]]},
  ];
  for(const bands of cfg){
    const contours=[], N=122, tone=color(T,bands.color), haze=color(T,0x92acb0);
    for(let i=0;i<=N;i++){
      const t=i/N,z=lerp(bands.z0,bands.z1,t), f=bands.phase;
      // A soft envelope keeps the saddles connected, rather than a stack
      // of sharp cutouts against the brightest part of the sky.
      const stacks=bands.peaks.reduce((sum,[cz,h,width])=>sum+Math.pow(h*Math.exp(-Math.pow(Math.abs((z-cz)/(width*1.14)),1.74)),3.25),0);
      const ridge=Math.pow(stacks,1/3.25);
      const sink=Math.min(1.,i*.072,(N-i)*.072);
      const y=(bands.base+ridge+4.8*Math.sin(z*.058+f)+1.8*Math.sin(z*.148+f*.7)+.72*Math.cos(z*.27+f))*sink*bands.relief;
      const hx=bands.x+11.2*Math.sin(z*.029+f)+23*Math.sin(z*.013);
      contours[i]=[];
      const profiles=[
        [1.33,.0,1.01],[.88,.29,.96],[.51,.55,.92],[.22,.78,.95],
        [.0,1.,1.035],[-.41,.79,.94],[-.9,.44,.91],[-1.26,.0,.94],
      ];
      profiles.forEach(([offset,grade,shade],j)=>{
        const xx=hx+bands.w*offset,yy=lerp(-10,y,grade),zz=z+2.7*Math.sin(z*.08+j);
        const c=tone.clone()
          .multiplyScalar(shade*(.963+.031*Math.cos(z*.068+j*2)+.021*Math.cos(z*.137)))
          .lerp(haze,.31*Math.pow(1-grade,2));
        contours[i].push(vertex(xx,yy,zz,c));
      });
    }
    for(let i=0;i<N;i++)for(let j=0;j<7;j++){
      const a=contours[i][j],b=contours[i+1][j],c=contours[i][j+1],d=contours[i+1][j+1];
      idx.push(a,b,c,c,b,d);
    }
  }
  // At the Taiyue north edge the highest walkable slope is followed by
  // a visible drop, not by a second trail. Keep the cliff skirt and the
  // distant landscape in this panorama batch, outside the unchanged
  // collider. These vertices are never sampled for travel or saving.
  const edge=ATLAS_BOUNDS.north;
  const nose=[];
  const topTone=color(T,0x8e7550), footTone=color(T,0x606d64);
  function join(rows){
    for(let i=1;i<rows.length;i++)for(let j=1;j<rows[i].length;j++){
      const a=rows[i-1][j-1],b=rows[i][j-1],c=rows[i-1][j],d=rows[i][j];
      idx.push(a,b,c,c,b,d);
    }
  }
  for(let i=0;i<=60;i++){
    const x=lerp(-54,150,i/60),rim=atlasGroundHeight(x,edge);
    const notch=1.8*Math.sin(x*.174)+1.1*Math.cos(x*.41);
    const broken=.8*Math.exp(-(((x-67)/7.6)**2))+1.7*Math.exp(-(((x-80)/4.2)**2))
       +.95*Math.exp(-(((x-94)/4.6)**2))+1.27*Math.exp(-(((x-105)/5.8)**2));
    const lip=broken*Math.max(.42,.70+.24*Math.cos(x*.57)+.14*Math.sin(x*.83));
    const tFade=Math.min(1,i*.13,(60-i)*.13);
    nose[i]=[0,1,2,3,4,5,6,7].map(j=>{
      const d=[0,.83,2.6,5.9,11.5,18,30,44][j];
      const z=edge-d-(j?notch*j*.165:0);
      const apron=.04*rim*d,dip=(rim-17)*[0,.015,.05,.16,.34,.60,.88,1][j];
      const crag=(j===2||j===4?.53:-.2)*notch*tFade;
      const y=j===0?rim-.045:Math.min(rim-.23,rim-dip-.10*apron+crag)+lip*[0,1,.54,.2,.06,0,0,0][j];
      const c=topTone.clone().lerp(footTone,Math.min(.98,j*.133))
        .multiplyScalar([.96,.96,.72,.83,.59,.76,.84,.94][j]*(.95+.105*Math.sin(x*.16+j*.46)));
      return vertex(x,y,z,c);
    });
  }
  join(nose);
  for(const [depth,f,base,span,hex] of [[77,.2,31,41,0x78918a],[159,1.8,43,52,0x91a4a8]]){
    const rows=[],tone=color(T,hex),mist=color(T,0xa4b8b9);
    for(let i=0;i<=71;i++){
      const x=lerp(-165,300,i/71);
      const taper=Math.min(1,i*.115,(71-i)*.115);
      const sweep=Math.max(.1,.52+.23*Math.cos(x*.026+f)+.105*Math.sin(x*.093-f)+.087*Math.cos(x*.123+f));
      const crest=(base+span*sweep)*taper;
      const t=edge-depth+13.8*Math.cos(x*.021+f)+4.7*Math.sin(x*.077+f);
      rows[i]=[[31,.02,.88],[20,.28,.94],[11,.58,.91],[4,.86,.89],[0,1,1.04],[-13,.81,.99],[-28,.36,.93],[-41,.02,.92]].map(([d,h,s],j)=>{
        const y=10+crest*h+1.1*h*Math.sin(x*.17+j*.76);
        const z=Math.min(edge-37,t+d);
        return vertex(x,y,z,tone.clone().lerp(mist,.30*(1-h)).multiplyScalar(s*(.96+.065*Math.sin(x*.05+j*.44))));
      });
    }
    join(rows);
  }
  // The distant bands have painted atmospheric colour so the atlas fog
  // cannot flatten all three to the same white silhouette from a low view.
  const m=new T.Mesh(geometry(),new T.MeshBasicMaterial({color:0xffffff,vertexColors:true,side:T.DoubleSide,fog:false}));
  m.name='西望越岭 · 三层远山';group.add(m);
  return m;
}
