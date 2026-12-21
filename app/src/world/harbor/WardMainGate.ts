import {
 Box3,BoxGeometry,CylinderGeometry,Group,Mesh,MeshStandardMaterial,TorusGeometry,Vector3,type Object3D,
} from 'three'
import type {Collider,Player} from '../../types'
import {PLAYER_HEIGHT,PLAYER_RADIUS} from '../../engine/BodyContact'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const half=1.48,thick=.14,leafHeight=2.94,capAngle=1.55;
const trimHalf=1.62;
const finite=(v:Vector3)=>v&&Number.isFinite(v.x+v.y+v.z);
const paint=(color:number,metalness=.03)=>new MeshStandardMaterial({color,roughness:metalness>.4?.55:.81,metalness});
/** Insert between divided segments of the south wall. Keep the existing
 * side-wall night approach separate; the novel's front entrance isn't that
 * same spot. Rotation is physical, with moving conservative collider boxes.
 * The host must supply a chapter receipt before asking this door to open. */
export class WardMainGate{
 readonly root=new Group()
 readonly leaves:ReadonlyArray<Readonly<{hinge:Group;slab:Mesh<BoxGeometry,MeshStandardMaterial>;collider:Collider;side:number}>>
 readonly marker:Vector3;
 readonly threshold:Vector3;
 readonly alley:Vector3;
 private readonly fixed:Collider[]=[];
 private readonly slabProbe=new Box3()
 private readonly body=new Box3()
 private readonly wood=paint(0x312c2e);
 private readonly rim=paint(0x4a3933);
 private readonly joint=paint(0x80614a,.53);
 private readonly stone=paint(0x8a8074);
 private readonly tile=paint(0x5c6570,.16);
 private readonly plaster=paint(0xa89a85);
 private readonly gold=paint(0x967654,.49);
 private wanted=false;
 private motion=0;
 private disposed=false;
 constructor(scene:Object3D,readonly center:Vector3,private readonly worldBoxes:Collider[],private readonly swingSide:1|-1=1){
  if(!finite(center))throw new RangeError('Gate floor position must be real');
  this.threshold=center.clone();this.marker=center.clone().add(V(0,0,-1.48));this.alley=center.clone().add(V(0,0,.93));
  this.root.name='墨府 · 正门双扇开合';scene.add(this.root);this.root.position.copy(scene.worldToLocal(center.clone()));
  for(const side of [-1,1]){
   const x=side*trimHalf;
   this.box(this.root,this.stone,x,.19,0,.49,.38,.81);
   const frame=this.box(this.root,this.rim,x,1.76,0,.35,2.80,.67);
   this.addBox(frame);
   this.box(this.root,this.joint,x,2.92,0,.39,.13,.72);
   this.box(this.root,this.plaster,x,3.21,0,.76,.65,.84);
  }
  this.box(this.root,this.stone,0,.049,0,2.98,.098,.57);
  const lintel=this.box(this.root,this.rim,0,3.17,0,3.67,.34,.70);this.addBox(lintel);
  this.box(this.root,this.gold,0,3.13,-.405,1.07,.27,.09);
  this.box(this.root,this.wood,0,3.13,-.469,.96,.23,.052);
  for(const side of [-1,1]){
   const bevel=this.box(this.root,this.tile,0,3.59,side*.42,4.47,.18,1.02);
   bevel.rotation.x=side*.31;
   for(let i=0;i<24;i++){
    const strip=this.box(this.root,this.tile,-2.15+i*.185,3.48,side*.738,.129,.15,.16);
    strip.rotation.x=side*.34;
   }
  }
  const candidates=[-1,1].map(side=>{
   const hinge=new Group();hinge.position.x=side*half;hinge.name=side<0?'正门西扇':'正门东扇';this.root.add(hinge);
   const slab=this.box(hinge,this.wood,-side*(half-.014)*.5,1.48,0,half-.01,leafHeight,thick);
   slab.name='门扇碰撞源';
   const collider={box:new Box3(),climbable:false};this.worldBoxes.push(collider);
   for(const sign of [-1,1]){
    const z=sign*.083;
    for(let j=1;j<8;j++)this.box(hinge,this.rim,-side*j*(half-.018)/8,1.48,z,.017,2.81,.031);
    for(const y of [.165,.78,2.33,2.81])this.box(hinge,this.rim,-side*half*.50,y,z,half-.03,.111,.062);
    for(const y of [.63,1.42,2.26]){
     this.box(hinge,this.joint,-side*.18,y,z,.31,.114,.068);
     this.add(hinge,new Mesh(new CylinderGeometry(.033,.033,.021,9),this.joint),-side*(half-.24),y,z+sign*.048).rotation.x=Math.PI/2;
    }
    this.add(hinge,new Mesh(new TorusGeometry(.080,.015,6,20),this.gold),-side*(half-.273),1.45,z+sign*.06);
   }
   return {hinge,slab,collider,side};
  });
  this.leaves=candidates;
  this.sync(0);
 }
 private add<T extends Mesh>(root:Object3D,o:T,x:number,y:number,z:number){o.position.set(x,y,z);root.add(o);return o;}
 private box(root:Object3D,mat:MeshStandardMaterial,x:number,y:number,z:number,w:number,h:number,d:number){
  const m=this.add(root,new Mesh(new BoxGeometry(w,h,d),mat),x,y,z);m.castShadow=true;m.receiveShadow=true;return m;
 }
 private addBox(m:Mesh){
  m.updateWorldMatrix(true,false);const col={climbable:false,box:new Box3().setFromObject(m)};
  this.fixed.push(col);this.worldBoxes.push(col);
 }
 private sync(value:number){
  for(const l of this.leaves)l.hinge.rotation.y=l.side*value*capAngle*this.swingSide;
  this.root.updateWorldMatrix(true,true);
  for(const l of this.leaves)l.collider.box.setFromObject(l.slab);
 }
 request(open:boolean,receipt:{agreedGiveOneDay?:true;departNow?:true;welcomedBack?:true}){
  if(this.disposed||open&&(receipt.agreedGiveOneDay!==true||receipt.departNow!==true)&&receipt.welcomedBack!==true)return false;
  this.wanted=open;return true;
 }
 get isOpen(){return this.motion>=.993}
 get visualMotion(){return this.motion}
 freeAt(x:number,z:number,radius=PLAYER_RADIUS){
  if(!Number.isFinite(x+z+radius)||radius<0)return false;
  const y=this.threshold.y;
  this.slabProbe.set(V(x-radius,y+.105,z-radius),V(x+radius,y+PLAYER_HEIGHT,z+radius));
  return ![...this.fixed,...this.leaves.map(l=>l.collider)].some(s=>s.box.intersectsBox(this.slabProbe));
 }
 tick(dt:number,p?:Pick<Player,'position'>){
  if(this.disposed||!Number.isFinite(dt)||dt<=0)return this.isOpen;
  const previous=this.motion,newMotion=Math.min(1,Math.max(0,previous+(this.wanted?1:-1)*Math.min(dt,.065)*1.38));
  if(Math.abs(newMotion-previous)<1e-9)return this.isOpen;
  this.sync(newMotion);
  if(p&&finite(p.position)){
   const {x,y,z}=p.position;
   this.body.set(V(x-PLAYER_RADIUS,y+.075,z-PLAYER_RADIUS),V(x+PLAYER_RADIUS,y+PLAYER_HEIGHT,z+PLAYER_RADIUS));
   if(this.leaves.some(l=>l.collider.box.intersectsBox(this.body))){
    this.sync(previous);return this.isOpen;
   }
  }
  this.motion=newMotion;return this.isOpen;
 }
 dispose(){
  if(this.disposed)return;
  this.disposed=true;
  for(const c of [...this.fixed,...this.leaves.map(l=>l.collider)]){
   const i=this.worldBoxes.indexOf(c);if(i>=0)this.worldBoxes.splice(i,1);
  }
  const geo=new Set<BoxGeometry>();
  this.root.traverse(n=>{if(n instanceof Mesh&&!geo.has(n.geometry)){geo.add(n.geometry);n.geometry.dispose()}});
  for(const m of [this.wood,this.rim,this.joint,this.stone,this.tile,this.plaster,this.gold])m.dispose();
  this.root.removeFromParent();
 }
}
