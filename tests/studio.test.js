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

import {localPlan,generatePlan} from '../studio-agent.js';

test('Assistant local • composition française, animation, formulaire et collections',()=>{
  const plan=localPlan('Une page « Bienvenue » sur nos écoles, FAQ et formulaire d’inscription animé en fondu 1,5 s','Accueil');
  assert.deepEqual(plan.map(b=>b.type),['group','schools','faq','form']);
  assert.equal(plan[0].children[0].text,'Bienvenue');
  assert.equal(plan[0].motion,'fade');
  assert.equal(plan[0].duration,1500);
  assert.match(plan.at(-1).questions,/Téléphone/);
  assert.deepEqual(localPlan('formulaire de contact','Test').map(b=>b.type),['form']);
  assert.deepEqual(localPlan('annuaire des églises','Test').map(b=>b.type),['group','churches']);
  assert.throws(()=>normalizeLayout([{type:'form',questions:'Photo|file'}]));
  assert.throws(()=>normalizeLayout([{type:'text',duration:5001}]));
});
test('Les données générées passent par le schéma Studio',async()=>{
  const plan=await generatePlan('une galerie avec zoom','Test',false);
  assert.deepEqual(plan,normalizeLayout(plan));
  assert.equal(plan.at(-1).motion,'zoom');
});
