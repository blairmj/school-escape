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
  function seq(host,values){
    const row=element(host,'div',undefined,'ct-seq');
    values.forEach(value=>element(row,'span',value));
    return row;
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
  function lamps(host){
    const row=element(host,'div',undefined,'ct-signal');
    row.setAttribute('aria-label','수신 순서');
    const nodes=CT.signal.map(length=>element(row,'span',length==='길'?'길게':'짧게',length==='길'?'long':'short'));
    let play=0;
    button(host,'신호 재생',()=>{
      const id=++play;let time=0;
      nodes.forEach((el,i)=>{
        const duration=CT.signal[i]==='길'?650:260;
        setTimeout(()=>{if(id===play&&el.isConnected)el.classList.add('active')},time);
        setTimeout(()=>{if(id===play)el.classList.remove('active')},time+duration);
        time+=duration+180;
      });
      nodes.forEach(el=>el.classList.remove('active'));
    });
  }
  function clue(id,host){
    const lines=CT.clues[id];
    if(!lines)return;
    if(id==='printSamples')targetMural(host);
    else if(id==='railNote'){
      const page=element(host,'article',undefined,'rail-journal');
      element(page,'h2',lines[0]);
      for(const text of lines.slice(1))element(page,'p',text);
    }
    else if(id==='printRule'){
      element(host,'p',lines[1]);
      const demo=element(host,'div',undefined,'ink-demo');
      for(let i=0;i<3;i++)element(demo,'span',i===1?'●':'');
    }else if(id==='recordA'){
      const table=element(host,'table',undefined,'pad-log');
      table.setAttribute('aria-label',lines[0]);
      const headings=table.createTHead().insertRow();
      for(const label of CT.padLog[0])element(headings,'th',label).scope='col';
      const body=table.createTBody();
      for(const pair of CT.padLog.slice(1)){
        const row=body.insertRow();
        for(const signs of pair)element(row,'td',signs);
      }
    }else if(id==='broadcastLog')lamps(host);
    else if(id==='broadcastRules'){
      const list=element(host,'div',undefined,'ct-codebook');
      for(const {label,code} of Object.values(BROADCAST_COMMANDS)){element(list,'b',code.split(' ').map(v=>v==='길'?'━':'•').join(' '));element(list,'span',label+' ('+code+')')}
    }else for(const text of lines.slice(1))element(host,'p',text);
  }
  const rollTime=2100,restTime=650;
  function railSvg(top,lower,ball=0,cup=null){
    const towards=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
    const above=[150,43],below=[98,87],ends=[[36,151],[145,151],[254,151]];
    const line=(a,b,color,width,extra='')=>'<path d="M'+a.join(' ')+' L'+b.join(' ')+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round" '+extra+'/>';
    const start=[150,9];
    const route=top==='right'?[start,above,ends[2]]:[start,above,below,ends[lower==='left'?0:1]];
    const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
    const length=route.slice(1).reduce((sum,p,i)=>sum+distance(route[i],p),0);
    const afterGate=lengthToGate=>Math.round((lengthToGate+8)/length*rollTime)+'ms';
    function fork(gate,at,left,right,side,flipTime){
      const tracks=line(at,left,'#a2b1c1',10)+line(at,right,'#a2b1c1',10);
      const hits=[['left',left],['right',right]].map(([dir,end])=>line(towards(at,end,.20),towards(at,end,.85),'transparent',19,
        'data-rail-gate="'+gate+'" data-side="'+dir+'"')).join('');
      const hinge='<circle data-rail-gate="'+gate+'" cx="'+at[0]+'" cy="'+at[1]+'" r="7" fill="#fff" stroke="#344e65" stroke-width="2.5"/>';
      if(!side)return tracks+hits+hinge;
      function markers(go,stop){
        const arrow=towards(at,go,.48),bar=towards(at,stop,.32);
        const rot=Math.atan2(go[1]-at[1],go[0]-at[0])*180/Math.PI;
        const blockAngle=Math.atan2(stop[1]-at[1],stop[0]-at[0])*180/Math.PI;
        return line(at,go,'#126e72',7)+
          '<path d="M-7 -6 L4 0 L-7 6" fill="none" stroke="white" stroke-width="3" transform="translate('+arrow+') rotate('+rot+')"/>'+
          '<g transform="translate('+bar+') rotate('+blockAngle+')"><path d="M0 -8V8" stroke="#fff" stroke-width="8"/><path d="M0 -8V8" stroke="#b63438" stroke-width="5"/></g>';
      }
      const go=side==='left'?left:right,stop=side==='left'?right:left;
      let directions=markers(go,stop);
      if(ball&&flipTime){
        const swap=(from,to,art)=>'<g opacity="'+from+'"><set attributeName="opacity" to="'+to+'" begin="'+flipTime+'" fill="freeze"/>'+art+'</g>';
        directions=swap(1,0,directions)+swap(0,1,markers(stop,go));
      }
      return tracks+directions+hits+hinge;
    }
    const chute=ends.map(([x,y],i)=>'<path d="M'+(x-16)+' '+(y-3)+'l3 12h26l3-12" fill="'+(cup===CT.cups[i]?'#f9ca65':'#e8ecee')+'" stroke="#44596b" stroke-width="2"/><text x="'+x+'" y="177" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#21384a">'+CT.cups[i]+'</text>').join('');
    const travel='M'+route.map(p=>p.join(' ')).join(' L');
    const moving=ball?'<g><animateMotion dur="'+rollTime+'ms" fill="freeze" path="'+travel+'"/><circle r="8" fill="'+(ball===1?'#fff':'#c0dbff')+'" stroke="#1f3557" stroke-width="2"/><text y="3.5" text-anchor="middle" fill="#182e48" font-family="sans-serif" font-size="10">'+ball+'</text></g>':'';
    const direction=dir=>dir==='left'?'왼쪽 열림':dir==='right'?'오른쪽 열림':'미설정';
    const upperTime=afterGate(distance(start,above)),lowerTime=top==='left'?afterGate(distance(start,above)+distance(above,below)):null;
    return '<svg xmlns="http://www.w3.org/2000/svg" class="ct-rail" viewBox="0 0 300 187" role="img" aria-label="위 갈림판 '+direction(top)+', 아래 갈림판 '+direction(lower)+'"><rect width="300" height="187" rx="8" fill="#edf4f8"/>'+line(start,above,'#52697c',7)+fork('top',above,below,ends[2],top,upperTime)+fork('lower',below,ends[0],ends[1],lower,lowerTime)+
      '<g fill="#334b60" font-size="12" font-family="sans-serif" text-anchor="end"><text x="138" y="35">위</text><text x="87" y="80">아래</text></g>'+chute+moving+'</svg>';
  }
  function railWorkbench(host,state,{hasRailLog,change,record,alive,solve,message,spendRailMiss}){
    element(host,'p','구슬이 한 번 지나가면 그 갈림판만 돌아가요. 열린 길은 닫히고 반대쪽 길이 열려요.','rail-rule');
    const diagram=element(host,'div',undefined,'rail-diagram');
    diagram.innerHTML=railSvg(state.top,state.lower);
    if(!hasRailLog){
      element(host,'p','레일 앞에 놓인 노란 관찰 일지를 펼쳐 보세요.','rail-legend');return;
    }
    const target=CT.recordedCups();
    const table=element(host,'table',undefined,'rail-results');
    table.setAttribute('aria-label','구슬이 도착한 컵 비교');
    const head=table.createTHead().insertRow();
    for(const label of ['도착한 컵','첫 번째 구슬','두 번째 구슬'])element(head,'th',label).scope='col';
    const body=table.createTBody();
    function resultRow(label,values){
      const row=body.insertRow();element(row,'th',label).scope='row';
      return values.map(v=>element(row,'td',v));
    }
    resultRow('관찰 일지',target);
    const observed=resultRow('이번 실험',['—','—']);
    const controls=element(host,'div',undefined,'rail-gates'),switches=[];
    let busy=false;
    for(const [gate,name] of [['top','위 갈림판'],['lower','아래 갈림판']]){
      const field=element(controls,'fieldset');element(field,'legend',name);
      for(const [side,label] of [['left','왼쪽'],['right','오른쪽']]){
        const choice=button(field,label,()=>select(gate,side),{pressed:state[gate]===side});
        switches.push({gate,side,choice});
      }
    }
    const submit=element(host,'div',undefined,'ct-buttons rail-submit');
    const roll=button(submit,'구슬 두 개 굴리기',test,{cls:'primary'});
    const cost=element(submit,'small','순서가 틀리면 −'+RAIL_MISS_SECONDS+'초');
    cost.id='railCost';roll.setAttribute('aria-describedby',cost.id);
    function refresh(){
      for(const {gate,side,choice} of switches){
        choice.setAttribute('aria-pressed',String(state[gate]===side));choice.disabled=busy;
      }
      roll.disabled=busy||!state.top||!state.lower;
    }
    function clearResults(){
      for(const cell of observed){cell.textContent='—';delete cell.dataset.match}
    }
    function select(gate,side){
      if(busy||!alive()||state[gate]===side)return;
      state[gate]=side;change();clearResults();message('');
      diagram.innerHTML=railSvg(state.top,state.lower);refresh();
    }
    diagram.addEventListener('click',event=>{
      const part=event.target.closest('[data-rail-gate]');
      if(part){const gate=part.dataset.railGate;select(gate,part.dataset.side||(state[gate]==='left'?'right':'left'))}
    });
    async function test(){
      if(busy||!alive()||!state.top||!state.lower)return;
      busy=true;clearResults();refresh();
      let {top,lower}=state;
      const steps=CT.experiment(top,lower);
      record('rail',top+','+lower);
      const misses=steps.flatMap((step,i)=>step.cup===target[i]?[]:[(i+1)+'번']);
      // Commit the pair once, so closing the panel during playback cannot undo a submitted answer.
      if(misses.length&&!spendRailMiss()){
        busy=false;refresh();
        if(alive())message('시간을 저장하지 못했어요. 다시 시도해 주세요.');
        return;
      }
      for(const [i,step] of steps.entries()){
        diagram.innerHTML=railSvg(top,lower,i+1);message((i+1)+'번 구슬을 굴려요.');
        await new Promise(done=>setTimeout(done,rollTime+90));if(!alive())return;
        top=step.nextTop;lower=step.nextLower;
        diagram.innerHTML=railSvg(top,lower,0,step.cup);
        observed[i].textContent=step.cup;observed[i].dataset.match=String(step.cup===target[i]);
        message((i+1)+'번 구슬이 '+step.cup+' 컵에 도착했어요. '+(step.lowerVisited?'두 갈림판이 모두':'위 갈림판만')+' 돌아갔어요.');
        await new Promise(done=>setTimeout(done,restTime));if(!alive())return;
      }
      if(!misses.length){message('두 구슬 모두 관찰 일지와 같아요. 문이 열립니다!');solve(700);return}
      busy=false;diagram.innerHTML=railSvg(state.top,state.lower);refresh();
      message(misses.join('·')+' 구슬의 컵이 일지와 달라요. '+RAIL_MISS_SECONDS+'초가 줄었어요.');
    }
    refresh();
  }
  function open(kind,state,host,{save,solve,active,update,record,hasSample,hasNote,hasRailLog,walkToDevice,spendRailMiss},command){
    const controls=element(host,'div',undefined,'ct-controls');
    const status=element(host,'p','', 'ct-feedback');
    status.setAttribute('role','status');
    const alive=()=>host.isConnected&&active();
    const message=s=>{status.textContent=s};
    const incorrect=text=>{record('wrong');message(text)};
    const change=()=>{save();update()};
    const group=()=>element(controls,'div',undefined,'ct-buttons');
    const confirm=(label,fn)=>button(group(),label,()=>{if(alive())fn()},{cls:'primary'});
    const again=(label,fn)=>button(group(),label,()=>{if(alive()){fn();message('');change();draw()}});
    if(kind==='science'){railWorkbench(controls,state,{hasRailLog,change,record,alive,solve,message,spendRailMiss});return}
    if(kind==='cardDrawer'){
      const tray=element(controls,'div',undefined,'recovery-cards');
      tray.setAttribute('role','group');tray.setAttribute('aria-label','서랍 속 카드');
      for(const card of CT.cards){
        const chip=button(tray,[...card].join(' '),()=>{
          if(!alive())return;
          state.card=card;state.wasRead=false;change();
          for(const other of tray.children)other.setAttribute('aria-pressed',String(other===chip));
          insert.parentElement.hidden=false;message([...card].join(' ')+' 카드를 챙겼어요.');
        },{label:card+' 카드 가져가기',pressed:card===state.card});
        chip.dataset.command=card;
      }
      const insert=confirm('출입 패드에 꽂기',()=>walkToDevice('lock'));
      insert.parentElement.hidden=!state.card;
      return;
    }
    if(kind==='computer'){
      const display=element(controls,'div',undefined,'recovery-screen');
      element(display,'span','패드 화면');
      if(!state.card){
        element(display,'strong','카드를 기다리는 중');
        element(controls,'p','교실 뒤쪽 컴퓨터에 카드를 어디에 두었는지 적혀 있어요.');
        return;
      }
      const reading=CT.readCard(state.card);
      element(display,'output',[...reading].join(' '));
      state.wasRead=true;record('test',state.card);
      if(reading===schoolQuestion.code){
        update();message('복구 신호가 맞아요. 문이 열립니다!');solve(700);
      }else{
        change();incorrect('복구 신호와 달라요. 다른 카드를 골라 보세요.');
        confirm('서랍으로 돌아가기',()=>walkToDevice('cardDrawer'));
      }
      return;
    }
    function draw(){
      controls.replaceChildren();
      if(kind==='classroom'){
        const bits=Array.from(CT.lights.join(''),Number);
        board(controls,bits,i=>{
          if(!alive())return;
          if(!hasNote){message('먼저 책상 위 봉투에서 점검 쪽지를 꺼내 보세요.');return}
          state.cell=i;change();
          if(CT.parity(i)){const btn=controls.querySelectorAll('button')[i];btn.textContent=bits[i]?'○':'●';btn.setAttribute('aria-pressed',String(!bits[i]));solve(300)}
          else incorrect('아직 불이 홀수 개 켜진 줄이 있어요. 가로줄과 세로줄을 하나씩 세어 보세요.');
        });
      }else if(kind==='art'){
        const paint=CT.paintCells(state.drops);
        const pair=element(controls,'div',undefined,'ink-pair');
        if(hasSample){
          const sample=element(pair,'figure');element(sample,'figcaption','작업대 견본');targetMural(sample);
        }
        const work=element(pair,'figure');element(work,'figcaption','내 물감판');
        mural(work,paint,state.drops,i=>{
          if(!alive())return;
          const at=state.drops.indexOf(i);
          if(at>=0)state.drops.splice(at,1);
          else if(state.drops.length<CT.inkLimit)state.drops.push(i);
          else{message('물감을 다 썼어요. 옮기고 싶은 방울을 다시 누르세요.');return}
          change();message('');draw();
          if(CT.artSolved(state.drops)){message('견본과 같은 무늬예요.');solve(750);return}
          if(state.drops.length===CT.inkLimit)incorrect('견본과 다른 칸을 찾아 방울을 옮겨 보세요.');
        });
        element(controls,'p','남은 물감 '+(CT.inkLimit-state.drops.length)+'방울');
        if(!hasSample)element(controls,'p','작업대에서 완성 견본을 찾아보세요.');
        if(state.drops.length)again('마지막 방울 지우기',()=>state.drops.pop());
      }else if(kind==='broadcast'){
        const order=element(controls,'ol',undefined,'ct-seq ct-broadcast-order');
        order.setAttribute('aria-label','방송 순서');
        ['첫 방송','두 번째','세 번째'].forEach((label,i)=>{
          const slot=element(order,'li');
          element(slot,'small',label);element(slot,'strong',BROADCAST_COMMANDS[state.channels[i]]?.label??'―');
        });
        const keys=group();
        for(const [id,{label}] of Object.entries(BROADCAST_COMMANDS))button(keys,label,()=>addChannel(id),{disabled:state.channels.length>=3});
        again('마지막 방송 빼기',()=>state.channels.pop());
        confirm('방송 시작',()=>{
          const decoded=state.channels.map(id=>BROADCAST_COMMANDS[id].code).join(' ');
          if(state.channels.length===3&&decoded===CT.signal.join(' '))solve();
          else if(state.channels.length<3)message('아직 빈 방송 자리가 있어요.');
          else incorrect('고른 방송을 불빛으로 바꾸면, 신호등에서 본 순서와 같을까요?');
        });
      }else if(kind==='print'){
        const grid=element(controls,'div',undefined,'ct-jobs');
        for(const t of ['차례','스캐너','프린터'])element(grid,'strong',t);
        for(let i=0;i<3;i++){
          element(grid,'span',(i+1)+'차례');
          for(let k=0;k<2;k++){
            const index=2*i+k,select=element(grid,'select');select.setAttribute('aria-label',(i+1)+'차례 '+(k?'프린터':'스캐너'));
            for(const value of ['',...CT.posters]){const o=element(select,'option',value?value+' 포스터':'쉬기');o.value=value}
            select.value=state.jobs[index];select.onchange=()=>{if(alive()){state.jobs[index]=select.value;message('');change()}};
          }
        }
        confirm('작업표 실행',()=>{const error=CT.schedule(state.jobs);if(error)incorrect(error);else{message('별 한 장, 달 한 장 인쇄 완료');solve(480)}});
      }else if(kind==='council'){
        const keys=group();
        for(const [id,label] of Object.entries(CT.fields))button(keys,label,()=>{
          if(!alive())return;const i=state.columns.indexOf(id);
          if(i>=0)state.columns.splice(i,1);
          else if(state.columns.length<2)state.columns.push(id);
          else{message('선택한 항목을 하나 눌러 빼고 바꾸세요.');return}
          change();message('');draw();
        },{pressed:state.columns.includes(id)});
        const preview=element(controls,'table',undefined,'ct-display');
        const header=preview.createTHead().insertRow(),body=preview.createTBody();
        const cols=[0,1].map(i=>state.columns[i]);
        for(const id of cols)element(header,'th',CT.fields[id]??'―');
        for(const ticket of CT.tickets){const row=body.insertRow();for(const id of cols)element(row,'td',ticket[id]??'―')}
        confirm('전광판 게시',()=>{
          if(state.columns.includes('name'))incorrect('복도에서 누구나 이름을 볼 수 있어요. 운영 약속을 확인하세요.');
          else if(!state.columns.includes('time'))incorrect('입장할 시각이 보이지 않아요.');
          else if(!state.columns.includes('id'))incorrect('두 학생은 같은 반이에요. 각자 자기 줄을 찾을 수 있을까요?');
          else solve(450);
        });
      }
    }
    function addChannel(id){if(alive()&&state.channels.length<3){state.channels.push(id);change();message('');draw()}}
    draw();if(kind==='broadcast'&&BROADCAST_COMMANDS[command])addChannel(command);
  }
  return {open,clue,railSvg};
})();
