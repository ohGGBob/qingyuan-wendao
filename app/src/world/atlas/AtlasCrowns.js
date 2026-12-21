// Same instances as before. Preserve 28 triangles per evergreen layer;
// halve the 80-triangle broad leaves. The lobes have a cooler underside and
// broken sunlit tips. No leaf textures or per-frame material changes.
export function atlasCrown(T,conifer){
  const n=conifer?7:10,xyz=[],rgb=[],index=[];
  const vertex=(x,y,z,c)=>{
    xyz.push(x,y,z);
    rgb.push(c*(.92+.08*c),c,c*(1.10-.11*c));
    return xyz.length/3-1;
  };
  const lower=[],upper=[];
  // A hooked bough leans out of the trunk. The facing and overall scale
  // vary per instance so the clefts do not line up from tree to tree.
  for(let i=0;i<n;i++){
    const a=i*Math.PI*2/n,j=[1,.74,.91,.68,1.08,.82,.86,.73,.98,.79][i];
    const k=[.11,-.07,.08,-.06,.035,-.07,.019,-.02,.08,-.095][i];
    const r=(conifer?.815:.748)*j;
    lower.push(vertex(r*Math.cos(a)+.047,(conifer?-.188:-.26)+k,
      r*Math.sin(a)*.92,.55+k*.95));
    const s=r*(conifer?.71:.88);
    upper.push(vertex(s*Math.cos(a+.19)+.036,(conifer?.07:.30)+.89*k,
      s*Math.sin(a+.19)*.88+.031,1.09+k*.87));
  }
  const bottom=vertex(0,conifer?-.40:-.57,0,.37);
  const top=vertex(-.061,conifer?.295:.55,.083,1.25);
  for(let i=0;i<n;i++){
    const j=(i+1)%n,a=lower[i],b=lower[j],c=upper[i],d=upper[j];
    index.push(a,b,bottom,a,c,b,b,c,d,c,top,d);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(index);
  g.computeVertexNormals();g.computeBoundingSphere();
  g.name=conifer?'山松 · 斜生树冠':'阔叶 · 层叠树冠';
  return g;
}
