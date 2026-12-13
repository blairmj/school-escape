'use strict';

const HINT_COST_SECONDS = 30;
const RAIL_MISS_SECONDS = 30;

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

function confirmRoomHint(timer, reveal){
  if(!timer || timer.check())return;
  confirmHintCost(()=>{if(timer.spendHint())reveal()});
}

function confirmHintCost(onConfirm, question=`힌트를 보면 시간이 ${HINT_COST_SECONDS}초 줄어듭니다. 그래도 보시겠습니까?`){
  if(document.querySelector('.hint-confirm'))return;
  const prompt=document.createElement('dialog');
  prompt.className='hint-confirm';
  prompt.setAttribute('role','alertdialog');
  prompt.setAttribute('aria-label','힌트 확인');
  prompt.setAttribute('aria-describedby','hintCostMessage');
  prompt.innerHTML=`
    <form method="dialog">
      <p id="hintCostMessage"></p>
      <div class="actions">
        <button value="cancel" autofocus>취소</button>
        <button value="confirm" class="primary">확인</button>
      </div>
    </form>`;
  prompt.querySelector('#hintCostMessage').textContent=question;
  prompt.addEventListener('close',()=>{
    const confirmed=prompt.returnValue==='confirm';
    prompt.remove();
    if(confirmed)onConfirm();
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

// 한 번 시작한 도전에는 종료 시각이 하나다. 방 이동과 새로고침 뒤에도 저장된 시각을 읽는다.
function setupSchoolTimer(roomKind, onExpire) {
  const readTimer = () => schoolEscapeTimer(readSchoolBook(SCHOOL_STORY_KEY));
  const initial = readTimer();
  const attempt = initial?.startedAt;
  let deadline = initial?.deadline ?? 0;
  let stopped = initial?.stopped === true;
  let remaining = Math.max(0, deadline - Date.now());
  if (stopped && Number.isFinite(initial.remaining)) remaining = initial.remaining;
  let expired = false;
  let replaced = false;

  const badge = document.createElement('span');
  badge.className = 'room-timer';
  badge.setAttribute('aria-label', '남은 시간');
  badge.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6V12L16 14"/></svg><span id="roomTime"></span>';
  document.querySelector('.room-head > nav').append(badge);
  const label = badge.querySelector('#roomTime');

  function render() {
    const seconds = Math.ceil(remaining / 1000);
    label.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    badge.dataset.expired = String(expired);
    badge.classList.toggle('running-low', !stopped && seconds > 0 && seconds <= 10);
  }

  function check(reason) {
    if (replaced) return true;
    const saved = readTimer();
    if (!saved || saved.startedAt !== attempt) {
      replaced = true;
      location.reload();
      return true;
    }
    deadline = saved.deadline;
    stopped = saved.stopped === true;
    remaining = stopped ? (saved.remaining ?? remaining) : Math.max(0, deadline - Date.now());
    const justExpired = !stopped && !expired && remaining === 0;
    if (justExpired) expired = true;
    render();
    if (justExpired) {
      document.querySelector('.hint-confirm[open]')?.close('cancel');
      onExpire(reason);
    }
    return expired;
  }

  // 다른 탭에서 이미 차감하거나 새 도전을 시작했으면 그 기록을 덮어쓰지 않는다.
  // 마지막 방은 퍼즐 정답과 멈춘 시간을 같은 저장 작업에 기록한다.
  function commit(nextDeadline, stop, complete) {
    const book = readSchoolBook(SCHOOL_STORY_KEY);
    const saved = schoolEscapeTimer(book);
    if (!saved || saved.startedAt !== attempt || saved.stopped || saved.deadline !== deadline) return false;
    const left = Math.max(0, nextDeadline - Date.now());
    // 스위치 힌트는 새 칸과 시간을 함께 저장한다. 켤 시간이 없으면 둘 다 건드리지 않는다.
    if ((stop || complete) && left === 0) { check(); return false; }
    book.escapeTimer = {...saved, deadline:nextDeadline, remaining:left, stopped:stop, expired:false};
    if (complete?.(book) === false) return false;
    if (!writeSchoolBook(SCHOOL_STORY_KEY, book)) return false;
    deadline = nextDeadline;
    remaining = left;
    stopped = stop;
    return true;
  }

  function spend(seconds, kind, update, finish=false) {
    if (check() || stopped || !commit(deadline - seconds * 1000, finish, update)) return false;
    globalThis.SchoolRecords?.event(readSchoolBook(SCHOOL_STORY_KEY), roomKind, kind);
    return !check(kind);
  }

  let tick = setInterval(check, 200);
  document.addEventListener('visibilitychange', () => check());
  window.addEventListener('pagehide', () => clearInterval(tick));
  window.addEventListener('pageshow', () => {
    clearInterval(tick);
    tick = setInterval(check, 200);
    check();
  });
  render();
  queueMicrotask(check);
  return {
    get expired() { return replaced || expired || (!stopped && Date.now() >= deadline); },
    get canAffordHint() { return !stopped && !replaced && deadline - Date.now() > HINT_COST_SECONDS * 1000; },
    check,
    spendHint: (update, finish=false) => spend(HINT_COST_SECONDS, 'hint', update, finish),
    spendRailMiss: () => spend(RAIL_MISS_SECONDS, 'wrong'),
    stop(complete) {
      if (check() || stopped || !commit(deadline, true, complete)) return false;
      render();
      return true;
    }
  };
}
