import { request } from './client';

export const decorate=<T,>(body:object)=>request<T>('winter','tree-decoration',body);

export function decorationToken(){
  return [...crypto.getRandomValues(new Uint8Array(16))].map(byte=>byte.toString(16).padStart(2,'0')).join('');
}

export function phoneDecorationToken(){
  const key='bingo-decoration-phone';
  const saved=localStorage.getItem(key);
  if(saved&&/^[a-f0-9]{32}$/.test(saved))return saved;
  const token=decorationToken();
  localStorage.setItem(key,token);
  return token;
}

export function cursorColor(number:number){
  return 'hsl('+((number-1)*137.508%360).toFixed(2)+' 90% 75%)';
}
