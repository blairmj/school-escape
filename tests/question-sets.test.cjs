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
function wireSolutions(grid,arrow,path=[grid.start]){
  if(grid.complete(path,arrow))return [path.join('')];
  return Array.from(grid.neighbors(path.at(-1))).filter(n=>!grid.problem(path,n,arrow))
    .flatMap(n=>wireSolutions(grid,arrow,[...path,n]));
}

test('every arrow yields one legal all-wire route, and the shared example has the posted direction',()=>{
  const ctx=gameContext(),grid=vm.runInContext('LobbyPadGrid',ctx),bank=vm.runInContext('SchoolQuestions',ctx);
  const variants=new Set(),solutions=new Set();
  for(let variant=0;;variant++){
    const q=bank.forRoom('lobby',{variant,detail:0});
    if(q.id!==undefined)break;
    const routes=wireSolutions(grid,q.oneWay);
    assert.equal(routes.length,1);
    variants.add(q.oneWay.join('-'));solutions.add(routes[0]);
  }
  assert.equal(variants.size,8);assert.deepEqual([...solutions].sort(),['2145236','2541236']);
  const key='v1-'+'0'.repeat(31)+'8';
  const picked=bank.forRoom('lobby',bank.sharedRoom('lobby',key));
  assert.deepEqual(Array.from(picked.oneWay),[1,4]);assert.deepEqual(wireSolutions(grid,picked.oneWay),['2145236']);
});

test('wire strokes reach pad centres, preserve their order and reject gaps, repeats and reverse arrows',()=>{
  const grid=vm.runInContext('LobbyPadGrid',gameContext());
  const at=(n,dx=0,dz=0)=>({x:grid.tiles[n-1].x+dx,z:grid.tiles[n-1].z+dz});
  function stroke(path,from,points){
    const accepted=[...path],errors=[],preview=[];
    const drag=grid.begin(from,path.at(-1),n=>{
      const error=grid.problem(accepted,n,[1,4]);
      if(error){errors.push(error);return false}
      accepted.push(n);return true;
    },s=>errors.push(s),s=>{if(s)preview.push(s)});
    for(const point of points)drag?.move(point);
    drag?.end();return {accepted,errors,preview};
  }
  assert.deepEqual(stroke([2],at(1),[at(4)]).errors,['start']);
  const halfway=stroke([2],at(2),[at(2,-.70)]);
  assert.deepEqual(halfway.accepted,[2]);assert.ok(halfway.preview.some(p=>p.from===2&&p.to===1&&p.t>.45));
  assert.deepEqual(stroke([2],at(2),[at(1),at(4),at(5),at(2),at(3),at(6)]).accepted,[2,1,4,5,2,3,6]);
  assert.deepEqual(stroke([2,1],at(1),[at(3)]).errors,['used']);
  assert.deepEqual(stroke([2,5,4],at(4),[at(1)]).errors,['direction']);
  assert.deepEqual(stroke([2,5],at(5),[at(6)]).errors,['gap']);
  assert.deepEqual(stroke([2],at(2),[at(4)]).accepted,[2]);
  assert.deepEqual(stroke([2],at(2),[at(2,0,-1.3),at(1,0,-1.3),at(1)]).accepted,[2]);
  assert.deepEqual(stroke([2,1,4,5],at(5),[at(2)]).accepted,[2,1,4,5,2]);
  assert.deepEqual(stroke([2,1,4,5,2],at(2),[at(3),at(6)]).accepted,[2,1,4,5,2,3,6]);
  assert.deepEqual(stroke([2,1,4],at(4),[at(6)]).accepted,[2,1,4,5]);
});

test('only continuous legal wire progress can resume, and old two-light saves start at the power supply',()=>{
  const ctx=gameContext();
  const ct=vm.runInContext('schoolQuestion={oneWay:[1,4]};CT',ctx);
  const restore=state=>Array.from(ct.restore('lobby',state,ct.fresh('lobby')).path);
  assert.deepEqual(restore({path:[2,1,4,5,2]}),[2,1,4,5,2]);
  for(const saved of [{steps:[5],strokes:[{edges:['1-2']}]},{path:[]},{path:[1,4]},
    {path:[2,1,2]},{path:[2,5,4,1]},{path:[2,5,6]},{path:[2,1.5]}])assert.deepEqual(restore(saved),[2]);
});

test('the last wire opens the door once without a release, an answer button or a second simulation',()=>{
  const ctx=gameContext(),nodes=new Map(),paint=[];
  const run={device:{path:[2]},solved:false};
  let opened=0;
  Object.assign(ctx,{run,opening:false,finished:false,dialog:{open:false},countdown:{check:()=>false},
    byId(id){if(!nodes.has(id))nodes.set(id,{});return nodes.get(id)},
    save:()=>true,logPlay:()=>{},world:{viewingFloor:true,setDigits:()=>{}},
    requestAnimationFrame:fn=>paint.push(fn),solve(fn){run.solved=true;fn(()=>opened++)}});
  vm.runInContext('schoolQuestion={oneWay:[1,4]}',ctx);
  const src=fs.readFileSync(path.join(__dirname,'..','lobby-game.js'),'utf8');
  const game=vm.runInContext(src+'\nLobbyGame',ctx);
  assert.equal(game.visit(3),true);assert.equal(game.visit(6),true);
  assert.equal(run.solved,false);assert.equal(opened,0);assert.match(ctx.byId('floorFeedback').textContent,/꺼진 전선/);
  run.device.path=[2];
  for(const n of [1,4,5,2,3]){assert.equal(game.visit(n),true);assert.equal(opened,0);assert.equal(run.solved,false)}
  assert.equal(game.visit(6),true);assert.equal(run.solved,true);assert.equal(game.visit(6),false);
  while(paint.length)paint.shift()();
  assert.equal(opened,1);assert.equal(ctx.byId('wireCount').textContent,'6 / 6');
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
    case 'lobby': return wireSolutions(vm.runInContext('LobbyPadGrid',ctx),q.oneWay)[0];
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
