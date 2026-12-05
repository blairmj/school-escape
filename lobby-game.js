'use strict';

const LobbyGame=(()=>{
  let audio;
  function sound(tile){
    if(audio?.state!=='running')return;
    const at=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
    osc.type='sine';osc.frequency.value=[262,294,330,392,440,523][tile-1];
    gain.gain.setValueAtTime(.001,at);gain.gain.exponentialRampToValueAtTime(.105,at+.018);
    gain.gain.exponentialRampToValueAtTime(.001,at+.40);osc.connect(gain);gain.connect(audio.destination);
    osc.start(at);osc.stop(at+.42);osc.onended=()=>{osc.disconnect();gain.disconnect()};
  }
  function goToFloor(){
    if(dialog.open)close();
    byId('floorFeedback').textContent=puzzle.instructions;
    world.viewFloor();
  }
  function panel(){
    modal(puzzle.title,deviceInstructions(),'floor-sign');
    action(actions(),'발판 보기',goToFloor,true);
    appendRoomTextHint(content,countdown,puzzle.hint);
  }
  function step(n){
    if(run.solved||opening||finished||dialog.open||!countdown||countdown.check())return;
    if(!world.viewingFloor)world.viewFloor();
    sound(n);logPlay('floor',String(n));
    const caption=byId('floorFeedback');
    if(n!==schoolQuestion.meeting){
      world.setDigits(run.device,{press:n});logPlay('wrong');
      caption.textContent=n+'번은 아니에요. 두 화살표가 가리키는 옆 칸을 다시 보세요.';
      return;
    }
    solve(openDoor=>{
      byId('lobbyControls').hidden=true;movement.hidden=true;
      caption.textContent='맞았어요! 두 불빛이 '+n+'번에서 만나요.';
      world.setDigits(run.device,{onMeeting:openDoor});
    });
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
    const controls=byId('lobbyControls');controls.hidden=false;
    byId('floorView').onclick=()=>{
      if(!dialog.open&&!opening&&!countdown.check()){
        if(world.viewingFloor)world.leaveFloor();else goToFloor();
      }
    };
    goToFloor();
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
  return {start,step,panel,celebrate};
})();
