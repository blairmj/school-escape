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
  for(const file of ['school-questions.js','school-puzzles.js','ct-devices.js','lobby-ink.js','review-rooms.js']){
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
    assert.equal(counts.length,3);assert.notEqual(counts[0],'0');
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
// Enumerate routes using the displayed grid, its missing links and arrow directions.
// This solver is independent of the game's accept/reject code and ships only in the tests.
function switchSolutions(question){
  const moves=Array.from({length:17},()=>[]);
  const blocked=new Set(question.gaps.flatMap(([a,b])=>[a+':'+b,b+':'+a]));
  for(const [a,b] of question.arrows)blocked.add(b+':'+a);
  for(let a=1;a<=16;a++)for(const b of [a-4,a+4,a-1,a+1]){
    if(b<1||b>16||Math.abs((a-1)%4-(b-1)%4)>1||blocked.has(a+':'+b))continue;
    moves[a].push(b);
  }
  const answers=[];
  function walk(path){
    const n=path.at(-1);
    if(n===6){if(path.length===16)answers.push(path);return}
    for(const next of moves[n])if(!path.includes(next))walk([...path,next]);
  }
  for(let n=1;n<=16;n++)walk([n]);
  return answers;
}
function switchExample(ctx){
  return vm.runInContext("SchoolQuestions.forRoom('lobby',SchoolQuestions.sharedRoom('lobby','v1-'+'0'.repeat(31)+'8'))",ctx);
}

test('all eight switch boards accept any first switch and have a distinct complete route to the gate',()=>{
  const ctx=gameContext(),grid=vm.runInContext('LobbyPadGrid',ctx),bank=vm.runInContext('SchoolQuestions',ctx);
  const firsts=new Set(),solutions=new Set();
  for(let variant=0;;variant++){
    const q=bank.forRoom('lobby',{variant,detail:0});
    if(q.id!==undefined)break;
    const board=grid.circuit(q),answers=switchSolutions(q);
    assert.equal(answers.length,1);
    const route=answers[0];
    assert.equal(new Set(route).size,16);assert.equal(route.at(-1),6);
    assert.ok(board.links.length>route.length-1,'some visible lanes remain unused on a winning board');
    assert.ok(board.complete(route));
    assert.ok(route.filter((n,i)=>board.neighbors(n).filter(b=>!board.problem(route.slice(0,i+1),b)).length>1).length>=3,
      'the solver must choose between plausible moves at several switches');
    for(let n=1;n<=16;n++)assert.ok(board.valid([n]));
    assert.ok(!board.complete([]));assert.ok(!board.complete([...route,route[0]]));
    assert.ok(!Object.hasOwn(q,'start'));assert.ok(!Object.hasOwn(q,'solution'));
    firsts.add(route[0]);solutions.add(route.join('-'));
  }
  assert.ok(firsts.size>=5);assert.equal(solutions.size,8);
});

test('each switch hint extends a finishable route and tells how far to undo a wrong turn',()=>{
  const ctx=gameContext();
  const {bank,grid}=vm.runInContext('({bank:SchoolQuestions,grid:LobbyPadGrid})',ctx);
  for(let variant=0;variant<8;variant++){
    const question=bank.forRoom('lobby',{variant,detail:0});
    const board=grid.circuit(question);
    const [answer]=switchSolutions(question);
    for(let count=0;count<answer.length;count++){
      const prefix=Object.freeze(answer.slice(0,count));
      const next=board.hint(prefix);
      assert.equal(next.undo,0);
      assert.equal(next.next,answer[count]);
      const choices=count?board.neighbors(prefix.at(-1)):grid.tiles.map(tile=>tile.n);
      for(const other of choices){
        if(other===next.next||board.problem(prefix,other))continue;
        const wrong=[...prefix,other];
        assert.equal(board.hint(wrong).undo,1);
        const another=board.neighbors(other).find(n=>!board.problem(wrong,n));
        if(another)assert.equal(board.hint([...wrong,another]).undo,2);
      }
    }
    assert.equal(board.hint(answer),null);
  }
});

test('mouse and touch select the first centre and follow adjacent, unlit switches only',()=>{
  const ctx=gameContext(),grid=vm.runInContext('LobbyPadGrid',ctx),q=switchExample(ctx),board=grid.circuit(q);
  const at=(n,dx=0,dz=0)=>({x:grid.tiles[n-1].x+dx,z:grid.tiles[n-1].z+dz});
  function stroke(path,start,points){
    const accepted=[...path],messages=[],preview=[];
    const drag=board.begin(start,path.at(-1),n=>{
      const message=board.problem(accepted,n);
      if(message){messages.push(message);return false}
      accepted.push(n);return true;
    },msg=>messages.push(msg),p=>{if(p)preview.push(p)});
    for(const p of points)drag?.move(p);
    drag?.end();return {accepted,messages,preview};
  }
  for(let n=1;n<=16;n++)assert.deepEqual(stroke([],at(n),[]).accepted,[n]);
  assert.deepEqual(stroke([],at(10,.52),[]).accepted,[]);
  assert.deepEqual(stroke([10],at(9),[at(13)]).messages,['start']);
  const mid=stroke([],at(10),[at(10,-.54)]);
  assert.deepEqual(mid.accepted,[10]);assert.ok(mid.preview.some(p=>p.from===10&&p.to===9&&p.t>.45));
  const route=switchSolutions(q)[0];
  assert.deepEqual(stroke([],at(route[0]),route.slice(1).map(n=>at(n))).accepted,route);
  assert.deepEqual(stroke([],at(1),[at(4)]).accepted,[1,2,3,4]);
  assert.deepEqual(stroke([2],at(2),[at(6)]).messages,['gap']);
  assert.deepEqual(stroke([14],at(14),[at(13)]).messages,['direction']);
  assert.deepEqual(stroke([1,2,3],at(3),[at(2)]).messages,['used']);
  assert.deepEqual(stroke([5,6],at(6),[at(7)]).messages,['finish']);
  assert.deepEqual(stroke([],at(1),[at(6)]).accepted,[1]);
});

test('new games and obsolete registration data start completely unlit; only legal switch sequences resume',()=>{
  const ctx=gameContext(),q=switchExample(ctx);ctx.selected=q;
  const ct=vm.runInContext('schoolQuestion=selected;CT',ctx),route=switchSolutions(q)[0];
  const restore=s=>Array.from(ct.restore('lobby',s,ct.fresh('lobby')).path);
  assert.deepEqual(Array.from(ct.fresh('lobby').path),[]);
  assert.deepEqual(restore({path:route.slice(0,7)}),route.slice(0,7));
  for(const s of [{steps:[5]},{path:[2,6]},{path:[14,13]},{path:[1,2,1]},{path:[4,4]},
    {path:[1.5]},{path:[6,7]},{path:[0]},null])assert.deepEqual(restore(s),[]);
});

test('pressing the sixteenth distinct switch at the gate opens the door once without release',()=>{
  const ctx=gameContext(),q=switchExample(ctx),grid=vm.runInContext('LobbyPadGrid',ctx);
  const board=grid.circuit(q),route=switchSolutions(q)[0],nodes=new Map(),paint=[];
  const run={device:{path:[]},solved:false};let opened=0;
  Object.assign(ctx,{run,room:{circuit:board},opening:false,finished:false,dialog:{open:false},countdown:{check:()=>false},
    HINT_COST_SECONDS:30,document:{querySelector:()=>null},
    byId(id){if(!nodes.has(id))nodes.set(id,{});return nodes.get(id)},
    save:()=>true,logPlay:()=>{},world:{viewingFloor:true,setDigits:()=>{}},
    requestAnimationFrame:fn=>paint.push(fn),solve(fn){run.solved=true;fn(()=>opened++);return true}});
  const source=fs.readFileSync(path.join(__dirname,'..','lobby-game.js'),'utf8');
  const game=vm.runInContext(source+'\nLobbyGame',ctx);
  game.visit(5);game.visit(6);assert.equal(run.solved,false);assert.match(ctx.byId('floorFeedback').textContent,/마지막/);
  run.device.path=[];
  for(const n of route.slice(0,-1)){assert.equal(game.visit(n),true);assert.equal(run.solved,false)}
  assert.equal(ctx.byId('wireCount').textContent,'15 / 16');
  assert.equal(game.visit(6),true);assert.equal(run.solved,true);assert.equal(game.visit(6),false);
  while(paint.length)paint.shift()();
  assert.equal(opened,1);assert.equal(ctx.byId('wireCount').textContent,'16 / 16');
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
      assert.equal(counts.length,3);assert.ok(counts[0]>0);
      assert.equal(counts.join(''),puzzles.sports.answer.join(''));return counts.join('');
    }
    case 'library': {
      const shelf=ctx.makeLibraryShelf(()=>.5);
      assert.ok(ctx.validLibraryShelf(shelf)&&shelf.includes(q.loan));return q.loan;
    }
    case 'science': return ct.recordedCups().join(',');
    case 'lobby': return switchSolutions(q)[0].join('-');
  }
}

test('every saved locker variant gives three distinct pickups and a three-digit PIN',()=>{
  const ctx=gameContext(),bank=vm.runInContext('SchoolQuestions',ctx),codes=new Set();
  assert.equal(solution(ctx,'sports',bank.get(0)),'233');
  // These are the v1 indexes already present in student saves and shared lessons.
  for(let variant=0;variant<359;variant++){
    const q=bank.forRoom('sports',{variant,detail:0});
    assert.equal(new Set(q.pickup).size,3);
    const code=solution(ctx,'sports',q);
    assert.match(code,/^[1-5][0-4][0-3]$/);
    codes.add(code);
  }
  assert.equal(codes.size,100);
});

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

test('one shared link reproduces every room and its hidden details across students and room shortcuts',()=>{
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
  for(const room of vm.runInContext('RECOVERY_ROOMS',ctx)){
    assert.equal(ctx.testRoomLink(room),room.href+'?test=1&puzzle='+key);
    assert.equal(ctx.recoveryRoomLink(room),room.href+'?school=1&puzzle='+key);
  }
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
