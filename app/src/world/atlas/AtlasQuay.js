// One opaque, locally culled mesh for the four Jiayuan landings.
// Boards follow the walk profile. The handrails, piles and hemp ties are
// static details, not a separate transport system or a second water plane.
import {ATLAS_PIERS, ATLAS_WATER_LEVEL, atlasPierHeight, atlasGroundHeight} from './AtlasCore.js';
import {YUE_MOORINGS} from './AtlasCanal.js';
import {configureAtlasDeck} from './AtlasMaterials.js';

export function addAtlasQuays(T,parent,low,obstruct,lantern){
  const positions=[],colors=[],uv=[],tones=new Map();
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const up=V(0,1,0),east=V(1,0,0);
  const oak=0x936f52,cut=0x604736,pile=0x533b2e,shadow=0x44332a;
  const cord=0xb0925e,tar=0x70553b,rim=0xb99871;
  function vertex(q,k,plank){
    if(!tones.has(k))tones.set(k,new T.Color(k));
    const t=tones.get(k);
    positions.push(q.x,q.y,q.z);colors.push(t.r,t.g,t.b);
    // Keep the existing plank shader's anti-aliased seams aligned with
    // the much shorter lateral footboards on the incline.
    if(plank)uv.push((q.x-plank.x)*.7/plank.step+plank.index*14,q.z-plank.z);
    else uv.push(q.x*.32+q.y*.08,q.z*.5+q.y*.3);
  }
  const tri=(a,b,c,k,p)=>{vertex(a,k,p);vertex(b,k,p);vertex(c,k,p);};
  const quad=(a,b,c,d,k,p)=>{tri(a,b,c,k,p);tri(a,c,d,k,p);};
  function spar(a,b,r,k,n=4,cap=false){
    const axis=b.clone().sub(a).normalize();
    const u=axis.clone().cross(Math.abs(axis.y)>.9?east:up).normalize().multiplyScalar(r);
    const v=axis.clone().cross(u);
    const shell=[];
    for(let i=0;i<n;i++){
      const t=(i+.5)*Math.PI*2/n;
      const delta=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));
      shell.push([a.clone().add(delta),b.clone().add(delta)]);
    }
    for(let i=0;i<n;i++){
      const [c,d]=shell[i],[e,f]=shell[(i+1)%n];
      quad(c,e,f,d,k);
      if(cap)tri(b,d,f,k);
    }
  }
  function rope(a,b,sag,k=cord){
    const n=low?3:6;
    let last=a;
    for(let j=1;j<=n;j++){
      const u=j/n,q=a.clone().lerp(b,u);
      q.y-=sag*4*u*(1-u);
      spar(last,q,.030,k,low?3:4);last=q;
    }
  }
  function rail(p,a,b){
    rope(a,b,.115);
    if(!low)rope(a.clone().addScaledVector(up,-.33),b.clone().addScaledVector(up,-.33),.078,tar);
    // A single box reaching the highest post would be an invisible
    // two-storey wall at the low end of a sloping rope. Fit each segment
    // to the middle of its deck interval, splitting only steep spans.
    const n=Math.max(1,Math.ceil(Math.abs(a.y-b.y)/.62));
    for(let i=0;i<n;i++){
      const c=a.clone().lerp(b,(i+.5)/n);
      obstruct(c.x,c.z,Math.abs(a.x-b.x)/n+.14,Math.abs(a.z-b.z)/n+.14,
        Math.min(atlasGroundHeight(a.x,a.z),atlasGroundHeight(b.x,b.z))-.2,
        atlasPierHeight(p,c.x,c.z)+.84);
    }
  }
  const lower=a=>a.clone().addScaledVector(up,-.145);
  for(const p of ATLAS_PIERS){
    let a=V(p.x,p.near[0],p.z-p.half),b=V(p.x,p.far[0],p.z+p.half);
    quad(a,lower(a),lower(b),b,cut);
    for(let i=1;i<p.near.length;i++){
      const c=V(p.x+p.step*i,p.near[i],p.z-p.half),d=V(c.x,p.far[i],p.z+p.half);
      quad(a,b,d,c,oak,p);
      quad(a,c,lower(c),lower(a),cut);quad(b,lower(b),lower(d),d,cut);
      quad(lower(a),lower(c),lower(d),lower(b),shadow);
      if(!low&&i%3===0&&i<36&&c.y-a.y>.11){
        // Inset grip strips on the steep portion of the wooden gangway.
        const e=c.clone().lerp(a,.16),f=d.clone().lerp(b,.16);
        e.z+=.16;f.z-=.16;spar(e,f,.024,rim);
      }
      a=c;b=d;
    }
    quad(a,b,lower(b),lower(a),cut);
    const ends=[];
    for(const side of [-1,1]){
      let last=null;
      for(const off of [.14,2.54,4.94,7.34]){
        const x=p.x+off,z=p.z+side*(p.half-.085),h=atlasPierHeight(p,x,z);
        const base=Math.max(ATLAS_WATER_LEVEL-.33,atlasGroundHeight(x,z)-.24);
        const q=V(x,h+.77,z);
        spar(V(x,base,z),V(x,h+.94,z),.118,pile,low?4:7,true);
        spar(V(x,h+.712,z),V(x,h+.812,z),.135,cord,low?4:7,true);
        if(!low)spar(V(x,h+.64,z),V(x,h+.677,z),.126,tar,7,true);
        if(last)rail(p,last,q);else ends.push(q);
        last=q;
      }
    }
    rail(p,ends[0],ends[1]);
    const boat=YUE_MOORINGS[p.index];
    rope(ends[1],V(boat.x,ATLAS_WATER_LEVEL+.32,boat.z),.18,tar);
    const light=ends[p.index%2];
    lantern(light.x,light.y+.37,light.z);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('qyAtlasDeck',new T.Float32BufferAttribute(uv,2));
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,
    side:T.DoubleSide,emissive:0x39291b,emissiveIntensity:.12});
  configureAtlasDeck(material);
  const mesh=new T.Mesh(geometry,material);
  mesh.name='嘉元码头 · 临水木栈桥';mesh.receiveShadow=true;parent.add(mesh);
  return mesh;
}
