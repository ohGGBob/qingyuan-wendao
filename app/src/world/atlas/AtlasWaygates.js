// Gate anchors must stand across an incoming lane, never *along* it. Keeping
// both the footing and its collider in this coordinate frame matters at the
// fork down to Songling, where the former southern pillar cut the branch.
import {atlasGroundHeight,atlasRoadAt} from './AtlasCore.js';

const gates=[
  ['qingniu','青牛镇 · 石门','east-road',97,-138,.86,0x633726,0x425754,0xc49a54],
  ['caixia','七玄门 · 外门','mountain-road',-123,-157.94,1.18,0x503738,0x385761,0x92af9b],
  ['jiayuan','嘉元城 · 西市','southern-post',62,187,1.38,0x8d3f31,0x344852,0xdbaa5c],
  ['huangfeng','黄枫谷 · 谷外','taiyue-track',83,-408,1.31,0x733a22,0x525539,0xe7b657],
];
export const YUE_GATES=Object.freeze(gates.map(([id,name,road,x0,z0,scale,wood,tile,trim])=>{
  const {s,px:x,pz:z}=atlasRoadAt(x0,z0);
  if(s.road.id!==road)throw new Error('行旅门楼离开道路: '+name);
  const yaw=Math.atan2(-s.dx,-s.dz), y=atlasGroundHeight(x,z);
  const feet=[-1,1].map(side=>{
    const spread=side*3.55*scale;
    const u=x+Math.cos(yaw)*spread,v=z-Math.sin(yaw)*spread;
    const foot=atlasGroundHeight(u,v);
    return {side,x:u,z:v,y:foot,lift:(foot-y)/scale};
  });
  return Object.freeze({id,name,x,z,y,scale,yaw,wood,tile,trim,feet});
}));

// Build one vertex-painted surface per gateway. The crown sweeps upwards
// over a fan of ribs; raised ridge caps, brackets and gilt trims cast real
// silhouettes without the draw-call cost of individual shingles.
export function addWaygateRoof(T,parent,gate,low=false){
  const {id,wood,tile,trim}=gate;
  const positions=[],colors=[];
  const color=n=>new T.Color(n);
  const base=color(tile),edge=base.clone().multiplyScalar(.53);
  const patina=color(trim),beam=color(wood);
  const rise=id==='huangfeng'?1.07:id==='caixia'?.95:id==='jiayuan'?.85:.61;
  function point(p,c){positions.push(...p);colors.push(c.r,c.g,c.b);}
  function quad(a,b,c,d,primary,secondary=primary){
    point(a,primary);point(b,secondary);point(d,primary);
    point(b,secondary);point(c,secondary);point(d,primary);
  }
  const add=(p,i,n)=>p.map((v,j)=>j===i?v+n:v);
  function sweep(a,b,axis,w,h,pigment){
    const l=add(a,axis,-w),r=add(a,axis,w),u=add(b,axis,-w),v=add(b,axis,w);
    quad(l,u,v,r,pigment);
    // The fine ribs sit on the tile skin. Never spend three hidden
    // side and underside quads per segment on a 3–6 cm painted strip.
    if(h<.08)return;
    const tint=pigment.clone().multiplyScalar(.74);
    quad(l,u,add(u,1,-h),add(l,1,-h),tint);
    quad(r,v,add(v,1,-h),add(r,1,-h),tint);
    if(h>.12)quad(add(l,1,-h),add(u,1,-h),add(v,1,-h),add(r,1,-h),edge);
  }
  function roof(width,deep,h,scale){
    const upper=scale<1,N=low?(upper?6:10):(upper?10:16);
    const steps=(upper||low)?4:6;
    const section=(u,v,d)=>[
      u*width*(.88+.12*v),
      h+scale*(1.26*(1-v)**1.7+rise*Math.pow(Math.abs(u),3.36)*(.22+.78*v)),
      v*deep*d,
    ];
    for(const side of [-1,1])for(let i=0;i<N;i++){
      const u=i/N*2-1,v=(i+1)/N*2-1;
      const tint=base.clone().multiplyScalar(i%2?.93:1.05);
      for(let k=0;k<steps;k++){
        const a=k/steps,b=(k+1)/steps;
        const l=section(u,a,side),r=section(v,a,side),m=section(v,b,side),n=section(u,b,side);
        quad(l,r,m,n,tint,base);
        // Raised ridge caps stay broad enough to resolve in phone view.
        if(k%2===0&&(!upper||!low)){
          const end=section(u,(k+2)/steps,side);
          sweep(add(l,1,.048),add(end,1,.048),0,.036,.059,base.clone().multiplyScalar(1.20));
          if(i===N-1)sweep(add(r,1,.064),add(section(v,(k+2)/steps,side),1,.064),0,.068,.12,patina);
        }
      }
      const a=section(u,1,side),b=section(v,1,side);
      sweep(a,b,2,.072,.18,edge);
      const l=add(a,2,.08*side),r=add(b,2,.08*side);
      quad(add(l,1,-.06),add(r,1,-.06),add(r,1,-.11),add(l,1,-.11),patina);
      if(side===1){
        const ridge=t=>add(section(t,0,side),1,.14+.18*Math.pow(Math.abs(t),8));
        sweep(ridge(u),ridge(v),2,.128,.235,edge);
        sweep(add(ridge(u),1,.034),add(ridge(v),1,.034),2,.09,.058,patina);
      }
    }
    for(const d of [-1,1]){
      // Timber soffit seals the gable ends when seen from the side.
      for(let i=0;i<steps;i++){
        const t=i/steps,u=(i+1)/steps;
        const a=section(-1,t,d),b=section(-1,u,d),c=section(1,u,d),e=section(1,t,d);
        const under=p=>[p[0],h-.145,p[2]];
        quad(a,b,under(b),under(a),beam);
        quad(e,c,under(c),under(e),beam);
        quad(under(a),under(b),under(c),under(e),edge);
      }
      for(const x of [-1,1]){
        const p=section(x,1,d);
        sweep(add(p,1,.044),[p[0]+x*.20,p[1]+.35,p[2]+d*.18],0,.067,.11,patina);
      }
    }
  }
  roof(5.03,1.79,4.76,1);
  if(id==='jiayuan'||id==='huangfeng'){
    const w=id==='jiayuan'?3.19:2.45;
    quad([-w,5.82,-.4],[w,5.82,-.4],[w,6.23,-.4],[-w,6.23,-.4],beam);
    quad([-w,5.82,.4],[w,5.82,.4],[w,6.23,.4],[-w,6.23,.4],beam);
    roof(w+.27,1.12,6.32,.61);
  }
  for(const side of [-1,1]){
    for(const post of [-3.55,3.55]){
      for(const s of [-1,1]){
        const p=[post,3.69,.37*side],q=[post+s*1.03,4.22,.39*side];
        sweep(p,q,2,.14,.19,beam);
      }
      for(let i=0;i<3;i++){
        const w=.37+i*.27,y=4.23+.14*i,z=side*(.5+.18*i);
        sweep([post-w,y,z],[post+w,y,z],2,.22,.13,i===1?patina:beam);
      }
    }
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geom.computeVertexNormals();geom.computeBoundingSphere();
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.84});
  const mesh=new T.Mesh(geom,mat);mesh.receiveShadow=true;mesh.castShadow=true;
  mesh.name=gate.name+' · 翘檐斗拱';parent.add(mesh);return mesh;
}
