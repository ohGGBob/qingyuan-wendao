import type { Group,Mesh,Scene } from 'three';
export interface AtlasLayer {
  readonly root:Group;
  readonly water:Mesh;
  readonly activeTiles:number;
  readonly obstructions:readonly Readonly<{x0:number;z0:number;x1:number;z1:number;y0:number;y1:number}>[];
  update(x:number,z:number,initial?:boolean,time?:number,night?:number):void;
  dispose():void;
}
export function makeAtlasScenery(three:typeof import('three'),scene:Scene|Group,opts?:{radius?:number;maxTiles?:number;tileSize?:number}):AtlasLayer;
