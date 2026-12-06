export const WEST_FIELD = Object.freeze({minX:-1181,maxX:-11,minZ:-880,maxZ:880,originalArea:117*176});

// Z increases toward the southern edge of the current world. Keep the new
// region exactly the same width and depth as the established western bank.
const width = WEST_FIELD.maxX - WEST_FIELD.minX;
const depth = WEST_FIELD.maxZ - WEST_FIELD.minZ;
export const SOUTH_RAVINE = Object.freeze({
  minX: WEST_FIELD.minX, maxX: WEST_FIELD.maxX,
  minZ: WEST_FIELD.maxZ, maxZ: WEST_FIELD.maxZ + 36,
  depth: 55,
});
export const SOUTH_MOUNTAIN = Object.freeze({
  minX: WEST_FIELD.minX, maxX: WEST_FIELD.maxX,
  minZ: SOUTH_RAVINE.maxZ, maxZ: SOUTH_RAVINE.maxZ + depth,
  width, depth,
});
export const SOUTH_BRIDGE = Object.freeze({
  x: -550, minZ: SOUTH_RAVINE.minZ, maxZ: SOUTH_RAVINE.maxZ,
  centerZ: (SOUTH_RAVINE.minZ + SOUTH_RAVINE.maxZ)/2,
  walkHalfWidth: 3.5,
});
export function inSouthMountain(x,z) {
  return x>=SOUTH_MOUNTAIN.minX && x<=SOUTH_MOUNTAIN.maxX &&
    z>=SOUTH_MOUNTAIN.minZ && z<=SOUTH_MOUNTAIN.maxZ;
}
export function onSouthBridge(x,z) {
  return Math.abs(x-SOUTH_BRIDGE.x)<=SOUTH_BRIDGE.walkHalfWidth &&
    z>=SOUTH_BRIDGE.minZ && z<=SOUTH_BRIDGE.maxZ;
}
