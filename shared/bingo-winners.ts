import { winningLines } from './bingo-card.ts';
import { displaySettings, requireRule, revealedDrawCount, roundId } from './bingo-game.ts';
import type { BingoClaim, BingoWinners, GameState, Round } from './types.ts';

export function bingoWinners(round: Round): BingoWinners {
  return round.bingo ?? {roundId:roundId(round),winners:[],announced:0,announcement:null};
}

function currentRound(state: GameState, id: unknown): Round {
  requireRule(state.round && roundId(state.round) === id, '新しい回に切り替わりました。');
  return state.round;
}

export function recordBingo(state: GameState, input: unknown, now: number) {
  requireRule(input && typeof input === 'object', 'カードの情報がありません。');
  const claim = input as BingoClaim;
  const round = currentRound(state, claim.roundId);
  requireRule(typeof claim.participantId === 'string' && /^[a-f0-9]{32}$/.test(claim.participantId), '参加情報が見つかりません。');

  const bingo = bingoWinners(round);
  if (bingo.winners.some(winner => winner.id === claim.participantId)) return;

  const nickname = typeof claim.nickname === 'string' ? claim.nickname.trim() : '';
  requireRule(nickname && Array.from(nickname).length <= 10, 'ニックネームを1〜10文字で入力してください。');
  const size = displaySettings(state).cardSide ** 2;
  const known = new Set(state.animals.map(item => item.id));
  requireRule(Array.isArray(claim.cells) && claim.cells.length === size &&
    new Set(claim.cells).size === size && claim.cells.every(id => known.has(id)), 'カードのマスを確認してください。');

  const drawn = new Set(round.drawn.slice(0,revealedDrawCount(round,now)).map(item => item.id));
  requireRule(Array.isArray(claim.marked) && claim.marked.length <= size &&
    claim.marked.every(index => Number.isInteger(index) && drawn.has(claim.cells[index])) &&
    claim.marked.includes(claim.lastMarked), '抽選済みのマスを確認してください。');
  const marked = new Set(claim.marked);
  marked.delete(claim.lastMarked);
  const before = claim.cells.map((_,index) => marked.has(index));
  const after = before.slice();
  after[claim.lastMarked] = true;
  requireRule(!winningLines(before).length && winningLines(after).length > 0, 'ビンゴが成立していません。');

  round.bingo = {...bingo,winners:[...bingo.winners,{id:claim.participantId,nickname}]};
}

export function setBingoAnnouncement(state: GameState, input: unknown, publish: boolean) {
  const round = currentRound(state,(input as {roundId?:unknown}|null)?.roundId);
  const bingo = bingoWinners(round);
  if (!publish) {
    round.bingo = {...bingo,announcement:null};
    return;
  }

  const names = bingo.winners.slice(bingo.announced).map(winner => winner.nickname);
  if (!names.length) return;
  const announced = bingo.winners.length;
  round.bingo = {...bingo,announced,announcement:{version:announced,names}};
}
