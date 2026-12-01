import type { Animal, Catalog, DisplaySettings, DrawResult, GameState, Theme } from '../../shared/types';
import winterOrnaments from './winter-ornaments.json';
export type AdminState = GameState & { display?: Partial<DisplaySettings> };
export const themes = {
  animals: { title:'どうぶつビンゴ', label:'どうぶつ', item:'動物', cover:['🦁','🐼','🐰'] },
  winter: { title:'冬のビンゴ', label:'冬', item:'素材', cover:['⛄','🧤','🎿'] },
};
export class RequestError extends Error {
  constructor(message: string, readonly status: number){super(message);}
}

export async function request<T>(theme: Theme, path: string, body?: object, signal?: AbortSignal): Promise<T> {
  const response=await fetch('/api/'+path+'?theme='+theme,body===undefined?{signal}:{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal,
  });
  const value=await response.json();
  if(!response.ok)throw new RequestError(value.error??'通信に失敗しました。',response.status);
  return value;
}
export const getCatalog=(theme:Theme)=>request<Catalog>(theme,'catalog');
export const sleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
export function message(error:unknown){return error instanceof Error?error.message:'エラーが発生しました。';}
export type Artwork = Partial<Pick<Animal,'id'|'name'|'sprite'|'emoji'|'image'>>;
const winterOrnamentNames=new Map(winterOrnaments.map(({id,name})=>[id,name]));

export function resolveArtworkImage(item?: Artwork | null,highResolution=false){
  const image=item?.image;
  const id=item?.id;
  if(id&&item.name&&winterOrnamentNames.get(id)===item.name&&
    (!image||(id==='winter-51'&&image==='/data/winter/pinecone.png'))){
    if(highResolution)return '/ornaments/winter/fronts-hd/'+id+'.webp';
    return '/ornaments/winter/fronts/'+id+'.png';
  }
  return image;
}

export function watchDraw(theme:Theme, onResult:(result:DrawResult,hydrated:boolean)=>void | Promise<void>,
  { interval=900,view='',background=false } = {}){
  let etag:string|null=null,hydrated=false,stopped=false;
  let timer:ReturnType<typeof setTimeout>|undefined;
  const controller=new AbortController();
  async function poll(){
    try{
      if(background||!document.hidden){
        const response=await fetch('/api/latest-draw?theme='+theme+(view?'&view='+view:''),{
          headers:etag?{'If-None-Match':etag}:{},cache:'no-store',
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(6000)]),
        });
        if(response.ok&&!stopped){
          await onResult(await response.json(),hydrated);
          etag=response.headers.get('ETag');
          hydrated=true;
        }
      }
    }catch{
      // The next poll retries a disconnected request.
    }finally{
      if(!stopped)timer=setTimeout(poll,interval);
    }
  }
  void poll();
  return ()=>{stopped=true;controller.abort();clearTimeout(timer);};
}

export async function animateDraw(items:Artwork[], show:(item:Artwork)=>void, duration=930){
  if(!items.length||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  for(const delay of [70,75,90,110,145,195,245]){
    show(items[Math.floor(Math.random()*items.length)]);
    await sleep(delay*duration/930);
  }
}
