import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('Le CMS conserve le compte et les contenus après redémarrage', {timeout: 25000}, async t => {
  const directory = await mkdtemp(join(tmpdir(), 'mic-ci-test-'));
  const email = 'admin@example.test';
  const password = randomBytes(24).toString('hex');
  let child;
  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode) return;
    const closed = once(child, 'exit');
    child.kill('SIGTERM');
    await closed;
  }
  t.after(async () => {
    await stop();
    await rm(directory, {recursive:true, force:true});
  });
  async function start(initial) {
    child = spawn(process.execPath, ['server.js'], {
      env: {
        ...process.env, NODE_ENV:'production', PORT:'0', MIC_DATA_DIR:directory,
        MIC_ADMIN_EMAIL:initial ? email : '', MIC_ADMIN_PASSWORD:initial ? password : ''
      },
      stdio:['ignore','ignore','inherit','ipc']
    });
    const port = await Promise.race([
      once(child,'message').then(([message])=>message.port),
      once(child,'exit').then(()=>{throw new Error('Arrêt du serveur avant le démarrage');})
    ]);
    const base = 'http://127.0.0.1:'+port;
    const health = await fetch(base+'/healthz');
    assert.deepEqual(await health.json(), {ok:true});
    const login = await fetch(base+'/api/login', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email,password})
    });
    assert.equal(login.status,200);
    const cookie = login.headers.get('set-cookie');
    assert.match(cookie,/; Secure/);
    return {base, cookie:cookie.split(';')[0]};
  }
  const first = await start(true);
  const response = await fetch(first.base+'/api/admin/content/pages', {
    method:'POST', headers:{'Content-Type':'application/json',Cookie:first.cookie},
    body:JSON.stringify({title:'Vérification du déploiement',slug:'controle',status:'published'})
  });
  assert.equal(response.status,201);
  await stop();
  const second = await start(false);
  const page = await fetch(second.base+'/pages/controle');
  assert.equal(page.status,200);
  assert.match(await page.text(), /Vérification du déploiement/);
  assert.equal((await fetch(second.base+'/api/admin')).status,401);
});
