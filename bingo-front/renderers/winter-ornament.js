import * as THREE from './vendor/three.module.min.js';
import catalog from '../lib/winter-ornaments.json';

const models=new Map(catalog.map(model=>[model.id,model]));

export function tripoOrnamentUrl(item){
  const model=models.get(item.id);
  if(!model||model.name!==item.name)return null;
  return '/data/winter/'+encodeURIComponent(model.name)+'.glb';
}

export function alignTripoOrnament(scene){
  // Ornament fronts face +X in the asset and +Z when hung on the tree.
  scene.rotateY(-Math.PI/2);
  const bounds=new THREE.Box3().setFromObject(scene,true);
  const dimensions=bounds.getSize(new THREE.Vector3());
  const meshes=[];
  scene.traverse(mesh=>{if(mesh.isMesh)meshes.push(mesh);});
  // Some ornaments have details above the ring, such as the snow rabbit's ears.
  const anchors=meshes.filter(mesh=>mesh.material.name==='Ornament attachment');
  const anchorBounds=anchors.length
    ?anchors.reduce((box,mesh)=>box.expandByObject(mesh,true),new THREE.Box3())
    :bounds;
  const loopBounds=new THREE.Box3();
  const vertex=new THREE.Vector3();
  for(const mesh of anchors.length?anchors:meshes){
    const positions=mesh.geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      vertex.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);
      if(vertex.y>=anchorBounds.max.y-dimensions.y*.04)loopBounds.expandByPoint(vertex);
    }
  }
  const loopCenter=loopBounds.getCenter(new THREE.Vector3());
  const scale=1/Math.max(dimensions.x,dimensions.y,dimensions.z);
  const body=new THREE.Group();
  body.add(scene);
  body.scale.setScalar(scale);
  body.position.set(-loopCenter.x*scale,-anchorBounds.max.y*scale,-loopCenter.z*scale);
  const attachment=new THREE.Group();
  attachment.add(body);
  return attachment;
}
