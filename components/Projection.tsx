'use client';

import { useEffect, useRef, useState } from 'react';
import type { Animal, DrawResult, Theme } from '../src/domain/types';
import { animateDraw, getCatalog, sleep, themes, watchDraw } from '../src/interface/client';
import type { Artwork } from '../src/interface/client';
import { DrawStage } from './common';
import { Zoo } from './Zoo';

const empty: Animal[] = [];

function WinterTree({result,animate}:{result:DrawResult|null;animate:boolean}){
  const host=useRef<HTMLElement>(null);
  const render=useRef<ReturnType<typeof import('../renderers/winter-tree.js').createWinterTree>|null>(null);
  const current=useRef({result,animate});
  useEffect(()=>{current.current={result,animate};render.current?.(result?.ornaments??empty,result?.roundId,animate,result?.complete);},[result,animate]);
  useEffect(()=>{
    let alive=true;
    void import('../renderers/winter-tree.js').then(({createWinterTree})=>{
      if(!alive||!host.current)return;
      render.current=createWinterTree(host.current);
      const {result,animate}=current.current;
      render.current(result?.ornaments??empty,result?.roundId,animate,result?.complete);
    });
    return ()=>{alive=false;render.current=null;};
  },[]);
  return <section className="winter-scene" ref={host} aria-label="冬のツリー">
    <span className="winter-count" data-winter-count>0 個</span>
    <div className="winter-tree-viewport" data-tree-viewport/>
    <div className="winter-tree-fallback" data-tree-fallback hidden><span aria-hidden>🎄</span><div data-tree-icons/></div>
  </section>;
}

export function Projection({theme}:{theme:Theme}){
  const [candidates,setCandidates]=useState<Artwork[]>([]);
  const [result,setResult]=useState<DrawResult|null>(null);
  const [rolling,setRolling]=useState<Artwork|null>(null);
  const [revealing,setRevealing]=useState(false);
  const [animate,setAnimate]=useState(false);
  const catalogRef=useRef<Artwork[]>([]);
  const previous=useRef<DrawResult|null>(null);

  useEffect(()=>{
    function toggle(event:KeyboardEvent){
      if(event.code!=='KeyF'||event.repeat||event.isComposing||event.defaultPrevented||event.metaKey||event.ctrlKey||event.altKey)return;
      if(event.target instanceof Element&&event.target.closest('input,textarea,select,[contenteditable="true"]'))return;
      if(!document.fullscreenElement&&!document.fullscreenEnabled)return;
      event.preventDefault();
      const change=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
      void change.catch(()=>{});
    }
    document.addEventListener('keydown',toggle);
    return ()=>document.removeEventListener('keydown',toggle);
  },[]);

  useEffect(()=>{
    let active=true;
    async function refresh(){
      try{
        const value=await getCatalog(theme);
        if(active){catalogRef.current=value.animals;setCandidates(value.animals);}
      }catch{}
    }
    void refresh();
    const refreshTimer=setInterval(()=>{if(!previous.current?.item)void refresh();},5000);
    const stop=watchDraw(theme,async(next,hydrated)=>{
      const last=previous.current;
      const changed=last?.roundId!==next.roundId||last?.number!==next.number;
      if(!changed&&last?.display.zooMotion===next.display.zooMotion&&last.complete===next.complete)return;
      previous.current=next;
      if(next.item&&changed&&next.remainingMs>0){
        setAnimate(false);
        setRevealing(true);
        await Promise.all([
          animateDraw(catalogRef.current,item=>{if(active)setRolling(item);},next.remainingMs),
          sleep(next.remainingMs),
        ]);
      }
      if(!active)return;
      if(!next.item)void refresh();
      setRolling(null);
      setRevealing(false);
      setAnimate(hydrated&&changed&&Boolean(next.item));
      setResult(next);
    },{interval:450,background:true,view:theme==='animals'?'zoo':'tree'});
    return ()=>{active=false;clearInterval(refreshTimer);stop();};
  },[theme]);

  return <main className="projection"><div className="zoo-layout">
    <DrawStage projection item={revealing?rolling??result?.item:result?.item??{emoji:themes[theme].cover[0]}}
      candidates={candidates} label={revealing?'抽選中…':result?.item?.name??'抽選を待っています'}
      waiting={!revealing&&!result?.item} count={revealing?undefined:result?.number} animate={animate}/>
    {theme==='animals'?<Zoo animals={result?.zoo??empty} round={result?.roundId} mode={result?.display.zooMotion}/>
      :<WinterTree result={result} animate={animate}/>}
  </div></main>;
}
