import { createApplication } from './application.js';

const {app,db}=createApplication({directory:process.env.MIC_DATA_DIR || 'data'});
const server=app.listen(Number(process.env.PORT || 3000),'0.0.0.0',()=>{
  console.log('MIC-CI · serveur démarré');
  process.send?.({port:server.address().port});
});
function shutdown() {
  server.close(()=>db.close());
}
process.once('SIGTERM',shutdown);
process.once('SIGINT',shutdown);
