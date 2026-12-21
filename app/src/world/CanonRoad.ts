import * as T from 'three';
import {Atelier,PI,rot,sin,cos,seedGenerator,texture} from './CanonAtelier';

type Path=(x:number,z:number)=>number;

/** A repeatable, sub-metre material. The same aggregate is visible on cut
 * granite and trodden earth, without scale jumps between stone blocks. */
function aggregate(){
  const r=seedGenerator(98487);
  const tex=texture(512,512,c=>{
    const image=c.createImageData(512,512);
    for(let y=0;y<512;y++)for(let x=0;x<512;x++){
      const i=(x+y*512)*4;
      const h=202+10*sin(x*PI/32+y*PI/64+sin(y*PI/16))+6*cos(y*PI/8+1.9*cos(x*PI/16))+
        8*sin(x*PI/128+1.4*cos(y*PI/32))+11*cos(y*PI/256+sin(x*PI/32))+r(-17,14);
      image.data[i]=h+4;image.data[i+1]=h;image.data[i+2]=h-5;image.data[i+3]=255;
    }
    c.putImageData(image,0,0);
    for(let i=0;i<2580;i++){
      const x=r(3,509),y=r(2,510),u=r(.28,2.28);
      c.fillStyle='rgba(56,42,36,'+r(.16,.4)+')';
      c.beginPath();c.ellipse(x,y,u,u*.63,r(-.57,.67),0,2*PI);c.fill();
      c.fillStyle='rgba(255,249,229,'+r(.32,.81)+')';
      c.beginPath();c.ellipse(x-.25,y-.5*u,u*.73,u*.39,0,0,2*PI);c.fill();
    }
  });
  if(tex){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;}
  return tex;
}
function stoneShape(){
  // Slightly chipped corners. Shared instance matrix variations mark the
  // sloping surface; the hardened bevel does not share the top normals.
  const outline=[[-.46,-.488],[-.503,-.399],[-.481,.439],[-.364,.49],[.416,.48],[.505,.399],[.486,-.336],[.356,-.50]];
  const p:number[]=[],uv:number[]=[],shade:number[]=[],idx:number[]=[];
  function add(x:number,y:number,z:number,brightness:number){
    p.push(x,y,z);uv.push(x+.50,z+.50);shade.push(brightness,brightness,brightness);
  }
  add(0,.5,0,1);
  for(let i=0;i<8;i++){
    const [x,z]=outline[i];add(x*.92,.5,z*.92,1.12);
    idx.push(0,i+1,1+(i+1)%8);
  }
  for(let i=0;i<8;i++){
    const [x,z]=outline[i],[b,d]=outline[(i+1)%8],o=p.length/3;
    add(x*.92,.5,z*.92,1.33);add(x,.426,z,.85);add(b*.92,.5,d*.92,1.33);add(b,.426,d,.85);
    add(x,.426,z,.78);add(x,-.5,z,.39);add(b,.426,d,.78);add(b,-.5,d,.39);
    idx.push(o,o+1,o+2,o+2,o+1,o+3,o+4,o+5,o+6,o+6,o+5,o+7);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(shade,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}

/** One gridded soil skin per district. The terrain interpolator and this skin
 * share the same integer grid and diagonal, including on the trial climb.
 * Alpha at the verges blends into the existing grass footprint. */
function earth(a:Atelier,path:Path,map:T.Texture|null){
  const texMat=new T.MeshLambertMaterial({map,vertexColors:true,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-1});
  texMat.onBeforeCompile=s=>{
    s.uniforms.dusk=a.dark;
    s.fragmentShader='uniform float dusk;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 sky=mix(vec3(.073,.083,.095),vec3(.010,.026,.043),dusk);
      outgoingLight+=diffuseColor.rgb*sky;
      diffuseColor.a*=1.-smoothstep(68.,138.,length(vViewPosition));
      #include <opaque_fragment>
    `);
  };
  const r=seedGenerator(130544);
  for(const [x0,x1,z0,z1] of [[-173,-119,655,705],[-119,-33,623,691],[-33,84,536,653]]){
    const p:number[]=[],uv:number[]=[],tint:number[]=[],idx:number[]=[];
    const coords=new Map<number,number>();
    function vert(x:number,z:number){
      const id=x*1024+z;
      const v=coords.get(id);
      if(v!==undefined)return v;
      const k=p.length/3;
      const d=path(x,z);
      const town=x>-116&&x<-52;
      const width=town?5.76:x>27?2.6:3.87;
      const bend=.28*sin(x*1.1+.95*z)+.43*cos(z*.43-x*.37);
      const alpha=1-T.MathUtils.smoothstep(d+bend,width*.46,width+.38);
      const wear=T.MathUtils.smoothstep(d,width*.45,width);
      const y=a.terrain(x,z);
      p.push(x,y+.0033,z);uv.push(x*.219,z*.219);
      const tintHere=new T.Color(town?0xddd2b4:x>24?0xc6b596:0xe5c398);
      tintHere.lerp(new T.Color(0x9f9f60),wear*.75);
      tintHere.multiplyScalar(r(.89,1.11)+.078*sin(x*1.8-z*.6)+.084*cos(x*.58+z*.91));
      // Darker wash at the washed-out shoulders, but not a straight black
      // border. Fine sand settles in the low grooves of the existing path.
      const fan=.5+.5*sin(x*.83-z*.38+.7*cos(z*1.14));
      const wet=wear*T.MathUtils.smoothstep(fan,.22,.82);
      tintHere.lerp(new T.Color(town?0x9e947b:x>24?0x8c8f77:0xa79676),wet*.22);
      tint.push(tintHere.r,tintHere.g,tintHere.b,.975*alpha);
      coords.set(id,k);
      return k;
    }
    for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){
      const d=path(x+.5,z+.5);
      if(d>8)continue;
      const j=vert(x,z),k=vert(x,z+1),l=vert(x+1,z),m=vert(x+1,z+1);
      idx.push(j,k,l,m,l,k);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(tint,4));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const m=new T.Mesh(g,texMat);
    m.name='风化土路 · 近景';m.receiveShadow=true;m.matrixAutoUpdate=false;m.renderOrder=-5;
    a.scene.add(m);
    a.every((_t,_n,v)=>{m.visible=v.x>x0-139&&v.x<x1+139&&v.z>z0-139&&v.z<z1+139&&v.y<209});
  }
}
export function cutStones(a:Atelier,path:Path){
  const map=aggregate(),g=stoneShape();
  const mat=new T.MeshLambertMaterial({map,vertexColors:true});
  mat.onBeforeCompile=s=>{
    s.uniforms.dusk=a.dark;
    s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #ifdef USE_MAP
        vMapUv=fract(instanceMatrix[3].xz*.203)+uv*vec2(.24,.18);
      #endif
    `);
    s.fragmentShader='uniform float dusk;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*mix(vec3(.113,.122,.142),vec3(.036,.065,.10),dusk);
      #include <opaque_fragment>
    `);
  };
  earth(a,path,map);
  return (c:number,x:number,y:number,z:number,w:number,h:number,d:number,q=rot(),range=87)=>
    a.at('石径',g,mat,c,x,y,z,w,h,d,q,false,range);
}
