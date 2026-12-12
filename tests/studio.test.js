import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeLayout,types} from '../public/layout.js';

test('Studio accepte les blocs et les réglages par écran et exclut les attributs libres',()=>{
  const blocks=Object.keys(types).map(type=>type==='group'?{type,children:[]}:{type});
  assert.deepEqual(normalizeLayout(blocks),blocks);
  const heading={type:'heading',size:54,tablet:{size:32},mobile:{size:22,hidden:true}};
  assert.deepEqual(normalizeLayout([{...heading,onclick:'test'}]),[heading]);
});

test('Studio refuse les imports dangereux, invalides ou trop profonds',()=>{
  const native={type:'native'};
  const group=b=>({type:'group',children:[b]});
  for(const layout of [
    [native,native],[group(native)],[{type:'html'}],[{type:'heading',mobile:{size:'22'}}],
    [{type:'button',url:'javascript:alert(1)'}],[{type:'button',url:'//example.org'}],
    [{type:'image',images:['data:text/html,abc']}],
    [group(group(group(group(group(group({type:'text'}))))))],
    Array(151).fill({type:'text'})
  ])assert.throws(()=>normalizeLayout(layout));
});
