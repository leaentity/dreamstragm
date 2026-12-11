const http=require('node:http');const fs=require('node:fs');const path=require('node:path');const {createHandler}=require('./organize.cjs');
const {createImageHandler}=require('./image.cjs');
const {createDreamChatHandler}=require('./dream-chat.cjs');
const chatRoutes=new Map([['/api/freud','Freud'],['/api/jung','Jung'],['/api/folklore','Folklore']]);
const root=path.resolve(__dirname,'..');
// 旧版（经典版）的资源白名单，现在由 /classic/ 提供；不提供 server、.env、备份、.git 或 node_modules。
const files={'index.html':'text/html','style.css':'text/css','app.js':'text/javascript','ids.js':'text/javascript','assistant-motion.js':'text/javascript','assets/assistant-motion-v1.png':'image/png','assets/assistant-doodles-v1.png':'image/png','ambient.js':'text/javascript','i18n.js':'text/javascript','storage.js':'text/javascript','tidy.js':'text/javascript','preview.png':'image/png','assets/dream-assistant.png':'image/png','assets/dream-assistant-spritesheet.png':'image/png','assets/dream-assistant-full-body-v2.png':'image/png'};
for(const name of ['door','profile','mic','voice-oval','write-underline','journal','explore','circle','active-mark','arrow-down'])files[`assets/figma/${name}.svg`]='image/svg+xml';
for(const weight of ['Light','Regular'])files[`assets/fonts/Gaegu-${weight}.ttf`]='font/ttf';
// 地址 → 磁盘文件。正式版是 B（余晖），文件仍在 explore/b，由根地址 / 提供；旧版整体在 /classic/ 下，文件不挪位置。
// B 只读写自己的库 dreamstragm-b-preview，旧版仍用 dreamstragm-local，两者互不影响。
const routes=new Map(Object.entries(files).map(([name,type])=>[`classic/${name}`,[name,type]]));
const bFiles={'index.html':'text/html','petals.html':'text/html','b.css':'text/css'};
for(const name of ['i18n.zh.js','i18n.js','imprint.js','sound.js','ai.js','guide-ai.js','avatars.js','petal-library.js','store.js','b.js'])bFiles[name]='text/javascript';
for(const [name,type] of Object.entries(bFiles)){routes.set(name,[`explore/b/${name}`,type]);routes.set(`explore/b/${name}`,[`explore/b/${name}`,type]);}
// 方案对比页只在原来的探索地址下提供。
for(const name of ['cta.html','avatars.html','patterns-layouts.html'])routes.set(`explore/b/${name}`,[`explore/b/${name}`,'text/html']);
for(const name of ['demo.js','1114/ids.js','1114/storage.js','1114/tidy.js']){routes.set(`shared/${name}`,[`explore/shared/${name}`,'text/javascript']);routes.set(`explore/shared/${name}`,[`explore/shared/${name}`,'text/javascript']);}
function createServer({organizeHandler=createHandler(),imageHandler=createImageHandler(),dreamChatHandler=createDreamChatHandler()}={}){return http.createServer(async(req,res)=>{let url;try{url=new URL(req.url,'http://localhost');}catch{res.writeHead(400);return res.end();}
 const forCard=url.pathname.endsWith('/card');
 const guide=chatRoutes.get(forCard?url.pathname.slice(0,-5):url.pathname);
 if(guide)return dreamChatHandler(req,res,guide,forCard);
 if(url.pathname==='/api/image')return imageHandler(req,res);
 if(url.pathname==='/api/organize')return organizeHandler(req,res);
 if(url.pathname==='/explore/b'||url.pathname==='/classic'){res.writeHead(301,{Location:url.pathname+'/'+url.search,'Cache-Control':'no-store'});return res.end();}
 const name=url.pathname==='/'?'index.html':url.pathname.endsWith('/')?url.pathname.slice(1)+'index.html':url.pathname.slice(1);
 const route=routes.get(name);
 if(req.method!=='GET'||!route){res.writeHead(404,{'Cache-Control':'no-store'});return res.end('Not found');}
 try{const data=await fs.promises.readFile(path.join(root,route[0]));res.writeHead(200,{'Content-Type':route[1],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(data);}catch{res.writeHead(404);res.end('Not found');}
 });}
if(require.main===module){const port=Number(process.env.PORT||5174);const server=createServer();server.on('error',error=>{console.error(error.code==='EADDRINUSE'?'Port is in use. Stop the old preview before starting.':'Could not start the local server.');process.exitCode=1;});server.listen(port,'127.0.0.1',()=>{console.log(`Dreamstragm: http://localhost:${port}/  (add ?ai=live for the AI tidy-up)`);console.log(`Classic version: http://localhost:${port}/classic/`);});}
module.exports={createServer};
