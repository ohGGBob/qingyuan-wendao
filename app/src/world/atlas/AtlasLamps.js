// One visual footprint per *modelled* lamp. A sparse field on already
// generated ground vertices plus one camera-facing, depth-tested halo batch
// replaces an unbounded number of real-time point lights. No light map files.
export function makeYueLamps(T,parent){
  const bins=new Map(),sources=[],strength={value:0};
  let glow;
  const key=(ix,iz)=>ix*2048+iz;
  function add(point){
    const {x,y,z}=point;
    sources.push([x,y,z]);
    const ix=Math.floor(x/8),iz=Math.floor(z/8);
    for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++){
      const k=key(i,j);
      let list=bins.get(k);
      if(!list)bins.set(k,list=[]);
      list.push([x,y,z]);
    }
  }
  function sample(x,y,z){
    const nearby=bins.get(key(Math.floor(x/8),Math.floor(z/8)));
    if(!nearby)return 0;
    let light=0;
    for(const [ax,ay,az] of nearby){
      const dx=x-ax,dz=z-az,dy=y-ay;
      if(dy>.5||dy< -5.5)continue;
      const d=dx*dx+dz*dz+.6*dy*dy;
      if(d<26)light+=(1-d/26)**3;
    }
    return Math.min(1.45,light);
  }
  function build(){
    if(!sources.length)return;
    const shape=new T.PlaneGeometry(1,1);
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{intensity:strength},
      vertexShader:`
        varying vec2 q;
        varying float visibility;
        void main(){
          q=position.xy*2.;
          vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
          visibility=1.-smoothstep(24.,112.,-p.z);
          p.xy+=q*1.92;
          p.z+=.13;
          gl_Position=projectionMatrix*p;
        }
      `,
      fragmentShader:`
        uniform float intensity;
        varying float visibility;
        varying vec2 q;
        void main(){
          float d=dot(q,q);
          float a=max(0.,1.-d);
          float halo=(.16*a*a*a+.36*exp(-18.*d))*visibility*intensity;
          gl_FragColor=vec4(1.,.335,.071,halo);
        }
      `
    });
    glow=new T.InstancedMesh(shape,material,sources.length);
    const m=new T.Matrix4();
    sources.forEach(([x,y,z],i)=>glow.setMatrixAt(i,m.makeTranslation(x,y,z)));
    glow.computeBoundingSphere();glow.boundingSphere.radius+=2;
    glow.name='越国 · 檐灯与岸灯';glow.renderOrder=3;glow.visible=false;parent.add(glow);
  }
  function update(night,time){
    const v=Math.max(0,Math.min(1,(night-.19)/.78));
    strength.value=v*v*(3-2*v)*(.97+.03*Math.sin(time*2.37));
    if(glow)glow.visible=strength.value>.002;
  }
  return {add,build,sample,strength,update};
}
