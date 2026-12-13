'use strict';

const REVIEW_ROOMS = [
  {n:203, place:'음악실', href:'music.html', kind:'music'},
  {n:207, place:'미술실', href:'art.html', kind:'art'},
  {n:208, place:'락커룸', href:'sports.html', kind:'sports'},
  {n:205, place:'도서실', href:'library.html', kind:'library'},
  {n:204, place:'과학실', href:'science.html', kind:'science'},
  {n:209, place:'학교 로비', href:'lobby.html', kind:'lobby'}
];

const RECOVERY_ROOMS = [{n:502,place:'우리 반 교실',href:'./',kind:'classroom'},...REVIEW_ROOMS];
const SCHOOL_STORY_KEY = globalThis.SchoolRecords?.storyKey || 'paperhotel.recovery.school.v2';
const SCHOOL_PREVIOUS_KEY = SCHOOL_STORY_KEY + '.previous';
const SCHOOL_REVIEW_KEY = 'paperhotel.recovery.review.v1'+(globalThis.SchoolRecords?.sharedKey?'.'+SchoolRecords.sharedKey:'');
const SCHOOL_ESCAPE_DURATION = 10*60_000;
const SCHOOL_PREVIEW_DURATION = 2*60_000;
const HINT_COST_SECONDS = 30;
const RAIL_MISS_SECONDS = 30;

function schoolStartLink() {
  return playLink('./');
}

function playLink(path) {
  const records=globalThis.SchoolRecords;
  const flags=[];
  if(records?.lesson)flags.push('lesson=1');
  else{
    if(records?.solo)flags.push('solo=1');
    if(records?.sharedKey)flags.push('puzzle='+records.sharedKey);
  }
  return flags.length?path+(path.includes('?')?'&':'?')+flags.join('&'):path;
}

function recoveryRoomLink(room, story) {
  if(story)return playLink(room.href+'?school=1');
  const path=room.href+'?review=1';
  const shared=globalThis.SchoolRecords?.sharedKey;
  return shared?path+'&puzzle='+shared:path;
}

function roomRestored(book, room) {
  return book.visits[room.n]?.restoration?.solved===true;
}

function readSchoolBook(key='paperhotel.explore.v1'){
  for(const store of (key.startsWith('school.escape.lesson.')?['sessionStorage']:['localStorage','sessionStorage'])){
    try{
      const book=JSON.parse(globalThis[store].getItem(key));
      if(book && book.visits && typeof book.visits==='object')return book;
    }catch{}
  }
  return {room:203,visits:{}};
}

function writeSchoolBook(key,book){
  const value=JSON.stringify(book);
  for(const store of (key.startsWith('school.escape.lesson.')?['sessionStorage']:['localStorage','sessionStorage'])){
    try{globalThis[store].setItem(key,value);return true}catch{}
  }
  return false;
}

function schoolEscapeTimer(book){
  const timer=book.escapeTimer;
  return Number.isFinite(timer?.startedAt)&&Number.isFinite(timer.deadline)?timer:null;
}

// 문제와 책의 배치는 유지하고, 시간 초과된 방에서 한 조작과 수집한 단서는 비운다.
function freshRoomVisit(visit={}){
  const fresh={};
  if(visit.roomPick)fresh.roomPick=visit.roomPick;
  if(Number.isInteger(visit.questionSet))fresh.questionSet=visit.questionSet;
  if(Array.isArray(visit.restoration?.shelf)){
    fresh.restoration={revision:visit.restoration.revision,shelf:visit.restoration.shelf,entry:[],found:[]};
  }
  return fresh;
}

function beginSchoolAttempt(plan,lessonAttempt=null,retryRoom=null){
  const startedAt=Date.now();
  const previous=readSchoolBook(SCHOOL_STORY_KEY);
  const next={
    room:(retryRoom??RECOVERY_ROOMS[0]).n,visits:{},route:plan,startGuideSeen:true,...(lessonAttempt?{lessonAttempt}:{}),
    escapeTimer:{startedAt,deadline:startedAt+SCHOOL_ESCAPE_DURATION}
  };
  if(retryRoom){
    next.retryFrom=retryRoom.kind;
    next.roomPicks=previous.roomPicks;
    if(Number.isInteger(previous.questionSet))next.questionSet=previous.questionSet;
    const step=plan.path.indexOf(retryRoom.kind);
    next.route={...plan,step};
    for(const room of RECOVERY_ROOMS.slice(0,step)){
      if(roomRestored(previous,room))next.visits[room.n]=previous.visits[room.n];
    }
    next.visits[retryRoom.n]=freshRoomVisit(previous.visits[retryRoom.n]);
  }else next.roomPicks=SchoolQuestions.drawRooms(previous,globalThis.SchoolRecords?.sharedKey);
  return writeSchoolBook(SCHOOL_STORY_KEY,next);
}

function schoolRetryLink(startedAt){
  return playLink('./?retry='+startedAt);
}

function restartSchool(){
  const url=new URL(schoolStartLink(),location.href);
  url.searchParams.set('restart','1');
  location.replace(url.href);
}

function showSchoolTimeout(dialog,retry,message){
  dialog.dataset.panel='timeout';
  dialog.removeAttribute('aria-describedby');
  dialog.querySelector('#panelTitle').textContent='시간이 끝났어요.';
  const actions=document.createElement('div');
  actions.className='actions';
  const button=document.createElement('button');
  button.type='button';button.className='primary';button.textContent='다시 도전';button.onclick=retry;
  actions.append(button);
  const body=dialog.querySelector('#panelBody');
  body.replaceChildren(actions);
  if(message){
    const reason=document.createElement('p');
    reason.textContent=message;body.prepend(reason);
  }
  if(!dialog.open)dialog.showModal();
  button.focus();
}

function reviewRoomSolved(room,book=readSchoolBook()){
  const visit=book.visits[room.n];
  return room.kind==='music'
    ? visit?.clockPuzzle?.solved===true
    : visit?.reviewPuzzle?.puzzle===room.kind && visit.reviewPuzzle.solved===true;
}

function nextReviewRoom(number){
  const index=REVIEW_ROOMS.findIndex(room=>room.n===number),book=readSchoolBook();
  const following=[...REVIEW_ROOMS.slice(index+1),...REVIEW_ROOMS.slice(0,index)];
  return following.find(room=>!reviewRoomSolved(room,book));
}

function setupReviewNavigation(number,{showJump=true,rooms=REVIEW_ROOMS,urlFor=room=>room.href,newTab=false}={}){
  const school=document.querySelector('.school'),location=document.createElement('div');
  location.className='room-location';
  school.before(location);location.append(school);
  let jump;
  if(showJump){
    jump=document.createElement('details');
    jump.className='review-jump';jump.id='reviewJump';
    const summary=document.createElement('summary');summary.textContent='교실 바로가기';
    const links=document.createElement('nav');links.setAttribute('aria-label','검토용 교실 바로가기');
    for(const room of rooms){
      const link=document.createElement('a');link.href=urlFor(room);link.textContent=room.place;
      if(newTab){
        link.target='_blank';link.rel='noopener';link.title=room.place+' 미리보기 (새 탭)';
        link.onclick=()=>{jump.open=false};
      }
      if(room.n===number){
        link.setAttribute('aria-current','page');
        link.onclick=event=>{event.preventDefault();jump.open=false};
      }
      links.append(link);
    }
    jump.append(summary,links);location.append(jump);
    document.addEventListener('click',event=>{if(!jump.contains(event.target))jump.open=false});
  }
  const paths={bag:'M12 5Q7 2 3 4V20Q7 18 12 21Q17 18 21 20V4Q17 2 12 5V21',map:'M3 5L9 3L15 5L21 3V19L15 21L9 19L3 21ZM9 3V19M15 5V21'};
  for(const [id,path]of Object.entries(paths)){
    const button=document.getElementById(id),label=button.textContent;
    button.setAttribute('aria-label',label);button.title=label;button.classList.add('menu-icon');
    button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="'+path+'"/></svg>';
    const caption=document.createElement('span');caption.className='menu-caption';caption.textContent=label;
    button.append(caption);
  }
  return jump;
}

function confirmRoomHint(timer, reveal){
  if(!timer || timer.check())return;

  const prompt=document.createElement('dialog');
  prompt.className='hint-confirm';
  prompt.setAttribute('role','alertdialog');
  prompt.setAttribute('aria-label','힌트 확인');
  prompt.setAttribute('aria-describedby','hintCostMessage');
  prompt.innerHTML=`
    <form method="dialog">
      <p id="hintCostMessage">힌트를 보면 시간이 ${HINT_COST_SECONDS}초 줄어듭니다. 그래도 보시겠습니까?</p>
      <div class="actions">
        <button value="cancel" autofocus>취소</button>
        <button value="confirm" class="primary">확인</button>
      </div>
    </form>`;
  prompt.addEventListener('close',()=>{
    const confirmed=prompt.returnValue==='confirm';
    prompt.remove();
    if(confirmed && timer.spendHint())reveal();
  },{once:true});
  document.body.append(prompt);
  prompt.showModal();
}

function appendRoomTextHint(host,timer,text){
  const hint=document.createElement('div');
  hint.className='hint';
  const trigger=document.createElement('button');
  trigger.type='button';
  trigger.textContent='힌트 보기';
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.onclick=()=>confirmRoomHint(timer,()=>{
    const message=document.createElement('p');
    message.textContent=text;
    message.tabIndex=-1;
    hint.replaceChildren(message);
    message.focus({preventScroll:true});
  });
  hint.append(trigger);
  host.append(hint);
}

function setupSchoolTimer(number,{isSolved=()=>false,onExpire,key='paperhotel.explore.v1'}){
  const shared=key===SCHOOL_STORY_KEY,progress=readSchoolBook(key);
  const duration=shared?SCHOOL_ESCAPE_DURATION:SCHOOL_PREVIEW_DURATION;
  const saved=shared?schoolEscapeTimer(progress):progress.visits[number]?.escapeTimer;
  const attempt=saved?.startedAt;
  let deadline=Number.isFinite(saved?.deadline)?saved.deadline:Date.now()+duration;
  let expired=false,replaced=false,stopped=shared?saved?.stopped===true:isSolved();
  let remaining=stopped?(saved?.remaining??duration):Math.max(0,deadline-Date.now());
  const badge=document.createElement('span');badge.className='room-timer';badge.setAttribute('aria-label','남은 시간');
  badge.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6V12L16 14"/></svg><span id="roomTime"></span>';
  document.querySelector('.room-head > nav').append(badge);
  const text=badge.querySelector('#roomTime');
  function save(complete){
    const book=readSchoolBook(key),state={deadline,remaining,expired,stopped};
    if(shared){
      const latest=schoolEscapeTimer(book);
      if(!latest||latest.startedAt!==attempt||latest.stopped)return false;
      book.escapeTimer={...state,startedAt:attempt};
    }else{
      book.visits[number]={...book.visits[number],escapeTimer:state};
    }
    complete?.(book);
    return writeSchoolBook(key,book);
  }
  function render(){
    const seconds=Math.max(0,Math.ceil(remaining/1000));text.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    badge.dataset.expired=String(expired);badge.classList.toggle('running-low',!stopped&&seconds>0&&seconds<=10);
  }
  function check(reason){
    if(replaced)return true;
    if(shared){
      const latest=schoolEscapeTimer(readSchoolBook(key));
      if(!latest||latest.startedAt!==attempt){
        replaced=true;
        location.reload();
        return true;
      }
      deadline=latest.deadline;
      stopped=latest.stopped===true;
      if(stopped){remaining=latest.remaining??remaining;render();return false}
    }
    if(stopped)return false;
    remaining=Math.max(0,deadline-Date.now());
    if(remaining===0&&!expired){
      expired=true;
      if(!shared)save();
      render();
      document.querySelector('.hint-confirm[open]')?.close('cancel');
      onExpire(reason);
    }else{
      render();
    }
    return expired;
  }
  let tick=setInterval(check,200);
  document.addEventListener('visibilitychange',check);window.addEventListener('pagehide',()=>clearInterval(tick));
  window.addEventListener('pageshow',()=>{clearInterval(tick);tick=setInterval(check,200);check()});
  if(!shared)save();
  render();queueMicrotask(check);
  function spend(seconds,event){
    if(check()||stopped)return false;
    const originalDeadline=deadline,originalRemaining=remaining;
    deadline-=seconds*1000;
    remaining=Math.max(0,deadline-Date.now());
    if(!save()){deadline=originalDeadline;remaining=originalRemaining;return false}
    if(shared){
      const room=RECOVERY_ROOMS.find(item=>item.n===number);
      if(room)globalThis.SchoolRecords?.event(readSchoolBook(key),room.kind,event);
    }
    return !check(event);
  }
  return {
    get expired(){return replaced||expired||(!stopped&&Date.now()>=deadline)},check,
    spendHint:()=>spend(HINT_COST_SECONDS,'hint'),
    spendRailMiss:()=>spend(RAIL_MISS_SECONDS,'wrong'),
    stop(complete){
      if(check()||stopped)return false;
      stopped=true;
      if(!save(complete)){stopped=false;return false}
      render();return true;
    },
    reset(){
      if(shared)return;
      deadline=Date.now()+duration;remaining=duration;expired=false;stopped=false;
      save();render();
    }
  };
}
