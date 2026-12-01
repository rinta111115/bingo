import { decorationMinSpacing, displaySettings, requireRule, revealedDrawCount, roundId as room } from '../../../shared/bingo-game.ts';
import type { DecorationCursor, DecorationParticipant, DecorationStatus, GameState, Round, TreePoint } from '../../../shared/types.ts';

interface Repository {
  read(theme:'winter'):Promise<GameState>;
  update(theme:'winter',change:(state:GameState)=>void):Promise<GameState>;
}
interface CursorState {
  cursor:DecorationCursor;
  expires:number;
  targets:{key:string;revision:number;point:TreePoint;angle:number;expires:number}[];
}
const cursorLifetime=1800;
const targetLifetime=700;
const tokenPattern=/^[a-f0-9]{32}$/;
const distance=(a:TreePoint,b:TreePoint)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const revealedDraw=(round:Round)=>revealedDrawCount(round,Date.now());
const coordinate=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=1;
const isRecord=(value:unknown):value is Record<string,unknown>=>Boolean(value&&typeof value==='object'&&!Array.isArray(value));
function pointFrom(value:unknown):TreePoint|null{
  if(!isRecord(value))return null;
  const {x,y,z}=value;
  return typeof x==='number'&&Math.abs(x)<=8&&typeof y==='number'&&y>=0&&y<=8&&
    typeof z==='number'&&Math.abs(z)<=8?{x,y,z}:null;
}

export function createTreeDecoration(repository:Repository){
  let activeRound='';
  let activeDraw=0;
  let treeFull=false;
  let leader={key:'',expires:0};
  const registered=new Map<string,{player:DecorationParticipant;status:DecorationStatus}>();
  const cursors=new Map<string,CursorState>();

  function activate(round:Round){
    if(activeRound!==room(round)){
      activeRound=room(round);
      activeDraw=0;
      treeFull=false;
      leader={key:'',expires:0};
      registered.clear();
      cursors.clear();
    }
    const drawNumber=revealedDraw(round);
    if(drawNumber>activeDraw){
      activeDraw=drawNumber;
      cursors.clear();
    }
  }
  function verifyRound(state:GameState,roundId:unknown){
    requireRule(displaySettings(state).decorationMode&&state.round,'飾り付けモードの抽選を待っています。');
    requireRule(room(state.round)===roundId,'新しいラウンドに切り替わりました。');
    return state.round;
  }
  function previousPlacement(round:Round,player:DecorationParticipant){
    return round.decorations?.find(placed=>placed.id===player.placementId);
  }
  function lastThrow(round:Round,player:DecorationParticipant){
    const previous=previousPlacement(round,player);
    return player.lastThrowDraw??(previous?round.drawn.findIndex(item=>item.id===previous.item.id)+1:0);
  }
  function thrown(round:Round,player:DecorationParticipant,itemId:string){
    return player.thrownItems?.includes(itemId)||previousPlacement(round,player)?.item.id===itemId;
  }
  function remember(token:string,round:Round,player:DecorationParticipant):DecorationStatus {
    activate(round);
    const drawNumber=revealedDraw(round);
    const status={roundId:room(round),drawNumber,number:player.number,used:drawNumber>0&&lastThrow(round,player)===drawNumber,
      earned:player.earned.filter(id=>!thrown(round,player,id)).flatMap(id=>round.drawn.find(item=>item.id===id)??[])};
    registered.set(token,{player,status});
    return status;
  }

  return async (input:unknown)=>{
    requireRule(isRecord(input),'飾り付けの情報がありません。');
    const {action,token,roundId}=input;
    requireRule(typeof token==='string'&&tokenPattern.test(token),'参加情報が見つかりません。');
    const now=Date.now();

    if(action==='screen'){
      const state=await repository.read('winter');
      const round=verifyRound(state,roundId);
      const full=(round.decorations?.length??0)>=displaySettings(state).decorationLimit;
      activate(round);
      treeFull=full;
      if(leader.expires<=now||leader.key===token)leader={key:token,expires:now+2300};
      const ownsScreen=leader.key===token;
      for(const [key,state] of cursors)if(state.expires<=now)cursors.delete(key);
      if(ownsScreen&&Array.isArray(input.targets)){
        const byId=new Map([...cursors.values()].map(state=>[state.cursor.id,state]));
        for(const target of input.targets.slice(0,60)){
          if(!isRecord(target)||typeof target.id!=='string')continue;
          const state=byId.get(target.id);
          if(!state||target.revision!==state.cursor.revision)continue;
          const point=pointFrom(target.point);
          const angle=target.angle;
          state.targets=state.targets.filter(hit=>hit.expires>now&&hit.revision===state.cursor.revision).slice(-4);
          if(full||!point||typeof angle!=='number'||!Number.isFinite(angle)||Math.abs(angle)>2*Math.PI||
             round.decorations?.some(placed=>distance(placed.point,point)<decorationMinSpacing)){
            state.targets=[];
            continue;
          }
          state.targets.push({key:crypto.randomUUID(),revision:state.cursor.revision,point,angle,expires:now+targetLifetime});
        }
      }
      return {leader:ownsScreen,full,cursors:[...cursors.values()].map(state=>state.cursor)};
    }

    if(action==='aim'||action==='leave'){
      const participant=registered.get(token);
      requireRule(roundId===activeRound&&participant,'飾り付けを開き直してください。');
      if(action==='leave'){
        const previous=cursors.get(token);
        if(previous&&input.drawNumber===activeDraw&&typeof input.revision==='number'&&input.revision>=previous.cursor.revision)cursors.delete(token);
        return {ok:true};
      }
      const {player,status}=participant;
      requireRule(input.drawNumber===activeDraw&&status.drawNumber===activeDraw&&!status.used&&status.earned.length,
        '今回の抽選の飾り付けを開き直してください。');
      const {x,y,revision}=input;
      requireRule(coordinate(x)&&coordinate(y)&&typeof revision==='number'&&Number.isSafeInteger(revision)&&revision>=0,'十字の位置を確認できません。');
      for(const [key,state] of cursors)if(state.expires<=now)cursors.delete(key);
      const previous=cursors.get(token);
      if(previous&&revision<previous.cursor.revision)return {target:null,full:treeFull};
      const cursor={id:player.id,number:player.number,nickname:player.nickname,x,y,revision};
      const targets=previous?.cursor.revision===revision&&previous.cursor.x===x&&previous.cursor.y===y
        ?previous.targets.filter(hit=>hit.expires>now):[];
      cursors.set(token,{cursor,expires:now+cursorLifetime,targets});
      return {target:treeFull?null:targets.at(-1)?.key??null,full:treeFull,activeCursors:cursors.size};
    }

    if(action==='status'){
      const round=verifyRound(await repository.read('winter'),roundId);
      activate(round);
      const player=round.decorationPlayers?.[token];
      if(!player)return null;
      return remember(token,round,player);
    }

    if(action==='hole'){
      const nickname=typeof input.nickname==='string'?input.nickname.trim():'';
      const cells=input.card;
      const itemId=input.itemId;
      requireRule(nickname&&Array.from(nickname).length<=10,'ニックネームを1〜10文字で入力してください。');
      requireRule(Array.isArray(cells)&&cells.every(id=>typeof id==='string')&&typeof itemId==='string','カードを確認できません。');
      const state=await repository.update('winter',state=>{
        const round=verifyRound(state,roundId);
        const players=round.decorationPlayers??={};
        let player=players[token];
        if(!player){
          const side=displaySettings(state).cardSide;
          requireRule(cells.length===side**2&&new Set(cells).size===cells.length&&cells.every(id=>round.pool.some(item=>item.id===id)),
            '今回の抽選で使えるカードを作ってください。');
          player=players[token]={id:crypto.randomUUID(),number:Object.keys(players).length+1,nickname,card:cells,earned:[]};
        }
        requireRule(player.card.includes(itemId)&&round.drawn.some(item=>item.id===itemId),'抽選済みのマスに穴を開けてください。');
        requireRule(round.drawn.at(-1)?.id!==itemId||(round.revealAt??0)<=Date.now(),'抽選結果の表示をお待ちください。');
        if(!player.earned.includes(itemId))player.earned.push(itemId);
      });
      const round=verifyRound(state,roundId);
      const player=round.decorationPlayers![token];
      return remember(token,round,player);
    }

    requireRule(action==='throw','その操作は利用できません。');
    const cursor=cursors.get(token);
    const hit=cursor?.targets.find(hit=>hit.key===input.target&&hit.expires>now&&hit.revision===cursor.cursor.revision);
    const state=await repository.update('winter',state=>{
      const round=verifyRound(state,roundId);
      const player=round.decorationPlayers?.[token];
      requireRule(player,'先にマスに穴を開けてください。');
      const drawNumber=revealedDraw(round);
      requireRule(drawNumber>0&&input.drawNumber===drawNumber,'次の抽選結果に切り替わりました。もう一度狙ってください。');
      if(lastThrow(round,player)===drawNumber)return;
      const placements=round.decorations??=[];
      const limit=displaySettings(state).decorationLimit;
      requireRule(placements.length<limit,'ツリーの飾り付けが上限（'+limit+'個）に達しました。');
      requireRule(activeRound===room(round)&&hit,'照準が外れました。もう一度狙ってください。');
      const item=round.drawn.find(item=>item.id===input.itemId&&player.earned.includes(item.id)&&!thrown(round,player,item.id));
      requireRule(item,'穴を開けた飾りを選んでください。');
      requireRule(!placements.some(placed=>distance(placed.point,hit.point)<decorationMinSpacing),'その場所には先に飾りが付きました。別の場所を狙ってください。');
      const id=crypto.randomUUID();
      placements.push({id,item,point:hit.point,angle:hit.angle});
      player.lastThrowDraw=drawNumber;
      (player.thrownItems??=[]).push(item.id);
    });
    const round=verifyRound(state,roundId);
    const player=round.decorationPlayers![token];
    const result=remember(token,round,player);
    cursors.delete(token);
    return result;
  };
}
