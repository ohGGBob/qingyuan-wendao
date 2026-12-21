import * as T from 'three';

/** A local alternative footprint for the already-drawn West bank. Its fragment
 * shader, current map, six wind apertures and fog density are the stock ones.
 * Only the depth of this single draw changes, inside a near-costume oval.
 * The depth attachment already contains the opaque character and the props,
 * so sky/buildings behind the wrist do not see a hole. No target, depth copy,
 * second scene render, per-frame geometry change or actor material override. */
const depthVertex=/* glsl */`
 uniform vec4 wristDepth;
 varying vec3 ray;
 void main(){
  vec3 viewCentre=(viewMatrix*vec4(wristDepth.xyz,1.)).xyz;
  float range=max(.21,-viewCentre.z);
  vec4 centreClip=projectionMatrix*vec4(viewCentre,1.);
  vec2 centre=centreClip.xy/max(.21,centreClip.w);
  vec2 units=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  vec2 footprint=vec2(.69,1.02)*wristDepth.w*units/range;
  float layer=position.z;
  vec2 xy=centre+position.xy*footprint*(layer<1.5?1.:1.18);
  // Outer wheel is outside all four viewport corners for every legal aspect.
  // Inside it, depths collapse to the near plane and behave exactly like the
  // stock full-screen fog, including for scenery on the same line of sight.
  if(layer>2.5) xy=centre+position.xy*(length(centre)+length(footprint)*1.18+3.);
  vec4 back=projectionMatrix*vec4(0.,0.,-range-.42,1.);
  float at=layer<1.5&&wristDepth.w>.0&&viewCentre.z<-.21
           ?clamp(back.z/back.w,-.99999,.9999999):-1.;
  ray=vec3((xy+vec2(projectionMatrix[2][0],projectionMatrix[2][1]))/units,-1.)*mat3(viewMatrix);
  gl_Position=vec4(xy,at,1.);
 }`;

/** N+N+N vertices; standard hardware depth test, no per-fragment depth math. */
export function wristSurface(stock:T.ShaderMaterial){
 const N=24,positions:number[]=[0,0,0],ix:number[]=[];
 for(let k=1;k<=3;k++)for(let i=0;i<N;i++){
  const angle=2*Math.PI*i/N;positions.push(Math.cos(angle),Math.sin(angle),k);
 }
 const vertex=(k:number,i:number)=>1+(k-1)*N+i%N;
 for(let i=0;i<N;i++){
  ix.push(0,vertex(1,i),vertex(1,i+1));
  for(let k=1;k<=2;k++){
   ix.push(vertex(k,i),vertex(k+1,i),vertex(k+1,i+1),
     vertex(k,i),vertex(k+1,i+1),vertex(k,i+1));
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(ix);
 const m=new T.ShaderMaterial({name:'西坳起腕 · 仅遮挡近身实物',
  // Keep the radial colour aperture dark; positioning data is used by the
  // depth footprint alone. Do not expose a hole through the building behind him.
  uniforms:{...stock.uniforms,wristDepth:stock.uniforms.actorLit,actorLit:{value:new T.Vector4(0,0,0,0)}},
  defines:{...stock.defines},vertexShader:depthVertex,fragmentShader:stock.fragmentShader,
  transparent:stock.transparent,depthTest:true,depthWrite:false,blending:stock.blending});
 const mesh=new T.Mesh(g,m);mesh.name='前山 · 起腕近身深度';mesh.frustumCulled=false;mesh.renderOrder=16;
 mesh.visible=false;mesh.raycast=()=>{};
 return mesh;
}
