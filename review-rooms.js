'use strict';

const RECOVERY_ROOMS = [
  {n:502, place:'우리 반 교실', href:'./', kind:'classroom'},
  {n:203, place:'음악실', href:'music.html', kind:'music'},
  {n:207, place:'미술실', href:'art.html', kind:'art'},
  {n:208, place:'락커룸', href:'sports.html', kind:'sports'},
  {n:205, place:'도서실', href:'library.html', kind:'library'},
  {n:204, place:'과학실', href:'science.html', kind:'science'},
  {n:209, place:'학교 로비', href:'lobby.html', kind:'lobby'}
];

// 예전부터 이 주소로 플레이한 학생의 진행 기록도 같은 키에서 이어 읽는다.
const SCHOOL_STORY_KEY = globalThis.SchoolRecords?.storyKey || 'paperhotel.recovery.school.v2';
const SCHOOL_PREVIOUS_KEY = SCHOOL_STORY_KEY + '.previous';
const SCHOOL_ESCAPE_DURATION = 20*60_000;

function schoolStartLink() {
  return playLink('./');
}

function playLink(path) {
  const records=globalThis.SchoolRecords;
  const flags=[];
  if(records?.lesson)flags.push('lesson=1');
  else{
    if(records?.roomTest)flags.push('test=1');
    else if(records?.solo)flags.push('solo=1');
    if(records?.sharedKey)flags.push('puzzle='+records.sharedKey);
  }
  return flags.length?path+(path.includes('?')?'&':'?')+flags.join('&'):path;
}

function recoveryRoomLink(room) {
  return playLink(room.href+'?school=1');
}

function testRoomLink(room) {
  const path=room.href+'?test=1';
  const shared=globalThis.SchoolRecords?.sharedKey;
  return shared?path+'&puzzle='+shared:path;
}

function roomRestored(book, room) {
  return book.visits[room.n]?.restoration?.solved===true;
}

function schoolBookStores(key){
  return key.startsWith('school.escape.lesson.')||key.startsWith('school.escape.test.')
    ? ['sessionStorage'] : ['localStorage','sessionStorage'];
}
function readSchoolBook(key=SCHOOL_STORY_KEY){
  for(const store of schoolBookStores(key)){
    try{
      const book=JSON.parse(globalThis[store].getItem(key));
      if(book && book.visits && typeof book.visits==='object')return book;
    }catch{}
  }
  return {room:RECOVERY_ROOMS[0].n,visits:{}};
}

function writeSchoolBook(key,book){
  const value=JSON.stringify(book);
  for(const store of schoolBookStores(key)){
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
    escapeTimer:{startedAt,limitMs:SCHOOL_ESCAPE_DURATION,deadline:startedAt+SCHOOL_ESCAPE_DURATION}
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

function setupRoomNavigation(number) {
  const school = document.querySelector('.school');
  const location = document.createElement('div');
  location.className = 'room-location';
  school.before(location);
  location.append(school);

  const jump = document.createElement('details');
  jump.className = 'review-jump';
  jump.id = 'reviewJump';
  const summary = document.createElement('summary');
  summary.textContent = '교실 바로가기';
  const links = document.createElement('nav');
  links.setAttribute('aria-label', '테스트할 교실');
  for (const room of RECOVERY_ROOMS) {
    const link = document.createElement('a');
    link.href = testRoomLink(room);
    link.textContent = room.place;
    if (room.n === number) link.setAttribute('aria-current', 'page');
    link.onclick = () => {
      jump.open = false;
      copyActiveGameForRoomTest();
    };
    links.append(link);
  }
  jump.append(summary, links);
  location.append(jump);
  document.addEventListener('click', event => { if (!jump.contains(event.target)) jump.open = false; });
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
