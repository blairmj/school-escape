'use strict';

// Keep the original 22 boards readable for games already in progress.
const SchoolQuestions = (() => {
  const originalArt=['#.#.','###.','.##.','###.','####','#.##'];
  // Clock hands, paint columns (left to right), ball pickup, loan number.
  const forms=[
    [4,12,'0123','DBAE',61], [3,7,'1032','BDEA',54], [8,5,'2301','CAEF',57],
    [7,4,'3021','EACB',49], [5,9,'1203','AECF',62], [8,7,'0312','DCBE',52],
    [2,11,'2130','BEAD',59], [9,7,'3210','CDBA',48], [5,11,'1320','EBDA',55],
    [8,3,'0231','ADFC',60], [7,12,'3102','DACB',47], [3,11,'2013','BAEC',58],
    [4,8,'3201','ECAD',53], [7,9,'1023','CABE',63], [3,5,'2310','ACDB',50],
    [8,11,'0132','BACE',56], [2,9,'3012','EDBC',46], [7,5,'2103','CFEA',54],
    [4,11,'1230','DAEB',60], [8,9,'0321','CEBA',52], [7,2,'2031','AEBD',58],
    [5,12,'3120','BFDC',49]
  ];
  const scoreSets=[
    [[9,6],[12,3],[2,4],[7,11]], [[8,5],[1,4],[3,8],[6,10]],
    [[7,10],[2,5],[4,9],[1,3]], [[8,11],[4,7],[2,6],[3,5]]
  ];
  const motifs=arrangements(['clock','plant','globe','umbrella','trophy'],3);
  // A repeated object gives two possible neighbours. Only one leaves a path to the entrance.
  const seamPatterns=[[0,1,0,2],[0,1,2,0],[2,0,1,0]];
  const photoForms=arrangements([0,1,2,3,4])
    .filter(order=>order.filter((id,position)=>id!==position).length>=4)
    .flatMap(photoOrder=>seamPatterns.map((_,pattern)=>({photoOrder,pattern})));
  function hallway(form,random){
    const items=pick(motifs,random);
    const seams=['classroom',...seamPatterns[form.pattern].map(i=>items[i]),'exit'];
    const photos=[];
    form.photoOrder.forEach((id,i)=>{photos[id]={left:seams[i],right:seams[i+1]}});
    return {...form,photos};
  }
  // Adjacent switches share a lane unless listed in gaps. Each board uses two one-way lanes.
  // Start positions and answers are inferred by playing, never assigned by the question bank.
  const floorForms=[
    {gaps:[[3,7],[6,7],[10,14]],arrows:[[14,13],[7,8]]},
    {gaps:[[2,3],[5,6],[9,10]],arrows:[[12,8],[14,13]]},
    {gaps:[[2,6],[3,7],[10,14],[11,12]],arrows:[[3,4],[10,11]]},
    {gaps:[[2,6],[5,9],[10,14]],arrows:[[13,14],[11,7]]},
    {gaps:[[2,3],[5,6],[7,8]],arrows:[[4,8],[11,10]]},
    {gaps:[[5,6],[7,8],[10,14]],arrows:[[5,9],[11,10]]},
    {gaps:[[6,10],[11,15],[8,12]],arrows:[[12,16],[5,1]]},
    {gaps:[[6,7],[11,12],[14,15]],arrows:[[15,16],[2,1]]}
  ].map((layout,boardId)=>({...layout,boardId}));
  // 기존 회수표의 앞 세 공을 사용한다. 맨 오른쪽 F가 첫 공이었던 표는
  // 처음 두 공을 바꿔 비밀번호의 첫 자리가 0이 되지 않게 한다.
  function lockerSlip([first,second,third]){
    return first==='F'?[second,first,third]:[first,second,third];
  }
  const sets=forms.map(([hour,minuteMark,columns,pickup,loan],id)=>{
    const error=(9+7*id)%16,correct=['1100','0110','0011','1001'];
    const lights=correct.map((_,row)=>Array.from({length:4},(_,col)=>{
      const bit=Number(correct[(row+id)%4][(col+Math.floor(id/4))%4]);
      return row*4+col===error?1-bit:bit;
    }).join(''));
    const art=(id%2?originalArt.slice().reverse():originalArt).map(row=>[...columns].map(c=>row[c]).join(''));
    const clock={hour,minuteMark};
    // A record must demonstrate the rule without giving away the actual dial number.
    const score=scoreSets.slice(id%4).concat(scoreSets.slice(0,id%4))
      .find(pairs=>pairs.every(([a,b])=>a*b!==hour*minuteMark)).map(([a,b])=>({a,b,value:a*b}));
    const top=id%3===2?'right':'left',lower=id%3===1?'right':'left';
    const album=hallway(photoForms[id*7%photoForms.length],randomFrom(id+1));
    return {id,error,lights,clock,score,art,pickup:lockerSlip(pickup),loan,top,lower,...album,...floorForms[id%floorForms.length]};
  });
  function get(id){return Number.isInteger(id)&&sets[id]?sets[id]:sets[0]}

  function arrangements(items, length = items.length) {
    if (length === 0) return [[]];
    return items.flatMap((item, index) =>
      arrangements(items.filter((_, i) => i !== index), length - 1).map(tail => [item, ...tail])
    );
  }
  function pick(items, random) { return items[Math.floor(random() * items.length)] }
  const columns = arrangements([0, 1, 2, 3]);
  const hands = Array.from({length:12}, (_, i) => i + 1);
  const clocks = hands.flatMap(hour => hands
    .filter(mark => mark !== hour && hour * mark >= 10 && hour * mark <= 99 && !(hour === 6 && mark === 12))
    .map(minuteMark => ({clock:{hour, minuteMark}})));

  // Columns never affect one another. Reordering and reflecting them preserves
  // the unique seven-drop solution of the approved paint board.
  const paintings = new Map();
  for (const order of columns) {
    for (let flips = 0; flips < 16; flips++) {
      const art = originalArt.map((_, row) => order.map((col, i) =>
        originalArt[(flips & (1 << i)) ? originalArt.length - 1 - row : row][col]
      ).join(''));
      paintings.set(art.join(''), {art});
    }
  }
  const banks = {
    classroom:Array.from({length:16}, (_, error) => ({error})),
    music:clocks,
    art:[...paintings.values()],
    // Preserve the variant indexes used by saved games and shared v1 links.
    sports:arrangements([...'ABCDEF'], 4).filter(balls => balls.join('') !== 'FEDC').map(order => ({pickup:lockerSlip(order)})),
    library:Array.from({length:18}, (_, i) => ({loan:46 + i})),
    science:['left', 'right'].flatMap(top => ['left', 'right'].map(lower => ({top, lower}))),
    lobby:floorForms
  };

  function differentAnswer(room, a, b) {
    switch (room) {
      case 'classroom': return a.error !== b.error;
      case 'music': return a.clock.hour * a.clock.minuteMark !== b.clock.hour * b.clock.minuteMark;
      case 'art': return a.art.join('') !== b.art.join('');
      case 'sports': return a.pickup.join('') !== b.pickup.join('');
      case 'library': return a.loan !== b.loan;
      case 'science': return a.top !== b.top || a.lower !== b.lower;
      case 'lobby': return a.boardId!==b.boardId;
    }
  }
  function drawRoom(room, previous, random = Math.random) {
    const options = banks[room];
    const eligible = previous ? options.filter(item => differentAnswer(room, item, previous)) : options;
    const variant = options.indexOf(pick(eligible, random));
    return {variant, detail:Math.floor(random() * 0x100000000)};
  }
  // Shared links use a separate reproducible stream for each named room.
  // Keep this v1 mapping stable for links that teachers have already shared.
  function randomFrom(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let n = Math.imul(state ^ (state >>> 15), state | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return ((n ^ (n >>> 14)) >>> 0) / 0x100000000;
    };
  }
  function sharedRandom(key, room) {
    let hash = 2166136261;
    for (const ch of key + '/' + room) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
    return randomFrom(hash);
  }
  function sharedRoom(room, key) { return drawRoom(room, null, sharedRandom(key, room)) }
  function forRoom(room, choice, legacyId) {
    const variant = choice?.variant;
    if (!Number.isInteger(variant) || !Number.isInteger(choice.detail) ||
        choice.detail < 0 || choice.detail >= 0x100000000 || !banks[room]?.[variant]) return get(legacyId);
    const question = {...banks[room][variant]};
    const random = randomFrom(choice.detail);
    if (room === 'classroom') {
      const rows = pick(columns, random), cols = pick(columns, random);
      const base = ['1100','0110','0011','1001'];
      question.lights = rows.map((r, y) => cols.map((c, x) =>
        y * 4 + x === question.error ? 1 - Number(base[r][c]) : base[r][c]
      ).join(''));
    } else if (room === 'music') {
      const answer = question.clock.hour * question.clock.minuteMark;
      const examples = scoreSets.filter(group => group.every(([a, b]) => a * b !== answer));
      question.score = pick(examples, random).map(([a, b]) => ({a, b, value:a * b}));
    }
    return question;
  }
  function drawRooms(previous, sharedKey, random = Math.random) {
    const choices = {};
    const hasPrevious = previous.roomPicks || Number.isInteger(previous.questionSet) || previous.escapeTimer;
    for (const room of Object.keys(banks)) {
      if (sharedKey) choices[room] = sharedRoom(room, sharedKey);
      else {
        const prior = hasPrevious ? forRoom(room, previous.roomPicks?.[room], previous.questionSet) : null;
        choices[room] = drawRoom(room, prior, random);
      }
    }
    return choices;
  }
  return {get, drawRoom, sharedRoom, drawRooms, forRoom, randomFrom, count:sets.length};
})();
let schoolQuestion=SchoolQuestions.get(0);
