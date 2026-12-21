import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {test} from 'node:test';
import {buildSync} from 'esbuild';

const entry=[
  "export * as wardrobe from './src/character/HanRealmWardrobe'",
  "export {CharacterSculptor,defaultFace} from './src/character/CharacterSculptor'",
  "export {faceRigs} from './src/character/FaceIdentity'",
  "export {HanPortrait} from './src/character/HanPortrait'",
  "export {ClothSim} from './src/character/ClothSim'",
  "export {LocalAvatarController} from './src/character/LocalAvatarController'",
  "export {Physics} from './src/engine/Physics'",
  "export {WorldBuilder} from './src/world/WorldBuilder'",
  "export {SkeletonAnimator} from './src/character/SkeletonAnimator'",
  "export {resolveScenario} from './src/data/scenarioLab'",
  "export {Box3,Group,Scene,Vector3} from 'three'",
  "export {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'",
].join('\n');
const bundle=buildSync({stdin:{resolveDir:process.cwd(),contents:entry,loader:'ts'},
  bundle:true,write:false,platform:'node',format:'cjs',loader:{'.glb':'empty','.css':'empty'},
  define:{'import.meta.env.DEV':'false','import.meta.env.VITE_HAN_LEGACY':'""'}});
const mod={exports:{}};
new Function('module','require',bundle.outputFiles[0].text)(mod,createRequire(import.meta.url));
const {wardrobe,CharacterSculptor,defaultFace,faceRigs,HanPortrait,ClothSim,LocalAvatarController,SkeletonAnimator,Physics,WorldBuilder,resolveScenario,Vector3,Box3,Group,Scene,GLTFLoader}=mod.exports;
const bytes=readFileSync('src/character/han19.glb');
assert.equal(createHash('sha256').update(bytes).digest('hex'),'c00d00c603ec98f05c577d65874a99140b90fdfb225d6b9578fbeabb30f97b0c');
const primary=[
  {id:'core-combat',profile:'结丹',cut:'peak',lapel:'玄交襟',fallbackTrain:false,drape:'披风',swatch:'424c5a'},
  {id:'nascent-combat',profile:'元婴',cut:'nascent',lapel:'水纹交领',fallbackTrain:true,drape:'回澜分裾',swatch:'215774'},
];
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
function meshes(top){const items=[];top.traverse(o=>{if(o.isMesh)items.push(o);});return items;}
function named(root,name){const x=root.getObjectByName(name);assert.ok(x,name);return x;}
function hashPositions(list){
 const d=createHash('sha256');
 for(const o of list){
   d.update(o.name).update(String(o.visible));
   const ap=o.geometry.attributes.position.array;
   d.update(Buffer.from(ap.buffer,ap.byteOffset,ap.byteLength));
   d.update(JSON.stringify(o.matrixWorld.elements));
 }
 return d.digest('hex');
}
function pinnedHeadMeshes(h){
 const {head,pony}=h.parts;
 return meshes(head).filter(o=>{
   if(o.name==='沉鬓 · 肩后'||o.name==='随襟 · 双绺')return false;
   for(let p=o;p;p=p.parent)if(p===pony)return false;
   return true;
 });
}
function putHairAt(actor,t=.21){
 const p={position:v(),velocity:v(),mode:'ground',yaw:0};
 actor.cloth.update(1/90,p,t);
 actor.hero.root.updateMatrixWorld(true);
}
function joints(h){
  const {root,base,body,waist,chest,neck,head,arms,legs}=h.parts;
  return [root,base,body,waist,chest,neck,head,...arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.fingers]),
    ...legs.flatMap(l=>[l.leg,l.knee,l.foot,l.fan])];
}
function offsets(h){
  return joints(h).map(o=>[o.name,o.parent?.name,o.position.toArray(),o.quaternion.toArray(),o.scale.toArray()]);
}
async function makeActor({legacy=false,embedded=true}={}){
 const build=!legacy;
 const hero=new CharacterSculptor(undefined,{travelCut:true,hanPhysique:build,hanShoulderLine:build,hanRobeStudy:build});
 hero.setCranialRig(faceRigs.han,false);hero.useRiverProfile(true,false);
 if(embedded){
   const buf=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
   const glb=await new GLTFLoader().parseAsync(buf,'');
   hero.portrait=new HanPortrait(glb.scene);
   hero.parts.head.add(hero.portrait.model);
   hero.portrait.wear(hero,{...defaultFace,hairColor:'#29211f'},'part');
 }else hero.apply(defaultFace);
 const cloth=new ClothSim(hero);
 hero.root.updateMatrixWorld(true);
 return {hero,cloth};
}
const tailored=hero=>meshes(hero.root).filter(o=>o.userData.qyTailored===true&&
  (o.name.startsWith('结丹巅峰 · ')||o.name.startsWith('元婴初期 · ')));
function gear(hero){
 const all=tailored(hero),vis=all.filter(o=>o.visible);
 return {built:all.length,vis,styles:[...new Set(vis.map(o=>o.name.split(' · ')[0]))],
   verts:vis.reduce((n,o)=>n+o.geometry.attributes.position.count,0),
   tris:vis.reduce((n,o)=>n+(o.geometry.index?.count??o.geometry.attributes.position.count)/3,0)};
}
function outfit(hero,id){
 const choice=wardrobe.combatTrialCut?.(id);
 if(choice)hero.wearCut(choice);
 hero.root.updateMatrixWorld(true);
 return choice;
}
function bodyMeasures(hero){
 const {head,arms,legs,waist}=hero.parts;
 const sha=(o)=>o.getWorldPosition(v());
 const draw=meshes(hero.portrait.model).find(o=>o.userData.name==='QY independent neutral skin');
 assert.ok(draw,'measure the original skin, not the hair or rig envelope');
 const b=new Box3().setFromObject(draw,true);
 const ankle=sha(legs[0].foot),knee=sha(legs[0].knee),hip=sha(legs[0].leg);
 const sole=new Box3().setFromObject(legs[0].foot,true).min.y;
 const height=b.max.y-sole,headHeight=b.max.y-b.min.y,shoulder=sha(arms[0].arm).distanceTo(sha(arms[1].arm));
 return {restHeightM:height,headHeightM:headHeight,headWidthM:b.max.x-b.min.x,
   headsTall:height/headHeight,shoulderPivotsM:shoulder,leftThighM:hip.distanceTo(knee),
   leftShinM:knee.distanceTo(ankle),waistToSoleM:sha(waist).y-sole,headPivotY:sha(head).y};
}
// Mesh envelope in a neutral ±4 cm shoulder slice; not an anatomy
// assertion and excludes the hair, swords and pouch used elsewhere.
function outerShoulderWidth(hero){
 const shoulderY=hero.parts.arms[0].arm.getWorldPosition(v()).y;
 const excluded=[hero.parts.head,hero.parts.scabbard,hero.parts.sky,hero.parts.sword,hero.parts.satchel];
 const pt=v();
 const inside=o=>{for(let n=o;n;n=n.parent)if(excluded.includes(n))return false;return true;};
 let lo=Infinity,hi=-Infinity;
 hero.root.traverseVisible(o=>{
   if(!o.isMesh||!inside(o))return;
   const p=o.geometry.attributes.position;
   for(let j=0;j<p.count;j++){
      o.getVertexPosition(j,pt).applyMatrix4(o.matrixWorld);
      if(Math.abs(pt.y-shoulderY)>.04)continue;
      lo=Math.min(lo,pt.x);hi=Math.max(hi,pt.x);
   }
 });
 assert.ok(Number.isFinite(hi-lo));
 return hi-lo;
}
function spawnPlayer(scene){
 const pos=v(-42,scene.ground(-42,466,26),466);
 const p={position:pos,velocity:v(),yaw:0,mode:'ground',health:100,maxHealth:100,
  stamina:100,maxStamina:100,qi:100,maxQi:100,invulnerable:0};
 return p;
}

test('exact F8 combat cards alone opt into their existing wardrobe',()=>{
 for(const q of primary){
   assert.equal(resolveScenario(q.id)?.profile,q.profile);
   assert.equal(wardrobe.combatTrialCut?.(q.id),q.cut);
 }
 for(const untouched of [undefined,'huanglong-mountain','huanglong-west','e156-breakthrough','e164-gift',
   'core-arsenal','nascent-arsenal','nascent-sense','core-sense','combined-combat','roam:yue']){
   assert.equal(wardrobe.combatTrialCut?.(untouched),null,untouched);
 }
 const s=readFileSync('src/main.ts','utf8');
 assert.match(s,/const combatCut=arena\?combatTrialCut\(trial\?\.id\):null;\s*if\(combatCut\)character\.wearCut\(combatCut\);/);
 assert.ok(s.indexOf('const cloth=new ClothSim(character);')<s.indexOf('if(combatCut)')&&
   s.indexOf('if(combatCut)')<s.indexOf('new LocalAvatarController(character.parts,'));
 assert.equal(s.match(/character\.wearCut\(combatCut\)/g)?.length,1);
});

test('separate existing cuts bind only their visible panels, not Han’s accepted head or rig dimensions',async t=>{
 for(const q of primary){
   const {hero}=await makeActor();
   assert.ok(hero.riverCoat);assert.equal(hero.lifeStage,'boy');
   const dims=bodyMeasures(hero), fixed=offsets(hero), heads=hashPositions(pinnedHeadMeshes(hero));
   assert.equal(gear(hero).built,0);
   const shoulderBefore=outerShoulderWidth(hero);
   assert.equal(outfit(hero,q.id),q.cut);assert.equal(hero.travelStyle,q.cut);
   assert.deepEqual(offsets(hero),fixed);
   assert.equal(hashPositions(pinnedHeadMeshes(hero)),heads);
   assert.deepEqual(bodyMeasures(hero),dims);
   const g=gear(hero);
   assert.equal(g.built,8);assert.equal(g.vis.length,8);
   assert.deepEqual(g.styles,[wardrobe.realmCuts[q.cut]]);
   assert.equal(named(hero.root,'织物 · robe').visible,q.fallbackTrain);
   assert.equal(named(hero.root,wardrobe.realmCuts[q.cut]+' · '+q.lapel).isMesh,true);
   assert.equal(named(hero.root,wardrobe.realmCuts[q.cut]+' · '+q.drape).isSkinnedMesh,true);
   assert.equal(hero.celSurfaces().cloth[0].color.getHexString(),q.swatch);
   assert.ok(g.tris<43000,'one fitted cut should have a bounded geometry cost');
   for(const o of g.vis)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
   t.diagnostic(JSON.stringify({id:q.id,visibleGarmentMeshes:g.vis.length,verts:g.verts,tris:g.tris,dims,
     shoulderEnvelopeM:{before:shoulderBefore,after:outerShoulderWidth(hero)},
     travelTrain:q.fallbackTrain,headHash:heads,swatch:q.swatch}));
 }
});

test('manual original / other cut swap toggles and reuses panels; local replacement hides them',async()=>{
 const {hero}=await makeActor({embedded:false});
 assert.equal(outfit(hero,'core-combat'),'peak');
 const remembered=gear(hero).vis.slice();
 const native=new LocalAvatarController(hero.parts,()=>{});
 native.incoming={mount:new Group()};
 hero.parts.base.add(native.incoming.mount);
 native.refreshNative();
 for(const x of remembered)assert.equal(x.layers.mask,0,'native garment may not leak through imported model');
 hero.wearCut('travel');
 assert.equal(gear(hero).vis.length,0);
 assert.equal(named(hero.root,'织物 · robe').visible,true);
 hero.wearCut('nascent');native.refreshNative();
 assert.equal(gear(hero).built,16);
 for(const x of gear(hero).vis)assert.equal(x.layers.mask,0,'newly picked wardrobe should also be hidden');
 assert.ok(remembered.every(x=>!x.visible));
 // Only the renderer mask helper is under test; do not load or persist model files.
 native.incoming=null;
 for(const [x,mask] of native.native)x.layers.mask=mask;
 hero.wearCut('peak');
 assert.deepEqual(gear(hero).vis,remembered,'return uses the same meshes, not duplicates');
 assert.ok(gear(hero).vis.every(x=>x.layers.mask===1));
 assert.equal(named(hero.root,'织物 · robe').visible,false);
});

test('the explicit legacy body fallback does not allocate or force a fitted costume',async()=>{
 const {hero}=await makeActor({legacy:true,embedded:false});
 const fixed=offsets(hero),f=hashPositions(meshes(hero.root));
 for(const q of primary){
   assert.equal(outfit(hero,q.id),q.cut);
   assert.equal(hero.travelStyle,'travel');
 }
 assert.equal(gear(hero).built,0);
 assert.deepEqual(offsets(hero),fixed);
 assert.equal(hashPositions(meshes(hero.root)),f);
});

test('after walking, turning and ordinary E×2, runtime root and feet are unchanged and lower hair matches a manual fitting',async t=>{
 const world=new WorldBuilder(new Scene(),false,'mountain'),floor=world.ground.bind(world),h=1/90;
 function detectCross(align){
   return align.findIndex((q,k)=>k>0&&q[0]==='air'&&align[k-1][0]==='fly');
 }
 for(const q of primary){
   const [unfitted,fitted,manual]=await Promise.all([makeActor(),makeActor(),makeActor()]);
   const sims=[unfitted,fitted,manual].map(({hero,cloth},idx)=>{
     if(idx===1)assert.equal(outfit(hero,q.id),q.cut);
     if(idx===2)hero.wearCut(q.cut);
     const physics=new Physics(world), s=new SkeletonAnimator(hero,floor,'weighted-ground-v2','balanced-sword-r1');
     const p=spawnPlayer(world), states=[];
     return {p,s,physics,cloth,hero,states};
   });
   for(let i=0;i<277;i++){
     for(const o of sims){
       if(i===103||i===171)o.physics.soar();
       const keys=[i>=68&&i<96?.55:0,i>=23&&i<96||i>=133&&i<161?1:0];
       o.physics.update(h,o.p,{axes:()=>keys,shift:i>=68&&i<96,down:()=>false},0,0,null);
       o.hero.root.position.copy(o.p.position);o.hero.root.rotation.y=Math.PI-o.p.yaw;
       o.s.update(h,o.p,null,i*h);
       o.cloth.update(h,o.p,i*h);o.hero.root.updateMatrixWorld(true);
       o.states.push([o.p.mode,o.p.position.toArray(),o.p.velocity.toArray(),o.p.yaw,o.p.stamina,
         o.hero.parts.legs.map(l=>l.foot.matrixWorld.elements.slice()),o.hero.parts.head.matrixWorld.elements.slice()]);
     }
     if(i%45===0||i===171){
       assert.equal(hashPositions(pinnedHeadMeshes(sims[0].hero)),hashPositions(pinnedHeadMeshes(sims[1].hero)),
         'face/forehead silhouette stays identical to original, '+q.id+' tick '+i);
       assert.equal(hashPositions(meshes(sims[2].hero.parts.head)),hashPositions(meshes(sims[1].hero.parts.head)),
         'all dynamic hair, including low locks, must exactly match existing manual fitting, '+q.id+' tick '+i);
       assert.ok(gear(sims[1].hero).vis.flatMap(mesh=>[0,mesh.geometry.attributes.position.count-1].map(j=>
         mesh.getVertexPosition(j,v()).applyMatrix4(mesh.matrixWorld).toArray())).flat().every(Number.isFinite));
     }
   }
   assert.equal(detectCross(sims[1].states),171,'must actually engage and exit normal flight in the simulation');
   assert.equal(sims[1].states.at(-1)[0],'ground');
   assert.deepEqual(sims[1].states,sims[0].states);
   assert.deepEqual(sims[1].states,sims[2].states);
   t.diagnostic('paired '+q.id+': '+sims[1].states.length+' fixed simulation steps, ground→fly→air→ground verified');
 }
});

test('returning to travel restores the original lower locks; a different scene starts clean',async()=>{
 for(const q of primary){
   const a=await makeActor(), plain=await makeActor();
   const read=actor=>hashPositions(meshes(actor.hero.parts.head));
   putHairAt(a);putHairAt(plain);
   assert.equal(read(a),read(plain));
   outfit(a.hero,q.id);putHairAt(a);
   assert.notEqual(read(a),read(plain),'authored lower-hair clearance is actually engaged');
   const fixed=hashPositions(pinnedHeadMeshes(a.hero));
   assert.equal(fixed,hashPositions(pinnedHeadMeshes(plain.hero)));
   a.hero.wearCut('travel');putHairAt(a);putHairAt(plain);
   assert.equal(read(a),read(plain),'lower-lock positions restore when taking the fitted robe off');
   assert.equal(a.hero.travelStyle,'travel');
   assert.equal(hashPositions(pinnedHeadMeshes(a.hero)),fixed);
   assert.equal(gear(a.hero).vis.length,0);
   assert.equal(outfit(plain.hero,'huanglong-west'),null);
   assert.equal(gear(plain.hero).built,0,'new unrelated scene still allocates no trial cut');
 }
});
