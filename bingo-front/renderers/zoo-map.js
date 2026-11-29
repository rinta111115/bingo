// Sprite centers and visitor waypoints follow the 850 × 637 map reference.
const mapWidth=850;
const mapHeight=637;
const habitats=[
  {name:'サバンナ',spots:[
    [1,82,244],[4,196,228,5.0],[21,158,83,5.1],[22,139,287],[23,137,160,4.4],
    [24,182,269],[36,231,185,4.1],[37,226,140,4.1],[38,69,176,4.1],
  ]},
  {name:'森と竹林',spots:[
    [2,455,127],[5,396,185],[6,519,160],[7,355,227],[10,455,230],
    [11,329,160],[27,494,265,3.9],[28,390,128,3.9],[30,405,268],[34,489,106,4.0],
    // Keep slots available for customized animals from older catalogs.
    [39,442,99,3.4],[40,489,196,3.6],
  ]},
  {name:'ふれあい広場',spots:[
    [3,664,190,4.2],[12,625,227,3.8],[13,713,211],[14,743,248],
    [15,774,221,3.8],[16,652,273],[17,707,287],[18,645,145],[19,727,161],[20,786,253],
    [41,688,159,3.5],[42,691,251,3.5],
  ]},
  {name:'水辺',spots:[
    [8,150,434,4.25],[29,105,502,4.8],[31,176,401,4.2],[32,64,520,5.1],
    [33,204,450,4.45],[43,72,471,4.6],[44,194,516,4.6],[51,151,475,4.7],
  ]},
  {name:'海と氷の島',spots:[
    [9,286,440,4.4],[35,394,527,5.2],[45,303,485,4.5],[46,397,439,5.6],
    [47,320,411,4.8],[52,469,480,4.7],[53,514,512,4.2],
  ]},
  {name:'乾いた大地',spots:[
    [25,649,454,5.0],[26,780,490,5.0],[48,629,514,4.3],[49,740,449,4.1],
    [50,700,535,4.3],[54,750,527,4.2],
  ]},
];
export const zooLocations=new Map(habitats.flatMap(habitat=>habitat.spots.map(([number,x,y,size=4.45])=>[
  'animal-'+number,{territory:habitat.name,x:x/mapWidth*100,y:y/mapHeight*100,size},
])));

const visitorRoute=[
  [419,595,'海と氷の島'],[367,594],[321,587],[283,575],[259,570],
  [225,587],[184,595],[146,595,'水辺'],[107,595],[75,587],[45,573],
  [25,552],[12,523],[10,497],[12,467],[13,438],[12,408],[19,385],
  [35,366],[62,352],[93,349],[133,352],[169,351,'サバンナ'],
  [202,355],[232,362],[269,363],[292,351],[318,346],[351,348],
  [383,351],[416,351,'森と竹林'],[454,352],[490,350],[521,359],
  [553,365],[585,367],[615,358],[646,352],[686,352,'ふれあい広場'],
  [720,352],[752,351],[786,350],[812,360],[829,379],[838,404],
  [839,436],[833,468],[834,501],[837,526],[828,548],[808,570],
  [779,584],[742,592],[700,595,'乾いた大地'],[658,595],[624,589],
  [596,578],[576,573],[550,584],[518,592],[479,595],[449,595],
].map(([x,y,territory])=>[x/mapWidth*100,y/mapHeight*100,territory]);

function pickVisitorAnimal(animals,territory){
  const choices=territory
    ? animals.filter(item=>zooLocations.get(item.id)?.territory===territory)
    : animals;
  return choices[Math.floor(Math.random()*choices.length)];
}

function createVisitor(reducedMotion,onCall,onPosition,signal){
  let node=null,roundId,animals=[],step=0,timer=null,started=false;
  function stop(){
    clearTimeout(timer);
    timer=null;
  }
  function place(index,duration){
    const [x,y]=visitorRoute[index];
    node.style.setProperty('--visitor-travel',duration+'ms');
    node.style.left=x+'%';
    node.style.top=y+'%';
  }
  function speak(text){
    const bubble=node.querySelector('[data-zoo-speech]');
    bubble.textContent=text;
    bubble.hidden=!text;
  }
  function faceUp(){
    node.classList.remove('visitor-walking');
    node.style.setProperty('--visitor-direction','1');
  }
  function greet(item){
    if(!item)return 0;
    faceUp();
    speak(item.name+'だ！');
    return onCall(item.id);
  }
  function walk(){
    if(!node?.isConnected||reducedMotion.matches)return;
    const previous=visitorRoute[step];
    const next=(step+1)%visitorRoute.length;
    const [x,y,territory]=visitorRoute[next];
    const duration=Math.round(Math.hypot(x-previous[0],(y-previous[1])*637/850)*180);
    const dx=x-previous[0],dy=y-previous[1];
    const direction=Math.abs(dx)>Math.abs(dy)*.75
      ? (dx<0?2:3)
      : (dy<0?1:0);
    node.style.setProperty('--visitor-direction',direction);
    node.classList.add('visitor-walking');
    speak('');
    onPosition([(previous[0]+x)/2,(previous[1]+y)/2]);
    place(next,duration);
    timer=setTimeout(()=>{
      if(!node?.isConnected)return;
      step=next;
      onPosition(visitorRoute[step]);
      const pause=territory?greet(pickVisitorAnimal(animals,territory)):0;
      timer=setTimeout(walk,pause);
    },duration);
  }
  function schedule(){
    stop();
    if(!node?.isConnected)return;
    faceUp();
    place(step,0);
    onPosition(visitorRoute[step]);
    if(reducedMotion.matches){
      const item=pickVisitorAnimal(animals);
      speak(item?item.name+'だ！':'まだだれもいないね');
      return;
    }
    const territory=visitorRoute[step][2];
    const pause=territory?greet(pickVisitorAnimal(animals,territory)):0;
    const intro=!started&&!animals.length;
    if(!pause)speak(intro?'まだだれもいないね':'');
    started=true;
    // Commit the starting position before applying the first transition.
    timer=setTimeout(walk,pause||(intro?1450:80));
  }
  reducedMotion.addEventListener('change',schedule,{signal});
  return function showVisitor(nextNode,nextAnimals,nextRound){
    if(!nextNode){
      stop();
      node=null;
      return;
    }
    const reset=nextRound!==roundId;
    const moved=node!==nextNode;
    animals=nextAnimals;
    if(reset){
      step=0;
      started=false;
      roundId=nextRound;
    }
    node=nextNode;
    if(reset||moved)schedule();
    else if(reducedMotion.matches){
      const item=pickVisitorAnimal(animals);
      speak(item?item.name+'だ！':'まだだれもいないね');
    }
  };
}

export function createZooMap(renderAnimal) {
  let target=null,timer=null,cursor=0,roundId,animals=[],mode='single';
  const active=new Set();
  const areas=new Map();
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const events=new AbortController();
  let called=null,nearbyArea=null,visitorPosition=visitorRoute[0];
  const residents=new Map();
  const showVisitor=createVisitor(reducedMotion,id=>{
    if(mode!=='single')return 1750;
    const resident=residents.get(id);
    if(!resident)return 1750;
    const sprite=resident.querySelector('.sprite-strip');
    const duration=loopDuration(sprite)*2;
    called={id,start:performance.now(),duration};
    cycle();
    return duration;
  },point=>{
    visitorPosition=point;
    if(mode==='nearby'&&updateNearbyArea())cycle();
  },events.signal);
  function updateNearbyArea(){
    const [x,y,territory]=visitorPosition;
    let next=areas.has(territory)?territory:null;
    if(!next){
      let closest=Infinity;
      for(const [viewX,viewY,area] of visitorRoute){
        if(!areas.has(area))continue;
        const distance=Math.hypot((viewX-x)*mapWidth,(viewY-y)*mapHeight);
        if(distance<closest){closest=distance;next=area;}
      }
    }
    if(next===nearbyArea)return false;
    nearbyArea=next;
    return true;
  }
  function loopDuration(sprite){
    return sprite?(sprite.dataset.spriteFrames==='10'?1200:1000):900;
  }
  function stop(){
    clearTimeout(timer);
    timer=null;
    for(const resident of active){
      resident.classList.remove('zoo-moving','zoo-called','zoo-looping');
      resident.style.removeProperty('--zoo-motion-delay');
      resident.querySelector('.sprite-strip')?.classList.remove('cycling');
    }
    active.clear();
  }
  function currentAnimals(){
    if(mode==='all')return animals;
    if(mode==='nearby')return areas.get(nearbyArea)??[];
    if(mode==='area'){
      return Array.from(areas.values(),group=>group[cursor%group.length]);
    }
    return [called?animals.find(item=>item.id===called.id):animals[cursor%animals.length]];
  }
  function cycle(){
    stop();
    if(!target?.isConnected||!animals.length||reducedMotion.matches)return;
    const elapsed=called?performance.now()-called.start:0;
    if(called&&elapsed>=called.duration)called=null;
    let delay=0;
    for(const item of currentAnimals()){
      const resident=residents.get(item?.id);
      if(!resident)continue;
      const named=mode==='single'&&item.id===called?.id;
      const sprite=resident.querySelector('.sprite-strip');
      active.add(resident);
      resident.classList.add('zoo-moving');
      if(named){
        resident.classList.add('zoo-called');
        resident.style.setProperty('--zoo-motion-delay',-elapsed+'ms');
      }else if(mode==='all'||mode==='nearby'){
        resident.classList.add('zoo-looping');
      }
      if(sprite){
        sprite.style.setProperty('--sprite-phase',named?-elapsed+'ms':'0ms');
        sprite.classList.add('cycling');
      }
      delay=Math.max(delay,loopDuration(sprite)+(loopDuration(sprite)===1200?0:100));
    }
    if((mode==='all'||mode==='nearby')&&!called)return;
    timer=setTimeout(()=>{
      if(!called)cursor++;
      cycle();
    },called?Math.max(1,called.duration-elapsed):delay);
  }
  reducedMotion.addEventListener('change',cycle,{signal:events.signal});
  function showZoo(nextTarget,nextAnimals=[],nextRound,nextMode='single'){
    stop();
    target=nextTarget;
    residents.clear();
    areas.clear();
    if(!target){
      called=null;
      nearbyArea=null;
      visitorPosition=visitorRoute[0];
      showVisitor(null,[],nextRound);
      return;
    }
    if(roundId!==nextRound){cursor=0;called=null;roundId=nextRound;}
    if(mode!==nextMode){mode=nextMode;cursor=0;called=null;}
    animals=nextAnimals;
    if(called&&!animals.some(item=>item.id===called.id))called=null;
    target.querySelector('[data-zoo-total]').textContent=animals.length+' 匹';
    const positions=target.querySelector('[data-zoo-positions]');
    const overflow=target.querySelector('[data-zoo-overflow]');
    const extra=overflow.querySelector('[data-zoo-extra]');
    positions.replaceChildren();
    extra.replaceChildren();
    animals.forEach(item=>{
      const location=zooLocations.get(item.id);
      const area=location?.territory??'ふれあい広場';
      if(!areas.has(area))areas.set(area,[]);
      areas.get(area).push(item);
      const resident=document.createElement('div');
      resident.className='zoo-resident';
      residents.set(item.id,resident);
      resident.setAttribute('role','img');
      resident.setAttribute('aria-label',item.name+'、'+(location?.territory??'ふれあい広場'));
      resident.title=item.name;
      resident.append(renderAnimal(item));
      if(location){
        resident.style.left=location.x+'%';
        resident.style.top=location.y+'%';
        resident.style.width=location.size+'%';
        positions.append(resident);
      }else{
        const label=document.createElement('span');
        label.textContent=item.name;
        resident.append(label);
        extra.append(resident);
      }
    });
    overflow.hidden=!extra.childElementCount;
    showVisitor(target.querySelector('[data-zoo-visitor]'),animals,nextRound);
    if(mode==='nearby')updateNearbyArea();
    cycle();
  }
  return Object.assign(showZoo,{dispose(){
    events.abort();
    showZoo(null);
  }});
}
