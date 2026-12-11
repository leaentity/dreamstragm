const http=require('node:http');const crypto=require('node:crypto');const fs=require('node:fs');const path=require('node:path');const {createHandler}=require('./organize.cjs');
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
for(const name of ['i18n.zh.js','i18n.app.js','i18n.js','voice.js','imprint.js','sound.js','ai.js','guide-ai.js','avatars.js','petal-library.js','store.js','b.js'])bFiles[name]='text/javascript';
// 装到主屏幕所需：清单、图标和离线缓存脚本。sw.js 必须在根地址，才能管到整个正式版。
Object.assign(bFiles,{'manifest.webmanifest':'application/manifest+json','sw.js':'text/javascript','icons/icon.svg':'image/svg+xml','icons/icon-180.png':'image/png','icons/icon-192.png':'image/png','icons/icon-512.png':'image/png'});
for(const [name,type] of Object.entries(bFiles)){routes.set(name,[`explore/b/${name}`,type]);routes.set(`explore/b/${name}`,[`explore/b/${name}`,type]);}
// 方案对比页只在原来的探索地址下提供。
for(const name of ['cta.html','avatars.html','patterns-layouts.html'])routes.set(`explore/b/${name}`,[`explore/b/${name}`,'text/html']);
for(const name of ['demo.js','1114/ids.js','1114/storage.js','1114/tidy.js']){routes.set(`shared/${name}`,[`explore/shared/${name}`,'text/javascript']);routes.set(`explore/shared/${name}`,[`explore/shared/${name}`,'text/javascript']);}
// 访问码：设置了 ACCESS_CODE 时，所有会调用 OpenAI 的接口都要带 X-Access-Code 请求头；公开部署（publicHost）没设访问码时，AI 接口一律不可用。
// /api/access 只核对访问码，不调用 OpenAI；错误次数有上限，防止被猜。
const AI_PATHS=new Set(['/api/organize','/api/image',...[...chatRoutes.keys()].flatMap(p=>[p,p+'/card'])]);
const digest=text=>crypto.createHash('sha256').update(String(text)).digest();
function createAccess({code=process.env.ACCESS_CODE,publicHost=false,clock=()=>Date.now(),maxFailures=20,window=10*60*1000}={}){
 const expected=code?.trim()?digest(code.trim()):null;let failures=[];
 return req=>{
  if(!expected)return publicHost?'MISSING_CONFIG':null;
  const now=clock();failures=failures.filter(t=>now-t<window);
  if(failures.length>=maxFailures)return 'RATE_LIMITED';
  const given=req.headers['x-access-code'];
  if(typeof given==='string'&&given.trim()&&crypto.timingSafeEqual(digest(given.trim()),expected))return null;
  failures.push(now);return 'ACCESS_REQUIRED';
 };
}
// 本机预览只监听 127.0.0.1；托管平台上设 HOST=0.0.0.0，此时视为公开部署。
const bindHost=()=>process.env.HOST?.trim()||'127.0.0.1';
const isPublicHost=()=>!['127.0.0.1','localhost','::1'].includes(bindHost());
const ACCESS_STATUS={MISSING_CONFIG:503,RATE_LIMITED:429,ACCESS_REQUIRED:401};
function createServer({organizeHandler=createHandler(),imageHandler=createImageHandler(),dreamChatHandler=createDreamChatHandler(),access=createAccess({publicHost:isPublicHost()})}={}){return http.createServer(async(req,res)=>{let url;try{url=new URL(req.url,'http://localhost');}catch{res.writeHead(400);return res.end();}
 if(url.pathname==='/api/access'||AI_PATHS.has(url.pathname)){
  const refused=req.method==='POST'?access(req):null;
  if(refused){res.writeHead(ACCESS_STATUS[refused],{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return res.end(JSON.stringify({error:{code:refused}}));}
  if(url.pathname==='/api/access'){res.writeHead(req.method==='POST'?204:405,{'Cache-Control':'no-store'});return res.end();}
 }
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
if(require.main===module){const port=Number(process.env.PORT||5174);const server=createServer();server.on('error',error=>{console.error(error.code==='EADDRINUSE'?'Port is in use. Stop the old preview before starting.':'Could not start the local server.');process.exitCode=1;});server.listen(port,bindHost(),()=>{if(isPublicHost()){console.log(`Dreamstragm is listening on ${bindHost()}:${port}.`);console.log(process.env.ACCESS_CODE?.trim()?'Real AI: on with the access code.':'Real AI: off (set ACCESS_CODE to allow it).');return;}console.log(`Dreamstragm: http://localhost:${port}/  (add ?ai=live for AI through this server)`);console.log(`Classic version: http://localhost:${port}/classic/`);});}
module.exports={createServer,createAccess};
