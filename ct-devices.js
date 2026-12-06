'use strict';

const CT = (() => {
  const artWidth=4, inkLimit=7;
  const signal=['길','짧','짧','길','길'];
  const tickets=[
    {name:'윤서',class:'5-2',id:'A17',time:'14:10'},
    {name:'민준',class:'5-2',id:'B24',time:'14:25'}
  ];
  const fields={name:'이름',class:'반',id:'접수번호',time:'입장 시각'};
  const posters=['별','달'];
  const cups=['왼쪽','가운데','오른쪽'];
  const clues={
    powerNote:['봉투 속 점검 쪽지','출입 패드에서 각 가로줄과 세로줄에 켜진 불이 짝수 개여야 합니다.','불 하나가 반대로 표시되고 있어요.'],
    printSamples:['작업대의 완성 견본','파란 칸을 견본과 똑같이 칠하세요. 흰 칸은 그대로 두세요.'],
    printRule:['물감 한 방울','한 칸에 물감을 떨어뜨리면 그 칸과 바로 위아래 칸도 함께 칠해져요.'],
    get railNote(){
      const [first,second]=recordedCups();
      return ['구슬 레일 실험','구슬 두 개를 하나씩 굴렸다. 어느 컵에 들어갔는지는 적었는데, 처음에 어느 길을 열었는지는 못 적었다.','첫 번째 구슬 → '+first+' 컵','두 번째 구슬 → '+second+' 컵'];
    },
    broadcastRules:['방송 암호표','짧은 빛 하나 · 급식 안내','긴 빛 + 짧은 빛 · 날씨','긴 빛 + 긴 빛 · 신청곡'],
    broadcastLog:['신호등 수신 기록','긴 빛 · 짧은 빛 · 짧은 빛 · 긴 빛 · 긴 빛'],
    joinGuide:['사진부 게시판','사진 두 장을 맞대면 가장자리에서 잘렸던 물건이 하나로 이어져요.'],
    photoDesk:['사진부 컴퓨터','복도 사진 다섯 장을 찾았어요. 문 옆 제어판으로 보냈어요.'],
    printJobs:['오늘의 주문서','별 포스터 한 장, 달 포스터 한 장.','세 번째 차례가 끝날 때 두 장 모두 인쇄되어야 합니다.'],
    printManual:['기계 안내','한 기계는 한 차례에 한 장을 처리합니다.','스캔이 끝난 포스터는 다음 차례부터 인쇄할 수 있습니다.'],
    councilTickets:['나눠 준 접수증','윤서 · 5-2 · A17','민준 · 5-2 · B24'],
    councilNotice:['전광판 운영 약속','복도에는 이름을 공개하지 않습니다.','각자 접수증을 보고 자기 입장 시각을 찾을 수 있어야 합니다.']
  };

  function fresh(kind){
    switch(kind){
      case 'classroom':return {cell:null};
      case 'music':return {digits:[0,0],overlay:false};
      case 'art':return {drops:[]};
      case 'science':return {top:null,lower:null};
      case 'broadcast':return {channels:[]};
      case 'computer':return {photos:[]};
      case 'lobby':return {steps:[],strokes:[],pen:'blue'};
      case 'print':return {jobs:Array(6).fill('')};
      case 'council':return {columns:[]};
    }
  }
  function parity(cell){
    if(!Number.isInteger(cell)||cell<0||cell>=16)return false;
    const lights=schoolQuestion.lights;
    const bits=Array.from(lights.join(''),Number);
    bits[cell]=1-bits[cell];
    return lights.every((_,i)=>[bits.slice(i*4,i*4+4),bits.filter((v,k)=>k%4===i)].every(line=>line.reduce((a,b)=>a+b,0)%2===0));
  }
  function paintCells(drops){
    const cells=new Set();
    for(const cell of drops){
      for(const i of [cell-artWidth,cell,cell+artWidth])if(i>=0&&i<artWidth*schoolQuestion.art.length)cells.add(i);
    }
    return cells;
  }
  function artSolved(drops){
    if(drops.length!==inkLimit)return false;
    const paint=paintCells(drops);
    return [...schoolQuestion.art.join('')].every((v,i)=>paint.has(i)===(v==='#'));
  }
  function marblePath(top,lower){
    if(top==='right')return {cup:cups[2],nextTop:'left',nextLower:lower,lowerVisited:false};
    return {cup:cups[lower==='left'?0:1],nextTop:'right',nextLower:lower==='left'?'right':'left',lowerVisited:true};
  }
  function experiment(top,lower){
    const first=marblePath(top,lower);
    return [first,marblePath(first.nextTop,first.nextLower)];
  }
  function recordedCups(){
    return experiment(schoolQuestion.top,schoolQuestion.lower).map(step=>step.cup);
  }
  // The boundaries are numbered from the classroom (0) to the entrance (5).
  function photoBreak(order){
    const photos=schoolQuestion.photos;
    if(order.length!==photos.length||new Set(order).size!==photos.length||
       order.some(id=>!Number.isInteger(id)||!photos[id]))return 0;
    let edge='classroom';
    for(const [i,id] of order.entries()){
      if(photos[id].left!==edge)return i;
      edge=photos[id].right;
    }
    return edge==='exit'?-1:photos.length;
  }
  function schedule(jobs){
    const scanned=new Set(),printed=new Set();
    for(let t=0;t<3;t++){
      const scan=jobs[2*t],print=jobs[2*t+1];
      if(print&&!scanned.has(print))return (t+1)+'차례에는 '+print+' 포스터의 스캔이 아직 끝나지 않았어요.';
      if(print&&printed.has(print))return print+' 포스터를 두 번 인쇄했어요.';
      if(scan&&scanned.has(scan))return scan+' 포스터를 두 번 스캔했어요.';
      if(print)printed.add(print);
      if(scan)scanned.add(scan);
    }
    return printed.size===2?'':'세 차례 안에 별과 달을 한 장씩 인쇄하세요.';
  }
  function validList(list,allowed,max){
    return Array.isArray(list)&&list.length<=max&&list.every(x=>allowed.includes(x));
  }
  function restore(kind,s,base){
    if(!s||typeof s!=='object')return base;
    switch(kind){
      case 'classroom': if(Number.isInteger(s.cell)&&s.cell>=0&&s.cell<16)base.cell=s.cell;break;
      case 'music':
        if(Array.isArray(s.digits)&&s.digits.length===2&&s.digits.every(n=>Number.isInteger(n)&&n>=0&&n<=9))base.digits=s.digits.slice();
        base.overlay=s.overlay===true;break;
      case 'art':
        if(Array.isArray(s.drops)&&s.drops.length<=inkLimit&&new Set(s.drops).size===s.drops.length&&s.drops.every(n=>Number.isInteger(n)&&n>=0&&n<schoolQuestion.art.length*artWidth))base.drops=s.drops.slice();
        break;
      case 'science':
        if(!Object.hasOwn(s,'top'))break;
        if(['left','right'].includes(s.top))base.top=s.top;
        if(['left','right'].includes(s.lower))base.lower=s.lower;
        break;
      case 'broadcast':if(validList(s.channels,Object.keys(BROADCAST_COMMANDS),3))base.channels=s.channels.slice();break;
      case 'computer':
        if(validList(s.photos,[0,1,2,3,4],5)&&new Set(s.photos).size===s.photos.length)base.photos=s.photos.slice();
        break;
      case 'lobby':
        if(validList(s.steps,[1,2,3,4,5,6],1))base.steps=s.steps.slice();
        if(s.pen==='yellow')base.pen='yellow';
        if(Array.isArray(s.strokes)){
          for(const stroke of s.strokes){
            const points=stroke?.points;
            if((stroke?.color==='blue'||stroke?.color==='yellow')&&Array.isArray(points)&&points.length>=4&&
               points.length%2===0&&points.every(n=>Number.isInteger(n)&&n>=-1000&&n<=2000)){
              base.strokes.push({color:stroke.color,points:points.slice()});
            }
          }
        }
        break;
      case 'print':if(validList(s.jobs,['',...posters],6)&&s.jobs.length===6)base.jobs=s.jobs.slice();break;
      case 'council':if(validList(s.columns,Object.keys(fields),2)&&new Set(s.columns).size===s.columns.length)base.columns=s.columns.slice();break;
    }
    return base;
  }
  return {get lights(){return schoolQuestion.lights},get artRows(){return schoolQuestion.art},
    artWidth,inkLimit,paintCells,artSolved,signal,tickets,fields,posters,cups,clues,fresh,restore,parity,experiment,recordedCups,photoBreak,schedule};
})();
