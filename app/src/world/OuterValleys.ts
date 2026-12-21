import * as T from 'three';

export const FERRY_BASIN = {x:982,z:248,y:23.63,rx:66,rz:33};
export const outerTrail = {
  west:(x:number)=>432+108*Math.sin((x+930)*.007),
  east:(x:number)=>225+172*Math.sin((x-920)*.0039),
  north:(z:number)=>60+87*Math.sin((z+1055)*.008)
};
export const atlasTrails = [
  Array.from({length:23},(_,i)=>{const x=-666-i*12;return [x,outerTrail.west(x)] as const}),
  Array.from({length:23},(_,i)=>{const x=692+i*10.5;return [x,outerTrail.east(x)] as const}),
  Array.from({length:26},(_,i)=>{const z=-739-i*12.4;return [outerTrail.north(z),z] as const})
] as const;
export const pathPaint = (x:number,z:number) => Math.max(
  Math.abs(z-outerTrail.west(x))<9&&x< -658?1:0,
  Math.abs(z-outerTrail.east(x))<8&&x>685&&x<951?1:0,
  Math.abs(x-outerTrail.north(z))<8&&z< -736&&z> -1045?1:0,
);
export function ferryRadius(x:number,z:number){
  const u=(x-FERRY_BASIN.x)/FERRY_BASIN.rx,v=(z-FERRY_BASIN.z)/FERRY_BASIN.rz;
  const angle=Math.atan2(v,u);
  return Math.hypot(u,v)/(1+.112*Math.sin(angle*3+.72)+.059*Math.sin(angle*7+.94));
}
export function carveFerry(x:number,z:number,y:number){
  const r=ferryRadius(x,z);
  if(r>1.20)return y;
  const pool=FERRY_BASIN.y-1.4+1.62*T.MathUtils.smoothstep(r,.39,1.01);
  return T.MathUtils.lerp(pool,y,T.MathUtils.smoothstep(r,.87,1.19));
}
interface Ground{
  terrain(x:number,z:number):number;
  slab(x:number,z:number,top:number,w:number,d:number,h:number,c:number):void;
}
const paint=(c:number,roughness=.91)=>new T.MeshStandardMaterial({color:c,roughness});
const wood=paint(0x634235),cloth=paint(0xe0d0a4),ochre=paint(0xa14635),stone=paint(0x8c877c);
const iron=paint(0x425154);
const cube=new T.BoxGeometry();
function box(g:T.Group,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,shadows=true){
  const a=new T.Mesh(cube,m);a.position.set(x,y,z);a.scale.set(w,h,d);
  a.castShadow=shadows;a.receiveShadow=true;g.add(a);return a;
}
function strut(g:T.Group,m:T.Material,a:T.Vector3,b:T.Vector3,s:number){
  const d=b.clone().sub(a),c=a.clone().lerp(b,.5),r=box(g,m,c.x,c.y,c.z,s,d.length(),s);
  r.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return r;
}

export class OuterValleys {
  private readonly reservoir:T.Mesh;
  private readonly waterTime={value:0};
  private readonly mill:T.Group;
  private readonly beacon:T.Group;
  private readonly lantern:T.MeshStandardMaterial;
  private readonly boat:T.Group;
  private readonly flags:T.Mesh[]=[];
  constructor(scene:T.Scene,g:Ground){
    const basin=new T.Group();basin.name='白石渡 · 渡湾';scene.add(basin);
    const {x,y,z,rx,rz}=FERRY_BASIN;
    const lagoon=new T.PlaneGeometry(rx*2.57,rz*2.57,1,1).rotateX(-Math.PI/2);
    const water=new T.ShaderMaterial({
      uniforms:{time:this.waterTime,span:{value:new T.Vector2(rx,rz)},origin:{value:new T.Vector2(x,z)}},
      transparent:true,depthWrite:false,
      vertexShader:`varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader:`varying vec3 w;uniform float time;uniform vec2 span,origin;
      void main(){
        vec2 a=(w.xz-origin)/span;
        float angle=atan(a.y,a.x);
        float r=length(a)/(1.+.112*sin(angle*3.+.72)+.059*sin(angle*7.+.94));if(r>1.0)discard;
        vec3 v=normalize(cameraPosition-w);
        float h=sin(w.x*.46+w.z*.71-time*1.93)*.027+sin(w.x*.23-w.z*.37+time*1.09)*.034;
        vec3 n=normalize(vec3(h,1.,h*.81));float f=pow(1.-abs(dot(n,v)),3.0);
        float reflection=pow(.5+.5*sin(w.x*.12+w.z*.89+h*24.),16.);
        vec3 col=mix(vec3(.047,.17,.205),vec3(.32,.49,.51),f*.72);
        col+=vec3(.87,.53,.28)*reflection*.065;
        col=mix(col,vec3(.24,.25,.128),smoothstep(.71,.96,r)*.60);
        float foam=.5+.5*sin(w.x*.47+w.z*.66+h*29.);
        col+=vec3(.41,.58,.47)*smoothstep(.92,.995,r)*pow(foam,8.)*.095;
        gl_FragColor=vec4(col,.94*(1.-smoothstep(.83,1.,r)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    });
    this.reservoir=new T.Mesh(lagoon,water);this.reservoir.position.set(x,y,z);this.reservoir.name='白石渡 · 暮色水面';basin.add(this.reservoir);
    const grass=new T.BufferGeometry();
    grass.setAttribute('position',new T.Float32BufferAttribute([
      -.04,0,0,.045,0,0,.022,.66,.10,-.08,.98,.17,
      -.12,0,.05,-.036,0,.07,-.16,.56,.20,-.28,.79,.21,
      .022,0,-.03,.078,0,-.03,.153,.59,.125,.211,.73,.22,
    ],3));
    grass.setIndex([0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,8,10,11]);grass.computeVertexNormals();
    const reeds=new T.InstancedMesh(grass,new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.97}),195);
    reeds.name='白石渡 · 芦苇浅滩';reeds.castShadow=false;reeds.receiveShadow=true;basin.add(reeds);
    const stones=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),stone,38);stones.name='白石渡 · 潮痕卵石';stones.receiveShadow=true;basin.add(stones);
    const o=new T.Object3D(), reedPigments=[0x617244,0x79854b,0x8f8b52,0x526b43,0xa89460];
    for(let i=0;i<reeds.count;i++){
      const theta=i*2.3999632297,edge=1+.112*Math.sin(theta*3+.72)+.059*Math.sin(theta*7+.94);
      const r=(.858+.14*(.5+.5*Math.sin(i*17.4)))*edge;
      const ux=x+Math.cos(theta)*rx*r,uz=z+Math.sin(theta)*rz*r;
      const height=Math.max(y-.32,g.terrain(ux,uz));
      o.position.set(ux,height,uz);o.rotation.set(.20*Math.sin(i),i*1.17,.23*Math.cos(i));o.scale.set(.63,.41+(i%8)*.108,.67);
      o.updateMatrix();reeds.setMatrixAt(i,o.matrix);reeds.setColorAt(i,new T.Color(reedPigments[i%5]));
    }
    for(let i=0;i<stones.count;i++){
      const theta=i*2.535+1.1,edge=1+.112*Math.sin(theta*3+.72)+.059*Math.sin(theta*7+.94);
      const r=(.86+.20*(.5+.5*Math.cos(i*15.3)))*edge;
      const ux=x+Math.cos(theta)*rx*r,uz=z+Math.sin(theta)*rz*r;
      o.position.set(ux,g.terrain(ux,uz)+.15,uz);o.rotation.set(i*.35,i*.97,i*.79);
      o.scale.set(.35+(i%4)*.21,.25+(i%3)*.15,.39+(i%7)*.1);
      o.updateMatrix();stones.setMatrixAt(i,o.matrix);stones.setColorAt(i,new T.Color(i%3?0x9d9c85:0x72817e));
    }
    for(let i=0;i<13;i++){
      const px=929+i*1.49;
      g.slab(px,248,24.22,.1+1.49,5.2,.24,i%2?0x8d735f:0xa18165);
      if(i%3===0)for(const dir of [-1,1]){
        const pz=248+dir*2.29;
        box(basin,wood,px,23.56,pz,.22,2.24,.22);
        box(basin,ochre,px,24.63,pz,.271,.19,.271);
      }
    }
    this.boat=new T.Group();this.boat.name='白石渡 · 沈苇的乌篷船';this.boat.position.set(950,y+.08,253.4);basin.add(this.boat);
    const hull=new T.Shape();hull.moveTo(-2.6,0);hull.quadraticCurveTo(-1.3,-.68,0,-.68);hull.quadraticCurveTo(1.83,-.62,2.55,0);
    hull.quadraticCurveTo(1.49,.64,0,.69);hull.quadraticCurveTo(-1.77,.64,-2.6,0);
    const deck=new T.Mesh(new T.ExtrudeGeometry(hull,{depth:.22,bevelEnabled:true,steps:1,bevelSegments:1,bevelSize:.11,bevelThickness:.17,curveSegments:13}).rotateX(-Math.PI/2),wood);
    deck.castShadow=true;this.boat.add(deck);
    for(let i=0;i<8;i++){
      const u=(i/7-.5)*1.78;
      box(this.boat,iron,-.28,.61+.42*Math.cos(u*1.12),u*.64,2.16,.115,.20);
    }
    for(const px of [-1.34,.72])for(const pz of [-.53,.53])box(this.boat,wood,px,.48,pz,.11,.72,.11);
    this.mill=new T.Group();this.mill.name='风磨村 · 悬纱风车';
    const millX=-958,millZ=438,millY=g.terrain(millX,millZ);
    const house=new T.Group();house.name='风磨村 · 高磨坊';house.position.set(millX,millY,millZ);scene.add(house);
    const base=new T.Mesh(new T.CylinderGeometry(2.68,4.42,19.8,12),stone);base.position.y=9.9;base.castShadow=true;house.add(base);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      strut(house,wood,new T.Vector3(4.14*Math.cos(a),.7,4.14*Math.sin(a)),new T.Vector3(2.51*Math.cos(a),19.6,2.51*Math.sin(a)),.26);
    }
    const roof=new T.Mesh(new T.ConeGeometry(3.84,4.61,12),iron);roof.position.y=21.65;roof.castShadow=true;house.add(roof);
    this.mill.position.set(0,18.1,3.74);house.add(this.mill);
    const axle=new T.Mesh(new T.CylinderGeometry(.91,.91,1.3,12).rotateX(Math.PI/2),iron);axle.castShadow=true;this.mill.add(axle);
    for(let i=0;i<5;i++){
      const spoke=new T.Group();spoke.rotation.z=i*Math.PI*.4;this.mill.add(spoke);
      box(spoke,wood,0,5.75,0,.23,10.85,.27);
      box(spoke,cloth,.94,6.96,-.055,1.65,6.62,.09);
      for(let j=0;j<7;j++)box(spoke,wood,.94,3.8+j*1.01,.02,1.67,.044,.06);
      box(spoke,ochre,1.76,6.96,-.045,.062,6.62,.11);
    }
    // Low road cairns integrate the world-facing version of the map.
    // Only one instanced renderer is needed for all the repeated marker feet.
    const posts=new T.InstancedMesh(new T.CylinderGeometry(.12,.28,1,5),stone,15),caps=new T.InstancedMesh(new T.OctahedronGeometry(.32),ochre,15);
    posts.name='三郡古道 · 石路标';caps.name='三郡古道 · 赤石帽';
    const m=new T.Object3D();
    atlasTrails.forEach((path,r)=>[2,6,10,14,18].forEach((step,k)=>{
      const [x,z]=path[step],side=k%2?1:-1;
      const px=r===2?x+side*6.7:x,pz=r!==2?z+side*6.7:z,y=g.terrain(px,pz);
      m.position.set(px,y+.53,pz);m.rotation.y=1.44*k;m.updateMatrix();posts.setMatrixAt(r*5+k,m.matrix);
      m.position.y=y+1.07;m.updateMatrix();caps.setMatrixAt(r*5+k,m.matrix);
    }));
    posts.castShadow=true;scene.add(posts,caps);
    this.beacon=new T.Group();this.beacon.name='望烽站 · 双檐烽台';
    const bx=92,bz=-1077,by=g.terrain(bx,bz);this.beacon.position.set(bx,by,bz);scene.add(this.beacon);
    for(let i=0;i<4;i++)g.slab(bx,bz,by+(i+.95)*1.32,13-i*.9,12-i*.9,1.34,[0xb1ac99,0x938e7e,0xaaa498,0x918b7c][i]);
    for(const x of [-3.6,3.6])for(const z of [-3.05,3.05]){
      box(this.beacon,stone,x,12.7,z,1.42,16.9,1.44);
      box(this.beacon,iron,x,21.3,z,1.8,.59,1.8);
    }
    for(const h of [12.1,21.65]){
      box(this.beacon,stone,0,h,0,10.8,.64,10);
      const roof=new T.Mesh(new T.ConeGeometry(7.53,2.52,4).rotateY(Math.PI/4),iron);
      roof.position.y=h+1.3;roof.castShadow=true;this.beacon.add(roof);
      for(const x of [-4.18,4.18])for(const z of [-3.93,3.93])box(this.beacon,ochre,x,h+.30,z,.28,.27,1.30).rotation.x=Math.sign(z)*.36;
    }
    // The eastern eaves are a lookout the player may literally walk to.
    // Use the same solid slabs as the main steps; their footing respects the
    // actual ground instead of snapping the actor to an invisible staircase.
    const stairX=bx+9.4,stairZ=bz+17.0,landing=by+12.40;
    const start=Math.max(g.terrain(stairX,stairZ),g.terrain(stairX,stairZ+.7))+.02;
    const n=Math.max(26,Math.ceil((landing-start)/.29));
    for(let k=0;k<n;k++){
      const y=start+(landing-start)*(k+1)/n,z=stairZ-(k+.5)*.54;
      g.slab(stairX,z,y,2.75,.545,2,k%6===0?0xb4a392:0x918b80);
      if(k%5===0)for(const side of [-1,1]){
        const outer=side*1.38;
        box(this.beacon,wood,9.4+outer,y-by+.45,z-bz,.115,.9,.115);
      }
    }
    const end=stairZ-n*.54;
    g.slab(stairX,end-3.05,landing,6.2,6.12,.45,0xa49b85);
    for(const offset of [-2.9,2.9])g.slab(stairX+offset,end-3.15,landing+.91,.23,5.77,.97,0x7a7468);
    g.slab(stairX,end-5.95,landing+.91,6.04,.23,.97,0x7a7468);
    const stairRail=new T.Group();stairRail.name='望烽站 · 可登东廊';
    stairRail.position.set(stairX,0,0);stairRail.userData.access={x:stairX,z:stairZ,end,landing,n};scene.add(stairRail);
    for(const side of [-1,1])strut(stairRail,wood,new T.Vector3(side*1.38,start+.91,stairZ),new T.Vector3(side*1.38,landing+.91,end),.074);
    this.lantern=new T.MeshStandardMaterial({color:0x713d31,emissive:0xe47f3a,emissiveIntensity:1.5,roughness:.62});
    for(const x of [-2.13,2.13]){
      box(this.beacon,wood,x,25.7,0,.12,7.9,.12);
      const f=box(this.beacon,ochre,x+1.35,28.3,.035,2.64,.93,.061);
      this.flags.push(f);
      const lamp=new T.Mesh(new T.OctahedronGeometry(.94),this.lantern);lamp.position.set(x,24.24,0);this.beacon.add(lamp);
    }
  }
  update(t:number,viewer:T.Vector3){
    if(Math.hypot(viewer.x-982,viewer.z-248)<250){
      this.waterTime.value=t;
      this.boat.position.y=FERRY_BASIN.y+.075+Math.sin(t*.91)*.073;
      this.boat.rotation.z=.033*Math.sin(t*.98);
    }
    if(Math.hypot(viewer.x+958,viewer.z-438)<1380)this.mill.rotation.z=t*.177+.24;
    if(Math.hypot(viewer.x-92,viewer.z+1077)<1380){
      this.lantern.emissiveIntensity=1.42+.22*Math.sin(t*1.27)+.085*Math.cos(t*3.96);
      this.flags.forEach((f,i)=>{f.rotation.y=.18*Math.sin(t*(1.64+i*.16)+i);f.rotation.z=.103*Math.sin(t*2.20+i)});
    }
  }
}
