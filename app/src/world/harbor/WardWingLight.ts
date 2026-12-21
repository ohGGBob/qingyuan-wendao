import * as T from 'three';

/**
 * Transmission through paper, and the faint pools of reflected light on wood.
 * The host's single shadow-casting sun stays in charge of the direct light.
 * One material also fits the two separately instanced, moving door leaves.
 * All lengths are in garden metres, relative to the wing kit's root.
 */
export interface WardWingLight {
  readonly paper:T.ShaderMaterial;
  update(time:number,night:number):void;
  dispose():void;
}

const projectionVertex=/* glsl */`
  uniform vec3 wingOrigin;
  varying vec3 there;
  varying vec3 still;
  void main(){
    vec4 q=vec4(position,1.);
    #ifdef USE_INSTANCING
      q=instanceMatrix*q;
    #endif
    still=q.xyz;
    vec4 wp=modelMatrix*q;
    there=wp.xyz-wingOrigin;
    gl_Position=projectionMatrix*viewMatrix*wp;
  }
`;
const lighting=/* glsl */`
  varying vec3 there;
  varying vec3 still;
  uniform float wingClock;
  uniform float wingDay;
  float sq(float x){return x*x;}
  float patchOfLight(vec2 p,vec2 c,vec2 radius){
    vec2 s=(p-c)/radius;
    return exp(-dot(s,s));
  }
  // Two gaps either side of the old tree outside the southern window.
  // Only diffuse transmission is added: direct sun almost never reaches
  // the washstand through the crown.
  float sunlit(vec2 p){
    float t=wingClock;
    p.x+=.023*sin(t*.791+3.*p.y)+.016*cos(t*.484);
    return .54*patchOfLight(p,vec2(-1.025,.4),vec2(.39,.53))
      +.49*patchOfLight(p,vec2(.016,.133),vec2(.416,.38))
      +.25*patchOfLight(p,vec2(-.477,-.421),vec2(.159,.183));
  }
  float lattice(float u,float period,float halfWidth,float soft){
    float distanceToRail=abs(fract(u/period+.5)-.5)*period;
    return smoothstep(halfWidth-soft,halfWidth+soft,distanceToRail);
  }
`;
const transmission=/* glsl */`
  uniform vec3 wingOrigin;
  float paperGrain(vec2 p){
    vec3 h=fract(vec3(p.xyx)*vec3(.1637,.1061,.1021));
    h+=dot(h,h.yzx+17.73);
    return fract((h.x+h.y)*h.z);
  }
  float leaf(vec2 p,vec2 a,vec2 b,float w){
    vec2 d=b-a;
    float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);
    float width=w*(4.*t*(1.-t))*(1.2-.4*t);
    return 1.-smoothstep(width-.012,width+.026,length(p-a-t*d));
  }
  // Let a single branch cross several mullions; the panes are not
  // repeating tiles. The entire branch sways from its root at the sill.
  float bough(vec2 p){
    p.x+=.025*sin(.72*wingClock+1.94*p.y)*(.63-p.y);
    p.y+=.014*cos(.917*wingClock+2.43*p.x);
    float axis=.64*p.x+.083+.127*sq(p.x);
    float v=1.-smoothstep(.004,.039,abs(p.y-axis));
    v*=smoothstep(-.381,.049,p.x);
    v=max(v,leaf(p,vec2(.828,.702),vec2(.681,.311),.051));
    v=max(v,leaf(p,vec2(.672,.572),vec2(.484,.23),.052));
    v=max(v,leaf(p,vec2(.618,.532),vec2(.274,.496),.047));
    v=max(v,leaf(p,vec2(.526,.453),vec2(.459,.027),.061));
    v=max(v,leaf(p,vec2(.434,.387),vec2(.126,.526),.041));
    v=max(v,leaf(p,vec2(.313,.298),vec2(.164,-.034),.05));
    v=max(v,leaf(p,vec2(.158,.184),vec2(-.203,.238),.046));
    v=max(v,leaf(p,vec2(.074,.133),vec2(-.157,-.121),.038));
    v=max(v,leaf(p,vec2(-.027,.063),vec2(-.347,.029),.03));
    return v;
  }
  void main(){
    bool south=there.z> -26.82;
    bool top=there.y>2.29;
    vec2 p=south?there.xy+vec2(15.72,-1.65):there.zy+vec2(28.7,top?-2.5:-1.55);
    vec2 uv=south?p:vec2(still.z+28.7,p.y);
    float glow=south?sunlit(p):.28*(1.-smoothstep(.37,1.34,p.x));
    float rib=south?lattice(p.x,.242,.018,.036):top?
       lattice(p.x,.18625,.015,.031):lattice(abs(uv.x)-.395,.114,.014,.025);
    float rim=south?abs(abs(p.y)-.402):top?.16-abs(p.y):abs(abs(p.y)-.392);
    float branch=south?bough(p):0.;
    float age=clamp(wingDay+.342*p.y*wingDay*(1.-wingDay),0.,1.);
    vec3 blue=vec3(.077,.132,.213)*(1.+.29*p.y);
    vec3 morning=mix(vec3(.556,.461,.341),vec3(.823,.707,.546),
       smoothstep(-.56,.55,p.y)) + glow*vec3(.576,.384,.137);
    vec3 color=mix(blue,morning,age);
    vec3 view=cameraPosition-wingOrigin-there;
    if((south?view.z:view.x)>0.){
      vec3 room=vec3(.566,.258,.091)*(1.-.19*p.y);
      color=mix(room,morning*.68,age);
      branch*=.22;
    }
    // Attenuate the dyed fibres when a screen pixel covers several;
    // tiny paper flecks must not sparkle as the camera moves.
    vec2 pixel=fwidth(uv);
    float grain=1.-smoothstep(.0012,.0048,max(pixel.x,pixel.y));
    float fiber=paperGrain(floor(uv*vec2(51.,539.)))-.5;
    float fleck=paperGrain(floor(uv*461.))-.5;
    color*=.80+.121*rib+.079*smoothstep(.004,.056,rim);
    color*=1.-(.161+.269*age)*branch+grain*(.058*fiber+.068*fleck);
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const reflection=/* glsl */`
  float aperture(vec2 p,vec2 r,vec2 feather){
    vec2 v=1.-smoothstep(r-feather,r+feather,abs(p));
    return v.x*v.y;
  }
  // Contact and penumbra for the three fixed ceramic bases. Taking
  // irradiance away in the same pass keeps light out of the vessel feet.
  vec2 porcelain(vec2 p,float foot,float body,float height){
    float footShade=1.-smoothstep(.79*foot,1.43*foot,length(p));
    vec2 along=vec2(.67,.742);
    vec2 ellipse=vec2(dot(p,along)+height*.36,dot(p,vec2(along.y,-along.x)));
    float d=length(ellipse/vec2(body+.36*height,body));
    return vec2(footShade,1.-smoothstep(.52,1.21,d));
  }
  void main(){
    vec3 pos=still;
    bool desk=pos.y>.35;
    float night=1.-wingDay;
    // Reverse-project onto the window planes. The real key points
    // (65,142,72) from the receiver; allow a few cm for diffusion.
    float d=-26.66-pos.z;
    vec2 window=vec2(pos.x+15.72+d*(65./72.),pos.y+d*(142./72.)-1.65);
    float focus=desk?.021:.054;
    float soft=focus+max(fwidth(window.x),fwidth(window.y))*.57;
    float crossBar=smoothstep(.015-soft,.015+soft,abs(abs(window.y)-.402));
    float weight=lattice(window.x,.242,.023,soft)*crossBar;
    weight*=smoothstep(.033-soft,.033+soft,abs(window.x));
    float projected=aperture(window,vec2(1.18,.56),vec2(soft*2.4,soft*2.7));
    float spread=patchOfLight(window,vec2(0.,.18),vec2(1.28,1.07));
    float sun=sunlit(window);
    float s=spread*.027+projected*(.051+.146*sun)*(.29+.71*weight);
    float absorption=0.;
    if(desk){
      vec2 q=pos.xz+vec2(15.14,27.11);
      vec2 shade=porcelain(q-vec2(.047,.012),.12,.232,.15);
      shade=max(shade,porcelain(q-vec2(-.397,.119),.068,.093,.189));
      shade=max(shade,porcelain(q-vec2(-.344,-.113),.047,.071,.09));
      s*=1.-.94*max(shade.x,shade.y);
      absorption=max(.387*shade.x,.197*shade.y*wingDay);
      absorption*=aperture(q,vec2(.558,.283),vec2(.013));
    }else{
      // The area in the shadow of the table receives no repeated grid.
      vec2 through=pos.xz+vec2(15.14,27.11)+vec2(65.,72.)*((.74-pos.y)/142.);
      s*=1.-.94*aperture(through,vec2(.58,.305),vec2(.072,.069));
      float a=-13.35-pos.x;
      vec2 lintel=vec2(pos.z+28.7+a*(72./65.),pos.y+a*(142./65.)-2.5);
      float grille=lattice(lintel.x,.18625,.03,soft);
      float transom=aperture(lintel,vec2(1.48,.156),vec2(.142,.149));
      float broad=patchOfLight(lintel,vec2(-.166,0.),vec2(1.47,.555));
      s+=.018*broad+.082*transom*(.25+.75*grille);
      // Keep the gaps between the wooden boards visible under the glow.
      s*=.72+.28*lattice(pos.z+28.805,.21,.001,.004);
    }
    vec3 tint=mix(vec3(.261,.58,.992),vec3(1.,.703,.367),wingDay);
    float strength=.028*night+wingDay*wingDay;
    gl_FragColor=vec4(s*tint*strength,absorption);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function makeWardWingLight(root:T.Group,origin:T.Vector3):WardWingLight{
  const uniforms={wingOrigin:{value:origin.clone()},wingDay:{value:0},wingClock:{value:0}};
  const paper=new T.ShaderMaterial({name:'西厢 · 透光皮纸',uniforms,
    vertexShader:projectionVertex,fragmentShader:lighting+transmission});
  const bounce=new T.ShaderMaterial({name:'西厢 · 格影',uniforms,vertexShader:projectionVertex,
    fragmentShader:lighting+reflection,transparent:true,blending:T.CustomBlending,
    blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendEquation:T.AddEquation,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.24,polygonOffsetUnits:-1});
  // The two quads are one draw and receive the same time and light sample.
  const xyz:number[]=[],index:number[]=[];
  function deck(x0:number,z0:number,x1:number,z1:number,y:number){
    const i=xyz.length/3;
    xyz.push(x0,y,z0,x0,y,z1,x1,y,z1,x1,y,z0);
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  deck(-17.63,-30.57,-13.424,-26.793,.0157);
  deck(-15.712,-27.406,-14.568,-26.814,.7407);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setIndex(index);
  const pool=new T.Mesh(geo,bounce);
  pool.name='西厢 · 木案与板上反光';pool.renderOrder=2;root.add(pool);
  let done=false;
  function clear(){
    if(done)return;
    done=true;pool.removeFromParent();paper.removeEventListener('dispose',clear);
  }
  // The room's normal release sweep owns every mesh; this second path also
  // permits an isolated preview to release the component without the room.
  paper.addEventListener('dispose',clear);
  return {paper,
    update(time,night){
      if(done)return;
      if(Number.isFinite(time))uniforms.wingClock.value=time;
      if(Number.isFinite(night))uniforms.wingDay.value=1-T.MathUtils.clamp(night,0,1);
    },
    dispose(){
      if(done)return;
      clear();geo.dispose();bounce.dispose();paper.dispose();
    }
  };
}
