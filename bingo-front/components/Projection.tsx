'use client';

import { useEffect, useRef, useState } from 'react';
import type { Animal, BingoAnnouncement, DecorationCursor, DecorationTarget, DrawResult, Theme } from '../../shared/types';
import { animateDraw, getCatalog, sleep, themes, watchDraw } from '../lib/client';
import type { Artwork } from '../lib/client';
import { cursorColor, decorate, decorationToken } from '../lib/decoration';
import { DrawStage } from './common';
import { Zoo } from './Zoo';

const empty: Animal[] = [];

function WinterTree({result,animate}:{result:DrawResult|null;animate:boolean}){
  const host=useRef<HTMLElement>(null);
  const render=useRef<ReturnType<typeof import('../renderers/winter-tree.js').createWinterTree>|null>(null);
  const current=useRef({result,animate});
  const [cursors,setCursors]=useState<DecorationCursor[]>([]);
  const [ready,setReady]=useState<Set<string>>(()=>new Set());
  const roundId=result?.display.decorationMode?result.roundId:null;
  function updateTree(view:typeof current.current){
    const {result,animate}=view;
    const mode=result?.display.decorationMode===true;
    const decorations=result?.decorations??[];
    const items=mode?decorations.map(placement=>placement.item):result?.ornaments??empty;
    render.current?.update(items,result?.roundId,animate,result?.complete,decorations,mode,result?.display.decorationLimit);
  }
  useEffect(()=>{current.current={result,animate};updateTree(current.current);},[result,animate]);
  useEffect(()=>{
    let alive=true;
    void import('../renderers/winter-tree.js').then(({createWinterTree})=>{
      if(!alive||!host.current)return;
      render.current=createWinterTree(host.current);
      updateTree(current.current);
    });
    return ()=>{alive=false;render.current=null;};
  },[]);
  useEffect(()=>{
    setCursors([]);setReady(new Set());
    if(!roundId)return;
    const token=decorationToken();
    let active=true;
    let timer:ReturnType<typeof setTimeout>;
    let targets:DecorationTarget[]=[];
    async function poll(){
      try{
        const screen=await decorate<{leader:boolean;full:boolean;cursors:DecorationCursor[]}>({action:'screen',roundId,token,targets});
        if(!active)return;
        const samples:DecorationTarget[]=screen.full?[]:render.current?.aim(screen.cursors)??[];
        targets=screen.leader?samples:[];
        setCursors(screen.cursors);
        setReady(new Set(samples.filter(target=>target.point).map(target=>target.id)));
      }catch{
        if(active){targets=[];setCursors([]);setReady(new Set());}
      }finally{
        if(active)timer=setTimeout(poll,105);
      }
    }
    void poll();
    return ()=>{active=false;clearTimeout(timer);};
  },[roundId]);
  return <section className="winter-scene" ref={host} aria-label="冬のツリー">
    <span className="winter-count" data-winter-count>0 個</span>
    <div className="winter-tree-viewport" data-tree-viewport/>
    <div className="winter-aims" aria-hidden>{cursors.map(cursor=>
      <div key={cursor.id} className={'winter-aim'+(ready.has(cursor.id)?' ready':'')}
        style={{left:cursor.x*100+'%',top:cursor.y*100+'%',color:cursorColor(cursor.number)}}>
        <span className="winter-crosshair"/><span className="winter-aim-label">#{cursor.number} {cursor.nickname}</span>
      </div>)}</div>
    <p className="winter-tree-status" data-tree-status role="status"/>
  </section>;
}

const namesPerPage=12;

function BingoCelebration({announcement}:{announcement:BingoAnnouncement}){
  const [page,setPage]=useState(0);
  const pages=Math.ceil(announcement.names.length/namesPerPage);
  useEffect(()=>{
    if(pages<2)return;
    const timer=setInterval(()=>setPage(current=>(current+1)%pages),5000);
    return ()=>clearInterval(timer);
  },[pages]);
  return <section className="bingo-celebration" aria-label="ビンゴ者発表">
    <div className="bingo-celebration-panel">
      <h1>ビンゴおめでとう！</h1>
      <ul>{announcement.names.slice(page*namesPerPage,(page+1)*namesPerPage).map((name,index)=>
        <li key={index}>{name}</li>
      )}</ul>
      {pages>1&&<span className="muted">{page+1} / {pages}</span>}
    </div>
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
      if(!changed&&last?.display.zooMotion===next.display.zooMotion&&last.complete===next.complete&&
        last.display.decorationMode===next.display.decorationMode&&last.display.decorationLimit===next.display.decorationLimit&&
        last.decorations?.length===next.decorations?.length&&
        last.bingoAnnouncement?.version===next.bingoAnnouncement?.version)return;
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
      waiting={!revealing&&!result?.item} rolling={revealing} count={revealing?undefined:result?.number} animate={animate}/>
    {theme==='animals'?<Zoo animals={result?.zoo??empty} round={result?.roundId} mode={result?.display.zooMotion}/>
      :<WinterTree result={result} animate={animate}/>}
  </div>{result?.bingoAnnouncement&&<BingoCelebration key={result.roundId+':'+result.bingoAnnouncement.version}
    announcement={result.bingoAnnouncement}/>}</main>;
}
