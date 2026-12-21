import * as T from 'three';
import {WardAtelier} from './WardAtelier';
import {canal} from './FirstLight';
import {patch,rot,PI,cos,sin,abs,max,pow,seedGenerator,texture,type XYZ,V} from './HarborKit';

const fbm=`
  float hash(vec2 p){
    vec3 z=fract(vec3(p.xyx)*vec3(.1179,.091,.1031));
    z+=dot(z,z.yzx+39.81);return fract(z.y*(z.z+z.x));
  }
  float n2(vec2 t){
    vec2 v=floor(t),f=fract(t);f=f*f*(3.-2.*f);
    return mix(mix(hash(v),hash(v+vec2(1.,0.)),f.x),mix(hash(v+vec2(0.,1.)),hash(v+1.),f.x),f.y);
  }
  float curl(vec2 p){return .523*n2(p)+.271*n2(p*2.22)+.126*n2(p*4.7)+.08*n2(p*9.2);}
`;

/** The ward owns its backdrop and any fallback lights, not the host's day clock. */
export function canopyLight(scene:T.Scene,k:WardAtelier){
  const root=k.root;
  let fill=false,sun=false;
  scene.traverseVisible(o=>{if(o instanceof T.HemisphereLight)fill=true;if(o instanceof T.DirectionalLight)sun=true;});
  if(!fill){
    const d=new T.HemisphereLight(0xbad4f9,0xd09766,1.18);
    const dawn=d.color.clone(),water=d.groundColor.clone();
    const sky=new T.Color(0x86a8d7),earth=new T.Color(0x304167);
    root.add(d);k.animations.push(()=>{
      const n=k.night.value;
      d.color.lerpColors(dawn,sky,n);d.groundColor.lerpColors(water,earth,n);d.intensity=1.18-.46*n;
    });
  }
  // Renderer.setWardLighting supplies the high, moving key in the game.
  // A plain Scene may not have one; keep that fallback self-contained.
  // Do not bake a first-frame pose of a moving actor into the shadow map.
  if(!sun||!scene.userData.wardKey){
    const s=new T.DirectionalLight(0xffeed5,3.34),day=s.color.clone(),moon=new T.Color(0x95c7eb);
    s.target.position.set(-2.5,2,-25.44);
    s.position.copy(s.target.position).add(new V(65,142,72));
    s.castShadow=true;s.shadow.mapSize.set(2048,2048);
    Object.assign(s.shadow.camera,{left:-46,right:46,top:46,bottom:-46,near:5,far:290});
    s.shadow.camera.updateProjectionMatrix();s.shadow.bias=-.000052;s.shadow.normalBias=.018;
    root.add(s,s.target);k.animations.push(()=>{
      const n=k.night.value;s.color.lerpColors(day,moon,n);s.intensity=sun?2.846*(1-n):3.34-2.62*n;
    });
  }
  const heaven=new T.Mesh(new T.SphereGeometry(326,38,19),new T.ShaderMaterial({
    name:'长街 · 碧霄与弦月',side:T.BackSide,depthWrite:false,fog:false,
    uniforms:{sunset:k.night,elapsed:k.time},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w*.99994;
      }
    `,
    fragmentShader:`
      varying vec3 ray;
      uniform float sunset;
      uniform float elapsed;
      ${fbm}
      void main(){
        vec3 d=normalize(ray);float h=max(0.,d.y);
        float t=elapsed*.006;
        float amber=max(0.,dot(normalize(vec3(.45775,1.,.50704)),d));
        float blue=max(0.,dot(normalize(vec3(.285,.355,-1.)),d));
        vec2 p=d.xz/(h+.16),q=p*vec2(2.61,4.33)+vec2(t,-.214*t);
        float a=curl(q);float b=curl(q*1.7+a*.92);
        float cloud=smoothstep(.434,.676,a*.67+b*.33)*smoothstep(.024,.178,h);
        vec3 noon=mix(vec3(.832,.932,1.),vec3(.087,.417,.832),smoothstep(.0,.395,h));
        noon=mix(noon,vec3(.036,.194,.424),smoothstep(.234,.94,h));
        noon=mix(noon,mix(vec3(1.24,1.12,.986),vec3(.86,1.052,1.34),h),cloud*.861);
        noon+=vec3(1.,.754,.429)*(.41*pow(amber,13.)+.698*pow(amber,69.)+2.4*pow(amber,435.));
        noon+=vec3(4.,3.62,2.97)*smoothstep(.99973,.99978,amber);
        vec3 dusk=mix(vec3(.124,.192,.29),vec3(.01,.041,.126),smoothstep(.03,.446,h));
        dusk=mix(dusk,vec3(.005,.015,.063),smoothstep(.416,.76,h));
        vec2 s=p*121.;
        float star=smoothstep(.995,1.,hash(floor(s)))*(1.-smoothstep(.01,.14,length(fract(s)-.5)));
        dusk+=star*vec3(.719,.793,.857)*smoothstep(.162,.366,h);
        dusk+=vec3(.135,.254,.335)*(.36*pow(blue,33.)+1.34*pow(blue,147.));
        float lunar=smoothstep(.99965,.999705,blue);
        dusk+=vec3(1.9,2.52,2.91)*lunar;
        dusk=mix(dusk,vec3(.09,.144,.223),cloud*.381);
        vec3 color=mix(noon,dusk,sunset);
        vec2 a2=d.xz/max(.00001,length(d.xz));
        for(int i=0;i<3;i++){
          float z=float(i);
          float mountain=.036+.212*curl(a2*(10.+6.*z)+57.*z)-.038*z;
          vec3 brush=mix(vec3(.366,.458,.533),vec3(.11,.186,.238),z*.35);
          color=mix(color,mix(brush,brush*.118,sunset),.78*(1.-smoothstep(mountain-.001,mountain+.002,h)));
        }
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  heaven.frustumCulled=false;heaven.renderOrder=-12;heaven.name='嘉元城 · 街上云月';root.add(heaven);
}

const leafTexture=()=>texture(360,246,c=>{
  const r=seedGenerator(327);
  c.translate(180,125);
  for(let i=0;i<10;i++){
    const a=(i/10)*PI*2+r(-.23,.23),x=cos(a)*r(75,122),y=sin(a)*r(46,77);
    c.strokeStyle='#614d37';c.lineWidth=1.26;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(x*.33,y*.72+7,x,y);c.stroke();
    for(let j=0;j<163;j++){
      const t=j/163,theta=r(0,PI*2),rad=Math.sqrt(r()),s=rad*.80+.26*t;
      const u=x*(.61+.44*t)+cos(theta)*s*47,v=y*(.53+.51*t)+sin(theta)*s*35;
      const z=(j<90?r(116,181):r(170,234))*(1-v/650);
      c.fillStyle='rgb('+z+','+z+','+(z*.85)+')';c.save();c.translate(u,v);c.rotate(a*.47+r(-.76,.94));
      const size=r(4.2,13.8);c.beginPath();c.moveTo(0,0);
      c.quadraticCurveTo(1,size*.49,-size*.66,size*.75);c.quadraticCurveTo(-size*.25,size,0,size*.762);
      c.quadraticCurveTo(size*.32,size,size*.73,size*.684);c.quadraticCurveTo(size*.17,size*.66,0,0);c.fill();c.restore();
    }
  }
});

function gardenCanopy(k:WardAtelier){
  const mat=k.mat(leafTexture(),true);mat.alphaTest=.39;
  const stem=mat.onBeforeCompile;
  mat.onBeforeCompile=(s,r)=>{
    stem.call(mat,s,r);s.uniforms.elapsed=k.time;
    s.vertexShader='uniform float elapsed;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=instanceMatrix[3].z*.73+instanceMatrix[3].x*.62+instanceMatrix[3].y;
      float wind=.022*sin(elapsed*1.36+phase)*(.35+uv.y);
      transformed+=vec3(wind*1.17,.005*sin(elapsed*2.731+phase+position.x*4.1),wind*.65);
    `);
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.38,.36,.218)*(1.-wardNight)*(.5+.5*vMapUv.y);
      #include <opaque_fragment>
    `);
  };
  const crown=patch(4,3,(u,v)=>[u-.5,.5-v-.19*pow(u-.5,2),.12-.57*pow(u-.5,2)-.4*pow(v-.5,2)]);
  const gold=[0xfdd241,0xf4a326,0xffca33,0xffdb57,0xff8b25,0xef9239];
  const green=[0x478660,0x4b9161,0x699440,0x769a55,0x448465,0x719f57];
  const red=[0xe65122,0xfb762a,0xff9648,0xfc6533,0xe84720];
  function tree(x:number,z:number,height:number,kind:number,detail=false,earth=0){
    const r=k.rand,span=kind===1?.59:.41;
    const palette=kind===0?gold:kind===1?green:red;
    const color=()=>new T.Color(palette[Math.floor(r(0,palette.length))]).multiplyScalar(r(.76,1.46));
    const base:XYZ=[x,earth-.26,z],saddle:XYZ=[x+height*.037,earth+height*.257,z+height*.031];
    const trunk:XYZ=[x+height*.012,earth+height*.443,z-height*.034];
    const top:XYZ=[x+height*.064,earth+height*.86,z-height*.014];
    const diameter=height*.036;
    k.beam(base,saddle,diameter,0x694833,true,detail);k.beam(saddle,trunk,.79*diameter,0x5a3d2b,true,detail);
    k.beam(trunk,top,.556*diameter,0x74513a,true,detail);
    const count=detail?12:6;
    for(let i=0;i<count;i++){
      const a=i*2.34+r(-.313,.272),f=i/count,dir=cos(a),away=sin(a);
      const start:XYZ=[trunk[0]+f*(top[0]-trunk[0]),trunk[1]+f*(top[1]-trunk[1]),trunk[2]+f*(top[2]-trunk[2])];
      const s=height*span*(.92-.55*f)*r(.74,1.11);
      const elbow:XYZ=[start[0]+dir*s*.39,start[1]+s*.166,start[2]+away*s*.385];
      const end:XYZ=[start[0]+dir*s*.89,elbow[1]+s*r(.17,.41),start[2]+away*s*.909];
      k.beam(start,elbow,diameter*(.458-.216*f),0x624734,true,detail);
      k.beam(elbow,end,diameter*(.291-.138*f),0x61462f,true,detail);
      for(let b=0;b<(detail?3:2);b++){
        const t=a+(b-1)*1.14;
        const p:XYZ=[end[0]+s*.34*cos(t),end[1]+s*r(-.052,.242),end[2]+s*.363*sin(t)];
        k.beam(end,p,.059,0x644635,true,false);
        for(let u=0;u<(detail?4:2);u++){
          const size=height*r(.23,.375);
          const x0=p[0]+r(-.731,.754),y0=p[1]+r(-.233,.412),z0=p[2]+r(-.634,.738);
          k.at('庭柯 · 枝叶',crown,mat,color(),x0,y0,z0,size,size*r(.58,.87),size,rot(t+u*2.07,u%2?r(-1.34,-.761):r(-.27,.36),r(-.34,.42)),detail&&u<2);
        }
      }
    }
    if(detail){
      for(let i=0;i<7;i++){
        const t=PI*2*i/7;
        k.beam([x,earth+.314,z],[x+.98*cos(t),earth+.009,z+.75*sin(t)],.119,0x573721,true,false);
      }
      if(earth<=0)k.solid(x,earth,z,diameter*1.28,height*.51,diameter*1.28);
    }
  }
  for(const [x,z,h,c] of [[6.42,-37.84,10.15,0],[-18.54,-40.7,7.29,1],[-17.29,-49.33,12.5,0],[8.919,-49.64,9.18,2],[13.21,-51.21,12.13,1],[-22.24,-13.5,7.1,1],[22.44,-30.42,8.12,0],[14.2,-59.4,13.13,2]])tree(x,z,h,c,true);
  for(const [x,z] of [[-70,-47],[-68,-21],[-69,-2],[-71.6,-74.1],[-12,-68],[3,-81],[27.7,-34],[22.41,-76],[-19,-71],[-22.43,-57],[-34.5,-93],[25.23,-3]])tree(x,z,k.rand(9,17),k.rand()<.43?0:1);
  const flecks=patch(3,2,(u,v)=>[u-.5,.146*v*v,v*(.32+u*.743)-.51]);
  for(const [x,z] of [[6.42,-37.84],[-11,-44.22],[-19.94,-41.01],[19.74,-32.64],[-3.14,-.2]]){
    for(let i=0;i<139;i++){
      const angle=k.rand(0,2*PI),d=k.rand(.44,6.83),p=x+d*cos(angle),q=z+d*sin(angle);
      if(q<-45.16||p>20.8)continue;
      const size=k.rand(.043,.174);
      k.at('落金',flecks,k.cloth,i%2?0xd79f34:0xe5742e,p,.012,q,size,size*.49,size*.76,rot(angle),false);
    }
  }
  const leaves=k.mat(null,true),base=leaves.onBeforeCompile;
  leaves.onBeforeCompile=(s,r)=>{
    base.call(leaves,s,r);s.uniforms.elapsed=k.time;
    s.vertexShader='uniform float elapsed;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float a=instanceMatrix[3].x+instanceMatrix[3].z*7.;
      float drift=fract(a+elapsed*(.088+.024*cos(a*1.46)));
      float cycle=6.283185*drift;
      vec3 p=transformed;
      p.y=p.z*sin(a+cycle*4.)+.09*cos(p.x);
      p.z=p.z*cos(a+cycle*4.);
      transformed=p*(.3+.79*sin(cycle*.5))+vec3(12.*sin(a+cycle)+2.4*cos(a+cycle*3.),69.*(.5-drift),9.*sin(cycle*1.5+a));
    `);
  };
  for(let i=0;i<115;i++){
    const far=i<27;
    k.at('飞金',flecks,leaves,i%3?0xffce57:0xe68d30,far?k.rand(-14,-6):k.rand(2,11),4.47,
      far?k.rand(-44,-40):k.rand(-41,-30),.111,.127,.103,rot(),false);
  }
}

function embankments(k:WardAtelier){
  for(const side of [-1,1]){
    const x=side===1?-25.99:-64.14;
    k.box(0x665f58,x,-1.031,-22,1.32,1.96,280);
    for(let i=0;i<56;i++){
      const z=-83+i*2.04;
      k.box(i%2?0xb7a68d:0xa4988a,x,.017,z,1.114,.263,2.024,undefined,k.stone,false);
      if(side<0)continue;
      k.box(0xa9957a,x,.643,z,.246,1.208,.289,undefined,k.stone);
      for(const h of [.318,.96])k.box(0x968478,x,h,z+1.02,.197,.146,2.11);
      k.box(0xc5ad85,x,1.273,z,.325,.186,.369);
    }
  }
  k.solid(-25.99,-.33,-21,.513,1.698,70);
  k.box(0x736b67,-88,-1.36,-24,48,2.67,280);
  const r=k.rand;
  for(let row=0;row<2;row++){
    for(let c=-8;c<8;c++){
      const z=c*10.2+r(-1.18,1.84)-21,h=r(4.15,8.8)+row*6.2;
      const f=k.near(-69-row*12,z,PI/2);
      f.b(r()<.5?0xb3a58b:0xd2bf91,0,h/2,-4,9.88,h,7.99,k.flat,false);
      f.roof(0,h,-4,11.14,2.19,10.26,0);
      if(!row){
        // Capped timber arcades, shutters and an occasional balcony. Even
        // from across the canal the eave, lintel and plinth are distinct.
        const raised=h>5.31,podium=raised?2.87:.29;
        const facade=(c+8)%3===0?0x85422d:0x56382d;
        f.b(0x7c736b,0,.299,.132,10.136,.669,.423,k.flat,false);
        f.b(facade,0,h-.205,.174,10.071,.296,.336,k.flat,false);
        f.b(0x8e6943,0,h-.412,.236,10.056,.057,.319,k.flat,false);
        if(raised){
          f.b(facade,0,2.872,.624,10.14,.237,1.28,k.flat,false);
          f.b(0x364658,0,3.037,.769,10.417,.167,1.641,k.flat,false);
          f.b(facade,0,3.904,1.212,10.14,.112,.119,k.flat,false);
          for(let j=0;j<21;j++)f.b(facade,(j-10)*.49,3.53,1.211,.063,.789,.093,k.flat,false);
        }
        for(let i=-2;i<=2;i++){
          const u=i*2.275;
          f.b(facade,u,h*.5,.163,.183,h,.326,k.flat,false);
          if(i===2)continue;
          const a=u+1.14,b=(h+podium)/2,high=Math.min(1.91,(h-podium)*.561);
          f.b(facade,a,b,.081,1.953,high+.29,.133,k.flat,false);
          f.b((i+c)&1?0xd3a474:0x84553b,a,b,.151,1.726,high,.071,(i+c)&1?k.lattice:k.flat,false);
          for(let j=-1;j<=1;j++)f.b(facade,a+j*.421,b,.209,.067,high,.058,k.flat,false);
          f.b(facade,a,b+.216*high,.201,1.78,.083,.069,k.flat,false);
          if(raised){
            f.b(0x49322c,a,1.439,.16,2.135,2.666,.116,k.flat,false);
            f.b((i+c)%3?facade:0xa86e3d,a,1.44,.271,1.89,2.239,.117,k.flat,false);
            f.b(0x382529,a,1.37,.328,.117,2.407,.076,k.flat,false);
            if(i%2===0)f.paper(a,2.112,1.159,1.047);
          }
        }
      }
    }
  }
  // Small, distant humpback bridge at the upper bend (never a walkable shortcut).
  const front=k.near(-45,-71.4);
  const arch=(v:number)=>-1.1+5.417*pow(max(0,sin(v*PI)),.81);
  const slab=(v:number)=>.367+4.614*sin(v*PI);
  const arched=patch(42,1,(u,v)=>[39*(u-.5),v*slab(u)+(1-v)*arch(u),0]);
  const tunnel=patch(42,1,(u,v)=>[39*(u-.5),arch(u),v*4.66]);
  k.at('河弯石桥',arched,k.cloth,0xbfb5a4,-45,0,-71.38,1,1,1,undefined,false);
  k.at('河弯拱券',tunnel,k.cloth,0x797471,-45,0,-76.04,1,1,1,undefined,false);
  for(let j=0;j<28;j++){
    const u=j/28,v=(j+1)/28,x=39*(u-.5),y=39*(v-.5);
    front.line([x,slab(u)+.91,0],[y,slab(v)+.91,0],.076,0x9e9789);
    front.b(0xc1ad89,x,slab(u)+.437,0,.113,1.087,.103,k.flat,false);
  }
  const tower=k.near(-69.32,-52.48,PI/2);
  for(let j=0;j<5;j++){
    const b=7.293+j*3.31,d=14.13-j*1.512;
    tower.b(0x865135,0,b+1.46,-4,d*.713,3.35,d*.718,k.flat,false);
    for(let i=-3;i<4;i++){
      tower.b(0x382d2e,i*d*.094,b+1.78,-4+d*.362,.522,1.51,.066,k.flat,false);
      if(i%3===0)tower.b(0xd99e5e,i*d*.094,b+1.78,-4+d*.378,.355,1.17,.077,k.lattice,false);
    }
    tower.b(0x55362c,0,b+.09,-4,d*.779,.251,d*.792,k.flat,false);
    tower.b(0x9a7746,0,b+2.648,-4,d*.804,.168,d*.808,k.flat,false);
    for(const sign of [-1,1]){
      tower.b(0x75422b,sign*d*.32,b+1.53,-4+d*.37,.244,2.898,.272,k.flat,false);
      for(let u=-2;u<=2;u++){
        tower.b(0x403435,sign*d*.363,b+1.561,-4+u*d*.123,.192,1.655,d*.074,k.flat,false);
        tower.b(0xc0a168,sign*d*.372,b+1.651,-4+u*d*.123,.137,1.113,d*.05,u%2?k.flat:k.lattice,false);
      }
    }
    tower.roof(0,b+2.739,-4,d,1.4,d,0);
  }
  tower.line([0,23.2,-4],[0,27.9,-4],.165,0xa08760);
  const hull=patch(12,8,(a,b)=>[(a-.5)*8,-.891*sin(b*PI)+.235*pow(abs(2*a-1),3),1.13*cos(b*PI)*(.39+.61*sin(a*PI))]);
  const cover=patch(9,7,(a,b)=>[(a-.5)*4.73,.14+1.33*sin(b*PI),.792*cos(b*PI)]);
  for(const [x,z,yaw] of [[-32.22,-26.86,1.51],[-53.44,-9.74,1.67],[-38.1,-53.81,1.39],[-59.22,-39.1,1.83]]){
    const q=rot(yaw);
    k.moored(x,z,false,()=>{
      k.at('漕舟',hull,k.cloth,0x3b2822,x,-.261,z,1,1,1,q,false);
      k.at('乌蓬',cover,k.cloth,0x79664c,x,-.261,z,1,1,1,q,false);
      k.box(0x805131,x,-.274,z,7.16,.071,1.35,q,k.flat,false);
      k.beam([x,.14,z-3.07],[x,1.22,z-3.07],.033,0x553322,false,false);
      k.at('舷灯',k.paper,k.fire,0xffb466,x,.96,z-3.07,.127,.219,.128,undefined,false);
    });
  }
}

export function gardens(k:WardAtelier){
  gardenCanopy(k);embankments(k);
  // Only the strip of water visible from the western gallery is reflected.
  // Keep it separate from the quay scene and honor the ward's independent dusk.
  const water=canal(k),m=water.mirror;
  m.geometry.dispose();m.geometry=new T.PlaneGeometry(38.1,266);
  m.position.set(-45,-.72,-22);
  const mat=m.material as T.ShaderMaterial;
  mat.uniforms.night=k.night;
  mat.fragmentShader='uniform float night;\n'+mat.fragmentShader
    .replace('min(abs(p.y+10.5),abs(p.y-85.))','min(abs(p.x+18.49),abs(p.x-18.34))')
    .replace('gl_FragColor=vec4(water,1.);',
    'gl_FragColor=vec4(water*mix(vec3(1.),vec3(.37,.55,.75),night),1.);');
  const original=m.onBeforeRender;
  const eye=new V(),direction=new V();
  m.onBeforeRender=function(r,s,c,g,material,group){
    c.getWorldPosition(eye);c.getWorldDirection(direction);eye.sub(k.origin);
    // The entire canal is behind opaque masonry or outside the field of view.
    if(eye.x>0&&direction.x>-.2||eye.x>-18&&eye.z>-27&&eye.y<3.8&&eye.z<6)return;
    original.call(this,r,s,c,g,material,group);
  };
  return {
    mirror:m,ripple:(x:number,z:number,amount=1)=>water.ripple(x+45,z+22,amount)
  };
}
