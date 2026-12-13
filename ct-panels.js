'use strict';

const CTDeviceUI=(()=>{
  function element(host,tag,text,cls){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    host.append(el);return el;
  }
  function button(host,text,fn,options={}){
    const el=element(host,'button',text,options.cls);
    el.type='button';el.onclick=fn;
    if(options.label)el.setAttribute('aria-label',options.label);
    if(options.pressed!=null)el.setAttribute('aria-pressed',String(options.pressed));
    el.disabled=!!options.disabled;return el;
  }
  function board(host,bits,onClick){
    const grid=element(host,'div',undefined,'ct-led');
    bits.forEach((bit,i)=>button(grid,bit?'●':'○',()=>onClick(i),{
      label:(Math.floor(i/4)+1)+'행 '+(i%4+1)+'열 '+(bit?'켜짐':'꺼짐'),pressed:!!bit
    }));return grid;
  }
  function mural(host,paint,drops,onPick){
    const grid=element(host,'div',undefined,'ct-stamp-grid');
    grid.style.setProperty('--paint-columns',CT.artWidth);
    grid.style.setProperty('--paint-rows',CT.artRows.length);
    CT.artRows.forEach((row,r)=>[...row].forEach((_,c)=>{
      const i=r*CT.artWidth+c,label=(r+1)+'행 '+(c+1)+'열',ink=paint.has(i),drop=drops.includes(i);
      const cell=onPick?button(grid,drop?'●':'',()=>onPick(i),{label:label+(drop?' 물감 방울':ink?' 칠한 칸':' 빈 칸'),pressed:drop}):element(grid,'span');
      cell.dataset.ink=String(ink);cell.dataset.tile=i;
      if(!onPick)cell.setAttribute('aria-label',label+(ink?' 파랑':' 흰색'));
    }));
    return grid;
  }
  function targetMural(host){
    const painted=new Set([...CT.artRows.join('')].flatMap((tile,i)=>tile==='#'?[i]:[]));
    return mural(host,painted,[],null);
  }
  function railJournal(host,description){
    const page=element(host,'article',undefined,'rail-journal');
    element(page,'p',description);
    const entries=element(page,'ol',undefined,'journal-entries');
    for(const [i,destination] of CT.recordedCups().entries()){
      const entry=element(entries,'li');
      element(entry,'span',i===0?'첫 번째 구슬':'두 번째 구슬','journal-order');
      element(entry,'span',destination+' 컵','journal-destination');
      const sketch=element(entry,'span',undefined,'journal-sketch');
      sketch.setAttribute('aria-hidden','true');
      // 레일을 정면에서 본 순서로 세 컵을 그리고, 도착한 컵의 테두리 안에 구슬을 놓는다.
      const cups=CT.cups.map((cup,index)=>{
        const filled=cup===destination;
        return `<g transform="translate(${4+index*54} 2) rotate(${[-2,1,-1][index]} 23 24)"${filled?' class="has-marble"':''}>
          <path class="cup-outline" d="M3 15 C3 7 44 6 46 14 L42 34 C40 42 8 42 7 34 Z"/>
          ${filled?'<circle class="journal-marble" cx="25" cy="12.5" r="6.2"/><path class="marble-shine" d="M22.3 11.5q.6-2 2.8-2.2"/>':''}
          <path d="M3 15 C6 22 42 22 46 14 M10 30l.7 3.6"/>
          ${filled?'<path class="pencil-mark" d="M10 44q12 1.1 27-.8"/>':''}
        </g>`;
      });
      sketch.innerHTML='<svg viewBox="0 0 160 50" focusable="false">'+cups.join('')+'</svg>';
    }
  }
  function clue(id,host){
    const lines=CT.clues[id];
    if(!lines)return;
    if(id==='printSamples')targetMural(host);
    else if(id==='railNote')railJournal(host,lines[1]);
    else if(id==='printRule'){
      element(host,'p',lines[1]);
      const demo=element(host,'div',undefined,'ink-demo');
      for(let i=0;i<3;i++)element(demo,'span',i===1?'●':'');
    }else for(const text of lines.slice(1))element(host,'p',text);
  }
  function railWorkbench(host,state,{hasRailLog,change,record,alive,solve,message,spendRailMiss,rig}){
    element(host,'p','빨간 막대가 있는 길은 닫혀 있어요. 구슬이 지나간 갈림판만 돌아가 반대쪽 길이 열려요.','rail-rule');
    if(!hasRailLog){
      element(host,'p','레일 앞에 놓인 노란 관찰 일지를 펼쳐 보세요.','rail-legend');return;
    }
    const target=CT.recordedCups();
    const table=element(host,'table',undefined,'rail-results');
    table.setAttribute('aria-label','구슬이 도착한 컵 비교');
    const head=table.createTHead().insertRow();
    for(const label of ['도착한 컵','첫 구슬','둘째 구슬'])element(head,'th',label).scope='col';
    const body=table.createTBody();
    function resultRow(label,values){
      const row=body.insertRow();element(row,'th',label).scope='row';
      return values.map(v=>element(row,'td',v));
    }
    resultRow('관찰 일지',target);
    const observed=resultRow('이번 실험',['—','—']);
    const controls=element(host,'div',undefined,'rail-gates'),switches=[];
    let busy=false;
    for(const [gate,name] of [['top','위에서 열 길'],['lower','아래에서 열 길']]){
      const field=element(controls,'fieldset');element(field,'legend',name);
      for(const [side,label] of [['left','왼쪽'],['right','오른쪽']]){
        const choice=button(field,label,()=>select(gate,side),{pressed:state[gate]===side});
        switches.push({gate,side,choice});
      }
    }
    const submit=element(host,'div',undefined,'ct-buttons rail-submit');
    const cost=element(submit,'span','순서가 틀리면 ');
    cost.id='railCost';
    element(cost,'strong','−'+RAIL_MISS_SECONDS+'초');
    const roll=button(submit,'구슬 두 개 굴리기',test,{cls:'primary'});
    roll.setAttribute('aria-describedby',cost.id);
    function refresh(){
      for(const {gate,side,choice} of switches){
        choice.setAttribute('aria-pressed',String(state[gate]===side));choice.disabled=busy;
      }
      roll.disabled=busy||!state.top||!state.lower;
      rig.bindControls(busy?null:gate=>select(gate,state[gate]==='left'?'right':'left'),roll.disabled?null:test);
    }
    function clearResults(){
      for(const cell of observed){cell.textContent='—';delete cell.dataset.match}
    }
    function select(gate,side){
      if(busy||!alive()||state[gate]===side)return;
      state[gate]=side;change();clearResults();message('');
      refresh();
    }
    async function test(){
      if(busy||!alive()||!state.top||!state.lower)return;
      busy=true;clearResults();refresh();
      let {top,lower}=state;
      const steps=CT.experiment(top,lower);
      record('rail',top+','+lower);
      const misses=steps.flatMap((step,i)=>step.cup===target[i]?[]:[(i+1)+'번']);
      // Commit the pair once, so closing the panel during playback cannot undo a submitted answer.
      if(misses.length&&!spendRailMiss()){
        if(!alive())return;
        busy=false;refresh();
        message('시간을 저장하지 못했어요. 다시 시도해 주세요.');
        return;
      }
      for(const [i,step] of steps.entries()){
        message((i+1)+'번 구슬을 굴려요.');
        const arrived=await rig.roll(i,top,lower,step);
        if(!arrived||!alive())return;
        top=step.nextTop;lower=step.nextLower;
        observed[i].textContent=step.cup;observed[i].dataset.match=String(step.cup===target[i]);
        message((i+1)+'번 구슬이 '+step.cup+' 컵에 도착했어요. '+(step.lowerVisited?'두 갈림판이 모두':'위 갈림판만')+' 돌아갔어요.');
        await new Promise(done=>setTimeout(done,650));if(!alive())return;
      }
      if (!misses.length) {
        message('두 구슬 모두 관찰 일지와 같아요. 문이 열립니다!');
        solve(2_700);
        return;
      }
      busy=false;rig.restoreGates(state.top,state.lower);refresh();
      message(misses.join('·')+' 구슬의 컵이 일지와 달라요. '+RAIL_MISS_SECONDS+'초가 줄었어요.');
    }
    refresh();
  }
  function open(kind,state,host,{save,solve,active,update,record,hasSample,hasNote,hasRailLog,spendRailMiss,rig}){
    const controls=element(host,'div',undefined,'ct-controls');
    const status=element(host,'p','','ct-feedback');
    status.setAttribute('role','status');
    const alive=()=>controls.isConnected&&active();
    const message=text=>{status.textContent=text};
    const incorrect=text=>{record('wrong');message(text)};
    const change=()=>{save();update()};

    if(kind==='science'){
      railWorkbench(controls,state,{hasRailLog,change,record,alive,solve,message,spendRailMiss,rig});
      return;
    }
    if(kind==='classroom'){
      const bits=Array.from(CT.lights.join(''),Number);
      board(controls,bits,cell=>{
        if(!alive())return;
        if(!hasNote){message('먼저 책상 위 봉투에서 점검 쪽지를 꺼내 보세요.');return}
        state.cell=cell;
        change();
        if(CT.parity(cell)){
          const button=controls.querySelectorAll('button')[cell];
          button.textContent=bits[cell]?'○':'●';
          button.setAttribute('aria-pressed',String(!bits[cell]));
          solve(300);
        }else incorrect('아직 불이 홀수 개 켜진 줄이 있어요. 가로줄과 세로줄을 하나씩 세어 보세요.');
      });
      return;
    }
    if(kind==='art')drawPaintBoard();

    function drawPaintBoard(){
      controls.replaceChildren();
      const paint=CT.paintCells(state.drops);
      const pair=element(controls,'div',undefined,'ink-pair');
      if(hasSample){
        const sample=element(pair,'figure');
        element(sample,'figcaption','작업대 견본');
        targetMural(sample);
      }
      const work=element(pair,'figure');
      element(work,'figcaption','내 물감판');
      mural(work,paint,state.drops,cell=>{
        if(!alive())return;
        const at=state.drops.indexOf(cell);
        if(at>=0)state.drops.splice(at,1);
        else if(state.drops.length<CT.inkLimit)state.drops.push(cell);
        else{message('물감을 다 썼어요. 옮기고 싶은 방울을 다시 누르세요.');return}
        change();
        message('');
        drawPaintBoard();
        controls.querySelector('button[data-tile="'+cell+'"]').focus({preventScroll:true});
        if(CT.artSolved(state.drops)){
          message('견본과 같은 무늬예요.');
          solve(750);
        }else if(state.drops.length===CT.inkLimit)incorrect('견본과 다른 칸을 찾아 방울을 옮겨 보세요.');
      });
      element(controls,'p','남은 물감 '+(CT.inkLimit-state.drops.length)+'방울');
      if(!hasSample)element(controls,'p','작업대에서 견본을 찾아 가져오세요.');
    }
  }
  return {open,clue};
})();
