import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import winterOrnaments from '../../../../lib/winter-ornaments.json';

const folders = new Set(['animals','person','winter','zoo']);
const winterModels = new Set([
  'snow-twin-evergreens.glb',
  ...winterOrnaments.map(({name})=>name+'.glb'),
]);
export const runtime='nodejs';
export async function GET(_request: Request,{params}:{params:Promise<{folder:string;name:string}>}){
  const {folder,name}=await params;
  if(!folders.has(folder)||!(/^[-\w]+\.(?:png|jpg)$/.test(name)||(folder==='winter'&&winterModels.has(name))))return new Response(null,{status:404});
  try{
    const file=await readFile(join(process.cwd(),'..','data',folder,name));
    return new Response(new Uint8Array(file),{headers:{
      'Content-Type':name.endsWith('.glb')?'model/gltf-binary':name.endsWith('.png')?'image/png':'image/jpeg',
      'Cache-Control':'no-cache',
    }});
  }catch(error){
    if((error as NodeJS.ErrnoException).code==='ENOENT')return new Response(null,{status:404});
    throw error;
  }
}
