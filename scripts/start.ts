import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { loadEnvFile } from 'node:process';
import { resolve } from 'node:path';

try{loadEnvFile();}
catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}

const command=process.argv[2]==='dev'?'dev':'start';
const frontPort=process.env.BINGO_PORT??'8787';
const backendPort=process.env.BINGO_BACKEND_PORT??'8788';
if(frontPort===backendPort)throw new Error('BINGO_PORT と BINGO_BACKEND_PORT は異なるポートを指定してください。');

const require=createRequire(import.meta.url);
const env={...process.env,BINGO_BACKEND_PORT:backendPort,
  BINGO_STATE_PATH:resolve(process.env.BINGO_STATE_PATH??'bingo-state.local.json')};
const backend=spawn(process.execPath,['--experimental-strip-types',...(command==='dev'?['--watch']:[]),'src/server.ts'],
  {cwd:'bingo-backend',env,stdio:'inherit'});
const front=spawn(process.execPath,[require.resolve('next/dist/bin/next'),command,...(command==='dev'?['--webpack']:[]),'--hostname','0.0.0.0','--port',frontPort,...process.argv.slice(3)],
  {cwd:'bingo-front',env,stdio:'inherit'});
let stopping=false;
function stop(code:number){
  if(stopping)return;
  stopping=true;
  process.exitCode=code;
  for(const child of [front,backend])if(child.exitCode===null)child.kill('SIGTERM');
}
for(const child of [front,backend]){
  child.on('exit',code=>stop(code??0));
  child.on('error',error=>{console.error(error);stop(1);});
}
for(const signal of ['SIGINT','SIGTERM'] as const)process.on(signal,()=>stop(0));
