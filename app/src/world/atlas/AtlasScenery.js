import {
  ATLAS_BOUNDS, ATLAS_PLACES, ATLAS_ROADS, ATLAS_BRIDGES,
  atlasGroundHeight as ground, atlasRoadAt as roadAt, atlasCanalX, atlasCanalWidth,
  atlasIsWater, atlasInside, atlasPierAt,
} from './AtlasCore.js';
import {configureAtlasLand,configureAtlasWater,configureAtlasDeck} from './AtlasMaterials.js';
import {addQingniuFraming,addYueHorizon,makeBridgeSurface} from './AtlasViews.js';
import {houseWalls,HOUSE_HALF,HOUSE_DEPTH} from './AtlasWalls.js';
import {addYueCrofts} from './AtlasCrofts.js';
import {makeAtlasCanal,YUE_MOORINGS} from './AtlasCanal.js';
import {atlasCrown} from './AtlasCrowns.js';
import {addYueStreets,addYueHerbs} from './AtlasStreet.js';
import {atlasMeshGrade,refineAtlasGrade,makeGradeCover,gradeWindow} from './AtlasGrade.js';
import {YUE_GATES,addWaygateRoof} from './AtlasWaygates.js';
import {makeYueLamps} from './AtlasLamps.js';
import {addAtlasQuays} from './AtlasQuay.js';
import {addYueVerge} from './AtlasVerge.js';
import {addYueEastLane,eastLaneBlend} from './AtlasEastLane.js';

// Adapter owned by world-map; supply the same Three r169 namespace the host
// already uses. Static decorations never mutate formal map or save data.
export function makeAtlasScenery(T, scene, {radius=145,maxTiles=48,tileSize=56}={}) {
  const pi=Math.PI;
  const root=new T.Group(), details=new T.Group();
  root.name='越国同一坐标 · 浏览地图';details.name='村镇和山门';
  root.add(details);scene.add(root);
  const meshMat=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.91,...options});
  const terrainMat=meshMat(0xffffff,{vertexColors:true,flatShading:false,emissive:0x304237,emissiveIntensity:.13});
  const lamps=makeYueLamps(T,root);
  configureAtlasLand(terrainMat,lamps.strength);
  const waterMat=new T.MeshPhongMaterial({vertexColors:true,shininess:54,specular:0x688381});
  const setWaterTime=configureAtlasWater(waterMat,lamps.strength);
  const stock={
    stone:meshMat(0x767e73), darkStone:meshMat(0x4a544e), lightStone:meshMat(0x98a58d),
    beam:meshMat(0x493b32), timber:meshMat(0x8c7355), plaque:meshMat(0x4d3629),
    plaster:meshMat(0xb9ad8f), lime:meshMat(0xc3bba2), roof:meshMat(0x475955),
    roofDeep:meshMat(0x303f3c), thatch:meshMat(0x9d895e), lit:meshMat(0xc97031,{emissive:0x7d3a18,emissiveIntensity:.36}),
    cloth:meshMat(0x695c51), straw:meshMat(0xb39f63), herb:meshMat(0x77845a),
    border:meshMat(0x564930), subsoil:meshMat(0x697b5b),
  };
  const cube=new T.BoxGeometry(1,1,1);
  const woodPole=new T.CylinderGeometry(.57,.72,1,6);
  const pineCone=new T.CylinderGeometry(.06,.71,1,7);
  const rockGeom=new T.DodecahedronGeometry(.7,0);
  const pineLayer=atlasCrown(T,true),canopyGeom=atlasCrown(T,false);
  const tuftGeom=new T.BufferGeometry();
  const blades=[];
  for(let i=0;i<7;i++){
    const k=i*2.39996,r=(i%3)*.26;
    const x=Math.cos(k)*r,z=Math.sin(k)*r, w=.09+(i%4)*.022;
    const h=.50+Math.sin((i+1)*.71)**2*.37;
    blades.push(x-w,0,z,x+w,0,z,x+Math.cos(k)*.27,h,z+Math.sin(k)*.22);
  }
  tuftGeom.setAttribute('position',new T.Float32BufferAttribute(blades,3));tuftGeom.computeVertexNormals();
  const boatGeom=new T.BufferGeometry(), boatPos=[], boatIndex=[];
  // Flat floor and rising ends, not a scaled stone; swells midship in a
  // regular cross section and closed ends read at water level.
  for(let j=0;j<=12;j++){
    const t=j/12,z=(t-.5)*5.4,a=.15+.88*Math.sin(Math.PI*t)**.76;
    const y=.42+.25*Math.pow(Math.abs(t-.5)*2.,2.7);
    boatPos.push(-a,y,z,-a*.62,.06,z,a*.62,.06,z,a,y,z);
    if(j>0)for(let i=0;i<3;i++){const n=(j-1)*4+i,m=n+4;boatIndex.push(n,n+1,m,n+1,m+1,m);}
  }
  boatGeom.setAttribute('position',new T.Float32BufferAttribute(boatPos,3));boatGeom.setIndex(boatIndex);boatGeom.computeVertexNormals();
  const hutRoof=new T.BufferGeometry();
  hutRoof.setAttribute('position',new T.Float32BufferAttribute([
   -1,0,-.7, 1,0,-.7, 1,1,0, -1,0,-.7, 1,1,0, -1,1,0,
   -1,1,0, 1,1,0, 1,0,.7, -1,1,0, 1,0,.7, -1,0,.7,
   -1,0,-.7,-1,1,0,-1,0,.7, 1,0,-.7,1,0,.7,1,1,0,
  ],3));
  hutRoof.computeVertexNormals();
  stock.roof.side=T.DoubleSide;stock.thatch.side=T.DoubleSide;stock.roofDeep.side=T.DoubleSide;stock.beam.side=T.DoubleSide;
  const dirt=new T.Color(0xa59472), laneStone=new T.Color(0x919287), bank=new T.Color(0x78765b),
        flat=new T.Color(0x789065), mature=new T.Color(0x536d55), high=new T.Color(0x697971),
        maple=new T.Color(0x8d8054), shadow=new T.Color(0x476151);
  const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
  const fade=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u);};
  const hash=(a,b,c=0)=>{
    let n=Math.imul((a|0)^0x23e41149,0x27d4eb2d)^Math.imul((b|0)^0x713eb491,0xa3c593bd)^Math.imul((c|0)+5,0x1f123bb5);
    n^=n>>>15;n=Math.imul(n,0x85ebca6b);n^=n>>>13;n=Math.imul(n,0xc2b2ae35);n^=n>>>16;
    return (n>>>0)/4294967296;
  };
  function colorAt(x,z,y,road){
    const noise=.5+.23*Math.cos(x*.118+z*.072)+.18*Math.sin(z*.169-x*.143)+.09*Math.sin(x*.283+z*.193);
    const t=new T.Color().copy(flat).lerp(mature,clamp(noise)).lerp(high,fade(27,79,y)*.47);
    if(z<-270&&x>0)t.lerp(maple,fade(270,418,-z)*.52);
    if(x<-115&&z<-20)t.lerp(shadow,.22);
    const dx=Math.abs(x-atlasCanalX(z)), w=atlasCanalWidth(z);
    t.lerp(bank,1-fade(w-2,w+10,dx));
    if(road)t.lerp(road.s.road.id==='canal-street'?laneStone:dirt,1-fade(road.s.road.width*.77,road.s.road.width+1.7,road.distance));
    return t.multiplyScalar(.85+.25*noise);
  }
  function geo(pos,col,ind){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(ind);g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  function grid(x0,z0,x1,z1,nx,nz,drop,roadColors){
    const pos=[],col=[],ind=[],mix=[],warm=[];
    const refine=roadColors&&drop===0&&nx===nz&&x1-x0===nx*2&&z1-z0===nz*2&&
      gradeWindow(x0,z0,x1,z1);
    const distances=refine?new Float64Array((nx+1)*(nz+1)):null;
    function vertex(x,z,y){
      const index=pos.length/3;
      const road=roadColors?roadAt(x,z):null;
      if(distances&&index<distances.length)distances[index]=road.distance;
      const c=colorAt(x,z,y,road);
      pos.push(x,y-drop,z);col.push(c.r,c.g,c.b);
      warm.push(lamps.sample(x,y,z));
      const lane=road?1-fade(road.s.road.width*.75,road.s.road.width+1.7,road.distance):0;
      const [east,lateral]=eastLaneBlend(x,z,road);
      mix.push(lane,road?.s.road.id==='canal-street'?lane:0,east,lateral);
      return index;
    }
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const x=x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz;
      vertex(x,z,refine?atlasMeshGrade(x,z):ground(x,z));
    }
    if(refine)refineAtlasGrade(x0,z0,nx,pos,distances,vertex,ind);
    else for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const a=j*(nx+1)+i,b=a+(nx+1);
      ind.push(a,b,a+1,a+1,b,b+1);
    }
    const geometry=geo(pos,col,ind);
    geometry.setAttribute('qyAtlasLight',new T.Float32BufferAttribute(warm,1));
    geometry.setAttribute('qyAtlasMix',new T.Float32BufferAttribute(mix,4));return geometry;
  }
  const b=ATLAS_BOUNDS;
  // Keep only the uncovered part of the lowland and its open edge.
  // A second broad surface must not cut through a narrow road below.
  const lowland=new T.Mesh(grid(b.west,b.north,b.east,b.south,75,94,.55,true),terrainMat);
  lowland.geometry.index.setUsage(T.DynamicDrawUsage);
  const coverLowland=makeGradeCover(lowland.geometry,b,75,94,tileSize);
  lowland.name='远地形底网';lowland.receiveShadow=true;root.add(lowland);
  const horizon=addYueHorizon(T,root);
  const brightSky=new T.Color(0xffffff),nightSky=new T.Color(0x415a7d);
  const brownDeck=meshMat(0x907556,{roughness:.89,emissive:0x3a2c20,emissiveIntensity:.13});
  const slateDeck=meshMat(0x899186,{roughness:.94,emissive:0x304139,emissiveIntensity:.12});
  configureAtlasDeck(brownDeck);configureAtlasDeck(slateDeck,true);
  function mesh(g,m,x,y,z,sx,sy,sz,k=0,o=details){
    const a=new T.Mesh(g,m);a.position.set(x,y,z);a.scale.set(sx,sy,sz);a.rotation.y=k;
    a.receiveShadow=true;o.add(a);return a;
  }
  const box=(m,x,y,z,sx,sy,sz,k=0,o=details)=>mesh(cube,m,x,y,z,sx,sy,sz,k,o);
  function newLocal(name,x,z,heading=0){
    const g=new T.Group();g.name=name;g.position.set(x,ground(x,z),z);g.rotation.y=heading;details.add(g);return g;
  }
  // The track is part of the physically shared terrain, not a raised
  // ribbon. This keeps bends and town cross-streets free of seam plates.
  function buildBridge(s){
    const [x,z,y]=s.a;
    const cx=x+s.dx/2,cz=z+s.dz/2,heading=-Math.atan2(s.dz,s.dx);
    const g=new T.Group();g.name='运河上的实体桥';g.position.set(cx,y,cz);g.rotation.y=heading;
    details.add(g);
    const w=s.road.width, len=s.len, stoneBridge=s.road.id==='canal-street';
    box(stoneBridge?stock.stone:stock.beam,0,-.31,0,len,.58,w*2,0,g);
    // One aligned shaded top replaces separate nearly coplanar boxes.
    // The visible dark seams are antialiased wood/stone joins, not deleted
    // geometry or dots. Walk height still comes from AtlasCore only.
    const topMat=stoneBridge?slateDeck:brownDeck;
    const span=mesh(makeBridgeSurface(T,len,w),topMat,0,.006,0,1,1,1,0,g);
    span.name=stoneBridge?'嘉元桥 · 錾石桥面':'青牛桥 · 河松木板';
    const n=Math.ceil(len/1.3);
    for(let i=0;i<n;i+=4){
      const x=-len/2+(i+.5)*len/n;
      for(const z of [-w,w]){
        const stone=stoneBridge?stock.stone:stock.beam;
        box(stone,x,.48,z,.26,1.2,.26,0,g);
        box(stoneBridge?stock.lightStone:stock.timber,x,1.08,z,.34,.14,.34,0,g);
        if(i%12===0||i===Math.floor((n-1)/4)*4){
          box(stone,x,1.19,z,.50,.08,.50,0,g);
          mesh(woodPole,stock.lit,x,1.43,z,.42,.43,.42,0,g);
          box(stock.roofDeep,x,1.67,z,.58,.085,.58,0,g);
          mesh(pineCone,stock.roof,x,1.83,z,.62,.27,.62,pi/4,g);
        }
      }
    }
    for(const z of [-w,w]){
      box(stoneBridge?stock.stone:stock.beam,0,.61,z,len,.22,.2,0,g);
      box(stoneBridge?stock.lightStone:stock.timber,0,.27,z,len,.13,.19,0,g);
    }
    for(const x of [-len*.33,0,len*.33]){
      box(stock.darkStone,x,-2.3,0,1.54,4.5,w*.92,0,g);
      box(stock.lightStone,x,-.59,0,2.0,.43,w*1.08,0,g);
    }
  }
  ATLAS_BRIDGES.forEach(buildBridge);
  addQingniuFraming(T,root,radius<120);
  // Both bridges run east–west. Route planning and physical collision use
  // the same four rail boxes, including the corner clearance at each end.
  const obstructions=ATLAS_BRIDGES.flatMap(s=>{
    const z=(s.a[1]+s.b[1])*.5,w=s.road.width;
    const x0=Math.min(s.a[0],s.b[0])+.28,x1=Math.max(s.a[0],s.b[0])-.28;
    return [z-w,z+w].map(edge=>({
      x0,x1,z0:edge-.105,z1:edge+.105,y0:s.a[2]-.44,y1:s.a[2]+.84,
    }));
  });
  function obstruct(x,z,w,d,bottom,top,heading=0){
    const a=Math.abs(Math.cos(heading)), b=Math.abs(Math.sin(heading));
    const hx=.5*(a*w+b*d),hz=.5*(b*w+a*d);
    // Reserve every signposted road. Scenery close enough to a path is
    // sight-line decoration, not an inflated collision hull across it.
    if(roadAt(x,z).distance<Math.min(hx,hz)+1.5)return;
    obstructions.push({x0:x-hx,z0:z-hz,x1:x+hx,z1:z+hz,y0:bottom,y1:top});
  }
  const crofts=[];
  function tiledRoof(name,x,z,heading,scale,tint=stock.roof,wall=stock.plaster){
    const g=newLocal(name,x,z,heading);g.scale.setScalar(scale);
    const c=Math.cos(heading),u=Math.sin(heading);
    // Extend the visible footing into the actual ground under all four
    // corners. Centre-only grounding leaves hillside houses floating at
    // one eave when the path turns through a sloped high-resolution tile.
    let foot=Infinity,high=-Infinity;
    for(const lx of [-4.7,0,4.7])for(const lz of [-2.95,0,2.95]){
      const height=ground(x+(lx*c+lz*u)*scale,z+(lz*c-lx*u)*scale);
      foot=Math.min(foot,height);high=Math.max(high,height);
    }
    // The downhill footing cannot be walked under. On the uphill side,
    // cover the step tolerance without blocking above the ridge.
    const y0=foot-.26,y1=Math.max(g.position.y+3.05*scale+.405,
      Math.min(high+.64,g.position.y+4.92*scale+.415));
    obstructions.push(...houseWalls(x,z,heading,scale,y0,y1));
    const apron=Math.max(.52,(g.position.y-foot)/scale+.59);
    if(tint===stock.thatch&&name.startsWith('山村'))crofts.push({group:g,apron});
    box(stock.darkStone,0,.44-apron*.5,0,9.37,apron,5.88,0,g);
    box(stock.stone,0,.39,0,9.42,.16,5.94,0,g);
    box(wall,0,1.64,0,HOUSE_HALF*2,2.74,HOUSE_DEPTH*2,0,g);
    for(const z of [-2.425,2.425]){
      box(stock.beam,0,2.98,z,8.8,.3,.21,0,g);
      for(const x of [-3.9,-1.6,1.6,3.9])box(stock.beam,x,1.7,z,.21,3,.19,0,g);
    }
    for(const x of [-4.142,4.142]){
      box(stock.beam,x,2.98,0,.21,.3,5.03,0,g);
      box(stock.beam,x,1.84,0,.25,.89,1.14,0,g);
    }
    box(stock.beam,0,1.34,2.435,1.32,2.22,.15,0,g);
    box(stock.darkStone,0,.4,2.78,1.56,.2,.78,0,g);
    for(const x of [-2.65,2.65]){
      box(stock.beam,x,1.76,2.451,1.13,.8,.15,0,g);
      for(let i=-1;i<=1;i++)box(stock.timber,x+i*.24,1.76,2.537,.043,.71,.067,0,g);
      box(stock.timber,x,1.76,2.54,1.01,.05,.066,0,g);
    }
    mesh(hutRoof,tint,0,3.16,0,4.87,1.53,4.12,0,g);
    box(stock.roofDeep,0,4.68,0,10.08,.19,.19,0,g);
    for(const z of [-2.91,2.91])box(stock.roofDeep,0,3.15,z,10.02,.16,.17,0,g);
    const rib=tint===stock.thatch?stock.straw:stock.roofDeep;
    // Fore/aft ceramic ribs give roof slopes dimension at street distance.
    for(let k=-9;k<=9;k+=2)for(const d of [-1,1]){
      const rr=box(rib,k*.47,3.97,d*1.39,.066,.043,3.18,0,g);
      rr.rotation.x=d*.493;
    }
    for(const k of [-4.80,4.80]){
      const crest=box(stock.roofDeep,k,4.77,0,.58,.15,.22,0,g);crest.rotation.z=k<0?-.26:.26;
    }
    for(const k of [-2.34,2.34]){
      box(stock.beam,k,2.6,2.58,.11,.11,.32,0,g);
      mesh(woodPole,stock.lit,k,2.39,2.76,.21,.36,.21,0,g);
    }
    return g;
  }
  function plaqueVisual(label,g,width,height,x,y,z){
    if(typeof document==='undefined')return;
    const c=document.createElement('canvas');c.width=384;c.height=106;
    const ctx=c.getContext('2d');if(!ctx)return;
    ctx.fillStyle='#473629';ctx.fillRect(0,0,c.width,c.height);
    ctx.strokeStyle='#a08760';ctx.lineWidth=3;ctx.strokeRect(5,5,374,96);
    ctx.fillStyle='#ebd7a2';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='33px "Noto Serif CJK SC",serif';ctx.fillText(label,192,54,352);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:tex,side:T.FrontSide}));
    mesh.position.set(x,y,z);g.add(mesh);
    return mesh;
  }
  function gate(spec){
    const {name,x,z,yaw,scale,feet}=spec;
    const g=newLocal(name,x,z,yaw);g.scale.setScalar(scale);
    for(const {side:s,x:ox,z:oz,y:oy,lift} of feet){
      obstruct(ox,oz,1.31*scale,1.31*scale,oy-.31,g.position.y+4.4*scale,yaw);
      const heel=Math.min(-.23,lift-.32);
      box(stock.stone,s*3.55,(heel+.58)*.5,0,1.4,.58-heel,1.45,0,g);
      box(stock.beam,s*3.55,2.52,0,.6,4.41,.66,0,g);
      box(stock.timber,s*3.55,4.68,0,1.26,.31,.98,0,g);
      box(stock.stone,s*3.55,.71,0,1.0,.34,1.03,0,g);
      for(const d of [-1,1]){
        box(stock.beam,s*3.55,2.91,d*.64,.14,.12,1,0,g);
        box(stock.timber,s*3.55,2.73,d*1.08,.052,.34,.054,0,g);
        mesh(woodPole,stock.lit,s*3.55,2.16,d*1.08,.48,.80,.48,0,g);
        for(const y of [1.75,2.57])mesh(woodPole,stock.beam,s*3.55,y,d*1.08,.42,.10,.42,0,g);
        box(stock.timber,s*3.55,1.56,d*1.08,.026,.32,.026,0,g);
      }
    }
    box(stock.beam,0,4.32,0,8.76,.52,.74,0,g);
    for(const d of [-1,1]){
      box(stock.plaque,0,3.87,d*.451,3.21,.82,.17,0,g);
      const board=plaqueVisual(name.split(' · ')[0],g,3.06,.74,0,3.87,d*.546);
      if(board&&d<0)board.rotation.y=Math.PI;
      box(stock.timber,0,3.43,d*.551,3.3,.095,.075,0,g);
    }
    addWaygateRoof(T,g,spec,radius<120);
    return g;
  }
  function sign(label,x,z,yaw){
    const g=newLocal(label,x,z,yaw);
    box(stock.beam,0,.86,0,.14,1.72,.19,0,g);
    box(stock.plaque,.2,1.53,0,1.04,.34,.17,0,g);
    const labelMesh=plaqueVisual(label,g,1.47,.346,.20,1.53,.098);
    if(labelMesh){
      const back=new T.Mesh(labelMesh.geometry,labelMesh.material);back.rotation.y=Math.PI;back.position.set(.20,1.53,-.098);g.add(back);
    }
    return g;
  }
  function fence(x,z,n,heading){
    const g=newLocal('乡野竹篱',x,z,heading);
    for(let i=0;i<=n;i++){
      box(stock.beam,i*1.18,.53,0,.102,1.12+(i%2)*.12,.104,0,g);
      if(i<n)for(const y of [.32,.79])box(stock.timber,(i+.5)*1.18,y,0,1.23,.075,.085,0,g);
    }
  }
  function palms(){
    tiledRoof('山村 · 青篱土屋',221.5,-152,-.77,1.12,stock.thatch);
    tiledRoof('山村 · 草棚',213,-130,-1.43,.79,stock.thatch);
    tiledRoof('山村 · 西屋',223.5,-140,-1.95,.85,stock.thatch);
    tiledRoof('山村 · 半间农舍',192,-163,.36,.81,stock.thatch);
    fence(204,-157,7,Math.PI*.071);fence(187,-135,6,Math.PI*.085);
    fence(195,-121,8,Math.PI*.054);
    sign('山边小村',203,-141,.68);
    for(const [x,z,a,s] of [[51.8,-148,.02,.92],[69.6,-153,.19,1.04],[82,-151,-.34,.93],[48,-130,2.97,.87],[67,-124,3.21,.91],[86,-126,2.41,.79]])tiledRoof('青牛镇 · 民居',x,z,a,s);
    YUE_GATES.forEach(gate);sign('青牛镇',91,-132,.65);
    tiledRoof('七玄门 · 山台',-141,-170,.22,1.14,stock.roofDeep,stock.lime);
    tiledRoof('七玄门 · 偏廊',-129,-171,.11,.88,stock.roofDeep,stock.lime);
    sign('七玄门',-115,-151,pi/2);
    tiledRoof('神手谷 · 药庐',-182.6,-76.8,3.1,1.23,stock.thatch);
    tiledRoof('神手谷 · 小棚',-174,-80,-.43,.63,stock.thatch);
    addYueHerbs(T,details,radius<120,tileSize);sign('神手谷',-178,-91,pi/2);
    tiledRoof('松岭驿 · 栈舍',-97,28,-1.05,.92);
    sign('松岭驿',-105,34,.8);
    // Leave the east-bank cross street open at x≈167. The two western
    // rows turn inland at the bend instead of ending in the canal.
    for(let i=0;i<4;i++){
      tiledRoof('嘉元西市 · 临河铺',75+i*8.7,205+.63*Math.cos(i),3.14,.84,stock.roofDeep,stock.lime);
      tiledRoof('嘉元西市 · 临街宅',73+i*8.4,181+.77*Math.sin(i),-.065,.82,stock.roofDeep,stock.lime);
    }
    tiledRoof('嘉元西市 · 临河铺',109.2,212.2,3.14,.84,stock.roofDeep,stock.lime);
    tiledRoof('嘉元西市 · 临街宅',92,172,0,.82,stock.roofDeep,stock.lime);
    const offices=[157.6,177.3,185.9,194.5,203.1];
    offices.forEach((x,i)=>tiledRoof('嘉元东市 · 船行',x,210+.61*Math.cos(i),3.11+.034*Math.sin(i),.82,stock.roofDeep,stock.lime));
    sign('嘉元西市',74,187,.68);sign('嘉元码头',169,224,2.71);
    for(const {index:i,x,z,yaw} of YUE_MOORINGS){
      const boat=mesh(boatGeom,stock.beam,x,5.17,z,.83,.83,.82,yaw);
      boat.receiveShadow=false;
      box(stock.timber,x,5.50,z,.93,.082,2.65,yaw);
      if(i<3){
        box(stock.beam,x,6.07,z+.14,.082,1.88,.093,yaw);
        box(stock.cloth,x-.02,6.38,z+.14,.033,1.08,1.45,yaw+.01);
      }
    }
    tiledRoof('太岳山 · 半山外亭',78,-423,.18,.96,stock.roofDeep,stock.lime);
    tiledRoof('太岳山 · 山口偏殿',90,-424,.29,.85,stock.roofDeep,stock.lime);
    sign('黄枫谷外',89,-402,pi);
    for(const [label,x,z,a] of [
      ['青牛镇',34,-145,.12],['松岭驿',-116,-63,.25],['嘉元城',-60,103,.64],
      ['太岳山',38,-197,.17],['神手谷',-163,-136,2.91]
    ])sign(label,x,z,a);
  }
  palms();
  addYueEastLane(T,root,radius<120,tileSize);
  const verge=addYueVerge(T,root,radius<120,tileSize);

  // Keep static architecture under a handful of batches per neighborhood
  // instead of one hundreds of draw calls for tiled roofs and wall beams.
  const batchMap=new Map(), removed=[],cast=addYueStreets(T,details,radius<120,obstruct,tileSize);
  cast.push(addAtlasQuays(T,details,radius<120,obstruct,(x,y,z)=>{
    box(stock.beam,x,y-.205,z,.29,.046,.29);
    box(stock.lit,x,y,z,.225,.36,.225);
    box(stock.roofDeep,x,y+.205,z,.32,.06,.32);
  }));
  const solid=meshMat(0xffffff),twoSided=meshMat(0xffffff,{side:T.DoubleSide});
  const palette=new Set(Object.values(stock));
  const signs=[],rootInverse=new T.Matrix4(), placeMatrix=new T.Matrix4();
  root.updateMatrixWorld(true);rootInverse.copy(root.matrixWorld).invert();
  const anchor=new T.Vector3();
  const croft=addYueCrofts(T,details,radius<120,crofts);
  cast.push(croft);
  details.traverse((mesh)=>{
    if(!mesh.isMesh||!mesh.geometry||!mesh.material)return;
    if(!palette.has(mesh.material)){
      if(mesh.material.map)signs.push([mesh,mesh.getWorldPosition(new T.Vector3())]);
      return;
    }
    placeMatrix.multiplyMatrices(rootInverse,mesh.matrixWorld);
    anchor.setFromMatrixPosition(placeMatrix);
    const cluster=Math.floor(anchor.x/34)+'/'+Math.floor(anchor.z/34);
    // All non-emissive stock shared the same finish. Keep one mesh for
    // each shape per cell and encode paint in instanceColor, not draw calls.
    const lamp=mesh.material===stock.lit;
    if(lamp)lamps.add(anchor);
    const material=lamp?stock.lit:(mesh.geometry===boatGeom||mesh.geometry===hutRoof?twoSided:solid);
    const key=cluster+':'+mesh.geometry.id+':'+material.id;
    let batch=batchMap.get(key);
    if(!batch)batchMap.set(key,batch={geometry:mesh.geometry,material,matrices:[],paint:[]});
    batch.matrices.push(placeMatrix.clone());
    if(!lamp)batch.paint.push(mesh.material.color);
    removed.push(mesh);
  });
  for(const m of removed)m.removeFromParent();
  for(const batch of batchMap.values()){
    const m=new T.InstancedMesh(batch.geometry,batch.material,batch.matrices.length);
    batch.matrices.forEach((a,i)=>{
      m.setMatrixAt(i,a);
      if(batch.paint[i])m.setColorAt(i,batch.paint[i]);
    });
    m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
    m.receiveShadow=true;m.computeBoundingSphere();details.add(m);
    if(m.geometry===cube||m.geometry===hutRoof)cast.push(m);
  }
  lamps.build();
  const water=makeAtlasCanal(T,waterMat,lamps);root.add(water);
  const colors={
    bark:meshMat(0x59473a), pine:meshMat(0x4b7156,{emissive:0x22382c,emissiveIntensity:.23}),
    fall:meshMat(0xaa744a,{emissive:0x4d2e15,emissiveIntensity:.23}), leaves:meshMat(0x698c58,{emissive:0x2c4127,emissiveIntensity:.22}),
    rock:meshMat(0x6d766c), grass:meshMat(0x7f9a66,{side:T.DoubleSide,emissive:0x2b3d25,emissiveIntensity:.19}),
    reed:meshMat(0xafa373,{side:T.DoubleSide}), scrub:meshMat(0x788d60,{emissive:0x2f3923,emissiveIntensity:.24}),
  };
  for(const m of [colors.pine,colors.fall,colors.leaves,colors.scrub])m.vertexColors=true;
  const catalogs=[woodPole,pineLayer,canopyGeom,rockGeom,tuftGeom];
  const cloud=new T.Object3D();
  const nearSet=new Map();
  const normalizeTile=(i,j)=>[b.west+i*tileSize,b.north+j*tileSize];
  const ni=Math.ceil((b.east-b.west)/tileSize),nj=Math.ceil((b.south-b.north)/tileSize);
  function loadTile(i,j){
    if(i<0||j<0||i>=ni||j>=nj)return;
    const key=i+':'+j;
    if(nearSet.has(key))return;
    const [x0,z0]=normalizeTile(i,j),x1=Math.min(b.east,x0+tileSize),z1=Math.min(b.south,z0+tileSize);
    const group=new T.Group();group.name='流式地形 '+key;
    const groundMesh=new T.Mesh(grid(x0,z0,x1,z1,28,28,0,true),terrainMat);
    groundMesh.receiveShadow=true;group.add(groundMesh);
    const batches=new Map();
    function prop(g,m,x,y,z,a,h,w,r=0,val=1){
      const key=catalogs.indexOf(g)+':'+m.id;
      let pack=batches.get(key);
      if(!pack)batches.set(key,pack={g,m,pos:[],shade:[]});
      cloud.position.set(x,y,z);cloud.scale.set(a,h,w);cloud.rotation.set(0,r,0);
      cloud.updateMatrix();pack.pos.push(cloud.matrix.clone());pack.shade.push(val);
    }
    for(let r=0;r<12;r++)for(let c=0;c<12;c++){
      const sx=i*12+c,sz=j*12+r;
      const x=x0+(c+.13+.74*hash(sx,sz,4))*(x1-x0)/12;
      const z=z0+(r+.13+.74*hash(sx,sz,5))*(z1-z0)/12;
      const road=roadAt(x,z);
      if(!atlasInside(x,z,1.4)||atlasIsWater(x,z)||atlasPierAt(x,z)||road.distance<road.s.road.width+.58)continue;
      const y=ground(x,z), kind=hash(sx,sz,9), yaw=hash(sx,sz,10)*Math.PI*2;
      const nearRoad=road.distance<road.s.road.width+3.85;
      if(nearRoad){
        if(kind<.84)prop(tuftGeom,colors.grass,x,y,z,.76,.49+kind*.41,.75,yaw,.93+kind*.19);
        continue;
      }
      if(ATLAS_PLACES.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius*1.14))continue;
      const shade=.79+.36*hash(sx,sz,11);
      const dx=Math.abs(x-atlasCanalX(z))-atlasCanalWidth(z);
      if(dx<9&&y<9.4){
        if(kind<.68)prop(tuftGeom,colors.reed,x,y,z,.68,.97,.74,yaw,shade);
        continue;
      }
      if(kind<.086){
        const k=.34+hash(sx,sz,12)*1.66;
        prop(rockGeom,colors.rock,x,y+.35*k,z,k,k*.8,k*.96,yaw,shade);
      }else if(kind<.30&&(y>13||z<-185)){
        const h=2.8+4.6*hash(sx,sz,14);
        const fall=z<-255&&x>-2&&kind<.26;
        const broad=fall||z>-120&&hash(sx,sz,15)<.69;
        prop(woodPole,colors.bark,x,y+h*.44,z,.16+h*.026,h*.88,.17+h*.026,yaw,shade*.85);
        if(broad){
          const leaf=fall?colors.fall:colors.leaves;
          prop(canopyGeom,leaf,x,y+h*.91,z,h*.49,h*.42,h*.56,yaw,shade);
          prop(canopyGeom,leaf,x+Math.cos(yaw)*h*.22,y+h*.75,z+Math.sin(yaw)*h*.22,h*.43,h*.39,h*.41,yaw+1.71,shade*.84);
          prop(canopyGeom,leaf,x-Math.cos(yaw)*h*.26,y+h*.81,z-Math.sin(yaw)*h*.23,h*.42,h*.32,h*.42,yaw-1.49,shade*.89);
        }else{
          for(let n=0;n<4;n++){
            const reach=(.405-n*.052)*h*(.89+hash(sx,sz,17+n)*.19);
            const turn=yaw+n*2.39,arm=h*(.09-.019*n);
            prop(pineLayer,colors.pine,x+Math.sin(turn)*arm,y+h*(.516+n*.142),
              z+Math.cos(turn)*arm,reach,h*.376,reach*.89,turn,shade*(.89+n*.07));
          }
        }
      }else if(kind<.72){
        const h=.38+hash(sx,sz,13)*.61;
        if(kind<.42)prop(canopyGeom,colors.scrub,x,y+.12*h,z,.53+h,.56*h,.40+h,yaw,shade);
        else prop(tuftGeom,colors.grass,x,y,z,.72+h*.58,h*.66,.60+h*.56,yaw,shade);
      }
    }
    for(const pack of batches.values()){
      const m=new T.InstancedMesh(pack.g,pack.m,pack.pos.length);
      const c=new T.Color();
      for(let i=0;i<pack.pos.length;i++){m.setMatrixAt(i,pack.pos[i]);m.setColorAt(i,c.setScalar(pack.shade[i]));}
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
      m.computeBoundingSphere();group.add(m);
    }
    root.add(group);nearSet.set(key,{group,i,j,groundMesh});
  }
  let lastTileX=Infinity,lastTileZ=Infinity,settled=false;
  function update(x,z,initial=false,time=0,night=0){
    setWaterTime(time);
    lamps.update(night,time);
    horizon.material.color.lerpColors(brightSky,nightSky,night);
    stock.lit.emissiveIntensity=.36+night*(6.22+.18*Math.cos(time*2.37));
    // Watch the water and lamps continuously, not the tile queue. A still
    // camera must, however, finish streaming all pending tiles before idle.
    if(!initial&&settled&&(x-lastTileX)**2+(z-lastTileZ)**2<.64)return;
    lastTileX=x;lastTileZ=z;
    // The smallest seed heads are sub-pixel from the far river bank.
    const strip=verge.geometry.boundingSphere;
    verge.visible=(x-strip.center.x)**2+(z-strip.center.z)**2<(strip.radius+(radius<120?86:136))**2;
    // Cull plaque lettering before it is smaller than a stroke. The modelled
    // timber signs and gate walls remain visible on the horizon.
    for(const [mesh,at] of signs)mesh.visible=(x-at.x)**2+(z-at.z)**2<(radius<120?64:99)**2;
    const ridge=croft.geometry.boundingSphere;
    croft.visible=(x-ridge.center.x)**2+(z-ridge.center.z)**2<(ridge.radius+(radius<120?67:110))**2;
    // Only nearby building silhouettes touch the mobile shadow atlas.
    for(const m of cast){
      const s=m.boundingSphere??m.geometry.boundingSphere;
      const dx=x-s.center.x,dz=z-s.center.z;
      m.castShadow=dx*dx+dz*dz<(s.radius+(radius<120?36:74))**2;
    }
    const [ix,iz]=[Math.floor((x-b.west)/tileSize),Math.floor((z-b.north)/tileSize)];
    const r=radius/tileSize,n=Math.ceil(r);
    const wanted=[];
    for(let i=Math.max(0,ix-n);i<=Math.min(ni-1,ix+n);i++)for(let j=Math.max(0,iz-n);j<=Math.min(nj-1,iz+n);j++){
      const [tx,tz]=normalizeTile(i,j);
      const distance=Math.hypot(x-(tx+.5*tileSize),z-(tz+.5*tileSize));
      if(distance<=radius+tileSize*.61)wanted.push({i,j,distance});
    }
    wanted.sort((a,b)=>a.distance-b.distance);
    const active=wanted.slice(0,maxTiles), safe=new Set(active.map(({i,j})=>i+':'+j));
    let budget=initial?12:2,changed=false;
    for(const {i,j} of active){
      if(budget<=0)break;
      if(!nearSet.has(i+':'+j)){loadTile(i,j);budget--;changed=true;}
    }
    settled=budget>0;
    // Never evict a still-prioritized tile merely because it is oldest.
    const stale=[];
    for(const [key,t] of nearSet){
      if(safe.has(key))continue;
      const [tx,tz]=normalizeTile(t.i,t.j);
      stale.push({key,t,dist:Math.hypot(x-(tx+.5*tileSize),z-(tz+.5*tileSize))});
    }
    stale.sort((a,b)=>b.dist-a.dist);
    for(const {key,t,dist} of stale){
      if(dist<=radius+tileSize*1.25&&nearSet.size<=maxTiles)break;
      // Tile geometry belongs to this tile. Plant shapes and materials are
      // shared, but instance matrices and colours are unique GPU allocations.
      for(const child of t.group.children)if(child.isInstancedMesh)child.dispose();
      t.groundMesh.geometry.dispose();t.group.removeFromParent();nearSet.delete(key);changed=true;
    }
    if(changed)coverLowland(nearSet);
  }
  function dispose(){
    const geometries=new Set(),materials=new Set();
    root.traverse(item=>{
      if(item.isInstancedMesh)item.dispose();
      if(item.geometry)geometries.add(item.geometry);
      if(item.material)materials.add(item.material);
    });
    for(const g of geometries)g.dispose();
    for(const m of materials){if(m.map)m.map.dispose();m.dispose();}
    for(const m of Object.values(stock))if(!materials.has(m))m.dispose();
    for(const m of Object.values(colors))if(!materials.has(m))m.dispose();
    for(const g of [cube,woodPole,pineCone,pineLayer,rockGeom,canopyGeom,hutRoof,boatGeom,tuftGeom])if(!geometries.has(g))g.dispose();
    root.removeFromParent();nearSet.clear();
  }
  return {root,water,update,dispose,obstructions,get activeTiles(){return nearSet.size;}};
}
