import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from '../../unity_preview/lib/three.module.js';
import { createCombatPlan, combatHeight, BUSH_CARDS_PER_CLUMP } from '../../unity_preview/world-landscape.js';
import { buildWestBankNature, WEST_TREE_FOLIAGE_CARDS } from '../../unity_preview/west-bank.js';
import { WEST_FIELD, WEST_SPAWN, VILLAGE_GATE, routeDistance, OPEN_WORLD_ROUTES } from '../../unity_preview/open-world-first.js';

const plan=createCombatPlan('open_world');
assert.deepEqual(plan,createCombatPlan('open_world'),'west additions are deterministic');
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
// Existing tree, rock, east bank, road and slime layouts are deliberately stable.
for(const [key, hash] of Object.entries({
 trees:'3c92b9e1c817fa67591bd4805798d7992f58d2911f158b016d248445e2e46c79',
 rocks:'718b48627e132d56d7b93470be88a2eb808a3b5b3e0030e6c912583a2a41e7ed',
 bushes:'7e075c6e6b757f44d00466a4e7528dea58bc042643b8ebfcaab068340ed1b067',
 walls:'f283234d919f112cdd4331c6b2bc78e083c4aa9afcf8bb1f4dd18a2d1005930d',
 routes:'b61bdfc2ba644f4cf573ce52a402220c5b249c198c9c2d41416d848e48075710',
 slimes:'3aea8be4aa2fc0de6ec5ff3b8418cd5fe110f1b56ce87f5dd1df7fada9f2fc5b'
})) assert.equal(digest(plan[key]),hash,`${key} retained`);
assert.deepEqual(plan.routes,OPEN_WORLD_ROUTES);
assert.equal(plan.plots.length,0,'no homes outside the village');
assert(plan.westWalls.length>40 && plan.westWalls.length<250);
assert(plan.westBushes.length>3000 && plan.westBushes.length===plan.westBaseBushCount*2);
assert.equal(BUSH_CARDS_PER_CLUMP,50);
for(const [list,roadGap,slimeGap] of [[plan.westWalls,27,20],[plan.westBushes,14,10]]) for(const p of list) {
 assert(p.x>WEST_FIELD.minX+12 && p.x< -30 && Math.abs(p.z)<WEST_FIELD.maxZ-20);
 assert(routeDistance(p.x,p.z)>roadGap-1e-7,'roads and bridge approaches stay clear');
 assert(Math.hypot(p.x-VILLAGE_GATE.x,p.z-VILLAGE_GATE.z)>48,'gate approach stays open');
 assert(Math.hypot(p.x-WEST_SPAWN.x,p.z-WEST_SPAWN.z)>40,'spawn stays open');
 assert(plan.slimes.every(s=>Math.hypot(p.x-s.x,p.z-s.z)>slimeGap),'slime spawn stays clear');
 assert.equal(p.y,combatHeight('open_world',1,p.x,p.z));
}
assert(plan.westWalls.some(p=>p.x> -160) && plan.westWalls.some(p=>p.x< -1000));
assert(plan.westBushes.some(p=>p.x> -160) && plan.westBushes.some(p=>p.x< -1000));

// Exercise the actual generated geometries and tile batching without WebGL.
const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},
 beginPath(){},moveTo(){},quadraticCurveTo(){},lineTo(){},stroke(){},fill(){},save(){},restore(){},translate(){},rotate(){}};
globalThis.document={createElement:tag=>{assert.equal(tag,'canvas');return {width:0,height:0,getContext:()=>ctx};}};
const batches=[];
function batch(geometry,material,items,y,scaleY,cast) {
 const mesh=new THREE.InstancedMesh(geometry,material,items.length);
 batches.push({mesh,geometry,material,items,cast});
 return mesh;
}
buildWestBankNature(THREE,plan.trees.filter(p=>p.x< -7).slice(0,20),plan.rocks.filter(p=>p.x< -7).slice(0,20),batch);
assert(batches.length>=3,'trunks, foliage, rocks exist in spatial batches');
const canopy=batches.find(b=>b.material.alphaTest>.3);
assert(canopy && canopy.geometry.attributes.position.count===WEST_TREE_FOLIAGE_CARDS*4 && WEST_TREE_FOLIAGE_CARDS===64,'twice the previous 32 foliage cards per tree');
assert(canopy.material.map && canopy.mesh.instanceColor,'leaf texture and individual variation');
const bark=batches.find(b=>b.material.bumpMap && b.geometry.attributes.position.count>100);
assert(bark && bark.mesh.instanceColor,'branched, textured and varied trunks');
const trunkVertices=bark.geometry.attributes.position;
let baseCount=0, farthestBase=0;
for(let i=0;i<trunkVertices.count;i++) if(trunkVertices.getY(i)>=-.01 && trunkVertices.getY(i)<.2) {
 baseCount++; farthestBase=Math.max(farthestBase,Math.hypot(trunkVertices.getX(i),trunkVertices.getZ(i)));
}
assert(baseCount>0 && farthestBase<.65,'trunk base is flared in one piece, with no long protruding root spikes');
assert(batches.every(b=>b.mesh.isInstancedMesh && b.items.length<=20),'nature uses batched instances');
assert(batches.some(b=>b.mesh.instanceMatrix.version>0),'instance transforms update');
console.log(`West bank design, safe routes, offline nature and culling batches: PASS (${plan.westWalls.length} rocks, ${plan.westBushes.length} bush clumps)`);
