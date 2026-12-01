import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';
import { resolveArtworkImage } from '../lib/client';
import { alignTripoOrnament, tripoOrnamentUrl } from './winter-ornament.js';
import { planWinterOrnaments } from './winter-ornament-layout.js';
import { buildWinterTreeHitTest } from './winter-tree-hit.js';
import { decorationMinSpacing, defaultDecorationLimit } from '../../shared/bingo-game.ts';

const turn=Math.PI*2;
const modelUrl='/data/winter/snow-twin-evergreens.glb';
const modelHeight=5.20;
const modelWidthScaleHeight=4.88;
const treeColorGain=2.28;

function normalizeModel(model){
  const bounds=new THREE.Box3().setFromObject(model,true);
  const center=bounds.getCenter(new THREE.Vector3());
  const sourceHeight=bounds.max.y-bounds.min.y;
  const horizontalScale=modelWidthScaleHeight/sourceHeight;
  const verticalScale=modelHeight/sourceHeight;
  model.scale.set(horizontalScale,verticalScale,horizontalScale);
  model.position.set(-center.x*horizontalScale,-bounds.min.y*verticalScale,-center.z*horizontalScale);
  model.updateMatrixWorld(true);
}

function disposeModel(model){
  const materials=new Set(),textures=new Set(),geometries=new Set();
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    geometries.add(mesh.geometry);
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      materials.add(material);
      for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
    }
  });
  for(const texture of textures){texture.source.data?.close?.();texture.dispose();}
  for(const material of materials)material.dispose();
  for(const geometry of geometries)geometry.dispose();
}

function makeOrnament(item){
  const source=resolveArtworkImage(item);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const context=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  function paint(image){
    context.clearRect(0,0,128,128);
    context.shadowColor='#131a18b0';
    context.shadowBlur=5;
    if(image){
      const width=source?image.naturalWidth:image.naturalHeight;
      const height=image.naturalHeight;
      const scale=94/Math.max(width,height);
      context.drawImage(image,0,0,width,height,64-width*scale/2,64-height*scale/2,width*scale,height*scale);
    }else{
      context.font='86px system-ui';
      context.textAlign='center';
      context.textBaseline='middle';
      context.fillStyle='#fff0c8';
      context.fillText(item.emoji||item.name.slice(0,1),64,67);
    }
    texture.needsUpdate=true;
  }
  paint();
  if(source||item.sprite){
    const image=new Image();
    image.onload=()=>paint(image);
    image.src=source||item.sprite;
  }
  return new THREE.Sprite(new THREE.SpriteMaterial({map:texture,alphaTest:.08}));
}

export function createWinterTree(target){
  const count=target.querySelector('[data-winter-count]');
  const viewport=target.querySelector('[data-tree-viewport]');
  const status=target.querySelector('[data-tree-status]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let renderer;
  try {
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
  }catch{
    status.textContent='このブラウザでは3Dツリーを表示できません。';
    return {aim:()=>[],update(){}};
  }
  viewport.hidden=true;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
  viewport.append(renderer.domElement);
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera();
  camera.position.set(0,4.4,12);
  camera.lookAt(0,2.58,0);
  scene.add(new THREE.HemisphereLight(0xe4f3ff,0x806043,2.05));
  const key=new THREE.DirectionalLight(0xffead4,1.35);
  key.position.set(-4,7,5);
  scene.add(key);
  const snowGround=new THREE.Mesh(
    new THREE.CircleGeometry(4.4,64),
    new THREE.MeshStandardMaterial({color:0xc8daee,roughness:1}),
  );
  snowGround.rotation.x=-Math.PI/2;
  snowGround.position.y=-.05;
  scene.add(snowGround);
  const tree=new THREE.Group();
  let model=null,pendingUpdate=null;
  let slots=[],modelRadius=3.23,hitTest=null,placements=[];
  const ornaments=new THREE.Group();
  const snowflake2D=new URLSearchParams(location.search).get('snowflake')==='2d';
  function placeOrnament(hanging,index){
    const placed=placements[index];
    if(placed){
      const {point,angle}=placed;
      // Keep the model's center near the selected point, with a small offset toward the viewer.
      hanging.position.set(point.x+Math.sin(angle)*.12,point.y+.17,point.z+Math.cos(angle)*.12);
      hanging.rotation.y=angle;
      return;
    }
    const {x,y,z}=slots[index];
    hanging.position.set(x,y-.012,z);
    hanging.rotation.y=Math.atan2(x,z);
  }
  tree.add(ornaments);
  scene.add(tree);

  function resize(){
    const width=viewport.clientWidth,height=viewport.clientHeight;
    if(!model||!width||!height)return;
    const aspect=width/height;
    const halfHeight=Math.max(2.94,(modelRadius+.25)/aspect);
    camera.left=-halfHeight*aspect;
    camera.right=halfHeight*aspect;
    camera.top=halfHeight;
    camera.bottom=-halfHeight;
    camera.near=.1;
    camera.far=50;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    renderer.render(scene,camera);
  }
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.loadAsync(modelUrl).then(gltf=>{
    if(!target.isConnected){disposeModel(gltf.scene);return;}
    const treeMaterials=new Set();
    gltf.scene.traverse(mesh=>{
      if(!mesh.isMesh)return;
      for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
        treeMaterials.add(material);
      }
    });
    for(const material of treeMaterials)material.color?.multiplyScalar(treeColorGain);
    normalizeModel(gltf.scene);
    const layout=planWinterOrnaments(gltf.scene,modelHeight);
    model=gltf.scene;
    slots=layout.slots;
    hitTest=null;
    modelRadius=layout.radius;
    tree.add(model);
    viewport.hidden=false;
    resize();
    if(pendingUpdate){
      update(...pendingUpdate);
      pendingUpdate=null;
    }
  }).catch(error=>{
    if(!target.isConnected)return;
    status.textContent='3Dツリーを読み込めませんでした。';
    console.warn('冬のツリーの3Dモデルを読み込めませんでした。',error);
  });
  const observer=new ResizeObserver(resize);
  observer.observe(viewport);

  let roundId,previousTime,turnTo=null,holdUntil=0,finishAt=0,decorationMode=false;
  const flights=[];
  const flightStart=new THREE.Vector3();
  const startOnScreen=new THREE.Vector2(0,-.95);
  const raycaster=new THREE.Raycaster();
  const aimPoint=new THREE.Vector2();
  const inverseTree=new THREE.Matrix4();

  function aim(cursors){
    if(!cursors.length||!slots.length)return [];
    hitTest??=buildWinterTreeHitTestInLocalSpace();
    tree.updateMatrixWorld(true);
    inverseTree.copy(tree.matrixWorld).invert();
    return cursors.map(cursor=>{
      aimPoint.set(cursor.x*2-1,1-cursor.y*2);
      raycaster.setFromCamera(aimPoint,camera);
      raycaster.ray.applyMatrix4(inverseTree);
      let point=hitTest(raycaster.ray);
      if(point&&placements.some(({point:used})=>Math.hypot(point.x-used.x,point.y-used.y,point.z-used.z)<decorationMinSpacing))point=null;
      const angle=Math.atan2(-raycaster.ray.direction.x,-raycaster.ray.direction.z);
      return {id:cursor.id,revision:cursor.revision,point,angle};
    });
  }
  function buildWinterTreeHitTestInLocalSpace(){
    // A detached copy retains the normalized coordinates without the rotating parent.
    const local=model.clone();
    local.updateMatrixWorld(true);
    return buildWinterTreeHitTest(local);
  }
  function animateFlights(now){
    if(!flights.length)return;
    tree.updateMatrixWorld(true);
    inverseTree.copy(tree.matrixWorld).invert();
    raycaster.setFromCamera(startOnScreen,camera);
    const ray=raycaster.ray;
    ray.at((4.4-ray.origin.z)/ray.direction.z,flightStart).applyMatrix4(inverseTree);
    for(let i=flights.length-1;i>=0;i--){
      const {hanging,start,end}=flights[i];
      const t=Math.min(1,(now-start)/820);
      const progress=1-(1-t)**2;
      hanging.position.lerpVectors(flightStart,end,progress);
      hanging.position.y+=Math.sin(Math.PI*progress)*.66;
      if(t===1)flights.splice(i,1);
    }
  }
  function aimAt(x,z){
    const drift=-Math.atan2(x,z)-tree.rotation.y;
    turnTo=tree.rotation.y+Math.atan2(Math.sin(drift),Math.cos(drift));
  }
  function tick(now){
    if(!target.isConnected){
      observer.disconnect();
      if(model)disposeModel(model);
      disposeModel(snowGround);
      ornamentLoads.length=0;
      for(const hanging of [...ornaments.children]){
        disposeDecoration(hanging.children[0]);
        ornaments.remove(hanging);
      }
      for(const model of ornamentModels.values())void model.then(disposeModel,()=>{});
      ornamentModels.clear();
      renderer.dispose();
      return;
    }
    const delta=Math.min(.05,(now-(previousTime??now))/1000);
    previousTime=now;
    if(model&&!reduced.matches&&!document.hidden){
      if(turnTo!==null){
        const difference=turnTo-tree.rotation.y;
        tree.rotation.y+=difference*(1-Math.exp(-3.6*delta));
        if(Math.abs(difference)<.018){
          tree.rotation.y=turnTo;
          turnTo=null;
          holdUntil=now+1050;
        }
      }else if(now>=holdUntil){
        tree.rotation.y=(tree.rotation.y+delta*(now<finishAt?.53:.12))%turn;
      }
      animateFlights(now);
      renderer.render(scene,camera);
    }
    requestAnimationFrame(tick);
  }
  resize();
  requestAnimationFrame(tick);

  function disposeDecoration(decoration){
    if(decoration.isSprite){
      decoration.material.map.dispose();
      decoration.material.dispose();
    }
  }

  const ornamentLoads=[];
  const ornamentModels=new Map();
  let activeOrnamentLoads=0;
  function ornamentModel(url){
    if(!ornamentModels.has(url)){
      const model=loader.loadAsync(url).then(({scene})=>alignTripoOrnament(scene));
      ornamentModels.set(url,model);
      void model.catch(()=>{if(ornamentModels.get(url)===model)ornamentModels.delete(url);});
    }
    return ornamentModels.get(url);
  }
  function loadOrnaments(){
    while(activeOrnamentLoads<4&&ornamentLoads.length&&target.isConnected){
      const {hanging,url,size}=ornamentLoads.shift();
      if(hanging.parent!==ornaments)continue;
      activeOrnamentLoads++;
      ornamentModel(url).then(model=>{
        if(!target.isConnected||hanging.parent!==ornaments)return;
        // Each placement has its own transform and shares geometry and textures.
        const decoration=model.clone(true);
        decoration.scale.setScalar(size);
        const [previous]=hanging.children;
        hanging.remove(previous);
        disposeDecoration(previous);
        hanging.add(decoration);
        renderer.render(scene,camera);
      }).catch(error=>console.warn('冬の飾りのGLBを読み込めませんでした。',url,error))
        .finally(()=>{
          activeOrnamentLoads--;
          loadOrnaments();
        });
    }
  }

  function update(items,nextRound,animate,complete,nextPlacements=[],nextDecorationMode=false,limit=defaultDecorationLimit){
    if(!model){
      pendingUpdate=[items,nextRound,animate,complete,nextPlacements,nextDecorationMode,limit];
      return;
    }
    const total=items.length;
    if(!nextDecorationMode)items=items.slice(0,slots.length);
    const sameRound=nextRound===roundId&&decorationMode===nextDecorationMode;
    placements=nextDecorationMode?nextPlacements:[];
    decorationMode=nextDecorationMode;
    count.textContent=decorationMode?total+' / '+limit+' 個':total+' 個';
    if(!sameRound||items.length<ornaments.children.length){
      ornamentLoads.length=0;
      flights.length=0;
      for(const hanging of [...ornaments.children]){
        disposeDecoration(hanging.children[0]);
        ornaments.remove(hanging);
      }
      tree.rotation.y=0;
      turnTo=null;
      holdUntil=finishAt=0;
      roundId=nextRound;
    }
    const from=ornaments.children.length;
    items.slice(from).forEach((item,offset)=>{
      const index=from+offset;
      const isSnowflake=item.name==='雪の結晶';
      const decoration=makeOrnament(item);
      const size=(decorationMode?.31:.39)*(isSnowflake?1.10:1);
      const hanging=new THREE.Group();
      decoration.position.y=-size*.36;
      decoration.scale.set(size,size,1);
      hanging.add(decoration);
      placeOrnament(hanging,index);
      ornaments.add(hanging);
      if(decorationMode&&sameRound&&!reduced.matches){
        flights.push({hanging,start:performance.now(),end:hanging.position.clone()});
        animateFlights(performance.now());
      }
      const url=isSnowflake&&snowflake2D?null:tripoOrnamentUrl(item);
      if(url)ornamentLoads.push({hanging,url,size});
    });
    loadOrnaments();
    if(!decorationMode&&items.length&&items.length>from){
      const {x,z}=slots[items.length-1];
      const desired=-Math.atan2(x,z);
      if(reduced.matches){
        tree.rotation.y=desired;
      }else if(animate){
        aimAt(x,z);
        if(complete)finishAt=performance.now()+20000;
      }
    }
    renderer.render(scene,camera);
  }
  return {update,aim};
}
