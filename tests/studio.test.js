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

test('La passerelle reçoit uniquement la consigne, le titre et la proposition explicitement fournie',async t=>{
  const {createServer}=await import('node:http');
  const calls=[];
  const server=createServer(async(req,res)=>{
    let body='';
    for await(const chunk of req)body+=chunk;
    calls.push({path:req.url,...JSON.parse(body)});
    const blocks=[{type:'heading',text:'Accueil',motion:'fade'},{type:'form',questions:'Nom|text\nE-mail|text\nTéléphone|tel\nObjet|text\nMessage|text\nTéléphone|tel'}];
    res.setHeader('content-type','application/json');
    res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({blocks})}}]}));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const saved={OPENAI_API_KEY:process.env.OPENAI_API_KEY,OPENAI_BASE_URL:process.env.OPENAI_BASE_URL};
  t.after(()=>{
    server.close();
    for(const [k,v] of Object.entries(saved))if(v===undefined)delete process.env[k];else process.env[k]=v;
  });
  process.env.OPENAI_API_KEY='test-local';
  process.env.OPENAI_BASE_URL='http://127.0.0.1:'+server.address().port+'/v1';
  const plan=await generatePlan('Une bannière','Accueil',true);
  assert.equal(plan[1].questions,'Téléphone|tel');
  assert.equal(calls[0].path,'/v1/chat/completions');
  assert.equal(calls[0].messages.length,2);
  assert.equal(calls[0].store,false);
  await generatePlan('Modifier le titre','Accueil',true,plan);
  assert.deepEqual(JSON.parse(calls[1].messages[1].content).blocks,plan);
  await assert.rejects(generatePlan('Modifier','Test',true,[{type:'native'}]));
  await assert.rejects(generatePlan('Modifier','Test',true,[{type:'button',url:'https://example.org'}]));
  assert.equal(calls.length,2);
});
