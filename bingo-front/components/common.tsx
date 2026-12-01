'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { spriteCountFor, spritePhase } from '../../shared/sprite-motion';
import { resolveArtworkImage, themes } from '../lib/client';
import type { Artwork } from '../lib/client';
import type { Theme } from '../../shared/types';

export function resolveSprite(item?: Artwork | null) {
  const source=item?.sprite;
  if(item?.id==='animal-3'&&(source==='/data/animals/rabbit-sprite-hd.png'||
    source?.startsWith('data:image/png;base64,')&&spriteCountFor(source)===6)){
    return '/data/animals/rabbit-sprite-hd-10.png';
  }
  return /^\/data\/animals\/[a-z-]+-sprite\.png$/.test(source??'')
    ? source!.replace('-sprite.png','-sprite-hd-10.png') : source;
}

// The map renderer updates a separate DOM subtree. Reuse the same art styling via a DOM node.
export function createArtwork(item?:Artwork|null){
  const sprite=resolveSprite(item);
  if(sprite){
    const art=document.createElement('span');
    art.className='art sprite-art';art.setAttribute('aria-hidden','true');
    const image=document.createElement('img');
    image.alt='';image.className='sprite-strip';image.src=sprite;
    image.dataset.spriteFrames=String(spriteCountFor(sprite));
    image.style.setProperty('--sprite-phase','0ms');
    art.append(image);
    return art;
  }
  const source=resolveArtworkImage(item);
  if(source){
    const image=document.createElement('img');
    image.alt='';image.className='art';image.src=source;
    return image;
  }
  const art=document.createElement('span');
  art.className='art';art.setAttribute('aria-hidden','true');art.textContent=item?.emoji||'＋';
  return art;
}

export function Art({item,active=false,cell,side=3,epoch=0,highResolution=false}:{
  item?:Artwork|null;active?:boolean;cell?:number;side?:number;epoch?:number;highResolution?:boolean;
}){
  const sprite=resolveSprite(item);
  if(sprite){
    const phase=cell===undefined?0:spritePhase(performance.now()-epoch,side);
    const animation=active?(cell===undefined?' cycling':' cycling staggered'):'';
    return <span className="art sprite-art" aria-hidden><img alt="" className={'sprite-strip'+animation}
      data-sprite-cell={cell} data-sprite-frames={spriteCountFor(sprite)}
      style={{'--sprite-phase':-phase+'ms'} as CSSProperties} src={sprite}/></span>;
  }
  const image=resolveArtworkImage(item,highResolution);
  return image?<img className="art" alt="" src={image}/>:<span className="art" aria-hidden>{item?.emoji||'＋'}</span>;
}

export function ThemeLinks({theme,admin=false}:{theme?:Theme;admin?:boolean}){
  return <nav className={admin?'theme-switch':'theme-picker'} aria-label="テーマ">
    {(Object.keys(themes) as Theme[]).map(id=><a key={id} className="theme-link"
      aria-current={admin&&theme===id?'page':undefined} href={'/?'+(admin?'admin&':'')+'theme='+id}>
      {!admin&&<span className="theme-icon" aria-hidden>{themes[id].cover[0]}</span>}{themes[id].label}
    </a>)}
  </nav>;
}

export function ErrorNotice({error}:{error?:string}){
  return error?<p className="notice error" role="alert">{error}</p>:null;
}

export function Modal({title,children,onClose}:{title:string;children:ReactNode;onClose:(accepted:boolean)=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current!;
    if(!dialog.open)dialog.showModal();
  },[]);
  return <dialog ref={ref} className="image-dialog confirm-dialog" aria-label={title}
    onClose={()=>onClose(ref.current?.returnValue==='accept')}>
    <h2>{title}</h2>{children}
  </dialog>;
}

export function Confirm({title,detail,accept,onClose}:{title:string;detail:string;accept:string;onClose:(accepted:boolean)=>void}){
  return <Modal title={title} onClose={onClose}><p>{detail}</p><form method="dialog"><div className="row">
    <button value="cancel" autoFocus>キャンセル</button><button value="accept" className="primary">{accept}</button>
  </div></form></Modal>;
}

export function DrawStage({item,candidates,label,waiting,count,projection,animate,rolling=false}:{
  item?:Artwork|null;candidates:Artwork[];label:string;waiting:boolean;count?:number;projection?:boolean;animate?:boolean;rolling?:boolean;
}){
  const [cursor,setCursor]=useState(0);
  useEffect(()=>{
    if(!waiting||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const interval=setInterval(()=>setCursor(i=>i+1),2400);
    return ()=>clearInterval(interval);
  },[waiting]);
  const preview=waiting&&candidates.length?candidates[cursor%candidates.length]:null;
  return <div className={(projection?'projection-stage':'draw')+(animate?' land':'')} data-stage>
    <div data-art><Art key={(preview??item)?.id??(preview??item)?.emoji} item={preview??item} active={Boolean(preview)||!waiting} highResolution={!waiting&&!rolling}/></div>
    <strong data-result aria-live="polite">{label}</strong>
    {waiting&&preview?.name&&<span data-waiting-name>{preview.name}</span>}
    {!waiting&&Boolean(count)&&<span data-draw-count>{count} 回目</span>}
  </div>;
}
