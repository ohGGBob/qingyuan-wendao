import * as T from 'three';

/*
 * Wind-cut wall below the retreat. Reuse both world-space rock projections
 * and the signed height channels of CanonEscarpments' packed granite. Larger
 * joints are measured in metres rather than in UV-per-chunk: the geological
 * strike remains continuous as the terrain changes LOD and origin.
 *
 * Only the steep slopes and the back two tiers of shelves change. The courtyard,
 * paving, sky, shadows and aerial perspective still come from the host.
 */
const beds=/* glsl */`
 vec3 bluff=vStone-retreatAnchor;
 float rangeBank=length(bluff.xz);
 float cove=smoothstep(14.,24.,rangeBank)*(1.-smoothstep(82.,144.,rangeBank));
 float cliffBase=cove*smoothstep(.38,.82,grade)*(1.-smoothstep(143.,248.,radius));
 // Long spalls split across more steeply dipping beds. The coarse field
 // has 3–8 m facets, while the fine map already resolves the broken lips.
 float runBank=dot(bluff.xz,vec2(.908,.419));
 float stepBank=dot(bluff.xz,vec2(-.419,.908));
 float dip=bluff.y+.226*runBank-.083*stepBank;
 float bow=.71*fold+.29*split;
 float fault=dip+1.32*bow+.23*cracked.a;
 vec2 jointUV=vec2((runBank-.31*bluff.y+.78*fold)/43.,(fault+.12*runBank)/51.);
 vec2 transverseUV=vec2((stepBank+.329*bluff.y-.92*bow)/57.,(fault-.279*runBank)/62.);
 // Derivatives are taken before the spatial branch so changing the
 // resolution or walking across a boundary never forces an invalid mip.
 vec4 bankUV=vec4(jointUV,transverseUV);
 vec4 bankDx=dFdx(bankUV),bankDy=dFdy(bankUV);
 float levelBank=fault*.332+.227*cracked.r+.036*rough.r;
 float ss=max(.001,fwidth(levelBank));
 if(cliffBase>.0001){
   vec4 wall=mix(textureGrad(granite,bankUV.xy,bankDx.xy,bankDy.xy),
                 textureGrad(granite,bankUV.zw,bankDx.zw,bankDy.zw),faceMix);
   float gradeBank=smoothstep(.29,.76,wall.r*.8+.3*cracked.a);
   float joint=1.-smoothstep(.19,.47,.81*wall.r+.19*cracked.r);
   float slab=levelBank+.29*wall.r;
   float h=fract(slab),gritFade=1.-smoothstep(.058,.24,ss);
   float line=(1.-smoothstep(.017,.087+ss,min(h,1.-h)))*gritFade;
   float lip=(smoothstep(.009,.101,h)-smoothstep(.101,.32,h))*gritFade;
   float erode=smoothstep(.42,.69,wall.a*.58+.28*fold+.214*rough.a);
   float breaks=.8*erode*line+joint;
   float outcrop=.51+.72*gradeBank+.24*(fold-.38)+.25*lip*erode-.54*breaks;
   vec3 oxides=mix(vec3(.044,.102,.149),vec3(.145,.221,.207),gradeBank);
   // Old water seeps out of the joints: green on the ledge, streaked
   // underneath. Break it up along the joint network rather than in UVs.
   float scrub=.71*wall.a+.34*rough.a+.104*face.y+.136*lip;
   float lichen=smoothstep(.695,.836,scrub-.10*joint+.129*wall.r);
   oxides=mix(oxides,vec3(.171,.236,.081)*(.64+.44*fold),lichen*.77);
   vec3 bed=mix(diffuseColor.rgb,oxides,.79)*(.59+.48*seam);
   bed*=mix(.73,1.15,cracked.a)*max(.11,outcrop);
   bed*=1.+(.25*stratFace-.14*breakLine)*(1.-smoothstep(.09,.52,spacing));
   bed+=vec3(.063,.071,.024)*lip*erode*(1.-joint)*(.44+.83*lichen);
   diffuseColor.rgb=mix(diffuseColor.rgb,bed,cliffBase);
   vec3 normalBank=mix(cutX,cutY,faceMix)*(.49*(wall.g-.5))+
     vec3(0.,.61*(wall.b-.5)+.19*lip*erode-.14*breaks,0.);
   normalBank-=face*dot(normalBank,face);
   normal=normalize(normal+mat3(viewMatrix)*(normalBank+.46*rocksNormal)*cliffBase);
 }
`;

// Echo the same damp slate on the two outer spurs already in the garden.
// Trunk, tread and foreground vertices share the batch, but have a different
// surface tag. Do not draw new sheets of rock over an existing surface.
const spurs=/* glsl */`
 float spur=smoothstep(14.7,19.1,length(vLocalBank.xz))*step(.16,vBank);
 if(spur>.0001){
   float slope=vLocalBank.y+.226*land.x-.083*land.y+.44*fold;
   float bedding=paper(vec2(line.x*.506,slope*1.75+river*.47));
   float foldLine=paper(vec2(slope*1.14-.83*facet,line.x*.158+fold*.51));
   float splitRock=1.-smoothstep(.19,.45,foldLine*.76+bedding*.24);
   float blade=smoothstep(.43,.59,.72*bedding+.30*river);
   float weathering=1.+.59*(foldLine-.5)+.39*(blade-.5)+.28*(facet-.5)-.31*splitRock;
   float green=smoothstep(.642,.81,.33*cover+.36*bedding+.33*fold+.15*upper);
   // Keep the receding shoulder quieter than the detailed close shelves.
   vec3 bankInk=outgoingLight*mix(1.,clamp(weathering,.42,1.44),.63);
   bankInk*=mix(vec3(1.),vec3(1.09,1.13,.82),green);
   outgoingLight=mix(outgoingLight,bankInk,spur);
 }
`;

type Mineral=T.MeshStandardMaterial|T.MeshLambertMaterial;
export interface RetreatRidgeBinding{
 readonly materials:number;
 dispose():void;
}
const active=new WeakMap<Mineral,{restore:()=>void;users:number}>();
function attach(material:Mineral,anchor:T.Vector3){
 const prior=active.get(material);
 if(prior){prior.users++;return prior}
 const original=material.onBeforeCompile,originalKey=material.customProgramCacheKey;
 const key=originalKey.call(material)+'/retreat-slate-1';
 const shelf=material instanceof T.MeshLambertMaterial;
 const compile:Mineral['onBeforeCompile']=(shader,renderer)=>{
  original.call(material,shader,renderer);
  const src=shader.fragmentShader;
  if(shelf){
   const marker='#include <opaque_fragment>';
   if(!src.includes(marker)||!src.includes('float river=')||!src.includes('vec3 vLocalBank'))return;
   shader.fragmentShader=src.replace(marker,spurs+marker);
   return;
  }
  const marker='#include <normal_fragment_maps>';
  if(!src.includes(marker)||!src.includes('vec3 rocksNormal')||!src.includes('vec3 vStone')||!shader.uniforms.granite)return;
  shader.uniforms.retreatAnchor={value:anchor};
  shader.fragmentShader='uniform vec3 retreatAnchor;\n'+src.replace(marker,marker+'\n'+beds);
 };
 material.customProgramCacheKey=()=>key;
 material.onBeforeCompile=compile;material.needsUpdate=true;
 const entry={users:1,restore(){
   if(--entry.users)return;
   active.delete(material);
   if(material.onBeforeCompile!==compile)return;
   material.onBeforeCompile=original;
   material.customProgramCacheKey=originalKey;
   material.needsUpdate=true;
 }};
 active.set(material,entry);return entry;
}

/** Mount once, after adding the mountain garden. Its propagated material
 * automatically covers newly streamed chunks as well. No new geometry,
 * material, shadow draw, texture or per-frame listener. Dispose before a
 * host reuses the same world for a different trial or a different origin. */
export function installRetreatRidges(scene:T.Scene,origin:T.Vector3):RetreatRidgeBinding{
 const surfaces=new Set<Mineral>(),anchor=origin.clone();
 scene.traverse(o=>{
  if(!(o instanceof T.Mesh))return;
  const material=o.material;
  if(o.userData.anchor&&material instanceof T.MeshStandardMaterial&&
    material.customProgramCacheKey().startsWith('mineral/cliff/canonical-ridge-'))surfaces.add(material);
  else if(material instanceof T.MeshLambertMaterial&&
    material.customProgramCacheKey().startsWith('retreat-pine-shale-'))surfaces.add(material);
 });
 const entries=Array.from(surfaces,m=>attach(m,anchor));
 let closed=false;
 return {materials:entries.length,dispose(){
  if(closed)return;closed=true;
  for(const e of entries)e.restore();
 }};
}
