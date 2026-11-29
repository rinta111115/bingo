export const spriteFrames=6;
export function spriteCountFor(source?:string | null){
  if(source?.endsWith('-sprite-hd-10.png'))return 10;
  if(!source?.startsWith('data:image/png;base64,'))return spriteFrames;
  const header=atob(source.slice(22,54));
  if(header.length<24)return spriteFrames;
  const view=new DataView(Uint8Array.from(header,c=>c.charCodeAt(0)).buffer);
  return view.getUint32(16)===view.getUint32(20)*10?10:spriteFrames;
}
export const groupDuration=1000;

function groupsFor(side:number){
  const positions=Array.from({length:side},(_,i)=>i);
  const cells=Array.from({length:side**2},(_,i)=>i);
  return [
    ...positions.map(row=>positions.map(column=>row*side+column)),
    ...positions.map(column=>positions.map(row=>row*side+column)),
    ...Array.from({length:side*2-1},(_,step)=>cells.filter(i=>Math.floor(i/side)+i%side===step)),
    ...Array.from({length:side*2-1},(_,step)=>cells.filter(i=>Math.floor(i/side)+(side-1-i%side)===step)),
  ];
}

export const spriteGroups=groupsFor(3);
export const cycleDuration=groupDuration*spriteGroups.length;
const largeGroups=groupsFor(4);
const groupsForCard=(side:number)=>side===4?largeGroups:spriteGroups;

export function spritePhase(elapsed:number,side=3){
  const duration=groupDuration*groupsForCard(side).length;
  return ((elapsed%duration)+duration)%duration;
}

export function spriteFrame(index:number,elapsed:number,side=3,count=spriteFrames){
  const phase=spritePhase(elapsed,side);
  const group=groupsForCard(side)[Math.floor(phase/groupDuration)];
  return group.includes(index)?Math.floor((phase%groupDuration)*count/groupDuration):0;
}

export function spriteGroupStyles(){
  return [3,4].flatMap(side=>[6,10].map(count=>{
    const groups=groupsForCard(side);
    const duration=groupDuration*groups.length;
    return Array.from({length:side**2},(_,index)=>{
      const keyframes=[];
      for(let group=0;group<groups.length;group++){
        const active=groups[group].includes(index);
        const frames=active?count:1;
        for(let frame=0;frame<frames;frame++){
          const percentage=(group+frame/count)*100/groups.length;
          keyframes.push(percentage+'%{transform:translateX('+(-frame*100/count)+'%)}');
        }
      }
      keyframes.push('100%{transform:translateX(0)}');
      const name='sprite-group-'+side+'-'+count+'-'+index;
      const root=side===4?'[data-card][data-card-side="4"] ':'';
      return root+'.sprite-strip.cycling.staggered[data-sprite-cell="'+index+'"][data-sprite-frames="'+count+'"]{animation:'+name+' '+duration+'ms steps(1,end) infinite;animation-delay:var(--sprite-phase)}\n'
        +'@keyframes '+name+'{'+keyframes.join('')+'}';
    }).join('\n');
  })).join('\n');
}
