export type AtlasPoint = readonly [x:number,z:number,y:number];
export interface AtlasPlace {
  readonly id:string; readonly label:string; readonly x:number; readonly y:number; readonly z:number;
  readonly zone:string; readonly kind:string; readonly radius:number; readonly description:string;
  readonly point:AtlasPoint;
}
export interface AtlasRoad {
  readonly id:string; readonly a:string; readonly b:string; readonly width:number;
  readonly bridges:readonly number[]; readonly points:readonly AtlasPoint[];
}
export interface AtlasSegment {
  readonly road:AtlasRoad; readonly a:AtlasPoint; readonly b:AtlasPoint; readonly len:number;
  readonly dx:number; readonly dz:number; readonly start:number; readonly index:number; readonly bridge:boolean;
}
export interface AtlasRoadProjection {
  s:AtlasSegment; t:number; u:number; px:number; pz:number; y:number; distance:number;
}
export const ATLAS_BOUNDS:Readonly<{west:number; east:number; north:number; south:number}>;
export const ATLAS_WATER_LEVEL:number;
export const ATLAS_PLACES:readonly AtlasPlace[];
export const ATLAS_START:AtlasPlace;
export const ATLAS_ROADS:readonly AtlasRoad[];
export interface AtlasPier {
  readonly index:number; readonly x:number; readonly z:number; readonly end:number;
  readonly step:number; readonly half:number;
  readonly near:readonly number[]; readonly far:readonly number[];
}
export const ATLAS_PIERS:readonly AtlasPier[];
export function atlasPierAt(x:number,z:number):AtlasPier|null;
export function atlasPierHeight(p:AtlasPier,x:number,z:number):number;
export const ATLAS_BRIDGES:readonly AtlasSegment[];
export const ATLAS_SOURCES:readonly (readonly [string,string])[];
export function atlasRoadAt(x:number,z:number):AtlasRoadProjection;
export function atlasCanalX(z:number):number;
export function atlasCanalWidth(z:number):number;
export function atlasBridgeAt(x:number,z:number):AtlasRoadProjection|null;
export function atlasGroundHeight(x:number,z:number):number;
export function atlasWalkHeight(x:number,z:number):number;
export function atlasIsWater(x:number,z:number):boolean;
export function atlasNearestPlace(x:number,z:number):{place:AtlasPlace;distance:number};
export function atlasArrivingPlace(x:number,z:number):AtlasPlace|null;
export function atlasInside(x:number,z:number,margin?:number):boolean;
export function atlasDryApproach(a:readonly number[],b:readonly number[],distance:number):boolean;
export function atlasRouteFrom(x:number,z:number,targetId:string):{cost:number;points:readonly AtlasPoint[];pierExit?:boolean}|null;
export function atlasMapXY(x:number,z:number,width:number,height:number,pad?:number):[number,number];
