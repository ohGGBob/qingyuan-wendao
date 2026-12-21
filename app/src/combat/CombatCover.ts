import type { Box3, Vector3 } from 'three'

type Obstacle={box:Box3}
type Ground={terrain?(x:number,z:number):number}
const cell=(n:number)=>Math.floor(n/16)

/** The same number of boxes does not mean the same doors are closed.
 * One lazy pass per active simulation tick. Buckets hold live references:
 * changes inside a horizontal cell only invalidate the sword supports. */
export class CombatCover {
  readonly columns=new Map<number,Box3[]>()
  private readonly previous:Box3[]=[]
  private bounds=new Float64Array(0)
  private stamp=NaN
  revision=0
  invalidate(){this.stamp=NaN}
  refresh(obstacles:readonly Obstacle[],tick:number){
    const n=obstacles.length,old=this.previous
    if(this.stamp===tick&&old.length===n)return
    this.stamp=tick
    let rebuild=old.length!==n,changed=rebuild
    if(this.bounds.length<6*n)this.bounds=new Float64Array(6*n)
    const b=this.bounds
    for(let i=0,j=0;i<n;i++,j+=6){
      const box=obstacles[i].box,l=box.min,h=box.max
      if(old[i]===box&&l.x===b[j]&&l.y===b[j+1]&&l.z===b[j+2]&&h.x===b[j+3]&&h.y===b[j+4]&&h.z===b[j+5])continue
      changed=true
      if(!rebuild){
        const wasEmpty=b[j+3]<b[j]||b[j+4]<b[j+1]||b[j+5]<b[j+2]
        rebuild=box!==old[i]||box.isEmpty()!==wasEmpty||cell(l.x)!==cell(b[j])||cell(l.z)!==cell(b[j+2])||
          cell(h.x)!==cell(b[j+3])||cell(h.z)!==cell(b[j+5])
      }
      old[i]=box
      b[j]=l.x;b[j+1]=l.y;b[j+2]=l.z;b[j+3]=h.x;b[j+4]=h.y;b[j+5]=h.z
    }
    if(!changed)return
    this.revision++
    if(!rebuild)return
    old.length=n;this.columns.clear()
    for(const box of old){
      if(box.isEmpty())continue
      const maxX=cell(box.max.x),maxZ=cell(box.max.z)
      for(let x=cell(box.min.x);x<=maxX;x++)for(let z=cell(box.min.z);z<=maxZ;z++){
        const key=x*2048+z
        let bucket=this.columns.get(key)
        if(!bucket){bucket=[];this.columns.set(key,bucket)}
        bucket.push(box)
      }
    }
  }
}

// WorldBuilder's mountain heightfield uses 4m triangles at x, z and x+z
// grid crossings. Inside each triangle the altitude difference to this
// segment is linear. Test every interior boundary, not a fixed time step
// or a sample every two metres, which can skip a crest by centimetres.
const pitch=4
function crossed(ground:Ground,a:Vector3,b:Vector3,start:number,end:number){
  if(start===end)return false
  const limit=Math.max(start,end)
  for(let edge=(Math.floor(Math.min(start,end)/pitch)+1)*pitch;edge<limit;edge+=pitch){
    const u=(edge-start)/(end-start)
    const y=ground.terrain!(a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u)
    if(y>a.y+(b.y-a.y)*u)return true
  }
  return false
}
export function mountainBlocks(ground:Ground,a:Vector3,b:Vector3){
  if(!ground.terrain)return false
  if(!Number.isFinite(a.x+a.y+a.z+b.x+b.y+b.z))return true
  return b.y<ground.terrain(b.x,b.z)||crossed(ground,a,b,a.x,b.x)||crossed(ground,a,b,a.z,b.z)||
    crossed(ground,a,b,a.x+a.z,b.x+b.z)
}
