const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function gameContext(){
  const data=new Map();
  const ctx=vm.createContext({localStorage:{
    getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)
  }});
  for(const file of ['school-questions.js','school-puzzles.js','ct-devices.js','review-rooms.js']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx);
  }
  return ctx;
}

function paintSolution(ct){
  const answer=[];
  for(let col=0;col<ct.artWidth;col++){
    const matches=[];
    for(let mask=0;mask<2**ct.artRows.length;mask++){
      const drops=ct.artRows.flatMap((_,row)=>mask&(1<<row)?[row*ct.artWidth+col]:[]);
      const painted=ct.paintCells(drops);
      if(ct.artRows.every((line,row)=>painted.has(row*ct.artWidth+col)===(line[col]==='#')))matches.push(drops);
    }
    matches.sort((a,b)=>a.length-b.length);
    assert.ok(matches.length);
    assert.notEqual(matches[0].length,matches[1]?.length,'there is a unique minimum for each column');
    answer.push(...matches[0]);
  }
  return answer;
}

test('saved games from each of the original 22 sets still agree with their clues',()=>{
  const ctx=gameContext(),{bank,ct,puzzles}=vm.runInContext('({bank:SchoolQuestions,ct:CT,puzzles:SCHOOL_PUZZLES})',ctx);
  assert.equal(bank.count,22);
  for(let id=0;id<bank.count;id++){
    const q=vm.runInContext('schoolQuestion=SchoolQuestions.get('+id+')',ctx);
    assert.equal(bank.forRoom('classroom',undefined,id),q);
    const repair=Array.from({length:16},(_,i)=>i).filter(i=>ct.parity(i));
    assert.deepEqual(repair,[q.error]);
    const dial=q.clock.hour*q.clock.minuteMark;
    assert.ok(dial>=10&&dial<=99&&q.score.length===4);
    assert.ok(q.score.every(({a,b,value})=>value===a*b&&value!==dial));
    const paint=paintSolution(ct);
    assert.equal(paint.length,7);assert.ok(ct.artSolved(paint));
    let row=[...'ABCDEF'];
    const counts=q.pickup.map(ball=>{
      assert.ok(row.includes(ball));const remaining=row.filter(b=>b!==ball);
      const changed=remaining.filter((b,i)=>row.indexOf(b)!==i).length;
      row=remaining;return String(changed);
    });
    assert.deepEqual([...counts],[...puzzles.sports.answer]);
    for(let slot=0;slot<7;slot++){
      let first=true;
      const shelf=ctx.makeLibraryShelf(()=>{if(first){first=false;return (slot+.5)/7}return .999});
      assert.ok(ctx.validLibraryShelf(shelf));assert.equal(shelf[slot],q.loan);
      let low=0,high=6,book;
      for(let n=0;n<3;n++){
        const mid=(low+high)>>1;book=shelf[mid];
        if(book===q.loan)break;
        if(book<q.loan)low=mid+1;else high=mid-1;
      }
      assert.equal(book,q.loan);
    }
    assert.equal(ct.photoBreak(q.photoOrder),-1);
  }
});

const rooms=['classroom','music','art','sports','library','science','lobby'];
test('each lobby board has two distinct lights exactly one move from the same pad',()=>{
  const ctx=gameContext(),bank=vm.runInContext('SchoolQuestions',ctx);
  const answers=new Set(),boards=new Set();
  for(let variant=0;;variant++){
    const q=bank.forRoom('lobby',{variant,detail:variant});
    if(q.id!==undefined)break;
    assert.notEqual(q.blueStart,q.yellowStart);
    assert.ok(Number.isInteger(q.meeting)&&q.meeting>=1&&q.meeting<=6);
    for(const start of [q.blueStart,q.yellowStart]){
      assert.ok(Number.isInteger(start)&&start>=1&&start<=6);
      const a=start-1,b=q.meeting-1;
      assert.equal(Math.abs(a%3-b%3)+Math.abs(Math.floor(a/3)-Math.floor(b/3)),1);
    }
    const key=[q.blueStart,q.yellowStart,q.meeting].join('/');
    assert.ok(!boards.has(key));boards.add(key);answers.add(q.meeting);
  }
  assert.equal(answers.size,6);assert.equal(boards.size,20,'existing variant numbers all resolve to a one-step puzzle');
});

test('a single correct tile starts the meeting and opens the door when the lights arrive',()=>{
  const feedback={},controls={},effects=[];
  const run={found:[],device:{},solved:false};
  let doorsOpened=0;
  const ctx=vm.createContext({
    run,schoolQuestion:{blueStart:2,yellowStart:4,meeting:5},
    opening:false,finished:false,dialog:{open:false},movement:{},
    countdown:{check:()=>false},logPlay:()=>{},
    byId:id=>id==='floorFeedback'?feedback:controls,
    world:{viewingFloor:true,setDigits:(_device,effect)=>effects.push(effect)},
    solve:reveal=>{run.solved=true;reveal(()=>{doorsOpened++})}
  });
  const source=fs.readFileSync(path.join(__dirname,'..','lobby-game.js'),'utf8');
  const game=vm.runInContext(source+'\nLobbyGame',ctx);
  game.step(4);
  assert.equal(run.solved,false);
  assert.equal(effects[0].press,4);
  game.step(5);
  assert.equal(run.solved,true);
  assert.match(feedback.textContent,/5번/);
  game.step(5);
  assert.equal(effects.length,2);
  assert.equal(doorsOpened,0);
  effects[1].onMeeting();
  assert.equal(doorsOpened,1);
});

function solution(ctx,room,q) {
  ctx.q=q;
  const {ct,puzzles}=vm.runInContext('schoolQuestion=q; ({ct:CT,puzzles:SCHOOL_PUZZLES})',ctx);
  switch(room){
    case 'classroom': {
      const repair=Array.from({length:16},(_,i)=>i).filter(i=>ct.parity(i));
      assert.deepEqual(repair,[q.error]);return q.error;
    }
    case 'music': {
      const code=q.clock.hour*q.clock.minuteMark;
      assert.ok(code>=10&&code<=99);
      assert.equal(q.score.length,4);
      assert.ok(q.score.every(({a,b,value})=>a*b===value&&value!==code));
      return code;
    }
    case 'art': {
      const drops=paintSolution(ct);
      assert.equal(drops.length,7);assert.ok(ct.artSolved(drops));return drops.join(',');
    }
    case 'sports': {
      let remaining=[...'ABCDEF'];
      const counts=Array.from(q.pickup,ball=>{
        const index=remaining.indexOf(ball);assert.ok(index>=0);
        remaining.splice(index,1);return remaining.length-index;
      });
      assert.equal(counts.length,4);assert.ok(counts.some(Boolean));
      assert.equal(counts.join(''),puzzles.sports.answer.join(''));return counts.join('');
    }
    case 'library': {
      const shelf=ctx.makeLibraryShelf(()=>.5);
      assert.ok(ctx.validLibraryShelf(shelf)&&shelf.includes(q.loan));return q.loan;
    }
    case 'science': return ct.recordedCups().join(',');
    case 'lobby': return q.meeting;
  }
}

test('each of the seven room draws can change while the other six stay exactly the same',()=>{
  const ctx=gameContext(),bank=vm.runInContext('SchoolQuestions',ctx);
  const baseline=bank.drawRooms({},null,()=>.21);
  assert.deepEqual(Object.keys(baseline),rooms);
  for(const [index,room] of rooms.entries()){
    let calls=0;
    const changed=bank.drawRooms({},null,()=>Math.floor(calls++/2)===index ? 0.83 : 0.21);
    for(const other of rooms){
      if(other===room)assert.notEqual(changed[room].variant,baseline[room].variant);
      else assert.deepEqual(changed[other],baseline[other]);
    }
  }
});

test('new individual attempts draw solvable questions and change each previous answer, including after a legacy game',()=>{
  const ctx=gameContext(),bank=vm.runInContext('SchoolQuestions',ctx),random=bank.randomFrom(12345);
  let previous={questionSet:7};
  const combinations=new Set();
  for(let round=0;round<110;round++){
    const picks=bank.drawRooms(previous,null,random);
    combinations.add(rooms.map(room=>picks[room].variant).join('/'));
    for(const room of rooms){
      const before=bank.forRoom(room,previous.roomPicks?.[room],previous.questionSet);
      const after=bank.forRoom(room,picks[room]);
      assert.notEqual(solution(ctx,room,after),solution(ctx,room,before),room);
    }
    previous={roomPicks:picks};
  }
  assert.ok(combinations.size>22);
});

test('one shared link reproduces every room and its hidden details across students and direct previews',()=>{
  const ctx=gameContext(),bank=vm.runInContext('SchoolQuestions',ctx);
  const key='v1-'+'b'.repeat(32),picks=bank.drawRooms({},key);
  const other=bank.drawRooms({},'v1-'+'8'.repeat(32));
  assert.notDeepEqual(other,picks);
  assert.deepEqual(bank.drawRooms({roomPicks:other},key,()=>assert.fail('used individual randomness')),picks);
  for(const room of [...rooms].reverse())assert.deepEqual(bank.sharedRoom(room,key),picks[room]);
  ctx.q=bank.forRoom('library',picks.library);
  vm.runInContext('schoolQuestion=q',ctx);
  assert.deepEqual(ctx.makeLibraryShelf(bank.randomFrom(picks.library.detail)),ctx.makeLibraryShelf(bank.randomFrom(bank.sharedRoom('library',key).detail)));
  ctx.SchoolRecords={sharedKey:key,lesson:false};
  assert.equal(ctx.recoveryRoomLink({kind:'music',href:'music.html'},false),'music.html?puzzle='+key);
  assert.equal(ctx.recoveryRoomLink({kind:'music',href:'music.html'},true),'music.html?school=1&puzzle='+key);
});

test('a new attempt draws once, while revisiting a saved game or opening the next room retains each room',()=>{
  const ctx=gameContext(),key=vm.runInContext('SCHOOL_STORY_KEY',ctx),plan={path:['classroom','music']};
  ctx.beginSchoolAttempt(plan);
  const first=ctx.readSchoolBook(key);
  assert.deepEqual(Object.keys(first.roomPicks),rooms);
  first.room=203;first.visits[502]={restoration:{solved:true}};
  ctx.writeSchoolBook(key,first);
  assert.deepEqual(ctx.readSchoolBook(key).roomPicks,first.roomPicks);
  ctx.beginSchoolAttempt(plan,{id:'lesson'});
  const second=ctx.readSchoolBook(key);
  for(const room of rooms)assert.notEqual(second.roomPicks[room].variant,first.roomPicks[room].variant);
  assert.deepEqual(Object.keys(second.visits),[]);
  assert.equal(vm.runInContext('SchoolQuestions.get(undefined).id',ctx),0);
});

test('a fresh link offers another set or the current attempt, and an ordinary reload just resumes',async()=>{
  const ctx=gameContext();
  ctx.navigator={};ctx.SchoolRecords={lesson:false};
  for(const file of ['school-routes.js','school-start.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx);
  const key=vm.runInContext('SCHOOL_STORY_KEY',ctx);
  await ctx.enterSchool({freshEntry:true},offer=>{assert.equal(offer,false);return 'new'});
  const first=ctx.readSchoolBook(key);
  await ctx.enterSchool({freshEntry:false},()=>assert.fail('replayed the welcome screen on refresh'));
  await ctx.enterSchool({freshEntry:true},offer=>{assert.ok(offer);return 'resume'});
  assert.deepEqual(ctx.readSchoolBook(key),first);
  await ctx.enterSchool({freshEntry:true},offer=>{assert.ok(offer);return 'new'});
  assert.notDeepEqual(ctx.readSchoolBook(key).roomPicks,first.roomPicks);
});
