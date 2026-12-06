'use strict';

const LobbyGame=(()=>{
  const colors=['blue','yellow'];
  let audio;
  const found=color=>run.found.includes(color+'Route');
  const canPlay=()=>!run.solved&&!opening&&!finished&&countdown&&!countdown.check();
  function sound(tile){
    if(audio?.state!=='running')return;
    const at=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
    osc.type='sine';osc.frequency.value=[262,294,330,392,440,523][tile-1];
    gain.gain.setValueAtTime(.001,at);gain.gain.exponentialRampToValueAtTime(.105,at+.018);
    gain.gain.exponentialRampToValueAtTime(.001,at+.40);osc.connect(gain);gain.connect(audio.destination);
    osc.start(at);osc.stop(at+.42);osc.onended=()=>{osc.disconnect();gain.disconnect()};
  }
  function readSign(color){
    if(!canPlay())return;
    if(dialog.open)close();
    world.inspectTarget(color+'Route');
  }
  // 안내판 팝업과 스크린 리더에 바닥 화살표판과 같은 순서로 단서를 제공한다.
  function routeTable(onBoard=false){
    const table=document.createElement('table');table.className='route-table';
    const heading=table.createTHead().insertRow();
    const label=document.createElement('th');label.scope='col';label.textContent='차례';heading.append(label);
    ['출발','1','2','3','4','5'].forEach(text=>{
      const th=document.createElement('th');th.scope='col';th.textContent=text;
      heading.append(th);
    });
    const body=table.createTBody();
    for(const color of colors){
      if(!onBoard&&!found(color))continue;
      const row=body.insertRow();row.className=color;
      const name=document.createElement('th');name.scope='row';name.textContent=LobbyFloor.names[color];row.append(name);
      const path=schoolQuestion[color],marks=LobbyFloor.routeMarks(path),words=LobbyFloor.routeMarks(path,true);
      const origin=row.insertCell();
      origin.innerHTML='<span class="origin">'+path[0]+'</span>';
      marks.forEach((mark,i)=>{
        const cell=row.insertCell();
        cell.innerHTML='<span class="arrow" aria-hidden="true" data-direction="'+mark+'">'+mark+'</span><span class="sr-only">'+words[i]+'</span>';
      });
    }
    table.setAttribute('aria-label','출발 번호와 다섯 차례의 화살표');
    return table;
  }
  function guidance(){
    if(colors.every(found))return '두 불빛이 어디에서 만날까요?';
    if(found('blue'))return '정문 오른쪽의 노란 안내판을 찾아보세요.';
    if(found('yellow'))return '정문 왼쪽의 파란 안내판을 찾아보세요.';
    return '바닥 발판을 누르면 화살표와 숫자를 함께 볼 수 있어요.';
  }
  function answerSlots(message=''){
    const [first,second]=run.device.steps;
    const slots=[byId('firstMeeting'),byId('secondMeeting')];
    slots.forEach((slot,i)=>{
      const n=run.device.steps[i];slot.textContent=n?n+'번':'–';
      slot.classList.toggle('filled',!!n);
    });
    byId('clearPads').hidden=!first||!!second;
    byId('floorFeedback').textContent=message;
  }
  function refreshGuide(){
    byId('floorRoutes').replaceChildren(routeTable(true));
    byId('signPrompt').textContent=guidance();
    byId('floorQuestion').textContent='두 불빛이 만날 발판을 차례로 하나씩 누르세요.';
    answerSlots(run.device.steps.length?'두 번째로 만난 발판을 눌러 보세요.':'');
  }
  function syncPens(){
    const {pen,strokes}=run.device;
    byId('bluePen').setAttribute('aria-pressed',String(pen!=='yellow'));
    byId('yellowPen').setAttribute('aria-pressed',String(pen==='yellow'));
    byId('undoStroke').disabled=!strokes?.length;
    world.setFloorInk(run.device);
  }
  function keepStroke(stroke){
    if(!canPlay()||dialog.open||!world.viewingFloor)return false;
    run.device.strokes=[...(run.device.strokes??[]),stroke];syncPens();save();
    return true;
  }
  function selectPen(color){
    if(!canPlay()||run.device.pen===color)return;
    run.device.pen=color;syncPens();save();
  }
  function goToFloor(){
    if(!canPlay())return;
    if(dialog.open)close();
    world.viewFloor();
  }
  function clues(atDoor=false){
    const known=colors.filter(found),missing=colors.find(color=>!found(color));
    const title=known.length===1?LobbyFloor.names[known[0]]+' 안내판':'두 불빛의 길';
    modal(atDoor?puzzle.title:title,atDoor?deviceInstructions():'','floor-sign');
    if(known.length)content.append(routeTable());
    if(atDoor||!missing)action(actions(),'발판으로 가기',goToFloor,true);
    if(missing){
      const note=document.createElement('p');note.textContent=guidance();content.append(note);
      action(actions(),(missing==='blue'?'파란':'노란')+' 안내판으로 가기',()=>readSign(missing),!atDoor);
    }
    if(atDoor)appendRoomTextHint(content,countdown,puzzle.hint);
    refreshGuide();
  }
  function inspectSign(id){
    const isNew=!run.found.includes(id);
    collectClue(id);
    if(isNew&&colors.every(found)){
      refreshGuide();goToFloor();
    }else clues();
  }
  function replay(openDoor){
    byId('lobbyControls').hidden=true;byId('leaveFloor').hidden=true;movement.hidden=true;
    byId('inkTools').inert=true;
    byId('floorQuestion').textContent='두 불빛의 길을 확인해 보세요.';
    function frame(i){
      const blue=schoolQuestion.blue[i],yellow=schoolQuestion.yellow[i];
      // 도착이 실제로 화면에 나타난 뒤에 만남을 알리고 다음 차례로 넘어간다.
      world.setDigits(run.device,{frame:{turn:i,blue,yellow},onArrive(){
        if(blue===yellow)sound(blue);
        byId('floorFeedback').textContent=i===0?'두 불빛이 출발해요.':blue===yellow
          ?i+'번째 이동에서 두 불빛이 '+blue+'번에서 만났어요.':i+'번째 이동 · 파란불 '+blue+'번, 노란불 '+yellow+'번';
        if(i+1===schoolQuestion.blue.length)setTimeout(openDoor,1400);
        else setTimeout(()=>frame(i+1),i===0?650:blue===yellow?950:380);
      }});
    }
    setTimeout(()=>frame(0),650);
  }
  function step(n){
    if(dialog.open||!canPlay())return;
    if(!world.viewingFloor){goToFloor();return}
    sound(n);
    const steps=run.device.steps;steps.push(n);
    world.setDigits(run.device,{press:n});
    if(steps.length===1){save();answerSlots('두 번째로 만난 발판을 눌러 보세요.');return}
    logPlay('floor',steps.join(''));
    if(steps.every((tile,i)=>tile===schoolQuestion.meetings[i])){
      answerSlots('두 번 만난 발판을 찾았어요!');solve(replay);return;
    }
    const [first,second]=steps;
    logPlay('wrong');run.device.steps=[];save();world.setDigits(run.device,{press:n});
    answerSlots(first+'번, '+second+'번 순서는 맞지 않아요. 첫 만남부터 다시 골라 보세요.');
  }
  function celebrate(){
    // 색종이는 장식이다. 설문 버튼을 가리지 않고, 동작 줄이기를 켜면 가장자리에 가만히 놓인다.
    const field=document.createElement('div');
    field.className='school-confetti';field.setAttribute('aria-hidden','true');
    const colors=['#ffb824','#f45169','#188aca','#22aaa4','#8254cc','#ff743e'];
    for(let i=0;i<64;i++){
      const piece=document.createElement('i');
      const position=(i*37+3)%101;
      piece.style.left=position+'%';
      piece.style.setProperty('--rest',(position%2?4:80)+(i*11%16)+'%');
      piece.style.setProperty('--drift',((i*23)%121-60)+'px');
      piece.style.setProperty('--delay',((i*19)%27)/16-1.15+'s');
      piece.style.setProperty('--duration',(2.7+(i*17%11)/8)+'s');
      piece.style.setProperty('--spin',((i%2?-1:1)*(180+i*31%490))+'deg');
      piece.style.backgroundColor=colors[i%colors.length];field.append(piece);
    }
    byId('musicGame').append(field);
  }
  function start(){
    byId('lobbyControls').hidden=false;byId('floorView').onclick=goToFloor;
    byId('leaveFloor').onclick=()=>{if(canPlay())world.leaveFloor()};
    byId('clearPads').onclick=()=>{
      if(!canPlay())return;
      run.device.steps=[];save();world.setDigits(run.device);answerSlots();
    };
    for(const color of colors){
      byId(color+'Pen').onclick=()=>selectPen(color);
    }
    byId('undoStroke').onclick=()=>{
      if(!canPlay()||!run.device.strokes?.length)return;
      run.device.strokes=run.device.strokes.slice(0,-1);syncPens();save();
    };
    syncPens();
    refreshGuide();
    if(colors.every(found)||run.device.steps.length||run.device.strokes?.length)goToFloor();
    function unlock(){
      try{const Engine=window.AudioContext||window.webkitAudioContext;if(Engine){audio??=new Engine();if(audio.state==='suspended')audio.resume().catch(()=>{})}}catch{}
    }
    document.addEventListener('pointerdown',unlock,{once:true,capture:true});
    document.addEventListener('keydown',unlock,{once:true,capture:true});
    document.addEventListener('keydown',event=>{
      if(event.defaultPrevented||event.repeat||event.ctrlKey||event.altKey||event.metaKey||dialog.open||
        opening||finished||countdown.check()||document.querySelector('.review-jump[open]')||!/^([1-6])$/.test(event.key))return;
      event.preventDefault();world.inspectTarget('tile'+event.key);
    });
  }
  return {start,step,selectPen,keepStroke,clues,inspectSign,panel:()=>clues(true),celebrate};
})();
