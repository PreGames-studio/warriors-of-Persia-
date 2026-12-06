import assert from 'node:assert/strict';
import * as Three from '../../unity_preview/lib/three.module.js';
import {buildWestMountain,planMountainLandmarks,planMountainPlants} from '../../unity_preview/west-mountain.js';
import {MOUNTAIN_GEOMETRY} from '../../unity_preview/mountain-geometry.js';
import {createCombatPlan,combatHeight} from '../../unity_preview/world-landscape.js';
import {routeDistance} from '../../unity_preview/open-world-first.js';
class TextureLoader {load(path){const t=new Three.Texture();t.userData.path=path;return t;}}
const THREE={...Three,TextureLoader};
const plan=createCombatPlan('open_world');const landmarks=planMountainLandmarks({...plan,height:(x,z)=>combatHeight('open_world',1,x,z)});
assert(landmarks.bridge,'bridge location found outside protected spaces');
assert(routeDistance(landmarks.bridge.x,landmarks.bridge.z)>14);
assert(plan.slimes.every(p=>Math.hypot(p.x-landmarks.bridge.x,p.z-landmarks.bridge.z)>26));
assert.equal(landmarks.mountains.length,4);
const plants=planMountainPlants(plan,(x,z)=>combatHeight('open_world',1,x,z));
for(const [kind,list] of Object.entries(plants)) for(const p of list){assert(routeDistance(p.x,p.z)>(kind==='bush'?14-1e-7:15));assert(plan.slimes.every(s=>Math.hypot(s.x-p.x,s.z-p.z)>(kind==='bush'?10-1e-7:12)));}
assert(plants.flower.length>100 && plants.flowers.length>100 && plants.grass.length>100);
const trees=plan.trees.filter(p=>p.x<0).slice(0,20),rocks=plan.rocks.filter(p=>p.x<0).slice(0,20), bushes=plan.westBushes.slice(0,45),calls=[];
buildWestMountain(THREE,trees,rocks,(geometry,material,items,y,sy,cast)=>{calls.push({geometry,material,items,y,sy,cast})},{plants:{bush:plants.bush.slice(0,45),flower:plants.flower.slice(0,45),flowers:plants.flowers.slice(0,45),grass:plants.grass.slice(0,45)},landmarks});
for(const name of ['Tree','Rock','Rock02','Bush','Flower','Mountain','Pebbles','Bridge']){
 const target=MOUNTAIN_GEOMETRY[name].data.attributes.position.array.length/3;
 assert(calls.some(c=>c.geometry.attributes.position.count===target),`${name} geometry rendered`);
}
assert(calls.some(c=>c.geometry.attributes.position.count===MOUNTAIN_GEOMETRY.Flowers.data.attributes.position.array.length/3*9),'flower patches');
assert(calls.some(c=>c.geometry.attributes.position.count===MOUNTAIN_GEOMETRY.Grass.data.attributes.position.array.length/3*16),'grass patches');
const canopy=calls.find(c=>Array.isArray(c.material));assert.equal(canopy.geometry.groups.length,4);
assert(canopy.geometry.getAttribute('color'),'tree crown has vertex color variation');
assert.equal(canopy.material[0].vertexColors,true);
const originalRock=new Three.BufferGeometryLoader().parse(MOUNTAIN_GEOMETRY.Rock);
const renderedRock=calls.find(c=>c.geometry.attributes.position.count===originalRock.attributes.position.count);
assert.deepEqual(Array.from(renderedRock.geometry.attributes.position.array),Array.from(originalRock.attributes.position.array),'rock geometry stays untouched');
assert.equal(canopy.material[0].alphaTest,.4);
assert(canopy.material[0].map.userData.path.endsWith('/Leaf01_ALB.png'));
assert(canopy.material[0].normalMap.userData.path.endsWith('/Leaf01_NRM.png'));
assert(canopy.material[1].normalMap.userData.path.endsWith('/Trunk01_NRM.png'));
console.log('All Mountain assets, normal maps, safe landmark placement and tile batching: PASS');
