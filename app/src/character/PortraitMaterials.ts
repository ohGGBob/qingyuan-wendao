import * as T from 'three'
import {toonSkin,inkIris,silkHair} from '../shaders/toonSkin.glsl'

/** Pigment in these shaders is linear. Shared face coordinates are metres.
 * The same shader can draw hands, neck and head: uv.y encodes the region. */
const finish=/* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
// Portrait-only UV.x at the nape blends a vertex into the neck-bone frame.
// Keep the identical transform in the shadow caster when the player looks up.
const napeGLSL=/* glsl */`
  uniform mat3 nape;
  uniform float syllable,focal,breadth,smile;
  vec3 speakingJaw(vec3 p,vec2 tex){
    if(tex.y>1.5&&tex.y<3.5){
      float k=smoothstep(.065,.092,-p.y)*smoothstep(.014,.071,-p.z);
      k*=smoothstep(-.131,-.109,p.y);
      if(focal>.5){
        // Mandible rotation is broad; the upper lip and nose remain fixed.
        // Interpolate through the actual folded lip mesh rather than drawing
        // an oval over a solid chin. The corner carries a little cheek flesh.
        float side=abs(p.x)/breadth;
        float face=1.-smoothstep(-.043,-.009,p.z);
        float rim=clamp(tex.x-1.,0.,1.);
        float hinge=smoothstep(.067,.097,-p.y)*smoothstep(-.143,-.107,p.y);
        float edge=pow(max(0.,1.-side*side/(.025*.025)),1.1);
        float fold=smoothstep(-.101,-.073,p.y)*(1.-smoothstep(-.066,-.056,p.y));
        float lip=(1.-rim)*edge*fold;
        float open=face*syllable;
        float curl=exp(-pow(abs(side-.024)/.019,2.)-pow(abs(p.y+.067)/.019,2.));
        // Hinge about the condyle; the lower-lip excursion fades across the
        // whole lower face instead of shearing inward through a short patch.
        float angle=.066*open*(hinge+(1.-hinge)*lip);
        vec2 jaw=p.yz-vec2(-.043,-.011);
        p.yz=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*jaw+vec2(-.043,-.011);
        p.y-=open*(.00315*lip-.00065*rim*fold*edge);
        p.y+=face*smile*(.0032+.00038*sign(p.x))*curl;
        p.y-=.00123*open*curl;
        p.z+=face*(.00107*smile-.00055*syllable)*curl;
        p.x*=1.+face*curl*(.071*smile-.042*syllable);
      }else{
        p.y-=.0053*syllable*k;
        p.z+=.0029*syllable*k;
      }
    }
    return p;
  }
  float flex(vec2 tex){
    return tex.y>1.5&&tex.y<3.5?clamp(-tex.x,0.,1.):0.;
  }
`
export function makeNeckDepth(skin:T.ShaderMaterial){
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  depth.onBeforeCompile=s=>{
    s.uniforms.nape=skin.uniforms.nape;s.uniforms.breadth=skin.uniforms.breadth;s.uniforms.smile=skin.uniforms.smile;s.uniforms.focal=skin.uniforms.focal;s.uniforms.syllable=skin.uniforms.syllable
    s.vertexShader=napeGLSL+s.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed=mix(speakingJaw(position,uv),nape*position,flex(uv));')
  }
  return depth
}

export function paintedSkin(){
  const m=toonSkin()
  m.name='素绢 · 肤色与面部局部色'
  const uniforms={...m.uniforms,registered:{value:0},breadth:{value:1},nape:{value:new T.Matrix3()},age:{value:0},
    shadeBrim:{value:0},hoodShade:{value:0},flush:{value:0},stubble:{value:0},tone:{value:new T.Vector3(1,1,1)},syllable:{value:0},focal:{value:0},focus:{value:0},smile:{value:0}}
  m.uniforms=uniforms
  m.vertexShader=napeGLSL+/* glsl */`
    attribute vec3 tissue;
    uniform float registered;
    varying vec3 vP,vN,vEye,vSun; varying vec2 vUv;
    void main(){
      float k=flex(uv);
      vec4 eye=modelViewMatrix*vec4(mix(speakingJaw(position,uv),nape*position,k),1.);
      vP=position;vUv=uv;vEye=-eye.xyz;
      if(registered>.5&&uv.y>1.5&&uv.y<5.5)vP=vec3(tissue.xy,position.z);
      vN=normalMatrix*mix(normal,nape*normal,k);
      vSun=(viewMatrix*vec4(normalize(vec3(-.63,.66,.42)),0.)).xyz;
      gl_Position=projectionMatrix*eye;
    }`
  m.fragmentShader=/* glsl */`
    varying vec3 vP,vN,vEye,vSun; varying vec2 vUv;
    uniform float focal,warm,breadth,age,syllable,focus,smile,shadeBrim,hoodShade,flush,stubble; uniform vec3 tone;
    float drop(vec2 uv,vec2 pos,vec2 size){
      vec2 d=(uv-pos)/size;
      return exp(-dot(d,d));
    }
    void main(){
      vec3 N=normalize(vN),V=normalize(vEye),L=normalize(vSun);
      if(!gl_FrontFacing)N=-N;
      float nv=clamp(dot(N,V),0.,1.);
      float nl=dot(N,L);
      float shade=nl*.61+.304*nv+.044*N.y;
      // Blend three broad value groups with a little continuous form. Bias
      // the terminator toward warm red, not white, even under a frontal sun.
      float mid=smoothstep(-.47,.102,shade);
      float key=smoothstep(.03,.56,shade);
      vec3 color=mix(vec3(.37,.209,.144),vec3(.56,.33,.225),mid);
      color=mix(color,vec3(.855,.549,.378),key);
      color*=.94+.17*shade;
      float scatter=exp(-pow(abs(shade-.017)*6.5,2.));
      color+=vec3(.041,.009,.003)*scatter;
      color*=vec3(1.+.165*warm,1.-.053*warm,1.-.228*warm);
      // 2 = face and throat, 4 = ear, 8/10 = lids; hands use 0..1.
      if((vUv.y>1.5&&vUv.y<3.5)||vUv.y>7.5){
        vec2 q=vec2(abs(vP.x)/breadth,vP.y);
        float f=1.-smoothstep(-.070,-.024,vP.z);
        float orbit=drop(q,vec2(.031,-.005),vec2(.020,.0093));
        float temple=drop(q,vec2(.058,.016),vec2(.02,.034));
        float blusher=drop(q,vec2(.044,-.033),vec2(.025,.017));
        float reflected=drop(q,vec2(.04,-.069),vec2(.017,.018));
        float shadeNose=drop(q,vec2(.007,-.0518),vec2(.011,.0047));
        float lipShadow=drop(q,vec2(0.,-.0786),vec2(.015,.0038));
        float underEye=drop(q,vec2(.031,-.015),vec2(.020,.005));
        float tip=drop(q,vec2(.0,-.0436),vec2(.009,.005));
        float forehead=drop(q,vec2(.043,.048),vec2(.046,.025))+.6*smoothstep(.039,.070,q.y);
        float roots=smoothstep(.041,.062,q.y+.018*pow(min(1.,q.x/.065),2.));
        color*=1.-.34*roots*f;
        color*=1.-f*(.349*orbit+.167*temple+.137*underEye+.166*forehead+.142*shadeNose+.19*lipShadow);
        color+=f*(vec3(.035,-.015,-.009)*blusher*(1.-.75*focal)+vec3(.017,.002,.006)*reflected+vec3(.048,-.008,-.008)*tip);
        if(vUv.y>7.5){
          float upper=1.-step(9.5,vUv.y),v=vUv.y-mix(10.,8.,upper);
          float weight=pow(max(0.,sin(3.14159*vUv.x)),.72);
          float crease=exp(-pow(abs(v-.57)*10.,2.));
          color*=1.-weight*(mix(.185,.328,upper)*exp(-v*5.)+.203*crease*upper);
        }
        if(focal>.5){
          // Directional modelling of the cheek, chin and medial canthus. The
          // fields are attached to the head and move with the eye socket.
          float arch=drop(q,vec2(.041,-.002), vec2(.026,.0062));
          float medial=drop(q,vec2(.016,-.013),vec2(.0034,.0022));
          float hollow=drop(q,vec2(.051,-.058),vec2(.016,.021));
          float zygoma=drop(q,vec2(.044,-.034),vec2(.023,.013));
          color*=1.-f*(.147*arch+.072*hollow+.176*medial);
          color+=f*(vec3(.017,.012,.008)*zygoma+vec3(.013,-.002,-.001)*medial);
          float phil=drop(q,vec2(.0004,-.0608),vec2(.0029,.0058));
          float plane=drop(q,vec2(.011,-.043),vec2(.0049,.0034));
          float chin=drop(q,vec2(.003,-.092),vec2(.02,.0091));
          color*=1.-f*(.045*phil+.036*plane);
          color+=f*vec3(.016,.013,.009)*chin;
          if(vUv.y>7.5){
            float v=fract(vUv.y);
            float qx=abs(vUv.x-.48);
            float fold=exp(-pow(abs(v-.546+.28*qx)*15.,2.))*(1.-smoothstep(.26,.46,qx));
            float rim=exp(-pow(abs(v-.109)*16.,2.))*(1.-smoothstep(.18,.46,qx));
            color*=1.-.181*fold*(1.-step(9.5,vUv.y));
            color+=.044*rim*step(9.5,vUv.y);
          }
        }
        // Occlusion wraps behind the jaw into the nape. The cheek and
        // throat meet on a shared value range, not a hard silhouette cut.
        float jaw=1.-smoothstep(-.109,-.069,vP.y-.33*(vP.z+.048));
        float sideburn=smoothstep(-.066,.009,vP.z)*(1.-smoothstep(-.085,-.018,vP.y));
        float neck=clamp(-vUv.x,0.,1.)*(1.-step(3.5,vUv.y));
        float throat=.811-.239*smoothstep(-.175,-.112,vP.y);
        color*=mix(1.-.325*jaw-.132*sideburn,throat,neck);
        // Soft occlusion in the alar folds; form comes from the nose itself.
        float alar=drop(vec2(q.x,q.y-.07*(q.x-.008)),vec2(.0084,-.0508),vec2(.00353,.00125));
        float nasalWing=drop(q,vec2(.0159,-.0497),vec2(.0026,.0037));
        color*=1.-f*((.627+.28*focal)*alar+(.125+.026*focal)*nasalWing);
        if(age>.001){
          // Thin crow's feet and soft orbital settling. These are fields in
          // head space, so the creases turn with the cheek and cannot float.
          float cheekline=q.x-.0135+(.052+q.y)*.55;
          float line=exp(-pow(abs(cheekline)/.00155,2.))*exp(-pow(abs(q.y+.066)/.017,2.));
          float tired=drop(q,vec2(.037,-.021),vec2(.024,.012));
          float lower=exp(-pow(abs(q.y+.022-15.*pow(abs(q.x-.033),2.))/.00085,2.));
          lower*=smoothstep(.013,.028,q.x)*(1.-smoothstep(.042,.056,q.x));
          float smile=(q.x-.053)*.27;
          float creases=exp(-pow(abs(q.y+.011+smile)/.00068,2.))
                       +.61*exp(-pow(abs(q.y+.014+smile*1.75)/.0006,2.));
          creases*=smoothstep(.049,.054,q.x)*(1.-smoothstep(.059,.066,q.x));
          float brow=exp(-pow(abs(q.y-.023-2.25*q.x*q.x)/.00122,2.))
                    +.63*exp(-pow(abs(q.y-.03-1.93*q.x*q.x)/.00108,2.));
          brow*=1.-smoothstep(.019,.045,q.x);
          float depth=age*(.26*line+.33*tired+.25*lower+.35*creases+.19*brow);
          color*=1.-f*depth;
          color+=age*f*vec3(.016,-.009,-.014)*blusher;
        }
        color*=1.-.14*focus*f*orbit;
        float m=q.x/(.0234+.00115*focal);
        float seam=-.069+.00046*pow(min(1.,m),1.72)-.00045*exp(-pow(abs(q.x-.015)/.005,2.));
        // Lift only the corners, with a slight asymmetry and relaxed centre.
        float raised=smile*smoothstep(.16,1.03,m)*(.00346+.00066*sign(vP.x));
        seam+=raised+focal*(.00038*exp(-pow(abs(q.x-.0057)/.0049,2.))
                 -.00071*smoothstep(.55,1.,m)+.00027*sign(vP.x)*smoothstep(.14,1.,m));
        if(focal>.5){
          seam=-.06965+.00046*exp(-pow(abs(q.x-.0058)/.0041,2.));
        }
        float bow=(.00254+.001*exp(-pow(abs(q.x-.006)/.005,2.)))*max(0.,1.-m*m);
        float lip=.00469*max(0.,1.-m*m);
        float gap=syllable*mix(.00795,.00482,focal)*pow(max(0.,1.-m*m),.87);
        float upper=q.y-seam-.00035*(1.-.82*focal)*vP.x/.0234;
        float above=upper+(1.-focal)*gap;
        float mask=(1.-smoothstep(bow-.00105,bow+.0021,upper))
                *smoothstep(-lip-.0014,-lip+.0022,above)*(1.-smoothstep(.71,1.10,m));
        vec3 stain=mix(vec3(.96,.748,.721),vec3(.808,.608,.561),smoothstep(-.0012,.0006,above));
        stain*=mix(vec3(1.),vec3(1.013,.917,.947),focal);
        if(flush>.0){
          stain*=vec3(1.08,.66,.74);
          color*=mix(vec3(1.),vec3(1.04,.943,.944),f*drop(q,vec2(.049,-.034),vec2(.023,.012)));
        }
        color*=mix(vec3(1.),stain,mask*f);
        color+=vec3(.063,.036,.030)*drop(q,vec2(.003,-.0719-gap),vec2(.008,.0011))*f*key;
        if(focal>.5){
          float v=clamp(vUv.x-1.,0.,1.);
          float rim=smoothstep(.04,.188,v)*(1.-smoothstep(.807,.98,v));
          rim*=1.-smoothstep(.62,.956,m);
          float ivory=smoothstep(.32,.89,syllable)*smoothstep(.51,.653,v)*(1.-smoothstep(.812,.963,v));
          float reflected=exp(-pow(abs(v-.25)/.192,2.));
          vec3 inside=vec3(.039,.011,.011)+vec3(.078,.032,.022)*reflected;
          inside=mix(inside,vec3(.392,.253,.181),ivory*(1.-smoothstep(.5,.77,m)));
          color=mix(color,inside,rim*f);
        }else if(gap>.00008){
          float inside=smoothstep(.0,.0007,above)*(1.-smoothstep(-.00062,.00015,upper));
          vec3 cavity=vec3(.046,.013,.012)+vec3(.087,.029,.023)*(1.-smoothstep(.0,.0039,above));
          float ivory=smoothstep(.003,.006,gap)*smoothstep(-.00225,-.00148,upper);
          cavity=mix(cavity,vec3(.42,.286,.18),ivory);
          color=mix(color,cavity,inside*f);
        }
        float line=clamp(fwidth(q.y)*.5,.00044,.00096);
        color*=1.-f*((.687+.166*focal)*(1.-.83*focal*syllable)*exp(-pow(abs(above)/line,2.))*(1.-smoothstep(.74,1.08,m))
          +.35*drop(q,vec2(.022,-.0688+raised*(1.-focal)-.00095*focal),vec2(.002,.0015)));
        color*=1.-.38*f*drop(vP.xy,vec2(-.048,-.029),vec2(.00080,.00078));
        if(focal>.5){
          float nonfrontal=1.-clamp(dot(N,V),0.,1.);
          float lateral=smoothstep(.032,.064,q.x);
          color+=vec3(.036,.046,.067)*(.19+.81*lateral)*nonfrontal*nonfrontal;
          color*=mix(vec3(1.),vec3(.939,.894,.922),.5+.32*lateral);
          color+=f*vec3(.009,.001,.001)*drop(q,vec2(.044,-.036),vec2(.018,.016));
          color*=1.-f*.045*drop(q,vec2(.014,-.0485),vec2(.007,.0031));
          float crease=q.x-.0177+.336*(.049+q.y);
          float fold=exp(-pow(abs(crease)/.00181,2.))*exp(-pow(abs(q.y+.054)/.008,2.));
          color*=1.-.062*fold*f;
          float dewy=drop(q,vec2(.009,-.075),vec2(.007,.0013));
          color+=vec3(.026,.021,.016)*dewy*f;
        }
        float spec=pow(max(0.,dot(N,normalize(L+V))),36.);
        color+=vec3(.043,.028,.018)*spec*f;
      }else if(vUv.y>5.20){
        // Fold and nail colour in the phalanx patch's own polar frame.
        float a=vUv.x,t=vUv.y-5.25;
        float dorsal=1.-smoothstep(.079,.244,a);
        float nail=drop(vec2(a,t),vec2(0.,.894),vec2(.117,.084));
        float cuticle=smoothstep(.09,.31,nail)*(1.-smoothstep(.39,.57,nail));
        float plate=smoothstep(.21,.48,nail);
        float joint=drop(vec2(a,t),vec2(0.,.437),vec2(.194,.076));
        float folds=exp(-pow(abs(t-.462)*52.,2.))+exp(-pow(abs(t-.712)*68.,2.));
        color*=vec3(1.,.955,.928)*(1.-.057*joint-.072*dorsal*folds-.183*(1.-smoothstep(.0,.28,t)));
        color*=1.-.103*cuticle;
        color=mix(color,color*vec3(.981,.924,.993)+vec3(.038,.022,.026),plate);
      }else if(vUv.y>3.5){
        vec2 q=vec2(vUv.x,2.*(vUv.y-4.5));
        float shell=drop(q,vec2(-.085,-.082),vec2(.39,.484));
        float canal=drop(q,vec2(-.222,-.108),vec2(.197,.211));
        float fold=exp(-pow(abs(length(q)-.744)*8.,2.))*smoothstep(-.83,-.32,q.y);
        color*=vec3(.978,.831,.776)*(.911-.217*shell-.395*canal-.122*fold);
      }
      float rim=pow(1.-nv,3.66)*smoothstep(-.18,.8,nl);
      color+=vec3(.505,.256,.124)*rim;
      color*=.77+.23*smoothstep(.005,.22,nv);
      // The brim blocks the sky above the nose. Keep the lower face lit by
      // reflected river light even when the actor turns away from the sun.
      if(shadeBrim>.0&&vUv.y>1.5){
        float shade=smoothstep(-.113,-.026,vP.y+.036*vP.z);
        color*=mix(vec3(.67,.70,.77),vec3(.143,.171,.22),shade);
      }
      if(hoodShade>.0&&vUv.y>1.5){
        // Light bounced off the inner lining. The eyes sit in the deepest
        // shade while a small band of warmer reflected light catches the jaw.
        float shade=smoothstep(-.132,-.026,vP.y+.042*vP.z);
        color=color*mix(vec3(.37,.317,.41),vec3(.068,.058,.095),shade)+vec3(.0043,.0021,.0093);
      }
      if(stubble>.0&&vUv.y>1.5&&vUv.y<3.5){
        vec2 p=vec2(abs(vP.x)/breadth,vP.y);
        float boundary=-.087+.041*smoothstep(.017,.071,p.x)+.016*smoothstep(-.042,-.018,vP.z);
        float fuzz=sin(vP.x*1372.-vP.z*1141.+vP.y*483.)*sin(vP.x*883.+vP.y*329.+vP.z*673.);
        float detail=1.-smoothstep(.0004,.0034,length(fwidth(vP)));
        float jaw=(1.-smoothstep(boundary-.025,boundary+.004,p.y+fuzz*detail*.0027))*smoothstep(-.136,-.113,p.y);
        jaw*=(1.-smoothstep(-.033,-.008,vP.z))*smoothstep(-.76,-.104,vUv.x);
        float soul=drop(p,vec2(0.,-.084),vec2(.01,.008));
        float sweep=.0619+.009*smoothstep(.005,.031,p.x);
        float moustache=(1.-smoothstep(.0001,.0062,abs(p.y+sweep)))*(1.-smoothstep(.014,.033,p.x))*smoothstep(0.,.005,p.x);
        moustache*=(1.-smoothstep(-.085,-.069,vP.z));
        float mask=max(jaw,max(soul*.6,moustache*.77));
        float density=(.774+.053*detail*fuzz)*mask*stubble;
        color=mix(color,vec3(.037,.035,.039)*(.78+.22*key),density);
      }
      gl_FragColor=vec4(color*tone,1.);
  `+finish
  return m
}

/** The pupil does not shrink when the lids close; vUv is the corneal plane. */
export function paintedIris(){
  const m=inkIris()
  m.name='潭影 · 角膜光与瞳纹'
  m.uniforms.gaze={value:new T.Vector2()}
  m.uniforms.focal={value:0}
  m.uniforms.brim={value:1}
  m.fragmentShader=/* glsl */`
    varying vec2 vUv;uniform vec3 iris;uniform vec2 gaze;uniform float brim,focal;
    void main(){
      vec2 q=vUv-gaze;
      float r=length(q),a=atan(q.y,q.x);
      float fibre=.91+.085*sin(53.*a+2.*r)+.063*cos(39.*a-3.*r);
      vec3 edge=vec3(.013,.009,.01);
      vec3 sclera=mix(vec3(.598,.52,.452),vec3(.179,.126,.121),smoothstep(-.46,.51,vUv.y));
      sclera*=1.-.44*smoothstep(1.21,2.22,abs(vUv.x));
      vec3 ink=iris*fibre*(.61+.67*(1.-q.y));
      ink+=vec3(.067,.039,.017)*smoothstep(.26,.83,-q.y);
      ink=mix(edge,ink,smoothstep(.42,.52,r));
      ink=mix(ink,edge,smoothstep(.78,.978,r));
      ink*=1.-.49*smoothstep(-.07,.46,q.y);
      vec3 color=mix(ink,sclera,smoothstep(.94,1.07,r));
      // Reflected strip of skylight across the superior cornea.
      color+=vec3(.037,.044,.058)*exp(-pow(abs(q.y-.322-.12*q.x),2.)*42.)*(1.-smoothstep(.45,.94,r));
      float speck=1.-smoothstep(.084,.139,length(q-vec2(-.269,.18)));
      speck+=.31*(1.-smoothstep(.048,.102,length(q-vec2(.321,-.391))));
      if(focal>.5){
        // The lower iris admits more sky between the limbus and pupil.
        float top=smoothstep(-.02,.59,q.y);
        float arc=exp(-pow(abs(r-.72)*9.8,2.))*smoothstep(.16,.59,-q.y);
        float vein=sin(a*41.+r*5.);
        float detail=1.-smoothstep(.03,.29,fwidth(r));
        color+=vec3(.066,.042,.022)*arc*(1.+.196*detail*vein);
        color*=1.-.22*top-.13*smoothstep(1.63,2.12,abs(vUv.x));
        float tear=exp(-pow(abs(q.y+.48)*15.,2.))*smoothstep(.8,1.33,abs(q.x));
        color+=vec3(.086,.052,.037)*tear;
        float soft=exp(-32.*pow(abs(q.y-.20-.129*q.x),2.))*(1.-smoothstep(.37,.95,r));
        color+=vec3(.042,.065,.091)*soft;
        float rolloff=1.-smoothstep(.63,2.23,abs(vUv.x));
        color*=.707+.165*rolloff;
        speck*=.63;
      }
      gl_FragColor=vec4((color+speck*vec3(1.29,1.23,1.09))*brim,1.);
    `+finish
  return m
}

export function silkLocks(){
  const m=silkHair()
  m.uniforms.portrait={value:0}
  m.name='松烟 · 束发丝光'
  m.fragmentShader=/* glsl */`
    varying vec3 vP,vN,vEye,vSun;varying vec2 vUv;
    uniform vec3 color;
    uniform float portrait;
    void main(){
      vec3 N=normalize(vN),V=normalize(vEye),L=normalize(vSun);
      if(!gl_FrontFacing)N=-N;
      vec3 strand=dFdx(vP)*dFdy(vUv.x)-dFdy(vP)*dFdx(vUv.x);
      strand/=max(.00000000001,length(strand));
      vec3 H=normalize(L+V);
      float hn=dot(H,strand);
      float facing=clamp(dot(N,V),0.,1.),key=smoothstep(-.21,.66,dot(N,L));
      // Keep highlights elongated, and fade microscopic strands in motion
      // instead of letting them shimmer when the head is only 16 pixels high.
      float u=vUv.x,v=vUv.y;
      float x=69.*u+sin(v*6.+u*6.);
      float line=1.+(.121*sin(x)+.072*sin(1.81*x))*(1.-smoothstep(.78,4.6,fwidth(x)));
      if(portrait>.5){
        hn=mix(hn,dot(H,normalize(vec3(.23*N.x,1.,.19*N.z))),.22);
        float trace=.92+.062*sin(93.*u+sin(9.*v+u*4.))+.065*sin(139.*u+12.*v);
        line*=mix(1.,trace,1.-smoothstep(.45,2.2,fwidth(52.*u)));
      }
      float variation=.045*sin(69.*vP.x+47.*vP.z+7.*v)+.022*cos(22.*u+3.*v);
      float sheen=exp(-22.*pow(abs(hn+.013+variation),2.));
      float band=smoothstep(.57,.89,sheen);
      float hollow=.63+.37*pow(max(0.,sin(3.14159*clamp(u,0.,1.))),.5);
      vec3 base=color*(.58+.74*key)*hollow+vec3(.0035,.0027,.0031);
      base+=vec3(.037,.045,.063)*(.23+.77*key)*(.58*sheen+.059*band)*hollow*smoothstep(0.,.298,v);
      base+=vec3(.025,.026,.034)*pow(1.-facing,2.42)*(.074+.71*key);
      if(portrait>.5){
        float soft=exp(-4.3*pow(abs(hn+.06+variation),2.));
        float edge=1.-facing;
        base*=vec3(1.06,.961,.876);
        base+=vec3(.039,.032,.030)*(.52*soft+.58*edge*edge)*(.19+.81*key)*hollow;
      }
      gl_FragColor=vec4(base*line,1.);
    `+finish
  return m
}

/** Garment-space warp & weft, low contrast so distant cloth reads as silk.
 * No fetched textures, and all jacket/sleeve colours share one GL program. */
export function woven(c:string){
  const m=new T.MeshStandardMaterial({color:c,side:T.DoubleSide,roughness:.895,metalness:.012})
  m.name='染布 · 斜纹绸'
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 loom;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nloom=position;')
    s.fragmentShader='varying vec3 loom;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float warp=1080.*(loom.x+.39*loom.z)+loom.y*126.;
      float weft=1380.*loom.y-loom.z*150.;
      float slub=(sin(warp)*.031+sin(weft)*.042)*(1.-smoothstep(1.,4.,max(fwidth(warp),fwidth(weft))));
      float rough=.023*sin(loom.y*78.+5.*sin(loom.x*40.))+.022*sin(loom.z*117.+loom.y*9.);
      diffuseColor.rgb*=.97+slub+rough;
    `).replace('#include <opaque_fragment>',`
      float edge=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
      outgoingLight+=diffuseColor.rgb*.348+edge*(diffuseColor.rgb*.31+vec3(.022,.027,.031));
      #include <opaque_fragment>`)
  }
  return m
}

