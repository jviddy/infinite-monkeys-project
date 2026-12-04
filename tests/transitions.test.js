import test from 'node:test';
import assert from 'node:assert/strict';
import { fadePixels } from '../src/transitions.js';
test('brightness changes fade gradually without overshooting', () => {
  const displayed = new Float64Array([0,255,128]);
  const target = new Uint8ClampedArray([255,0,128]);
  fadePixels(displayed,target,1000/60);
  assert.ok(displayed[0]>0 && displayed[0]<15);
  assert.ok(displayed[1]<255 && displayed[1]>240);
  assert.equal(displayed[2],128);
  let moving=true;
  for(let i=0;i<300;i++) {
    const previous=displayed[0];moving=fadePixels(displayed,target,1000/60);
    assert.ok(displayed[0]>=previous && displayed[0]<=255);
  }
  assert.equal(moving,false);assert.deepEqual([...displayed],[255,0,128]);
});
test('fade timing is independent of screen refresh rate', () => {
  const sixty=new Float64Array([0]),oneTwenty=new Float64Array([0]),target=new Uint8ClampedArray([255]);
  for(let i=0;i<60;i++)fadePixels(sixty,target,1000/60);
  for(let i=0;i<120;i++)fadePixels(oneTwenty,target,1000/120);
  assert.ok(Math.abs(sixty[0]-oneTwenty[0])<1e-9);
  assert.ok(sixty[0]>245 && sixty[0]<255);
});
test('a changing destination continues from displayed brightness without a snap', () => {
  const displayed=new Float64Array([0]);const white=new Uint8ClampedArray([255]);
  fadePixels(displayed,white,100);
  const before=displayed[0];
  fadePixels(displayed,new Uint8ClampedArray([0]),0);assert.equal(displayed[0],before);
  fadePixels(displayed,new Uint8ClampedArray([0]),1000/60);
  assert.ok(displayed[0]>0 && displayed[0]<before);
  assert.equal(white[0],255);
});
