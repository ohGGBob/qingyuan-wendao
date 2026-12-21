import {
 Box3,BoxGeometry,CanvasTexture,SRGBColorSpace,CylinderGeometry,Group,Mesh,MeshStandardMaterial,PlaneGeometry,TorusGeometry,Vector3,
 type Object3D,
} from 'three'
import type {Collider} from '../../types'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const birdWindowX=-2.2,birdWindowHalf=.38,birdWindowLow=1.38,birdWindowHigh=2.47;
const palette={
 plaster:0xb9aa8f,oak:0x473330,sienna:0x694333,tile:0x73726c,brass:0xa18458,lamp:0xe2c578,
 ivory:0xc8c1a9,silk:0x4e515d,ink:0x2a2c31,clay:0x776251,
}
/** Generic player inn from the Chapter 119 text: a room with a bed by which
 * Han Li sits. Its exact layout, material finishes and the generic doorway
 * are adaptation, not claims about the novel or Xiangjia Restaurant.
 * Intended to be staged after the front-gate-to-street route, not as a cut. */
export class WardInnRoom{
 readonly group=new Group();
 readonly doorway:Vector3;
 readonly bedside:Vector3;
 readonly reportSpot:Vector3;
 readonly entry:Vector3;
 readonly vestibule:Vector3;
 readonly colliders:Collider[]=[];
 private readonly all=new Map<string,MeshStandardMaterial>();
 private disposed=false;
 private plaqueTexture?:CanvasTexture;
 private windowFill?:Collider;
 private windowSeal?:Box3;
 private windowPanels:Mesh[]=[];
 private birdWindowActive=false;
 get birdWindowOpen(){return this.birdWindowActive}
 /** Coordinates describe the game set only, not a direction specified in the novel. */
 birdWindowAnchors(){
  const at=(x:number)=>this.group.localToWorld(V(birdWindowX,1.94,x));
  return {inside:at(-.55),portal:at(0),outside:at(.58)};
 }
 setBirdWindow(open:boolean){
  if(this.disposed||!this.windowSeal||!this.windowFill)return false;
  if(open===this.birdWindowActive)return true;
  this.birdWindowActive=open;
  // Both scene collider arrays share this object. Don't rely on stale copies,
  // nor detach an entire wall/inn just to let a small bird clear the opening.
  if(open)this.windowFill.box.makeEmpty();
  else this.windowFill.box.copy(this.windowSeal);
  for(const mesh of this.windowPanels)mesh.visible=!open;
  return true;
 }
 constructor(parent:Object3D,readonly threshold:Vector3,readonly heading=0){
  if(!Number.isFinite(threshold.x+threshold.y+threshold.z+heading))throw new RangeError('A real inn floor is required');
  this.group.name='嘉元城 · 客栈居室';
  parent.add(this.group);
  this.group.position.copy(parent.worldToLocal(threshold.clone()));this.group.rotation.y=heading;
  this.group.updateWorldMatrix(true,false);
  this.doorway=threshold.clone();this.entry=this.group.localToWorld(V(0,0,1.37));
  this.vestibule=this.group.localToWorld(V(0,0,-1.10));
  this.bedside=this.group.localToWorld(V(-.66,0,-5.17));
  this.reportSpot=this.group.localToWorld(V(.49,0,-3.83));
  const add=(x:number,y:number,z:number,w:number,h:number,d:number,key:keyof typeof palette,solid=false)=>this.box(x,y,z,w,h,d,key,solid);
  add(0,-.088,-3.44,6.51,.177,7.01,'tile');
  add(0,-.066,1.31,6.11,.133,2.52,'tile');
  for(let j=0;j<13;j++)add(-3.21+j*.518,.012,-3.44,.488,.024,6.87,j%3===1?'oak':'sienna');
  for(const side of [-1,1]){
   const x=side*3.15;
   add(x,1.64,-3.43,.24,3.26,7.01,'plaster',true);
   add(x,.161,-3.43,.29,.31,7.01,'oak');add(x,3.04,-3.43,.33,.26,7.01,'oak');
   for(let z=-6.79;z<-.3;z+=1.12)add(x-side*.125,1.53,z,.102,3.1,.127,'sienna');
   // A permanent side jamb on each side, not a cosmetic image spanning the door.
   if(side>0)add(side*2.13,1.57,0,2.02,3.14,.26,'plaster',true);
   else {
    const low=birdWindowX-birdWindowHalf,high=birdWindowX+birdWindowHalf;
    add((-3.14+low)/2,1.57,0,low+3.14,3.14,.26,'plaster',true);
    add((high-1.12)/2,1.57,0,-1.12-high,3.14,.26,'plaster',true);
    add(birdWindowX,birdWindowLow/2,0,2*birdWindowHalf,birdWindowLow,.26,'plaster',true);
    add(birdWindowX,(birdWindowHigh+3.14)/2,0,2*birdWindowHalf,3.14-birdWindowHigh,.26,'plaster',true);
    this.windowPanels.push(add(birdWindowX,(birdWindowLow+birdWindowHigh)/2,0,2*birdWindowHalf,birdWindowHigh-birdWindowLow,.26,'plaster',true));
    this.windowFill=this.colliders.at(-1);this.windowSeal=this.windowFill?.box.clone();
   }
   add(side*1.05,1.45,0,.15,2.9,.34,'oak',true);
   add(side*2.15,.27,.134,1.96,.52,.09,'tile');
  }
  add(0,3.06,0,2.28,.33,.34,'oak',true);
  // The annex occupies one former shop parcel. Shallow tiled eaves,
  // wooden piers and paper lattices join the existing street visual rhythm.
  for(const slope of [-1,1]){
   const z=-3.52+slope*1.82;
   const roof=add(0,3.66,z,6.74,.137,3.89,'tile');roof.rotation.x=slope*.255;
   for(let i=0;i<24;i++){const tile=add(-3.24+i*.279,3.725,z,.124,.145,3.86,'tile');tile.rotation.x=slope*.255;}
  }
  add(0,4.15,-3.52,6.80,.19,.22,'oak');
  const porch=add(0,3.26,.44,6.70,.12,1.28,'tile');porch.rotation.x=.22;
  for(let i=0;i<30;i++){const lip=add(-3.27+i*.224,3.31,.43,.118,.124,1.26,'tile');lip.rotation.x=.22;}
  add(0,3.12,.91,6.67,.114,.17,'oak');
  add(0,2.88,.245,1.81,.45,.139,'oak');add(0,2.88,.321,1.64,.309,.023,'sienna');
  if(typeof document!=='undefined'){
   const plaque=document.createElement('canvas');plaque.width=320;plaque.height=84;
   const ctx=plaque.getContext('2d');
   if(ctx){
    ctx.fillStyle='#533b2d';ctx.fillRect(0,0,320,84);
    ctx.strokeStyle='#b38a5b';ctx.lineWidth=3;ctx.strokeRect(6,6,308,72);
    ctx.font='600 55px "Noto Serif CJK SC", SimSun, serif';ctx.fillStyle='#f0d3a0';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('客 栈',160,45);
    const tex=this.plaqueTexture=new CanvasTexture(plaque);tex.colorSpace=SRGBColorSpace;
    const mat=new MeshStandardMaterial({map:tex,color:0xffffff,roughness:.77});
    this.all.set('front-plaque',mat);this.add(new Mesh(new PlaneGeometry(1.57,.323),mat),0,2.881,.35);
   }
  }
  for(const sign of [-1,1]){
   add(sign*3.07,1.49,.164,.19,2.98,.22,'sienna');
   add(sign*1.32,1.49,.164,.13,2.98,.22,'oak');
   const paper=add(sign*2.2,1.66,.19,1.36,1.42,.039,'ivory');
   if(sign<0)this.windowPanels.push(paper);
   for(let i=0;i<6;i++){
    const x=sign*2.2-.66+i*.266,slat=add(x,1.66,.231,.048,1.45,.058,'sienna');
    if(sign<0&&Math.abs(x-birdWindowX)<birdWindowHalf+.024)this.windowPanels.push(slat);
   }
   for(let i=0;i<4;i++){
    const y=1.0+i*.46,slat=add(sign*2.2,y,.235,1.38,.045,.053,'oak');
    if(sign<0&&y>birdWindowLow&&y<birdWindowHigh)this.windowPanels.push(slat);
   }
   if(sign<0){
    // Leave a wooden reveal and side frames when the shutters open.
    for(const x of [birdWindowX-birdWindowHalf,birdWindowX+birdWindowHalf])add(x,1.925,.173,.048,1.11,.09,'oak');
    for(const y of [birdWindowLow,birdWindowHigh])add(birdWindowX,y,.17,.81,.055,.11,'oak');
   }
   add(sign*2.2,.936,.26,1.46,.084,.19,'sienna');
   const globe=new Mesh(new CylinderGeometry(.13,.164,.246,12),this.material('lamp'));
   globe.material.emissive.setHex(0x8d662b);globe.material.emissiveIntensity=.42;
   this.add(globe,sign*1.28,2.37,.35);
   add(sign*1.28,2.57,.32,.029,.40,.028,'oak');
   add(sign*1.28,2.5,.35,.28,.078,.25,'brass');add(sign*1.28,2.23,.35,.28,.055,.25,'brass');
  }
  add(0,1.62,-6.93,6.53,3.24,.30,'plaster',true);
  add(0,3.31,-3.42,6.48,.25,7.06,'oak');
  for(let z=-.3;z>-6.8;z-=1.08)add(0,3.13,z,6.47,.139,.181,'sienna');
  // Wooden bed with real legs, posts, rolled bedding and a restrained quilt.
  add(-2.00,.36,-5.24,1.47,.27,2.61,'sienna');
  for(const u of [-2.68,-1.32])for(const z of [-6.44,-4.03])add(u,.224,z,.114,.44,.127,'oak');
  add(-2.00,.684,-6.48,1.49,.61,.125,'oak',true);
  add(-2.00,.62,-5.27,1.48,.14,2.45,'ivory');
  add(-2.00,.710,-5.20,1.52,.055,2.11,'silk');
  add(-2,.778,-6.13,1.03,.094,.36,'ivory');
  add(-1.26,.478,-5.22,.070,.36,2.66,'sienna',true);
  add(-2.73,.478,-5.22,.070,.36,2.66,'sienna');
  this.register(new Box3(V(-2.73,0,-6.48),V(-1.28,.58,-3.97)));
  for(let i=0;i<7;i++)add(-1.258,.692,-6.14+i*.319,.014,.14,.171,i%2===0?'silk':'ivory');
  // Window light is a soft paper screen built in actual geometry, not
  // a distant exterior view or a physically traversable opening.
  for(let j=0;j<3;j++){
   const z=-5.85+j*.763;
   add(3.011,1.94,z,.072,1.48,.726,'ivory');
   for(let i=0;i<4;i++)add(2.958,1.94,z-.302+i*.201,.057,1.44,.025,'sienna');
   for(let i=0;i<5;i++)add(2.958,1.299+i*.320,z,.060,.032,.71,'sienna');
  }
  add(2.81,1.148,-5.09,.27,.095,2.52,'oak');
  add(2.38,.52,-5.05,1.10,.119,1.64,'oak',true);
  for(const x of [1.94,2.82])for(const z of [-5.73,-4.36])add(x,.241,z,.10,.49,.102,'sienna');
  const cup=this.add(new Mesh(new CylinderGeometry(.097,.065,.122,12),this.material('clay')),2.35,.662,-4.91);
  cup.name='客栈 · 粗瓷杯';
  const lamp=this.add(new Mesh(new CylinderGeometry(.092,.121,.238,14),this.material('lamp')),2.57,.77,-5.47);
  lamp.material.emissive.setHex(0x8f692c);lamp.material.emissiveIntensity=.50;
  this.add(new Mesh(new TorusGeometry(.104,.011,5,18),this.material('brass')),2.57,.899,-5.47).rotation.x=Math.PI/2;
  const runner=new Mesh(new PlaneGeometry(.89,2.54),this.material('silk'));runner.rotation.x=-Math.PI/2;
  this.add(runner,.11,.029,-2.28);
  this.group.updateWorldMatrix(true,true);
 }
 private material(key:keyof typeof palette){
  let v=this.all.get(key);if(!v){v=new MeshStandardMaterial({color:palette[key],roughness:.84,metalness:key==='brass'?.47:.04});this.all.set(key,v)}return v;
 }
 private add<T extends Mesh>(m:T,x:number,y:number,z:number){m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;this.group.add(m);return m;}
 private box(x:number,y:number,z:number,w:number,h:number,d:number,key:keyof typeof palette,solid:boolean){
  const m=this.add(new Mesh(new BoxGeometry(w,h,d),this.material(key)),x,y,z);
  if(solid)this.register(new Box3(V(x-w/2,y-h/2,z-d/2),V(x+w/2,y+h/2,z+d/2)));
  return m;
 }
 private register(b:Box3){
  this.group.updateWorldMatrix(true,false);this.colliders.push({climbable:false,box:b.applyMatrix4(this.group.matrixWorld)});
 }
 private readonly foot=V();
 isThroughDoor(p:Vector3){
  this.group.worldToLocal(this.foot.copy(p));
  return Math.abs(this.foot.x)<.76&&Math.abs(this.foot.y)<.23&&this.foot.z<-.31&&this.foot.z>-1.70;
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;
  for(const m of this.all.values())m.dispose();this.all.clear();this.plaqueTexture?.dispose();
  this.group.traverse(m=>{if(m instanceof Mesh)m.geometry.dispose()});
  this.group.removeFromParent();this.colliders.length=0;this.windowPanels=[];this.windowFill=undefined;this.windowSeal=undefined;
 }
}
