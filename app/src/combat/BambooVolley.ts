import {BufferAttribute,BufferGeometry,DynamicDrawUsage,InstancedBufferAttribute} from 'three'

// A cut-paper silhouette with bevels, a raised spine, and swept leaf quillons.
// Same local grip and tip as the other instanced swords.
// Sub-parts stay on one indexed mesh; no extra draw per blade or alpha card.
export function bambooBlade(){
  const v:number[]=[],uv:number[]=[],faces:number[]=[]
  function course(y:number,w:number,d:number,first=false){
    const start=v.length/3
    for(let i=0;i<8;i++){
      const x=Math.cos(i*Math.PI/4),z=Math.sin(i*Math.PI/4)
      v.push(x*w,y,z*d)
      uv.push(x,y)
      if(first)continue
      const a=start+i,b=start+(i+1)%8
      faces.push(a-8,b-8,a,a,b-8,b)
    }
  }
  course(-.40,0,0,true)
  course(-.359,.023,.018)
  course(-.318,.041,.024)
  course(-.292,.035,.018)
  course(-.272,.022,.017)
  course(-.086,.021,.018)
  course(-.059,.033,.021)
  course(-.022,.051,.031)
  course(.015,.081,.042)
  course(.056,.064,.034)
  course(.090,.045,.027)
  course(.147,.052,.026)
  course(.243,.063,.029)
  course(.641,.057,.027)
  course(1.029,.043,.023)
  course(1.214,.029,.014)
  course(1.416,0,0)
  // Two swept leaves, each with an inset and a split tip. UV.x past
  // unity tags the curved guard so a brass edge is independent of length.
  for(const s of [-1,1])for(const side of [-1,1]){
    const a=v.length/3
    for(const [x,y,d,inlay] of [[.018,-.059,.017,0],[.022,.056,.021,0],
      [.076,.031,.032,1],[.103,.080,.016,.28],[.168,.202,.001,0],
      [.141,.048,.013,.51],[.189,.071,.001,0],[.134,.006,.009,.04],
      [.085,-.014,.014,.18],[.048,-.052,.006,0]]){
      v.push(x*s,y,d*side);uv.push(s*(1.2+inlay),y)
    }
    for(const [b,c] of [[0,1],[1,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,9],[9,0]])faces.push(a+2,a+b,a+c)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(new Float32Array(v),3))
  g.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2))
  g.setAttribute('arrayAlloy',new InstancedBufferAttribute(new Float32Array(72),1).setUsage(DynamicDrawUsage))
  g.setIndex(faces)
  return g
}
