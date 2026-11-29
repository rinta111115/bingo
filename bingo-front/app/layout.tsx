import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { spriteGroupStyles } from '../../shared/sprite-motion';
import './globals.css';

export const metadata: Metadata={title:'ビンゴ',description:'どうぶつと冬のビンゴ'};
export const viewport: Viewport={themeColor:'#eff4e9'};
const spriteStyles=spriteGroupStyles();

export default function Layout({children}:{children:ReactNode}){
  return <html lang="ja"><body><style>{spriteStyles}</style>{children}</body></html>;
}
