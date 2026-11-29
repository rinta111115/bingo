export const runtime='nodejs';
export const dynamic='force-dynamic';

async function proxy(request:Request,{params}:{params:Promise<{action:string}>}){
  const incoming=new URL(request.url);
  const {action}=await params;
  const port=process.env.BINGO_BACKEND_PORT??'8788';
  const endpoint=new URL('/api/'+encodeURIComponent(action)+incoming.search,'http://127.0.0.1:'+port);
  const headers=new Headers();
  for(const key of ['cookie','origin','content-type','if-none-match']){
    const value=request.headers.get(key);
    if(value!==null)headers.set(key,value);
  }
  headers.set('x-bingo-public-host',request.headers.get('host')??incoming.host);
  headers.set('x-bingo-public-proto',request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()==='https'||incoming.protocol==='https:'?'https':'http');
  try{
    const init:RequestInit&{duplex?:'half'}={method:request.method,headers,cache:'no-store',redirect:'manual',signal:request.signal};
    if(request.body){init.body=request.body;init.duplex='half';}
    const result=await fetch(endpoint,init);
    const responseHeaders=new Headers();
    for(const key of ['content-type','cache-control','etag','set-cookie']){
      const value=result.headers.get(key);
      if(value!==null)responseHeaders.set(key,value);
    }
    return new Response(result.body,{status:result.status,headers:responseHeaders});
  }catch{
    return Response.json({error:'バックエンドに接続できません。起動状態を確認してください。'},{status:502,headers:{'Cache-Control':'no-store'}});
  }
}
export {proxy as GET,proxy as POST};
