import * as T from "three";

/** Linear pigments. Retain Three's standard light, fog and shadow chunks. */
export function mineral(kind: "cliff" | "ruin") {
  const terrain = kind === "cliff";
  const mat = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: terrain,
    roughness: terrain ? .98 : .895, metalness: terrain ? .01 : .046, side: T.FrontSide });
  mat.customProgramCacheKey = () => "mineral/" + kind;
  mat.onBeforeCompile = (s) => {
    s.vertexShader = `varying vec3 vStone;
       varying vec3 vRockNormal;
    `+s.vertexShader.replace("#include <project_vertex>", `
       #include <project_vertex>
       vec4 ws = vec4(transformed,1.);
       vec3 ns = normal;
       #ifdef USE_INSTANCING
         ws = instanceMatrix * ws;
         ns = mat3(instanceMatrix) * ns;
       #endif
       vStone = (modelMatrix * ws).xyz;
       vRockNormal = normalize(mat3(modelMatrix) * ns);
    `);
    s.fragmentShader=`
      varying vec3 vStone;
      varying vec3 vRockNormal;
      float ashMark(vec2 uv){
        vec3 p = fract(vec3(uv.xyx)*vec3(.1031, .1030, .0973));
        p += dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float wash(vec2 uv){
        vec2 g = floor(uv), d = fract(uv);
        d = d*d*(3.-2.*d);
        return mix(mix(ashMark(g),ashMark(g+vec2(1,0)),d.x),
                   mix(ashMark(g+vec2(0,1)),ashMark(g+1.),d.x),d.y);
      }
    `+s.fragmentShader.replace("#include <color_fragment>", `
       #include <color_fragment>
       vec3 n=normalize(vRockNormal);
       float dist=length(vStone-cameraPosition);
       float close=1.-smoothstep(48.,175.,dist);
       float vein=wash(vStone.xz*.137+vStone.y*.013);
       float pore=wash(vStone.xz*2.2+vStone.y*.63);
       `+(terrain?`
         float steep=1.-smoothstep(.49,.88,n.y);
         float cold=clamp((vStone.y-20.)*.004,0.,1.);
         float cuts=wash(vStone.xz*.73+vec2(.053*vStone.y,vein*.33));
         float meniscus=1.-smoothstep(.03,.94,abs(vStone.y));
         vec3 ink=mix(vec3(.076,.184,.218),vec3(.223,.353,.356),vein);
         ink*=.69+.44*cuts+.21*wash(vec2(vStone.x+vStone.z,vStone.y*.31));
         vec3 paint=mix(diffuseColor.rgb,ink,steep*.84);
         paint*=1.+.22*(vein-.5)+.29*(pore-.5)*close;
         paint=mix(paint,vec3(.50,.527,.463),cold*smoothstep(.66,.91,n.y)*.63);
         paint=mix(paint,vec3(.309,.313,.196),meniscus*.59);
         diffuseColor.rgb = paint;
       `:`
         vec3 a=abs(n);
         vec2 f=a.y>max(a.x,a.z)?vStone.xz/vec2(1.9,1.28):
               vec2(a.x>a.z?vStone.z:vStone.x,vStone.y)/vec2(2.54,1.41);
         f.x+=.5*mod(floor(f.y),2.);
         vec2 gap=.5-abs(fract(f)-.5);
         float lane=1.-smoothstep(.001,.014+min(.06,fwidth(f.x)*.45),min(gap.x,gap.y));
         float streak=wash(vec2(vStone.x+vStone.z,vStone.y*.041));
         diffuseColor.rgb*=.91+.16*ashMark(floor(f))-.26*lane*close+
              .135*(vein-.5)+.111*(pore-.5)*close+.132*(streak-.51)*(1.-a.y);
       `)+`
    `).replace("#include <opaque_fragment>", `
       float horizon=1.-max(dot(normalize(cameraPosition-vStone),normalize(vRockNormal)),0.);
       outgoingLight+=diffuseColor.rgb*vec3(.124,.198,.286);
       outgoingLight+=vec3(.041,.093,.133)*pow(horizon,3.)*smoothstep(68.,400.,length(cameraPosition-vStone));
       #include <opaque_fragment>
    `);
  };
  return mat;
}

/** Local blade tufts, swept with a broad gust and a shorter ripple. */
export function meadow(time: { value:number }) {
  const m=new T.MeshLambertMaterial({side:T.DoubleSide,emissive:0x142010});
  m.onBeforeCompile=s=>{
    s.uniforms.meadowTime=time;
    s.vertexShader="uniform float meadowTime; varying float vGrass;\n"+s.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz;
      float p=dot(root.xz,vec2(.224,.139))-meadowTime*1.62;
      float gust=.17+.219*sin(p)+.061*cos(3.4*p+.6*meadowTime+position.x);
      transformed.x+=gust*position.y*position.y;
      transformed.z+=.097*cos(2.6*p+position.z)*position.y;
      vGrass=position.y*.72+.11*gust;
    `);
    s.fragmentShader="varying float vGrass;\n"+s.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      diffuseColor.rgb*=.55+vGrass*.91;
      diffuseColor.rgb+=vec3(.20,.14,.022)*smoothstep(.50,.97,vGrass);
    `).replace("#include <opaque_fragment>",`
      outgoingLight+=diffuseColor.rgb*vec3(.31,.36,.28);
      #include <opaque_fragment>
    `);
  };
  m.customProgramCacheKey=()=>"meadow/v1";
  return m;
}

export function spiritDust(time:{value:number},viewer:T.Vector3){
  return new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{cc:{value:viewer},age:time},
    vertexShader:`
      uniform vec3 cc;
      uniform float age;
      varying vec2 vUv;
      varying vec3 vTint;
      void main(){
         vec3 p=instanceMatrix[3].xyz;
         vec3 d=vec3(43.,19.,44.);
         p+=vec3(age*.62,sin(p.z+age*.71)*.45+age*.21,cos(p.x+age*.63)*.77);
         p=cc+mod(p-cc+d*.5,d)-d*.5;
         float w=(1.-smoothstep(10.,17.,length(p-cc))) * (.63+.36*sin(age*2.33+p.x));
         vTint=instanceColor*w;
         vUv=uv;
         vec4 q=viewMatrix*vec4(p,1.);
         q.xy+=position.xy*length(instanceMatrix[0].xyz);
         gl_Position=projectionMatrix*q;
      }`,
    fragmentShader:`
       varying vec2 vUv;
       varying vec3 vTint;
       void main(){
          float d=length((vUv-.5)*2.);
          gl_FragColor=vec4(vTint,smoothstep(0.,1.,max(0.,1.-d)));
       }`
  });
}

