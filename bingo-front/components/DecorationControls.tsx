'use client';

import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import type { Animal, DecorationStatus } from '../../shared/types';
import { decorate, cursorColor, phoneDecorationToken } from '../lib/decoration';
import { message } from '../lib/client';
import { Art, ErrorNotice, Modal } from './common';

export interface OpenedDecoration {item:Animal;roundId:string;card:string[];nickname:string}

export function DecorationControls({roundId,drawNumber,holes}:{roundId:string;drawNumber:number;holes:OpenedDecoration[]}){
  const [status,setStatus]=useState<DecorationStatus|null>(null);
  const [offered,setOffered]=useState<Animal|null>(null);
  const [choosing,setChoosing]=useState(false);
  const [playing,setPlaying]=useState<Animal|null>(null);
  const [error,setError]=useState('');
  const seenHoles=useRef(new WeakSet<OpenedDecoration>());
  const pending=useRef<Promise<void>>(Promise.resolve());
  const currentStatus=status?.drawNumber===drawNumber?status:null;

  useEffect(()=>{
    let active=true;
    setError('');
    void decorate<DecorationStatus|null>({action:'status',roundId,token:phoneDecorationToken()})
      .then(value=>{if(active)setStatus(previous=>
        previous?.roundId===roundId&&previous.drawNumber>=(value?.drawNumber??drawNumber)?previous:value);})
      .catch(error=>{if(active)setError(message(error));});
    return ()=>{active=false;};
  },[roundId,drawNumber]);

  useEffect(()=>{
    const opened=holes.filter(hole=>hole.roundId===roundId&&!seenHoles.current.has(hole));
    if(!opened.length)return;
    for(const hole of opened)seenHoles.current.add(hole);
    let active=true;
    pending.current=pending.current.then(async()=>{
      let offer:Animal|null=null;
      for(const {item,card,nickname} of opened){
        try{
          const state=await decorate<DecorationStatus>({
            action:'hole',roundId,card,nickname,itemId:item.id,token:phoneDecorationToken(),
          });
          if(!active)continue;
          setStatus(previous=>previous&&previous.drawNumber>state.drawNumber?previous:state);
          if(!offer&&!state.used&&state.earned.some(earned=>earned.id===item.id))offer=item;
        }catch(error){if(active)setError(message(error));}
      }
      if(offer&&active)setOffered(offer);
    });
    return ()=>{active=false;};
  },[holes,roundId]);

  function start(item:Animal){
    setOffered(null);setChoosing(false);setPlaying(item);setError('');
  }

  return <>
    <ErrorNotice error={error}/>
    {currentStatus?.used?<p className="muted" role="status">今回の抽選では飾り付け済みです。次の抽選でまた投げられます。</p>
      :Boolean(currentStatus?.earned.length)&&<button type="button" onClick={()=>setChoosing(true)}>飾り付けをする（候補 {currentStatus?.earned.length} 個）</button>}
    {offered&&!playing&&currentStatus&&!currentStatus.used&&<Modal title="この飾りをツリーに飾りますか？" onClose={()=>setOffered(null)}>
      <div className="decoration-choice"><Art item={offered}/><span>{offered.name}</span></div>
      <div className="row"><form method="dialog"><button>あとで</button></form>
        <button type="button" className="primary" onClick={()=>start(offered)}>飾る</button></div>
    </Modal>}
    {choosing&&!playing&&currentStatus&&!currentStatus.used&&<Modal title="投げる飾りを選ぶ" onClose={()=>setChoosing(false)}>
      <div className="decoration-options">{currentStatus.earned.map(item=>
        <button key={item.id} className="decoration-choice" type="button" onClick={()=>start(item)}>
          <Art item={item}/><span>{item.name}</span>
        </button>)}</div>
      <form method="dialog"><button>閉じる</button></form>
    </Modal>}
    {playing&&currentStatus&&!currentStatus.used&&<DecorationController item={playing} status={currentStatus}
      onClose={()=>setPlaying(null)} onPlaced={value=>{setStatus(value);setPlaying(null);setOffered(null);}}/>}
  </>;
}

function DecorationController({item,status,onClose,onPlaced}:{
  item:Animal;status:DecorationStatus;onClose:()=>void;onPlaced:(value:DecorationStatus)=>void;
}){
  const [target,setTarget]=useState<string|null>(null);
  const [full,setFull]=useState(false);
  const [error,setError]=useState('');
  const [sending,setSending]=useState(false);
  const origin=useRef({x:.5,y:.5,revision:Date.now()*100});
  const drag=useRef<{id:number;x:number;y:number;startedAt:number;startX:number;startY:number;moved:boolean}|null>(null);
  const lastTap=useRef<{at:number;x:number;y:number}|null>(null);
  const refreshAim=useRef<(()=>void)|null>(null);
  const sendingRef=useRef(false);
  const {roundId,drawNumber,number}=status;
  useEffect(()=>{
    let closed=false;
    let inFlight=false;
    let refreshPending=false;
    let interval=100;
    let timer:ReturnType<typeof setTimeout>;
    const token=phoneDecorationToken();
    async function aim(){
      inFlight=true;
      const position={...origin.current};
      try{
        const result=await decorate<{target:string|null;full:boolean;activeCursors?:number}>({action:'aim',roundId,drawNumber,token,...position});
        if(result.activeCursors!==undefined)interval=result.activeCursors>=10?200:100;
        if(!closed&&position.revision===origin.current.revision&&!sendingRef.current){
          setTarget(result.target);setFull(result.full);
        }
      }catch{
        if(!closed)setTarget(null);
      }finally{
        inFlight=false;
        if(!closed){
          const delay=refreshPending?0:drag.current?interval:interval===200?400:100;
          refreshPending=false;
          timer=setTimeout(aim,delay);
        }
      }
    }
    refreshAim.current=()=>{
      if(inFlight){
        refreshPending=true;
      }else{
        clearTimeout(timer);
        void aim();
      }
    };
    void aim();
    return ()=>{
      closed=true;clearTimeout(timer);refreshAim.current=null;
      void decorate({action:'leave',roundId,drawNumber,token,revision:origin.current.revision}).catch(()=>{});
    };
  },[roundId,drawNumber]);

  function begin(event:PointerEvent<HTMLDivElement>){
    if(drag.current||sendingRef.current)return;
    drag.current={id:event.pointerId,x:event.clientX,y:event.clientY,
      startedAt:performance.now(),startX:event.clientX,startY:event.clientY,moved:false};
    event.currentTarget.setPointerCapture(event.pointerId);
    refreshAim.current?.();
  }
  function end(event:PointerEvent<HTMLDivElement>){
    const gesture=drag.current;
    if(gesture?.id!==event.pointerId)return;
    drag.current=null;
    refreshAim.current?.();
    const {clientX:x,clientY:y}=event;
    const at=performance.now();
    if(event.type!=='pointerup'||event.pointerType!=='touch'||gesture.moved||
       at-gesture.startedAt>250||Math.hypot(x-gesture.startX,y-gesture.startY)>8){
      lastTap.current=null;
      return;
    }
    const previous=lastTap.current;
    if(previous&&at-previous.at<=350&&Math.hypot(x-previous.x,y-previous.y)<=24){
      lastTap.current=null;
      void launch();
    }else{
      lastTap.current={at,x,y};
    }
  }
  function move(event:PointerEvent<HTMLDivElement>){
    const gesture=drag.current;
    if(gesture?.id!==event.pointerId||sendingRef.current)return;
    if(!gesture.moved&&Math.hypot(event.clientX-gesture.startX,event.clientY-gesture.startY)<=8)return;
    gesture.moved=true;
    const area=event.currentTarget.getBoundingClientRect();
    const clamp=(n:number)=>Math.min(.98,Math.max(.02,n));
    const x=clamp(origin.current.x+(event.clientX-gesture.x)/Math.max(area.width,1));
    const y=clamp(origin.current.y+(event.clientY-gesture.y)/Math.max(area.height,1));
    gesture.x=event.clientX;
    gesture.y=event.clientY;
    if(x===origin.current.x&&y===origin.current.y)return;
    origin.current={x,y,revision:origin.current.revision+1};
    setTarget(null);setError('');
  }

  async function launch(){
    if(!target||sendingRef.current)return;
    sendingRef.current=true;setSending(true);setError('');
    try{
      onPlaced(await decorate<DecorationStatus>({
        action:'throw',roundId,drawNumber,token:phoneDecorationToken(),itemId:item.id,target,
      }));
    }catch(error){
      setError(message(error));setTarget(null);
    }finally{
      sendingRef.current=false;setSending(false);
    }
  }

  return <Modal title="会場のツリーに飾る" onClose={onClose}>
    <div className="decoration-choice"><Art item={item}/><strong>{item.name}</strong>
      <span className="decoration-number" style={{background:cursorColor(number)}}>#{number}</span></div>
    <p>会場スクリーンを見ながら、下の操作面をなぞって自分の十字を動かしてください。</p>
    <div className="decoration-pad" style={{borderColor:cursorColor(number)}}
      onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      onLostPointerCapture={end}>十字を動かす</div>
    <p>会場の木に十字を合わせたら、操作面をダブルタップするか、「投げる」を押してください。</p>
    {full&&<p role="status">ツリーの飾り付けが上限に達しました。</p>}
    <ErrorNotice error={error}/>
    <div className="row"><form method="dialog"><button disabled={sending}>あとで</button></form>
      <button type="button" className="primary" disabled={!target||sending} onClick={()=>void launch()}>投げる</button></div>
  </Modal>;
}
