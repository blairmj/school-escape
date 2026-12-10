'use strict';

const LobbyGame=(()=>{
  let audio;
  const canPlay=()=>!run.solved&&!opening&&!finished&&countdown&&!countdown.check();
  function sound(tile){
    if(audio?.state!=='running')return;
    const at=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
    osc.type='sine';osc.frequency.value=[262,294,330,392,440,523][tile-1];
    gain.gain.setValueAtTime(.001,at);gain.gain.exponentialRampToValueAtTime(.105,at+.018);
    gain.gain.exponentialRampToValueAtTime(.001,at+.40);osc.connect(gain);gain.connect(audio.destination);
    osc.start(at);osc.stop(at+.42);osc.onended=()=>{osc.disconnect();gain.disconnect()};
  }
  function goToFloor(){
    if(!canPlay())return;
    if(dialog.open)close();
    world.viewFloor();
  }
  function sync(message=''){
    const path=run.device.path,done=path.length-1;
    byId('wireCount').textContent=done+' / '+LobbyPadGrid.wires.length;
    byId('undoWire').disabled=!done;
    byId('floorFeedback').textContent=message||(done?path.at(-1)+'번에서 이어 가세요.':'2번 발판 가운데에서 시작하세요.');
    world.setDigits(run.device);
  }
  function miss(reason){
    if(!canPlay()||dialog.open||!world.viewingFloor)return;
    const last=run.device.path.at(-1);
    const messages={
      start:last+'번 발판 가운데에서 끌어 보세요.',
      gap:'두 발판 사이에 전선이 있어야 이을 수 있어요.',
      used:'이미 켜진 전선이에요. 다른 전선을 찾아보세요.',
      direction:'이 전선은 화살표 방향으로만 갈 수 있어요.'
    };
    byId('floorFeedback').textContent=messages[reason];
  }
  function visit(n){
    if(dialog.open||!canPlay()||!world.viewingFloor)return false;
    const path=run.device.path,arrow=schoolQuestion.oneWay;
    if(n===path.at(-1))return true;
    const reason=LobbyPadGrid.problem(path,n,arrow);
    if(reason){miss(reason);return false}
    path.push(n);
    sound(n);
    if(LobbyPadGrid.complete(path,arrow)){
      sync('전선이 모두 켜졌어요!');
      logPlay('floor',path.join('-'));
      // Finish on the last centre while the pointer is still down. Paint the last lit wire
      // before moving the camera; the door starts swinging as soon as it is in view.
      solve(openDoor=>{
        byId('lobbyControls').hidden=true;byId('floorResponse').inert=true;
        requestAnimationFrame(()=>requestAnimationFrame(openDoor));
      });
    }else{
      const deadEnd=LobbyPadGrid.neighbors(n).every(next=>LobbyPadGrid.problem(path,next,arrow));
      sync(deadEnd?'아직 꺼진 전선이 있어요. 한 칸 되돌려 보세요.':'');
      save();
    }
    return true;
  }
  function clues(atDoor=false,id=''){
    const [a,b]=schoolQuestion.oneWay;
    const title=atDoor?puzzle.title:(LobbyFloor.signTitles[id]??'찾은 단서');
    modal(title,atDoor?deviceInstructions():'','floor-sign');
    if(!atDoor){
      for(const sign of id?[id]:run.found){
        const line=document.createElement('p');
        line.textContent=sign==='oneWaySign'?a+'번에서 '+b+'번으로 가는 전선에는 화살표가 있어요.':'2번은 전원, 6번은 정문이에요. 전선은 한 번씩, 발판은 여러 번 지날 수 있어요.';
        content.append(line);
      }
    }
    action(actions(),'발판 보기',goToFloor,true);
    if(atDoor)appendRoomTextHint(content,countdown,puzzle.hint);
  }
  function inspectSign(id){collectClue(id);clues(false,id)}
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
    byId('lobbyControls').hidden=false;
    byId('floorView').onclick=goToFloor;
    byId('leaveFloor').onclick=()=>{if(canPlay())world.leaveFloor()};
    byId('undoWire').onclick=()=>{
      if(!canPlay()||dialog.open||run.device.path.length<2)return;
      run.device.path.pop();sync();save();
    };
    const [a,b]=schoolQuestion.oneWay;
    byId('floorLayout').textContent='윗줄 1, 2, 3번. 아랫줄 4, 5, 6번. 전선은 '+
      LobbyPadGrid.wires.map(w=>w.join('번과 ')+'번').join(', ')+' 사이에 있어요. '+a+'번에서 '+b+'번 방향은 일방통행이에요. 숫자 키로 다음 발판을 고를 수도 있어요.';
    sync();
    if(run.device.path.length>1)goToFloor();
    function unlock(){
      try{const Engine=window.AudioContext||window.webkitAudioContext;if(Engine){audio??=new Engine();if(audio.state==='suspended')audio.resume().catch(()=>{})}}catch{}
    }
    document.addEventListener('pointerdown',unlock,{once:true,capture:true});
    document.addEventListener('keydown',unlock,{once:true,capture:true});
    document.addEventListener('keydown',event=>{
      if(event.defaultPrevented||event.repeat||event.ctrlKey||event.altKey||event.metaKey||
        dialog.open||!canPlay()||document.querySelector('.review-jump[open]')||!/^([1-6])$/.test(event.key))return;
      event.preventDefault();
      if(world.viewingFloor)visit(Number(event.key));else goToFloor();
    });
  }
  return {start,visit,miss,clues,inspectSign,panel:()=>clues(true),celebrate};
})();
