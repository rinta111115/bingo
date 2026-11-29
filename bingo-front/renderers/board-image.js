function box(element,origin){
  const rect=element.getBoundingClientRect();
  return {x:rect.x-origin.x,y:rect.y-origin.y,w:rect.width,h:rect.height};
}

function rounded(context,area,radius,fill,stroke,width=1){
  if(fill)context.fillStyle=fill;
  if(stroke){context.strokeStyle=stroke;context.lineWidth=width;}
  context.beginPath();
  context.roundRect(area.x,area.y,area.w,area.h,radius);
  if(fill)context.fill();
  if(stroke)context.stroke();
}

function arch(context,area){
  const {x,y,w,h}=area;
  const r=h*.43;
  context.beginPath();
  context.moveTo(x,y+h);
  context.lineTo(x,y+r);
  context.bezierCurveTo(x,y-r*.33,x+w,y-r*.33,x+w,y+r);
  context.lineTo(x+w,y+h);
}

function text(context,element,area,style){
  context.fillStyle=style.color;
  context.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
  context.textAlign='center';
  context.textBaseline='middle';
  context.fillText(element.textContent,area.x+area.w/2,area.y+area.h/2,area.w);
}

function art(context,element,area,style){
  context.save();
  context.globalAlpha=Number(style.opacity)||0;
  const strip=element.querySelector('.sprite-strip');
  if(strip?.naturalWidth){
    const css=getComputedStyle(strip);
    const tx=css.transform==='none'?0:new DOMMatrixReadOnly(css.transform).m41;
    const count=Number(strip.dataset.spriteFrames)||6;
    const frame=Math.min(count-1,Math.max(0,Math.round(-tx/(strip.offsetWidth/count))));
    const width=strip.naturalWidth/count;
    context.drawImage(strip,frame*width,0,width,strip.naturalHeight,area.x,area.y,area.w,area.h);
  }else if(element instanceof HTMLImageElement){
    if(element.naturalWidth){
      const ratio=Math.min(area.w/element.naturalWidth,area.h/element.naturalHeight);
      const w=element.naturalWidth*ratio,h=element.naturalHeight*ratio;
      context.drawImage(element,area.x+(area.w-w)/2,area.y+(area.h-h)/2,w,h);
    }
  }else text(context,element,area,style);
  context.restore();
}

export function capture2D(board){
  const bounds=board.getBoundingClientRect();
  const canvas=document.createElement('canvas');
  const scale=1200/Math.max(bounds.width,bounds.height);
  const margin=6;
  canvas.width=Math.ceil((bounds.width+2*margin)*scale);
  canvas.height=Math.ceil((bounds.height+2*margin)*scale);
  const context=canvas.getContext('2d');
  context.scale(scale,scale);
  context.translate(margin,margin);
  const paper=board.classList.contains('paper-card');
  const winter=document.body.classList.contains('theme-winter');
  if(paper){
    const style=getComputedStyle(board);
    rounded(context,{x:0,y:3,w:bounds.width,h:bounds.height},12,winter?'#9fb9c8':'#c2b08d');
    rounded(context,{x:0,y:0,w:bounds.width,h:bounds.height},12,style.backgroundColor);
    context.save();
    context.clip();
  }

  for(const tile of board.querySelectorAll('.tile')){
    const area=box(tile,bounds);
    const style=getComputedStyle(tile);
    const border=Number.parseFloat(style.borderTopWidth)||0;
    rounded(context,area,paper?0:Math.min(9,area.w/8),style.backgroundColor,paper?null:style.borderTopColor,border);
    if(!paper&&tile.classList.contains('draw-hit')){
      rounded(context,{x:area.x+1,y:area.y+1,w:area.w-2,h:area.h-2},8,null,style.borderTopColor,2);
    }
    const picture=tile.querySelector('.art');
    const opening=tile.querySelector('.paper-opening');
    if(opening){
      const openingArea=box(opening,bounds);
      const punched=tile.classList.contains('punched');
      arch(context,openingArea);
      context.closePath();
      if(punched){
        const gradient=context.createLinearGradient(0,openingArea.y,0,openingArea.y+openingArea.h);
        gradient.addColorStop(0,winter?'#516a7c':'#6f6856');
        gradient.addColorStop(1,winter?'#b7ccda':'#cec2a8');
        context.fillStyle=gradient;
        context.fill();
        const flap=opening.querySelector('.paper-flap');
        const flapArea=box(flap,bounds);
        context.save();
        context.clip();
        context.fillStyle=winter?'#c4d2dc':'#d9cfb8';
        context.fillRect(flapArea.x,flapArea.y,flapArea.w,flapArea.h);
        const pictureArea=box(picture,bounds);
        const sourceWidth=picture.offsetWidth,sourceHeight=picture.offsetHeight;
        if(sourceWidth&&sourceHeight){
          context.translate(pictureArea.x,pictureArea.y);
          context.scale(pictureArea.w/sourceWidth,pictureArea.h/sourceHeight);
          art(context,picture,{x:0,y:0,w:sourceWidth,h:sourceHeight},getComputedStyle(picture));
        }
        context.restore();
      }else{
        context.fillStyle=getComputedStyle(opening.querySelector('.paper-flap')).backgroundColor;
        context.fill();
        art(context,picture,box(picture,bounds),getComputedStyle(picture));
      }
      arch(context,openingArea);
      context.strokeStyle=tile.classList.contains('draw-hit')?(winter?'#39739f':'#967020'):'#8d8169';
      context.lineWidth=tile.classList.contains('draw-hit')?2:1;
      context.stroke();
    }else art(context,picture,box(picture,bounds),getComputedStyle(picture));

    const title=tile.querySelector('.tile-name');
    text(context,title,box(title,bounds),getComputedStyle(title));
    const stamp=tile.querySelector('.stamp');
    if(stamp){
      const css=getComputedStyle(stamp);
      const w=stamp.offsetWidth,h=stamp.offsetHeight;
      context.save();
      context.translate(area.x+area.w/2,area.y+area.h/2);
      context.rotate(-13*Math.PI/180);
      context.beginPath();
      context.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);
      context.fillStyle=css.backgroundColor;
      context.fill();
      context.strokeStyle=css.borderTopColor;
      context.lineWidth=1;
      context.stroke();
      context.beginPath();
      context.ellipse(0,0,w/2-2,h/2-2,0,0,Math.PI*2);
      context.stroke();
      text(context,stamp,{x:-w*.43,y:-h/2,w:w*.86,h},css);
      context.restore();
    }
  }

  if(paper){
    for(const line of board.querySelectorAll('.winning-line')){
      const ratio=name=>Number.parseFloat(line.style.getPropertyValue(name))/100;
      const x=2+ratio('--x')*board.clientWidth,y=2+ratio('--y')*board.clientHeight;
      const length=ratio('--length')*board.clientWidth;
      const angle=Number.parseFloat(line.style.getPropertyValue('--angle'));
      context.beginPath();
      context.moveTo(x,y);
      context.lineTo(x+length*Math.cos(angle),y+length*Math.sin(angle));
      context.strokeStyle='#a3630aad';
      context.lineWidth=4;
      context.lineCap='round';
      context.stroke();
    }
    context.restore();
    rounded(context,{x:1,y:1,w:bounds.width-2,h:bounds.height-2},11,null,getComputedStyle(board).borderTopColor,2);
  }
  return canvas.toDataURL('image/png');
}
