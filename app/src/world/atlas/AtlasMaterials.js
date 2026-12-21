// Procedural, world-space material detail only. Geometry, collision, deck
// height, map and save routes are still driven entirely by AtlasCore.
function splice(shader,base,fragment){
  if(!shader.includes(base))throw new Error('Atlas shader hook not found: '+base);
  return shader.replace(base,base+'\n'+fragment);
}
const groundNoise=`
float yueHash(vec2 k){
  vec3 p=fract(vec3(k.xyx)*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float yueNoise(vec2 q){
  vec2 i=floor(q),f=fract(q);
  f=f*f*(3.0-2.0*f);
  return mix(mix(yueHash(i),yueHash(i+vec2(1.,0.)),f.x),
             mix(yueHash(i+vec2(0.,1.)),yueHash(i+1.),f.x),f.y);
}
`;
export function configureAtlasLand(material,light={value:0}){
  material.customProgramCacheKey=()=> 'qy-atlas-land-gravel-v09';
  material.onBeforeCompile=shader=>{
    shader.vertexShader=splice(shader.vertexShader,'#include <common>',`
attribute vec4 qyAtlasMix;
attribute float qyAtlasLight;
varying float vYueLight;
varying vec3 vYueSurface;
varying vec4 vYueGroundMix;
`);
    shader.vertexShader=splice(shader.vertexShader,'#include <begin_vertex>',`
vYueSurface=(modelMatrix*vec4(transformed,1.0)).xyz;
vYueGroundMix=qyAtlasMix;
vYueLight=qyAtlasLight;
`);
    shader.uniforms.yueNightLight=light;
    shader.fragmentShader=splice(shader.fragmentShader,'#include <common>',`
varying float vYueLight;
uniform float yueNightLight;
varying vec3 vYueSurface;
varying vec4 vYueGroundMix;
`+groundNoise);
    shader.fragmentShader=splice(shader.fragmentShader,'#include <color_fragment>',`
vec2 yueXZ=vYueSurface.xz;
float yueRange=distance(cameraPosition,vYueSurface);
float yueNear=1.0-smoothstep(24.,108.,yueRange);
float yuePixel=max(.0001,length(fwidth(yueXZ)));
float yuePatch=yueNoise(yueXZ*.42 + vec2(.19,6.8));
float yueSand=yueNoise(yueXZ*2.62);
float yueMottle=(yuePatch-.48)*.21+(yueSand-.52)*.091*yueNear;
vec2 brickField=yueXZ/vec2(.74,.49);
vec2 brickCell=fract(vec2(brickField.x+mod(floor(brickField.y),2.)*.5,brickField.y));
float brickEdge=min(min(brickCell.x,1.-brickCell.x),min(brickCell.y,1.-brickCell.y));
float brickFace=smoothstep(.027,.081,brickEdge);
brickFace=mix(.67,brickFace,1.-smoothstep(.085,.29,yuePixel));
float slightStones=smoothstep(.68,.87,yueSand) * yueNear * (1.0-vYueGroundMix.y);
vec3 atlasBase=diffuseColor.rgb*(.94 + yueMottle);
atlasBase*=1.+((brickFace-.67)*.23+.037*(yuePatch-.51))*vYueGroundMix.y*yueNear;
atlasBase=mix(atlasBase,atlasBase*1.13,slightStones*(.08+vYueGroundMix.x*.23));
// A few exposed pieces of flint and warmer compacted sand on earthen
// paths. The cell is fixed in *world metres*, not screen pixels. Fade the
// smallest marks by footprint before they would become sub-pixel noise.
float trackClose=vYueGroundMix.x*(1.-vYueGroundMix.y)*(1.-smoothstep(12.,37.,yueRange));
if(trackClose>.006){
  vec2 gritField=yueXZ*vec2(1.73,2.16);
  vec2 gritID=floor(gritField);
  float seed=yueHash(gritID),turn=yueHash(gritID+vec2(12.,9.));
  vec2 q=fract(gritField)-mix(vec2(.235),vec2(.765),vec2(turn,seed));
  q.x+=q.y*(turn-.5)*1.19;
  q.y*=1.21+seed*.77;
  float crown=mix(.064,.184,turn*turn);
  float soft=min(.08,.014+yuePixel*.89);
  float edge=length(q);
  float stone=(1.-smoothstep(crown-soft,crown+soft,edge))*(1.-smoothstep(.032,.15,yuePixel));
  float chips=stone*smoothstep(.18,.58,seed);
  float rim=smoothstep(-.063,.052,q.x+.64*q.y);
  vec3 chert=mix(vec3(.47,.48,.49),vec3(1.72,1.74,1.65),rim);
  float drag=(yueSand-.52)*.21+(yuePatch-.5)*.19;
  vec3 trail=mix(atlasBase*(1.+drag),atlasBase*chert,chips*.92);
  atlasBase=mix(atlasBase,trail,trackClose);
}
// The track of two wheels is restricted to the farm descent. The outer
// edge of each shallow rut catches the light; interrupt the lines where
// grass or silt has disturbed the wheel bed.
float byLane=vYueGroundMix.z*yueNear;
if(byLane>.001){
  float rough=yueNoise(yueXZ*3.75+.41),fine=yueNoise(yueXZ*9.7-1.59);
  float fineAA=1.-smoothstep(.018,.088,yuePixel);
  float strip=abs(vYueGroundMix.w+(yuePatch-.5)*.42);
  float groove=abs(strip-1.11+(yueSand-.5)*.127+(fine-.5)*fineAA*.055);
  float rut=(1.-smoothstep(.067,.25,groove))*(.54+.5*smoothstep(.17,.78,yuePatch));
  float lip=(1.-smoothstep(.026,.116,abs(groove-.26)))*(.49+.51*rough);
  float shoulder=smoothstep(2.08,4.22,strip)*(1.-smoothstep(5.1,9.3,strip));
  float grit=smoothstep(.68,.90,.31*rough+.69*fine)*(1.-rut)*(.48+.52*shoulder)*fineAA;
  float yuePackedTone=1.041-rut*.36+lip*.19+(rough-.46)*.132+(fine-.5)*.138*fineAA;
  vec3 tamped=atlasBase*yuePackedTone;
  tamped=mix(tamped,tamped*vec3(1.46,1.37,1.21),grit*.73);
  tamped*=mix(vec3(1.087,1.017,.912),vec3(.62,.88,.66),shoulder*(.48+.5*yueSand));
  atlasBase=mix(atlasBase,tamped,byLane);
}
diffuseColor.rgb=atlasBase;
`);
    shader.fragmentShader=splice(shader.fragmentShader,'#include <emissivemap_fragment>',`
totalEmissiveRadiance+=vec3(1.,.344,.081)*diffuseColor.rgb*vYueLight*yueNightLight*1.46;
`);
  };
}
export function configureAtlasWater(material,light={value:0}){
  const time={value:0};
  material.customProgramCacheKey=()=> 'qy-atlas-canal-current-v14';
  material.onBeforeCompile=shader=>{
    shader.uniforms.yueFlowTime=time;shader.uniforms.yueRiverNight=light;
    const vary=`
varying vec3 vYueWater;
varying vec4 vYueFlow;
varying vec3 vYueMoor;`;
    shader.vertexShader=splice(shader.vertexShader,'#include <common>',vary+`
attribute vec4 qyYueFlow;
attribute vec3 qyYueMoor;`);
    shader.vertexShader=splice(shader.vertexShader,'#include <begin_vertex>',`
vYueWater=(modelMatrix*vec4(transformed,1.0)).xyz;
vYueFlow=qyYueFlow;vYueMoor=qyYueMoor;`);
    shader.fragmentShader=splice(shader.fragmentShader,'#include <common>',vary+`
uniform float yueFlowTime;
uniform float yueRiverNight;`+groundNoise);
    shader.fragmentShader=splice(shader.fragmentShader,'#include <color_fragment>',`
// The long and short ripples advect at different speeds. Follow the canal
// rather than the view direction so the water stays put as the player turns.
vec3 yueToEye=cameraPosition-vYueWater;
float yueRange=max(.01,length(yueToEye));
vec3 yueView=yueToEye/yueRange;
vec2 yueStream=vec2(vYueFlow.y,vYueWater.z);
vec2 yueFoot=fwidth(yueStream);
float yueClose=1.-smoothstep(23.,91.,yueRange);
float yueMicro=yueClose*(1.-smoothstep(.061,.263,max(yueFoot.x,yueFoot.y)));
float yueStep=yueFlowTime*.137;
float yueSwell=yueNoise(yueStream*vec2(.36,.23)+vec2(.27,-.88)*yueStep);
vec2 yueSlip=yueStream+vec2(.46,-.73)*yueSwell;
float yueRoll=yueNoise((yueSlip+vec2(-.16,.15)*yueSlip.yx)*vec2(1.69,.57)+vec2(-.59,-1.13)*yueStep);
float yueWind=yueNoise((yueSlip+vec2(.10,-.28)*yueSlip.yx)*vec2(5.13,1.55)+vec2(.83,-1.42)*yueStep+yueRoll*.68);
float yueCrest=mix(yueRoll,yueWind,.42*yueMicro);
float yueFleck=smoothstep(.49,.79,yueWind)*smoothstep(.37,.76,yueRoll)*yueMicro;
float yueLace=1.-smoothstep(.008,.063,abs(yueCrest-.527));
float yueBank=1.-smoothstep(.047,.33,abs(vYueFlow.x-.26+(yueCrest-.5)*.51));
float yueShine=yueFleck*.93+yueLace*yueMicro*smoothstep(.44,.78,yueWind)*.48;
float yueShade=1.-.38*vYueFlow.z;
float yueFoam=yueBank*(.20+.65*yueWind)*yueMicro;
if(vYueMoor.z>.001){
  // Soft contact under each moored hull and bright little scallops around
  // it. Boat centre and yaw are shared with the model, not screen UVs.
  vec2 rel=vYueMoor.xy-yueView.xz*.33;
  rel.x+=.18*(yueCrest-.5);
  vec2 keel=rel*vec2(1.11,.436);
  float hull=dot(keel,keel);
  yueShade*=1.-.61*(1.-smoothstep(.18,2.19,hull))*vYueMoor.z;
  yueFoam+=vYueMoor.z*(1.-smoothstep(.014,.47,abs(hull-1.13)))*(.06+.91*yueFleck)*yueMicro;
}
float yueAngle=1.-clamp(yueView.y,0.,1.);
float yueSky=yueAngle*yueAngle*(.19+.27*yueSwell+.15*yueCrest);
float yueChop=.96+(yueSwell-.50)*.24+yueClose*(yueCrest-.48)*.29;
diffuseColor.rgb=mix(diffuseColor.rgb*yueChop,vec3(.42,.65,.68),yueSky*.46);
diffuseColor.rgb=(diffuseColor.rgb+vec3(.23,.33,.30)*yueFoam)*yueShade;
`);
    shader.fragmentShader=splice(shader.fragmentShader,'#include <normal_fragment_maps>',`
// Perturb only the shading normal. Walk, water level and depth are fixed.
normal=normalize(normal+mat3(viewMatrix)*vec3((yueRoll-.5)*.29,0.,(yueWind-.5)*.17)*yueMicro);
`);
    shader.fragmentShader=splice(shader.fragmentShader,'#include <emissivemap_fragment>',`
vec3 yueAir=mix(vec3(.37,.59,.69),vec3(.086,.18,.285),yueRiverNight);
totalEmissiveRadiance+=yueAir*(.23*yueSky+.158*yueShine+.092*yueFoam)*yueShade;
float yueAmber=vYueFlow.w*yueRiverNight*(.22+.22*yueSwell+.84*yueShine+.13*yueCrest);
totalEmissiveRadiance+=vec3(1.,.34,.072)*yueAmber;
`);
  };
  return t=>{time.value=t};
}

// Transparent mip-like fading of the fine details keeps panel joins crisp
// at the player's feet without turning into a dotted moiré in the distance.
export function configureAtlasDeck(material,stone=false){
  material.customProgramCacheKey=()=>stone?'qy-atlas-cut-stone-v03':'qy-atlas-river-pine-board-v03';
  material.onBeforeCompile=shader=>{
    shader.vertexShader=splice(shader.vertexShader,'#include <common>',`
attribute vec2 qyAtlasDeck;
varying vec2 vYueDeck;
`);
    shader.vertexShader=splice(shader.vertexShader,'#include <begin_vertex>','vYueDeck=qyAtlasDeck;');
    shader.fragmentShader=splice(shader.fragmentShader,'#include <common>',`
varying vec2 vYueDeck;
`+groundNoise+`
float yueSeam(float q,float size,float aa){
  float d=abs(fract(q+.5)-.5);
  return 1.-smoothstep(max(.001,size-aa*.57),size+aa*.69,d);
}
`);
    shader.fragmentShader=splice(shader.fragmentShader,'#include <color_fragment>',stone?`
{
vec2 pos=vYueDeck;
float row=pos.y/.62;
float col=pos.x/1.31;
float ax=max(.002,fwidth(col)), ay=max(.002,fwidth(row));
float crisp=1.-smoothstep(.19,.68,max(ax,ay));
float stoneRow=floor(row);
float offset=(mod(stoneRow,2.))*.5;
float seam=max(yueSeam(row,.029,ay),yueSeam(col+offset,.019,ax));
vec2 cell=vec2(floor(col+offset),stoneRow);
float speckle=yueNoise(pos*2.9), quartz=yueNoise(pos*10.3);
float shade=.90+(yueHash(cell)-.49)*.28+(speckle-.48)*.17+(quartz-.5)*.11*crisp;
vec3 stoneStone=diffuseColor.rgb*shade;
stoneStone=mix(stoneStone,stoneStone*vec3(.65,.67,.68),seam*crisp*.79);
diffuseColor.rgb=stoneStone;
}
`:`
{
vec2 pos=vYueDeck;
float row=pos.x/.70;
float ax=max(.002,fwidth(row));
float crisp=1.-smoothstep(.16,.61,ax);
float plank=floor(row);
float jointCoord=pos.y/3.21+yueHash(vec2(plank,9.6))*.78;
float az=max(.002,fwidth(pos.y/3.21));
float seam=yueSeam(row,.041,ax);
float split=yueSeam(jointCoord,.009,az)*.63;
float bevel=yueSeam(row+.073,.026,ax)*(1.-seam);
float n=yueHash(vec2(plank,floor(jointCoord)));
float growth=yueNoise(pos*vec2(15.8,.62)+vec2(n*4.31,n*.57));
float fibre=yueNoise(pos*vec2(6.2,1.39)+vec2(n,n*10.8));
float low=yueNoise(pos*vec2(.27,.53));
float stain=(low-.5)*.19+(growth-.49)*.14*crisp+(fibre-.49)*.13*crisp;
float shade=1.02+(n-.5)*.26+stain+bevel*crisp*.124;
vec3 warm=vec3(1.035,.99,.94), grey=vec3(.91,.98,1.05);
vec3 timber=diffuseColor.rgb*shade*mix(grey,warm,.2+.68*n);
diffuseColor.rgb=mix(timber,timber*vec3(.57,.54,.49),max(seam,split)*crisp*.86);
}
`);
  };
}
