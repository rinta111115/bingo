import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';
import { resolveArtworkImage } from '../lib/client';
import { alignTripoOrnament, tripoOrnamentUrl } from './winter-ornament.js';

const turn=Math.PI*2;
const palette=[0x184c3a,0x256049,0x356c51,0x143c32];
const trunkCenters=[-.98,.98];
const tiers=[
  {height:1.45,radius:1.9},{height:2.05,radius:1.72},{height:2.65,radius:1.43},
  {height:3.22,radius:1.16},{height:3.75,radius:.86},{height:4.2,radius:.56},
];

const branchCount=level=>level<3?13:10;
const branchAngle=(trunk,level,branch)=>branch/branchCount(level)*turn+level*.43+trunk*.21;
const branchReach=(level,branch)=>tiers[level].radius*(.91+.09*Math.sin(branch*3.1+level));

export function ornamentPosition(index){
  const slot=(index*17)%50;
  const trunk=slot%2;
  const level=Math.floor(slot/2)%5;
  const spoke=Math.floor(slot/10);
  const outward=(trunk===0?-1:1)*Math.PI/2;
  const desired=outward+(spoke-2)*.73+(level%2===0?-.18:.18);
  const branch=Math.round((desired-level*.43-trunk*.21)*branchCount(level)/turn);
  const branchIndex=(branch%branchCount(level)+branchCount(level))%branchCount(level);
  const angle=branchAngle(trunk,level,branchIndex);
  const radius=branchReach(level,branchIndex)-.018;
  return {
    x:trunkCenters[trunk]+Math.sin(angle)*radius,
    y:tiers[level].height+trunk*.32,
    z:Math.cos(angle)*radius,
  };
}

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

function sampleBranches(model){
  const levels=[.42,.53,.64,.75,.85].map(fraction=>fraction*modelHeight);
  const spokes=10;
  const bins=levels.map(()=>Array.from({length:spokes},()=>null));
  const v=new THREE.Vector3();
  let radius=0;
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const points=mesh.geometry.attributes.position;
    for(let i=0;i<points.count;i++){
      v.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld);
      const r=Math.hypot(v.x,v.z);
      radius=Math.max(radius,r);
      const angle=(Math.atan2(v.x,v.z)+turn)%turn;
      const spoke=Math.round(angle*spokes/turn)%spokes;
      for(let level=0;level<levels.length;level++){
        if(Math.abs(v.y-levels[level])>.20)continue;
        const old=bins[level][spoke];
        if(!old||r>old.radius)bins[level][spoke]={x:v.x,y:v.y,z:v.z,radius:r};
      }
    }
  });
  function position(index){
    const slot=index*17%50;
    const level=Math.floor(slot/spokes);
    const spoke=slot%spokes;
    for(let offset=0;offset<spokes;offset++){
      const point=bins[level][(spoke+offset)%spokes];
      if(point)return point;
    }
    return ornamentPosition(index);
  }
  return {position,radius};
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

function buildTree(){
  const tree=new THREE.Group();
  const wood=new THREE.MeshStandardMaterial({color:0x815337,roughness:1});
  const greens=palette.map(color=>new THREE.MeshStandardMaterial({color,roughness:.92,flatShading:true}));
  const snow=new THREE.MeshStandardMaterial({color:0xe4f3fa,roughness:.85,flatShading:true});
  const lamp=new THREE.MeshBasicMaterial({color:0xffc467});
  const branchGeometry=new THREE.ConeGeometry(1,1,7);
  branchGeometry.translate(0,.5,0);
  const lightGeometry=new THREE.SphereGeometry(.033,7,5);
  const up=new THREE.Vector3(0,1,0);

  for(const [index,center] of trunkCenters.entries()){
    const offset=index*.32;
    const sign=index===0?-1:1;
    const points=[
      [sign*.62,.03,sign*.32],[sign*.45,.35,sign*.45],[0,.7,sign*.37],
      [sign*-.18,1.02,sign*.07],[sign*.26,1.32,-sign*.22],
      [center,1.75,0],[center,3.25+offset,0],[center,4.85+offset,0],
    ].map(point=>new THREE.Vector3(...point));
    tree.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),30,.16,9,false),wood));

    for(const [level,{height,radius}] of tiers.entries()){
      const count=branchCount(level);
      const core=new THREE.Mesh(new THREE.ConeGeometry(radius*.82,1.23,12),greens[level%greens.length]);
      core.position.set(center,height+.38+offset,0);
      tree.add(core);
      for(let n=0;n<count;n++){
        const angle=branchAngle(index,level,n);
        const reach=branchReach(level,n);
        const origin=new THREE.Vector3(center,height+.46+offset,0);
        const tip=new THREE.Vector3(center+Math.sin(angle)*reach,height+offset,Math.cos(angle)*reach);
        const direction=tip.clone().sub(origin);
        const branch=new THREE.Mesh(branchGeometry,greens[(n+level)%greens.length]);
        branch.position.copy(origin);
        branch.quaternion.setFromUnitVectors(up,direction.clone().normalize());
        branch.scale.set(radius*.29,direction.length(),radius*.29);
        tree.add(branch);
        if((n+level)%3===0){
          const patch=new THREE.Mesh(branchGeometry,snow);
          patch.position.copy(origin).lerp(tip,.2);
          patch.position.y+=radius*.2;
          patch.quaternion.copy(branch.quaternion);
          patch.scale.set(radius*.15,direction.length()*.63,radius*.14);
          tree.add(patch);
        }
        if((n+2*level)%4===0){
          const bulb=new THREE.Mesh(lightGeometry,lamp);
          bulb.position.copy(tip).lerp(origin,.16);
          bulb.position.y-=.075;
          tree.add(bulb);
        }
      }
    }
    const crown=new THREE.Mesh(new THREE.ConeGeometry(.49,.96,10),greens[index]);
    crown.position.set(center,4.55+offset,0);
    tree.add(crown);
  }
  return tree;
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
  const fallback=target.querySelector('[data-tree-fallback]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let renderer;
  try {
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
  }catch{
    fallback.hidden=false;
    return items=>{
      count.textContent=items.length+' 個';
      const icons=items.map(item=>{
        const source=resolveArtworkImage(item);
        const icon=document.createElement(source?'img':'span');
        if(source){icon.src=source;icon.alt=item.name;}
        else{icon.textContent=item.emoji||item.name;icon.title=item.name;}
        return icon;
      });
      fallback.querySelector('[data-tree-icons]').replaceChildren(...icons);
    };
  }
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
  let model=buildTree();
  let anchor=ornamentPosition, modelRadius=3.23;
  tree.add(model);
  const ornaments=new THREE.Group();
  const snowflake2D=new URLSearchParams(location.search).get('snowflake')==='2d';
  const cordGeometry=new THREE.CylinderGeometry(.012,.012,1,6);
  const cordMaterial=new THREE.MeshStandardMaterial({color:0xe6b968,metalness:.45,roughness:.45});
  tree.add(ornaments);
  scene.add(tree);

  function resize(){
    const width=viewport.clientWidth,height=viewport.clientHeight;
    if(!width||!height)return;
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
    const {position,radius}=sampleBranches(gltf.scene);
    tree.remove(model);
    disposeModel(model);
    model=gltf.scene;
    anchor=position;
    modelRadius=radius;
    tree.add(model);
    ornaments.children.forEach((hanging,index)=>{
      const {x,y,z}=anchor(index);
      hanging.position.set(x,y,z);
      hanging.rotation.y=Math.atan2(x,z);
    });
    if(ornaments.children.length&&(turnTo!==null||reduced.matches)){
      const {x,z}=anchor(ornaments.children.length-1);
      if(reduced.matches)tree.rotation.y=-Math.atan2(x,z);
      else aimAt(x,z);
    }
    resize();
  }).catch(error=>console.warn('冬のツリーの3Dモデルを読み込めませんでした。',error));
  const observer=new ResizeObserver(resize);
  observer.observe(viewport);

  let roundId, previousTime, turnTo=null, holdUntil=0, finishAt=0;
  function aimAt(x,z){
    const drift=-Math.atan2(x,z)-tree.rotation.y;
    turnTo=tree.rotation.y+Math.atan2(Math.sin(drift),Math.cos(drift));
  }
  function tick(now){
    if(!target.isConnected){
      observer.disconnect();
      disposeModel(model);
      disposeModel(snowGround);
      ornamentLoads.length=0;
      for(const hanging of [...ornaments.children]){
        disposeDecoration(hanging.children[0].children[0]);
        ornaments.remove(hanging);
      }
      cordGeometry.dispose();
      cordMaterial.dispose();
      renderer.dispose();
      return;
    }
    const delta=Math.min(.05,(now-(previousTime??now))/1000);
    previousTime=now;
    if(!reduced.matches&&!document.hidden){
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
    }else{
      disposeModel(decoration);
    }
  }

  const ornamentLoads=[];
  let activeOrnamentLoads=0;
  function loadOrnaments(){
    while(activeOrnamentLoads<4&&ornamentLoads.length&&target.isConnected){
      const {hanging,holder,url,size}=ornamentLoads.shift();
      if(hanging.parent!==ornaments)continue;
      activeOrnamentLoads++;
      loader.loadAsync(url).then(({scene:asset})=>{
        if(!target.isConnected||hanging.parent!==ornaments){
          disposeModel(asset);
          return;
        }
        const decoration=alignTripoOrnament(asset);
        decoration.scale.setScalar(size);
        const [previous]=holder.children;
        holder.remove(previous);
        disposeDecoration(previous);
        holder.add(decoration);
        renderer.render(scene,camera);
      }).catch(error=>console.warn('冬の飾りのGLBを読み込めませんでした。',url,error))
        .finally(()=>{
          activeOrnamentLoads--;
          loadOrnaments();
        });
    }
  }

  return (items,nextRound,animate,complete)=>{
    count.textContent=items.length+' 個';
    if(nextRound!==roundId||items.length<ornaments.children.length){
      ornamentLoads.length=0;
      for(const hanging of [...ornaments.children]){
        disposeDecoration(hanging.children[0].children[0]);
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
      const slot=anchor(index);
      const isSnowflake=item.name==='雪の結晶';
      const decoration=makeOrnament(item);
      const size=(index<50?.46:.34)*(isSnowflake?1.12:1);
      const cordLength=.14+Math.min(.4,Math.floor(index/50)*.34);
      const hanging=new THREE.Group();
      hanging.position.set(slot.x,slot.y,slot.z);
      hanging.rotation.y=Math.atan2(slot.x,slot.z);
      const cord=new THREE.Mesh(cordGeometry,cordMaterial);
      cord.position.y=-cordLength/2;
      cord.scale.y=cordLength;
      const holder=new THREE.Group();
      holder.position.y=-cordLength;
      decoration.position.y=-size*(isSnowflake?.46:.35);
      decoration.scale.set(size,size,1);
      holder.add(decoration);
      hanging.add(holder,cord);
      ornaments.add(hanging);
      const url=isSnowflake&&snowflake2D?null:tripoOrnamentUrl(item);
      if(url)ornamentLoads.push({hanging,holder,url,size});
    });
    loadOrnaments();
    if(items.length&&items.length>from){
      const {x,z}=anchor(items.length-1);
      const desired=-Math.atan2(x,z);
      if(reduced.matches){
        tree.rotation.y=desired;
      }else if(animate){
        aimAt(x,z);
        if(complete)finishAt=performance.now()+20000;
      }
    }
    renderer.render(scene,camera);
  };
}
