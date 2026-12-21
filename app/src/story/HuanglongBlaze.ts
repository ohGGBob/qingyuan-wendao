import * as T from 'three'

// Two camera-facing layers: hot core behind the actor; translucent tongues
// toward the lens. Both use the same screen-space envelope, so they never
// read as nested glass spheres in the close shot. Coordinates are local to
// the drama set; the controller supplies the moving foot, not a new actor.
function currents(compact:boolean) {
  const n=compact?96:192
  const bytes=new Uint8Array(n*n*4)
  const ease=(t:number)=>t*t*(3-2*t)
  const mix=(a:number,b:number,t:number)=>a+(b-a)*t
  function seed(x:number,y:number,z:number){
    let r=Math.imul(6719+x,495437)^Math.imul(117+y,206369)^Math.imul(z+91,1140071481)
    r=Math.imul(r^(r>>>16),0x7feb352d)
    r=Math.imul(r^(r>>>15),0x846ca68b)
    return ((r^(r>>>16))>>>0)/4294967296
  }
  // Periodic, repeatable value noise. One packed texture retains four
  // independent octaves; no texture URLs, global random calls or frame uploads.
  for(let k=0;k<4;k++){
    const f=6<<k
    const grid=new Float32Array(f*f)
    for(let i=0;i<grid.length;i++)grid[i]=seed(i%f,Math.floor(i/f),k)
    for(let y=0;y<n;y++){
      const v=y*f/n,iy=Math.floor(v),a=iy*f,b=((iy+1)%f)*f,t=ease(v-iy)
      for(let x=0;x<n;x++){
        const u=x*f/n,i=Math.floor(u),j=(i+1)%f,s=ease(u-i)
        bytes[4*(y*n+x)+k]=Math.round(255*mix(mix(grid[a+i],grid[a+j],s),mix(grid[b+i],grid[b+j],s),t))
      }
    }
  }
  const map=new T.DataTexture(bytes,n,n,T.RGBAFormat)
  // Three normally converts DataTextures to nearest and disables mips.
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}
const sheetVertex=`
  #ifdef VEIL
    uniform vec4 portrait;
    varying vec4 face;
  #endif
  uniform vec4 burn;
  uniform vec3 wake;
  varying vec2 p;
  varying vec2 trail;
  void main(){
    vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
    trail=((mat3(modelViewMatrix)*wake).xy+vec2(.0,.53))*burn.z;
    vec2 side=sign(position.xy);
    p=side*vec2(1.45,1.42)+vec2(0.,.19)+.5*(trail+side*abs(trail));
    #ifdef VEIL
      // Project the live head onto the same camera-facing sheet. A mask
      // based on its raw height drifts across the eyes during the descent.
      vec4 e=viewMatrix*vec4(portrait.xyz,1.);
      float k=max(.25,-c.z)/max(.25,-e.z);
      face=vec4(e.xy*k-c.xy,k,portrait.w);
    #endif
    float dz=burn.w*OFFSET;
    float lens=1.-dz/max(.25,-c.z);
    c.xy=(c.xy+p*burn.w)*lens; c.z+=dz;
    gl_Position=projectionMatrix*c;
  }`
const sheetFragment=`
  #ifdef VEIL
    varying vec4 face;
  #endif
  varying vec2 p;
  varying vec2 trail;
  uniform sampler2D noiseMap;
  uniform vec4 burn;
  float cloud(vec4 c){
    return dot(c-.5,vec4(.55,.29,.12,.04));
  }
  void main(){
    float t=burn.x;
    // Closest point on the falling tail, pinched away from the body.
    float h=clamp((dot(p,trail)-.14)/max(.001,dot(trail,trail)),0.,1.);
    vec2 r=p-trail*h;
    float y=r.y;
    vec2 src=vec2(p.x*.62,p.y*.35-t*.24)-.08*trail;
    vec4 a=texture2D(noiseMap,src*.84+vec2(.26,.31));
    vec4 b=texture2D(noiseMap,src*vec2(1.14,.98)+vec2(.181+.06*t,.83));
    vec2 warp=vec2(cloud(a),cloud(b));
    // Heat is channelled uphill along each side, then rolls back on itself.
    vec2 uv=src+warp*vec2(.22,.31)+vec2((r.x*y)*.13,.18*abs(r.x));
    vec4 flames=texture2D(noiseMap,uv);
    float flow=cloud(flames);
    float fine=0.;
    #ifndef LOW
      fine=cloud(texture2D(noiseMap,uv*vec2(2.8,1.97)+vec2(.086*t,-.061*t)));
    #endif
    float v=flow*.64+warp.x*.27+warp.y*.09+.16*fine;
    float lift=smoothstep(-.73,.86,y);
    float head=clamp(.55+lift*.56-h*.27,.25,1.);
    float tongue=smoothstep(-.06,.31,v+.10*warp.y);
    float tap=clamp(.07+.51*lift+.35*h,0.,1.);
    float d=length(r*vec2(1.,.97))+.92*h-.12*lift;
    float boundary=.93-d+(.17+.55*tap)*v+lift*.10*tongue;
    float curl=abs(flow+.06*warp.y+.15*fine);
    float bright=1.-smoothstep(.009,.095,curl);
    float spine=1.-smoothstep(.014,.14,abs(boundary-.195-.25*flow));
    float surface=smoothstep(-.023,.094,boundary);
    float aura=smoothstep(-.26,.04,boundary)*(1.-surface);
    float hot=clamp(.23+.42*spine+1.2*v+.23*bright+.16*head+.15*boundary,0.,1.);
    vec3 ember=mix(vec3(.41,.006,.001),vec3(1.04,.052,.002),smoothstep(.08,.47,hot));
    vec3 fire=mix(ember,vec3(2.18,.42,.015),smoothstep(.48,.85,hot));
    fire=mix(fire,vec3(3.17,1.37,.29),smoothstep(.81,1.,hot));
    // The valley air pass reads scene depth after transparency. A bright
    // fire without a depth of its own borrows the distant ridge's fog.
    // Only a dense rear core will claim depth; the front veil carries
    // the residual fringe so empty or translucent pixels stay untouched.
    float shade=smoothstep(.72,1.03,d-.22*v);
    float rear=(surface*(.968-.08*h-.08*shade)+aura*(.20+.13*head))*burn.y;
    float alpha;
    #ifdef VEIL
      // Preserve the face and coiled serpent inside the veil. Lava at the
      // foot and curling strands along the flanks remain nearer the lens.
      float opening=smoothstep(.18,.64,length((r-vec2(0.,.19))*vec2(1.54,.86))+.16*v);
      float skim=smoothstep(.02,.36,v+.07*bright+.08*spine);
      float laces=.26*skim+.38*spine+.25*bright;
      alpha=surface*(.069+.084*skim+opening*laces)*(.92-.13*h);
      fire*=.8+.34*opening;
      alpha=(alpha+aura*.08)*burn.y;
      if(rear<.6){
        float under=(1.-alpha)*rear*opening;
        fire*=mix(1.,1.-.53*shade,under/max(.001,alpha+under));
        alpha+=under;
      }
      // Keep a slight warm reflection over the eyes and nose, feathering
      // into the old veil above the brow and below the chin. No changes
      // to the rear core, the coiled spirit, the flank fire or the trail.
      if(face.w>.5){
        vec2 q=(p*burn.w-face.xy)/max(.25,face.z);
        float edge=smoothstep(.70,1.54,length(q*vec2(8.3,6.65)));
        alpha*=mix(.075,1.,edge);
      }
    #else
      if(rear<.6)discard;
      fire*=1.-.53*shade;
      alpha=rear;
    #endif
    if(alpha<.002)discard;
    gl_FragColor=vec4(fire,alpha);
  }`
function embers(compact:boolean){
  const count=compact?23:48
  const pos=new Float32Array(count*12),seed=new Float32Array(count*8),indices:number[]=[]
  for(let j=0;j<count;j++){
    for(let i=0;i<4;i++){
      pos[(4*j+i)*3]=(i&1)?1:-1
      pos[(4*j+i)*3+1]=(i&2)?1:-1
      seed[2*(4*j+i)]=((j+.5)*.61803398875)%1
      seed[2*(4*j+i)+1]=((j+.25)*.41421356237)%1
    }
    const a=j*4
    indices.push(a,a+1,a+2,a+2,a+1,a+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  g.setAttribute('grain',new T.BufferAttribute(seed,2))
  g.setIndex(indices)
  return g
}
const moteVertex=`
  attribute vec2 grain;
  uniform vec4 burn;
  uniform vec3 wake;
  varying vec2 uvE;
  varying float life;
  void main(){
    uvE=position.xy;
    float t=burn.x;
    float f=fract(grain.x+t*(.44+.38*grain.y));
    float side=grain.x>.5?1.:-1.;
    vec2 trail=((mat3(modelViewMatrix)*wake).xy+vec2(.0,.53))*burn.z;
    float a=(grain.y-.4)*2.55;
    vec2 q=vec2(side*cos(a),sin(a))*(.81+.50*f);
    q.x+=.086*sin(grain.y*72.+f*4.);
    q.y+=.82*f*f;
    q+=trail*f;
    vec2 dir=normalize(vec2(.17*side+.27*cos(19.*grain.x+7.*f),.6+f)+trail);
    float sz=.004+.009*grain.y;
    q+=sz*(vec2(-dir.y,dir.x)*uvE.x+dir*uvE.y*(2.7+.59*burn.z));
    vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
    c.xyz+=vec3(q*burn.w,.04);
    life=burn.y*smoothstep(0.,.14,f)*(1.-smoothstep(.44,.99,f));
    gl_Position=projectionMatrix*c;
  }`
const moteFragment=`
  varying vec2 uvE;
  varying float life;
  void main(){
    float u=1.-smoothstep(.0,1.,dot(uvE,uvE));
    gl_FragColor=vec4(mix(vec3(1.8,.16,.013),vec3(3.1,1.16,.14),u),u*life);
  }`

export function makeCloudFire(parent:T.Object3D,reduced:boolean,compact:boolean){
  const root=new T.Group()
  root.name='赤焰 · 云中来'
  root.visible=false
  parent.add(root)
  const plane=new T.PlaneGeometry(2,2),sparks=embers(compact),current=currents(compact)
  const burn=new T.Vector4(),wake=new T.Vector3()
  const portrait=new T.Vector4(0,0,0,0),focus=new T.Vector3()
  const uniforms={burn:{value:burn},wake:{value:wake},noiseMap:{value:current},portrait:{value:portrait}}
  function layer(name:string,order:number,geometry:T.BufferGeometry,vertexShader:string,
    fragmentShader:string,defines:Record<string,number|string>){
    const material=new T.ShaderMaterial({
      uniforms,defines,vertexShader,fragmentShader,
      transparent:true,depthWrite:false,depthTest:true,toneMapped:false,side:T.DoubleSide
    })
    material.forceSinglePass=true
    const mesh=new T.Mesh(geometry,material)
    mesh.frustumCulled=false
    mesh.name=name;mesh.renderOrder=order
    root.add(mesh)
    return material
  }
  const quality:Record<string,number>=compact?{LOW:1}:{}
  const rear=layer('赤焰 · 火心',6,plane,sheetVertex,sheetFragment,{...quality,OFFSET:'(-.42)'})
  rear.depthWrite=true
  const veil=layer('赤焰 · 透影',7,plane,sheetVertex,sheetFragment,{...quality,VEIL:1,OFFSET:'.36'})
  const glints=layer('赤焰 · 星火',8,sparks,moteVertex,moteFragment,{})
  const clamp=(n:number)=>Math.max(0,Math.min(1,n))
  let dead=false
  return {
    update(point:T.Vector3,ignition:number,fall:number,clock:number,head?:T.Object3D){
      if(dead)return
      root.visible=Number.isFinite(ignition)&&ignition>.001&&Number.isFinite(fall)&&
        Number.isFinite(clock)&&Number.isFinite(point.x)&&Number.isFinite(point.y)&&Number.isFinite(point.z)
      if(!root.visible)return
      root.position.copy(point)
      root.position.y+=.894
      if(head){
        head.localToWorld(focus.set(0,.021,.094))
        portrait.set(focus.x,focus.y,focus.z,1)
      }else portrait.w=0
      const k=clamp(ignition),f=clamp(fall),speed=f>0&&f<1?Math.sin(f*Math.PI):0
      // Oppose the analytic tangent of the landing arc. A seek or replay
      // therefore never drags a streak from a previous camera position.
      wake.set(2.06+1.46*Math.PI*Math.cos(f*Math.PI),8.64,-9.23).normalize()
      burn.set(reduced?.74:clock,reduced?.91*k:k,(reduced?.96:2.08)*speed,(1.45+.082*speed)*k)
    },
    dispose(){
      if(dead)return
      dead=true;root.visible=false;root.removeFromParent();root.clear()
      plane.dispose();sparks.dispose();current.dispose()
      rear.dispose();veil.dispose();glints.dispose()
    }
  }
}
