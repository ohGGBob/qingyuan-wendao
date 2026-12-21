import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {HarborKit,PI,sunrise,SURFACE,V} from './HarborKit';

const noise=/* glsl */`
  float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1221,.11369,.13787));
    q+=dot(q,q.yzx+19.19);
    return fract((q.x+q.y)*q.z);
  }
  float smoothNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
  }
`;

/** The sky is local to this story insert: no edits to scene.background, scene.fog
 * or the host's valley lighting. The glow is above the far canal, before dawn. */
export function firstLight(k:HarborKit,existingSun:boolean,existingFill:boolean){
  const sky=new T.Mesh(new T.SphereGeometry(365,44,24),new T.ShaderMaterial({
    name:'漕运 · 天光',depthWrite:false,side:T.BackSide,fog:false,
    uniforms:{uTime:k.time,uSun:{value:sunrise}},
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w*.99998;
      }`,
    fragmentShader:`
      uniform float uTime;
      uniform vec3 uSun;
      varying vec3 ray;
      ${noise}
      void main(){
        vec3 d=normalize(ray);
        float a=dot(d,uSun), dawn=pow(clamp(a,0.,1.),4.);
        float h=clamp(d.y,0.,1.);
        vec3 horizon=mix(vec3(.436,.42,.55),vec3(1.21,.56,.272),dawn);
        vec3 color=mix(horizon,vec3(.068,.145,.30),smoothstep(.0,.415,h));
        color=mix(color,vec3(.026,.046,.137),smoothstep(.34,.91,h));
        vec2 p=d.xz/(h+.14)+vec2(uTime*.003,0.);
        p.y*=2.48;
        float banks=.65*smoothNoise(p*2.31)+.24*smoothNoise(p*6.05)+.11*smoothNoise(p*17.);
        float high=smoothstep(.42,.69,banks)*smoothstep(.01,.17,h)*(1.-smoothstep(.36,.8,h));
        color=mix(color,mix(vec3(.255,.285,.475),vec3(1.,.52,.42),dawn*.88),high*.77);
        color+=vec3(.88,.435,.159)*pow(max(0.,a),41.)*.65;
        color+=vec3(2.00,1.18,.54)*pow(max(0.,a),450.);
        color+=vec3(3.4,2.36,1.22)*smoothstep(.99978,.99986,a);
        vec2 heading=d.xz/max(.01,length(d.xz));
        // Overlapping, hand-noised silhouettes. The closest shore is real geometry.
        for(int j=0;j<3;j++){
          float i=float(j);vec2 t=heading*(8.+i*4.)+i*29.;
          float n=.62*smoothNoise(t)+.24*smoothNoise(2.45*t)+.14*smoothNoise(t*5.1);
          float height=(.049+.185*n-.028*i)*(1.-.65*dawn);
          float m=1.-smoothstep(height-.0015,height+.0015,h);
          vec3 ridge=mix(vec3(.263,.309,.437),vec3(.108,.172,.285),i*.414);
          color=mix(color,mix(ridge,horizon,.24+.43*dawn),m*.86);
        }
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  sky.name='河上熹微';sky.renderOrder=-16;sky.frustumCulled=false;k.root.add(sky);
  if(!existingFill)k.root.add(new T.HemisphereLight(0xc8dbff,0x8c7871,1.38));
  if(!existingSun){
    const dawn=new T.DirectionalLight(0xffbb80,1.92);
    dawn.position.set(102,24,-45);dawn.castShadow=true;
    dawn.shadow.mapSize.set(1536,1536);dawn.shadow.normalBias=.018;dawn.shadow.bias=-.00013;
    Object.assign(dawn.shadow.camera,{left:-43,right:43,bottom:-43,top:43,near:.5,far:234});
    dawn.shadow.camera.updateProjectionMatrix();k.root.add(dawn,dawn.target);
  }
}

const surfaceShader={
  name:'嘉元城 · 牙白碎波',
  uniforms:{
    color:{value:null},textureMatrix:{value:null},tDiffuse:{value:null},uTime:{value:0},
    uRings:{value:Array.from({length:6},()=>new T.Vector4(0,0,-20,0))}
  },
  vertexShader:/* glsl */`
    uniform mat4 textureMatrix;
    varying vec4 reflected;
    varying vec3 eye;
    varying vec2 vFlow;
    void main(){
      eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
      vFlow=vec2(position.x,-position.y);
      reflected=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:/* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec4 uRings[6];
    varying vec4 reflected;
    varying vec3 eye;
    varying vec2 vFlow;
    ${noise}
    void main(){
      vec2 p=vFlow, st=reflected.xy/reflected.w;
      float t=uTime;
      float dist=length(eye);
      vec3 v=eye/max(.001,dist);
      vec2 current=vec2(t*.28,-t*.065);
      float swell=smoothNoise((p-current)*vec2(.57,1.6));
      vec2 wake=vec2(
        smoothNoise((p-current)*vec2(.87,4.51)+swell*1.2+t*.31),
        smoothNoise((p+current*.41)*vec2(.33,3.42)+swell*.72-t*.44))-.5;
      float ripple=smoothNoise((p-current*.24)*vec2(3.3,10.)+wake.x*2.+swell)-.5;
      float ring=0.;
      for(int j=0;j<6;j++){
        vec4 ping=uRings[j];
        float age=t-ping.z;
        if(age>=0.&&age<2.8){
          float radial=length(p-ping.xy)-age*1.55;
          ring+=cos(19.*radial)*exp(-radial*radial*13.)*ping.w*(1.-age/2.8);
        }
      }
      float farFade=1.-smoothstep(4.,57.,dist);
      wake+=vec2(ripple*.19,(ripple*.45+ring*.9))*farFade;
      vec2 bend=wake*vec2(.0078,.0198)*(.25+.75*farFade);
      vec3 image=texture2D(tDiffuse,clamp(st+bend,.002,.998)).rgb;
      float edge=1.-smoothstep(.02,.54,v.y);
      vec3 river=vec3(.017,.064,.087)*(1.+.52*wake.y+.21*swell);
      vec3 water=mix(river,image*vec3(.77,.89,.97),.27+.61*edge);
      float sparkle=smoothstep(.19,.63,wake.y*.85+ripple*.58+swell*.14);
      float east=pow(max(0.,dot(v,vec3(-.907,.03,.42))),15.);
      water+=vec3(.73,.417,.165)*east*sparkle*.94;
      water+=vec3(.079,.157,.197)*sparkle*(.68+.32*edge)+.058*max(0.,ring);
      // A soft, broken contact line at the waterline rather than a constant rim.
      float bank=min(abs(p.y+10.5),abs(p.y-85.));
      water+=vec3(.08,.111,.106)*(1.-smoothstep(.0,.24,bank+swell*.08))*max(0.,ripple+.40);
      gl_FragColor=vec4(water,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
};

export function canal(k:HarborKit){
  const narrow=typeof innerWidth==='number'&&innerWidth<650;
  const mirror=new Reflector(new T.PlaneGeometry(620,360),{
    shader:surfaceShader,textureWidth:narrow?320:576,textureHeight:narrow?320:340,clipBias:.0004,multisample:0
  });
  // The water itself runs at render rate. Reproject the cached planar image
  // between updates; a walk, a pan or any FOV change refreshes it immediately.
  const draw=mirror.onBeforeRender;
  const eye=new V(),view=new T.Quaternion(),projection=new T.Matrix4();
  const now=new V(),orientation=new T.Quaternion(),unit=new V();
  let sampled=-Infinity;
  mirror.onBeforeRender=function(renderer,scene,camera,geometry,material,group){
    camera.matrixWorld.decompose(now,orientation,unit);
    const delta=k.time.value-sampled;
    if(delta>=0&&delta<(narrow?.116:.082)&&eye.distanceToSquared(now)<.135*.135&&
       Math.abs(view.dot(orientation))>.999989&&projection.equals(camera.projectionMatrix))return;
    draw.call(this,renderer,scene,camera,geometry,material,group);
    sampled=k.time.value;eye.copy(now);view.copy(orientation);projection.copy(camera.projectionMatrix);
  };
  mirror.name='运河南岸 · 舟灯倒影';mirror.rotation.x=-PI/2;mirror.position.y=SURFACE;
  const material=mirror.material as T.ShaderMaterial;
  material.uniforms.uTime=k.time;
  const rings=material.uniforms.uRings.value as T.Vector4[];let cursor=0;
  k.root.add(mirror);
  return {
    mirror,
    ripple:(x:number,z:number,amplitude=1)=>{
      rings[cursor].set(x-k.origin.x,z-k.origin.z,k.time.value,T.MathUtils.clamp(amplitude,0,2));
      cursor=(cursor+1)%rings.length;
    }
  };
}
