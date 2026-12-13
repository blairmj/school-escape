'use strict';

function showStudentSurvey() {
  const fields = ['favorite', 'hardest', 'easiest'];
  const form = document.getElementById('surveyForm');
  const note = document.getElementById('surveyNote');
  const error = document.getElementById('surveyError');
  const send = document.getElementById('sendSurvey');
  const back = document.getElementById('surveyBack');
  const params = new URLSearchParams(location.search);
  const previous = params.get('previous') === '1';
  const progressKey = previous ? SCHOOL_PREVIOUS_KEY : SCHOOL_STORY_KEY;
  const progress = readSchoolBook(progressKey);
  const timer = schoolEscapeTimer(progress);
  if (!SchoolRecords.canSurvey(progress)) {
    location.replace('./');
    return;
  }
  document.querySelector('main').hidden=false;

  const plan = schoolRoute(progress);
  const last = RECOVERY_ROOMS.at(-1);
  const completed = timer?.stopped && roomRestored(progress, last);
  const timedOut = timer && !timer.stopped && timer.deadline <= Date.now() && progress.surveyTimeoutRoom;
  const formerRooms = [{kind:'broadcast',place:'방송실',n:206},{kind:'print',place:'인쇄실',n:210},{kind:'council',place:'학생회실',n:211}];
  const lastRevision = progress.visits[last.n]?.restoration?.revision;
  const oldFinish = progress.route?.path?.at(-1) === 'computer' && (lastRevision ?? 0) < 8;
  const finalRoom=oldFinish?{...last,kind:'computer',place:'컴퓨터실'}:last;
  const surveyRooms = [...RECOVERY_ROOMS.slice(0,-1),finalRoom,...(plan?[]:formerRooms)];
  const stops = plan?.stops ?? progress.route?.stops;
  const eligible = Array.isArray(stops) && (completed || timedOut);
  const destination = schoolRoomToPlay(progress, plan);
  back.href = previous || !plan ? schoolStartLink() : timedOut ? schoolRetryLink(timer.startedAt) : recoveryRoomLink(destination);
  if (!eligible) {
    note.textContent = '게임이 끝나면 이곳에서 가장 기억에 남는 퍼즐을 고를 수 있어요.';
    back.textContent = plan ? '게임으로 돌아가기' : '게임 시작';
    return;
  }

  back.textContent = previous ? '게임으로 돌아가기' : timedOut ? '다시 도전하기' : '결과로 돌아가기';
  const course=['classroom', ...new Set(stops), finalRoom.kind];
  // 다시 도전하면 이번 도전에서 방문한 방만 선택지에 넣는다.
  const firstRoom = Math.max(0, course.indexOf(progress.retryFrom));
  const visited = course.slice(firstRoom)
    .map(id => surveyRooms.find(room => room.kind === id))
    .filter(room => room && (roomRestored(progress, room) || room.kind === timedOut));
  const saved = progress.survey;
  const selects = fields.map(key => form.elements.namedItem(key));
  function done(focus = false) {
    form.hidden = true;
    note.hidden = true;
    const message = document.getElementById('surveyDone');
    message.textContent = '설문을 보냈어요. 고마워요!';
    message.hidden = false;
    if (focus) message.focus();
  }
  if (saved?.status === 'sent') { done(); return; }
  form.hidden = false;
  for (const select of selects) {
    for (const room of visited) {
      const puzzle = SCHOOL_PUZZLES[room.kind];
      const revision = progress.visits[room.n]?.restoration?.revision;
      // 예전 설문을 다시 열어도 그때와 다른 퍼즐의 이름을 붙이지 않는다.
      const samePuzzle = revision === puzzle?.revision || (revision == null && timer.limitMs);
      const label = samePuzzle && puzzle?.surveyName ? room.place + ' · ' + puzzle.surveyName : room.place;
      select.add(new Option(label, room.kind));
    }
    select.add(new Option('잘 모르겠어요', 'unsure'));
    select.hidden = false;
    const previous = saved?.answers?.[select.name];
    if (previous && [...select.options].some(o => o.value === previous)) select.value = previous;
  }
  send.hidden = false;
  send.textContent = '설문 보내기';

  function answers() {
    return Object.fromEntries(selects.map(select => [select.name, select.value]));
  }
  function surveyRecord() {
    if(!SchoolRecords.canSurvey(progress))return;
    // An open survey can outlast its game when a student opens the play link again.
    for (const key of [progressKey, previous ? SCHOOL_STORY_KEY : SCHOOL_PREVIOUS_KEY]) {
      const book = readSchoolBook(key);
      if (book.escapeTimer?.startedAt === timer.startedAt) return {key,book};
    }
  }
  function remember(status, picks) {
    const record = surveyRecord();
    if (!record) return false;
    record.book.survey = {status, answers:picks};
    return writeSchoolBook(record.key, record.book);
  }
  form.addEventListener('change', () => {
    error.hidden = true;
    remember('draft', answers());
  });
  let busy = false;
  async function submit() {
    if (busy || form.hidden || !form.reportValidity()) return;
    const picks = answers();
    if (!surveyRecord()) {
      error.textContent = '새 플레이가 시작됐어요. 게임으로 돌아가 주세요.';
      error.hidden = false;
      return;
    }
    busy = true;
    send.disabled = true;
    for (const select of selects) select.disabled = true;
    error.hidden = true;
    try {
      remember('pending', picks);
      send.textContent = '보내는 중';
      await SchoolRecords.submitSurvey(progress.lessonAttempt, picks);
      remember('sent', picks);
      done(true);
    } catch (e) {
      error.textContent = e.message;
      error.hidden = false;
      send.textContent = '다시 보내기';
    } finally {
      busy = false;
      send.disabled = false;
      for (const select of selects) select.disabled = false;
    }
  }
  form.addEventListener('submit', e => { e.preventDefault(); submit(); });
  function resume() {
    if (surveyRecord()?.book.survey?.status === 'pending') submit();
  }
  window.addEventListener('online', resume);
  if (navigator.onLine) resume();
}
showStudentSurvey();
