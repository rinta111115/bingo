'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { displaySettings } from '../../shared/bingo-game';
import type { Animal, BingoWinners, DisplaySettings, GameState, StampWord, Theme } from '../../shared/types';
import { animateDraw, message, request, themes } from '../lib/client';
import type { Artwork } from '../lib/client';
import { Art, Confirm, DrawStage, ErrorNotice, ThemeLinks } from './common';
import { readArtwork } from './media';
import { Zoo } from './Zoo';

type Tab='draw'|'animals'|'settings';
type Submit=(path:string,body?:object)=>Promise<boolean>;
const empty: Animal[]=[];

function Materials({game,theme,busy,submit}:{game:GameState;theme:Theme;busy:boolean;submit:Submit}){
  const [editing,setEditing]=useState<string|null>(null);
  const [uploadError,setUploadError]=useState('');
  const [uploading,setUploading]=useState(false);
  const form=useRef<HTMLFormElement>(null);
  const target=game.animals.find(item=>item.id===editing);
  const itemLabel=themes[theme].item;
  const published=game.animals.filter(item=>item.visible).length;
  const all=published===game.animals.length;
  useEffect(()=>{
    const field=form.current?.elements.namedItem('visible');
    if(field instanceof HTMLInputElement)field.checked=target?.visible??true;
  },[target?.id,target?.visible]);
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(uploading||busy)return;
    setUploading(true);setUploadError('');
    try{
      const data=new FormData(event.currentTarget);
      const ok=await submit('animal',{
      id:target?.id,name:data.get('name'),visible:data.has('visible'),
      image:await readArtwork(data.get('image')),
      sprite:(await readArtwork(data.get('sprite'),true))??(data.has('removeSprite')?null:undefined),
    });
      if(ok){setEditing(null);form.current?.reset();}
    }catch(error){setUploadError(message(error));}
    finally{setUploading(false);}
  }
  return <div className="columns">
    <section className="panel"><h2>{itemLabel}一覧（{game.animals.length}種類・公開 {published}種類）</h2>
      <p className="muted">公開チェックはカード作成と次の抽選に反映されます。抽選済みの結果は履歴に残ります。</p>
      <button disabled={busy} onClick={()=>void submit('animal-visibility',{all:true,visible:!all})}>{all?'全て非公開':'全て公開'}</button>
      <div className="entries">{game.animals.map(item=><div className="entry" key={item.id}>
        <Art item={item}/><span>{item.name}</span><label className="entry-visibility">
          <input type="checkbox" checked={item.visible} disabled={busy}
            aria-label={item.name+'をカード作成の候補に表示する'}
            onChange={e=>void submit('animal-visibility',{id:item.id,visible:e.currentTarget.checked})}/>公開
        </label><button disabled={uploading} onClick={()=>{setUploadError('');setEditing(item.id);}}>編集</button>
      </div>)}</div>
    </section>
    <section className="panel" style={{alignSelf:'start'}}><h2>{itemLabel}{target?'を編集':'を追加'}</h2>
      <form ref={form} key={target?.id??'new'} onSubmit={save}>
        <label>名前<input name="name" type="text" maxLength={24} required defaultValue={target?.name??''}/></label>
        <label>画像<input name="image" type="file" accept="image/png,image/jpeg,image/webp" required={!target}/></label>
        <label>スプライトシート（任意）<input name="sprite" type="file" accept="image/png"/></label>
        <p className="muted">透過PNG、横1列に10コマまたは6コマ。</p>
        {target?.sprite&&<><div className="sprite-preview"><span>再生プレビュー</span><Art item={target} active/></div>
          <label className="check"><input type="checkbox" name="removeSprite"/>スプライトを削除する</label></>}
        <label className="check"><input type="checkbox" name="visible" defaultChecked={target?.visible??true}/>カード作成の候補に表示する</label>
        <ErrorNotice error={uploadError}/>
        <button className="primary" disabled={busy||uploading}>保存する</button>
      </form>
      {target&&<button onClick={()=>setEditing(null)}>新しい{itemLabel}を追加</button>}
    </section>
  </div>;
}

function StampSettings({initial,busy,submit}:{initial:StampWord[];busy:boolean;submit:Submit}){
  const [words,setWords]=useState(initial);
  const [text,setText]=useState('');
  useEffect(()=>setWords(initial),[initial]);
  async function save(next:StampWord[]){
    if(await submit('words',{words:next}))setText('');
  }
  return <section className="panel"><h2>スタンプ設定</h2>
    <form onSubmit={e=>{e.preventDefault();void save(words);}}>
      <div className="words">{words.map((word,index)=><span className="word" key={word.text}>
        <label className="check"><input type="checkbox" checked={word.active}
          onChange={e=>setWords(words.map((w,i)=>i===index?{...w,active:e.target.checked}:w))}/>{word.text}</label>
        <button type="button" disabled={busy} onClick={()=>void save(words.filter((_,i)=>i!==index))}>削除</button>
      </span>)}</div>
      <label>言葉を追加（8文字まで）<input type="text" maxLength={16} value={text} onChange={e=>setText(e.target.value)}/></label>
      <div className="row"><button type="button" disabled={busy||!text.trim()} onClick={()=>void save([...words,{text:text.trim(),active:true}])}>言葉を追加</button>
        <button className="primary" disabled={busy}>使う言葉を保存</button></div>
    </form><p className="muted">変更は次にプレイを開始するカードから反映されます。</p>
  </section>;
}

function Settings({game,theme,busy,submit}:{game:GameState;theme:Theme;busy:boolean;submit:Submit}){
  const [saved,setSaved]=useState(false);
  const display=displaySettings(game);
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const body={markStyle:form.get('markStyle'),dimension:form.get('dimension'),cardSide:Number(form.get('cardSide')),zooMotion:form.get('zooMotion'),
      decorationMode:form.get('decorationMode')==='true',
      ...(theme==='winter'?{decorationLimit:Number(form.get('decorationLimit'))}:{})};
    setSaved(await submit('display',body));
  }
  const options=(name:keyof DisplaySettings,label:string,items:readonly (readonly [string,string])[])=>
    <label>{label}<select name={name} defaultValue={String(display[name])} onChange={()=>setSaved(false)}>
      {items.map(([id,text])=><option value={id} key={id}>{text}</option>)}
    </select></label>;
  return <><h1>設定</h1><section className="panel"><h2>カード表示</h2><form onSubmit={save}>
    {options('markStyle','マスの押し方',[['punch','穴あけ'],['stamp','スタンプ']])}
    {options('dimension','カードの表示',[['2d','2D'],['3d','3D']])}
    {options('cardSide','カードのマス数',[['3','3×3（9マス）'],['4','4×4（16マス）']])}
    {theme==='winter'&&options('decorationMode','ツリーの飾り付け',[
      ['false','抽選で自動的に飾る'],['true','参加者が飾りを投げる（穴あけ）'],
    ])}
    {theme==='winter'&&<label>参加者が投げるモードの上限（木全体）
      <input name="decorationLimit" type="number" min={1} step={1} required defaultValue={display.decorationLimit}
        onChange={()=>setSaved(false)}/>
    </label>}
    <p className="muted">サイズを切り替えると、標準素材の公開チェックが3×3は35種類、4×4は50種類に切り替わります。</p>
    {theme==='animals'&&options('zooMotion','動物園での動き',[
      ['single','1匹ずつ'],['area','エリアごとに1匹ずつ'],['all','全ての動物'],['nearby','来園者が近づいたエリア'],
    ])}
    <button className="primary" disabled={busy}>設定を保存する</button>
  </form>{saved&&<p role="status">設定を保存しました。</p>}</section><StampSettings initial={game.words} busy={busy} submit={submit}/></>;
}

function WinnerQueue({bingo,busy,submit}:{bingo:BingoWinners;busy:boolean;submit:Submit}){
  const pending=bingo.winners.length-bingo.announced;
  const batch={roundId:bingo.roundId};
  return <section className="bingo-winners" aria-label="ビンゴ者">
    <div className="row"><h2>ビンゴ者 <span className="muted">{bingo.winners.length}人</span></h2>
      <div className="row">
        {bingo.announcement&&<button disabled={busy} onClick={()=>void submit('bingo-dismiss',batch)}>会場表示を閉じる</button>}
        <button className="primary" disabled={busy||!pending} onClick={()=>void submit('bingo-publish',batch)}>
          未発表の{pending}人をまとめて発表
        </button>
      </div>
    </div>
    {bingo.winners.length?<ol className="bingo-winner-list">{bingo.winners.map((winner,index)=>
      <li key={winner.id}><strong>{winner.nickname}</strong><span className="muted">{index<bingo.announced?'発表済み':'未発表'}</span></li>
    )}</ol>:<p className="muted">ビンゴが成立するとここに表示されます。</p>}
  </section>;
}

export function Admin({theme}:{theme:Theme}){
  const [game,setGame]=useState<GameState|null>(null);
  const [loading,setLoading]=useState(true);
  const [tab,setTab]=useState<Tab>('draw');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const [drawing,setDrawing]=useState(false);
  const [rolling,setRolling]=useState<Artwork|null>(null);
  const [land,setLand]=useState(false);
  const [confirm,setConfirm]=useState(false);

  useEffect(()=>{
    let active=true;
    void request<GameState>(theme,'admin').then(value=>{if(active)setGame(value);}).catch(error=>{
      if(active&&message(error)!=='管理者としてログインしてください。')setError(message(error));
    }).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[theme]);

  const bingoRoundId=game?.round?.bingo?.roundId;
  useEffect(()=>{
    if(!bingoRoundId||tab!=='draw'||busy)return;
    const controller=new AbortController();
    let timer:ReturnType<typeof setTimeout>;
    async function poll(){
      try{
        const bingo=await request<BingoWinners|null>(theme,'bingo-winners',undefined,
          AbortSignal.any([controller.signal,AbortSignal.timeout(6000)]));
        if(!controller.signal.aborted&&bingo&&!lock.current)setGame(current=>{
          const round=current?.round;
          return current&&round?.bingo?.roundId===bingo.roundId?{...current,round:{...round,bingo}}:current;
        });
      }catch{
        // Resume polling after a temporary connection failure.
      }finally{
        if(!controller.signal.aborted)timer=setTimeout(poll,1200);
      }
    }
    void poll();
    return ()=>{controller.abort();clearTimeout(timer);};
  },[theme,tab,busy,bingoRoundId]);

  async function run(action:()=>Promise<void>){
    if(lock.current)return false;
    lock.current=true;setBusy(true);setError('');
    try{await action();return true;}
    catch(error){setError(message(error));return false;}
    finally{lock.current=false;setBusy(false);}
  }
  const submit:Submit=(path,body)=>run(async()=>{setGame(await request<GameState>(theme,path,body));});
  const round=game?.round;
  const last=round?.drawn.at(-1);
  const remaining=round?round.pool.length-round.drawn.length:0;
  async function draw(){
    if(!round||!remaining)return;
    await run(async()=>{
      setDrawing(true);setLand(false);
      const used=new Set(round.drawn.map(item=>item.id));
      try{
        const [response]=await Promise.allSettled([
          request<GameState>(theme,'draw',{}),animateDraw(round.pool.filter(item=>!used.has(item.id)),setRolling),
        ]);
        if(response.status==='rejected')throw response.reason;
        setGame(response.value);setLand(true);
      }finally{setDrawing(false);setRolling(null);}
    });
  }
  const start=()=>{setLand(false);void submit('round',{});};
  const label=themes[theme].item;

  return <main className="admin">
    <ErrorNotice error={error}/><ThemeLinks theme={theme} admin/>
    {loading?<p role="status">読み込み中…</p>:!game?<section className="panel"><h1>管理画面</h1>
      <form onSubmit={event=>{
        event.preventDefault();
        const password=new FormData(event.currentTarget).get('password');
        void run(async()=>{await request(theme,'login',{password});setGame(await request<GameState>(theme,'admin'));});
      }}><label>管理者パスワード<input name="password" autoComplete="current-password" type="password" required/></label>
        <button className="primary" disabled={busy}>ログイン</button>
      </form></section>:<>
      <div className="row"><div className="row">{([['draw','抽選'],['animals',label+'の管理'],['settings','設定']] as const)
        .map(([id,text])=><button key={id} className={tab===id?'active':''} disabled={busy} onClick={()=>setTab(id)}>{text}</button>)}</div>
        <button disabled={busy} onClick={()=>void run(async()=>{await request(theme,'logout',{});setGame(null);})}>ログアウト</button>
      </div>
      {tab==='animals'?<Materials game={game} theme={theme} busy={busy} submit={submit}/>
        :tab==='settings'?<Settings game={game} theme={theme} busy={busy} submit={submit}/>
        :<section className="panel"><div className="row"><h1>{label}を抽選</h1><div className="row">
          <a className="action-link" href={'/?display&theme='+theme} target="_blank" rel="noopener">会場表示を開く</a>
          <button onClick={()=>round?setConfirm(true):start()} disabled={busy}>{round?'新しい回を始める':'抽選を始める'}</button>
        </div></div>
        <div className={theme==='animals'?'zoo-layout':'columns'}>
          <div className="zoo-draw">
            <DrawStage item={rolling??last??{emoji:'🎲'}} candidates={game.animals.filter(item=>item.visible)}
              waiting={!drawing&&!last} rolling={drawing} label={drawing?'抽選中…':last?.name??'抽選前'} animate={land}/>
            <button className="primary" disabled={busy||!remaining} onClick={()=>void draw()}>{drawing?'抽選中…':round&&!remaining?'すべて抽選済み':'1種類引く'}</button>
            <div><h2>抽選履歴</h2><p className="muted">{round?round.drawn.length+' / '+round.pool.length+' 種類':'公開中の素材が抽選候補です'}</p>
              <div className="history">{round?.drawn.slice().reverse().map(item=><span key={item.id} className="chip">{item.name}</span>)}</div>
            </div>
          </div>
          {theme==='animals'&&<Zoo animals={round?.drawn??empty} round={round?.id} mode={game.display?.zooMotion}/>}
        </div>{round?.bingo&&<WinnerQueue bingo={round.bingo} busy={busy} submit={submit}/>}</section>}
      {confirm&&<Confirm title="新しい回を始めますか？" detail="現在の抽選履歴とビンゴ者一覧がリセットされます。" accept="新しい回を始める"
        onClose={ok=>{setConfirm(false);if(ok)start();}}/>}
    </>}
  </main>;
}
