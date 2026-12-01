export function browserToken(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('');
}

let fallbackId: string | undefined;

export function bingoParticipantId(){
  const key='bingo-winner-participant';
  try{
    const saved=localStorage.getItem(key);
    if(saved&&/^[a-f0-9]{32}$/.test(saved))return saved;
    const id=browserToken();
    localStorage.setItem(key,id);
    return id;
  }catch{
    return fallbackId ??= browserToken();
  }
}
