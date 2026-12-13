'use strict';

const roomKind=document.body.dataset.room;
const params=new URLSearchParams(location.search);
const bookKey=SCHOOL_STORY_KEY;
const book=()=>readSchoolBook(bookKey);
const stage=RECOVERY_ROOMS.findIndex(item=>item.kind===roomKind);
const testJump=SchoolRecords.roomTest&&(
  (!params.has('school')&&!params.has('retry')&&!params.has('restart'))||!schoolEscapeTimer(book())
);
// A room's physical clues must be built from the question selected for this run.
const testReady=!testJump||selectTestRoom(RECOVERY_ROOMS[stage]);
const initialBook=book();
function pickFor(progress){
  const picks=progress.roomPicks;
  if(roomKind==='lobby'&&SchoolRecords.sharedKey)return SchoolQuestions.sharedRoom('lobby',SchoolRecords.sharedKey);
  if(roomKind==='lobby'&&!picks?.lobby&&picks?.computer){
    return SchoolQuestions.drawRoom('lobby',null,SchoolQuestions.randomFrom(picks.computer.detail));
  }
  return picks?.[roomKind];
}
let roomPick=pickFor(initialBook);
schoolQuestion=SchoolQuestions.forRoom(roomKind,roomPick,initialBook.questionSet);
const room=schoolRoomDefinition(roomKind);
const puzzle=SCHOOL_PUZZLES[roomKind];
const byId=id=>document.getElementById(id),dialog=byId('inspect'),content=byId('panelBody');
const roomHead=document.querySelector('.room-head'),movement=document.querySelector('.movement');
const panelTop=dialog.querySelector('.panel-top');

function newRun(){
  const state={revision:puzzle.revision,found:[],entry:[],solved:false};
  if(puzzle.control==='shelf'){
    const random=roomPick?SchoolQuestions.randomFrom(roomPick.detail):Math.random;
    state.shelf=makeLibraryShelf(random);
  }else if(puzzle.control==='device')state.device=CT.fresh(room.kind);
  else state.picked=0;
  return state;
}
let run,world,countdown,attempt,reviewJump,opening=false,finished=false;
function restoreRun(saved,outdated){
  run=newRun();
  if(!saved)return;
  if(!outdated||puzzle.control==='shelf'||puzzle.control==='pin'){
    run.found=Array.isArray(saved.found)?saved.found.filter(id=>room.clues.some(clue=>clue.id===id)&&!(outdated&&id==='loanSlip')):[];
    // 예전에 봉투를 주운 기록도 쪽지를 이미 펼쳐 본 것으로 이어 간다.
    const hadEnvelope=saved.envelopePicked===true||(Array.isArray(saved.found)&&saved.found.includes('resetOrder'));
    if(room.kind==='classroom'&&hadEnvelope&&!run.found.includes('powerNote')){
      run.found.push('powerNote');
    }
  }
  if(!outdated){
    if(puzzle.control==='pin'&&Number.isInteger(saved.picked)&&saved.picked>=0&&saved.picked<=schoolQuestion.pickup.length)run.picked=saved.picked;
    if(puzzle.control==='device')run.device=CT.restore(room.kind,saved.device,run.device);
    if(Array.isArray(saved.entry)){
      if(puzzle.control==='shelf'){
        if(validLibraryShelf(saved.shelf)){
          run.shelf=saved.shelf;
          for(const slot of saved.entry.slice(0,SHELF_LIMIT)){
            if(!canOpenLibraryBook(run.shelf,run.entry,slot))break;
            run.entry.push(slot);
          }
        }
      }
      else if(puzzle.control==='pin'&&saved.entry.length<puzzle.answer.length&&saved.entry.every(value=>puzzle.keys.includes(value)))run.entry=saved.entry.slice();
    }
  }
  run.solved=saved.solved===true;
  if(run.solved&&puzzle.control==='pin')run.entry=puzzle.answer.slice();
}

function logPlay(kind,detail=''){
  if(SchoolRecords.lesson)SchoolRecords.event(book(),room.kind,kind,detail);
}
function questionFields(){
  return roomPick?{roomPick}:{questionSet:schoolQuestion.id};
}
function recordRestoration(next){
  next.room=room.n;
  next.visits[room.n]={...next.visits[room.n],restoration:run,...questionFields()};
}

function save(){
  const next=book();
  if(schoolEscapeTimer(next)?.startedAt!==attempt||
    next.visits[room.n]?.restoration?.solved&&!run.solved)return false;
  recordRestoration(next);
  return writeSchoolBook(bookKey,next);
}

function modal(title,html,panel='clue'){
  if(opening||finished)return;
  world?.leaveWorkbench?.();
  world?.clearKeys();dialog.dataset.panel=panel;
  byId('panelTitle').textContent=title;content.innerHTML=html;
  if(byId('deviceInstructions'))dialog.setAttribute('aria-describedby','deviceInstructions');
  else dialog.removeAttribute('aria-describedby');
  if(!dialog.open)dialog.showModal();
  content.scrollTop=0;
}
function close(){
  dialog.close();
  if(reviewJump&&dialog.contains(reviewJump)){
    reviewJump.open=false;
    roomHead.querySelector('.room-location').append(reviewJump);
  }
  byId('roomView').focus({preventScroll:true});
}
function placeJumpInTimeout(){
  if(!reviewJump)return;
  reviewJump.open=false;
  panelTop.prepend(reviewJump);
}
function action(host,label,fn,primary=false){
  const button=document.createElement('button');
  button.type='button';button.textContent=label;button.onclick=fn;
  if(primary)button.className='primary';
  host.append(button);return button;
}
function actions(){const host=document.createElement('div');host.className='actions';content.append(host);return host}
function deviceEntry(){
  if(puzzle.control==='device')return run.device;
  return run.shelf?run.shelf.map((number,slot)=>run.entry.includes(slot)?number:null):run.entry;
}
// 정답을 저장한 뒤의 목적지를 사용해야 이어 하기도 문 밖 풍경과 실제 도착지가 같다.
function prepareExit(){
  if(room.kind!=='lobby')room.exitDestination=schoolRoomToPlay(book());
}
function resetWorld(){
  if(run.solved)prepareExit();
  world.reset(run.solved,deviceEntry());
  if(puzzle.control==='pin')world.setBalls(run.picked);
  if(room.kind==='classroom')world.setEnvelopePicked(run.found.includes('powerNote'));
}

function openSurvey(){
  if(SchoolRecords.canSurvey(book()))location.assign(playLink('survey.html'));
}

function showFinish(){
  byId('escape').hidden=true;
  roomHead.inert=false;roomHead.querySelector(':scope > nav').hidden=true;
  byId('spots').hidden=true;movement.hidden=true;
  byId('roomView').setAttribute('aria-label','학교 현관');
  const panel=document.createElement('section');
  panel.className='finale-status finale-complete';panel.setAttribute('aria-labelledby','finishTitle');
  byId('musicGame').append(panel);
  panel.innerHTML='<h1 id="finishTitle" tabindex="-1"></h1><p></p>';
  panel.querySelector('h1').textContent='하교 완료!';
  const progress=book(),allSolved=RECOVERY_ROOMS.every(item=>roomRestored(progress,item));
  const message=allSolved?'여섯 개의 방을 탈출하고 로비 정문을 열었어요!':'로비 정문을 열었어요!';
  panel.querySelector('p').textContent=message+' 남은 시간 '+byId('roomTime').textContent;
  LobbyGame.celebrate();
  const buttons=document.createElement('div');buttons.className='survey-actions';panel.append(buttons);
  const hasSurvey=SchoolRecords.canSurvey(progress);
  if(hasSurvey)action(buttons,'학생 설문',openSurvey,true);
  action(buttons,'처음부터',restartSchool,!hasSurvey);
  panel.querySelector('h1').focus({preventScroll:true});
}

function showExit(){
  if(finished||countdown.check())return;
  finished=true;
  const notice=byId('escape');
  movement.hidden=true;
  notice.hidden=false;
  if(room.kind==='lobby'){
    showFinish();return;
  }
  const destination=room.exitDestination;
  notice.textContent=destination.place+'로 이동합니다.';
  setTimeout(()=>{
    if(countdown.check())return;
    location.replace(recoveryRoomLink(destination));
  },1550);
}
function solve(revealMs=0,finishTimer=record=>countdown.stop(record)){
  if(run.solved||opening||!countdown||countdown.check())return false;
  const destination=schoolRoomToPlay(book());
  if(destination.kind!==room.kind){
    location.replace(recoveryRoomLink(destination));
    return false;
  }
  run.solved=true;
  const saved=room.kind==='lobby'?finishTimer(recordRestoration):save();
  if(!saved){run.solved=false;return false}
  prepareExit();
  logPlay('solve');
  opening=true;
  byId('spots').inert=true;roomHead.inert=true;
  function openDoor(){
    if(countdown.check())return;
    close();
    movement.hidden=true;
    world.facingDoor(showExit);
  }
  if(typeof revealMs==='function'){
    world.clearKeys();revealMs(openDoor);
  }else if(revealMs){
    content.querySelectorAll('button').forEach(button=>{button.disabled=true});
    setTimeout(openDoor,revealMs);
  }
  else openDoor();
  return true;
}
function collectClue(id){
  if(!run.found.includes(id)){run.found.push(id);save();logPlay('clue',id)}
}

function inspectClue(id,command){
  const clue=room.clues.find(item=>item.id===id);
  if(!clue)return;
  if(room.kind==='lobby'){LobbyGame.inspectSign(id);return}
  if(id==='powerNote'){
    if(run.found.includes(id)){
      modal('봉투 속 점검 쪽지','<article class="inspection-slip"><p>'+CT.clues[id][1]+'</p><p>'+CT.clues[id][2]+'</p></article>','desk-note');
      return;
    }
    modal('책상 위 봉투','<div class="folded-envelope" aria-hidden="true"><i></i></div>','desk-envelope');
    action(actions(),'봉투 열어 보기',()=>{
      if(countdown.check())return;
      collectClue(id);world.setEnvelopePicked(true);inspectClue(id);
    },true);
    return;
  }
  if(id==='paper'){MusicClock.showPaper();return}
  const needsPickup=id==='printSamples'||id==='ballOrder';
  if(!needsPickup)collectClue(id);
  if(id==='clock'){MusicClock.showClock(command==='overlay'&&run.device.overlay&&run.found.includes('paper')?0:null);return}
  if(clue.lines){
    modal(clue.lines.join(' '),'','library-note');
    return;
  }
  if(CT.clues[id]){
    modal(clue.name,'<div class="ct-clue" id="clueDetail"></div>',id==='railNote'?'rail-note':'ct-clue');
    CTDeviceUI.clue(id,byId('clueDetail'));
  }else modal(clue.name,'<div class="school-clue">'+schoolClueSvg(id)+'</div>');
  if(needsPickup&&!run.found.includes(id)){
    action(actions(),clue.name+' 얻기',()=>{
      if(countdown.check())return;
      collectClue(id);close();
    },true);
  }
}
function deviceInstructions(text=puzzle.instructions){
  return text?'<p class="object-note" id="deviceInstructions">'+text+'</p>':'';
}

function devicePanel(){
  modal(puzzle.title,deviceInstructions()+'<div id="deviceSurface"></div>','ct-device');
  const host=byId('deviceSurface');
  CTDeviceUI.open(room.kind,run.device,host,{
    save,solve,record:logPlay,hasSample:run.found.includes('printSamples'),hasNote:run.found.includes('powerNote'),
    active:()=>dialog.open&&!countdown.check(),
    update:()=>world.setDigits(deviceEntry())
  });
}
function inspectLock(){
  if(run.solved||!countdown||countdown.check())return;
  if(room.kind==='lobby'){LobbyGame.panel();return}
  if(room.kind==='music'){MusicClock.dial();return}
  if(room.kind==='science'){
    world.openWorkbench({mount(host,rig){
      CTDeviceUI.open('science',run.device,host,{rig,save,solve,record:logPlay,
        hasRailLog:run.found.includes('railNote'),spendRailMiss:()=>countdown.spendRailMiss(),
        active:()=>!byId('railWorkbench').hidden&&!countdown.check(),update:()=>world.setDigits(run.device)});
      if(run.found.includes('railNote'))appendRoomTextHint(host,countdown,puzzle.hint);
    }});
    return;
  }
  if(puzzle.control==='device')devicePanel();
  else if(puzzle.control==='pin')sportsPinPanel();
  else shelfPanel();
  if(!run.solved)appendRoomTextHint(content,countdown,puzzle.hint);
}

function showGameGuide(onStart,offerResume=false,retryRoom=null,askSeat=false){
  const entering=!!onStart||askSeat;
  const running=!entering&&schoolEscapeTimer(book());
  const minutes=(running?SchoolRecords.attemptLimit(running):SCHOOL_ESCAPE_DURATION)/60_000;
  const timeLabel=offerResume?'새 게임 시간':entering?'게임 시작부터':'제한 시간';
  modal('학교 탈출',`
    <dl id="guideTime">
      <div><dt>${timeLabel}</dt><dd>${minutes}분</dd></div>
      <div><dt>힌트 한 번</dt><dd>−${HINT_COST_SECONDS}초</dd></div>
    </dl>
    <p id="guideStory"><strong>하교 종이 울렸는데 문이 잠겼어요.</strong> 여섯 개의 방을 탈출하고 로비에서 문을 열고 나가요.</p>
    <p id="guideFirstMove">먼저 <strong>문 옆의 출입 패드</strong>를 눌러 문제를 보세요.</p>
    <div id="guideControls">
      <span class="sr-only">화면 아래 이동 버튼을 사용해요. </span>
      <span><kbd aria-hidden="true">‹</kbd><kbd aria-hidden="true">›</kbd><span class="sr-only">왼쪽·오른쪽 버튼으로 </span>방향 돌리기</span>
      <span><kbd aria-hidden="true">↑</kbd><kbd aria-hidden="true">↓</kbd><span class="sr-only">위·아래 버튼으로 </span>앞뒤로 걷기</span>
    </div>
    ${retryRoom?'<p class="guide-status">'+retryRoom.place+'에서 시간이 끝났어요. 다시 도전하면 그곳에서 시작해요.</p>':''}
    ${offerResume?'<p class="guide-status">풀던 게임이 있어요. 남은 시간으로 이어서 풀거나 처음부터 다시 시작할 수 있어요.</p>':''}
  `,entering?'welcome':'game-guide');
  dialog.setAttribute('aria-describedby','guideStory guideFirstMove guideControls guideTime');
  if(askSeat){seatEntry();return}
  const buttons=actions();
  const startLabel=SchoolRecords.sharedKey?'같은 문제로 다시 시작':'새 문제로 시작';
  function choose(choice){
    buttons.querySelectorAll('button').forEach(b=>b.disabled=true);
    onStart(choice);
  }
  const button=action(buttons,retryRoom?'다시 도전':offerResume?startLabel:onStart?'게임 시작':'교실로 돌아가기',()=>{
    if(!onStart){close();return}
    button.textContent='시작하는 중…';choose(retryRoom?'retry':'new');
  },true);
  if(offerResume)action(buttons,'이어서 풀기',()=>choose('resume'));
  if(retryRoom)action(buttons,'처음부터 시작',()=>choose('new'));
  button.focus({preventScroll:true});
}

function directory(){
  modal('학교 안내도','','map');
  renderSchoolMap(content,{position:room.kind});
  const menu=document.createElement('nav');
  menu.className='lesson-access';menu.setAttribute('aria-label','게임과 수업');
  function link(label,href){
    const a=document.createElement('a');a.href=href;a.textContent=label;menu.append(a);
  }
  if(SchoolRecords.lesson){
    const student=SchoolRecords.context();
    const name=document.createElement('span');name.textContent='출석번호 '+student.seat+'번';menu.append(name);
  }
  link('교사용 대시보드','teacher.html');
  if(SchoolRecords.canSurvey(readSchoolBook(SCHOOL_PREVIOUS_KEY))){
    link('지난 게임 설문',playLink('survey.html?previous=1'));
  }
  content.append(menu);
  const buttons=actions();
  action(buttons,'게임 안내 다시 보기',()=>showGameGuide());
  action(buttons,'처음부터 다시 시작',()=>{
    if(window.confirm('우리 반 교실에서 다시 시작할까요? 지금 풀던 게임의 진행은 지워져요.'))restartSchool();
  });
}
function beginTimer(){
  attempt=schoolEscapeTimer(book())?.startedAt;
  countdown=setupSchoolTimer(room.kind,reason=>{
    logPlay('timeout');
    world.leaveWorkbench?.();
    world.clearKeys();opening=false;roomHead.inert=true;
    byId('escape').hidden=true;
    placeJumpInTimeout();
    showSchoolTimeout(dialog,()=>location.replace(schoolRetryLink(attempt)),reason==='wrong'?'구슬이 도착한 순서가 관찰 일지와 달라 '+RAIL_MISS_SECONDS+'초가 줄었어요.':undefined);
    const progress=book();
    if(!progress.surveyTimeoutRoom&&schoolEscapeTimer(progress)?.startedAt===attempt){
      progress.surveyTimeoutRoom=room.kind;
      writeSchoolBook(bookKey,progress);
    }
    if(SchoolRecords.canSurvey(progress))action(content.querySelector('.actions'),'학생 설문',openSurvey);
  });
  const canPlay=!countdown.check();
  if(canPlay&&!run.solved)logPlay('enter');
  return canPlay;
}
function mandatoryDialog(){return ['timeout','welcome','error'].includes(dialog.dataset.panel)}

async function loadRoomWorld(){
  if(world)return;
  world=await createSchoolWorld({
    room,buildRoom:buildSchoolRoom,
    onReadyToMove:()=>!!countdown&&!dialog.open&&!opening&&!finished&&!countdown.expired,
    onFloorVisit:n=>LobbyGame.visit(n),
    onFloorMiss:reason=>LobbyGame.miss(reason),
    onInspect:(id,command)=>{
      if(!countdown||countdown.check())return;
      if(room.kind==='lobby'&&command==='step'){LobbyGame.visit(Number(id.slice(4)));return}
      if(id===(room.lock?.id??'lock'))inspectLock();
      else if(id==='ballLine')ballShelfPanel();
      else if(id==='doorGuide')modal(puzzle.doorTitle??(room.place+' 탈출'),deviceInstructions(),'door-question');
      else inspectClue(id,command);
    }
  });
}

async function start(){
  reviewJump=setupRoomNavigation(room.n);
  dialog.addEventListener('cancel',event=>{if(mandatoryDialog())event.preventDefault()});
  if(!testReady){
    modal('게임을 시작하지 못했어요.','브라우저에서 진행 상황을 저장할 수 있는지 확인해 주세요.','error');
    action(actions(),'다시 열기',()=>location.reload(),true);return;
  }
  if(testJump)history.replaceState(null,'',recoveryRoomLink(room));
  if(!SchoolRecords.roomTest&&!SchoolRecords.solo&&!(SchoolRecords.lesson&&SchoolRecords.storyKey)){
    if(room.kind!=='classroom'){
      const entry=new URL('./',location.href);
      if(params.has('puzzle'))entry.searchParams.set('puzzle',params.get('puzzle'));
      location.replace(entry);return;
    }
    showGameGuide(null,false,null,true);
    await loadRoomWorld();restoreRun(null,true);resetWorld();return;
  }
  if(room.kind==='classroom'&&!testJump){
    try{
      const freshEntry=!params.has('school')&&performance.getEntriesByType('navigation')[0]?.type==='navigate';
      await enterSchool({restart:params.get('restart')==='1',freshEntry,retryAttempt:params.get('retry')},async (offerResume,retryRoom)=>{
        // Both start buttons follow the same guide and start the timer after the room is ready.
        if(params.get('enter')==='1'){
          await loadRoomWorld();
          return offerResume?'resume':retryRoom?'retry':'new';
        }
        const choice=new Promise(resolve=>showGameGuide(resolve,offerResume,retryRoom));
        await loadRoomWorld();
        restoreRun(null,true);resetWorld();
        return choice;
      });
      if(dialog.open)close();
    }catch(error){
      modal('게임을 시작하지 못했어요.','','error');
      const reason=document.createElement('p');reason.textContent=error.message;content.append(reason);
      action(actions(),'다시 열기',()=>location.reload(),true).focus();
      return;
    }
    if(params.has('restart')||params.has('retry')||params.has('enter')){
      const address=new URL(location.href);
      address.searchParams.delete('restart');
      address.searchParams.delete('retry');
      address.searchParams.delete('enter');
      history.replaceState(history.state,'',address.href);
    }
  }
  const progress=book();
  let updated=false;
  roomPick=pickFor(progress);
  schoolQuestion=SchoolQuestions.forRoom(room.kind,roomPick,progress.questionSet);
  const {status,room:destination,plan}=schoolEntryProgress(progress);
  if(status==='new'||(status==='expired'&&!SchoolRecords.roomTest)){location.replace(schoolStartLink());return}
  if(destination.kind!==room.kind){
    location.replace(recoveryRoomLink(destination));return;
  }
  if(plan.path[plan.step]!==room.kind){
    if(SchoolRecords.roomTest&&roomRestored(progress,room)){
      progress.visits[room.n]=freshRoomVisit(progress.visits[room.n]);
    }
    progress.route={...plan,step:stage};
    progress.room=room.n;
    updated=true;
  }
  const visit=progress.visits[room.n],saved=visit?.restoration;
  const outdated=saved?.revision!==puzzle.revision;
  restoreRun(saved,outdated);
  if(outdated&&!run.solved){
    progress.visits[room.n]={...visit,restoration:run,...questionFields()};
    updated=true;
  }
  if(updated)writeSchoolBook(bookKey,progress);
  byId('dismiss').onclick=close;
  byId('map').onclick=directory;
  // A touch released in the room can open this dialog before the browser sends its click.
  let pressStartedInDialog=false;
  document.addEventListener('pointerdown',event=>{
    if(event.isPrimary)pressStartedInDialog=dialog.contains(event.target);
  },true);
  dialog.addEventListener('click',event=>{
    if(event.detail>0&&!pressStartedInDialog){
      event.preventDefault();event.stopImmediatePropagation();
    }
  },true);
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog||mandatoryDialog())return;
    const r=dialog.getBoundingClientRect();
    if(event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom)return;
    const command=['shelf','ball-shelf'].includes(dialog.dataset.panel)&&world.commandAt?.(event.clientX,event.clientY);
    if(command){
      content.querySelector('[data-command="'+command+'"]')?.click();
      return;
    }
    close();
  });
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
  try{
    await loadRoomWorld();
    resetWorld();
    if(!beginTimer())return;
    if(room.kind==='lobby'&&!run.solved)LobbyGame.start();
    if(run.solved)showExit();
    else if(room.kind==='classroom'){
      const current=book();
      if(!current.startGuideSeen){
        // Students already in their first classroom when the guide was introduced.
        current.startGuideSeen=true;writeSchoolBook(bookKey,current);
        showGameGuide();
      }
    }
  }catch(error){
    console.error(error);
    modal('교실을 열지 못했어요.','','error');
    action(actions(),'다시 열기',()=>location.reload(),true).focus();
  }
}
start();
