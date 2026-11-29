import type { GameState, Theme } from './types.ts';
const previousAnimals = [
  ['🦁','ライオン'],['🐼','パンダ'],['🐰','ウサギ'],['🐘','ゾウ'],['🦊','キツネ'],
  ['🐨','コアラ'],['🐯','トラ'],['🐸','カエル'],['🐧','ペンギン'],['🐻','クマ'],
  ['🐵','サル'],['🐹','ハムスター'],['🐶','イヌ'],['🐱','ネコ'],['🐭','ネズミ'],
  ['🐮','ウシ'],['🐷','ブタ'],['🐴','ウマ'],['🐑','ヒツジ'],['🐐','ヤギ'],
  ['🦒','キリン'],['🦓','シマウマ'],['🦛','カバ'],['🦏','サイ'],['🐪','ラクダ'],
  ['🦘','カンガルー'],['🦔','ハリネズミ'],['🐿️','リス'],['🦦','カワウソ'],['🦝','アライグマ'],
  ['🐢','カメ'],['🐊','ワニ'],['🦩','フラミンゴ'],['🦉','フクロウ'],['🐬','イルカ'],
  ['🐃','スイギュウ'],['🐆','チーター'],['🪶','ダチョウ'],
  ['🦇','コウモリ'],['🦌','シカ'],
  ['🐔','ニワトリ'],['🦙','アルパカ'],
  ['🦆','カモ'],['🦫','ビーバー'],
  ['🦭','アザラシ'],['🐋','クジラ'],['🐻‍❄️','ホッキョクグマ'],
  ['🐍','ヘビ'],['🦎','トカゲ'],['🦂','サソリ']
].map(([emoji,name],i)=>({id:'animal-'+(i+1),emoji,name,visible:true,image:''}));
const retiredAnimals=new Set(['animal-39','animal-40','animal-41','animal-42']);
const animals=[
  ...previousAnimals.filter(item=>!retiredAnimals.has(item.id)),
  ...[['🐾','カピバラ'],['🐙','タコ'],['🦀','カニ'],['🐾','ミーアキャット']]
    .map(([emoji,name],i)=>({id:'animal-'+(i+51),emoji,name,visible:true,image:''})),
];
const previousWinter = [
  ['⛄','雪だるま'],['❄️','雪の結晶'],['🧤','手袋'],['🧣','マフラー'],['🧥','コート'],
  ['🥾','ブーツ'],['🧦','靴下'],['🎿','スキー'],['🛷','そり'],['⛸️','スケート'],
  ['🏂','スノーボード'],['⛷️','スキーヤー'],['🏔️','雪山'],['🌨️','雪雲'],['🧊','氷'],
  ['☕','ホットココア'],['🍊','みかん'],['🍲','お鍋'],['🍢','おでん'],['🍠','焼きいも'],
  ['🥘','シチュー'],['🍵','温かいお茶'],['🔥','たき火'],['🕯️','ろうそく'],['🎄','クリスマスツリー'],
  ['🎅','サンタクロース'],['🎁','プレゼント'],['🦌','トナカイ'],['🔔','ベル'],['🎍','門松'],
  ['🎌','お正月'],['🪁','たこあげ'],['♨️','温泉'],['🌺','冬の花'],['🍓','いちご']
].map(([emoji,name],i)=>({id:'winter-'+(i+1),emoji,name,visible:true,image:''}));

const retainedWinter=new Set([
  '雪だるま','雪の結晶','手袋','マフラー','コート','ブーツ','靴下',
  'スキー','そり','スケート','雪山','氷','ホットココア','みかん','焼きいも',
  'たき火','ろうそく','クリスマスツリー','サンタクロース','プレゼント',
  'トナカイ','ベル','門松','たこあげ','いちご',
]);
const newWinter=[
  ['⭐','星飾り'],['🎀','赤いリボン'],['🔴','赤いオーナメント'],['🟡','金のオーナメント'],
  ['🍬','キャンディ'],['🍭','ペロペロキャンディ'],['🍪','ジンジャークッキー'],
  ['🏠','お菓子の家'],['🍫','チョコレート'],['🧁','クリスマスカップケーキ'],
  ['🍰','クリスマスケーキ'],['🍎','りんご'],['🌰','栗'],['🥜','くるみ'],
  ['🧸','くまのぬいぐるみ'],['','松ぼっくり'],['🐧','ペンギン飾り'],['🐇','雪うさぎ'],
  ['🔑','金の鍵'],['🕰️','古い時計'],['🎺','ラッパ'],['🥁','太鼓'],
  ['🧶','毛糸玉'],['🏮','ランタン'],['📯','ホルン'],
].map(([emoji,name],i)=>({id:'winter-'+(i+36),emoji,name,visible:true,image:''}));
const winter=[...previousWinter.filter(item=>retainedWinter.has(item.name)),...newWinter];

const catalog = {
  animals: { animals, words: ['あたり！','やった！','いいね！','みーつけた！'] },
  winter: { animals:winter, words: ['見つけた！','ほっこり','雪だよ！','やった！'] },
};
export const defaultTheme = 'animals';
export const isTheme = (value: unknown): value is Theme => typeof value==='string'&&Object.hasOwn(catalog,value);
export function applyDefaultVisibility(theme:Theme,state:GameState,side:unknown){
  const preset=catalog[theme].animals;
  const defaults=new Set(preset.slice(0,side===4?50:35).map(item=>item.id));
  const presetIds=new Set(preset.map(item=>item.id));
  for(const item of state.animals){
    if(presetIds.has(item.id))item.visible=defaults.has(item.id);
  }
}

export function initialTheme(theme:Theme):GameState {
  const preset=catalog[theme];
  const state={catalogVersion:2,visibilityDefaultsVersion:1,animals:structuredClone(preset.animals),words:preset.words.map(text=>({text,active:true})),round:null};
  applyDefaultVisibility(theme,state,3);
  return state;
}


// Upgrade an existing catalog once while keeping edited entries and active round snapshots.
function upgradeItems(theme:Theme,state:GameState):GameState {
  if(state.catalogVersion===2||theme==='winter'&&state.catalogVersion===1)return state;
  const preset=catalog[theme].animals;
  const currentIds=new Set(preset.map(item=>item.id));
  const previous=theme==='winter'?previousWinter:previousAnimals;
  const retired=new Map(previous.filter(item=>!currentIds.has(item.id)).map(item=>[item.id,item]));
  const entries=state.animals.filter(item=>{
    const original=retired.get(item.id);
    return !original||item.name!==original.name||item.emoji!==original.emoji||
      item.visible!==original.visible||item.image!==original.image||Object.hasOwn(item,'sprite');
  });
  const ids=new Set(entries.map(item=>item.id));
  const names=new Set(entries.map(item=>item.name));
  const additions=preset.filter(item=>!ids.has(item.id)&&!names.has(item.name));
  return {...state,catalogVersion:2,animals:[...entries,...structuredClone(additions)]};
}

export function upgradeCatalog(theme:Theme,state:GameState):GameState {
  const upgraded=upgradeItems(theme,state);
  if(upgraded.visibilityDefaultsVersion===1)return upgraded;
  const presetIds=new Set(catalog[theme].animals.map(item=>item.id));
  const presetItems=upgraded.animals.filter(item=>presetIds.has(item.id));
  if(presetItems.every(item=>item.visible)){
    applyDefaultVisibility(theme,upgraded,upgraded.display?.cardSide);
  }
  return {...upgraded,visibilityDefaultsVersion:1};
}
