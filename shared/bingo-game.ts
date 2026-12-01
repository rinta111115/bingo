import type { Animal, Catalog, DisplaySettings, GameState, StampWord, Theme } from './types.ts';
export type VisibilityInput={ id?:string; all?:boolean; visible:boolean };
export type AnimalInput={id?:string | null; name?:string; image?:string; visible:boolean; sprite?:string | null};
import { cardSide, choose } from './bingo-card.ts';
import { applyDefaultVisibility } from './themes.ts';
export function spriteFrameCount(value: unknown){
  if(typeof value!=='string'||value.length<54||value.length>420_000||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))return false;
  const bytes=atob(value.slice(22,54));
  if(bytes.length<24||bytes.slice(0,8)!=='\x89PNG\r\n\x1a\n'||bytes.slice(12,16)!=='IHDR')return false;
  const dimensions=new DataView(Uint8Array.from(bytes,ch=>ch.charCodeAt(0)).buffer);
  const width=dimensions.getUint32(16),height=dimensions.getUint32(20);
  if(height>0&&height<=96&&width===height*6)return 6;
  if(height>0&&height<=256&&width===height*10)return 10;
  return 0;
}

export class BingoRuleError extends Error {}
export function requireRule(condition:unknown,message:string):asserts condition {
  if(!condition)throw new BingoRuleError(message);
}

const zooMotions: readonly string[]=['single','area','all','nearby'];
export const defaultDecorationLimit=200;
export const decorationMinSpacing=.29;
const validDecorationLimit=(value:unknown):value is number=>
  typeof value==='number'&&Number.isSafeInteger(value)&&value>0;

export const displaySettings = (state:GameState):DisplaySettings => ({
  markStyle:'punch',dimension:'3d',...state.display,
  cardSide:cardSide(state.display?.cardSide),
  zooMotion:state.display?.zooMotion&&zooMotions.includes(state.display.zooMotion)?state.display.zooMotion:'single',
  decorationMode:state.display?.decorationMode===true,
  decorationLimit:validDecorationLimit(state.display?.decorationLimit)?state.display.decorationLimit:defaultDecorationLimit,
});

export function setDisplay(state:GameState,input:Partial<DisplaySettings>,theme:Theme) {
  requireRule(input?.markStyle==='punch'||input?.markStyle==='stamp','マスの押し方を選択してください。');
  requireRule(input?.dimension==='2d'||input?.dimension==='3d','カードの表示を選択してください。');
  const previousSide=displaySettings(state).cardSide;
  const side=input.cardSide??previousSide;
  requireRule(side===3||side===4,'カードのマス数を選択してください。');
  const zooMotion=input.zooMotion??displaySettings(state).zooMotion;
  requireRule(zooMotions.includes(zooMotion),'動物の動き方を選択してください。');
  const decorationMode=theme==='winter'&&(input.decorationMode??displaySettings(state).decorationMode)===true;
  requireRule(!decorationMode||input.markStyle==='punch','飾り付けモードでは穴あけを選んでください。');
  const decorationLimit=theme==='winter'?(input.decorationLimit??displaySettings(state).decorationLimit):defaultDecorationLimit;
  requireRule(validDecorationLimit(decorationLimit),'飾り付けの上限は1以上の整数を入力してください。');
  state.display={markStyle:input.markStyle,dimension:input.dimension,cardSide:side,zooMotion,decorationMode,decorationLimit};
  if(side!==previousSide&&theme){
    applyDefaultVisibility(theme,state,side);
    syncRoundPool(state);
  }
}

export const publicCatalog = (state:GameState):Catalog => ({
  display:displaySettings(state),
  animals:state.animals.filter(item=>item.visible),
  words:state.words.filter(word=>word.active).map(word=>word.text),
});

export function setItemVisibility(state:GameState,input:VisibilityInput){
  requireRule(typeof input?.visible==='boolean','公開状態を指定してください。');
  if(input.all===true){
    for(const item of state.animals)item.visible=input.visible;
  }else{
    const item=state.animals.find(entry=>entry.id===input.id);
    requireRule(item,'素材が見つかりません。');
    item.visible=input.visible;
  }
  syncRoundPool(state);
}

export function saveItem(state:GameState,input:AnimalInput,newId:string) {
  const name=typeof input.name==='string'?input.name.trim():'';
  const image=typeof input.image==='string'?input.image:'';
  requireRule(name&&Array.from(name).length<=24,'素材の名前を24文字以内で入力してください。');
  requireRule(typeof input.visible==='boolean','公開状態を指定してください。');
  requireRule(!image||(image.length<=420_000&&/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)),'画像が大きすぎるか、対応していない形式です。');
  const existing=state.animals.find(item=>item.id===input.id);
  requireRule(!input.id||existing,'素材が見つかりません。');
  requireRule(!state.animals.some(item=>item.id!==input.id&&item.name===name),'同じ名前の素材が登録されています。');
  requireRule(existing||image,'画像を選んでください。');
  requireRule(input.sprite===undefined||input.sprite===null||spriteFrameCount(input.sprite),'横1列・10コマまたは6コマのPNGを選んでください。');
  const data:Omit<Animal,'id'>={name,image:image||existing?.image||'',visible:input.visible};
  if(input.sprite!==undefined)data.sprite=input.sprite;
  if(existing)Object.assign(existing,data);
  else state.animals.push({id:newId,...data});
  syncRoundPool(state);
}

export function setWords(state:GameState,words:StampWord[]) {
  requireRule(Array.isArray(words)&&words.length<=80&&words.every(w=>typeof w?.text==='string'&&w.text.trim()&&Array.from(w.text.trim()).length<=8&&typeof w.active==='boolean'),'スタンプの言葉は1〜8文字で入力してください。');
  const clean=words.map(w=>({text:w.text.trim(),active:w.active}));
  requireRule(new Set(clean.map(w=>w.text)).size===clean.length,'同じ言葉が複数あります。');
  requireRule(clean.some(w=>w.active),'今回使う言葉を1つ以上選んでください。');
  state.words=clean;
}

export function syncRoundPool(state:GameState){
  if(!state.round)return;
  const drawn=state.round.drawn;
  const drawnIds=new Set(drawn.map(item=>item.id));
  const pending=state.animals.filter(item=>item.visible&&!drawnIds.has(item.id)).map(item=>({...item}));
  state.round.pool=[...drawn,...pending];
}

export function startRound(state:GameState,id:string) {
  const pool=state.animals.filter(item=>item.visible).map(item=>({...item}));
  const minimum=displaySettings(state).cardSide**2;
  requireRule(pool.length>=minimum,'公開中の素材を'+minimum+'種類以上用意してください。');
  state.round={id,pool,drawn:[]};
}

export function drawItem(state:GameState,random:()=>number,revealAt:number) {
  requireRule(state.round,'抽選を始めてください。');
  const used=new Set(state.round.drawn.map(item=>item.id));
  const remaining=state.round.pool.filter(item=>!used.has(item.id));
  requireRule(remaining.length,'すべて抽選済みです。');
  state.round.drawn.push(choose(remaining,random));
  state.round.revealAt=revealAt;
}

export const roundId = (round: NonNullable<GameState['round']>) => round.id ?? 'legacy';

export function revealedDrawCount(round: NonNullable<GameState['round']>, now: number) {
  return Math.max(0, round.drawn.length - ((round.revealAt ?? 0) > now ? 1 : 0));
}

export function latestDraw(state:GameState) {
  const round=state.round;
  const item=round?.drawn.at(-1) ?? null;
  const count=round?.drawn.length ?? 0;
  return {
    revision:[round?.id ?? (round?'legacy':'waiting'),count,item?.id ?? '',round?.pool?.length??0,displaySettings(state).markStyle,displaySettings(state).dimension,displaySettings(state).cardSide,displaySettings(state).zooMotion,displaySettings(state).decorationMode,displaySettings(state).decorationLimit,round?.decorations?.length??0].join(':'),
    display:displaySettings(state),
    roundId: round ? roundId(round) : null,
    drawnIds: round?.drawn.map(entry=>entry.id) ?? [],
    number:count,
    revealAt:item ? round?.revealAt ?? 0 : 0,
    item:item ? {
      id:item.id,name:item.name,emoji:item.emoji,image:item.image,visible:item.visible,
      ...(Object.hasOwn(item,'sprite')?{sprite:item.sprite}:{}),
    } : null,
  };
}
