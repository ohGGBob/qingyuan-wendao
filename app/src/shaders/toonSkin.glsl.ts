import * as T from 'three'

/** Object-local sculpt shading: cheek warmth, brow occlusion and three soft
 * steps of light. Linear radiance is converted only at the output stage. */
const headVertex=/* glsl */`
  varying vec3 vP,vN,vEye,vSun;varying vec2 vUv;
  void main(){
    vec4 eye=modelViewMatrix*vec4(position,1.);
    vP=position;vUv=uv;vEye=-eye.xyz;
    vN=normalMatrix*normal;
    vSun=(viewMatrix*vec4(normalize(vec3(-.63,.66,.42)),0.)).xyz;
    gl_Position=projectionMatrix*eye;
  }`
const close=/* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
export function toonSkin(){
  return new T.ShaderMaterial({
    name:'瓷光 · 三色肤',side:T.DoubleSide,
    uniforms:{warm:{value:0}},
    vertexShader:headVertex,
    fragmentShader:/* glsl */`
      varying vec3 vP,vN,vEye,vSun;
      uniform float warm;
      float patchShadow(vec2 q, vec2 r){
        q/=r;return exp(-dot(q,q));
      }
      void main(){
        vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
        vec3 eye=normalize(vEye),light=normalize(vSun);
        float facing=max(.0,dot(N,eye));
        float h=dot(N,light),rim=pow(1.-facing,3.)*smoothstep(-.49,.78,h);
        float key=h*.74+N.y*.09+facing*.24;
        float halfTone=smoothstep(-.23,-.08,key),sunlit=smoothstep(.27,.42,key);
        vec3 tone=mix(vec3(.465,.26,.233),vec3(.866,.544,.375),halfTone);
        tone=mix(tone,vec3(1.465,.947,.628),sunlit);
        tone*=vec3(1.+warm*.112,1.-warm*.064,1.-warm*.226);
        vec2 p=vec2(abs(vP.x),vP.y);
        float front=1.-smoothstep(-.065,-.028,vP.z);
        float socket=patchShadow(p-vec2(.039,-.007),vec2(.027,.014));
        float cheek=patchShadow(p-vec2(.048,-.033),vec2(.022,.016));
        float philtrum=patchShadow(p-vec2(.004,-.057),vec2(.013,.004));
        float hair=smoothstep(.025,.084,p.y);
        float mouth=patchShadow(p-vec2(.002,-.085),vec2(.016,.004));
        tone*=1.-front*(.173*socket+.246*philtrum+.13*mouth+.35*hair);
        tone+=front*vec3(.066,-.029,-.026)*cheek;
        float sss=exp(-pow(abs(key-.257)*11.,2.))+.6*exp(-pow(abs(key+.16)*11.,2.));
        tone+=vec3(.168,.044,.018)*sss;
        tone+=vec3(.99,.59,.26)*rim;
        tone*=.72+.28*smoothstep(.014,.222,facing);
        gl_FragColor=vec4(tone,1.);
    `+close
  })
}

/** Linear iris painted on the actual curved eye surface. Horizontal and
 * vertical UVs are physical units normalized by the iris radius. */
export function inkIris(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,name:'星眸',uniforms:{iris:{value:new T.Color('#2c3c3c')}},
    vertexShader:headVertex,fragmentShader:/* glsl */`
      varying vec2 vUv;uniform vec3 iris;
      void main(){
        vec2 q=vUv;
        float r=length(q),rad=atan(q.y,q.x),line=.85+.14*cos(rad*37.)+.075*sin(61.*rad);
        vec3 sclera=mix(vec3(1.16,.98,.858),vec3(.508,.418,.407),smoothstep(-.14,.65,q.y));
        vec3 dark=vec3(.014,.019,.029);
        vec3 paint=iris*(.61+.72*(1.-q.y))*line;
        paint+=vec3(.123,.092,.047)*smoothstep(-.075,.72,-q.y);
        paint=mix(paint,dark,smoothstep(.747,.987,r));
        paint=mix(dark,paint,smoothstep(.376,.505,r));
        paint*=1.-.64*smoothstep(.0,.56,q.y);
        vec3 result=mix(paint,sclera,smoothstep(.95,1.045,r));
        float glint=1.-smoothstep(.114,.17,length(q-vec2(-.28,.247)));
        glint+=.85*(1.-smoothstep(.04,.091,length(q-vec2(.268,-.387))));
        gl_FragColor=vec4(result+glint*vec3(1.82,1.95,2.),1.);
    `+close
  })
}

/** Swept strips use texture space to establish a fiber tangent; the bright
 * band moves across the fibre instead of a plastic spherical highlight. */
export function silkHair(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,name:'青丝',uniforms:{color:{value:new T.Color('#191f30')},time:{value:0},wind:{value:0}},
    vertexShader:/* glsl */`
      uniform float time,wind;
      varying vec3 vP,vN,vEye,vSun;varying vec2 vUv;
      void main(){
        vec3 p=position;
        float loose=smoothstep(.085,.266,-p.y)*smoothstep(.12,.9,uv.y);
        p.x+=loose*(.008+.011*wind)*sin(time*3.17+uv.y*4.9+p.z*7.);
        p.z+=loose*(.009*cos(2.6*time+uv.y*3.2)+.034*wind);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        vP=eye.xyz;vEye=-eye.xyz;vUv=uv;vN=normalMatrix*normal;
        vSun=(viewMatrix*vec4(normalize(vec3(-.63,.66,.42)),0.)).xyz;
        gl_Position=projectionMatrix*eye;
      }
    `,fragmentShader:/* glsl */`
      varying vec3 vP,vN,vEye,vSun;varying vec2 vUv;
      uniform vec3 color;
      void main(){
        vec3 N=normalize(vN),V=normalize(vEye),L=normalize(vSun);
        if(!gl_FrontFacing)N=-N;
        vec3 T=dFdx(vP)*dFdy(vUv.x)-dFdy(vP)*dFdx(vUv.x);
        T/=max(length(T),.000000001);
        vec3 H=normalize(L+V);
        float anis=1.-min(1.,abs(dot(H,T)));
        float light=smoothstep(.11,.52,dot(N,L));
        float streak=.87+.086*sin(90.*vUv.x+vUv.y*5.);
        vec3 col=color*(.41+.77*light)*streak+vec3(.003,.008,.011);
        float bands=.75*smoothstep(.663,.97,anis)+.35*smoothstep(.953,.995,anis);
        col+=vec3(.047,.075,.109)*bands*(.13+.87*light)*streak;
        col+=vec3(.116,.135,.16)*pow(1.-abs(dot(V,N)),4.)*(.26+.74*light);
        gl_FragColor=vec4(col,1.);
    `+close
  })
}
