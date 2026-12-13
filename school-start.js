'use strict';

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
