import {REGION_IDS} from './five-regions.mjs';

// Side areas extend runtime travel without changing the canonical five-region world.
export const SIDE_REGION_IDS=Object.freeze(['harbor']);
export const RUNTIME_REGION_IDS=Object.freeze([...REGION_IDS,...SIDE_REGION_IDS]);
export const isRuntimeRegion=id=>RUNTIME_REGION_IDS.includes(id);
