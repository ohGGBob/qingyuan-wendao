import * as T from 'three';

type SeaBounds=Readonly<{z:number;depth:number;edge:number;gap:number}>;
const {sin,cos,PI}=Math;
const unit=(x:number)=>Number.isFinite(x)?T.MathUtils.clamp(x,0,1):0;

// A tileable noise field is baked once. Moving the layers takes two texture
// reads per fragment, not a full-screen raymarch or per-frame sprite uploads.
function vapourTile(low:boolean){
  const n=low?64:128;
  const pixels=new Uint8Array(n*n*4);
  const values=new Float32Array(n*n);
  let r=0x62526;
  const noise=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296);
  for(let channel=0;channel<3;channel++){
    values.fill(0);
    let weight=1,total=0;
    for(let m=4;m<=n/2;m*=2){
      const d=Float32Array.from({length:m*m},noise),step=m/n;
      total+=weight;
      for(let z=0;z<n;z++){
        const fz=z*step,iz=Math.floor(fz),k=fz-iz,b=k*k*(3-2*k),u=iz*m,v=((iz+1)%m)*m;
        for(let x=0;x<n;x++){
          const fx=x*step,i=Math.floor(fx),t=fx-i,a=t*t*(3-2*t),j=(i+1)%m;
          values[z*n+x]+=weight*((d[u+i]*(1-a)+d[u+j]*a)*(1-b)+(d[v+i]*(1-a)+d[v+j]*a)*b);
        }
      }
      weight*=.56;
    }
    for(let i=0;i<values.length;i++){
      pixels[i*4+channel]=Math.round(values[i]*255/total);
      pixels[i*4+3]=255;
    }
  }
  const tile=new T.DataTexture(pixels,n,n,T.RGBAFormat);
  tile.wrapS=tile.wrapT=T.RepeatWrapping;
  tile.magFilter=T.LinearFilter;tile.minFilter=T.LinearMipMapLinearFilter;
  tile.generateMipmaps=tile.needsUpdate=true;
  return tile;
}

const jadeVertex=/* glsl */`
uniform float age;
varying vec3 local;
varying float high;
void main(){
  vec3 p=position;
  high=uv.y;
  p.z+=.26*sin(p.x*.32+age*.56+high*4.)+.13*cos(age*.7+p.y+high*6.);
  p.y+=high*.41*sin(age*.78+p.x*.39+high*6.);
  local=p;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const jadeFragment=/* glsl */`
uniform sampler2D currents;
uniform float age,veil,part,halfGap,night,bank,edgeWidth;
varying vec3 local;
varying float high;
void main(){
  // The low ribbon drifts across the path, the mid-height bank conceals
  // movement beyond, and the far veil lifts across the broken mountain rim.
  vec2 st=vec2(local.x+.68*local.z,local.y+.33*local.z);
  float speed=mix(-.021,.014,bank);
  vec2 broad=st*vec2(.017,.036)+vec2(age*speed,-age*.007);
  vec2 curl=texture2D(currents,broad).rb-.5;
  vec2 uv=st*vec2(.031,.057)+vec2(.07-age*speed,-age*.017);
  vec2 a=texture2D(currents,uv+curl*.44).gb;
  vec2 b=texture2D(currents,uv*1.86+vec2(age*.007,.15)+curl*.63+a*.20).rg;
  float filaments=.52*a.x+.32*b.x+.16*b.y;
  float swell=(filaments-.47)*.72+curl.x*.65;
  float top=1.-smoothstep(.25+swell*.6,.94+swell,high);
  float floorLift=local.y-(24.+.16*min(0.,local.z+3.6));
  float strand=.42+.58*smoothstep(.19,.70,filaments-.09*bank);
  float heel=smoothstep(-.10,.27,floorLift+.45*curl.x);
  float nearBank=1.-smoothstep(0.,.45,bank);
  float background=smoothstep(.55,1.,bank);
  float middle=1.-nearBank-background;
  float tint=nearBank*.58+.98*middle+.97*background;
  // Ease open feathered ramps: three layers no longer add up to artificial
  // vertical light bars. Above the road the edges split into veils.
  float d=abs(local.x)+swell*3.9+max(0.,floorLift-2.)*.24;
  float r=(halfGap+1.65)*part;
  float wall=mix(1.,smoothstep(r-1.35,r+1.10,d),smoothstep(.0,.24,part));
  float split=sin(part*3.14159265)*(1.-smoothstep(.0,1.85,abs(d-r)));
  float light=smoothstep(.13,.89,filaments+curl.y*.37+high*.18);
  float alpha=veil*top*wall*mix(heel,1.,bank)*tint*mix(strand,1.,.33*middle);
  alpha*=1.-smoothstep(.82,1.,abs(local.x)/edgeWidth);
  if(alpha<.003)discard;
  vec3 jade=mix(vec3(.008,.078,.073),vec3(.26,.58,.31),light);
  vec3 col=mix(jade,vec3(.19,.51,.36),.27*background);
  col=mix(col,vec3(.30,.62,.46),.21*nearBank);
  col*=1.-night*.55;
  col+=split*vec3(.29,.48,.27)*(.23+b.y);
  gl_FragColor=vec4(col,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createJadeSea(parent:T.Group,low:boolean,initialDensity:number,bounds:SeaBounds){
  const root=new T.Group();
  root.name='黄龙山 · 护山绿雾';
  parent.add(root);
  const tile=vapourTile(low);
  const uniforms={currents:{value:tile},age:{value:0},veil:{value:unit(initialDensity)},part:{value:0},halfGap:{value:bounds.gap},night:{value:0}};
  const layers:T.BufferGeometry[]=[],materials:T.ShaderMaterial[]=[];
  const n=low?40:72;
  for(let j=0;j<3;j++){
    const material=new T.ShaderMaterial({
      uniforms:{...uniforms,bank:{value:j*.5},edgeWidth:{value:bounds.edge}},
      vertexShader:jadeVertex,fragmentShader:jadeFragment,
      transparent:true,side:T.DoubleSide,depthWrite:false,
    });
    material.forceSinglePass=true;materials.push(material);
    const g=new T.PlaneGeometry(bounds.edge*2,1,n,low?6:10),p=g.attributes.position;
    const z0=bounds.z+bounds.depth*(.69-.69*j);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),v=p.getY(i)+.5;
      const border=Math.min(1,Math.abs(x)/18);
      const base=24+.16*(z0+3.6);
      const swell=.46*cos(.255*x+j*1.61)+.32*sin(.517*x+2.7*j)+.27*cos(x*.37+j*3.04);
      const height=j===0?2.65+1.41*swell+2.5*border:
        j===1?9.0+3.31*swell+1.65*border:15.3+5.3*swell+6.9*border;
      const y=base-.56+v*height;
      const z=z0+.59*sin(x*.19+j*PI*.4)+.45*sin(v*PI*3+j)-v*.39;
      p.setXYZ(i,x,y,z);
    }
    g.computeBoundingSphere();
    if(g.boundingSphere)g.boundingSphere.radius+=1.4;
    const sheet=new T.Mesh(g,material);
    sheet.name=['碧雾 · 贴地岚','碧雾 · 遮山阵','碧雾 · 远谷'][j];
    root.add(sheet);layers.push(g);
  }
  let targetDensity=unit(initialDensity),targetOpening=0,prev=0;
  const state=Object.freeze({get density(){return uniforms.veil.value;},get opening(){return uniforms.part.value;}});
  root.visible=targetDensity>0;
  return {
    state,
    set(density:number,opening:number){targetDensity=unit(density);targetOpening=unit(opening);},
    update(time:number,night:number){
      const dt=Math.max(0,Math.min(.25,time-prev));
      prev=time;
      const move=(now:number,to:number,rate:number)=>{
        const f=now+(to-now)*(1-Math.exp(-rate*dt));
        return Math.abs(to-f)<.001?to:f;
      };
      uniforms.veil.value=move(state.density,targetDensity,2.5);
      uniforms.part.value=move(state.opening,targetOpening,3.7);
      root.visible=state.density>.001;
      uniforms.age.value=time;
      uniforms.night.value=unit(night);
    },
    dispose(){for(const g of layers)g.dispose();for(const m of materials)m.dispose();tile.dispose();root.removeFromParent();}
  };
}
