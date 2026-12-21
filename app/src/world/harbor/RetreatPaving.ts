import * as T from 'three';

type Sample=(x:number,z:number)=>number;
const palette=[0x9b9587,0x939186,0xa29b89,0x929693,0xa0a597].map(c=>new T.Color(c));
const slabMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,
 polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
const uvShader=`
varying vec3 vWardPave;
float np(vec2 p){return fract(sin(dot(p,vec2(137.9,73.17)))*41487.25);}
float grit(vec2 p){
 vec2 b=floor(p),q=fract(p);q=q*q*(3.-2.*q);
 return mix(mix(np(b),np(b+vec2(1,0)),q.x),mix(np(b+vec2(0,1)),np(b+vec2(1,1)),q.x),q.y);
}
`;
slabMaterial.onBeforeCompile=(s)=>{
 s.vertexShader='varying vec3 vWardPave;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWardPave=position;');
 s.fragmentShader=uvShader+s.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 vec2 stoneP=vWardPave.xz;
 float whorl=(grit(stoneP*4.94)*.15+grit(stoneP*19.52)*.065+grit(stoneP*108.11)*.04)-.09;
 diffuseColor.rgb*=1.+whorl;
 `);
};
slabMaterial.customProgramCacheKey=()=> 'retreat-stone-grit-v1';

export function makeRetreatPaving(sample:Sample){
 const pos:number[]=[],rgb:number[]=[];
 const chroma=new T.Color();
 const point=(x:number,z:number,color:T.Color,r:number)=>{
  pos.push(x,sample(x,z)+r,z);rgb.push(color.r,color.g,color.b);
 };
 const quads=(cx:number,cz:number,w:number,d:number,resX:number,resZ:number,c:T.Color,height:number)=>{
  for(let i=0;i<resX;i++)for(let j=0;j<resZ;j++){
   const x=cx+(i/resX-.5)*w,z=cz+(j/resZ-.5)*d,x1=x+w/resX,z1=z+d/resZ;
   point(x,z,c,height);point(x,z1,c,height);point(x1,z1,c,height);
   point(x,z,c,height);point(x1,z1,c,height);point(x1,z,c,height);
  }
 };
 // Dark lime bedding hides poking grass under the chipped mortar joints.
 quads(0,0,4.39,5.41,34,42,new T.Color(0x65685f),.031);
 for(let j=-4;j<=4;j++){
  const end=(j===-4||j===4)?.585:.639;
  for(let i=-2;i<=2;i++){
   const x=.86*i+(j%2!==0?.02:0),z=.595*j;
   const strain=Math.sin(i*17.22+j*74.09),gap=.012+.006*strain;
   chroma.copy(palette[((i+j*17)%5+5)%5]).multiplyScalar(1+strain*.065);
   quads(x,z,.855-gap,end-gap,7,6,chroma,.043+.003*strain);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.computeVertexNormals();
 const mesh=new T.Mesh(g,slabMaterial);mesh.name='闭关亭 · 细分旧石板与灰缝';
 mesh.receiveShadow=true;
 return mesh;
}
