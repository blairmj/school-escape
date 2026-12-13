const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const source = fs.readFileSync(require.resolve('../class-records.js'), 'utf8');

function storage() {
  const values = new Map();
  return {
    get length() { return values.size; },
    key(index) { return [...values.keys()][index]; },
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
}

function openPage(search, sessionStorage, localStorage, fetch, hash='') {
  const context = {
    location: { search, hash }, fetch, crypto: webcrypto,
    URLSearchParams, AbortSignal, sessionStorage, localStorage,
    setTimeout() { return 1; },
    document: { addEventListener() {}, getElementById() {}, querySelector() {} },
    window: { addEventListener() {}, sessionStorage, localStorage }
  };
  vm.runInNewContext(source, context);
  return context.SchoolRecords;
}

test('공통 문제는 문제 링크로 고정되고 예전 학급 주소에서도 출석번호만 보낸다',async()=>{
  const key='v1-'+'a'.repeat(32),code='ABCDEFGHJKLM';
  const fetch=async(_url,req)=>{assert.deepEqual(JSON.parse(req.body),{});return Response.json({label:'수업'})};
  for(const [param,fragment,expected] of [[key,code,key],[key,'BCDEFGHJKLMN',key],['bad',code,null],['',code,null]]){
    const session=storage(),local=storage();
    const landing=openPage('?puzzle='+param,session,local,fetch,'#'+fragment);
    await landing.join(5);
    const enrolled=openPage('?lesson=1',session,local,fetch);
    assert.equal(enrolled.sharedKey,expected);
    assert.ok(enrolled.storyKey.startsWith('school.escape.lesson.'));
    assert.equal(openPage('?lesson=1&puzzle=bad',session,local,fetch).sharedKey,expected);
    assert.equal(openPage('',session,local,fetch).sharedKey,null);
  }
  const preview=openPage('?puzzle='+key,storage(),storage(),()=>assert.fail('preview records'));
  assert.equal(preview.lesson,false);assert.equal(preview.storyKey,'school.escape.preview.'+key);
});

test('수업 출발 재시도는 같은 플레이를 쓰고, 다음 도전은 새 플레이를 만든다', async () => {
  const session = storage(), local = storage(), starts = [];
  const fetch = async (url, options) => {
    if (url.endsWith('/check')) return Response.json({ label: '우리 반' });
    starts.push(JSON.parse(options.body));
    return Response.json({ accepted: true, created: 100 });
  };
  await openPage('', session, local, fetch).join('ABCD EFGH JKLM', 12);
  const lesson = openPage('?lesson=1', session, local, fetch);
  const stops = ['library', 'print', 'science'];
  const limitMs = 1_200_000;
  const first = await lesson.reserve(stops, limitMs);
  const retried = await openPage('?lesson=1', session, local, fetch).reserve(stops, limitMs);
  assert.equal(retried.id, first.id);
  assert.equal(retried.key, first.key);
  assert.equal(starts[0].seat, 12);
  assert.equal(starts[0].limitMs, limitMs);
  lesson.started();
  assert.notEqual((await lesson.reserve(stops, limitMs)).id, first.id);
});

test('기록은 각 도전의 제한 시간까지 실제 경과 시간을 보낸다', async () => {
  const events = [];
  const lesson = openPage('?lesson=1', storage(), storage(), async (_url, req) => {
    const batch = JSON.parse(req.body).events;
    events.push(...batch);
    return Response.json({accepted:batch.length});
  });
  async function record(timer) {
    const book = {lessonAttempt:{id:webcrypto.randomUUID(), key:'a'.repeat(64)}, escapeTimer:timer};
    lesson.event(book, 'classroom', 'timeout');
    await lesson.flush();
    return events.at(-1).elapsed;
  }
  const twelveMinutes = 12 * 60_000;
  const elapsed = await record({startedAt:Date.now() - twelveMinutes, limitMs:1_200_000});
  assert.ok(elapsed >= twelveMinutes && elapsed < twelveMinutes + 1000);
  assert.equal(await record({startedAt:Date.now()-1_500_000, limitMs:1_200_000}), 1_200_000);
  assert.equal(await record({startedAt:Date.now()-1_500_000}), 600_000);
});

test('기본 주소에서는 번호만 제출하고 같은 탭에서 번호나 문제가 달라지면 별도 기록을 사용한다',async()=>{
  const session=storage(),local=storage(),requests=[];
  const fetch=async(url,init)=>{
    requests.push({url,body:JSON.parse(init.body)});
    return Response.json(url.endsWith('/check')?{label:'기본 주소 참여'}:{accepted:true,created:1});
  };
  const landing=openPage('',session,local,fetch);
  for(const invalid of [0,100,1.5,NaN])await assert.rejects(landing.join(null,invalid),/출석번호/);
  assert.equal(requests.length,0);
  await landing.join(null,12);
  assert.deepEqual(requests[0].body,{});
  const classroom=openPage('?lesson=1',session,local,fetch);
  const pending=await classroom.reserve(['music','art','science']);
  assert.equal(requests[1].body.seat,12);assert.ok(!('code' in requests[1].body));
  await landing.join(null,12);
  const same=openPage('?lesson=1',session,local,fetch);
  assert.equal(same.storyKey,classroom.storyKey);
  assert.equal((await same.reserve(['music','art','science'])).id,pending.id);
  await landing.join(null,13);
  const next=openPage('?lesson=1',session,local,fetch);
  assert.notEqual(next.storyKey,classroom.storyKey);assert.equal(next.context().pending,undefined);
  await landing.join('ABCDEFGHJKLM',13);
  assert.equal(openPage('?lesson=1',session,local,fetch).storyKey,next.storyKey);
  const key='v1-'+'a'.repeat(32);
  await openPage('?puzzle='+key,session,local,fetch).join(null,13);
  assert.equal(openPage('?lesson=1',session,local,fetch).sharedKey,key);
});

test('번호 없는 플레이는 방 이동, 재도전, 설문에서 같은 모드를 유지하고 기존 번호의 기록과 분리된다',async()=>{
  const session=storage(),local=storage(),key='v1-'+'b'.repeat(32);
  const landing=openPage('',session,local,async()=>Response.json({label:'기본 주소 참여'}));
  await landing.join(null,12);
  const noSubmit=()=>assert.fail('번호 없는 플레이의 기록이 전송됐습니다.');
  const enrolled=openPage('?lesson=1',session,local,noSubmit);
  const navigation=fs.readFileSync(require.resolve('../review-rooms.js'),'utf8');
  for(const puzzle of ['',key]){
    const suffix=puzzle?'&puzzle='+puzzle:'';
    const guest=openPage('?solo=1'+suffix,session,local,noSubmit);
    assert.ok(guest.solo&&!guest.lesson);
    assert.notEqual(guest.storyKey,enrolled.storyKey);
    assert.equal(await guest.reserve(['music','art','sports']),null);
    guest.event({lessonAttempt:{id:'old'},escapeTimer:{startedAt:1}},'music','solve');
    await guest.flush();
    const ctx=vm.createContext({SchoolRecords:guest});
    vm.runInContext(navigation,ctx);
    assert.equal(ctx.recoveryRoomLink({href:'music.html'}),'music.html?school=1&solo=1'+suffix);
    assert.equal(ctx.schoolRetryLink(123),'./?retry=123&solo=1'+suffix);
    assert.equal(ctx.playLink('survey.html'),'survey.html?solo=1'+suffix);
    assert.equal(ctx.testRoomLink({href:'music.html'}),'music.html?test=1'+suffix);
  }
  assert.equal(enrolled.context().seat,12);
  assert.equal(openPage('?lesson=1&solo=1',session,local,noSubmit).solo,false);
});

test('방 이동 전 오프라인 기록은 재접속 후 한 번만 전달되며 연습 플레이는 기록을 만들지 않는다', async () => {
  const session = storage(), local = storage(), saved = [];
  let online = false;
  const fetch = async (url, options) => {
    if (!online) throw Error('offline');
    const batch = JSON.parse(options.body);
    saved.push(...batch.events);
    return Response.json({ accepted: batch.events.length });
  };
  const book = {
    lessonAttempt: { id: webcrypto.randomUUID(), key: 'a'.repeat(64) },
    escapeTimer: { startedAt: Date.now() - 1000 }
  };
  openPage('', session, local, fetch).event(book, 'library', 'enter');
  assert.equal(local.length, 0);
  const inRoom = openPage('?lesson=1', session, local, fetch);
  inRoom.event(book, 'library', 'enter');
  inRoom.event(book, 'library', 'enter');
  inRoom.event(book, 'library', 'book', '4:61');
  await inRoom.flush();
  assert.equal(local.length, 2);
  online = true;
  const nextRoom = openPage('?lesson=1', session, local, fetch);
  await nextRoom.flush();
  await nextRoom.flush();
  assert.equal(local.length, 0);
  assert.deepEqual(saved.map(e => e.kind), ['enter', 'book']);
});

test('교실 바로가기는 실제 퍼즐과 남은 시간을 이어 쓰며 건너뛴 방과 학생 기록을 건드리지 않는다', async () => {
  const session=storage(),local=storage(),key='v1-'+'3'.repeat(32);
  const entry=openPage('?puzzle='+key,session,local,async()=>Response.json({label:'수업'}));
  await entry.join(null,9);
  function game(search) {
    const SchoolRecords=openPage(search,session,local,()=>assert.fail('test room sent a student event'));
    const ctx=vm.createContext({SchoolRecords,sessionStorage:session,localStorage:local});
    for(const file of ['school-questions.js','review-rooms.js','school-routes.js'])
      vm.runInContext(fs.readFileSync(require.resolve('../'+file),'utf8'),ctx);
    return ctx;
  }
  const student=game('?lesson=1');
  student.beginSchoolAttempt(student.fixedSchoolRoute(),{id:'student'});
  const studentKey=student.SchoolRecords.storyKey,original=session.getItem(studentKey);
  student.copyActiveGameForRoomTest();
  const test=game('?test=1&puzzle='+key);
  const testKey=test.SchoolRecords.storyKey,music={kind:'music',n:203};
  assert.notEqual(testKey,studentKey);
  assert.ok(test.selectTestRoom(music));
  const progress=JSON.parse(session.getItem(testKey));
  assert.deepEqual(progress.roomPicks,JSON.parse(original).roomPicks);
  assert.deepEqual(progress.escapeTimer,JSON.parse(original).escapeTimer);
  assert.equal(progress.lessonAttempt,undefined);
  assert.equal(test.schoolRoomToPlay(progress).kind,'music');
  assert.equal(progress.visits[502],undefined);
  progress.visits[203]={restoration:{solved:true}};
  test.writeSchoolBook(testKey,progress);
  assert.equal(test.schoolRoomToPlay(progress).kind,'art');
  assert.ok(test.selectTestRoom(music));
  assert.equal(test.roomRestored(test.readSchoolBook(testKey),music),false);
  assert.equal(session.getItem(studentKey),original);
  const old=game('?review=1&lesson=1&puzzle='+key);
  assert.equal(old.SchoolRecords.storyKey,testKey);
  assert.equal(old.SchoolRecords.lesson,false);
  assert.equal(old.recoveryRoomLink({href:'art.html'}),'art.html?school=1&test=1&puzzle='+key);
});

test('설문 전에는 이 플레이의 미전송 기록부터 보내고 다른 플레이의 대기 기록은 보존한다', async () => {
  const session = storage(), local = storage(), posts = [];
  await openPage('',session,local,async()=>Response.json({label:'수업'})).join(7);
  const fetch = async (url, options) => {
    const action=url.split('/').at(-1), data=JSON.parse(options.body);
    posts.push({action,data});
    return Response.json({accepted:action==='survey' ? true : data.events.length});
  };
  const app=openPage('?lesson=1',session,local,fetch);
  const attempt=()=>({lessonAttempt:{id:webcrypto.randomUUID(),key:'a'.repeat(64)},escapeTimer:{startedAt:Date.now()}});
  const mine=attempt(),another=attempt();
  app.event(another,'classroom','enter');
  app.event(mine,'classroom','enter');
  app.event(mine,'classroom','timeout');
  const choices={favorite:'classroom',hardest:'unsure',easiest:'classroom'};
  await app.submitSurvey(mine.lessonAttempt,choices);
  assert.deepEqual(posts.map(p=>p.action),['events','survey']);
  assert.equal(posts[0].data.events.length,2);
  assert.equal(posts[0].data.id,mine.lessonAttempt.id);
  assert.deepEqual(posts[1].data.answers,choices);
  assert.equal(local.length,1);
  assert.ok(local.key(0).includes(another.lessonAttempt.id));
});

test('설문은 출석번호로 시작한 플레이에서만 보이고 번호 없이 입장하면 이전 자격도 잠긴다',async()=>{
  const session=storage(),local=storage(),ok=async()=>Response.json({label:'수업'});
  const record={lessonAttempt:{id:'attempt',key:'proof'}};
  await openPage('',session,local,ok).join(9);
  const enrolled=openPage('?lesson=1',session,local,ok);
  assert.ok(enrolled.canSurvey(record));
  assert.equal(enrolled.canSurvey({}),false);
  assert.equal(openPage('?test=1',session,local,ok).canSurvey(record),false);
  const guest=openPage('?solo=1',session,local,ok);
  assert.equal(guest.canSurvey(record),false);
  assert.equal(enrolled.canSurvey(record),false);
  assert.equal(openPage('?lesson=1',session,local,ok).canSurvey(record),false);
  await openPage('',session,local,ok).join(9);
  assert.ok(openPage('?lesson=1',session,local,ok).canSurvey(record));
});
