import { mergeGeometries } from './lib/BufferGeometryUtils.js';
import { WEST_FIELD, WEST_SPAWN, VILLAGE_GATE, OPEN_WORLD_ROUTES, routeDistance } from './open-world-first.js';

// Twice the previous crown density; spatial instancing still limits draw calls.
export const WEST_TREE_FOLIAGE_CARDS = 64;

/** Supplement the established west-bank field without changing its roads,
 * slime spawns, east-bank random sequence, or the separate village map. */
export function createWestBankFeatures(slimes, trees, rocks, height) {
  let seed = 871303;
  const random = () => { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
  const walls = [], bushes = [];
  const safe = (x,z,road,slimeGap) => x > WEST_FIELD.minX+12 && x < -30 && Math.abs(z) < WEST_FIELD.maxZ-20 &&
    routeDistance(x,z) > road && Math.hypot(x-VILLAGE_GATE.x,z-VILLAGE_GATE.z)>48 &&
    Math.hypot(x-WEST_SPAWN.x,z-WEST_SPAWN.z)>40 &&
    slimes.every(p => Math.hypot(x-p.x,z-p.z)>slimeGap);
  const existing = [...trees.filter(p=>p.x<0),...rocks.filter(p=>p.x<0)];
  // Broken, short outcrops, spaced apart with wide routes around them.
  for (let x=-1080;x<-60;x+=88) for (let z=-810;z<=810;z+=100) {
    const cx=x+(random()-.5)*24, cz=z+(random()-.5)*24;
    if (!safe(cx,cz,36,25) || existing.some(p=>Math.hypot(p.x-cx,p.z-cz)<11)) continue;
    const angle=random()*Math.PI, count=2+Math.floor(random()*2);
    for(let i=0;i<count;i++) {
      const offset=(i-(count-1)/2)*4.5;
      const px=cx+Math.cos(angle)*offset, pz=cz+Math.sin(angle)*offset;
      if(!safe(px,pz,27,20) || existing.some(p=>Math.hypot(p.x-px,p.z-pz)<7)) continue;
      walls.push({x:px,z:pz,y:height(px,pz),scale:1.0+random()*.55,yaw:angle+i*.22});
    }
  }
  // Wooded clearings with natural bush islands, visually consistent with east.
  for(let x=-1100;x<-40;x+=55) for(let z=-820;z<=820;z+=65) {
    const cx=x+(random()-.5)*22,cz=z+(random()-.5)*22;
    if(!safe(cx,cz,20,12)) continue;
    const count=2+Math.floor(random()*3);
    for(let i=0;i<count;i++){
      const px=cx+(random()-.5)*9,pz=cz+(random()-.5)*9;
      if(!safe(px,pz,15,10))continue;
      bushes.push({x:px,z:pz,y:height(px,pz),scale:.75+random()*.75,yaw:random()*Math.PI*2});
    }
  }
  for (const wall of walls) for (let n=0;n<3;n++) {
    const a=wall.yaw+n*2.094, radius=5+random()*2;
    const x=wall.x+Math.cos(a)*radius,z=wall.z+Math.sin(a)*radius;
    if(safe(x,z,15,10)) bushes.push({x,z,y:height(x,z),scale:.8+random()*.6,yaw:a});
  }
  // Irregular verge pockets make the safe trail feel connected to the forest,
  // without moving the road edges or concealing entrances and slime spawns.
  for (const route of OPEN_WORLD_ROUTES) for(let i=1;i<route.length;i++) {
    const a=route[i-1],b=route[i];
    if(a[0]>=-30 || b[0]>=-7) continue;
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
    for(let d=18;d<length;d+=37) for(const side of [-1,1]) {
      const offset=19+random()*9, t=d/length;
      const x=a[0]+dx*t-dz/length*offset*side;
      const z=a[1]+dz*t+dx/length*offset*side;
      if(safe(x,z,15,12)) bushes.push({x,z,y:height(x,z),scale:.85+random()*.55,yaw:random()*Math.PI*2});
    }
  }
  // Give each island a low companion; shrink offsets
  // near a protected road, portal or spawn instead of moving onto them.
  const baseBushCount=bushes.length;
  for(let i=0;i<baseBushCount;i++) {
    const parent=bushes[i], angle=parent.yaw+i*.071;
    let distance=1.4+(i%2)*.8, x=parent.x,z=parent.z;
    for(let tries=0;tries<5;tries++) {
      const px=parent.x+Math.cos(angle)*distance,pz=parent.z+Math.sin(angle)*distance;
      if(safe(px,pz,14,10)){x=px;z=pz;break;}
      distance*=.5;
    }
    bushes.push({x,z,y:height(x,z),scale:parent.scale*(.72+(i%3)*.1),yaw:angle});
  }
  return { walls, bushes, baseBushCount };
}

/** Instanced, spatially culled west-bank foliage, bark and weathered rock.
 * Textures are generated locally; no downloaded assets or per-tree objects. */
export function buildWestBankNature(THREE, trees, rocks, batch) {
  const randFor = seed => () => { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
  const atlas=document.createElement('canvas'); atlas.width=atlas.height=512;
  const ctx=atlas.getContext('2d'), random=randFor(2917);
  // Four distinct, airy sprays on one atlas. Each leaf follows a twig rather
  // than repeating the same dense, triangular silhouette on every card.
  for(let variant=0;variant<4;variant++) {
    ctx.save();ctx.translate((variant%2)*256,Math.floor(variant/2)*256);
    for(let branch=0;branch<10;branch++) {
      const angle=-1.05+branch*.23+(random()-.5)*.14;
      const length=140+random()*38;
      ctx.save();ctx.translate(128+(random()-.5)*18,218+random()*12);ctx.rotate(angle);
      ctx.strokeStyle='rgba(75,73,43,.75)';ctx.lineWidth=1.1;
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(5,-length*.5,0,-length);ctx.stroke();
      for(let leaf=0;leaf<12;leaf++) {
        const side=leaf%2?1:-1, y=-length*(.12+leaf*.071);
        const size=17+random()*11, width=4.5+random()*3;
        ctx.save();ctx.translate(0,y);ctx.rotate(side*(.55+random()*.48));
        const g=77+Math.floor(random()*65), tint=random();
        ctx.fillStyle=`rgb(${Math.floor(g*(.40+tint*.10))},${g},${Math.floor(g*(.32+tint*.13))})`;
        ctx.beginPath();ctx.moveTo(0,1);ctx.quadraticCurveTo(-width,-size*.45,0,-size);
        ctx.quadraticCurveTo(width,-size*.55,0,1);ctx.fill();
        ctx.strokeStyle='rgba(205,216,158,.22)';ctx.lineWidth=.5;
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-size*.8);ctx.stroke();ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  const leafTexture=new THREE.CanvasTexture(atlas);
  if(THREE.SRGBColorSpace) leafTexture.colorSpace=THREE.SRGBColorSpace;
  const leafMat=new THREE.MeshStandardMaterial({map:leafTexture,color:0xe2ead8,roughness:1,side:THREE.DoubleSide,alphaTest:.35});
  const foliagePos=[],uvs=[],indices=[];
  for(let i=0;i<WEST_TREE_FOLIAGE_CARDS;i++) {
    const a=i*2.399963, r=.2+(i%8)*.19, cx=Math.cos(a)*r, cz=Math.sin(a)*r;
    // Irregular, overlapping sprays at different angles avoid flat green walls.
    const y=3.0+(1.55-r)*1.05+(i%4)*.18, facing=a*.71;
    const half=.85+(i%3)*.12, dx=Math.cos(facing)*half,dz=Math.sin(facing)*half;
    const tilt=.32+(i%4)*.1, k=i*4, height=1.75+(i%5)*.1;
    foliagePos.push(cx-dx,y,cz-dz, cx+dx,y,cz+dz,
      cx-dx+Math.cos(a)*tilt,y+height,cz-dz+Math.sin(a)*tilt,
      cx+dx+Math.cos(a)*tilt,y+height,cz+dz+Math.sin(a)*tilt);
    const variant=i%4, u=(variant%2)*.5, v=Math.floor(variant/2)*.5, pad=.003;
    uvs.push(u+pad,v+pad,u+.5-pad,v+pad,u+pad,v+.5-pad,u+.5-pad,v+.5-pad);
    indices.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  const foliage=new THREE.BufferGeometry();
  foliage.setAttribute('position',new THREE.Float32BufferAttribute(foliagePos,3));
  foliage.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));foliage.setIndex(indices);foliage.computeVertexNormals();

  const woodCanvas=document.createElement('canvas');woodCanvas.width=woodCanvas.height=256;
  const woodCtx=woodCanvas.getContext('2d'), woodPixels=woodCtx.createImageData(256,256), noise=randFor(46571);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const v=Math.max(20,Math.min(220,115+22*Math.sin(x*.35+Math.sin(y*.028)*2)+11*Math.sin(x*.95)+20*(noise()-.5)));
    const k=(y*256+x)*4;woodPixels.data[k]=v;woodPixels.data[k+1]=v*.76;woodPixels.data[k+2]=v*.5;woodPixels.data[k+3]=255;
  }
  woodCtx.putImageData(woodPixels,0,0);
  // Broken fissures, ridges and knots over the grain make the bark readable
  // at game-camera distance without adding geometry to every tree.
  for(let i=0;i<125;i++) {
    const x=noise()*256, y=noise()*256, length=8+noise()*48;
    woodCtx.lineWidth=.7+noise()*1.4;
    woodCtx.strokeStyle=i%3===0?'rgba(215,171,112,.35)':'rgba(42,27,18,.58)';
    woodCtx.beginPath();woodCtx.moveTo(x,y);
    woodCtx.quadraticCurveTo(x+(noise()-.5)*8,y+length*.5,x+(noise()-.5)*6,y+length);woodCtx.stroke();
  }
  for(let i=0;i<9;i++) {
    const x=12+noise()*232,y=12+noise()*232,w=3+noise()*4,h=6+noise()*8;
    woodCtx.strokeStyle='rgba(48,30,20,.65)';woodCtx.lineWidth=1.4;
    woodCtx.beginPath();woodCtx.moveTo(x,y-h);woodCtx.quadraticCurveTo(x+w,y,x,y+h);
    woodCtx.quadraticCurveTo(x-w,y,x,y-h);woodCtx.stroke();
    woodCtx.strokeStyle='rgba(219,173,118,.35)';woodCtx.lineWidth=.8;
    woodCtx.beginPath();woodCtx.moveTo(x+w+2,y-h*.7);woodCtx.quadraticCurveTo(x+w+5,y,x+w+2,y+h*.7);woodCtx.stroke();
  }

  const bark=new THREE.CanvasTexture(woodCanvas);if(THREE.SRGBColorSpace)bark.colorSpace=THREE.SRGBColorSpace;
  const barkMat=new THREE.MeshStandardMaterial({map:bark,color:0xd4c3a4,roughness:1,bumpMap:bark,bumpScale:.09});
  const trunk=new THREE.CylinderGeometry(.18,.34,4.2,12,9);
  const pos=trunk.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const n=1+.08*Math.sin(x*18+y*2+z*13);
    // Broaden the last part of the trunk into the soil, rather than attaching
    // disconnected horizontal sticks that looked like exposed roots.
    const groundY = y + 2.1;
    const base = Math.max(0, 1 - groundY / .95);
    const flare = 1 + base * base * (.42 + .12 * Math.sin(Math.atan2(z,x)*3));
    pos.setXYZ(i,x*n*flare+.08*Math.sin(y*1.1),groundY,z*n*flare+.07*Math.sin(y*.9));
  }
  trunk.computeVertexNormals();
  const parts=[trunk];
  for(let i=0;i<4;i++) {
    const a=i*Math.PI*.5+.35;
    const branch=new THREE.CylinderGeometry(.055,.16,2.1,7,2);
    branch.rotateZ(.68); branch.translate(-.65,3.4,0); branch.rotateY(a); parts.push(branch);
  }
  const wood=mergeGeometries(parts);
  parts.forEach(g=>g.dispose());

  const stoneCanvas=document.createElement('canvas');stoneCanvas.width=stoneCanvas.height=256;
  const stoneCtx=stoneCanvas.getContext('2d'), stonePixels=stoneCtx.createImageData(256,256), randomStone=randFor(6702);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const strata=11*Math.sin(y*.12+Math.sin(x*.045)*2)+5*Math.sin(x*.19);
    const seam=Math.abs(Math.sin(y*.08+Math.sin(x*.04)))<.04?-20:0;
    const c=Math.max(40,Math.min(220,157+strata+seam+(randomStone()-.5)*30));
    const k=(y*256+x)*4;stonePixels.data[k]=c;stonePixels.data[k+1]=c;stonePixels.data[k+2]=c*.95;stonePixels.data[k+3]=255;
  }
  stoneCtx.putImageData(stonePixels,0,0);
  const stoneTexture=new THREE.CanvasTexture(stoneCanvas);if(THREE.SRGBColorSpace)stoneTexture.colorSpace=THREE.SRGBColorSpace;
  const stoneMat=new THREE.MeshStandardMaterial({map:stoneTexture,color:0x9a9e89,roughness:1,bumpMap:stoneTexture,bumpScale:.08});
  const rock=new THREE.SphereGeometry(1.6,16,10);
  const verts=rock.attributes.position;
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),y=verts.getY(i),z=verts.getZ(i);
    const n=1+.13*Math.sin(x*2.2+y*1.4+z*1.7)+.06*Math.sin(x*4.1-z*3.2);
    verts.setXYZ(i,x*n*1.22,Math.max(-.7,y*n*.7),z*n*.95);
  }
  rock.computeVertexNormals();
  // Tile all three batches: distant forests and rocks can be culled individually.
  const tiles = items => {
    const map=new Map();
    items.forEach(p=>{const key=`${Math.floor(p.x/120)},${Math.floor(p.z/120)}`;if(!map.has(key))map.set(key,[]);map.get(key).push(p);});
    return map.values();
  };
  const color=new THREE.Color(), transform=new THREE.Object3D();
  const variation=(x,z)=>{const value=Math.sin(x*12.9898+z*78.233)*43758.5453;return value-Math.floor(value);};
  for(const group of tiles(trees)){
    const trunks=batch(wood,barkMat,group,0,1,true);
    const crowns=batch(foliage,leafMat,group,0,1,false);
    group.forEach((p,i)=>{
      const v=variation(p.x,p.z);
      color.setRGB(.84+v*.16,.81+v*.19,.75+v*.20);trunks.setColorAt(i,color);
      color.setRGB(.82+v*.16,.87+v*.13,.76+v*.18);crowns.setColorAt(i,color);
    });
    trunks.instanceColor.needsUpdate=true;crowns.instanceColor.needsUpdate=true;
  }
  for(const group of tiles(rocks)) {
    const mesh=batch(rock,stoneMat,group,.35,1,true);
    group.forEach((p,i)=>{
      const v=variation(p.x,p.z), w=variation(p.z,p.x);
      transform.position.set(p.x,p.y+.35*p.scale,p.z);
      transform.rotation.set(0,p.yaw,0);
      transform.scale.set(p.scale*(.82+v*.38),p.scale*(.82+w*.28),p.scale*(.86+w*.32));
      transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
      color.setRGB(.82+v*.18,.84+w*.16,.78+v*.18);mesh.setColorAt(i,color);
    });
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();
  }
}
