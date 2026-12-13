import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomInt, randomBytes, randomUUID, pbkdf2Sync } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import { recordsRequest } from './lib/records.mjs';
import { sessionOwner, teacherSessionRequest } from './lib/teacher-code.mjs';

const app=fileURLToPath(new URL('./',import.meta.url));
const root=resolve(app,'..'), web=join(root,'game'), data=join(root,'data');
const args=new Set(process.argv.slice(2)), lan=args.has('--lan');
const port=Number(process.env.SCHOOL_ESCAPE_PORT||18764);
const owner='school-escape-local', cookieName='school_teacher';
const loopbacks=new Set(['localhost','127.0.0.1','[::1]']);
const addresses=Object.values(networkInterfaces()).flat().filter(n=>n&&!n.internal&&n.family==='IPv4')
  .map(n=>n.address).filter(ip=>!ip.startsWith('169.254.'));
const hosts=new Set([...loopbacks,...(lan?addresses:[])]);
const localUrl='http://127.0.0.1:'+port;
const studentUrl=lan&&addresses.length?'http://'+addresses[0]+':'+port+'/':localUrl+'/';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp',
  '.woff2':'font/woff2','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.mp4':'video/mp4'};
mkdirSync(data,{recursive:true});

// 교사용 코드는 이 복사본에서 처음 실행할 때 만든다. data 폴더는 웹으로 제공하지 않는다.
const keyFile=join(data,'teacher-code.txt');
function createOnce(file,make){
  if(!existsSync(file)){
    try{writeFileSync(file,make(),{flag:'wx',mode:0o600})}
    catch(error){if(error.code!=='EEXIST')throw error}
  }
  return readFileSync(file,'utf8').trim();
}
const instance=createOnce(join(data,'instance.txt'),randomUUID);
// Windows에서는 전체 네트워크로 연 서버와 127.0.0.1 서버가 같은 포트를 잡을 수 있다.
// 실행 버튼을 다시 누르면 먼저 이 복사본의 실행 상태를 확인하고 해당 창만 연다.
async function runningCopy(){
  try{
    const response=await fetch(localUrl+'/local-status',{
      redirect:'error',headers:{Connection:'close'},signal:AbortSignal.timeout(1200)
    });
    if(!response.ok)return;
    const status=await response.json();
    if(typeof status.instance==='string'&&typeof status.lan==='boolean')return status;
  }catch{}
}
function openRunningCopy(status){
  if(status.instance===instance&&(!lan||status.lan)){openBrowser();return 0}
  console.error('같은 포트를 사용 중입니다. 먼저 열어 둔 학교 탈출 실행 창을 닫고 다시 실행하세요.');
  return 1;
}
const running=await runningCopy();
if(running)process.exit(openRunningCopy(running));

const teacherCode=createOnce(keyFile,()=>String(randomInt(0,1e12)).padStart(12,'0'));
if(!/^\d{12}$/.test(teacherCode))throw Error('data/teacher-code.txt 파일에 적힌 교사용 코드 12자리를 확인해 주세요.');
const salt=createOnce(join(data,'salt.txt'),()=>randomBytes(16).toString('hex'));
const config={owner,salt,digest:pbkdf2Sync(teacherCode,Buffer.from(salt,'hex'),100000,32,'sha256').toString('hex')};
const sql=new DatabaseSync(join(data,'school-escape.sqlite'));
sql.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL');
// 이미 적용한 마이그레이션은 다시 실행하지 않는다. 스키마와 기록은 공개 버전과 같다.
sql.exec('BEGIN IMMEDIATE');
try{
  sql.exec('CREATE TABLE IF NOT EXISTS local_migrations (name TEXT PRIMARY KEY)');
  for(const name of readdirSync(join(app,'schema')).filter(n=>n.endsWith('.sql')).sort()){
    if(sql.prepare('SELECT 1 FROM local_migrations WHERE name=?').get(name))continue;
    sql.exec(readFileSync(join(app,'schema',name),'utf8'));
    sql.prepare('INSERT INTO local_migrations(name) VALUES(?)').run(name);
  }
  sql.exec('COMMIT');
}catch(error){sql.exec('ROLLBACK');throw error}

const db={
  prepare(query){return {bind(...args){
    const s=sql.prepare(query);
    return {first:()=>s.get(...args),all:()=>({results:s.all(...args)}),run:()=>s.run(...args)};
  }}},
  batch(items){
    sql.exec('BEGIN IMMEDIATE');
    try{const result=items.map(item=>item.run());sql.exec('COMMIT');return result}
    catch(error){sql.exec('ROLLBACK');throw error}
  }
};
const webHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'};
function cookieTicket(request){
  const value=(request.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='));
  return value?.slice(cookieName.length+1)||'';
}
function html(res,status,body){
  res.writeHead(status,{...webHeaders,'Content-Type':'text/html; charset=utf-8','X-Frame-Options':'DENY'});
  res.end(body);
}
function redirect(res,path,value){
  res.writeHead(303,{...webHeaders,Location:path,...(value?{'Set-Cookie':value}:{})});res.end();
}
function teacherPage(res,signedIn,message=''){
  const form='<form method="post" action="/session/login"><label for="teacherCode">교사용 코드</label> '+
    '<input id="teacherCode" name="code" type="password" inputmode="numeric" maxlength="12" autocomplete="current-password" required> '+
    '<button class="primary">로그인</button></form>';
  const body=signedIn?'<div id="dashboard" data-game="'+studentUrl+'"></div><script type="module" src="/teacher-assets/dashboard.js"></script>':
    '<main class="wrap login"><section><h1>교사 로그인</h1><p>실행 창에 표시된 교사용 코드 12자리를 입력하세요.</p>'+form+
    (message?'<p role="alert">'+message+'</p>':'')+'</section></main>';
  html(res,200,'<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<title>교사용 대시보드 · 학교 탈출</title><link rel="stylesheet" href="/teacher-assets/dashboard.css">'+
    '<header class="mast"><div class="wrap sitehead"><a class="brand" href="/">학교 탈출</a><span class="headrole">교사용 대시보드</span>'+
    (signedIn?'<form method="post" action="/session/logout"><button class="logout">로그아웃</button></form>':'')+
    '</div></header>'+body+'</html>');
}
async function streamResponse(res,response){
  res.writeHead(response.status,{...webHeaders,...Object.fromEntries(response.headers)});
  res.end(await response.text());
}
function staticFile(req,res,base,path){
  const file=resolve(base,'.'+path);
  if(!file.startsWith(base+sep)||!types[extname(file)]||!existsSync(file)||!statSync(file).isFile()){
    res.writeHead(404);res.end();return;
  }
  res.writeHead(200,{'Content-Type':types[extname(file)],'Content-Length':statSync(file).size,
    'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
  if(req.method==='HEAD'){res.end();return}
  createReadStream(file).on('error',()=>res.destroy()).pipe(res);
}
async function readCode(req){
  let text='';
  for await(const chunk of req){text+=chunk;if(text.length>512)return ''}
  return new URLSearchParams(text).get('code')||'';
}
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://'+req.headers.host), path=decodeURIComponent(url.pathname);
    if(!hosts.has(url.hostname)||path.includes('\\')||path.includes('\0')){res.writeHead(400);res.end();return}
    const method=req.method, local=req.socket.remoteAddress==='127.0.0.1'||req.socket.remoteAddress==='::1'||req.socket.remoteAddress==='::ffff:127.0.0.1';
    if(method==='POST'&&req.headers.origin!==url.origin){res.writeHead(403);res.end();return}
    if(path==='/local-status'&&local){res.writeHead(200,webHeaders);res.end(JSON.stringify({instance,lan}));return}
    if(path.startsWith('/api/student/')){
      const request=new Request(url,{method,headers:req.headers,...(method==='POST'?{body:Readable.toWeb(req),duplex:'half'}:{})});
      await streamResponse(res,await recordsRequest(request,db,null,owner));return;
    }
    const teacher=path==='/teacher.html'||path.startsWith('/session/')||path.startsWith('/api/teacher/')||path.startsWith('/teacher-assets/');
    if(teacher){
      if(!local){res.writeHead(403,webHeaders);res.end();return}
      const th=new Headers({'x-school-code-portal':'1','x-school-session':cookieTicket(req),Origin:url.origin});
      if(path.startsWith('/session/')&&method==='POST'){
        const login=path==='/session/login';
        if(!login&&path!=='/session/logout'){res.writeHead(404);res.end();return}
        const body=login?JSON.stringify({code:await readCode(req)}):undefined;
        const result=await teacherSessionRequest(new Request(url.origin+'/api/teacher-session/'+(login?'login':'logout'),{method,headers:th,body}),db,config);
        if(!result.ok){teacherPage(res,false,result.status===429?'1분 뒤에 다시 입력해 주세요.':'교사용 코드를 다시 확인해 주세요.');return}
        const session=await result.json();
        redirect(res,'/teacher.html',cookieName+'='+(login?session.ticket:'')+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(login?session.maxAge:0));return;
      }
      if(method!=='GET'&&method!=='HEAD'){res.writeHead(405);res.end();return}
      const teacherId=await sessionOwner(th,db,config);
      if(path==='/teacher.html'){teacherPage(res,!!teacherId);return}
      if(path==='/teacher-assets/dashboard.css'||path==='/teacher-assets/dashboard.js'){
        staticFile(req,res,join(app,'teacher'),'/'+basename(path));return;
      }
      if(path==='/api/teacher/records'||/^\/api\/teacher\/records\/[a-f0-9-]{36}$/.test(path)){
        await streamResponse(res,await recordsRequest(new Request(url,{method}),db,teacherId));return;
      }
      res.writeHead(404);res.end();return;
    }
    if(method!=='GET'&&method!=='HEAD'){res.writeHead(405);res.end();return}
    staticFile(req,res,web,path==='/'?'/index.html':path);
  }catch(error){
    if(!res.headersSent)res.writeHead(500,webHeaders);
    res.end();console.error('요청을 처리하지 못했습니다.',error.name);
  }
});
function openBrowser(){
  if(process.platform!=='win32'||(!args.has('--open')&&!args.has('--teacher')))return;
  const url=localUrl+(args.has('--teacher')?'/teacher.html':'/');
  const child=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore',windowsHide:true});
  child.on('error',()=>console.log('브라우저에서 직접 여세요.',url));child.unref();
}
server.on('error',async error=>{
  if(error.code==='EADDRINUSE'){
    const found=await runningCopy();
    if(found){sql.close();process.exitCode=openRunningCopy(found);return}
    console.error('실행 포트를 다른 프로그램이 사용 중입니다.');
  }else console.error('실행할 수 없습니다.',error.message);
  sql.close();process.exitCode=1;
});
server.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
  console.log('학생 게임',localUrl+'/','\n교사용 대시보드',localUrl+'/teacher.html','\n교사용 코드',teacherCode);
  if(lan)for(const ip of addresses)console.log('같은 네트워크의 학생용 주소','http://'+ip+':'+port+'/');
  console.log('게임 중에는 이 창을 열어 두세요. 종료하려면 Ctrl+C를 누르세요.');
  openBrowser();
});
