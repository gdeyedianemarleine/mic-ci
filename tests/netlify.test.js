import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { dispatch } from '../netlify/functions/api.mjs';

test('Netlify conserve les sessions, les fiches et les images privées et détecte les écritures concurrentes',async()=>{
  const blobs=new Map();
  const store={
    async getWithMetadata(key) {return blobs.get(key) || null;},
    async get(key) {return blobs.get(key)?.data;},
    async delete(key) {blobs.delete(key);},
    async set(key,data,{onlyIfNew,onlyIfMatch}={}) {
      if (onlyIfNew && blobs.has(key)) return {modified:false};
      if (onlyIfMatch && blobs.get(key)?.etag!==onlyIfMatch) return {modified:false};
      blobs.set(key,{data:Uint8Array.from(data).buffer,etag:randomBytes(8).toString('hex')});
      return {modified:true};
    }
  };
  const email='test@example.test';
  const password=randomBytes(16).toString('hex');
  process.env.MIC_ADMIN_EMAIL=email;
  process.env.MIC_ADMIN_PASSWORD=password;
  let cookie;
  async function call(path,body,authenticated=true,method) {
    const headers={host:'example.test'};
    if (authenticated && cookie) headers.cookie=cookie;
    const multipart=body instanceof FormData;
    const request=new Request('https://example.test'+path,{
      method:method||(body?'POST':'GET'),
      body:multipart?body:JSON.stringify(body)
    });
    const bytes=Buffer.from(await request.arrayBuffer());
    if (body) {
      headers['content-type']=multipart?request.headers.get('content-type'):'application/json';
      headers['content-length']=String(bytes.length);
    }
    return dispatch({path,httpMethod:request.method,headers,body:bytes.toString('base64'),isBase64Encoded:true,
      requestContext:{identity:{sourceIp:'127.0.0.1'}}},store);
  }
  const first=await call('/api/site');
  assert.equal(first.statusCode,200);
  assert.equal(JSON.parse(first.body).pages.length,7);
  const login=await call('/api/login',{email,password});
  assert.equal(login.statusCode,200);
  cookie=(login.headers['set-cookie'] || login.multiValueHeaders['set-cookie'][0]).split(';')[0];
  assert.equal((await call('/api/admin')).statusCode,200);
  const churches='/api/admin/content/churches';
  assert.equal((await call(churches,{title:'Église A',city:'Man',status:'published'})).statusCode,201);
  assert.equal((await call(churches,{title:'Église B',city:'Man',status:'draft'})).statusCode,201);
  assert.equal((await call(churches,{title:'Église C',city:'Ville inconnue XYZ',status:'published'})).statusCode,400);
  const visible=JSON.parse((await call('/api/site',undefined,false)).body).churches;
  assert.equal(visible.length,1);
  assert.equal(visible[0].position.approximate,true);
  assert.equal(visible[0].position.name,'Man');
  const form=new FormData();
  const gif='R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  form.append('image',new Blob([Buffer.from(gif,'base64')],{type:'image/gif'}),'image.gif');
  const upload=await call('/api/admin/upload',form);
  assert.equal(upload.statusCode,201);
  const {url}=JSON.parse(upload.body);
  assert.equal((await call(url,undefined,false)).statusCode,404);
  const img=await call(url);
  assert.equal(img.isBase64Encoded,true);
  assert.equal(img.body,gif);
  const layout=[{type:'group',children:[{type:'image',images:[url]}]}];
  const path='/api/admin/content/pages';
  const body={title:'Studio',status:'published',layout};
  assert.equal((await call(path,body,false)).statusCode,401);
  assert.equal((await call(path,{...body,layout:[{type:'button',url:'javascript:alert(1)'}]})).statusCode,400);
  const created=JSON.parse((await call(path,body)).body).page;
  assert.equal((await call(url,undefined,false)).body,gif);
  const draft='/api/admin/studio/'+created.id;
  const copy={...created,title:'Privé'};
  const {token}=JSON.parse((await call(draft,copy,true,'PUT')).body);
  assert.ok(token);
  assert.equal((await call(draft,copy,true,'PUT')).statusCode,409);
  assert.equal((await call(draft,undefined,false)).statusCode,401);
  assert.equal(JSON.parse((await call(draft)).body).page.title,'Privé');
  assert.equal((await call('/api/site')).body.includes('Privé'),false);
  const update=path+'/'+created.id;
  const published=JSON.parse((await call(update,{...copy,draftToken:token},true,'PUT')).body).page;
  assert.equal(published.title,'Privé');
  assert.deepEqual(JSON.parse((await call(draft)).body),{});
  assert.equal((await call(update,created,true,'PUT')).statusCode,409);
  const classic=await call(update,{title:'Classique',status:'draft',version:published.version},true,'PUT');
  assert.deepEqual(JSON.parse(classic.body).page.layout,layout);
  assert.equal((await call(url,undefined,false)).statusCode,404);
  const insert=title=>call('/api/admin/content/galleries',{title,images:[url],status:'published'});
  const writes=await Promise.all([insert('Album A'),insert('Album B')]);
  assert.deepEqual(writes.map(result=>result.statusCode).sort(),[201,409]);
  assert.equal((await call(url,undefined,false)).body,gif);
  assert.equal(JSON.parse((await call('/api/site')).body).galleries.length,6);
});
