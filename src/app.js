import { fadePixels } from './transitions.js';
import {WIDTH,HEIGHT,PIXELS,FPS,TOTAL,LAUNCH_MS,PALETTE,RGB,SPIRAL,createDecoder,encode,clamp,frameAt,millisecondsAt,activated,bounds,scientific,scientificParts,FULL_SAMPLE,MAX_DECIMAL_DIGITS,duration,parseUTC,formatUTC,sliderFrame,sliderValue,nearestColour} from './engine.js';
const $ = id => document.getElementById(id);
const canvas = $('monkey-canvas'), ctx=canvas.getContext('2d');
const fullCanvas=document.createElement('canvas'); fullCanvas.width=WIDTH; fullCanvas.height=HEIGHT;
const fullCtx=fullCanvas.getContext('2d');
const decodeCurrent=createDecoder();
const exactImage=fullCtx.createImageData(WIDTH,HEIGHT);
for(let i=3;i<exactImage.data.length;i+=4) exactImage.data[i]=255;
const offsets=Uint32Array.from(SPIRAL,([x,y])=>(y*WIDTH+x)*4);
const endMs=millisecondsAt(TOTAL), totalText=scientific(TOTAL), totalParts=scientificParts(TOTAL);
let sample=null, sampleNumber=null, pendingSlider=null;

// Keep the exact enumerated image for downloads, and fade only its presentation.
const displayCanvas=document.createElement('canvas'); displayCanvas.width=WIDTH; displayCanvas.height=HEIGHT;
const displayCtx=displayCanvas.getContext('2d');
const displayed=new Float64Array(WIDTH*HEIGHT*4);
const displayImage=displayCtx.createImageData(WIDTH,HEIGHT);
let targetPixels=null, fading=false, viewBox=bounds(0n);
function paint(elapsedMs=0) {
  if (!targetPixels) return;
  if (fading) {
    fading=fadePixels(displayed,targetPixels,elapsedMs);
    displayImage.data.set(displayed);
    displayCtx.putImageData(displayImage,0,0);
  }
  const box=viewBox;
  // Resizing clears canvas contents. Only resize when the crop actually changes.
  if (canvas.width!==box.width || canvas.height!==box.height) {
    canvas.width=box.width; canvas.height=box.height;
  }
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(displayCanvas,box.x,box.y,box.width,box.height,0,0,box.width,box.height);
}
let live=true, playing=false, full=false, frame=0n, anchor=0n, started=performance.now(), speed=1, lastFrame=-1n, uploadFrame=null;
const preciseUTC = ms => `${formatUTC(ms,true)}.${String(ms % 1000n).padStart(3,'0')}`;
const notice = message => { $('notice').textContent=message; };
const urlFor = n => {
  const url=new URL(location.href);url.search='';url.hash='';
  if(n===FULL_SAMPLE) url.searchParams.set('sample','full');
  else if(sample!==null && n===sampleNumber) url.searchParams.set('sample',String(sample));
  else {
    const hex=n.toString(16);
    if(hex.length<=128) url.searchParams.set('image',n.toString());
    else url.hash='image='+hex; // Large exact images never enter an HTTP request.
  }
  return url.href;
};
function selected(n, message='', autoplay=true) {
  pendingSlider=null;live=false; playing=autoplay; frame=clamp(n); anchor=frame; started=performance.now();
  notice(message); render(true);
}
function current(now=performance.now()) {
  return live ? frameAt(BigInt(Date.now())) : playing ? clamp(anchor+BigInt(Math.floor((now-started)*speed*30/1000))) : frame;
}
function fit() {
  const box=bounds(frame,full), stage=canvas.parentElement;
  // Integer upscaling; fit the full canvas on small screens with equal X/Y scale.
  const available=Math.min((stage.clientWidth-24)/box.width,(stage.clientHeight-24)/box.height);
  const scale=available>=1?Math.floor(available):available;
  canvas.style.width=`${box.width*scale}px`; canvas.style.height=`${box.height*scale}px`;
}
function render(force=false) {
  frame=current();
  $('mode').textContent=live?'LIVE':playing?'TIME TRAVEL · PLAYING':'TIME TRAVEL · STILL IMAGE';
  $('mode').classList.toggle('travel',!live);
  if (!force && frame===lastFrame) return;
  lastFrame=frame;
  const colours=decodeCurrent(frame);
  for(let i=0;i<PIXELS;i++) {
    const offset=offsets[i],rgb=RGB[colours[i]];
    exactImage.data[offset]=rgb[0];exactImage.data[offset+1]=rgb[1];exactImage.data[offset+2]=rgb[2];
  }
  fullCtx.putImageData(exactImage,0,0);
  const pixels=exactImage.data;
  if (!targetPixels) {
    displayed.set(pixels);
    displayImage.data.set(pixels);
    displayCtx.putImageData(displayImage,0,0);
  }
  targetPixels=pixels; fading=true;
  viewBox=bounds(frame,full);
  const box=viewBox;
  paint();fit();
  $('crop-description').textContent=full?'Full canvas':`Active area · ${box.width} × ${box.height} pixels`;
  $('image-number').textContent=scientific(frame,9); $('image-number').title=frame.toString(16).length<=128?frame.toString():'Use Copy image link to preserve this exact image.';
  const ms=millisecondsAt(frame), count=activated(frame);
  $('moment').textContent=`${preciseUTC(ms).replace('T',' · ')} UTC${live?' · device clock':''}`;
  $('elapsed').textContent=duration(ms-LAUNCH_MS);
  $('activated').textContent=`${count} / ${PIXELS}`;
  $('total').textContent=totalText;
  $('remaining').textContent=duration(((TOTAL-frame)*1000n+29n)/30n);
  if (!frame) $('percent').textContent='0%';
  else {
    const currentParts=scientificParts(frame);
    const ratio=currentParts.mantissa/totalParts.mantissa*100;
    const exponent=currentParts.exponent-totalParts.exponent+Math.floor(Math.log10(ratio));
    $('percent').textContent=`≈ ${(ratio/10**Math.floor(Math.log10(ratio))).toFixed(4)} × 10^${exponent}%`;
  }
  $('next').textContent=count===PIXELS?'All pixels reached':duration(millisecondsAt(1n<<BigInt(count*4))-ms);
  if (document.activeElement!==$('timeline')) $('timeline').value=String(sliderValue(frame));
  if (playing && frame===TOTAL-1n) { playing=false; anchor=frame; notice('Reached the last image of the first cycle.'); }
}
$('active-view').onclick=()=>{full=false;$('active-view').setAttribute('aria-pressed','true');$('full-view').setAttribute('aria-pressed','false');render(true);};
$('full-view').onclick=()=>{full=true;$('active-view').setAttribute('aria-pressed','false');$('full-view').setAttribute('aria-pressed','true');render(true);};
// Coalesce fast pointer events so a large sample is only decoded once per paint.
$('timeline').oninput=()=>{pendingSlider=Number($('timeline').value);};
$('explore').onclick=()=>{pendingSlider=null;selected(FULL_SAMPLE,'A varied image using all 240,000 pixels. Scrub to explore more.');};
$('live').onclick=()=>{live=true;playing=false;pendingSlider=null;history.replaceState(null,'',location.pathname);notice('Following the permanent timeline.');render(true);};
$('speed').onchange=()=>{frame=current();anchor=frame;started=performance.now();speed=Number($('speed').value);render(true);};
function visitDate(value) {
  try {
    const ms=parseUTC(value);
    if(ms<LAUNCH_MS || ms>=endMs) throw new Error('Choose a moment between launch and the end of the first cycle.');
    selected(frameAt(ms));
  } catch(error) {notice(error.message);}
}
$('date-form').onsubmit=event=>{event.preventDefault();visitDate($('date').value);};
$('distant-form').onsubmit=event=>{event.preventDefault();visitDate($('distant').value);};
$('image-form').onsubmit=event=>{
  event.preventDefault();
  try {const value=$('image-input').value;if(!new RegExp(`^\\d{1,${MAX_DECIMAL_DIGITS}}$`).test(value))throw new Error('Enter a whole, non-negative image number.'); const n=BigInt(value);if(n>=TOTAL)throw new Error('That image is beyond the first cycle.');selected(n,'Viewing an exact image.',false);}
  catch(error){notice(error.message);}
};
async function copy(n) {
  const url=urlFor(n),fallback=$('share-fallback');fallback.hidden=true;
  try {await navigator.clipboard.writeText(url);notice('Image link copied.');}
  catch {const panel=fallback.closest('details');if(panel)panel.open=true;fallback.value=url;fallback.hidden=false;fallback.focus();fallback.select();notice('Copy the selected image link.');}
}
$('share').onclick=()=>{const n=current();history.replaceState(null,'',urlFor(n));copy(n);};
$('download').onclick=()=>{
  render(true);const imageNumber=frame;fullCanvas.toBlob(blob=>{if(!blob){notice('Image download failed.');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`infinite-monkeys-${imageNumber.toString(16).slice(0,20)}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');
};
let uploadSerial=0;
async function convertUpload(){
  const serial=++uploadSerial,file=$('upload').files[0];if(!file)return;
  $('upload-result').hidden=true;uploadFrame=null;notice('Converting your image locally…');
  try {
    if(file.size>25*1024*1024)throw new Error('Choose an image smaller than 25 MB.');
    const bitmap=await createImageBitmap(file);
    if(serial!==uploadSerial){bitmap.close();return;}
    const preview=$('upload-preview'),pctx=preview.getContext('2d',{willReadFrequently:true});
    pctx.fillStyle='#000';pctx.fillRect(0,0,WIDTH,HEIGHT);
    const scale=$('image-fit').value==='cover'?Math.max(WIDTH/bitmap.width,HEIGHT/bitmap.height):Math.min(WIDTH/bitmap.width,HEIGHT/bitmap.height);
    const width=bitmap.width*scale,height=bitmap.height*scale;
    pctx.drawImage(bitmap,(WIDTH-width)/2,(HEIGHT-height)/2,width,height);bitmap.close();
    const converted=pctx.getImageData(0,0,WIDTH,HEIGHT), data=converted.data;
    const colours=SPIRAL.map(([x,y])=>{const i=(y*WIDTH+x)*4;return nearestColour(data[i],data[i+1],data[i+2]);});
    for(let i=0;i<PIXELS;i++) {
      const offset=offsets[i],rgb=RGB[colours[i]];
      data[offset]=rgb[0];data[offset+1]=rgb[1];data[offset+2]=rgb[2];data[offset+3]=255;
    }
    pctx.putImageData(converted,0,0);
    uploadFrame=encode(colours);
    const appearance=millisecondsAt(uploadFrame),difference=appearance-BigInt(Date.now());
    $('upload-description').textContent=`Your converted image is number ${scientific(uploadFrame,9)}. First appearance: ${preciseUTC(appearance).replace('T',' · ')} UTC. ${difference>=0n?`${duration(difference)} from now`:`First appeared ${duration(-difference)} ago`}. Download the exact date and image number for the complete, unrounded values.`;
    $('upload-result').hidden=false;notice('Image converted locally. Explore its first appearance below.');
  } catch(error){notice(error.message || 'This image format could not be opened. Try PNG or JPEG.');}
};
$('upload').onchange=convertUpload;
$('image-fit').onchange=convertUpload;
$('visit-upload').onclick=()=>{if(uploadFrame!==null){selected(uploadFrame,'Viewing your converted image.',false);canvas.scrollIntoView({behavior:'smooth',block:'center'});}};
$('copy-upload').onclick=()=>{if(uploadFrame!==null)copy(uploadFrame);};
function saveBlob(blob,name) {
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('download-upload').onclick=()=>{if(uploadFrame!==null)$('upload-preview').toBlob(blob=>{if(blob)saveBlob(blob,'infinite-monkeys-converted.png');},'image/png');};
$('download-appearance').onclick=()=>{
  if(uploadFrame===null)return;
  const ms=millisecondsAt(uploadFrame);
  const exactDate=`${formatUTC(ms)}.${String(ms%1000n).padStart(3,'0')}Z`;
  const report=`Infinite Monkey's Painting Project\nConverted image: ${WIDTH} × ${HEIGHT}, 16 colours\nLaunch: 2026-12-02T00:00:00.000Z\n\nExact image number (zero indexed):\n${uploadFrame}\n\nFirst appearance (UTC, proleptic Gregorian calendar):\n${exactDate}\n\nExact elapsed frame time: image number / 30 seconds.\nThe timestamp is rounded up to the first whole millisecond of that frame.\nAll conversion and calculations were performed locally in your browser.\n`;
  saveBlob(new Blob([report],{type:'text/plain;charset=utf-8'}),'infinite-monkeys-appearance.txt');
};
new ResizeObserver(fit).observe(canvas.parentElement);
$('total').textContent=totalText;
$('date').value=formatUTC(BigInt(Date.now()));
$('image-input').maxLength=MAX_DECIMAL_DIGITS;
$('distant').maxLength=MAX_DECIMAL_DIGITS+24;
const locationURL=new URL(location.href), shared=locationURL.searchParams.get('image'), sharedSample=locationURL.searchParams.get('sample');
try {
  if(locationURL.hash.startsWith('#image=')) {
    const hex=locationURL.hash.slice(7);
    if(!hex.length || hex.length>PIXELS || !/^[0-9a-f]+$/i.test(hex)) throw new Error('Invalid image link.');
    selected(BigInt('0x'+hex),'Viewing a shared image.',false);
  } else if(sharedSample!==null) {
    if(sharedSample==='full') selected(FULL_SAMPLE,'Viewing a shared full image. Scrub to start travelling.',false);
    else {
      const value=Number(sharedSample);
      if(!Number.isFinite(value)||value<0||value>10000) throw new Error('Invalid sample link.');
      sample=value;sampleNumber=sliderFrame(value);selected(sampleNumber,'Viewing a shared timeline sample. Scrub to start travelling.',false);
    }
  } else if(shared!==null) {
    if(!new RegExp(`^\\d{1,${MAX_DECIMAL_DIGITS}}$`).test(shared)||BigInt(shared)>=TOTAL) throw new Error('Invalid image link.');
    selected(BigInt(shared),'Viewing a shared image.',false);
  }
} catch(error) {notice(error.message+' Showing the live timeline.');}
render(true);
let lastTick=0, lastPaint=performance.now();
function tick(now) {
  if(pendingSlider!==null){sample=pendingSlider;pendingSlider=null;sampleNumber=sliderFrame(sample);selected(sampleNumber);}
  if(now-lastTick>=1000/30){render();lastTick=now-(now-lastTick)%(1000/30);}
  // Continue the fade at the screen's refresh rate, including while paused.
  // Cap catch-up after a hidden tab so returning never skips straight to white.
  paint(Math.min(64,Math.max(0,now-lastPaint)));lastPaint=now;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render(true);});

// A deep link to content inside a disclosure should reveal that content.
function revealLinkedPanel() {
  const id=location.hash.slice(1);
  if(!id || id.startsWith('image='))return;
  const target=document.getElementById(id);
  if(!target)return;
  let parent=target.closest('details');
  while(parent){parent.open=true;parent=parent.parentElement?.closest('details');}
  target.scrollIntoView({block:'start'});
}
window.addEventListener('hashchange',revealLinkedPanel);
revealLinkedPanel();
