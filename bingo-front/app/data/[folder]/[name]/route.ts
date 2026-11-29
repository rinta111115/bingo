import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const folders = new Set(['animals','person','winter','zoo']);
export const runtime='nodejs';
export async function GET(_request: Request,{params}:{params:Promise<{folder:string;name:string}>}){
  const {folder,name}=await params;
  if(!folders.has(folder)||!(/^[-\w]+\.(?:png|jpg)$/.test(name)||(folder==='winter'&&name==='snow-twin-evergreens.glb')))return new Response(null,{status:404});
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
