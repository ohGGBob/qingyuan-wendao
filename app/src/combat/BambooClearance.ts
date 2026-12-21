import type { Box3, Matrix4, Vector3 } from 'three'

type Columns = ReadonlyMap<number,readonly Box3[]>
type Ground = {terrain?(x:number,z:number):number}
const {max,min,floor} = Math
// Tip and pommel are at y=1.416 and -0.400 in bambooBlade().
// Sphere bounds include the leaf-shaped guard with its nonuniform scale.
const parkedRadius=1.43, airborneRadius=1.83

/** F only. All inputs describe a frame the simulation has already accepted.
 * Uniformly fit the visual instance against nearby faces, including the
 * underside of the lintel and the last positions of a moving door. Does not
 * re-cast rays or edit the shared cover buckets, projectiles or damage.
 *
 * The grip is the pivot while parked. In flight the pivot is the accepted
 * leading point, so even if space runs out the effect never moves the hit. */
export class BambooClearance {
  private columns?:Columns
  private ground?:Ground
  // A bounded direct-mapped cache of terrain vertices. Only the current
  // paint pass may reuse its samples; a new scene or moving floor cannot
  // leak stale heights into the following frame.
  private heightStamp=1
  private readonly vertices=new Float64Array(128*4)
  begin(){this.heightStamp++}
  private vertex(x:number,z:number){
    const key=((Math.imul(x>>2,97)^(z>>2))&127)*4,cell=this.vertices
    if(cell[key]!==this.heightStamp||cell[key+1]!==x||cell[key+2]!==z){
      cell[key]=this.heightStamp
      cell[key+1]=x;cell[key+2]=z
      cell[key+3]=this.ground!.terrain!(x,z)
    }
    return cell[key+3]
  }
  bind(columns:Columns,ground:Ground){
    this.begin()
    this.columns=columns
    this.ground=ground
  }
  // Conservatively reserve the entire upright fan, not just a collection
  // of destinations. In cover, return to the original collision-tested fan.
  fanRoom(o:Vector3){
    const columns=this.columns
    if(!columns)return false
    const x=o.x,y=o.y,z=o.z,r=5.40
    const right=floor((x+r)/16),back=floor((z+r)/16)
    if(columns.size)for(let i=floor((x-r)/16);i<=right;i++)for(let j=floor((z-r)/16);j<=back;j++){
      const bucket=columns.get(i*2048+j)
      if(!bucket)continue
      for(const box of bucket){
        const a=box.min,b=box.max
        if(a.x<=x+r&&b.x>=x-r&&a.z<=z+r&&b.z>=z-r&&a.y<=y+4.86&&b.y>=y-1.56&&!box.isEmpty())return false
      }
    }
    if(this.ground?.terrain){
      const endX=floor((x+r)/4)*4+4,endZ=floor((z+r)/4)*4+4
      for(let i=floor((x-r)/4)*4;i<=endX;i+=4)for(let j=floor((z-r)/4)*4;j<=endZ;j+=4){
        if(!(this.vertex(i,j)<y-.57))return false
      }
    }
    return true
  }
  // Upper bound for the UNIFORM size that stays on the safe side of a
  // plane. Use the actual rotated vertices (not just the forward axis) and
  // a sub-millimetre pad for world→Float32 GPU matrix quantisation.
  private face(gap:number,axis:number,sign:number,rotation:Matrix4,pivot:number,
    points:ArrayLike<number>,riseX=0,riseZ=0){
    const v=rotation.elements
    const x=(sign*v[axis]+riseX*v[0]+riseZ*v[2])*1.56
    const y=sign*v[axis+4]+riseX*v[4]+riseZ*v[6]
    const z=(sign*v[axis+8]+riseX*v[8]+riseZ*v[10])*1.33
    let support=0
    for(let i=0;i<points.length;i+=3){
      support=max(support,x*points[i]+y*(points[i+1]-pivot)+z*points[i+2])
    }
    return support<1e-7 ? Infinity : max(.0001,(gap-.00045)/support)
  }
  fit(o:Vector3,rotation:Matrix4,size:number,flying:boolean,points:ArrayLike<number>){
    const columns=this.columns
    if(!columns||size<.034)return size
    const pivot=flying?1.416:0
    const radius=size*(flying?airborneRadius:parkedRadius)
    const x=o.x,y=o.y,z=o.z
    if(this.ground?.terrain){
      const gap=y-this.ground.terrain(x,z)
      if(gap<=.00045)return .0001
      if(Number.isFinite(gap)){
        // Like CombatCover, use the two 4 m terrain triangles on either
        // side of x+z. A low blade may be above ground at its pivot while
        // the curved guard touches an uphill face. Bound every nearby
        // directional derivative; no ray casts, stepping or geometry edits.
        let sx=Infinity,sz=Infinity
        const endX=floor((x+radius)/4)*4,endZ=floor((z+radius)/4)*4
        const along=x+z,diagonal=radius*1.415
        const threshold=(gap-.00045)**2/(radius*radius)-1
        for(let u=floor((x-radius)/4)*4;u<=endX;u+=4)for(let w=floor((z-radius)/4)*4;w<=endZ;w+=4){
          const right=this.vertex(u+4,w),far=this.vertex(u,w+4)
          if(along-diagonal<=u+w+4){
            const near=this.vertex(u,w)
            const dx=(right-near)*.25,dz=(far-near)*.25
            if(dx!==sx||dz!==sz){
              sx=dx;sz=dz
              if(sx*sx+sz*sz>threshold)size=min(size,this.face(gap,1,-1,rotation,pivot,points,sx,sz))
            }
          }
          if(along+diagonal>=u+w+4){
            const beyond=this.vertex(u+4,w+4)
            const dx=(beyond-far)*.25,dz=(beyond-right)*.25
            if(dx!==sx||dz!==sz){
              sx=dx;sz=dz
              if(sx*sx+sz*sz>threshold)size=min(size,this.face(gap,1,-1,rotation,pivot,points,sx,sz))
            }
          }
        }
      }
    }
    if(!columns.size||size<.034)return size
    // Consult the same 16 m columns as CombatCover, including the adjacent
    // cell if the grip or tip sits at a boundary.
    const right=floor((x+radius)/16),back=floor((z+radius)/16)
    for(let i=floor((x-radius)/16);i<=right;i++)for(let j=floor((z-radius)/16);j<=back;j++){
      const walls=columns.get(i*2048+j)
      if(!walls)continue
      for(const box of walls){
        const a=box.min,b=box.max
        const dx=max(a.x-x,x-b.x), dy=max(a.y-y,y-b.y), dz=max(a.z-z,z-b.z)
        if(max(dx,dy,dz)>=radius||box.isEmpty())continue
        // At a corner it is sufficient to stay outside ANY one face;
        // clamping to the tightest axis would visibly collapse a clear fan.
        let fit=.0001
        if(dx>=0)fit=this.face(dx,0,x<=a.x?1:-1,rotation,pivot,points)
        if(fit<size&&dy>=0)fit=max(fit,this.face(dy,1,y<=a.y?1:-1,rotation,pivot,points))
        if(fit<size&&dz>=0)fit=max(fit,this.face(dz,2,z<=a.z?1:-1,rotation,pivot,points))
        size=min(size,fit)
        if(size<.034)return size
      }
    }
    return size
  }
}
