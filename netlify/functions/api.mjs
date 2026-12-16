import { getStore } from '@netlify/blobs';
import serverless from 'serverless-http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApplication } from '../../application.js';

const key='mic-ci.sqlite';
const errorResponse=(statusCode,error)=>({
  statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify({error})
});

// Une copie isolée par requête. Le stockage compare la version avant chaque écriture.
export async function dispatch(event,store) {
  const directory=mkdtempSync(join(tmpdir(),'mic-ci-'));
  const file=join(directory,key);
  let db;
  let photo;
  try {
    const snapshot=await store.getWithMetadata(key,{type:'arrayBuffer'});
    if (snapshot) writeFileSync(file,Buffer.from(snapshot.data));
    const runtime=createApplication({directory,store,onPhoto:name=>{photo=name;}});
    db=runtime.db;
    const respond=serverless(runtime.app,{binary:['image/*']});
    const result=await respond(event,{});
    db.close();
    db=null;
    if (result.statusCode>=400) {
      if (photo) await store.delete('photos/'+photo);
      return result;
    }
    // La composition ne modifie aucune fiche et peut durer plusieurs secondes.
    const compose=(event.rawPath||event.path)==='/api/admin/compose';
    if (!snapshot || (!compose&&!['GET','HEAD'].includes(event.httpMethod))) {
      const condition=snapshot?{onlyIfMatch:snapshot.etag}:{onlyIfNew:true};
      const {modified}=await store.set(key,readFileSync(file),condition);
      if (!modified) {
        if (photo) await store.delete('photos/'+photo);
        if (!snapshot && event.httpMethod==='GET') return result;
        return errorResponse(409,'Une autre modification vient d’être enregistrée. Rechargez la page et réessayez.');
      }
    }
    return result;
  } finally {
    db?.close();
    rmSync(directory,{recursive:true,force:true});
  }
}

export default async function handler(request,context) {
  try {
    const url=new URL(request.url);
    const bytes=Buffer.from(await request.arrayBuffer());
    const headers=Object.fromEntries(request.headers);
    if (bytes.length) headers['content-length']=String(bytes.length);
    const event={
      version:'2.0', rawPath:url.pathname, rawQueryString:url.search.slice(1),
      httpMethod:request.method, headers, body:bytes.toString('base64'), isBase64Encoded:true,
      requestContext:{http:{method:request.method,sourceIp:context.ip}}
    };
    const store=getStore({name:'mic-ci',consistency:'strong'});
    const result=await dispatch(event,store);
    const responseHeaders=new Headers(result.headers);
    for (const value of result.cookies || []) responseHeaders.append('set-cookie',value);
    const body=result.isBase64Encoded?Buffer.from(result.body,'base64'):result.body;
    return new Response(request.method==='HEAD' || [204,304].includes(result.statusCode)?null:body,{
      status:result.statusCode,headers:responseHeaders
    });
  } catch (error) {
    console.error('Erreur du service MIC-CI',error.code || error.name);
    return Response.json({error:'Service temporairement indisponible. Vérifiez le stockage et la configuration du compte initial.'},{status:503});
  }
}

export const config={path:'/*',preferStatic:true};
