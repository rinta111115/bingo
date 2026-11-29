import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { handle } from './interface/http.ts';

const port=Number(process.env.BINGO_BACKEND_PORT??8788);
const bodyLimit=900_000;

const server=createServer(async (incoming,outgoing)=>{
  const url=new URL(incoming.url??'/','http://127.0.0.1:'+port);
  const action=url.pathname.match(/^\/api\/([a-z-]+)$/)?.[1];
  if(!action||!['GET','POST'].includes(incoming.method??'')){
    outgoing.writeHead(404).end();
    return;
  }
  const headers=new Headers();
  for(const [key,value] of Object.entries(incoming.headers)){
    if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(', '):value);
  }
  const publicHost=headers.get('x-bingo-public-host');
  if(headers.get('x-bingo-public-proto')==='https')url.protocol='https:';
  if(publicHost){
    url.port='';
    url.host=publicHost;
  }
  headers.set('host',url.host);
  try {
    const initial:RequestInit={method:incoming.method,headers};
    if(incoming.method==='POST'){
      const chunks:Buffer[]=[];
      let size=0;
      for await(const chunk of incoming){
        size+=chunk.length;
        if(size>bodyLimit){
          outgoing.writeHead(413,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify({error:'送信するデータが大きすぎます。'}));
          return;
        }
        chunks.push(chunk);
      }
      initial.body=new Uint8Array(Buffer.concat(chunks));
    }
    const response=await handle(new Request(url,initial),action);
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));
    if(response.body)Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  }catch(error){
    console.error(error);
    if(!outgoing.headersSent)outgoing.writeHead(500,{'Content-Type':'application/json; charset=utf-8'});
    outgoing.end(JSON.stringify({error:'サーバーでエラーが発生しました。'}));
  }
});
server.listen(port,'127.0.0.1',()=>console.log('Bingo API ready on http://127.0.0.1:'+port));
