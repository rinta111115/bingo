import type { GameState, Theme } from '../../../shared/types.ts';
export interface Bucket {
  get(key:string):Promise<{ etag:string; json():Promise<unknown> }|null>;
  put(key:string,text:string,condition:{ onlyIf:{ etagMatches?:string; etagDoesNotMatch?:string } }):Promise<unknown>;
}
import { initialTheme, defaultTheme, upgradeCatalog } from '../../../shared/themes.ts';
import { BingoRuleError, syncRoundPool } from '../../../shared/bingo-game.ts';

const key='bingo-state.json';

export function createBucketRepository(bucket:Bucket) {
  async function readDocument():Promise<{ themes:Partial<Record<Theme,GameState>>; etag:string|null }> {
    const record=await bucket.get(key);
    if(!record)return {themes:{},etag:null};
    const saved=await record.json() as GameState & {themes?:Partial<Record<Theme,GameState>>};
    // Older installations stored their animal game at the root.
    return {themes:saved.themes ?? {[defaultTheme]:saved},etag:record.etag};
  }
  function loadState(theme:Theme,saved?:GameState){
    const state=saved?upgradeCatalog(theme,saved):initialTheme(theme);
    syncRoundPool(state);
    return state;
  }
  return {
    async read(theme:Theme) {
      const {themes}=await readDocument();
      return loadState(theme,themes[theme]);
    },
    async update(theme:Theme,change:(state:GameState)=>void) {
      for(let attempt=0;attempt<6;attempt++){
        const {themes,etag}=await readDocument();
        const state=loadState(theme,themes[theme]);
        change(state);
        themes[theme]=state;
        const onlyIf=etag?{etagMatches:etag}:{etagDoesNotMatch:'*'};
        if(await bucket.put(key,JSON.stringify({themes}),{onlyIf}))return state;
      }
      throw new BingoRuleError('同時に更新されました。もう一度お試しください。');
    },
  };
}
