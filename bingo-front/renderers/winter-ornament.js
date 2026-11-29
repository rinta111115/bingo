import * as THREE from './vendor/three.module.min.js';
import catalog from '../lib/winter-ornaments.json';

const models=new Map(catalog.map(model=>[model.id,model]));

export function tripoOrnamentUrl(item){
  const model=models.get(item.id);
  if(!model||model.name!==item.name)return null;
  return '/data/winter/'+encodeURIComponent(model.name)+'.glb';
}

export function alignTripoOrnament(scene){
  // The Tripo models face +X, so turn their fronts toward the local camera.
  scene.rotateY(-Math.PI/2);
  const bounds=new THREE.Box3().setFromObject(scene,true);
  const dimensions=bounds.getSize(new THREE.Vector3());
  const loopBounds=new THREE.Box3();
  const vertex=new THREE.Vector3();
  scene.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const positions=mesh.geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      vertex.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);
      if(vertex.y>=bounds.max.y-dimensions.y*.04)loopBounds.expandByPoint(vertex);
    }
  });
  const loopCenter=loopBounds.getCenter(new THREE.Vector3());
  const scale=1/Math.max(dimensions.x,dimensions.y,dimensions.z);
  const body=new THREE.Group();
  body.add(scene);
  body.scale.setScalar(scale);
  body.position.set(-loopCenter.x*scale,-bounds.max.y*scale,-loopCenter.z*scale);
  const attachment=new THREE.Group();
  attachment.add(body);
  return attachment;
}
