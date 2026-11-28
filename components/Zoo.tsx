'use client';
import { useEffect, useRef } from 'react';
import { createZooMap } from '../renderers/zoo-map.js';
import type { Animal, ZooMotion } from '../src/domain/types';
import { createArtwork } from './common';

export function Zoo({animals,round,mode}:{animals:Animal[];round?:string|null;mode?:ZooMotion}){
  const host=useRef<HTMLElement>(null);
  const render=useRef<ReturnType<typeof createZooMap>|null>(null);
  useEffect(()=>{
    render.current=createZooMap(createArtwork);
    return ()=>{render.current?.dispose();render.current=null;};
  },[]);
  useEffect(()=>{render.current?.(host.current,animals,round,mode);},[animals,round,mode]);
  return <section ref={host} className="zoo" aria-label="動物園マップ">
    <div className="zoo-heading"><h2>どうぶつ園</h2><span data-zoo-total>0 匹</span></div>
    <div className="zoo-map-slot"><div className="zoo-map">
      <img className="zoo-background" src="/data/zoo/venue-map.jpg" alt="園路で6つのすみかがつながる動物園"/>
      <div className="zoo-positions" data-zoo-positions/>
      <div className="zoo-visitor" data-zoo-visitor>
        <span className="visitor-party" aria-hidden><span className="visitor-avatar"/><span className="visitor-avatar"/><span className="visitor-avatar"/></span>
        <span className="visitor-speech" data-zoo-speech hidden/>
      </div>
    </div></div>
    <div className="zoo-overflow" data-zoo-overflow hidden><strong>ふれあい広場の追加枠</strong><div data-zoo-extra/></div>
  </section>;
}
