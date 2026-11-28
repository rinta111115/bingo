export async function readArtwork(file: FormDataEntryValue | null, sprite=false):Promise<string|undefined>{
  if(!(file instanceof File)||!file.size)return undefined;
  if(file.size>12_000_000)throw new Error('12 MB以下の画像を選んでください。');
  if(sprite&&file.type!=='image/png')throw new Error('透過PNGを選んでください。');
  const url=URL.createObjectURL(file);
  try{
    const image=new Image();
    image.src=url;
    await image.decode();
    const canvas=document.createElement('canvas');
    if(!sprite){
      const ratio=Math.min(1,384/Math.max(image.width,image.height));
      canvas.width=Math.max(1,Math.round(image.width*ratio));
      canvas.height=Math.max(1,Math.round(image.height*ratio));
      canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height);
      return canvas.toDataURL('image/webp',.84);
    }
    const count=image.width===image.height*10?10:6;
    if(image.width%count!==0)throw new Error('横1列の10コマ（正方形）または6コマのPNGを選んでください。');
    const frame=image.width/count;
    const size=count===10?Math.min(image.height,256):96;
    canvas.width=count*size;
    canvas.height=size;
    const ratio=Math.min(size/frame,size/image.height);
    const w=frame*ratio,h=image.height*ratio,context=canvas.getContext('2d')!;
    for(let i=0;i<count;i++)context.drawImage(image,i*frame,0,frame,image.height,i*size+(size-w)/2,(size-h)/2,w,h);
    return canvas.toDataURL('image/png');
  }finally{URL.revokeObjectURL(url);}
}
