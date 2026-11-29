'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { toggleStamp, winningLines } from '../../shared/bingo-card';
import { defaultDecorationLimit } from '../../shared/bingo-game';
import type { Animal, Card, CardSide, Catalog, DisplaySettings, DrawResult, Theme } from '../../shared/types';
import { getCatalog, message, resolveArtworkImage, sleep, themes, watchDraw } from '../lib/client';
import { Art, Confirm, ErrorNotice, Modal, resolveSprite } from './common';
import { DecorationControls } from './DecorationControls';
import type { OpenedDecoration } from './DecorationControls';
import { capture2D } from '../renderers/board-image.js';

type Screen='start'|'edit'|'play';
type BoardModel=ReturnType<typeof import('../renderers/board-3d.js').createBoard3D>;
const fallbackDisplay:DisplaySettings={cardSide:3,dimension:'3d',markStyle:'punch',zooMotion:'single',decorationMode:false,decorationLimit:defaultDecorationLimit};
const storageKey=(theme:Theme,side:CardSide)=>
  'doubutsu-bingo-card-v1'+(theme==='winter'?'-winter':'')+(side===4?'-4x4':'');
const blank=(side:CardSide):Card=>({cells:Array(side**2).fill(null),marks:Array(side**2).fill(null),words:[]});

function load(theme:Theme,side:CardSide):Card{
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey(theme,side))??'null');
    if(saved?.cells?.length===side**2&&saved?.marks?.length===side**2&&Array.isArray(saved.words))return saved;
  }catch{}
  return blank(side);
}
function save(theme:Theme,side:CardSide,card:Card){
  try{localStorage.setItem(storageKey(theme,side),JSON.stringify(card));}catch{}
}
function drawMarks(card:Card,result:DrawResult):Card{
  const drawn=new Set(result.drawnIds);
  const sameRound=card.roundId===undefined||card.roundId===result.roundId;
  return {...card,roundId:result.roundId,marks:card.marks.map((mark,index)=>
    sameRound&&drawn.has(card.cells[index]?.id??'')?mark:null)};
}
function Tile({item,index,mode,side,epoch=0,selected=false,used=false,eligible=false,mark=null,punch=false,win=false,fresh=false,hit=false,onClick,buttonRef}:{
  item:Animal|null;index:number;mode:'pick'|'slot'|'play';side:CardSide;epoch?:number;
  selected?:boolean;used?:boolean;eligible?:boolean;mark?:string|null;punch?:boolean;win?:boolean;fresh?:boolean;hit?:boolean;onClick:()=>void;buttonRef?:(element:HTMLButtonElement|null)=>void;
}){
  const playing=mode==='play';
  const hole=Boolean(mark&&punch);
  const name=item?.name??'空きマス';
  const status=used?'、配置済み':mark?'、'+(hole?'穴あけ済み':mark)+'、タップで取り消す'
    :eligible?'、抽選済み、タップできます':playing?'、未抽選':'';
  const picture=<Art item={item} active={playing&&!mark} cell={playing?index:undefined} side={side} epoch={epoch}/>;
  const classes=['tile',win&&'win',selected&&'active',eligible&&!mark&&'draw-hit',hole&&'punched',fresh&&'fresh',hit&&'hit-reveal'].filter(Boolean).join(' ');
  return <button ref={buttonRef} type="button" className={classes} aria-label={name+status}
    aria-pressed={mode==='pick'?undefined:playing?Boolean(mark):selected} disabled={used||(playing&&!eligible)}
    data-action={playing?'play:'+index:undefined} onClick={onClick}>
    {punch?<span className="paper-opening" aria-hidden><span className="paper-flap">{picture}</span></span>:picture}
    <span className="tile-name">{name}</span>{used&&<small>配置済み</small>}
    {mark&&!punch&&<span className="stamp" aria-hidden>{mark}</span>}
  </button>;
}

function WinningLines({lines,side}:{lines:number[][];side:CardSide}){
  if(!lines.length)return null;
  return <div className="winning-lines" aria-hidden>{lines.map(line=>{
    const a=line[0],b=line.at(-1)!;
    const dx=b%side-a%side,dy=Math.floor(b/side)-Math.floor(a/side);
    const style={'--x':(a%side+.5)*100/side+'%','--y':(Math.floor(a/side)+.5)*100/side+'%',
      '--length':Math.hypot(dx,dy)*100/side+'%','--angle':Math.atan2(dy,dx)+'rad'} as CSSProperties;
    return <span key={line.join('-')} className="winning-line" style={style}/>;
  })}</div>;
}

function PlayBoard({theme,display,card,items,result,epoch,onMark,fresh,hit}:{
  theme:Theme;display:DisplaySettings;card:Card;items:(Animal|null)[];result:DrawResult|null;epoch:number;
  onMark:(index:number)=>void;fresh:number;hit:string|null;
}){
  const host=useRef<HTMLDivElement>(null);
  const scene=useRef<BoardModel|null>(null);
  const [ready,setReady]=useState(false);
  const [image,setImage]=useState('');
  const {cardSide:side,dimension,markStyle}=display;
  const punch=markStyle==='punch';
  const drawnIds=useMemo(()=>new Set(result?.drawnIds??[]),[result]);
  const won=useMemo(()=>result?winningLines(card.marks):[],[result,card.marks]);
  const current=useRef({marks:card.marks,drawnIds,won});
  useEffect(()=>{
    current.current={marks:card.marks,drawnIds,won};
    scene.current?.update(current.current,fresh>=0);
  },[card.marks,drawnIds,won,fresh]);
  useEffect(()=>{
    if(dimension!=='3d')return;
    let active=true;
    void import('../renderers/board-3d.js').then(({createBoard3D})=>{
      if(!active||!host.current)return;
      const model=createBoard3D(items.map(item=>({...item,image:resolveArtworkImage(item),sprite:resolveSprite(item)})),
        {punch,winter:theme==='winter',spriteEpoch:epoch});
      scene.current=model;
      model.attach(host.current);
      model.update(current.current,false);
      setReady(true);
    }).catch(()=>{scene.current?.dispose();scene.current=null;setReady(false);});
    return ()=>{active=false;scene.current?.dispose();scene.current=null;setReady(false);};
  },[dimension,punch,theme,epoch,items]);
  function capture(){
    if(host.current)setImage(scene.current?.capture()??capture2D(host.current));
  }
  return <>
    <div className="latest-draw" aria-live="polite"><span className="muted">今回の抽選結果</span>
      <div className="latest-item">{result?.item&&<Art item={result.item} active/>}
        <strong>{result?.item?.name??'抽選結果を待っています'}</strong></div>
    </div>
    <p aria-live="polite" className={won.length?'winner':'muted'}>{won.length?'ビンゴ！ '+won.length+'列成立':'当たったマスをタップ'}</p>
    <div ref={host} className={'grid'+(punch?' paper-card':'')+(ready?' board-3d':'')} data-card data-card-side={side}>
      {items.map((item,i)=><Tile key={i} mode="play" side={side} index={i} item={item} epoch={epoch}
        eligible={drawnIds.has(item?.id??'')} mark={card.marks[i]} punch={punch} fresh={fresh===i}
        hit={Boolean(hit&&hit===item?.id&&!card.marks[i])} win={won.some(line=>line.includes(i))} onClick={()=>onMark(i)}/>)}
      {punch&&<WinningLines side={side} lines={won}/>}
    </div>
    {ready&&<button onClick={()=>scene.current?.resetView()}>角度を戻す</button>}
    <button className="primary" disabled={!result} onClick={capture}>カードを画像で保存</button>
    {image&&<Modal title="カードの画像" onClose={()=>setImage('')}>
      <p className="muted">スマホでは画像を長押しして保存することもできます。</p>
      <img src={image} alt="保存用ビンゴカード"/>
      <div className="row"><a href={image} download={themes[theme].title+'.png'}>PNGをダウンロード</a>
        <form method="dialog"><button>閉じる</button></form></div>
    </Modal>}
  </>;
}

export function Player({theme}:{theme:Theme}){
  const [screen,setScreen]=useState<Screen>('start');
  const [nickname,setNickname]=useState('');
  const [openedDecoration,setOpenedDecoration]=useState<OpenedDecoration|null>(null);
  const [catalog,setCatalog]=useState<Catalog|null>(null);
  const [card,setCard]=useState<Card>(()=>blank(3));
  const [side,setSide]=useState<CardSide>(3);
  const [selected,setSelected]=useState(0);
  const [result,setResult]=useState<DrawResult|null>(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const [epoch,setEpoch]=useState(0);
  const [fresh,setFresh]=useState(-1);
  const [hit,setHit]=useState<string|null>(null);
  const refs=useRef({card,side,screen,result});
  const slotRefs=useRef<(HTMLButtonElement|null)[]>([]);
  const copy=themes[theme];
  const display=result?.display??catalog?.display??fallbackDisplay;
  const items=useMemo(()=>card.cells.map(item=>{
    if(!item)return null;
    return catalog?.animals.find(x=>x.id===item.id)??item;
  }),[card.cells,catalog]);

  function update(next:Card,nextSide:CardSide){
    refs.current.card=next;refs.current.side=nextSide;
    setCard(next);setSide(nextSide);
    save(theme,nextSide,next);
  }
  function go(next:Screen){
    refs.current.screen=next;setScreen(next);
    window.scrollTo(0,0);
  }
  function enter(next:Card,nextSide:CardSide){
    update(next,nextSide);
    setEpoch(performance.now());setFresh(-1);setHit(null);go('play');
  }

  useEffect(()=>{
    let active=true;
    void getCatalog(theme).then(value=>{
      if(!active)return;
      const size=value.display.cardSide;
      const saved=load(theme,size);
      refs.current.card=saved;refs.current.side=size;
      setCatalog(value);setCard(saved);setSide(size);setNickname(saved.nickname??localStorage.getItem('bingo-nickname')??'');
    }).catch(error=>{if(active)setError(message(error));});
    return ()=>{active=false;};
  },[theme]);
  useEffect(()=>{
    if(screen!=='play')return;
    let active=true;
    const stop=watchDraw(theme,async next=>{
      if(next.remainingMs>0)await sleep(next.remainingMs);
      if(!active)return;
      const current=refs.current;
      const size=next.display.cardSide;
      const resized=size!==current.side;
      const updated=drawMarks(resized?load(theme,size):current.card,next);
      const last=next.drawnIds.at(-1);
      setFresh(-1);
      setHit(last&&(current.result?.roundId!==next.roundId||current.result?.drawnIds.at(-1)!==last)?last:null);
      refs.current.result=next;setResult(next);
      update(updated,size);
      if(resized){
        setSelected(0);
        if(updated.cells.some(item=>!item))go('start');
      }
    },{interval:1800});
    return ()=>{active=false;stop();};
    // The polling callback reads the latest card through the ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[theme,screen]);

  async function prepare(action:'new'|'resume'|'play'){
    if(busy)return;
    const name=nickname.trim();
    if(!name||Array.from(name).length>10){setError('ニックネームを1〜10文字で入力してください。');return;}
    localStorage.setItem('bingo-nickname',name);
    setBusy(true);setError('');
    try{
      const value=await getCatalog(theme);
      const size=value.display.cardSide;
      const saved=size===side?card:load(theme,size);
      setCatalog(value);
      if(size!==side){update(saved,size);setSelected(0);}
      if(action==='new'){
        if(saved.marks.some(Boolean))setConfirm(true);
        else{update({...blank(size),nickname:name},size);setSelected(0);go('edit');}
      }else if(saved.cells.every(Boolean)){
        enter({...saved,nickname:name,words:action==='play'?value.words:saved.words},size);
      }
    }catch(error){setError(message(error));}
    finally{setBusy(false);}
  }
  function pick(item:Animal){
    if(card.cells.some(cell=>cell?.id===item.id))return;
    const cells=card.cells.slice();
    cells[selected]=item;
    update({...card,cells},side);
    const next=cells.findIndex((cell,index)=>!cell&&index>selected);
    const first=cells.findIndex(cell=>!cell);
    const focus=next>=0?next:first>=0?first:selected;
    setSelected(focus);slotRefs.current[focus]?.focus({preventScroll:true});
  }
  function mark(index:number){
    if(!result?.drawnIds.includes(card.cells[index]?.id??''))return;
    const marks=card.marks.slice();
    marks[index]=toggleStamp(marks[index],card.words);
    update({...card,marks},side);
    setFresh(marks[index]?index:-1);setHit(null);
    const item=card.cells[index];
    if(theme==='winter'&&display.decorationMode&&display.markStyle==='punch'&&marks[index]&&!card.marks[index]&&item&&result.roundId&&card.nickname){
      setOpenedDecoration({item,roundId:result.roundId,nickname:card.nickname,card:card.cells.flatMap(cell=>cell?.id??[])});
    }
  }

  const filled=card.cells.filter(Boolean).length;
  const validNickname=nickname.trim().length>0&&Array.from(nickname.trim()).length<=10;
  return <main className={screen==='edit'?'editing':undefined}>
    <ErrorNotice error={error}/>
    {!catalog?<p role="status">素材一覧を読み込み中…</p>:screen==='start'?<div className="panel hero">
      <div className="animals" aria-hidden>{copy.cover.map(icon=><span key={icon}>{icon}</span>)}</div>
      <h1>{copy.title}</h1><p>好きな{copy.item}をえらんで、<br/>自分だけのビンゴカードをつくろう。</p>
      <label className="bingo-nickname">ニックネーム（必須）
        <input value={nickname} required autoComplete="nickname" onChange={event=>setNickname(Array.from(event.target.value).slice(0,10).join(''))}/>
        <small>最大10文字。飾り付け中は会場スクリーンに表示されます。</small>
      </label>
      <button className="primary" disabled={busy||!validNickname} onClick={()=>void prepare('new')}>カードをつくる</button>
      {filled===side**2&&<button disabled={busy||!validNickname} onClick={()=>void prepare('resume')}>前のカードで遊ぶ</button>}
    </div>:screen==='edit'?<section className="panel card-editor">
      <div className="row"><h1>カードをつくる</h1><strong aria-live="polite">{filled} / {side**2}</strong></div>
      <div className="grid editor-board" data-card-side={side}>{items.map((item,i)=><Tile key={i} mode="slot" index={i} side={side}
        item={item} selected={selected===i} buttonRef={el=>{slotRefs.current[i]=el;}} onClick={()=>setSelected(i)}/>)}</div>
      <div className="editor-actions"><button disabled={!card.cells[selected]} onClick={()=>{
        const cells=card.cells.slice();cells[selected]=null;update({...card,cells},side);
      }}>マスを空ける</button><button className="primary" disabled={busy||filled!==side**2} onClick={()=>void prepare('play')}>あそぶ</button></div>
      <section className="editor-sheet" aria-labelledby="material-title"><div className="sheet-heading">
        <h2 id="material-title">{copy.item}をえらぶ</h2><p className="muted">選択中のマスに配置します</p>
      </div><div className="grid pool" data-item-pool>{catalog.animals.map((item,i)=><Tile key={item.id}
        mode="pick" index={i} side={side} item={item} used={card.cells.some(cell=>cell?.id===item.id)} onClick={()=>pick(item)}/>)}</div></section>
    </section>:<section className="panel" aria-label="わたしのビンゴ">
      <PlayBoard theme={theme} display={{...display,cardSide:side}} card={card} items={items}
        result={result} epoch={epoch} onMark={mark} fresh={fresh} hit={hit}/>
      {theme==='winter'&&display.decorationMode&&result?.roundId&&
        <DecorationControls key={result.roundId} roundId={result.roundId} drawNumber={result.number} hole={openedDecoration}/>}
      <button onClick={()=>{setOpenedDecoration(null);go('start');}}>スタート画面へ</button>
    </section>}
    {confirm&&<Confirm title="新しいカードを作りますか？" detail="今のカードは新しいカードに置き換わります。" accept="作り直す"
      onClose={ok=>{setConfirm(false);if(ok){update({...blank(side),nickname:nickname.trim()},side);setSelected(0);go('edit');}}}/>}
  </main>;
}
