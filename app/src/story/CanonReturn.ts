import { Vector3 } from 'three';
import type { Player } from '../types';
import type { WorldBuilder } from '../world/WorldBuilder';
import { canonOrder, parseCanon, type CanonState } from './CanonRules';

/** Separate from the main save. A bookmark cannot set a chapter or grant gear. */
export const returnKey = 'qingyuan-canon-return-1';
const wharfReturnKey=returnKey+'-wharf';
const slot=(world:Floor,at:CanonState)=>world.inner?returnKey+'-inner':world.dock&&at.beat>=66?wharfReturnKey:returnKey;
export const gardenWays=['未记','池桥','西侧月洞门','沿岸凉亭'] as const;
export type GardenWay=typeof gardenWays[number];
export type Contact = [side: number, index: number, x: number, y: number, z: number];
type Floor = Pick<WorldBuilder, 'ground' | 'colliders' | 'worldEdge'> & Partial<Pick<WorldBuilder,'dock'|'ward'|'inner'|'surface'>>;

export function safeFooting(world: Floor, at: unknown): Vector3 | null {
  if (!Array.isArray(at) || at.length !== 3 || !at.every(Number.isFinite)) return null;
  const [x, y, z] = at, limit = world.worldEdge - 7;
  if (Math.abs(x) > limit || Math.abs(z) > limit || y < -54 || y > 255) return null;
  // Respect the floor the player was standing on, not an arch or roof above.
  const floor = world.ground(x, z, y + .16);
  if (!Number.isFinite(floor) || Math.abs(floor - y) > .17) return null;
  for (const {box: b} of world.colliders) {
    // A .195m stair can graze the capsule's margin without containing its
    // feet. Keep the current tread; an actual wall still rejects the mark.
    const beside=x<b.min.x||x>b.max.x||z<b.min.z||z>b.max.z;
    if((world.ward||world.inner)&&beside&&b.max.y<=floor+.20)continue;
    if (x + .35 > b.min.x && x - .35 < b.max.x && z + .35 > b.min.z && z - .35 < b.max.z &&
        floor + 1.73 > b.min.y && floor < b.max.y - .04) return null;
  }
  return new Vector3(x, floor, z);
}

function stamp(state: CanonState) {
  return JSON.stringify([canonOrder[state.beat] ?? 'end', state.beat, state.practice, state.route]);
}

export function readReturn(world: Floor, state: CanonState) {
  try {
    if(state.beat>=102&&state.beat<=104&&!world.inner)return null;
    if((state.beat>=105&&state.beat<=111||state.beat===114)&&!world.ward)return null;
    if(state.beat>=112&&state.beat<=113&&!world.inner)return null;
    const raw = localStorage.getItem(slot(world,state));
    if (!raw || raw.length > 2048) return null;
    const mark = JSON.parse(raw);
    const oldGardenEnd=!!world.inner&&(state.beat===74&&!state.audience||state.beat===75||state.beat===76||state.beat===77||state.beat===78||state.beat===79||state.beat===80||state.beat===81||state.beat===82||state.beat===83||state.beat===84||state.beat===85||state.beat===86||state.beat===99||state.beat===102||state.beat===104||state.beat===112||state.beat===113)&&mark?.for===JSON.stringify(['end',state.beat,state.practice,state.route]);
    const oldEnding=oldGardenEnd||(!!world.dock&&state.beat===64||!!world.ward&&(state.beat===67||state.beat===70||state.beat===87||state.beat===88||state.beat===89||state.beat===90||state.beat===91||state.beat===92||state.beat===93||state.beat===94||state.beat===97||state.beat===107||state.beat===108||state.beat===109||state.beat===110))&&mark?.for===JSON.stringify(['end',state.beat,state.practice,state.route]);
    if (mark?.version !== 1 || (mark.for !== stamp(state)&&!oldEnding) || !Array.isArray(mark.contacts) ||
        mark.contacts.length > 5 || (state.beat !== 41 && mark.contacts.length > 0)) return null;
    const point = safeFooting(world, mark.at);
    if(point&&(world.dock||world.ward||world.inner)&&world.surface?.(point.x,point.z)==='water')return null;
    const port=mark.port===undefined?0:mark.port;
    if(!Number.isSafeInteger(port)||port<0||port>2||(!world.dock&&port!==0))return null;
    const lane=mark.lane===undefined?0:mark.lane;
    if(!Number.isSafeInteger(lane)||lane<0||lane>3||(lane!==0&&(!world.dock||state.beat!==61||port!==2)))return null;
    const garden=mark.garden===undefined?'未记':mark.garden;
    if(!gardenWays.includes(garden)||(garden!=='未记'&&(!world.inner||state.beat<72)))return null;
    return point ? {point, contacts: mark.contacts as unknown[],port,lane,garden:garden as GardenWay} : null;
  } catch { return null; }
}

export function writeReturn(world: Floor, storyKey: string, state: CanonState, p: Player, contacts: readonly Contact[],port=0,lane=0,garden:GardenWay='未记') {
  if (p.mode !== 'ground') return;
  if((world.ward||world.dock||world.inner)&&world.surface?.(p.position.x,p.position.z)==='water')return;
  const at = safeFooting(world, p.position.toArray());
  if (!at) return;
  try {
    // Do not overwrite a different chapter after an older tab loses focus.
    const current = JSON.parse(localStorage.getItem(storyKey) || 'null');
    if ((current?.beat ?? 0) !== state.beat || stamp(parseCanon(current)) !== stamp(state)) return;
    const data = JSON.stringify({version:1, for:stamp(state), at:at.toArray(), contacts:state.beat === 41 ? contacts : [],...(world.dock?{port,...(state.beat===61&&port===2?{lane}: {})}: {}),...(world.inner&&state.beat>=72?{garden}: {})});
    if (localStorage.getItem(slot(world,state)) !== data) localStorage.setItem(slot(world,state), data);
  } catch { /* Browser storage can be disabled. The current session still works. */ }
}
