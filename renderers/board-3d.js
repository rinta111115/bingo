import { spriteFrame, spriteFrames, groupDuration } from '../src/domain/sprite-motion';
import * as THREE from './vendor/three.module.min.js';

const tilt=-THREE.MathUtils.degToRad(55);
const spacing=3;
const cutWidth=0.87;
const cutSide=0.82;

function arch(path,x=0,y=0,width=cutWidth) {
  path.moveTo(x-width,y);
  path.lineTo(x-width,y+cutSide);
  path.quadraticCurveTo(x-width,y+cutSide+width,x,y+cutSide+width);
  path.quadraticCurveTo(x+width,y+cutSide+width,x+width,y+cutSide);
  path.lineTo(x+width,y);
  path.closePath();
  return path;
}

function paperShape(openings,side) {
  const paper=new THREE.Shape();
  const radius=.24, edge=side*spacing/2-.02;
  paper.moveTo(-edge+radius,-edge);
  paper.lineTo(edge-radius,-edge);
  paper.quadraticCurveTo(edge,-edge,edge,-edge+radius);
  paper.lineTo(edge,edge-radius);
  paper.quadraticCurveTo(edge,edge,edge-radius,edge);
  paper.lineTo(-edge+radius,edge);
  paper.quadraticCurveTo(-edge,edge,-edge,edge-radius);
  paper.lineTo(-edge,-edge+radius);
  paper.quadraticCurveTo(-edge,-edge,-edge+radius,-edge);
  if(openings){
    for(let i=0;i<side**2;i++){
      const {x,y}=cellPosition(i,side);
      paper.holes.push(arch(new THREE.Path(),x,y-.5));
    }
  }
  return paper;
}

function cellPosition(index,side) {
  const mid=(side-1)/2;
  return {x:(index%side-mid)*spacing,y:(mid-Math.floor(index/side))*spacing};
}

function textureSurface(width,height,paint) {
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  const paintSurface=(...args)=>{
    context.clearRect(0,0,width,height);
    paint(context,width,height,...args);
    texture.needsUpdate=true;
  };
  return {texture,paint:paintSurface};
}

export function createBoard3D(cells,{punch,winter,spriteEpoch}) {
  const cardSide=Math.sqrt(cells.length);
  const edgeOfBoard=cardSide*spacing/2;
  const view=edgeOfBoard+.3;
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-view,view,view,-view,.1,40);

  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setClearColor(0x000000,0);
  renderer.domElement.setAttribute('aria-hidden','true');

  const shade=new THREE.HemisphereLight(0xfff8e6,0xb7af9c,2.1);
  const light=new THREE.DirectionalLight(0xffffff,1.45);
  light.position.set(-4,6,8);
  scene.add(shade,light);
  const front=winter?0xe9f2f7:0xfff5dc;
  const edge=winter?0x809da9:0xa78d65;
  const outline=winter?0x27689d:0x9b6015;
  const surface=new THREE.MeshLambertMaterial({color:front});
  const side=new THREE.MeshLambertMaterial({color:edge});
  renderer.shadowMap.enabled=punch;
  if(punch){
    light.castShadow=true;
    light.shadow.mapSize.set(512,512);
    Object.assign(light.shadow.camera,{left:-view-1,right:view+1,top:view+1,bottom:-view-1,far:24});
    light.shadow.normalBias=.018;
    const backing=new THREE.Mesh(new THREE.ShapeGeometry(paperShape(false,cardSide)),new THREE.ShadowMaterial({opacity:.21}));
    backing.position.z=-1.85;
    backing.receiveShadow=true;
    scene.add(backing);
  }
  const paperGeometry=new THREE.ExtrudeGeometry(paperShape(punch,cardSide),{
    depth:.13,bevelEnabled:false,curveSegments:14,
  });
  const paper=new THREE.Mesh(paperGeometry,[surface,side]);
  paper.castShadow=punch;
  paper.receiveShadow=punch;
  scene.add(paper);

  const flapShape=arch(new THREE.Shape(),0,0,cutWidth-.028);
  const flapGeometry=new THREE.ExtrudeGeometry(flapShape,{depth:.065,bevelEnabled:false,curveSegments:14});
  const artGeometry=new THREE.PlaneGeometry(1.42,1.22);
  const nameGeometry=new THREE.PlaneGeometry(2.65,.44);
  const stampGeometry=new THREE.PlaneGeometry(2.12,1.18);
  let frame=0;
  let disposed=false;
  let host=null;
  let hostEvents=null;
  let firstPaint=0;
  let spriteTick=0;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let pointer=null;
  let dragged=false;
  const initialPitch=-.145;
  let pitch=initialPitch;
  let yaw=0;
  const raycaster=new THREE.Raycaster();
  const cardPlane=new THREE.Plane(new THREE.Vector3(0,0,1),-.13);
  const hit=new THREE.Vector3();

  function orientCamera(){
    const radius=15.2;
    camera.position.set(radius*Math.sin(yaw)*Math.cos(pitch),radius*Math.sin(pitch),radius*Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld();
  }
  orientCamera();

  function resetView(){
    pitch=initialPitch;
    yaw=0;
    orientCamera();
    render();
  }

  function beginDrag(event){
    if(pointer||!event.isPrimary||event.button!==0)return;
    dragged=false;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,pitch,yaw};
    host.setPointerCapture(event.pointerId);
  }

  function moveDrag(event){
    if(pointer?.id!==event.pointerId)return;
    const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y;
    if(!dragged&&Math.hypot(dx,dy)<8)return;
    dragged=true;
    host.classList.add('dragging');
    yaw=THREE.MathUtils.clamp(pointer.yaw-dx*.008,-.63,.63);
    pitch=THREE.MathUtils.clamp(pointer.pitch+dy*.008,-.63,.53);
    orientCamera();
    render();
  }

  function endDrag(event){
    if(pointer?.id!==event.pointerId)return;
    pointer=null;
    host.classList.remove('dragging');
  }

  function tapCell(event){
    if(event.detail===0)return;
    if(dragged){
      event.stopPropagation();
      return;
    }
    const bounds=renderer.domElement.getBoundingClientRect();
    const point=new THREE.Vector2((event.clientX-bounds.left)*2/bounds.width-1,1-(event.clientY-bounds.top)*2/bounds.height);
    raycaster.setFromCamera(point,camera);
    if(!raycaster.ray.intersectPlane(cardPlane,hit))return;
    const column=Math.floor((hit.x+edgeOfBoard)/spacing);
    const row=Math.floor((edgeOfBoard-hit.y)/spacing);
    if(column<0||column>=cardSide||row<0||row>=cardSide)return;
    host.querySelector('[data-action="play:'+ (row*cardSide+column) +'"]')?.click();
  }

  const render=()=>{if(!disposed&&host?.isConnected)renderer.render(scene,camera);};
  function textPlane(geometry,texture) {
    const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});
    return new THREE.Mesh(geometry,material);
  }

  const models=cells.map((item,index)=>{
    const {x,y}=cellPosition(index,cardSide);
    const pivot=new THREE.Group();
    pivot.position.set(x,y-.5,.073);
    scene.add(pivot);
    if(punch){
      const flap=new THREE.Mesh(flapGeometry,[surface,side]);
      flap.castShadow=true;
      flap.receiveShadow=true;
      pivot.add(flap);
    }

    const illustration=textureSurface(256,224,(ctx,w,h,image,frame)=>{
      if(image&&frame!==undefined){
        const size=Math.min(w,h);
        const width=image.height;
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(image,frame*width,0,width,image.height,(w-size)/2,(h-size)/2,size,size);
        ctx.imageSmoothingEnabled=true;
      }else if(image){
        const scale=Math.min(w/image.width,h/image.height);
        const iw=image.width*scale,ih=image.height*scale;
        ctx.drawImage(image,(w-iw)/2,(h-ih)/2,iw,ih);
      }else{
        ctx.font='155px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(item.emoji||'',w/2,h/2);
      }
    });
    illustration.paint();
    const picture=textPlane(artGeometry,illustration.texture);
    picture.position.set(0,.79,.066);
    pivot.add(picture);
    const artwork={image:null,sheet:null,key:null,active:false};
    function loadImage(src,key){
      if(!src)return;
      const image=new Image();
      image.onload=()=>{
        if(disposed)return;
        artwork[key]=image;
        if(paintSprite(model,performance.now()))render();
      };
      image.src=src;
    }
    function paintFrame(now){
      return paintSprite(model,now);
    }
    const model={item,index,pivot,picture,artwork,illustration,paintFrame,mark:null,target:0};
    loadImage(item.image,'image');
    loadImage(item.sprite,'sheet');

    const title=textureSurface(512,84,(ctx,w,h)=>{
      ctx.fillStyle='#25352d';ctx.font='bold 45px sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(item.name,w/2,h/2,w-16);
    });
    title.paint();
    const titleMesh=textPlane(nameGeometry,title.texture);
    titleMesh.position.set(x,y-.89,.136);
    scene.add(titleMesh);

    const stamp=textureSurface(384,216,(ctx,w,h,mark)=>{
      ctx.fillStyle='#fff0e7ef';ctx.strokeStyle='#a9362b';ctx.lineWidth=9;
      ctx.beginPath();ctx.ellipse(w/2,h/2,w/2-10,h/2-10,0,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle='#a9362b';ctx.font='bold 47px sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(mark,w/2,h/2,w-48);
    });
    const stampMesh=textPlane(stampGeometry,stamp.texture);
    stampMesh.position.set(x,y+.34,.16);
    // CSS rotates clockwise in screen coordinates; world Y points up.
    stampMesh.rotation.z=THREE.MathUtils.degToRad(13);
    // Draw the translucent ink over artwork regardless of camera angle.
    stampMesh.renderOrder=10;
    stampMesh.visible=false;
    scene.add(stampMesh);

    const outlinePoints=punch
      ? arch(new THREE.Path()).getPoints(16).slice(0,-1)
      : new THREE.EllipseCurve(0,.8,.91,.71).getPoints(48);
    const points=outlinePoints.map(point=>new THREE.Vector3(x+point.x,y-.5+point.y,.144));
    const cutGeometry=new THREE.BufferGeometry().setFromPoints(points);
    const cutMaterial=new THREE.LineBasicMaterial({color:edge});
    const cutLine=new THREE.Line(cutGeometry,cutMaterial);
    cutLine.visible=punch;
    scene.add(cutLine);
    return Object.assign(model,{stampMesh,stamp,cutLine});
  });

  function paintSprite(model,now){
    const {artwork,illustration}=model;
    const useSheet=Boolean(artwork.sheet);
    const frame=artwork.active&&!reducedMotion.matches?spriteFrame(model.index,now-spriteEpoch,cardSide,useSheet?artwork.sheet.width/artwork.sheet.height:spriteFrames):0;
    const key=useSheet?'sprite-'+frame:artwork.image?'image':'emoji';
    if(artwork.key===key)return false;
    artwork.key=key;
    if(useSheet)illustration.paint(artwork.sheet,frame);
    else illustration.paint(artwork.image);
    return true;
  }

  function drawSprites(now){
    spriteTick=0;
    let changed=false,active=false;
    for(const model of models){
      changed=model.paintFrame(now)||changed;
      active=active||(model.artwork.active&&Boolean(model.item.sprite));
    }
    if(changed)render();
    if(active&&!reducedMotion.matches){
      const elapsed=Math.max(0,now-spriteEpoch);
      const nextFrame=Math.min(...[spriteFrames,10].map(count=>{
        const duration=groupDuration/count;
        return (Math.floor(elapsed/duration)+1)*duration;
      }));
      spriteTick=setTimeout(()=>drawSprites(performance.now()),Math.max(8,nextFrame-elapsed+2));
    }
  }

  const winMaterial=new THREE.MeshBasicMaterial({color:0xbb8319,transparent:true,opacity:.7,depthWrite:false});
  const winGeometry=new THREE.PlaneGeometry(1,.058);
  const winLines=Array.from({length:cardSide*2+2},()=>{
    const line=new THREE.Mesh(winGeometry,winMaterial);
    line.visible=false;
    scene.add(line);
    return line;
  });
  const observer=new ResizeObserver(resize);
  function resize(){
    if(!host?.clientWidth||!host.clientHeight)return;
    renderer.setSize(host.clientWidth,host.clientHeight,false);
    render();
  }

  function attach(nextHost) {
    if(host===nextHost){
      if(renderer.domElement.parentElement!==host){
        host.prepend(renderer.domElement);
        resize();
        cancelAnimationFrame(firstPaint);
        firstPaint=requestAnimationFrame(resize);
      }
      return;
    }
    observer.disconnect();
    hostEvents?.abort();
    cancelAnimationFrame(firstPaint);
    pointer=null;
    host=nextHost;
    hostEvents=new AbortController();
    const events={signal:hostEvents.signal};
    host.addEventListener('pointerdown',beginDrag,events);
    host.addEventListener('pointermove',moveDrag,events);
    host.addEventListener('pointerup',endDrag,events);
    host.addEventListener('pointercancel',endDrag,events);
    host.addEventListener('lostpointercapture',endDrag,events);
    host.addEventListener('click',tapCell,events);
    host.prepend(renderer.domElement);
    observer.observe(host);
    resize();
    firstPaint=requestAnimationFrame(resize);
  }

  function update({marks,drawnIds,won},animate) {
    cancelAnimationFrame(frame);
    const motion=animate&&!reducedMotion.matches;
    const stamped=[];
    const starts=models.map((model,i)=>{
      const eligible=drawnIds.has(model.item.id);
      const mark=eligible?marks[i]:null;
      model.target=punch&&mark?tilt:0;
      model.artwork.active=!mark;
      model.paintFrame(performance.now());
      model.cutLine.visible=punch||(eligible&&!mark);
      model.cutLine.material.color.set(eligible&&!mark?outline:edge);
      model.picture.material.opacity=eligible?1:.78;
      model.stampMesh.visible=!punch&&Boolean(mark);
      model.stampMesh.scale.set(1,1,1);
      if(mark&&!punch&&mark!==model.mark){
        model.stamp.paint(mark);
        if(motion)stamped.push(model.stampMesh);
      }
      model.mark=mark;
      return model.pivot.rotation.x;
    });
    if(!spriteTick)drawSprites(performance.now());
    winLines.forEach((mesh,i)=>{
      const line=won[i];
      mesh.visible=Boolean(line);
      if(!line)return;
      const first=cellPosition(line[0],cardSide),last=cellPosition(line.at(-1),cardSide);
      const dx=last.x-first.x,dy=last.y-first.y;
      mesh.position.set((first.x+last.x)/2,(first.y+last.y)/2,.2);
      mesh.scale.x=Math.hypot(dx,dy);
      mesh.rotation.z=Math.atan2(dy,dx);
    });
    if(!motion||(!stamped.length&&models.every((model,i)=>model.target===starts[i]))){
      models.forEach(model=>{model.pivot.rotation.x=model.target;});
      render();
      return;
    }
    for(const stamp of stamped)stamp.scale.set(1.12,1.12,1);
    render();
    const start=performance.now();
    function tick(now){
      const progress=Math.min((now-start)/370,1);
      const eased=1-(1-progress)**3;
      models.forEach((model,i)=>{model.pivot.rotation.x=THREE.MathUtils.lerp(starts[i],model.target,eased);});
      for(const stamp of stamped){
        const scale=1+.12*(1-Math.min(progress*2.4,1))**2;
        stamp.scale.set(scale,scale,1);
      }
      render();
      if(progress<1)frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }

  function capture(){
    const width=host.clientWidth,height=host.clientHeight;
    const pixelRatio=renderer.getPixelRatio();
    try{
      renderer.setPixelRatio(1);
      const scale=1200/Math.max(width,height);
      renderer.setSize(Math.round(width*scale),Math.round(height*scale),false);
      render();
      return renderer.domElement.toDataURL('image/png');
    }finally{
      renderer.setPixelRatio(pixelRatio);
      resize();
    }
  }

  reducedMotion.addEventListener('change',motionChanged);

  function motionChanged(){
    if(spriteTick)clearTimeout(spriteTick);
    drawSprites(performance.now());
  }

  function dispose() {
    disposed=true;
    reducedMotion.removeEventListener('change',motionChanged);
    cancelAnimationFrame(frame);
    clearTimeout(spriteTick);
    cancelAnimationFrame(firstPaint);
    hostEvents?.abort();
    observer.disconnect();
    const resources=new Set();
    scene.traverse(object=>{
      if(object.geometry)resources.add(object.geometry);
      for(const material of [object.material].flat().filter(Boolean)){
        resources.add(material);
        if(material.map)resources.add(material.map);
      }
    });
    resources.add(flapGeometry);
    resources.forEach(resource=>resource.dispose());
    light.shadow.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }

  return {attach,update,dispose,resetView,capture};
}
