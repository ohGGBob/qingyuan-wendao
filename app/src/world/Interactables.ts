import * as T from 'three';
import type {Player, MapMarker} from '../types';
import type {WorldBuilder} from './WorldBuilder';

const PI=Math.PI,TWO=PI*2;
const C=T.Color,V=T.Vector3;
const amber=new C(3.45,1.79,.28),teal=new C(.294,2.61,1.715),jade=new C(.258,2.08,.502),red=new C(3.87,.04,.011);
const brass=0xb88643,lacquer=0x43342b,iron=0x314647;
type Kind='waypoint'|'herb'|'chest'|'pearl';
type Node={kind:Kind;index:number;mark:MapMarker;position:T.Vector3;root:T.Group;spin:T.Group;extra:T.Group;
  done:boolean;age:number;guard?:T.Vector3;lit?:T.MeshBasicMaterial};
const key='qingyuan-atlas-1';
const pearlSites=[
 [0,542],[0,528],[-18,531],[-18,501],[-5,472],[-2,440],[0,390],[0,344],[4,299],
 [35,200],[14,174],[0,123],[0,79],[-32,43],[-73,22],[-105,-12],[-137,-25],
 [-209,122],[150,-70],[0,-164],[0,-207],[0,-258],[0,-349],[0,-384],[0,-415]
];
const places=['黄枫谷','镜面灵湖','苍白石殿'];
const herbs=['金纹芝','浮岚草','峰头露','凝翠藤','水心莲','暮霞芝','月息花','玄雪参'];

/** There is one source of truth for unlock state, world models, and atlas
 * icons. F only has priority when its action is actually available. */
export class Interactables {
  prompt='';
  private nodes:Node[]=[];
  private near?:Node;
  private choice?:Node;
  private collected=new Set<string>();
  private view:MapMarker[]=[];
  private time=0;
  private box=new T.BoxGeometry();
  private point=new T.OctahedronGeometry(1);
  private ring=new T.TorusGeometry(1,.017,5,56);
  private leaf=new T.SphereGeometry(1,7,5);
  private column=new T.CylinderGeometry(.86,1,1,8);
  private materials=new Map<number|T.Color,T.Material>();
  private flashes=new T.InstancedMesh(this.point,new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}),96);
  private bits:{p:T.Vector3;v:T.Vector3;span:number;life:number;color:T.Color}[]=[];
  private transform=new T.Object3D();
  constructor(private scene:T.Scene,world:WorldBuilder,private notify:(message:string)=>void,enabled=true){
    if(world.canon||!enabled)return;
    try{
      const ids:unknown=JSON.parse(localStorage.getItem(key)??'[]');
      if(Array.isArray(ids))for(const id of ids)if(typeof id==='string')this.collected.add(id);
    }catch{ /* In private mode keep the same session behaviour. */ }
    this.flashes.frustumCulled=false;this.flashes.count=0;
    this.flashes.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(this.flashes);
    world.waypoints.forEach((p,i)=>this.waypoint(this.add('waypoint',i,places[i],p)));
    world.herbs.forEach((p,i)=>this.herb(this.add('herb',i,herbs[i],p)));
    world.camps.forEach((p,i)=>{
      const pos=p.clone();pos.x+=12;pos.y=world.ground(pos.x,pos.z);
      this.chest(this.add('chest',i,'古修遗匣',pos),p);
    });
    pearlSites.forEach(([x,z],i)=>{
      const y=Math.max(world.ground(x,z),0)+1.02;
      this.pearl(this.add('pearl',i,'散失灵珠',new V(x,y,z)));
    });
    this.refresh();
  }
  private persist(){try{localStorage.setItem(key,JSON.stringify(Array.from(this.collected)))}catch{}}
  private add(kind:Kind,index:number,label:string,p:T.Vector3){
    const id=kind+'-'+index,done=this.collected.has(id);
    const root=new T.Group(),spin=new T.Group(),extra=new T.Group();
    root.name=label;root.position.copy(p);root.add(spin,extra);this.scene.add(root);
    const node:Node={kind,index,mark:{kind,x:p.x,z:p.z,label,id,active:kind==='waypoint'?done:kind!=='chest'},
      root,spin,extra,position:root.position,done,age:done?2:0};
    if(done&&kind!=='waypoint'&&kind!=='chest')root.visible=false;
    this.nodes.push(node);return node;
  }
  private refresh(){this.view=this.nodes.filter(n=>!n.done||n.kind==='waypoint').map(n=>n.mark)}
  markers(){return this.view}
  private make(parent:T.Object3D,geo:T.BufferGeometry,tint:number|T.Color|T.Material,
    x:number,y:number,z:number,w:number,h:number,d:number){
    let mat:T.Material;
    if(tint instanceof T.Material)mat=tint;
    else{
      const cached=this.materials.get(tint);
      mat=cached??(typeof tint==='number'?new T.MeshStandardMaterial({color:tint,roughness:.54,metalness:.25}):new T.MeshBasicMaterial({color:tint}));
      if(!cached)this.materials.set(tint,mat);
    }
    const m=new T.Mesh(geo,mat);m.scale.set(w,h,d);m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=mat instanceof T.MeshStandardMaterial;
    parent.add(m);return m;
  }
  private circle(parent:T.Object3D,c:number|T.Color|T.Material,y:number,r:number){
    const q=this.make(parent,this.ring,c,0,y,0,r,r,r);q.rotation.x=PI/2;return q;
  }
  private waypoint(n:Node){
    n.lit=new T.MeshBasicMaterial({color:n.done?teal:amber});
    this.circle(n.root,n.lit,.056,2.15);
    this.circle(n.root,n.lit,.057,1.24);
    this.make(n.spin,this.point,n.lit,0,0,0,.21,.72,.21);
    for(const k of [-1,1]){
      this.make(n.spin,this.ring,n.lit,0,0,0,.55,.874,.51).rotation.y=k*.78;
      this.make(n.spin,this.point,brass,0,.886*k,0,.164,.22,.164);
      this.make(n.root,this.column,iron,1.66*k,.42,0,.34,.86,.34);
      this.make(n.root,this.column,brass,1.66*k,.855,0,.38,.108,.38);
      this.make(n.root,this.point,n.lit,1.66*k,1.224,0,.145,.319,.145);
    }
    for(let j=0;j<8;j++){
      const a=j*TWO/8;
      this.make(n.extra,this.box,n.lit,Math.sin(a)*1.94,.044,Math.cos(a)*1.94,.106,.055,.27).rotation.y=a;
    }
  }
  private herb(n:Node){
    if(n.done)return;
    this.make(n.root,this.column,0x2a8d54,0,.35,0,.031,.71,.031);
    for(let i=0;i<9;i++){
      const a=i*TWO/9,b=.218+.04*Math.sin(a);
      const q=this.make(n.root,this.leaf,i%2?0x279a65:0x5acd69,Math.sin(a)*b,.22+i*.029,Math.cos(a)*b,.091,.042,.361);
      q.rotation.order='YXZ';q.rotation.set(-.421-i*.046,a,0);
      this.make(n.root,this.point,jade,Math.sin(a)*b*2,.423+i*.035,Math.cos(a)*b*2,.023,.052,.023);
    }
    for(let i=0;i<5;i++){
      const a=TWO*i/5;
      this.make(n.spin,this.leaf,i%2?amber:jade,.129*Math.sin(a),.034,.129*Math.cos(a),.077,.142,.077).rotation.z=.37;
      this.make(n.extra,this.point,i%2?amber:jade,.49*Math.sin(a),.37+i*.187,.49*Math.cos(a),.016,.051,.016);
    }
    this.make(n.spin,this.point,amber,0,.114,0,.087,.218,.087);
    this.circle(n.root,jade,.04,.57);
  }
  private chest(n:Node,guard:T.Vector3){
    n.guard=guard;
    this.make(n.root,this.box,lacquer,0,.39,0,1.75,.77,1.08);
    this.make(n.root,this.box,iron,0,.764,0,1.56,.042,.95);
    n.spin.position.set(0,.78,-.54);
    this.make(n.spin,this.box,lacquer,0,.169,.54,1.78,.32,1.11);
    this.make(n.spin,this.box,brass,0,.068,.54,1.83,.092,1.14);
    this.make(n.spin,this.box,brass,0,.25,.54,1.61,.21,1.01);
    this.make(n.spin,this.box,iron,0,.32,.54,1.49,.11,.84);
    for(const s of [-1,1]){
      this.make(n.root,this.box,brass,s*.64,.395,0,.123,.802,1.116);
      this.make(n.spin,this.box,brass,s*.64,.224,.54,.126,.359,1.162);
    }
    this.make(n.spin,this.box,brass,0,-.025,1.116,.344,.36,.094);
    this.make(n.spin,this.point,amber,0,.019,1.19,.101,.132,.065);
    this.circle(n.extra,red,.049,1.84);
    this.circle(n.extra,red,.052,1.67);
    this.circle(n.extra,red,.817,1.32);
    for(let j=0;j<6;j++){
      const a=TWO*j/6;this.make(n.extra,this.point,red,Math.cos(a)*1.54,.47,Math.sin(a)*1.54,.061,.409,.061);
    }
    n.extra.visible=!n.done;
    if(n.done)n.spin.rotation.x=-1.82;
  }
  private pearl(n:Node){
    if(n.done)return;
    this.make(n.spin,this.leaf,teal,0,0,0,.138,.138,.138);
    this.make(n.spin,this.ring,amber,0,0,0,.217,.247,.217).rotation.x=.28;
    this.make(n.spin,this.point,amber,0,.315,0,.027,.065,.027);
  }
  private burst(at:T.Vector3,color:T.Color,n:number,spread:number){
    for(let j=0;j<n;j++){
      const a=j*2.39996,b=(.31+.74*Math.random())*spread;
      this.bits.push({p:at.clone().add(new V(Math.cos(a)*.46,.56,Math.sin(a)*.46)),
        v:new V(Math.cos(a)*b,2.1+Math.random()*4.92,Math.sin(a)*b),span:.48+Math.random()*.82,life:0,color});
    }
    if(this.bits.length>96)this.bits.splice(0,this.bits.length-96);
  }
  private sparks(dt:number){
    const m=this.transform;
    let live=0;
    for(const b of this.bits){
      b.life+=dt;if(b.life>=b.span)continue;
      b.v.y-=dt*7.6;b.p.addScaledVector(b.v,dt);m.position.copy(b.p);
      const s=(1-b.life/b.span)*.108;
      m.scale.set(s*.56,s*1.36,s*.56);m.rotation.set(b.life*7,b.v.y,b.p.z+b.life*2);m.updateMatrix();
      this.flashes.setMatrixAt(live,m.matrix);this.flashes.setColorAt(live,b.color);this.bits[live++]=b;
    }
    this.flashes.count=this.bits.length=live;
    if(live){
      this.flashes.instanceMatrix.needsUpdate=true;
      if(this.flashes.instanceColor)this.flashes.instanceColor.needsUpdate=true;
    }
  }
  private commit(n:Node){
    n.done=true;n.age=0;this.collected.add(n.mark.id);this.refresh();this.persist();
  }
  private next(n:Node){
    const unlocked=this.nodes.filter(v=>v.kind==='waypoint'&&v.done);
    return unlocked.length>1?unlocked[(unlocked.indexOf(n)+1)%unlocked.length]:undefined;
  }
  update(dt:number,p:Player,clear:(x:number,z:number,radius:number)=>boolean){
    this.time+=dt;let nearest=10.25;
    this.near=undefined;this.choice=undefined;this.prompt='';
    for(const n of this.nodes){
      if(n.done&&n.kind!=='waypoint'&&n.kind!=='chest')continue;
      n.age+=dt;
      const dist=n.position.distanceToSquared(p.position),t=this.time+n.index;
      n.root.visible=dist<(n.kind==='waypoint'?540:150)**2;
      if(n.kind==='chest'&&n.guard){
        if(!n.done&&!n.mark.active&&clear(n.guard.x,n.guard.z,34)){
          n.extra.visible=false;n.mark.active=true;
          if(dist<4900){this.burst(n.position,red,31,4.6);this.notify('守卫已清 · 古修遗匣解封');}
        }
        n.spin.rotation.x=n.done?-1.82*(1-Math.exp(-n.age*8)):0;
        n.extra.rotation.y=t*.49;
        if(!n.mark.active||n.done)continue;
      }
      if(!n.root.visible)continue;
      if(n.kind==='waypoint'){
        n.spin.position.y=1.776+.19*Math.sin(t*1.94);n.spin.rotation.y=t;
        n.extra.rotation.y=t*.253;
      }else if(n.kind==='herb'){
        n.spin.position.y=.748+.039*Math.sin(t*1.82);
        n.spin.rotation.y=-t*.85;n.extra.rotation.y=t*.94;
      }else if(n.kind==='pearl'){
        n.spin.position.y=.161*Math.sin(t*2.1);n.spin.rotation.y=t*1.47;
        if(dist<6.25){
          p.pearls++;p.qi=Math.min(p.maxQi,p.qi+15);p.stamina=Math.min(p.maxStamina,p.stamina+18);
          this.burst(n.position,teal,14,1.53);this.commit(n);n.root.visible=false;
          this.notify('灵珠入脉 · 灵力 +15　体力 +18');
        }
        continue;
      }
      if(dist<nearest&&dist<(n.kind==='waypoint'?3.1:2.61)**2){
        nearest=dist;this.near=n;
      }
    }
    const selected=this.near as Node|undefined;
    if(selected){
      if(selected.kind==='waypoint'){
        this.choice=this.next(selected);
        this.prompt=!selected.done?'点亮灵脉 · '+selected.mark.label:this.choice?'传送至 '+this.choice.mark.label:'调息 · 恢复气血灵力';
      }else this.prompt=selected.kind==='herb'?'采摘千年灵草 · '+selected.mark.label:'开启古修遗匣';
    }
    this.sparks(dt);
  }
  interact(p:Player){
    const n=this.near;
    if(!n||n.position.distanceToSquared(p.position)>10.25||n.kind!=='waypoint'&&n.done)return false;
    if(n.kind==='waypoint'){
      p.health=p.maxHealth;p.qi=p.maxQi;p.stamina=p.maxStamina;
      if(!n.done){
        this.commit(n);n.mark.active=true;n.lit?.color.copy(teal);
        this.notify('灵脉已点亮 · '+n.mark.label+'　气血灵力充盈');
      }else if(this.choice){
        p.position.copy(this.choice.position);p.velocity.set(0,0,0);p.mode='ground';p.invulnerable=1.25;
        this.notify('抵达 · '+this.choice.mark.label);
      }else this.notify('调息完毕 · 气血灵力充盈');
      this.burst(p.position,teal,37,3.29);
    }else if(n.kind==='herb'){
      p.herbs++;p.maxHealth+=4;p.maxQi+=6;p.maxStamina+=8;
      p.health=p.maxHealth;p.qi=p.maxQi;p.stamina=p.maxStamina;
      this.burst(n.position,jade,32,2.39);this.commit(n);n.root.visible=false;
      this.notify(n.mark.label+' · 气血上限 +4　灵力 +6　体力 +8');
    }else if(n.kind==='chest'&&n.mark.active){
      const reward=n.index===5?80:20+n.index*5;p.stones+=reward;
      this.burst(n.position,amber,67,4.1);this.commit(n);
      this.notify('古修遗匣 · 灵石 +'+reward);
    }else return false;
    this.near=undefined;this.choice=undefined;this.prompt='';return true;
  }
}

