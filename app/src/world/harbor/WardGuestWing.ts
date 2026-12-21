/**
 * East-facing guest wing. An optional scene add-on, not a second map.
 * Coordinates here are metres relative to the original garden (not to the
 * bed). Pass the same origin as makeWardInterior. Returned anchors and AABBs
 * are in world space. The caller registers the colliders once, BY REFERENCE,
 * and removes them on unload. No story, save, camera, or player writes here.
 */
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {makeWardWingLight} from './WardWingLight';
import {PLAYER_HEIGHT,PLAYER_RADIUS} from '../../engine/BodyContact';
import type {Collider} from '../../types';
import {WardAtelier} from './WardAtelier';
import {V,PI,abs,sin,cos,rot,patch,texture,seedGenerator,type XYZ} from './HarborKit';

const x=-15.55,z=-28.7,doorX=-13.25,gap=.79,doorH=2.26,depth=.109;
const north=-30.72,south=-26.68;
const front=0x5c3024,oak=0x854b2d,edge=0x452922,gilt=0xb58242,pale=0xe9e2c7;
const duration=.40;
type Feet=T.Vector3|readonly T.Vector3[];
type Lens={eye:T.Vector3;focus:T.Vector3;fov:number};

export interface WardGuestWing {
 readonly root:T.Group;
 readonly colliders:Collider[];
 /** Two moving leaf boxes, north first. Included in colliders. */
 readonly panels:readonly [Collider,Collider];
 /** Standing marks on the original floor; bed and basin are beside the props. */
 readonly entry:T.Vector3;
 readonly bed:T.Vector3;
 readonly basin:T.Vector3;
 readonly outside:T.Vector3;
 readonly threshold:T.Vector3;
 /** Closed door's north ring: right hand leaf seen from the garden, y = origin.y + 1.28. */
 readonly pointOfKnock:T.Vector3;
 readonly doorNormal:T.Vector3;
 readonly shots:Record<'arrival'|'bed'|'basin'|'exit',Lens>;
 readonly slide:number;
 readonly open:boolean;
 readonly blocked:boolean;
 /** Repeatable target. Instant restore also obeys the occupied sill. */
 setDoor(open:boolean,feet?:Feet,instant?:boolean):void;
 /** Delta seconds (not absolute time). Supply the current player and other walkers. */
 update(dt:number,feet?:Feet,night?:number):void;
 contains(feet:T.Vector3):boolean;
 dispose():void;
}

function envelope(k:WardAtelier){
 const wall=(a:number,b:number,c:number,d:number)=>k.solid(a,-.04,b,c,2.8,d);
 wall(-17.77,z,.16,4.2);
 for(const side of [-1,1]){
  wall(x,z+2.02*side,4.60,.16);
  wall(doorX,z+side*(2.10+gap)/2,.236,2.10-gap);
 }
 k.solid(doorX,doorH,z,.236,2.76-doorH,gap*2);
 k.solid(x,2.76,z,4.72,1.18,4.2);
 // The furniture has non-mantleable solid sides. The original terrain
 // remains the only floor; no stacked landing, snap, or raised sill.
 k.solid(-17.095,0,-29.45,1.21,.646,2.18);
 k.solid(-15.14,0,-27.11,1.16,.943,.61);
 const panels=[-1,1].map(side=>{
  k.solid(doorX,0,z+side*gap*.5,2*depth,doorH,gap);
  return k.colliders[k.colliders.length-1];
 }) as [Collider,Collider];
 return panels;
}

/** Only the few non-colliding grass and firefly cards that intersect
 * the new floor or its sill. No garden-wide material change or altered RNG.
 * Keep the original matrices byte-for-byte restorable when this add-on leaves. */
function clearTurf(court:T.Object3D|undefined,origin:T.Vector3){
 const undo:(()=>void)[]=[];
 if(court){
  court.updateWorldMatrix(true,true);
  const plot=new T.Box3(new V(-17.85,-.1,-30.8),new V(-13.14,1.5,-26.60)).translate(origin);
  const sill=new T.Box3(new V(-13.36,-.1,z-gap),new V(-12.21,1.5,z+gap)).translate(origin);
  // Existing firefly shader adds [sin(t),.25*cos(t),.896*sin(t)].
  const moths=plot.clone().expandByVector(new V(1,.25,.896));moths.max.y=origin.y+2.76;
  const m=new T.Matrix4(),bounds=new T.Box3();
  court.traverse(o=>{
   if(!(o instanceof T.InstancedMesh)||(o.name!=='芳圃 · 草木'&&o.name!=='流萤'))return;
   const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();
   const saved:[number,T.Matrix4][]=[];
   for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,m);
    bounds.copy(g.boundingBox!).applyMatrix4(m).applyMatrix4(o.matrixWorld);
    if(o.name==='流萤'?!bounds.intersectsBox(moths):!bounds.intersectsBox(plot)&&!bounds.intersectsBox(sill))continue;
    saved.push([i,m.clone()]);
    m.elements[13]-=2.8;o.setMatrixAt(i,m);
   }
   if(!saved.length)return;
   o.instanceMatrix.needsUpdate=true;
   undo.push(()=>{for(const [i,before] of saved)o.setMatrixAt(i,before);o.instanceMatrix.needsUpdate=true;});
  });
 }
 return ()=>{for(const restore of undo)restore();undo.length=0;};
}

function slidingPanel(k:WardAtelier,side:number,paper:T.Material){
 const first=k.root.children.length;
 const f=k.near(doorX,z+side*gap*.5,PI/2);
 // Positive facade U points north. Both sides are finished, since this
 // threshold is also seen from inside when the visitor knocks.
 f.b(front,0,.463,0,gap-.01,.922,.062,k.plank);
 f.b(0xffffff,0,1.55,0,gap-.047,1.246,.022,paper,false);
 for(const h of [.087,.82,.954,2.164,2.219])f.b(oak,0,h,0,gap-.01,.069,.093,k.plank);
 for(const s of [-1,1]){
  f.b(edge,s*(gap*.5-.032),doorH/2,0,.061,doorH,.086,k.plank);
  f.b(0x78452b,0,.451,s*.034,gap-.194,.57,.022,k.plank);
  for(const h of [.185,.718,1.161,1.944])f.b(edge,0,h,s*.033,gap-.116,.025,.023,k.plank,false);
  for(let i=-2;i<=2;i++){
   f.b(front,i*.114,1.553,s*.022,.024,1.182,.025,k.plank,false);
   for(const h of [1.073,2.038]){
    for(const t of [-1,1])f.line([i*.114,h+.059*t,s*.03],[i*.114+.057,h,s*.03],.0075,oak);
   }
  }
  const u=side*(gap*.5-.153);
  f.b(edge,u,1.298,s*.043,.073,.283,.039,k.plank);
  k.at('铜制门钹',k.pole,k.brass,gilt,...f.at(u,1.329,s*.069),.066,.025,.066,rot(0,0,PI/2),false);
  k.at('叩门环',k.medallion,k.brass,0xd9a76d,...f.at(u,1.28,s*.097),.055,.061,.055,rot(PI/2),false);
  k.at('环扣',k.paper,k.brass,gilt,...f.at(u,1.336,s*.084),.02,.02,.02,undefined,false);
 }
 k.flush();
 const leaf=new T.Group();leaf.name=side<0?'北扉 · 扣环':'南扉';
 for(const child of k.root.children.slice(first))leaf.add(child);
 k.root.add(leaf);return leaf;
}

function release(k:WardAtelier){
 const geometry=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();
 k.root.traverse(o=>{
  if(!(o instanceof T.Mesh))return;
  if(o instanceof T.InstancedMesh)o.dispose();
  geometry.add(o.geometry);
  for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
 });
 // Include the kit's unused stock pieces as well. Nothing is borrowed
 // from the host wardrobe or garden.
 for(const item of Object.values(k)){
  if(item instanceof T.Material)materials.add(item);
  if(item instanceof T.BufferGeometry)geometry.add(item);
 }
 geometry.forEach(g=>g.dispose());
 materials.forEach(m=>{
  const map=(m as T.MeshLambertMaterial).map;
  if(map)textures.add(map);m.dispose();
 });
 textures.forEach(t=>t.dispose());k.free();k.root.removeFromParent();k.root.clear();
}

export function makeWardGuestWing(scene:T.Scene,origin=new V(),court?:T.Object3D):WardGuestWing{
 const o=origin.clone();
 if(!Number.isFinite(o.x+o.y+o.z))throw new RangeError('Invalid guest wing origin');
 const k=new WardAtelier(o);
 k.root.name='西厢 · 竹影客舍';
 const pos=(a:number,b:number,c:number)=>new V(a,b,c).add(o);
 const lens=(a:XYZ,b:XYZ,fov:number):Lens=>({eye:pos(...a),focus:pos(...b),fov});
 const panels=envelope(k),paper=buildRoom(k);
 k.flush();
 const leaves=[slidingPanel(k,-1,paper),slidingPanel(k,1,paper)];
 const restore=clearTurf(court,o);
 scene.add(k.root);k.root.updateMatrixWorld(true);
 let done=false,want=false,blocked=false,clock=0,progress=0,slide=0,light=1;
 let walkers:Feet=[];
 const threshold=pos(doorX,0,z);
 const obstructed=(p:T.Vector3)=>!Number.isFinite(p.x+p.y+p.z)||
   p.y<threshold.y+doorH&&p.y+PLAYER_HEIGHT>threshold.y&&
   abs(p.x-threshold.x)<depth+PLAYER_RADIUS+.001&&abs(p.z-threshold.z)<gap+PLAYER_RADIUS+.001;
 const occupied=()=>walkers instanceof T.Vector3?obstructed(walkers):walkers.some(obstructed);
 const step=(amount:number)=>{
  // A closing request stays pending if *either* leaf's swept passage is
  // occupied. Do not teleport, push, or consume time against a stalled door.
  // Opening only removes solid volume: panel pockets are within fixed walls.
  blocked=!want&&progress>0&&occupied();
  if(blocked||progress===Number(want)||!amount)return;
  progress=T.MathUtils.clamp(progress+(want?1:-1)*amount,0,1);
  if(progress<1e-8)progress=0;if(progress>1-1e-8)progress=1;
  slide=progress*progress*(3-2*progress);
  for(let i=0;i<2;i++){
   const direction=i===0?-1:1,shift=direction*gap*slide;
   leaves[i].position.z=shift;leaves[i].updateMatrixWorld(true);
   const b=panels[i].box;
   b.min.z=o.z+z+(i===0?-gap:0)+shift;
   b.max.z=o.z+z+(i===0?0:gap)+shift;
  }
 };
 k.setLight(0,light);
 return {
  root:k.root,colliders:k.colliders,panels,threshold,doorNormal:new V(1,0,0),
  outside:pos(-12.3,0,z),entry:pos(-14.23,0,z),bed:pos(-16,0,-29.26),basin:pos(-15.14,0,-27.94),
  pointOfKnock:pos(doorX+.097,1.28,z-.153),
  shots:{
   arrival:lens([-8.88,1.64,-26.54],[-13.92,1.69,-28.7],55),
   bed:lens([-13.88,1.51,-27.64],[-16.95,.98,-29.27],54),
   basin:lens([-16.19,1.50,-29.29],[-15.18,1.074,-27.09],48),
   exit:lens([-16.45,1.46,-28.02],[-12.63,1.18,-28.63],58)
  },
  get slide(){return slide},get open(){return slide===1},get blocked(){return blocked},
  contains(p){
   return !done&&p.y>=o.y-.12&&p.y<o.y+2.76&&p.x>o.x-17.69&&p.x<o.x+doorX-.115&&
    p.z>o.z+north+.08&&p.z<o.z+south-.08;
  },
  setDoor(value,feet,instant=false){
   if(done)return;
   if(feet!==undefined)walkers=feet;
   want=value;step(instant?1:0);
  },
  update(dt,feet,night=light){
   if(done||!Number.isFinite(dt)||dt<0)return;
   if(feet!==undefined)walkers=feet;
   if(Number.isFinite(night))light=T.MathUtils.clamp(night,0,1);
   clock+=dt;step(Math.min(dt/duration,1));k.setLight(clock,light);
  },
  dispose(){if(!done){done=true;restore();release(k);walkers=[];}}
 };
}

// The facade uses two narrow sliding leaves rather than a hinged door that
// would sweep the visitor or the player into the furniture.
function buildRoom(k:WardAtelier){
 const l=makeWardWingLight(k.root,k.origin),paper=l.paper;
 k.animations.push(t=>l.update(t,k.night.value));
 const f=k.near(doorX,z,PI/2);
 f.roof(0,2.877,-2.3,5.00,1.01,5.34,2,0x627785);
 // Original court turf is at -.005. Leave a centimetre of relief over it.
 for(let i=0;i<19;i++){
  const zz=z+(i-9)*.21;
  k.box(new T.Color(0x98704d).multiplyScalar(k.rand(.84,1.09)),x,-.036,zz,4.48,.102,.2091,undefined,k.plank,false);
 }
 for(let i=0;i<4;i++)f.b(0xb4ac9a,0,-.059,.236+i*.31,1.54,.146,.305,k.paver,false);
 f.b(0x9b633c,0,.014,0,1.59,.026,.276,k.plank,false);
 for(const a of [-1,1])f.b(gilt,0,.028,a*.127,1.55,.004,.009,k.brass,false);
 k.box(0xceb78a,x,2.798,z,4.61,.076,4.12,undefined,k.plank);
 for(let i=-2;i<=2;i++)k.box(edge,x,2.704,z+i*.818,4.57,.133,.104,undefined,k.plank);
 k.box(pale,-17.77,1.379,z,.16,2.76,4.175,undefined,k.lime);
 k.box(pale,x,1.379,north,4.59,2.76,.16,undefined,k.lime);
 for(const side of [-1,1]){
  const t=side*(gap+2.1)*.5;
  f.b(pale,t,1.147,-.066,2.1-gap,2.294,.091,k.lime);
  for(const face of [-1,1]){
   f.b(0x754334,t,.443,face*.102,2.1-gap,.866,.029,k.plank);
   for(const v of [.121,.871])f.b(edge,t,v,face*.109,2.1-gap,.058,.038,k.plank);
   for(const v of [-1,1])f.b(front,t+.556*v,1.58,face*.109,.059,1.405,.038,k.plank);
   f.b(oak,t,2.197,face*.108,1.18,.067,.047,k.plank);
  }
  f.b(front,side*(gap+.046),1.13,0,.092,2.26,.233,k.plank);
  f.b(gilt,side*(gap+.021),1.13,.118,.011,2.149,.008,k.brass,false);
  f.b(front,side*1.784,2.50,-.07,.604,.36,.185,k.plank);
  f.bracket(side*1.841,2.325,0,.83);
  f.post(front,side*1.959,0,-.067,.114,2.81,true);
  f.post(front,side*1.959,0,-4.465,.106,2.81,true);
  k.box(edge,x,.122,z+side*1.933,4.425,.196,.038,undefined,k.plank);
 }
 f.b(front,0,2.30,-.006,4.38,.08,.241,k.plank);
 f.b(edge,0,2.727,-.006,4.57,.136,.268,k.plank);
 f.b(0xffffff,0,2.50,-.10,2.98,.32,.018,paper,false);
 for(let i=-8;i<=8;i++)f.b(i%4?oak:edge,i*.18625,2.5,-.095,i%4?.021:.052,.329,.085,k.plank,false);
 // The southern wall is really cut open; no solid plaster behind paper.
 const wx=-15.72;
 const w=(a:number,b:number,y:number,h:number)=>k.box(pale,(a+b)*.5,y,south,b-a,h,.162,undefined,k.lime);
 w(-17.85,wx-1.21,1.38,2.76);w(wx+1.21,-13.25,1.38,2.76);
 w(wx-1.21,wx+1.21,.525,1.05);w(wx-1.21,wx+1.21,2.505,.51);
 k.box(0xffffff,wx,1.65,-26.66,2.42,1.2,.022,undefined,paper,false);
 for(let i=-5;i<=5;i++)k.box(i%5?oak:edge,wx+.242*i,1.65,-26.66,i%5?.031:.078,1.207,.128,undefined,k.plank,false);
 for(const a of [-1,1]){
  k.box(oak,wx,1.65+.402*a,-26.66,2.43,.031,.122,undefined,k.plank,false);
  k.box(edge,wx,1.65+.605*a,-26.66,2.641,.092,.274,undefined,k.plank);
 }
 for(let i=0;i<2;i++){
  const b=k.near(-17.662,z,PI/2);
  if(i===0)b.b(0x4b3028,0,.091,0,3.89,.176,.052,k.plank);
  b.b(front,0,.41+i*.441,0,3.89,.444,.052,k.plank);
  b.b(edge,0,.185+i*.896,.02,3.89,.053,.079,k.plank);
 }
 furnishings(k);
 return paper;
}

/** A single clamped starch-white weave shared by sheet, quilt, pillow and
 * damp cloth. The coloured selvage and folds below are geometry, not decals. */
function flaxTexture(){
 return texture(384,384,c=>{
  const random=seedGenerator(11857);
  c.fillStyle='#f2f1ee';c.fillRect(0,0,384,384);
  for(let j=0;j<128;j++){
   c.fillStyle=j%2?'rgba(57,49,38,.06)':'rgba(255,255,238,.57)';
   c.fillRect(0,j*3,384,1);c.fillRect(j*3,0,1,384);
  }
  for(let i=0;i<3900;i++){
   c.fillStyle=i%3?'rgba(58,51,32,.037)':'rgba(255,255,255,.32)';
   c.fillRect(random(0,384),random(0,384),random(1,9),random(.24,1.5));
  }
 });
}
function bedding(k:WardAtelier,flax:T.Material){
 const bx=-17.095,bz=-29.45;
 const f=k.near(bx,bz,PI/2);
 k.contact(bx,.016,bz,2.31,3.76);
 for(const side of [-1,1]){
  // The head and foot have different heights and joinery; neither side
  // grows a high post between the occupant and the camera.
  const head=side===1;
  for(const t of [-1,1]){
   k.contact(...f.at(side*1.015,.016,t*.532),.422,.393);
   f.b(front,side*1.015,.211,t*.532,.109,.416,.097,k.plank);
   f.b(edge,side*1.015,.046,t*.532,.124,.071,.108,k.plank);
   f.b(gilt,side*1.015,.097,t*.532,.115,.013,.105,k.brass,false);
   f.b(front,side*1.015,.518,t*.532,.102,head?.49:.245,.107,k.plank);
  }
  f.b(edge,0,.311,side*.525,2.115,.076,.065,k.plank);
  f.b(front,0,.226,side*.525,1.976,.042,.056,k.plank);
  f.b(gilt,0,.334,side*.56,2.014,.009,.008,k.brass,false);
  for(let i=-4;i<=4;i++)f.b(front,i*.205,.263,side*.526,.03,.068,.052,k.plank,false);
  f.b(front,side*1.047,head?.611:.548,0,.071,head?.293:.164,1.105,k.plank);
  f.b(edge,side*1.045,head?.764:.631,0,.093,.044,1.164,k.plank);
 }
 f.b(front,0,.416,0,2.18,.134,1.21,k.plank);
 f.b(0xa0724f,0,.450,0,2.19,.024,1.223,k.plank);
 // Gently flattened mattress and flax seed pillow. Cross-grain puckers
 // only near the pinched seams; the centre stays quiet, slightly weighed.
 const soft=(w:number,h:number,d:number,pillow:boolean)=>{
  const g=new RoundedBoxGeometry(w,h,d,pillow?6:4,h*.49);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   const u=p.getX(i)/(w*.5),v=p.getZ(i)/(d*.5),a=p.getY(i)/h+.5;
   const r=(1-u*u)*(1-v*v);
   const rise=(pillow?.034:.013)*r-(pillow?.031:.012)*Math.exp(-11*(u*u+v*v));
   const creases=.0048*(sin(26*u+8*v)*v**6+cos(24*v-5*u)*u**6);
   p.setY(i,p.getY(i)+a*(rise+creases));
  }
  g.computeVertexNormals();return g;
 };
 k.at('素褥 · 棉麻',soft(1.143,.111,2.024,false),flax,0xd0b992,bx,.539,bz,1,1,1);
 k.at('缝枕 · 葛布',soft(.741,.147,.344,true),flax,0xe6d4ad,bx+.015,.666,bz-.776,1,1,1,rot(-.045));
 for(const a of [-1,1]){
  const stripe=patch(7,28,(s,t)=>{
   const u=.785*a+(s-.5)*.061,v=2*t-1;
   return [u*.362,.079+.032*(1-u*u)*(1-v*v)-.032*v**8,v*.168];
  });
  k.at('枕沿 · 青缎',stripe,flax,0x708e8b,bx+.015,.666,bz-.776,1,1,1,rot(-.045),false);
 }
 // The duvet is an actual curved surface. The bias corner sags over
 // the bed rail and the fold returns toward the foot, with a narrow hem.
 const cover=(u:number,v:number):XYZ=>{
  const drape=Math.max(0,u-.84)/.16,foot=Math.max(0,v-.928)/.072;
  const l=u-drape*.16;
  const x=bx-.539+1.328*l+.075*sin(drape*1.57)+.011*sin(11*v)*drape;
  const z=bz-.539+1.508*v+.033*cos(4*u+2*v)+.017*sin(7*u)*v-.035*foot;
  const roll=.013*sin(u*11+v*4)+.009*sin(20*u-9*v)+.007*cos(23*v+13*u);
  const y=.658+.036*sin(PI*u)*sin(PI*v)-.032*(u-.5)**2+roll-.216*drape**1.44-.062*foot**1.41;
  return [x,y,z];
 };
 const lay=(name:string,color:number,a:number,b:number,rise:number,edge=false)=>{
  const sheet=patch(48,edge?4:38,(u,v)=>{
   const pt=cover(u,a+(b-a)*v);
   pt[1]+=rise+(edge?.0027:.0048)*sin(v*PI);
   pt[0]+=rise*Math.max(0,(u-.84)/.16);return pt;
  });
  k.at(name,sheet,flax,color,0,0,0,1,1,1,undefined,!edge);
 };
 lay('薄衾 · 雾青',0x8daaaa,0,1,0);
 lay('薄衾 · 翻襟',0xd9cdac,.004,.196,.014);
 lay('薄衾 · 收边',0x496b71,.181,.194,.021,true);
 lay('薄衾 · 双线',0x557b7d,.153,.161,.021,true);
 lay('薄衾 · 收边',0x466d6d,.898,.922,.009,true);
 lay('薄衾 · 双线',0xbeb790,.877,.887,.009,true);
 const seam=patch(48,4,(u,v)=>{
  const a=cover(u,v*.012);
  a[1]-=.051*(1-v)-.014;a[2]-=.011*sin(v*PI);
  return a;
 });
 k.at('薄衾 · 夹缝',seam,flax,0xcbbd9d,0,0,0);
}

function washstand(k:WardAtelier,flax:T.Material){
 const tx=-15.14,tz=-27.11;
 const b=(c:number,x:number,y:number,z:number,w:number,h:number,d:number)=>k.box(c,tx+x,y,tz+z,w,h,d,undefined,k.plank);
 k.contact(tx,.015,tz,2.06,1.32);
 b(0x8a4e34,0,.700,0,1.16,.080,.610);
 b(edge,0,.649,0,1.12,.028,.588);
 b(front,0,.617,0,1.032,.085,.508);
 for(const i of [-1,1]){
  for(const j of [-1,1]){
   k.contact(tx+i*.486,.016,tz+j*.231,.29,.277);
   b(front,i*.486,.32,j*.231,.073,.612,.073);
   b(edge,i*.486,.054,j*.231,.081,.068,.081);
   b(oak,i*.486,.562,j*.231,.086,.073,.084);
   b(front,i*.433,.574,j*.23,.071,.074,.059);
  }
  b(edge,i*.486,.188,0,.054,.046,.48);
  b(oak,0,.211,i*.232,1.01,.038,.041);
  b(gilt,0,.696,i*.305,1.093,.007,.004);
 }
 // A thrown glazed basin, with a true inner wall and a recessed water line.
 const vessel=(profile:number[][])=>new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),48);
 const bowl=vessel([[0,0],[.115,0],[.121,.014],[.117,.024],[.14,.029],[.19,.066],[.221,.115],
  [.229,.143],[.244,.149],[.244,.163],[.23,.17],[.217,.165],[.205,.126],[.181,.079],[.137,.045],[0,.04]]);
 const bx=tx+.047,bz=tz+.012;
 k.at('青花盥盆',bowl,k.porcelain,0xe1ecdd,bx,.74,bz);
 const surface=texture(256,256,c=>{
  const g=c.createLinearGradient(0,17,173,251);
  g.addColorStop(0,'#3d7077');g.addColorStop(.445,'#98bcba');g.addColorStop(1,'#c4dfdd');
  c.fillStyle=g;c.fillRect(0,0,256,256);
  c.transform(1,.09,-.37,1,40,21);
  for(let i=0;i<7;i++){
   c.fillStyle='rgba(254,254,227,.46)';c.fillRect(33+27*i,20,24,23);c.fillRect(33+27*i,46,24,57);
  }
  for(let i=0;i<8;i++){
   c.beginPath();c.ellipse(154,144,25+i*8,19+i*7,0,-.3,1.1);
   c.strokeStyle='rgba(250,251,216,.22)';c.stroke();
  }
 });
 const water=k.mat(surface,true);water.emissive.setRGB(.015,.033,.035);
 k.at('盥水 · 窗影',new T.CircleGeometry(1,48),water,0xd7efee,bx,.862,bz,.204,.204,1,rot(0,-PI/2),false);
 for(const a of [0,.01])k.at('青沿',k.glazeRing,k.tea,0x386676,bx,.905-a,bz,.235,.235,.178,rot(0,-PI/2),false);
 k.contact(bx,.741,bz,.641,.532);
 // Short tea cup and a narrow-neck pouring vessel with bent handle.
 const jug=vessel([[0,0],[.064,0],[.068,.017],[.049,.021],[.081,.051],[.093,.11],[.084,.163],
  [.057,.197],[.038,.214],[.042,.248],[.047,.26],[.044,.268],[.035,.266],[.032,.238]]);
 k.at('青瓷 · 注子',jug,k.tea,0x74978e,tx-.397,.742,tz+.119);
 k.at('提梁',k.medallion,k.brass,0x8a6444,tx-.483,.889,tz+.119,.055,.077,.062,undefined,false);
 k.at('水盅',vessel([[0,0],[.047,0],[.049,.018],[.071,.08],[.067,.092],[.059,.092],[.046,.027],[0,.015]]),
  k.porcelain,0xf0e9df,tx-.344,.741,tz-.113);
 // The cloth is over the front rail, rising around the corner rather
 // than clipping through the wood. A stitched band marks its lower edge.
 const cloth=(u:number,v:number,off:number):XYZ=>{
  const a=Math.max(0,(v-.51)/.49),b=Math.min(1,v/.51);
  const crease=.006*sin(11*u+v*2)+.004*cos(18*u-v*3);
  const s=Math.sin(a*PI*.5);
  return [tx+.418+(u-.5)*.199+.012*sin(3*v+u),
   .766-.013*b*b+crease*(1-s)+off*(1-s)-a**1.24*(.265+.033*u),
   tz+.193-.500*b-.054*(1-Math.exp(-14*a))+(crease*1.8-off)*s];
 };
 for(const [lo,hi,tint] of [[0,1,0xeae0c7],[.878,.898,0x627875],[.907,.945,0x517571]]){
  const a=patch(18,lo===0?52:6,(u,v)=>cloth(u,lo+v*(hi-lo),lo===0?0:.002));
  k.at(lo===0?'素巾 · 垂褶':'青线 · 织边',a,flax,tint,0,0,0,1,1,1,undefined,false);
 }
}

function furnishings(k:WardAtelier){
 const flax=k.mat(flaxTexture(),true);
 bedding(k,flax);washstand(k,flax);
 // A little ink painting hung above the footboard. Narrow mulberry-paper
 // mount, ink-wash ridges and silhouetted reeds; no imported art or lettering.
 const ink=texture(352,640,c=>{
  const rnd=seedGenerator(113714);
  c.fillStyle='#e4d3ac';c.fillRect(0,0,352,640);
  for(let i=0;i<6;i++){
   const line=108+73*i;
   const g=c.createLinearGradient(0,line-64,0,line+134);
   g.addColorStop(0,'rgba(50,72,74,'+(.35+.087*i)+')');g.addColorStop(1,'rgba(96,126,117,0)');
   c.fillStyle=g;c.beginPath();c.moveTo(0,640);
   for(let j=0;j<=354;j+=2){
    const h=line+35*sin(j*.021+i*2.22)+9*cos(j*.09+i)+rnd(-4,4)+54*sin(j*.032+i)*sin(j*.013);
    c.lineTo(j,h);
   }
   c.lineTo(354,640);c.fill();
  }
  c.fillStyle='#994d38';c.beginPath();c.arc(242,112,26,0,2*PI);c.fill();
  for(let n=0;n<3;n++){
   c.save();c.translate(n===0?-16:351,654-81*n);
   c.rotate(n===0?.573:-.65-.16*n);
   c.fillStyle='#263d35';c.fillRect(-3,-272,5,284);
   for(let a=0;a<15;a++){
    c.save();c.translate(0,-12-a*18);
    const d=rnd(36,113)*(1-a*.027);
    c.rotate((a%2?.86:-.86)*rnd(.3,1.15));
    c.beginPath();c.quadraticCurveTo(11,-.45*d,0,-d);c.quadraticCurveTo(-15,-.41*d,0,0);c.fill();c.restore();
   }
   c.restore();
  }
  c.fillStyle='#9d4c39';c.fillRect(39,35,21,32);c.fillStyle='#dfba86';c.fillRect(43,38,3,24);
  for(let i=0;i<6800;i++){
   c.fillStyle=i%2?'#3b472816':'#fffcd738';c.fillRect(rnd(0,352),rnd(0,640),rnd(.31,4.2),rnd(.4,1.9));
  }
 });
 const canvas=k.mat(ink);
 const f=k.near(-17.586,-27.84,PI/2);
 f.b(0x6a7767,0,1.63,0,.804,1.562,.019,flax,false);
 k.at('江岫 · 立轴',k.face,canvas,0xffffff,...f.at(0,1.644,.012),.693,1.282,1,rot(PI/2),false);
 for(const s of [-1,1]){
  f.b(edge,0,1.63+s*.783,.011,.926,.031,.044,k.plank,false);
  f.line([0,2.654,.01],[s*.34,2.396,.01],.006,0xac8a5d);
 }
 // A single small, shielded bedside light. Warm bounce comes from the
 // ward light atlas, not an extra real-time point light or shadow pass.
 const lx=-16.393,ly=1.79,lz=-30.408;
 k.box(front,lx,1.96,lz-.211,.094,.371,.064,undefined,k.plank);
 k.box(edge,lx,2.037,lz-.116,.054,.048,.352,undefined,k.plank);
 k.box(gilt,lx,2.037,lz+.043,.058,.05,.016,undefined,k.brass,false);
 k.beam([lx,1.916,lz-.185],[lx,2.032,lz-.051],.017,edge,false,false);
 k.beam([lx,ly+.121,lz],[lx,2.041,lz],.011,gilt,false,false);
 const shell=new T.CylinderGeometry(.097,.137,.267,8);
 k.at('床头灯 · 纸笼',shell,k.lattice,0xffdfaf,lx,ly,lz,1,1,1,undefined,false);
 for(const s of [-1,1]){
  const radius=s===1?.111:.144;
  k.at('纸笼 · 木口',k.post,k.flat,edge,lx,ly+s*.141,lz,radius,.027,radius,undefined,false);
 }
 for(let n=0;n<8;n++){
  const a=PI*.25*n;
  k.beam([lx+sin(a)*.139,ly-.135,lz+cos(a)*.139],[lx+sin(a)*.1,ly+.135,lz+cos(a)*.1],.0047,edge,false,false);
 }
 k.glow(lx,ly,lz,.273);k.glow(-17.06,1.17,-30.052,.080);
 // Light fittings at the veranda make the entrance legible at night.
 const g=k.near(doorX,z,PI/2);
 g.paper(1.409,1.908,.242,.626);
 k.glow(doorX-.438,1.48,z+.22,.154);
}

