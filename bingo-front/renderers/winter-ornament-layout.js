import * as THREE from './vendor/three.module.min.js';

const sectors=72;
const heightStep=.10;
const angleStep=2*Math.PI/sectors;
const lower=(index,length)=>(index+length)%length;

export function planWinterOrnaments(model,modelHeight){
  const levels=Math.ceil(modelHeight/heightStep)+1;
  const surface=Array.from({length:levels},()=>Array(sectors).fill(null));
  const wood=[];
  const vertex=new THREE.Vector3();
  let radius=0;
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const positions=mesh.geometry.attributes.position;
    const isBranch=mesh.material?.name==='Fine branch wood';
    for(let i=0;i<positions.count;i++){
      vertex.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);
      const {x,y,z}=vertex;
      const distance=Math.hypot(x,z);
      radius=Math.max(distance,radius);
      if(y<modelHeight*.30||y>modelHeight*.91)continue;
      if(isBranch)wood.push({x,y,z});
      const angle=Math.atan2(x,z);
      const sector=lower(Math.round(angle/angleStep),sectors);
      const row=surface[Math.round(y/heightStep)];
      if(!row[sector]||row[sector].distance<distance)row[sector]={x,y,z,distance,angle,sector};
    }
  });

  const candidates=surface.flat().flatMap(point=>{
    if(!point||point.y<modelHeight*.39||point.distance<.45)return [];
    const row=Math.round(point.y/heightStep);
    const neighbors=Math.max(1,Math.ceil(.24/(point.distance*angleStep)));
    let canopy=0;
    for(let dy=1;dy<=5;dy++){
      for(let da=-neighbors;da<=neighbors;da++){
        canopy=Math.max(canopy,surface[row-dy]?.[lower(point.sector+da,sectors)]?.distance??0);
      }
    }
    const occlusion=Math.max(0,canopy-point.distance);
    const hook={x:point.x,y:point.y-.24,z:point.z};
    const height=hook.y/modelHeight;
    const band=height<.52?0:height<.69?1:2;
    const quadrant=(hook.x>0?2:0)+(hook.z>0?1:0);
    const inner=Math.abs(hook.x)<.66&&height>.46&&height<.86;
    if(occlusion>(inner?.70:.36))return [];
    return [{point,hook,occlusion,band,quadrant,inner,separation:Infinity}];
  });

  const slots=[];
  const bands=[0,0,0],quadrants=[0,0,0,0];
  const bandShares=[.44,.34,.22];
  function score(candidate){
    if(!slots.length)return -candidate.occlusion-Math.abs(candidate.hook.y/modelHeight-.62);
    const bandCrowding=Math.max(0,bands[candidate.band]-bandShares[candidate.band]*slots.length);
    const quadrantCrowding=Math.max(0,quadrants[candidate.quadrant]-slots.length/4);
    return candidate.separation-candidate.occlusion*.46-bandCrowding*.043-quadrantCrowding*.052;
  }
  while(candidates.length&&slots.length<50){
    let best=0;
    for(let i=1;i<candidates.length;i++){
      if(score(candidates[i])>score(candidates[best]))best=i;
    }
    if(slots.length%6===2){
      const front=Math.floor(slots.length/6)%2===0;
      let innerBest=-1;
      for(let i=0;i<candidates.length;i++){
        const candidate=candidates[i];
        if(!candidate.inner||candidate.separation<.43||(candidate.hook.z>0)!==front)continue;
        if(innerBest<0||score(candidate)>score(candidates[innerBest]))innerBest=i;
      }
      if(innerBest>=0)best=innerBest;
    }
    const [{point,band,quadrant}]=candidates.splice(best,1);
    bands[band]++;
    quadrants[quadrant]++;
    let branch=point;
    let closest=.055**2;
    for(const sample of wood){
      const distance=(sample.x-point.x)**2+(sample.y-point.y)**2+(sample.z-point.z)**2;
      if(distance<closest){closest=distance;branch=sample;}
    }
    const hook={x:branch.x,y:branch.y-.24,z:branch.z};
    slots.push(branch);
    radius=Math.max(radius,Math.hypot(hook.x,hook.z)+.26);
    for(let i=candidates.length-1;i>=0;i--){
      const candidate=candidates[i];
      const other=candidate.hook;
      if(Math.hypot(hook.x-other.x,hook.y-other.y,hook.z-other.z)<.41){
        candidates.splice(i,1);
        continue;
      }
      // Space the ornaments around the crown and penalize overlap in the same view.
      const angle=candidate.point.angle-point.angle;
      const arc=Math.acos(Math.max(-1,Math.min(1,Math.cos(angle))));
      const tangent=Math.sin(Math.min(arc,Math.PI/2))*Math.min(point.distance,candidate.point.distance);
      const distance=Math.hypot(tangent,(hook.y-other.y)*1.25);
      candidate.separation=Math.min(candidate.separation,distance);
    }
  }
  return {slots,radius};
}
