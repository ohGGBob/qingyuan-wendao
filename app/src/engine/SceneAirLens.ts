import type * as T from 'three';

// An authored optional camera can reuse the existing depth-aware air pass.
// The ordinary/survey cameras carry no lens, and do not gain a pass or target.
export const sceneAirLens=Symbol('private authored camera air lens');
export type AirCamera=T.PerspectiveCamera & {[sceneAirLens]?:(base:T.ShaderMaterial,view:T.PerspectiveCamera)=>T.ShaderMaterial};
