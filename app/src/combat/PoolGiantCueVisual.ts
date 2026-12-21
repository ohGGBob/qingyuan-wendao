import {AdditiveBlending,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,RingGeometry,SphereGeometry,Vector3} from 'three'

const shell=new SphereGeometry(1,14,8)
const skin=new MeshStandardMaterial({color:0x7a6958,roughness:.90,flatShading:true})
const silt=new MeshStandardMaterial({color:0x45433d,roughness:.98,flatShading:true})
const gold=new MeshBasicMaterial({color:0xf4b45d})
const pit=new MeshBasicMaterial({color:0x211614})
const piece=(into:Group,mat:MeshBasicMaterial|MeshStandardMaterial,x:number,y:number,z:number,a:number,b:number,c:number)=>{
 const m=new Mesh(shell,mat);m.position.set(x,y,z);m.scale.set(a,b,c);into.add(m);return m
}
/** Original foreground cue from Ch.1304: two giant hands and one central eye.
 * It does not gain a counter-talisman or artificial detection behavior. */
export class PoolGiantCueVisual {
 readonly root=new Group()
 readonly hands=[new Group(),new Group()]
 readonly ocular=new Group()
 readonly fingers:Group[][]=[[],[]]
 readonly ripples:Mesh<RingGeometry,MeshBasicMaterial>[]=[]
 constructor(){
  this.root.add(this.ocular,...this.hands)
  piece(this.ocular,skin,0,0,0,1.71,1.07,.96)
  piece(this.ocular,silt,0,.14,-.58,1.05,.50,.58)
  piece(this.ocular,gold,0,.18,-1.088,.68,.30,.17)
  piece(this.ocular,pit,0,.18,-1.212,.094,.29,.052)
  for(const [i,hand] of this.hands.entries()){
   const sign=i?1:-1
   hand.position.set(sign*3.0,-.18,.5);hand.rotation.z=sign*.28
   piece(hand,skin,0,0,0,.77,.97,.42)
   piece(hand,silt,0,-.80,.13,.64,.76,.47)
   for(let k=0;k<5;k++){
    const joint=new Group(),isThumb=k===0
    joint.position.set(sign*(k*.31-.61),isThumb?.16:.62,.01)
    joint.rotation.z=sign*(.19-k*.093);hand.add(joint)
    piece(joint,skin,0,.34,.09,.19,isThumb?.46:.62,.25)
    piece(joint,k%2?skin:silt,0,.71+.07*Math.sin(k),.19,.14,isThumb?.25:.40,.20)
    this.fingers[i].push(joint)
   }
  }
  for(let j=0;j<4;j++){
   const ring=new Mesh(new RingGeometry(.94,1,52),new MeshBasicMaterial({color:0xb5dee2,side:2,transparent:true,opacity:0,depthWrite:false,blending:AdditiveBlending}))
   ring.rotation.x=-Math.PI/2;this.root.add(ring);this.ripples.push(ring)
  }
 }
 pose(seconds:number,rise:number,target:Vector3){
  const f=Math.min(1,Math.max(0,rise))
  this.ocular.position.y=-1.5+2.56*f
  this.ocular.rotation.y=Math.max(-.55,Math.min(.55,Math.atan2(this.root.position.x-target.x,Math.abs(this.root.position.z-target.z)+.05)))*f
  for(const [i,hand] of this.hands.entries()){
   hand.position.y=-1.84+2.57*f+.17*Math.sin(seconds*2+i)
   hand.rotation.x=.3-.4*f+.12*Math.sin(seconds*2+i*.8)
   this.fingers[i].forEach((joint,k)=>{joint.rotation.x=-.3-.31*Math.sin(seconds*2.03-k*.34+i)})
  }
  for(const [i,r] of this.ripples.entries()){
   const q=(seconds*.55+i*.259)%1;r.scale.setScalar(1+q*7.5);r.position.y=.033+i*.005;r.material.opacity=f*(1-q)*.3
  }
 }
}
