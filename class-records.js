'use strict';

globalThis.SchoolRecords=(()=>{
  const endpoint='https://school-escape-student-intake.blair-mj.chatgpt.site/api/student/';
  const contextKey='school.escape.class.context',pendingPrefix='school.escape.submit.';
  const params=new URLSearchParams(location.search);
  // Old bookmarked room links also open the playable room directly.
  const roomTest=params.get('test')==='1'||params.get('review')==='1';
  const lesson=!roomTest&&params.get('lesson')==='1';
  const solo=!lesson&&!roomTest&&params.get('solo')==='1';
  const requestedKey=params.get('puzzle');
  const isSharedKey=value=>typeof value==='string'&&/^v1-[a-f0-9]{32}$/.test(value);
  const linkKey=isSharedKey(requestedKey)?requestedKey:null;
  const volatile=new Map();
  let busy=false,retryTimer=0,delay=1500,storageWarning=false;
  function context(){try{return JSON.parse(sessionStorage.getItem(contextKey))}catch{return null}}
  function setContext(value){sessionStorage.setItem(contextKey,JSON.stringify(value))}
  function validCode(raw){return String(raw).replace(/[\s-]/g,'').toUpperCase()}
  async function post(action,payload){
    let response;
    try{response=await fetch(endpoint+action,{method:'POST',body:JSON.stringify(payload),headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',cache:'no-store',keepalive:true,signal:AbortSignal.timeout(13000)})}
    catch{throw Error('기록 서버에 연결되지 않았어요. 인터넷 연결을 확인하고 다시 시도하세요.')}
    const value=await response.json().catch(()=>null);
    if(!response.ok||!value){const err=Error(value?.error??'기록 서버 응답을 확인할 수 없습니다.');err.status=response.status;throw err}
    return value;
  }
  async function join(raw,seat){
    // Only a teacher link carries a group. The plain student link needs just a seat.
    const code=raw==null?null:validCode(raw);
    if(code!==null&&!/^[A-HJ-NP-Z2-9]{12}$/.test(code))throw Error('참여 링크를 확인해 주세요.');
    if(!Number.isInteger(seat)||seat<1||seat>99)throw Error('출석번호를 1부터 99까지 입력하세요.');
    let group;
    try{group=await post('check',code?{code}:{})}
    catch(error){if(code&&error.status===404)throw Error('참여 링크를 찾을 수 없어요. 선생님이 보내 준 링크를 다시 열어 주세요.');throw error}
    const sharedKey=code===null||validCode((location.hash||'').slice(1))===code?linkKey:null;
    const previous=context();
    const sameStudent=previous?.session&&previous.seat===seat&&(previous.code??null)===code&&(previous.sharedKey??null)===sharedKey;
    const next=sameStudent?previous:{session:crypto.randomUUID()};
    try{setContext({...next,code,seat,label:group.label,sharedKey})}catch{throw Error('이 브라우저에서 게임을 저장할 수 없어요. 브라우저 저장소를 허용해 주세요.')}
  }
  function key(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')}
  // 저장된 예전 시도에는 제한 시간이 없으며, 당시의 제한 시간은 10분이었다.
  function attemptLimit(timer){return timer.limitMs??10*60_000}
  async function reserve(stops,limitMs){
    if(!lesson)return null;
    const c=context();if(!c)throw Error('게임 첫 화면에서 출석번호를 입력해 주세요.');
    const finish='lobby',signature=[...stops,finish,limitMs].join(',');
    if(!c.pending||c.pending.route!==signature){
      c.pending={id:crypto.randomUUID(),key:key(),route:signature};setContext(c);
    }
    const {id,key:proof}=c.pending;
    await post('start',{id,key:proof,...(c.code?{code:c.code}:{}),seat:c.seat,stops,finish,limitMs});return {id,key:proof};
  }
  function started(){const c=context();if(c?.pending){delete c.pending;setContext(c)}}
  function savedEntries(){
    const entries=new Map(volatile);
    for(const storage of ['sessionStorage','localStorage'])try{
      const db=window[storage];for(let i=0;i<db.length;i++){
        const k=db.key(i);if(k?.startsWith(pendingPrefix)){const v=JSON.parse(db.getItem(k));if(v)entries.set(k,v)}
      }
    }catch{}
    return entries;
  }
  function remove(k){
    volatile.delete(k);
    for(const storage of ['sessionStorage','localStorage'])try{window[storage].removeItem(k)}catch{}
  }
  function showSync(text){
    let badge=document.getElementById('recordSync');
    if(!badge&&lesson){const header=document.querySelector('.room-head > nav');if(!header)return;
      badge=document.createElement('span');badge.id='recordSync';badge.setAttribute('role','status');header.prepend(badge)}
    if(badge){badge.textContent=text;badge.hidden=!text}
  }
  function schedule(ms){if(!retryTimer)retryTimer=setTimeout(()=>{retryTimer=0;flush()},ms)}
  async function sendEvents(batch){
    const first=batch[0][1];
    const result=await post('events',{id:first.id,key:first.key,events:batch.map(([,entry])=>entry.event)});
    if(result.accepted!==batch.length)throw Error('저장 확인 대기');
    batch.forEach(([k])=>remove(k));
  }
  async function submitSurvey(ref,answers){
    if(!lesson||!ref)throw Error('이 플레이의 학급을 확인할 수 없어요.');
    // The survey checks visited rooms on the server. Send this attempt's pending visits first.
    const pending=[...savedEntries()].filter(([,entry])=>entry.id===ref.id);
    for(let offset=0;offset<pending.length;offset+=24)await sendEvents(pending.slice(offset,offset+24));
    const result=await post('survey',{id:ref.id,key:ref.key,answers});
    if(result.accepted!==true)throw Error('설문을 보내지 못했어요. 다시 시도해 주세요.');
  }
  async function flush(){
    if(busy)return;
    const pending=savedEntries();
    if(!pending.size){showSync(storageWarning?'기록 저장소 확인 필요':'');return}
    const first=pending.values().next().value;
    const batch=[...pending.entries()].filter(([,r])=>r.id===first.id).slice(0,24);
    busy=true;
    try{
      await sendEvents(batch);delay=1500;showSync('');schedule(100);
    }catch(e){
      if(e.status===403){
        // A deleted class no longer accepts its former attempts.
        batch.forEach(([k])=>remove(k));showSync('이 수업의 기록 접수가 종료됐어요.');schedule(1500);
      }else{showSync('기록 전송 대기');delay=Math.min(delay*2,30000);schedule(delay)}
    }finally{busy=false}
  }
  function event(book,room,kind,detail=''){
    const ref=book?.lessonAttempt,start=book?.escapeTimer?.startedAt;
    if(!lesson||!ref||!Number.isFinite(start))return;
    const single=['enter','solve','timeout','clue'].includes(kind);
    const id=single?[room,kind,detail].join('-'):crypto.randomUUID();
    const k=pendingPrefix+ref.id+'.'+id;
    const elapsed=Math.max(0,Math.min(attemptLimit(book.escapeTimer),Date.now()-start));
    const v={id:ref.id,key:ref.key,event:{id,room,kind,detail,elapsed}};
    let stored=false;
    for(const storage of ['localStorage','sessionStorage'])try{
      const db=window[storage];if(!db.getItem(k))db.setItem(k,JSON.stringify(v));stored=true;break;
    }catch{}
    if(!stored){storageWarning=true;if(!volatile.has(k))volatile.set(k,v)}
    schedule(70);
  }
  // Queue items are written synchronously before a classroom navigation.
  window.addEventListener('online',flush);
  window.addEventListener('pageshow',()=>schedule(100));
  window.addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
  const active=context();
  const sharedKey=lesson?(isSharedKey(active?.sharedKey)?active.sharedKey:null):linkKey;
  const testKey='school.escape.test.'+(sharedKey??'random');
  const storyKey=roomTest?testKey:lesson?(active?'school.escape.lesson.'+active.session:null):(sharedKey?'school.escape.preview.'+sharedKey:null);
  return {lesson,solo,roomTest,testKey,context,join,reserve,started,event,flush,submitSurvey,attemptLimit,sharedKey,storyKey};
})();
