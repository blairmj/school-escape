'use strict';

const LobbyGame=(()=>{
  let audio;
  const canPlay=()=>!run.solved&&!opening&&!finished&&countdown&&!countdown.check();
  function sound(tile){
    if(audio?.state!=='running')return;
    const at=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
    const scale=[262,294,330,349,392,440,494,523];
    osc.type='sine';osc.frequency.value=scale[(tile-1)%scale.length]*(tile>8?1.5:1);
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
    const path=run.device.path,done=path.length;
    byId('wireCount').textContent=done+' / '+LobbyPadGrid.tiles.length;
    byId('undoWire').disabled=byId('clearSwitches').disabled=!path.length;
    byId('floorFeedback').textContent=message||(path.length?path.at(-1)+'번에서 이어 가세요.':'시작할 스위치를 직접 골라 보세요.');
    world.setDigits(run.device);
  }
  function miss(reason){
    if(!canPlay()||dialog.open||!world.viewingFloor)return;
    const last=run.device.path.at(-1);
    const messages={
      start:last?last+'번 스위치 가운데에서 다시 끌어 보세요.':'원하는 스위치의 가운데를 눌러 보세요.',
      gap:'길이 그려진 이웃 스위치로 이어 보세요.',
      used:'이미 켠 스위치예요. 아직 꺼진 스위치로 이어 보세요.',
      finish:'6번은 마지막 스위치예요. 한 칸 되돌려 보세요.',
      direction:'이 길은 화살표 방향으로만 갈 수 있어요.'
    };
    byId('floorFeedback').textContent=messages[reason];
  }
  function visit(n){
    if(dialog.open||!canPlay()||!world.viewingFloor)return false;
    const path=run.device.path,board=room.circuit;
    if(n===path.at(-1))return true;
    const reason=board.problem(path,n);
    if(reason){miss(reason);return false}
    path.push(n);
    sound(n);
    if(board.complete(path)){
      sync('스위치를 모두 이었어요!');
      logPlay('floor',path.join('-'));
      // 마지막 스위치가 켜진 화면을 그린 다음 정문을 보여 준다. 손을 떼는 동작은 기다리지 않는다.
      solve(openDoor=>{
        byId('lobbyControls').hidden=true;byId('floorResponse').inert=true;
        requestAnimationFrame(()=>requestAnimationFrame(openDoor));
      });
    }else{
      const deadEnd=board.neighbors(n).every(next=>board.problem(path,next));
      let message='';
      if(n===LobbyPadGrid.exit)message='6번은 마지막 스위치예요. 한 칸 되돌려 보세요.';
      else if(deadEnd)message='여기서는 더 갈 수 없어요. 되돌리거나 다른 곳에서 시작해 보세요.';
      sync(message);
      save();
    }
    return true;
  }
  function clues(atDoor=false,id=''){
    const title=atDoor?puzzle.title:(LobbyFloor.signTitles[id]??'찾은 단서');
    modal(title,atDoor?deviceInstructions():'','floor-sign');
    if(!atDoor){
      for(const sign of id?[id]:run.found){
        const line=document.createElement('p');
        line.textContent=sign==='oneWaySign'?room.circuit.arrows.map(([a,b])=>a+'번 → '+b+'번').join(' / ')+' 방향으로만 지날 수 있어요.':'정문 스위치는 6번이에요. 다른 번호를 모두 켠 뒤 마지막에 6번을 켜세요.';
        content.append(line);
      }
    }
    action(actions(),'스위치판 보기',goToFloor,true);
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
    byId('clearSwitches').onclick=()=>{
      if(!canPlay()||dialog.open)return;
      run.device.path=[];sync();save();
    };
    byId('undoWire').onclick=()=>{
      if(!canPlay()||dialog.open||!run.device.path.length)return;
      run.device.path.pop();sync();save();
    };
    byId('floorLayout').textContent='스위치는 한 줄에 네 개씩 1번부터 16번까지 있어요. 이어진 번호는 '+
      room.circuit.links.map(w=>w.join('번과 ')+'번').join(', ')+'. 한쪽 방향으로만 가는 길은 '+
      room.circuit.arrows.map(([a,b])=>a+'번에서 '+b+'번').join(', ')+'이에요. 탭으로 스위치를 찾고 엔터로 누를 수도 있어요.';
    sync();
    if(run.device.path.length)goToFloor();
    function unlock(){
      try{const Engine=window.AudioContext||window.webkitAudioContext;if(Engine){audio??=new Engine();if(audio.state==='suspended')audio.resume().catch(()=>{})}}catch{}
    }
    document.addEventListener('pointerdown',unlock,{once:true,capture:true});
    document.addEventListener('keydown',unlock,{once:true,capture:true});
    // 1 doubles as the first digit of 10–16. Tab/Enter on the sixteen physical switch
    // buttons is untimed; single-digit shortcuts also continue to work.
    let pendingOne=0;
    const clearNumber=()=>{clearTimeout(pendingOne);pendingOne=0};
    document.addEventListener('pointerdown',clearNumber,true);
    window.addEventListener('blur',clearNumber);
    document.addEventListener('keydown',event=>{
      if(event.defaultPrevented||event.repeat||event.ctrlKey||event.altKey||event.metaKey||dialog.open||
        !canPlay()||document.querySelector('.review-jump[open]')){clearNumber();return}
      if(pendingOne&&event.key==='Enter'){event.preventDefault();clearNumber();visit(1);return}
      if(!/^[0-9]$/.test(event.key)){clearNumber();return}
      event.preventDefault();
      if(!world.viewingFloor){clearNumber();goToFloor();return}
      const digit=Number(event.key);
      if(pendingOne){
        clearNumber();
        if(digit<=6){visit(10+digit);return}
        visit(1);
      }
      if(digit===1){
        pendingOne=setTimeout(()=>{
          pendingOne=0;
          if(!document.querySelector('.review-jump[open]'))visit(1);
        },620);
      }else if(digit)visit(digit);
    });
  }
  return {start,visit,miss,clues,inspectSign,panel:()=>clues(true),celebrate};
})();
