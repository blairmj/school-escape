'use strict';

const roomKind=document.body.dataset.room;
const params=new URLSearchParams(location.search);
// 학생이 어느 교실 주소로 들어와도 같은 도전을 이어 간다. 교사용 미리보기만 별도로 연다.
const story=params.get('review')!=='1';
const bookKey=story?SCHOOL_STORY_KEY:SCHOOL_REVIEW_KEY;
const book=()=>readSchoolBook(bookKey);
const stage=RECOVERY_ROOMS.findIndex(item=>item.kind===roomKind);
const initialBook=book();
const previousVisit=initialBook.visits[RECOVERY_ROOMS[stage].n];
const savedPick=previousVisit?.roomPick;
const tab=history.state;
const oldLobbyClear=roomKind==='lobby'&&previousVisit?.restoration?.solved&&
  previousVisit.restoration.revision!==SCHOOL_PUZZLES.lobby.revision;
const resumePreview=!story&&!oldLobbyClear&&tab?.previewRoom===roomKind&&(savedPick
  ? tab.roomPick?.variant===savedPick.variant&&tab.roomPick?.detail===savedPick.detail
  : Number.isInteger(previousVisit?.questionSet)&&tab.questionSet===previousVisit.questionSet);
function pickFor(progress){
  const picks=progress.roomPicks;
  if(roomKind==='lobby'&&SchoolRecords.sharedKey)return SchoolQuestions.sharedRoom('lobby',SchoolRecords.sharedKey);
  if(roomKind==='lobby'&&!picks?.lobby&&picks?.computer){
    return SchoolQuestions.drawRoom('lobby',null,SchoolQuestions.randomFrom(picks.computer.detail));
  }
  return picks?.[roomKind];
}
let roomPick=pickFor(initialBook);
if(story)schoolQuestion=SchoolQuestions.forRoom(roomKind,roomPick,initialBook.questionSet);
else{
  const previous=previousVisit?SchoolQuestions.forRoom(roomKind,savedPick,previousVisit.questionSet):null;
  if(resumePreview&&!(roomKind==='lobby'&&SchoolRecords.sharedKey))roomPick=savedPick;
  else if(SchoolRecords.sharedKey)roomPick=SchoolQuestions.sharedRoom(roomKind,SchoolRecords.sharedKey);
  else roomPick=SchoolQuestions.drawRoom(roomKind,previous);
  schoolQuestion=SchoolQuestions.forRoom(roomKind,roomPick,previousVisit?.questionSet);
  if(!resumePreview||roomPick?.variant!==savedPick?.variant)history.replaceState({previewRoom:roomKind,roomPick},'');
}
const room=schoolRoomDefinition(roomKind);
const puzzle=SCHOOL_PUZZLES[roomKind];
const byId=id=>document.getElementById(id),dialog=byId('inspect'),content=byId('panelBody');
const roomHead=document.querySelector('.room-head'),movement=document.querySelector('.movement');
const panelTop=dialog.querySelector('.panel-top');

function newRun(){
  if(puzzle.control==='shelf'){
    const random=roomPick?SchoolQuestions.randomFrom(roomPick.detail):Math.random;
    return {revision:puzzle.revision,found:[],entry:[],shelf:makeLibraryShelf(random),solved:false};
  }
  if(puzzle.control==='device')return {revision:puzzle.revision,found:[],entry:[],device:CT.fresh(room.kind),solved:false};
  return {revision:puzzle.revision,found:[],entry:[],picked:0,solved:false};
}
let run,world,countdown,attempt,reviewJump,opening=false,finished=false;
function restoreRun(saved,outdated){
  run=newRun();
  if(saved&&(!outdated||puzzle.control==='shelf'||puzzle.control==='pin')){
    run.found=Array.isArray(saved.found)?saved.found.filter(id=>room.clues.some(clue=>clue.id===id)&&!(outdated&&id==='loanSlip')):[];
    // 예전 저장본에서 봉투만 주웠던 학생도 단서함에서 바로 쪽지를 읽을 수 있다.
    const hadEnvelope=saved.envelopePicked===true||(Array.isArray(saved.found)&&saved.found.includes('resetOrder'));
    if(room.kind==='classroom'&&hadEnvelope&&!run.found.includes('powerNote')){
      run.found.push('powerNote');
    }
  }
  if(saved&&!outdated){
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
  run.solved=saved?.solved===true&&(!outdated||story);
  if(run.solved&&puzzle.control==='pin')run.entry=puzzle.answer.slice();
}

function logPlay(kind,detail=''){
  if(story&&globalThis.SchoolRecords?.lesson)SchoolRecords.event(book(),room.kind,kind,detail);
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
  if(story&&(schoolEscapeTimer(next)?.startedAt!==attempt||
    next.visits[room.n]?.restoration?.solved&&!run.solved))return false;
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
function placeJumpInDialog(){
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
function correct(){return run.entry.length===puzzle.answer.length&&puzzle.answer.every((value,i)=>run.entry[i]===value)}
function deviceEntry(){
  if(puzzle.control==='device')return run.device;
  return run.shelf?run.shelf.map((number,slot)=>run.entry.includes(slot)?number:null):run.entry;
}
// 정답을 저장한 뒤의 목적지를 사용해야 이어 하기도 문 밖 풍경과 실제 도착지가 같다.
function prepareExit(){
  if(room.kind!=='lobby')room.exitDestination=story?schoolRoomToPlay(book()):RECOVERY_ROOMS[stage+1];
}
function resetWorld(){
  if(run.solved)prepareExit();
  world.reset(run.solved,deviceEntry());
  if(puzzle.control==='pin')world.setBalls(run.picked);
  if(room.kind==='classroom')world.setEnvelopePicked(run.found.includes('powerNote'));
}

function openSurvey(){
  location.assign(playLink('survey.html'));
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
  panel.querySelector('h1').textContent=story?'하교 완료!':'로비 미리보기 완료';
  const message=panel.querySelector('p');
  message.textContent=story?'여섯 개의 방을 탈출하고 로비 정문을 열었어요! 남은 시간 '+byId('roomTime').textContent:'마지막 스위치를 켜서 정문을 열었어요.';
  LobbyGame.celebrate();
  const buttons=document.createElement('div');buttons.className='survey-actions';panel.append(buttons);
  if(story){
    action(buttons,'학생 설문',openSurvey,true);
    action(buttons,'처음부터',restartSchool);
  }else{
    action(buttons,'우리 반 교실부터 시작',()=>location.assign(schoolStartLink()),true);
    action(buttons,'다시 풀기',()=>{
      history.replaceState(null,'');
      location.reload();
    });
  }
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
    const next=new URL(recoveryRoomLink(destination,story),location.href);
    // 미리보기에서도 문이 열린 뒤에는 다음 방으로 바로 이어진다. 직접 연 링크만 시작 안내를 띄운다.
    if(!story)next.searchParams.set('arrival','1');
    location.replace(next.href);
  },1550);
}
function solve(revealMs=0){
  if(run.solved||opening||!countdown||countdown.check())return;
  if(story){
    const destination=schoolRoomToPlay(book());
    if(destination.kind!==room.kind){
      location.replace(recoveryRoomLink(destination,true));
      return;
    }
  }
  run.solved=true;
  const saved=story&&room.kind!=='lobby'?save():countdown.stop(recordRestoration);
  if(!saved){run.solved=false;return}
  prepareExit();
  // A refresh during a review transfer should continue it. A new visit allows a replay.
  if(!story)history.replaceState({...history.state,clearedReviewRoom:room.kind},'');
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
}
function changed(){
  if(countdown.check())return;
  world.setDigits(run.entry);
  if(correct())solve();
  else save();
}

function collectClue(id){
  if(!run.found.includes(id)){run.found.push(id);save();logPlay('clue',id)}
  byId('bag').hidden=false;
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
    modal(clue.name,'<div class="ct-clue" id="clueDetail"></div>','ct-clue');
    CTDeviceUI.clue(id,byId('clueDetail'));
    if(id==='photoDesk')action(actions(),'문 옆 제어판으로 가기',()=>{close();world.inspectTarget('lock')},true);
  }else modal(clue.name,'<div class="school-clue">'+schoolClueSvg(id)+'</div>');
  if(needsPickup&&!run.found.includes(id)){
    action(actions(),clue.name+' 얻기',()=>{
      if(countdown.check())return;
      collectClue(id);close();
    },true);
  }
}
function inventory(){
  if(room.kind==='lobby'){LobbyGame.clues();return}
  modal('찾은 단서','<div class="collected-clues" id="collectedClues"></div>');
  for(const clue of room.clues.filter(clue=>run.found.includes(clue.id))){
    action(byId('collectedClues'),clue.id==='powerNote'?'봉투 속 점검 쪽지':clue.name,()=>{
      inspectClue(clue.id);
    });
  }
}

function deviceInstructions(text=puzzle.instructions){
  return text?'<p class="object-note" id="deviceInstructions">'+text+'</p>':'';
}

function shelfPanel(){
  modal(puzzle.title,deviceInstructions()+'<div class="shelf-ticket" id="shelfCount"></div>'+
    '<div class="shelf-row" id="shelfRow" role="group" tabindex="-1" aria-label="왼쪽부터 번호순으로 꽂힌 일곱 권"></div>'+
    '<p class="shelf-feedback" id="shelfFeedback" role="status"></p>','shelf');
  const feedback=byId('shelfFeedback'),row=byId('shelfRow');
  const buttons=SHELF_BINDINGS.map((color,slot)=>{
    const button=action(row,'',()=>{
      if(opening||run.solved||countdown.check()||!canOpenLibraryBook(run.shelf,run.entry,slot))return;
      if(!run.found.includes('loanSlip')){feedback.textContent='서가의 책 사이에 대출 쪽지가 있어요. 쪽지부터 찾아보세요.';return}
      run.entry.push(slot);
      logPlay('book',(slot+1)+':'+run.shelf[slot]);
      world.setDigits(deviceEntry());draw();
      if(run.shelf[slot]===schoolQuestion.loan){solve(850);return}
      if(run.entry.length===SHELF_LIMIT)logPlay('wrong');
      save();
      if(retry.hidden)row.focus({preventScroll:true});
      else retry.focus({preventScroll:true});
    });
    button.dataset.command='book-'+slot;
    button.style.setProperty('--binding',color);
    return button;
  });
  const retry=action(content,'다시 찾기',()=>{
    if(countdown.check()||run.solved||opening)return;
    if(!SchoolRecords.sharedKey)run.shelf=makeLibraryShelf();
    run.entry=[];
    world.setDigits(deviceEntry());save();draw();
    row.focus({preventScroll:true});
  });
  retry.className='shelf-retry';
  function draw(){
    const last=run.shelf[run.entry.at(-1)],found=last===schoolQuestion.loan;
    const remaining=SHELF_LIMIT-run.entry.length;
    byId('shelfCount').textContent='남은 기회 '+remaining+'회';
    for(const [slot,button] of buttons.entries()){
      const opened=run.entry.includes(slot);
      button.dataset.state=opened?'opened':'closed';
      button.textContent=opened?run.shelf[slot]:'';
      const description=opened?run.shelf[slot]+'번':'번호 가림';
      button.setAttribute('aria-label','왼쪽에서 '+(slot+1)+'번째 책, '+description);
      button.disabled=!canOpenLibraryBook(run.shelf,run.entry,slot);
    }
    retry.hidden=remaining>0||found;
    if(found)feedback.textContent=schoolQuestion.loan+'번 책을 찾았어요!';
    else if(last===undefined)feedback.textContent='';
    else if(!remaining)feedback.textContent=last+'번이에요. 세 권을 다 펼쳤어요. '+(SchoolRecords.sharedKey?'다시 찾기를 누르면 같은 서가에서 세 번 더 찾아볼 수 있어요.':'다시 찾기를 누르면 책이 번호순으로 새로 놓여요.');
    else feedback.textContent=last+'번 책을 펼쳤어요.';
  }
  draw();
}

function ballShelfPanel(){
  if(run.solved)return;
  collectClue('ballLine');
  world.setBalls(run.picked);
  const orderSlip=run.found.includes('ballOrder')
    ? '<p class="ball-order-slip"><strong>회수표</strong> '+schoolQuestion.pickup.join(' → ')+'</p>' : '';
  modal('공 선반','<p class="ball-task" id="ballTask" role="status"></p>'+
    orderSlip+
    '<div class="ball-slots" aria-hidden="true">'+BALLS.map((_,i)=>'<span>'+(i+1)+'</span>').join('')+'</div>'+
    '<div class="ball-lane" id="ballCurrent" role="group" aria-label="여섯 자리 공 선반"></div>'+
    '<p class="ball-feedback" id="entryFeedback" role="status"></p>','ball-shelf');
  const lane=byId('ballCurrent'),status=byId('ballTask'),feedback=byId('entryFeedback');
  lane.style.setProperty('--ball-slide-duration',BALL_SLIDE_MS+'ms');
  const controls=actions();
  let animating=false;
  const chips=BALLS.map((label,i)=>{
    const chip=action(lane,label,()=>pick(label));
    chip.className='shelf-ball';chip.dataset.command=label;
    chip.setAttribute('aria-label',label+' 공 빼기');
    chip.style.setProperty('--ball',BALL_COLORS[i]);return chip;
  });
  const replay=action(controls,'움직임 다시 보기',()=>animate(run.picked));
  const reset=action(controls,'공 다시 놓기',()=>{
    if(animating||countdown.check())return;
    lane.classList.remove('sliding');
    run.picked=0;run.entry=[];world.setBalls(0);world.setDigits(run.entry);save();draw(0);prompt();
  });
  function draw(count){
    const balls=ballRowAfter(count);
    chips.forEach((chip,i)=>{
      const pos=balls.indexOf(BALLS[i]);chip.hidden=pos<0;
      if(pos>=0)chip.style.left=((pos+.5)*100/BALLS.length)+'%';
      chip.disabled=animating||count===schoolQuestion.pickup.length;
    });
  }
  function prompt(){
    const n=run.picked;
    if(!n)status.textContent=puzzle.instructions;
    else if(animating)status.textContent=schoolQuestion.pickup[n-1]+' 공을 빼는 중이에요.';
    else status.textContent=schoolQuestion.pickup[n-1]+' 공을 뺐어요.';
    const complete=!animating&&n===schoolQuestion.pickup.length;
    feedback.classList.toggle('ball-next-step',complete);
    feedback.textContent=complete?'문 옆 번호판에 세 자리 비밀번호를 입력하세요.':'';
    replay.hidden=reset.hidden=!n;
    replay.disabled=reset.disabled=animating;
  }
  function animate(n){
    if(animating||!n||countdown.check())return;
    animating=true;lane.classList.remove('sliding');draw(n-1);prompt();
    world.setBalls(n,true);
    const removed=chips[BALLS.indexOf(schoolQuestion.pickup[n-1])];removed.classList.add('leaving');
    setTimeout(()=>{
      if(!lane.isConnected)return;
      removed.classList.remove('leaving');lane.classList.add('sliding');draw(n);
      setTimeout(()=>{if(!lane.isConnected)return;animating=false;draw(n);prompt()},BALL_SLIDE_MS);
    },BALL_REMOVE_MS);
  }
  function pick(label){
    if(animating||countdown.check()||run.solved)return;
    if(label!==schoolQuestion.pickup[run.picked]){logPlay('wrong');feedback.textContent='회수표에서 다음에 뺄 공을 확인해 보세요.';return}
    run.picked++;save();animate(run.picked);
  }
  draw(run.picked);prompt();
}

function sportsPinPanel(){
  modal(puzzle.title,deviceInstructions()+
    '<div class="pin-device"><output id="pinDisplay" aria-label="입력한 비밀번호"></output>'+
    '<div id="pinKeys" role="group" aria-label="숫자 키패드"></div></div>'+
    '<p class="ball-feedback" id="entryFeedback" role="status"></p>','sports-pin');
  const keys=byId('pinKeys'),feedback=byId('entryFeedback');
  function draw(){
    byId('pinDisplay').textContent=puzzle.answer.map((_,i)=>run.entry[i]??'–').join(' ');
    erase.disabled=!run.entry.length;
  }
  function press(key){
    if(opening||run.solved||countdown.check())return;
    feedback.textContent='';
    if(key==='Backspace')run.entry.pop();
    else{
      run.entry.push(key);
      if(run.entry.length===puzzle.answer.length&&!correct()){
        logPlay('wrong');run.entry=[];
        feedback.textContent='비밀번호가 맞지 않아요. 세 자리를 다시 눌러 보세요.';
      }
    }
    draw();changed();
  }
  for(const digit of puzzle.keys){
    const button=action(keys,digit,()=>press(digit));
    if(digit==='0')button.className='pin-zero';
  }
  const erase=action(keys,'⌫',()=>press('Backspace'));
  erase.setAttribute('aria-label','마지막 숫자 지우기');
  keys.onkeydown=event=>{
    if(event.ctrlKey||event.altKey||event.metaKey||!(puzzle.keys.includes(event.key)||event.key==='Backspace'))return;
    event.preventDefault();
    if(!event.repeat)press(event.key);
  };
  draw();
  keys.firstElementChild.focus({preventScroll:true});
}

function devicePanel(kind,title,command){
  modal(title,deviceInstructions()+'<div id="deviceSurface"></div>',kind==='computer'?'hallway-photos':'ct-device');
  const host=byId('deviceSurface');
  CTDeviceUI.open(kind,run.device,host,{
    save,solve,record:logPlay,hasSample:run.found.includes('printSamples'),hasNote:run.found.includes('powerNote'),hasPhotos:run.found.includes('photoDesk'),
    walkToDevice:id=>{close();world.inspectTarget(id)},
    active:()=>dialog.open&&!countdown.check(),
    update:()=>world.setDigits(deviceEntry())
  },command);
}
function inspectLock(command){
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
  if(puzzle.control==='device')devicePanel(room.kind,puzzle.title,command);
  else if(puzzle.control==='pin')sportsPinPanel();
  else shelfPanel();
  if(!run.solved)appendRoomTextHint(content,countdown,puzzle.hint);
}

function seatEntry(){
  const form=document.createElement('form');
  form.className='seat-entry';
  form.innerHTML='<label for="seatNumber">출석번호</label>'+
    '<input id="seatNumber" name="seat" type="text" inputmode="numeric" pattern="[0-9]{1,2}" required autocomplete="off" placeholder="예: 12" aria-describedby="seatNotice">'+
    '<p id="seatNotice">입력한 번호와 게임 기록은 선생님의 수업 기록에 저장돼요.</p>'+
    '<p id="seatError" role="alert" hidden></p>'+
    '<div class="seat-actions"><button type="submit" class="primary">게임 시작</button>'+
    '<button type="button" id="startSolo" aria-describedby="soloNotice">번호 입력 없이 플레이하기</button></div>'+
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

function showGameGuide(onStart,offerResume=false,retryRoom=null,askSeat=false){
  const entering=!!onStart||askSeat;
  const minutes=(story?SCHOOL_ESCAPE_DURATION:SCHOOL_PREVIEW_DURATION)/60_000;
  const lobbyPreview=!story&&room.kind==='lobby';
  const timeGuide=story?'로비 정문을 열 때까지 주어진 시간은 총 '+minutes+'분이에요.':'이 방의 미리보기 시간은 '+minutes+'분이에요.';
  modal(story?'학교 탈출':room.place+' 미리보기',
    '<p id="guideStory">'+(story?'하교 종이 울렸는데 문이 잠겼어요. 여섯 개의 방을 탈출하고 로비에서 문을 열고 나가요.':lobbyPreview?'정문 잠금장치가 멈췄어요. 로비 바닥의 번호 스위치를 이어 문을 열어 보세요.':'이 방에 숨은 단서를 찾아 퍼즐을 풀어 보세요. 정답을 맞히면 문이 열려요.')+'</p>'+
    '<p id="guideFirstMove">'+(lobbyPreview?puzzle.instructions:'먼저 <strong>문 옆의 출입 패드</strong>를 눌러 문제를 보세요. 아래의 <strong>‹ ›</strong>로 방향을 돌리고 <strong>↑ ↓</strong>로 걸어요.')+'</p>'+
    '<p id="guideTime">'+timeGuide+(entering&&!offerResume&&!retryRoom?' 플레이를 시작하면 시간이 흘러요.':'')+' 힌트 한 번에 '+HINT_COST_SECONDS+'초가 줄어요.</p>'+
    (retryRoom?'<p>'+retryRoom.place+'에서 시간이 끝났어요. 다시 도전하면 그곳에서 시작해요.</p>':'')+
    (offerResume?'<p>풀던 게임이 있어요. 남은 시간으로 이어서 풀거나 처음부터 다시 시작할 수 있어요.</p>':''),
    entering?'welcome':'game-guide');
  dialog.setAttribute('aria-describedby','guideStory guideFirstMove guideTime');
  if(entering)placeJumpInDialog();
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
  if(story){
    modal('학교 안내도','','map');
    renderSchoolMap(content,{position:room.kind});
    const menu=document.createElement('nav');
    menu.className='lesson-access';menu.setAttribute('aria-label','게임과 수업');
    function link(label,href){
      const a=document.createElement('a');a.href=href;a.textContent=label;menu.append(a);
    }
    if(SchoolRecords.lesson){
      const student=SchoolRecords.context();
      const name=document.createElement('span');name.textContent=student.label+' · '+student.seat+'번';menu.append(name);
    }
    link('교사용 대시보드','teacher.html');
    if(schoolEscapeTimer(readSchoolBook(SCHOOL_PREVIOUS_KEY))){
      link('지난 게임 설문',playLink('survey.html?previous=1'));
    }
    content.append(menu);
    const buttons=actions();
    action(buttons,'게임 안내 다시 보기',()=>showGameGuide());
    action(buttons,'처음부터 다시 시작',()=>{
      if(window.confirm('우리 반 교실에서 다시 시작할까요? 지금 풀던 게임의 진행은 지워져요.'))restartSchool();
    });
  }else{
    modal('학교 안내도','<div class="map-list">'+RECOVERY_ROOMS.map(item=>
      '<a href="'+recoveryRoomLink(item,false)+'">'+item.place+'</a>').join('')+'</div>','map');
  }
}
function restart(){
  history.replaceState(null,'');
  location.reload();
}
function retryExpiredRoom(){
  if(story){location.replace(schoolRetryLink(attempt));return}
  const progress=book(),visit=progress.visits[room.n];
  if(visit?.escapeTimer?.deadline<=Date.now()){
    progress.visits[room.n]={...freshRoomVisit(visit),...questionFields(),escapeTimer:{deadline:Date.now()+SCHOOL_PREVIEW_DURATION}};
    if(!writeSchoolBook(bookKey,progress)){
      showSchoolTimeout(dialog,retryExpiredRoom,'진행을 저장할 수 없어요. 브라우저의 저장 공간을 확인해 주세요.');return;
    }
  }
  location.reload();
}
function beginTimer(){
  if(story)attempt=schoolEscapeTimer(book())?.startedAt;
  countdown=setupSchoolTimer(room.n,{key:bookKey,isSolved:()=>run.solved,onExpire:reason=>{
    logPlay('timeout');
    world.leaveWorkbench?.();
    world.clearKeys();opening=false;roomHead.inert=true;
    byId('escape').hidden=true;
    placeJumpInDialog();
    showSchoolTimeout(dialog,retryExpiredRoom,reason==='wrong'?'구슬이 도착한 순서가 관찰 일지와 달라 '+RAIL_MISS_SECONDS+'초가 줄었어요.':undefined);
    if(story){
      const progress=book();
      if(!progress.surveyTimeoutRoom&&schoolEscapeTimer(progress)?.startedAt===attempt){
        progress.surveyTimeoutRoom=room.kind;
        writeSchoolBook(bookKey,progress);
      }
      action(content.querySelector('.actions'),'학생 설문',openSurvey);
    }
  }});
  const canPlay=!countdown.check();
  if(canPlay&&!run.solved)logPlay('enter');
  return canPlay;
}
function mandatoryDialog(){return ['timeout','welcome','error'].includes(dialog.dataset.panel)}

async function loadRoomWorld(){
  if(world)return;
  world=await createMusicWorld({
    room,buildRoom:buildSchoolRoom,
    onReadyToMove:()=>!!countdown&&!dialog.open&&!opening&&!finished&&!countdown.expired,
    onFloorVisit:n=>LobbyGame.visit(n),
    onFloorMiss:reason=>LobbyGame.miss(reason),
    onInspect:(id,command)=>{
      if(!countdown||countdown.check())return;
      if(room.kind==='lobby'&&command==='step'){LobbyGame.visit(Number(id.slice(4)));return}
      if(id===(room.lock?.id??'lock'))inspectLock(command);
      else if(id==='ballLine')ballShelfPanel();
      else if(id==='doorGuide')modal(puzzle.doorTitle??(room.place+' 탈출'),deviceInstructions(),'door-question');
      else inspectClue(id,command);
    }
  });
}

async function start(){
  if(!story&&SchoolRecords.lesson){
    location.replace(recoveryRoomLink(RECOVERY_ROOMS[stage],false));return;
  }
  reviewJump=setupReviewNavigation(story?null:room.n,{rooms:RECOVERY_ROOMS,newTab:story,urlFor:item=>recoveryRoomLink(item,false)});
  dialog.addEventListener('cancel',event=>{if(mandatoryDialog())event.preventDefault()});
  if(story&&!SchoolRecords.solo&&!(SchoolRecords.lesson&&SchoolRecords.storyKey)){
    if(room.kind!=='classroom'){
      const entry=new URL('./',location.href);
      if(params.has('puzzle'))entry.searchParams.set('puzzle',params.get('puzzle'));
      entry.hash=location.hash;location.replace(entry);return;
    }
    showGameGuide(null,false,null,true);
    await loadRoomWorld();restoreRun(null,true);resetWorld();return;
  }
  if(story&&room.kind==='classroom'){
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
  if(story){
    roomPick=pickFor(progress);
    schoolQuestion=SchoolQuestions.forRoom(room.kind,roomPick,progress.questionSet);
    const {status,room:destination,plan}=schoolEntryProgress(progress);
    if(status==='new'||status==='expired'){location.replace(schoolStartLink());return}
    if(destination.kind!==room.kind){
      location.replace(recoveryRoomLink(destination,true));
      return;
    }
    if(plan.path[plan.step]!==room.kind){
      progress.route={...plan,step:plan.path.indexOf(room.kind)};
      progress.room=room.n;
      updated=true;
    }
  }
  const visit=progress.visits[room.n];
  const expiredPreview=!story&&!visit?.restoration?.solved&&visit?.escapeTimer?.deadline<=Date.now();
  if(resumePreview&&expiredPreview){restart();return}
  const saved=story||resumePreview?visit?.restoration:null;
  const arrival=!story&&params.get('arrival')==='1';
  if(arrival){
    const clean=new URL(location.href);clean.searchParams.delete('arrival');
    history.replaceState(history.state,'',clean);
  }
  const outdated=saved?.revision!==puzzle.revision;
  restoreRun(saved,outdated);
  if(outdated&&!run.solved){
    // 진행 중이던 미리보기의 문제가 개정되어도 시작할 때 정한 마감 시각은 이어 쓴다.
    progress.visits[room.n]={...(resumePreview?visit:{}),restoration:run,...questionFields()};
    updated=true;
  }
  if(updated)writeSchoolBook(bookKey,progress);
  byId('dismiss').onclick=close;byId('bag').onclick=inventory;byId('map').onclick=directory;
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
    const command=['mixer','shelf','ball-shelf'].includes(dialog.dataset.panel)&&world.commandAt?.(event.clientX,event.clientY);
    if(command){
      content.querySelector('[data-command="'+command+'"]')?.click();
      return;
    }
    close();
  });
  if(story)window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
  try{
    await loadRoomWorld();
    resetWorld();byId('bag').hidden=!run.found.length;
    // 안내를 읽는 시간은 새 도전에 포함하지 않는다. 새로 고침은 이미 시작한 시계를 이어 쓴다.
    if(!story&&!arrival&&!(resumePreview&&visit?.escapeTimer)){
      await new Promise(resolve=>showGameGuide(resolve));
      close();
    }
    if(!beginTimer())return;
    if(room.kind==='lobby'&&!run.solved)LobbyGame.start();
    if(run.solved){
      if(story||history.state?.clearedReviewRoom===room.kind)showExit();
      else restart();
    }else if(story&&room.kind==='classroom'){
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
