import type { Metadata } from 'next';
import { Admin } from '../components/Admin';
import { Player } from '../components/Player';
import { Projection } from '../components/Projection';
import { ThemeLinks } from '../components/common';
import { defaultTheme, isTheme } from '../../shared/themes';
import { themes } from '../lib/client';

type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};

export async function generateMetadata({searchParams}:Props):Promise<Metadata>{
  const {theme}=await searchParams;
  return {title:isTheme(theme)?themes[theme].title:'ビンゴ'};
}
export default async function Page({searchParams}:Props){
  const params=await searchParams;
  const theme=isTheme(params.theme)?params.theme:defaultTheme;
  const projection=params.display!==undefined;
  const admin=params.admin!==undefined;
  const chooser=!admin&&!isTheme(params.theme);
  return <div className={theme==='winter'?'theme-winter app-theme':'app-theme'}>
    {projection?<Projection theme={theme}/>:admin?<>
      <header><a href="/">ビンゴ</a></header><Admin theme={theme}/>
    </>:chooser?<>
      <header><a href="/">ビンゴ</a><a href={'/?admin&theme='+theme}>管理画面</a></header>
      <main><div className="panel hero">
        <h1>ビンゴ</h1><p>遊ぶテーマをえらんでください。</p><ThemeLinks/>
      </div></main>
    </>:<Player theme={theme}/>}
  </div>;
}
