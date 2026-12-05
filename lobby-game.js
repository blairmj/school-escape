'use strict';

const LobbyGame=(()=>{
  let audio,messageTimer,showingMiss=false;
  const ready=()=>run.found.includes('blueRoute')&&run.found.includes('yellowRoute');
  function sound(tile){
    if(audio?.state!=='running')return;
    const at=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
    osc.type='sine';osc.frequency.value=[262,294,330,392,440,523][tile-1];
    gain.gain.setValueAtTime(.001,at);gain.gain.exponentialRampToValueAtTime(.105,at+.018);
    gain.gain.exponentialRampToValueAtTime(.001,at+.40);osc.connect(gain);gain.connect(audio.destination);
    osc.start(at);osc.stop(at+.42);osc.onended=()=>{osc.disconnect();gain.disconnect()};
  }
  function say(message,hold=false){
    const caption=byId('floorFeedback');clearTimeout(messageTimer);
    caption.hidden=false;caption.textContent=message;
    if(!hold)messageTimer=setTimeout(()=>{caption.hidden=true},4200);
  }
  function strip(color){
    const path=schoolQuestion[color],marks=LobbyFloor.routeMarks(path);
    const row=document.createElement('div');row.className='light-route '+color;
    row.setAttribute('role','img');
    row.setAttribute('aria-label',LobbyFloor.names[color]+', '+path[0]+'번에서 출발. '+LobbyFloor.routeMarks(path,true).join(', ')+'. 끝.');
    const title=document.createElement('strong');title.textContent=LobbyFloor.names[color];row.append(title);
    [path[0],...marks].forEach((mark,i)=>{
      const item=document.createElement('span');item.className=i?'arrow':'origin';
      item.textContent=mark;row.append(item);
    });
    return row;
  }
  function foundColors(){
    return ['blue','yellow'].filter(color=>run.found.includes(color+'Route'));
  }
  function routeSheet(colors){
    const head=document.createElement('div');head.className='light-route legend';
    head.setAttribute('aria-hidden','true');
    for(const mark of ['차례','출발','1','2','3','4','5']){
      const cell=document.createElement('span');cell.textContent=mark;head.append(cell);
    }
    const rows=document.createElement('div');rows.className='route-sheet';rows.append(head);
    for(const color of colors)rows.append(strip(color));
    return rows;
  }
  function updateFloorRoutes(){
    const guide=byId('floorRoutes'),colors=foundColors();
    guide.hidden=!colors.length;
    guide.replaceChildren();
    if(colors.length)guide.append(routeSheet(colors));
  }
  function showRoutes(colors){
    content.append(routeSheet(colors));
    const note=document.createElement('p');note.className='floor-note';
    note.textContent='정문을 보고 읽으세요. 마지막 화살표에서 멈춰요.';content.append(note);
  }
  function goToFloor(){
    if(dialog.open)close();
    world.viewFloor(()=>{
      if(ready()&&!run.device.steps.length)say('두 불이 같은 차례에 만난 발판 두 개를 순서대로 밟아 보세요.');
    });
  }
  function clue(id){
    const color=id==='blueRoute'?'blue':'yellow';
    updateFloorRoutes();
    modal(LobbyFloor.names[color]+' 길 안내판','','floor-sign');showRoutes([color]);
    const buttons=actions();
    if(ready())action(buttons,'두 길 나란히 보기',notebook);
    action(buttons,'발판으로 가기',goToFloor,true);
  }
  function notebook(){
    modal('찾은 불빛의 길','','floor-sign');
    showRoutes(foundColors());
    action(actions(),'발판으로 가기',goToFloor,true);
  }
  function panel(){
    modal(puzzle.title,deviceInstructions(),'floor-sign');
    if(ready())showRoutes(['blue','yellow']);
    else{
      const note=document.createElement('p');note.className='floor-note';
      note.textContent='정문 왼쪽과 오른쪽에서 불빛의 길 안내판을 찾아보세요.';content.append(note);
    }
    action(actions(),'발판으로 가기',goToFloor,true);appendRoomTextHint(content,countdown,puzzle.hint);
  }
  function replay(openDoor){
    byId('lobbyControls').hidden=true;movement.hidden=true;
    say(run.device.steps.map(n=>n+'번').join(' → ')+'! 두 불빛이 움직이는 모습을 보세요.',true);
    const {blue,yellow}=schoolQuestion;
    const guide=byId('floorRoutes');
    world.viewFloor(()=>{
      function show(i){
        const together=blue[i]===yellow[i];
        for(const row of guide.querySelectorAll('.light-route')){
          if(i>0)row.children[i].classList.remove('current-beat');
          row.children[i+1].classList.add('current-beat');
        }
        world.setDigits(run.device,{frame:{blue:blue[i],yellow:yellow[i]}});
        if(together)sound(blue[i]);
        const message=i===0?'두 불빛이 출발해요.':together
          ?i+'번째 이동 · '+blue[i]+'번에서 동시에 만났어요.'
          :i+'번째 이동 · 파란불 '+blue[i]+'번, 노란불 '+yellow[i]+'번';
        say(message,true);
        setTimeout(()=>{
          if(i+1<blue.length)show(i+1);
          else{guide.hidden=true;byId('floorFeedback').hidden=true;openDoor()}
        },together?1050:720);
      }
      // 두 번째로 밟은 발판도 눈으로 확인한 뒤 두 경로를 재생한다.
      setTimeout(()=>show(0),950);
    });
  }
  function step(n){
    if(showingMiss||run.solved||opening||finished||dialog.open||!countdown||countdown.check())return;
    sound(n);
    if(!ready()){
      world.setDigits(run.device,{press:n});
      say('정문 양옆에서 파란불과 노란불의 길을 찾아보세요.');return;
    }
    const steps=run.device.steps;
    steps.push(n);world.setDigits(run.device,{press:n});
    if(steps.length===1){save();say(n+'번을 밟았어요. 두 번째로 만난 발판도 밟아 보세요.',true);return}
    logPlay('floor',steps.join(''));
    if(steps.every((value,i)=>value===schoolQuestion.meetings[i])){
      solve(replay);return;
    }
    logPlay('wrong');run.device.steps=[];save();showingMiss=true;
    say(steps.join(' → ')+' 순서로 밟았어요. 두 불이 같은 차례에 만나는 곳을 다시 찾아보세요.');
    setTimeout(()=>{showingMiss=false;world.setDigits(run.device)},950);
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
    updateFloorRoutes();
    const controls=byId('lobbyControls');controls.hidden=false;
    byId('floorView').onclick=()=>{
      if(!dialog.open&&!opening&&!countdown.check()){
        if(world.viewingFloor)world.leaveFloor();else goToFloor();
      }
    };
    if(run.device.steps.length)say(run.device.steps[0]+'번을 밟았어요. 두 번째 발판을 골라 보세요.',true);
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
  return {start,step,panel,clue,notebook,celebrate};
})();
