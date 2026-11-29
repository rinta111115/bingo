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
  const center=bounds.getCenter(new THREE.Vector3());
  const dimensions=bounds.getSize(new THREE.Vector3());
  const scale=1/Math.max(dimensions.x,dimensions.y,dimensions.z);
  const body=new THREE.Group();
  body.add(scene);
  body.scale.setScalar(scale);
  body.position.set(-center.x*scale,-bounds.max.y*scale,-center.z*scale);
  const attachment=new THREE.Group();
  attachment.add(body);
  return attachment;
}
