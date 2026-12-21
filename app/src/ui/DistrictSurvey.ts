import type { JiayuanDock } from '../world/JiaYuanDock';
import type { WardInterior } from '../world/harbor/WardInterior';
import type { MoWard } from '../world/harbor/MoWard';
import type { Collider } from '../types';
type DistrictSource={
  readonly dock?:JiayuanDock;
  readonly ward?:MoWard;
  readonly inner?:WardInterior;
  readonly colliders?:readonly Collider[];
  surface?(x:number,z:number):'grass'|'stone'|'water';
};
type Way=[number,number];

export class DistrictSurvey {
  readonly sheet=document.createElement('canvas');
  readonly streets:Way[][];
  readonly range:number;
  readonly name:string;
  readonly cx:number;
  readonly cz:number;
  readonly half:number;
  private readonly bounds:readonly [number,number,number,number];

  constructor(source:DistrictSource){
    const ward=source.ward,dock=source.dock,inner=source.inner;
    this.name=inner?'嘉元城 · 墨府夜园':ward?'嘉元城 · 南陵街':'嘉元城 · 旧河埠';
    this.bounds=inner?[-19.5,20.9,-45.8,5.7]:ward?[-31,25,-65,9]:[-18,26,-35,13];
    const [a,b,u,v]=this.bounds;
    this.cx=(a+b)/2;this.cz=(u+v)/2;
    // Radius includes the corner of the rectangular district, not just its side.
    this.range=Math.hypot((b-a)/2,(v-u)/2)+5;
    this.half=inner?17:ward?24:18;
    this.streets=inner?Object.values(inner.routes).map(nodes=>nodes.map(m=>[m.x,m.z])):ward?['avenue','backWay','window','upper'].map(k=>
      ward.routes[k as keyof MoWard['routes']].map(m=>[m.x,m.z])):
      dock?[[dock.markers.bow,dock.markers.landing,dock.markers.turn,dock.markers.shore,dock.markers.lane].map(m=>[m.x,m.z]),
      [dock.markers.shore,dock.markers.cityView].map(m=>[m.x,m.z])]:[];
    this.sheet.width=284;this.sheet.height=332;
    const c=this.sheet.getContext('2d')!;
    const {width:w,height:h}=this.sheet,im=c.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=a+(i+.5)*(b-a)/w,z=u+(j+.5)*(v-u)/h,id=(j*w+i)*4;
      const surface=source.surface?.(x,z),water=surface==='water',field=surface==='grass';
      const m=(Math.imul(i+39,2053)^Math.imul(j+84,7129))&7;
      const rip=water?Math.sin(i*.16+j*.08)*4:0;
      im.data[id]=water?31+rip+m:field?72+m:120+m;
      im.data[id+1]=water?73+rip+m:field?98+m:111+m;
      im.data[id+2]=water?91+rip+m:field?70+m:93+m;
      im.data[id+3]=255;
    }
    c.putImageData(im,0,0);
    c.save();
    c.scale(w/(b-a),h/(v-u));c.translate(-a,-u);
    c.fillStyle='#30444a';c.strokeStyle='#101c24';c.lineWidth=.14;
    for(const {box} of source.colliders??[]){
      const x=box.min.x,y=box.min.z,dx=box.max.x-x,dz=box.max.z-y,hh=box.max.y-box.min.y;
      if(box.min.y>.84||hh<1.22||dx<.54||dz<.45)continue;
      c.fillRect(x,y,dx,dz);c.strokeRect(x,y,dx,dz);
    }
    c.restore();
  }

  draw(c:CanvasRenderingContext2D,x0:number,z0:number,scale:number){
    const [a,b,u,v]=this.bounds;
    c.drawImage(this.sheet,x0+a*scale,z0+u*scale,(b-a)*scale,(v-u)*scale);
  }
}
