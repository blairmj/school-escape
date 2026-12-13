'use strict';

// 첫 교실에서 번호 참여와 개인 플레이를 나눈다. 같은 학생이 돌아오면 저장된 도전을 이어 간다.
function seatEntry(){
  const form=document.createElement('form');
  form.className='seat-entry';
  form.innerHTML='<label for="seatNumber">출석번호</label>'+
    '<div class="seat-start-row"><input id="seatNumber" name="seat" type="text" inputmode="numeric" pattern="[0-9]{1,2}" required autocomplete="off" placeholder="예: 12" aria-describedby="seatNotice">'+
    '<button type="submit" class="primary">게임 시작</button></div>'+
    '<p id="seatNotice">입력한 번호와 게임 기록은 선생님의 수업 기록에 저장돼요.</p>'+
    '<p id="seatError" role="alert" hidden></p>'+
    '<button type="button" id="startSolo" aria-describedby="soloNotice">번호 입력 없이 플레이하기</button>'+
    '<p id="soloNotice">번호 없이 플레이하면 진행 상황은 이 브라우저에만 저장돼요.</p>';
  form.noValidate=true;
  content.append(form);
  const seat=form.elements.namedItem('seat'),submit=form.querySelector('[type=submit]'),solo=byId('startSolo'),error=byId('seatError');
  if(matchMedia('(pointer:fine)').matches)seat.focus({preventScroll:true});
  function clearError(){seat.removeAttribute('aria-invalid');seat.setAttribute('aria-describedby','seatNotice');error.hidden=true}
  seat.addEventListener('input',clearError);
  solo.onclick=()=>{
    submit.disabled=solo.disabled=true;
    const entry=new URL('./?solo=1&enter=1',location.href);
    if(SchoolRecords.sharedKey)entry.searchParams.set('puzzle',SchoolRecords.sharedKey);
    location.replace(entry.href);
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    if(submit.disabled)return;
    clearError();
    const text=seat.value.trim(),number=Number(text);
    if(!/^[0-9]{1,2}$/.test(text)||number<1){
      error.textContent='출석번호를 1부터 99까지 입력해 주세요.';error.hidden=false;
      seat.setAttribute('aria-invalid','true');seat.setAttribute('aria-describedby','seatError seatNotice');seat.focus();return;
    }
    submit.disabled=solo.disabled=true;seat.readOnly=true;submit.textContent='시작하는 중…';
    try{
      await SchoolRecords.join(location.hash.slice(1)||null,number);
      location.replace('./?lesson=1&enter=1');
    }catch(problem){
      error.textContent=problem.message;error.hidden=false;submit.disabled=solo.disabled=false;seat.readOnly=false;submit.textContent='게임 시작';
    }
  };
}

async function enterSchool({restart,freshEntry=false,retryAttempt=null}, showGuide) {
  const saved=readSchoolBook(SCHOOL_STORY_KEY);
  const initial=schoolEntryProgress(saved);
  const retryRoom=initial.status==='expired'&&!restart
    ? RECOVERY_ROOMS.find(room=>room.kind===saved.surveyTimeoutRoom)??initial.room : null;
  const offerResume = initial.status === 'active' && freshEntry && !restart && retryAttempt===null;
  if (initial.status === 'active' && !restart && !offerResume) return;
  const directRetry=retryRoom&&String(initial.startedAt)===retryAttempt;
  const choice=directRetry?'retry':await showGuide(offerResume,retryRoom);
  if(offerResume&&choice==='resume')return;

  async function enter() {
    const previous = readSchoolBook(SCHOOL_STORY_KEY);
    const entry = schoolEntryProgress(previous);
    if(choice==='retry'&&(entry.status!=='expired'||entry.startedAt!==initial.startedAt))return;
    // Another tab may have started a game while this student was reading.
    if (entry.status === 'active' && ((!restart&&!offerResume) || entry.startedAt !== initial.startedAt)) return;

    const plan = fixedSchoolRoute();
    const enrollment = SchoolRecords.lesson ? await SchoolRecords.reserve(plan.stops,SCHOOL_ESCAPE_DURATION) : null;
    const storageError = '게임을 저장할 수 없어요. 브라우저에서 저장 공간을 허용한 뒤 다시 열어 주세요.';
    if (entry.status === 'complete' || entry.status === 'expired') {
      if (entry.status === 'expired' && !previous.surveyTimeoutRoom) {
        previous.surveyTimeoutRoom = entry.room.kind;
        SchoolRecords.event(previous, entry.room.kind, 'timeout');
      }
      if (!writeSchoolBook(SCHOOL_PREVIOUS_KEY, previous)) throw Error(storageError);
    }
    if (!beginSchoolAttempt(plan, enrollment, choice==='retry'?retryRoom:null)) throw Error(storageError);
    if (enrollment) SchoolRecords.started();
  }
  // Only claim the lock when the student is ready to play.
  if (navigator.locks) await navigator.locks.request(SCHOOL_STORY_KEY, enter);
  else await enter();
}
