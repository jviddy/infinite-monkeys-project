import test from 'node:test';
import assert from 'node:assert/strict';
import {WIDTH,HEIGHT,PIXELS,TOTAL,PALETTE,LAUNCH,LAUNCH_MS,SPIRAL,spiral,decode,encode,frameAt,millisecondsAt,activated,bounds,parseUTC,formatUTC,sliderFrame,sliderValue,nearestColour,createDecoder,scientific,scientificParts,FULL_SAMPLE,MAX_DECIMAL_DIGITS} from '../src/engine.js';
test('palette has sixteen unique colours, with black, white, vibrant and muted tones',()=>{
 assert.equal(PALETTE.length,16);assert.equal(new Set(PALETTE).size,16);assert.equal(PALETTE[0],'#000000');assert.ok(PALETTE.includes('#ffffff'));
 PALETTE.forEach((hex,i)=>{assert.match(hex,/^#[0-9a-f]{6}$/);const rgb=hex.match(/[0-9a-f]{2}/g).map(v=>parseInt(v,16));assert.equal(nearestColour(...rgb),i);});
});
test('spiral starts at centre and reaches every canvas coordinate once',()=>{
 assert.deepEqual(SPIRAL.slice(0,6),[[299,199],[300,199],[300,200],[299,200],[298,200],[298,199]]);
 for(const [w,h] of [[WIDTH,HEIGHT],[1,1],[4,3],[3,4]]) {const points=spiral(w,h);assert.equal(points.length,w*h);assert.equal(new Set(points.map(p=>p.join(','))).size,w*h);assert.ok(points.every(([x,y])=>x>=0&&x<w&&y>=0&&y<h));}
});
test('exhaustive reduced counter: all 65,536 images exactly once, reversible',()=>{
 const seen=new Set();for(let i=0n;i<65536n;i++){const pixels=decode(i,4);seen.add(pixels.join(','));assert.equal(encode(pixels),i);}assert.equal(seen.size,65536);
});
test('full-size round trips include extremes and higher prefixes; shuffle changes',()=>{
 assert.ok(decode(0n).every(v=>v===0));
 for(const n of [0n,1n,15n,16n,255n,256n,16n**400n, TOTAL/3n,TOTAL-1n])assert.equal(encode(decode(n)),n);
 const order=prefix=>Array.from({length:16},(_,i)=>decode(prefix*16n+BigInt(i))[0]).join(',');assert.notEqual(order(0n),order(1n));
});
test('activation and active bounds follow selected historical moment',()=>{
 assert.equal(activated(0n),0);assert.equal(activated(1n),1);assert.equal(activated(15n),1);assert.equal(activated(16n),2);assert.equal(activated(TOTAL-1n),PIXELS);
 assert.deepEqual(bounds(0n),{x:299,y:199,width:1,height:1});assert.deepEqual(bounds(16n),{x:299,y:199,width:2,height:1});assert.deepEqual(bounds(TOTAL-1n),bounds(0n,true));
 for(const k of [0,1,2,15,100,10000,100000,PIXELS-1]){const b=bounds(16n**BigInt(k));assert.ok(SPIRAL.slice(0,k+1).every(([x,y])=>x>=b.x&&x<b.x+b.width&&y>=b.y&&y<b.y+b.height));}
});
test('fixed UTC launch and exact 30 fps boundary calculations',()=>{
 assert.equal(BigInt(Date.parse(LAUNCH)),LAUNCH_MS);assert.equal(frameAt(LAUNCH_MS-1n),0n);assert.equal(frameAt(LAUNCH_MS+33n),0n);assert.equal(frameAt(LAUNCH_MS+34n),1n);assert.equal(frameAt(LAUNCH_MS+1000n),30n);
 for(const n of [0n,1n,2n,30n,16n**700n,TOTAL-1n]){assert.equal(frameAt(millisecondsAt(n)),n);if(n)assert.equal(frameAt(millisecondsAt(n)-1n),n-1n);}
});
test('Gregorian dates round trip beyond Date limits and reject invalid dates',()=>{
 for(const value of ['2026-12-02T00:00:00','2000-02-29T23:59:59','2100-03-01T00:00:00','9999-12-31T23:59:59','1000000000000-02-29T12:34:56',`${'9'.repeat(915)}-12-31T23:59:59`])assert.equal(formatUTC(parseUTC(value)),value);
 for(const value of ['2026-02-29T00:00:00','2100-02-29T00:00:00','0000-01-01T00:00:00','2026-13-01T00:00:00','2026-01-01T24:00:00','2026-01-01T00:60:00','bad'])assert.throws(()=>parseUTC(value));
 assert.equal(parseUTC('2026-12-02T00:00:00'),LAUNCH_MS);
});
test('logarithmic slider is bounded and monotone across astronomical range',()=>{
 let previous=-1n;for(let i=0;i<=10000;i+=100){const n=sliderFrame(i);assert.ok(n>=previous&&n<TOTAL);assert.ok(Math.abs(sliderValue(n)-i)<5);previous=n;}assert.equal(sliderFrame(0),0n);assert.equal(sliderFrame(10000),TOTAL-1n);
});

test('large canvas dimensions and scientific notation remain finite at full cycle size',()=>{
 assert.equal(WIDTH,600);assert.equal(HEIGHT,400);assert.equal(PIXELS,240000);
 assert.match(scientific(TOTAL),/6\.249[0-9] × 10\^288988/);
 assert.equal(scientificParts(TOTAL).exponent,288988);
 assert.equal(TOTAL.toString().length,MAX_DECIMAL_DIGITS);
});
test('scrubbing fills the active interior with varied reproducible colours',()=>{
 for(const value of [100,2500,5000,7500,9999]) {
  const n=sliderFrame(value);assert.equal(sliderFrame(value),n);
  const pixels=decode(n),count=activated(n);
  assert.ok(pixels.slice(0,count).filter(c=>c!==0).length>count*0.85);
  assert.equal(new Set(pixels.slice(0,count)).size,16);
  assert.equal(encode(pixels),n);
 }
 assert.equal(activated(FULL_SAMPLE),PIXELS);
});
test('incremental decoder matches independent decoding after carries and backward jumps',()=>{
 const read=createDecoder(16);
 for(const n of [0n,1n,14n,15n,16n,255n,256n,4095n,4096n,0n,0x123456789abcdefn,0x123456789abcdf0n,1n]) {
  assert.equal(encode(read(n)),n);
  const fresh=createDecoder(16);assert.deepEqual(read(n),fresh(n));
 }
});
test('calendar round trip covers years at the full image range',()=>{
 const ms=millisecondsAt(FULL_SAMPLE),date=formatUTC(ms);
 assert.ok(date.length>280000);
 assert.equal(parseUTC(date)/1000n,ms/1000n);
 assert.ok(formatUTC(ms,true).length<100);
});
