export const skyVert=/*glsl*/`
varying vec3 dir;
void main(){
  dir=normalize(position);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
export const skyFrag=/*glsl*/`
uniform vec3 sunDir;
uniform float night;
uniform float time;
varying vec3 dir;
float hash(vec2 p){
 vec3 u=fract(vec3(p.xyx)*vec3(.1397,.1783,.0973));
 u+=dot(u,u.zxy+31.745);return fract((u.x+u.y)*u.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
 float a=.54,s=0.;
 for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.82,1.15,-1.15,1.82)*p+19.13;a*=.49;}
 return s;
}
float stars(vec2 p, float t){
 vec2 id=floor(p);
 float h=hash(id);
 vec2 c=fract(p)-vec2(.23+hash(id+14.)*.54,.26+hash(id-7.)*.48);
 float r=max(fwidth(p.y),fwidth(p.x));
 return step(.966,h)*(.56+.32*cos(1474.1*h+t*1.36))*exp(-dot(c,c)/(r*r*.24+.007))*clamp(.245/max(.001,r),.12,1.);
}
void main(){
 vec3 d=normalize(dir);
 float u=max(d.y,0.);
 float q=max(0.,dot(d,sunDir));
 float airmass=exp(-3.62*u);
 vec3 horizon=mix(vec3(.49,.785,.955),vec3(1.29,.68,.31),pow(q,5.)*.99);
 vec3 color=mix(vec3(.018,.128,.341),horizon,airmass);
 color=mix(color,vec3(.215,.383,.465),smoothstep(.0,.32,-d.y));
 vec2 cp=d.xz/(max(.035,d.y)+.136)*2.12+vec2(time*.0104,-time*.0038);
 float l=fbm(cp*.98+vec2(fbm(cp*.55),.10));
 float w=fbm(cp*vec2(.87,2.15)+vec2(9.4,.11));
 float cr=.72*l+.28*w;
 float density=smoothstep(.493,.722,cr)*smoothstep(.0,.114,u);
 float rim=(1.-smoothstep(.521,.632,cr))*smoothstep(.47,.527,cr);
 vec3 shadow=mix(vec3(.175,.299,.441),vec3(.71,.366,.245),q*q*q);
 vec3 highlights=mix(vec3(.89,1.12,1.16),vec3(1.75,.92,.47),pow(q,4.));
 vec3 cloud=mix(shadow,highlights,clamp(.15+.45*w+.51*rim,0.,1.));
 color=mix(color,cloud,density*.81);
 color+=vec3(1.,.55,.195)*(.38*pow(q,46.)+.17*pow(q,10.)+.72*pow(q,470.));
 color+=vec3(16.,8.1,3.09)*smoothstep(.99943,.99952,q)*(1.-density*.64);

 vec3 blue=mix(vec3(.004,.013,.061),vec3(.063,.133,.237),exp(-5.1*u));
 vec2 p=d.xz/(u+.29);
 float skyDust=stars(p*89.,time)+stars(p*47.+13.51,time*.83)*.54;
 blue+=vec3(.69,.87,1.)*skyDust*smoothstep(.04,.31,u);
 blue+=vec3(.036,.088,.17)*pow(q,23.)+vec3(.17,.25,.31)*pow(q,415.);
 blue=mix(blue,vec3(.047,.085,.165)+vec3(.14,.27,.33)*rim*pow(q,5.),density);
 blue+=vec3(1.7,2.4,3.1)*smoothstep(.99942,.99948,q)*(1.-density*.78);
 gl_FragColor=vec4(mix(color,blue,night),1.);
}`;
export const rayVert=/*glsl*/`
varying vec3 w;
varying vec3 n;
varying vec2 uvv;
void main(){
 vec4 wp=modelMatrix*vec4(position,1.);
 w=wp.xyz;n=normalize(mat3(modelMatrix)*normal);uvv=uv;
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
export const rayFrag=/*glsl*/`
uniform float time;
uniform float seed;
uniform float night;
varying vec3 w;
varying vec3 n;
varying vec2 uvv;
void main(){
 vec3 v=normalize(cameraPosition-w);
 float edge=pow(abs(dot(v,normalize(n))),2.75);
 float ends=smoothstep(.0,.27,uvv.y)*(1.-smoothstep(.62,1.,uvv.y));
 float grain=.78+.13*sin(w.y*.059+w.z*.04+time*.43+seed)+.07*sin(w.z*.11-w.x*.097+time*.31);
 float clip=smoothstep(2.,23.,distance(cameraPosition,w));
 float alpha=edge*ends*grain*clip*.083;
 gl_FragColor=vec4(mix(vec3(1.,.599,.244),vec3(.066,.158,.233),night),alpha);
}`;

// A depth-aware aerial perspective pass. Close surfaces receive only a
// narrow contact occlusion, not the grey veil of a full-screen fog plane.
export const airVert=/*glsl*/`
varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
export function makeAirShade(helpers='',shade=''){return /*glsl*/`
uniform sampler2D tDiffuse;
uniform sampler2D sceneDepth;
uniform vec2 lens;
uniform float survey;
uniform vec2 unit;
uniform vec3 sunDir;
uniform mat4 inversePV;
uniform float night;
varying vec2 st;
${helpers}
float depthAt(vec2 uv){
 float d=texture2D(sceneDepth,uv).x;
 return lens.x*lens.y/(lens.y-d*(lens.y-lens.x));
}
// Offscreen post-processing does not inherit the canvas multisampling.
// Directional, luminance-bounded reconstruction removes stair steps from
// leaf silhouettes and diagonal eaves without filtering the whole image.
float apparent(vec3 rgb){
 float y=max(.0,dot(rgb,vec3(.233,.662,.105)));
 return sqrt(y/(1.+y));
}
vec3 inkEdge(vec3 src){
 vec2 stepX=vec2(unit.x,0.);
 vec2 stepY=vec2(0.,unit.y);
 vec3 l=texture2D(tDiffuse,st-stepX).rgb,r=texture2D(tDiffuse,st+stepX).rgb;
 vec3 b=texture2D(tDiffuse,st-stepY).rgb,t=texture2D(tDiffuse,st+stepY).rgb;
 vec4 c=vec4(apparent(l),apparent(r),apparent(b),apparent(t));
 float mid=apparent(src);
 float lo=min(min(min(c.x,c.y),min(c.z,c.w)),mid);
 float hi=max(max(max(c.x,c.y),max(c.z,c.w)),mid);
 float span=hi-lo;
 if(span<max(.064,.224*hi)||max(max(src.r,src.g),src.b)>2.12)return src;
 vec2 edge=vec2(c.z-c.w,c.y-c.x);
 float mag=max(abs(edge.x),abs(edge.y));
 vec2 delta=unit*edge*(.883/max(mag,.023));
 vec3 along=(texture2D(tDiffuse,st-delta).rgb+texture2D(tDiffuse,st+delta).rgb)*.5;
 float diag=abs(edge.x*edge.y)/max(mag*mag,.0001);
 float isolated=smoothstep(.522,.924,abs(dot(c,vec4(.25))-mid)/span);
 vec3 avg=(l+r+t+b)*.25;
 if(apparent(along)<lo||apparent(along)>hi||apparent(along)>mid+.34)return src;
 float k=smoothstep(.044,.189,span)*smoothstep(.026,.27,diag);
 return mix(mix(src,along,k*.49),avg,isolated*.204);
}
void main(){
 vec3 lit=texture2D(tDiffuse,st).rgb;
 float z=depthAt(st);
 if(z<254.)lit=inkEdge(lit);
 ${shade}
 if(z<lens.y*.84){
    if(z<35.){
      float ao=0.;
      vec2 r=unit*clamp(26./z,1.,8.);
      // Opposed samples: suppress self-shadowing on a continuous slope.
      for(int j=0;j<4;j++){
        float phi=float(j)*.785398;
        vec2 uv=r*vec2(cos(phi),sin(phi));
        vec2 dd=vec2(z-depthAt(st+uv),z-depthAt(st-uv));
        float cusp=smoothstep(.017,.18,dd.x+dd.y);
        ao+=cusp*(1.-smoothstep(.40,1.36,max(abs(dd.x),abs(dd.y))));
      }
      lit*=1.-.103*ao*(1.-smoothstep(16.,35.,z));
    }
    vec3 d=normalize((inversePV*vec4(st*2.-1.,1.,1.)).xyz);
    float toward=max(0.,dot(sunDir,d));
    float range=max(0.,z-17.);
    float soft=1.-exp(-.00383*range);
    float loss=smoothstep(0.,1.,soft);
    vec3 blue=mix(vec3(.154,.301,.352),vec3(.424,.625,.78),soft);
    vec3 air=mix(blue,vec3(.93,.565,.28),pow(toward,8.)*(.43+.57*soft));
    air=mix(air,vec3(.031,.075,.135)+vec3(.043,.085,.13)*pow(toward,24.),night);
    lit=mix(lit,air,clamp(loss*.51+.33*soft,0.,.89)*mix(1.,.22,survey));
    lit=mix(lit,lit*vec3(.74,1.,.95)+vec3(.012,.034,.054),survey*.72);
    lit+=mix(vec3(.257,.119,.026),vec3(.021,.040,.093),night)*soft*pow(toward,101.)*(1.-.8*survey);
 }
 float corner=dot(st-.5,st-.5);
 lit*=1.-.225*corner;
 gl_FragColor=vec4(lit,1.);
}`}
export const airFrag=makeAirShade();
