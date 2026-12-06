import { mergeGeometries } from './lib/BufferGeometryUtils.js';
import { MOUNTAIN_GEOMETRY } from './mountain-geometry.js';
import { routeDistance, VILLAGE_GATE, WEST_SPAWN } from './open-world-first.js';

// All supplemental props stay well away from roads, the gate and slime spawns.
// The original river bridge and the protected village are never replaced.
export function planMountainLandmarks(plan) {
  const trees=plan.trees.filter(p=>p.x<0), rocks=plan.rocks.filter(p=>p.x<0);
  const clear=(x,z,gap)=>routeDistance(x,z)>gap &&
    Math.hypot(x-VILLAGE_GATE.x,z-VILLAGE_GATE.z)>gap+48 &&
    Math.hypot(x-WEST_SPAWN.x,z-WEST_SPAWN.z)>gap+40 &&
    plan.slimes.every(p=>Math.hypot(x-p.x,z-p.z)>gap+12) &&
    [...trees,...rocks].every(p=>Math.hypot(x-p.x,z-p.z)>gap);
  let bridge=null;
  for(let x=-900;x<-200&&!bridge;x+=23) for(let z=-730;z<=730;z+=23) {
    if(clear(x,z,14)){bridge={x,z,y:plan.height(x,z),scale:1,yaw:.4};break;}
  }
  // Mountain silhouettes sit outside the traversable field, not on its roads.
  const mountains=[[-350,-945],[-750,-945],[-350,945],[-750,945]].map(([x,z],i)=>({x,z,y:plan.height(x,z)-5,scale:1+(i%2)*.2,yaw:i*1.3}));
  return {bridge,mountains};
}

export function planMountainPlants(plan, height) {
  const groups={bush:[],flower:[],flowers:[],grass:[]};
  const safe=(x,z)=>x>-1169 && x< -30 && Math.abs(z)<860 && routeDistance(x,z)>24 &&
    Math.hypot(x-VILLAGE_GATE.x,z-VILLAGE_GATE.z)>56 &&
    Math.hypot(x-WEST_SPAWN.x,z-WEST_SPAWN.z)>48 &&
    plan.slimes.every(p=>Math.hypot(x-p.x,z-p.z)>20);
  for(let i=0;i<plan.westBushes.length;i++){
    const p=plan.westBushes[i];
    if(i%3===0)groups.bush.push(p);
    for(const [key,mod,phase,distance] of [['flower',6,0,4],['flowers',6,3,5],['grass',5,2,3]]){
      if(i%mod!==phase)continue;
      const a=p.yaw+i*.071+(key==='flower'?1.1:key==='flowers'?-1.1:2.3);
      const x=p.x+Math.cos(a)*distance,z=p.z+Math.sin(a)*distance;
      if(safe(x,z))groups[key].push({...p,x,z,y:height(x,z)});
    }
  }
  // Meadow carpet throughout the west bank, but not on protected trails.
  // Deterministic spacing and tile batches keep the number of meshes bounded.
  for(let x=-1150;x< -50;x+=24)for(let z=-840;z<=840;z+=24){
    const seed=Math.sin(x*12.9898+z*78.233)*43758.5453;
    const t=seed-Math.floor(seed), seed2=Math.sin(x*41.13-z*17.73)*9137.371;
    const u=seed2-Math.floor(seed2), px=x+(t-.5)*15,pz=z+(u-.5)*15;
    if(!safe(px,pz))continue;
    groups.grass.push({x:px,z:pz,y:height(px,pz),scale:.9+t*.45,yaw:t*Math.PI*2});
  }
  return groups;
}

export function buildWestMountain(THREE, trees, rocks, batch, options={}) {
  const loader = new THREE.BufferGeometryLoader();
  const textureLoader = new THREE.TextureLoader();
  const texture=(name,kind='ALB')=>{
    const map=textureLoader.load(`./assets/mountain/${name}01_${kind}.png`);
    if(kind==='ALB')map.colorSpace=THREE.SRGBColorSpace;
    return map;
  };
  const material=(name,{plant=false,normal=false}={})=>new THREE.MeshStandardMaterial({
    map:texture(name),normalMap:normal?texture(name,'NRM'):null,
    roughness:1,side:plant?THREE.DoubleSide:THREE.FrontSide,alphaTest:plant?.4:0,
  });
  const leaves=material('Leaf',{plant:true,normal:true}),bark=material('Trunk',{normal:true}),
    stone=material('Rock',{normal:true}),bush=material('Bush',{plant:true}),
    flower=material('Flower',{plant:true}),grass=material('Grass',{plant:true}),wood=material('Bridge',{normal:true});
  const geo={};for(const [name,data] of Object.entries(MOUNTAIN_GEOMETRY))geo[name]=loader.parse(data);
  // Organic variation in the existing conifer silhouette; keep trunk vertices
  // unchanged and introduce a subtle crown gradient instead of flat green.
  const treePos=geo.Tree.getAttribute('position'), treeColors=[];
  const foliageGroups=geo.Tree.groups.filter(g=>g.materialIndex===0);
  for(let i=0;i<treePos.count;i++) {
    const foliage=foliageGroups.some(g=>i>=g.start&&i<g.start+g.count);
    let x=treePos.getX(i), y=treePos.getY(i), z=treePos.getZ(i);
    if(foliage){
      const angle=Math.atan2(z,x), wave=1.04+.045*Math.sin(angle*5+y*1.2);
      treePos.setXYZ(i,x*wave,y,z*wave);
    }
    const light=foliage?Math.max(.78,Math.min(1.0,.82+y*.025)) : 1;
    treeColors.push(light,Math.min(1,light*1.03),light*.93);
  }
  treePos.needsUpdate=true;geo.Tree.computeVertexNormals();
  geo.Tree.setAttribute('color',new THREE.Float32BufferAttribute(treeColors,3));
  leaves.vertexColors=true;leaves.normalScale.set(.55,.55);

  // The source demo uses meadow carpets, not isolated single flower cards.
  // Group original meshes into reusable patches: no texture resizing, and one
  // instanced transform per patch rather than one object per blade.
  const patch=(source,count,radius)=>{
    const parts=[];
    for(let i=0;i<count;i++){
      const g=source.clone(),a=i*2.399963,r=radius*Math.sqrt(i/count);
      const scale=.8+(i%5)*.09;
      g.scale(scale,scale,scale);g.rotateY(a*.7);g.translate(Math.cos(a)*r,0,Math.sin(a)*r);
      parts.push(g);
    }
    const combined=mergeGeometries(parts);parts.forEach(g=>g.dispose());return combined;
  };
  geo.GrassPatch=patch(geo.Grass,16,5);
  geo.FlowerPatch=patch(geo.Flowers,9,2.0);
  const violetMap=textureLoader.load('./assets/mountain/Flower01_Violet.png');
  violetMap.colorSpace=THREE.SRGBColorSpace;
  const violet=new THREE.MeshStandardMaterial({map:violetMap,side:THREE.DoubleSide,alphaTest:.4,roughness:1});
  const tiles = items => {
    const grouped = new Map();
    for (const p of items) {
      const key = `${Math.floor(p.x/120)},${Math.floor(p.z/120)}`;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(p);
    }
    return grouped.values();
  };
  const draw=(geometry,mat,items,shadow=true)=>{
    for(const group of tiles(items))batch(geo[geometry],mat,group,0,1,shadow);
  };
  for(const group of tiles(trees)){
    const mesh=batch(geo.Tree,[leaves,bark],group,0,1,true);
    if(mesh && mesh.setColorAt){
      const tint=new THREE.Color();
      group.forEach((p,i)=>{const n=Math.sin(p.x*17.31+p.z*8.71)*4137.91;const v=n-Math.floor(n);tint.setRGB(.91+v*.09,.94+v*.06,.87+v*.11);mesh.setColorAt(i,tint);});
      mesh.instanceColor.needsUpdate=true;
    }
  }
  draw('Rock',stone,rocks.filter((_,i)=>i%2===0));
  draw('Rock02',stone,rocks.filter((_,i)=>i%2===1));
  // Additional imported vegetation supplements (not replaces) existing bush
  // islands. Use deterministic subsets so mobile rendering stays bounded.
  const plants=options.plants||{bush:[],flower:[],flowers:[],grass:[]};
  draw('Bush',bush,plants.bush,false);
  draw('Flower',flower,plants.flower,false);
  draw('FlowerPatch',violet,plants.flowers,false);
  draw('GrassPatch',grass,plants.grass,false);
  draw('Pebbles',stone,rocks.filter((_,i)=>i%3===0));
  if(options.landmarks){
    draw('Mountain',stone,options.landmarks.mountains);
    if(options.landmarks.bridge)draw('Bridge',wood,[options.landmarks.bridge]);
  }
}
