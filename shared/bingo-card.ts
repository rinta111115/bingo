import type { CardSide } from './types.ts';
export const cardSide = (value: unknown): CardSide => value===4 ? 4 : 3;

export function winningLines(marks: readonly unknown[]){
  const side=cardSide(Math.sqrt(marks.length));
  const positions=Array.from({length:side},(_,i)=>i);
  const lines=[
    ...positions.map(row=>positions.map(column=>row*side+column)),
    ...positions.map(column=>positions.map(row=>row*side+column)),
    positions.map(i=>i*(side+1)),
    positions.map(i=>(i+1)*(side-1)),
  ];
  return lines.filter(line=>line.every(index=>marks[index]));
}

export const choose = <T>(items: readonly T[], random = Math.random) => items[Math.floor(random() * items.length)];
export function toggleStamp(current: string | null, words: readonly string[], random = Math.random) {
  return current ? null : choose(words, random) || 'あたり';
}
