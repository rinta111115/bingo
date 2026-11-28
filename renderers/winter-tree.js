import * as THREE from './vendor/three.module.min.js';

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
      const width=item.image?image.naturalWidth:image.naturalHeight;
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
  if(item.image||item.sprite){
    const image=new Image();
    image.onload=()=>paint(image);
    image.src=item.image||item.sprite;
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
        const icon=document.createElement(item.image?'img':'span');
        if(item.image){icon.src=item.image;icon.alt=item.name;}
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
  const key=new THREE.DirectionalLight(0xffdaa4,2.15);
  key.position.set(-4,7,5);
  scene.add(key);
  const snowGround=new THREE.Mesh(
    new THREE.CircleGeometry(4.4,64),
    new THREE.MeshStandardMaterial({color:0xc8daee,roughness:1}),
  );
  snowGround.rotation.x=-Math.PI/2;
  snowGround.position.y=-.05;
  scene.add(snowGround);
  const tree=buildTree();
  const ornaments=new THREE.Group();
  const cordGeometry=new THREE.CylinderGeometry(.012,.012,1,6);
  const cordMaterial=new THREE.MeshStandardMaterial({color:0xe6b968,metalness:.45,roughness:.45});
  tree.add(ornaments);
  scene.add(tree);

  function resize(){
    const width=viewport.clientWidth,height=viewport.clientHeight;
    if(!width||!height)return;
    const aspect=width/height;
    const halfHeight=Math.max(2.94,3.23/aspect);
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
  const observer=new ResizeObserver(resize);
  observer.observe(viewport);

  let roundId, previousTime, turnTo=null, holdUntil=0, finishAt=0;
  function tick(now){
    if(!target.isConnected){observer.disconnect();renderer.dispose();return;}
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

  return (items,nextRound,animate,complete)=>{
    count.textContent=items.length+' 個';
    if(nextRound!==roundId||items.length<ornaments.children.length){
      for(const hanging of [...ornaments.children]){
        const [sprite]=hanging.children;
        sprite.material.map.dispose();
        sprite.material.dispose();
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
      const slot=ornamentPosition(index);
      const sprite=makeOrnament(item);
      const size=index<50?.46:.34;
      const cordLength=.14+Math.min(.4,Math.floor(index/50)*.34);
      const hanging=new THREE.Group();
      hanging.position.set(slot.x,slot.y,slot.z);
      const cord=new THREE.Mesh(cordGeometry,cordMaterial);
      cord.position.y=-cordLength/2;
      cord.scale.y=cordLength;
      sprite.position.y=-cordLength-size*.35;
      sprite.scale.set(size,size,1);
      hanging.add(sprite,cord);
      ornaments.add(hanging);
    });
    if(items.length&&items.length>from){
      const {x,z}=ornamentPosition(items.length-1);
      const desired=-Math.atan2(x,z);
      if(reduced.matches){
        tree.rotation.y=desired;
      }else if(animate){
        const drift=desired-tree.rotation.y;
        turnTo=tree.rotation.y+Math.atan2(Math.sin(drift),Math.cos(drift));
        if(complete)finishAt=performance.now()+20000;
      }
    }
    renderer.render(scene,camera);
  };
}
