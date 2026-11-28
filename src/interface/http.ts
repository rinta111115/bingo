import { BingoRuleError } from '../domain/bingo-game';
import { defaultTheme } from '../domain/themes';
import { authorized, cookie, createSession } from '../infrastructure/admin-session';
import { bingo } from '../infrastructure/services';

const requestLimit=900_000;

const json = (value: unknown,status=200,headers: HeadersInit = {}) =>
  Response.json(value,{status,headers:{'Cache-Control':'no-store',...headers}});

export async function handle(request: Request, action: string) {
  try {
    const url = new URL(request.url);
    const theme = bingo.parseTheme(url.searchParams.get('theme') ?? defaultTheme);
    const secret = process.env.ADMIN_PASSWORD;
    if(request.method==='GET'){
      if(action==='catalog')return json(await bingo.catalog(theme));
      if(action==='latest-draw'){
        const {revision,...result}=await bingo.latestDraw(theme,url.searchParams.get('view'));
        const headers={ETag:'"'+revision+'"','Cache-Control':'no-store'};
        return request.headers.get('if-none-match')===headers.ETag
          ? new Response(null,{status:304,headers}) : json(result,200,headers);
      }
      if(action==='admin'){
        return await authorized(request,{ADMIN_PASSWORD:secret})
          ? json(await bingo.admin(theme)) : json({error:'管理者としてログインしてください。'},401);
      }
      return json({error:'操作が見つかりません。'},404);
    }
    const origin=request.headers.get('origin');
    if(origin && new URL(origin).host!==(request.headers.get('host')??url.host)){
      return json({error:'この操作を実行できません。'},403);
    }
    if(!request.headers.get('content-type')?.startsWith('application/json')){
      return json({error:'JSONが必要です。'},415);
    }
    if(Number(request.headers.get('content-length'))>requestLimit){
      return json({error:'送信するデータが大きすぎます。'},413);
    }
    if(action==='login'){
      if(!secret)return json({error:'.env に管理者パスワードを設定してください。'},503);
      const value=await createSession(secret,(await request.json())?.password);
      return value ? json({ok:true},200,cookie(request,value,8*3600))
        : json({error:'パスワードを確認してください。'},401);
    }
    if(!await authorized(request,{ADMIN_PASSWORD:secret}))return json({error:'管理者としてログインしてください。'},401);

    switch(action){
      case 'logout':return json({ok:true},200,cookie(request,'',0));
      case 'animal':{
        const body=await request.json();
        if(!body||typeof body!=='object')return json({error:'素材の情報を入力してください。'},400);
        return json(await bingo.saveItem(theme,body));
      }
      case 'animal-visibility':return json(await bingo.setItemVisibility(theme,await request.json()));
      case 'display':return json(await bingo.setDisplay(theme,await request.json()));
      case 'words':return json(await bingo.setWords(theme,(await request.json())?.words));
      case 'round':return json(await bingo.startRound(theme));
      case 'draw':return json(await bingo.draw(theme));
      default:return json({error:'操作が見つかりません。'},404);
    }
  }catch(error){
    if(error instanceof BingoRuleError||error instanceof SyntaxError)return json({error:error.message},400);
    console.error(error);
    return json({error:'サーバーでエラーが発生しました。'},500);
  }
}
