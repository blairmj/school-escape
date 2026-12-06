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
test('every floor route has five adjacent moves, exactly two distinct meetings and an asynchronous crossing',()=>{
  const ctx=gameContext(),bank=vm.runInContext('SchoolQuestions',ctx);
  const answers=new Set(),variants=new Set();
  for(let variant=0;;variant++){
    const q=bank.forRoom('lobby',{variant,detail:variant});
    if(q.id!==undefined)break;
    for(const path of [q.blue,q.yellow]){
      assert.equal(path.length,6);
      for(let i=0;i<path.length;i++){
        const n=path[i]-1;assert.ok(n>=0&&n<6);
        if(i){const last=path[i-1]-1;assert.equal(Math.abs(n%3-last%3)+Math.abs((n/3|0)-(last/3|0)),1)}
      }
    }
    assert.notEqual(q.blue[0],q.yellow[0]);
    const simultaneous=Array.from(q.blue).filter((n,i)=>i&&n===q.yellow[i]);
    assert.equal(simultaneous.length,2);assert.equal(new Set(simultaneous).size,2);
    assert.deepEqual(simultaneous,Array.from(q.meetings));
    assert.ok(q.blue.some(n=>q.yellow.includes(n)&&!simultaneous.includes(n)));
    answers.add(simultaneous.join(''));variants.add(q.blue.join('')+'/'+q.yellow.join(''));
  }
  assert.equal(variants.size,20);assert.ok(answers.size>=8);
});

test('a drag joins actual neighboring pads, including fast moves, without drawing inside a single pad',()=>{
  const grid=vm.runInContext('LobbyPadGrid',gameContext());
  const point=(n,x=0,z=0)=>({x:grid.tiles[n-1].x+x,z:grid.tiles[n-1].z+z});
  const cross=(...samples)=>{
    const edges=[];
    for(let i=1;i<samples.length;i++)grid.addCrossings(edges,samples[i-1],samples[i]);
    return edges;
  };
  assert.deepEqual(cross(point(1,-.55,.45),point(1,.5,-.4)),[]);
  assert.deepEqual(cross(point(1,.4,.37),point(2,-.3,.45),point(2,.42,-.2),point(5,.35,-.4)),['1-2','2-5']);
  assert.deepEqual(cross(point(3),point(1)),['2-3','1-2']);
  assert.deepEqual(cross(point(1),point(2),point(1)),['1-2']);
  assert.deepEqual(cross(point(1),point(5)),[],'a shared corner is not an edge');
  assert.deepEqual(cross(point(1),point(1,0,-1.3),point(3,0,-1.3),point(3)),[],'no shortcut via the arrow board');
});

test('a lobby visit restores centered lines, including earlier freehand saves, independently of answers',()=>{
  const ct=vm.runInContext('CT',gameContext());
  const restore=state=>JSON.parse(JSON.stringify(ct.restore('lobby',state,ct.fresh('lobby'))));
  assert.deepEqual(restore({steps:[5]}),{steps:[5],strokes:[],pen:'blue'});
  const blue={color:'blue',edges:['1-2','2-5']};
  const yellow={color:'yellow',edges:['3-6','5-6']};
  const saved={steps:[],strokes:[blue,yellow],pen:'yellow'};
  assert.deepEqual(restore(saved),saved);
  const legacy={color:'blue',points:[80,140,510,160,530,720]};
  assert.deepEqual(restore({steps:[5],strokes:[legacy],pen:'yellow'}),{steps:[5],strokes:[blue],pen:'yellow'});
  assert.deepEqual(restore({strokes:[blue,{color:'yellow',edges:['1-5']},{color:'red',edges:['1-2']},null,
    {color:'blue',points:[0,0,2]},{color:'blue',points:[100,100,120,130]}]}).strokes,[blue]);
});

test('the lobby accepts two ordered meetings and replays all five moves before opening',()=>{
  const q={blue:[1,2,5,6,3,2],yellow:[3,6,5,4,1,2],meetings:[5,2]};
  const run={found:[],device:{steps:[]},solved:false};
  const nodes=new Map(),timers=[],frames=[],arrivals=[],selections=[];
  const byId=id=>{
    if(!nodes.has(id))nodes.set(id,{querySelectorAll:()=>[],classList:{toggle:()=>{}}});
    return nodes.get(id);
  };
  let doors=0;
  const ctx=vm.createContext({run,schoolQuestion:q,byId,opening:false,finished:false,dialog:{open:false},movement:{},
    countdown:{check:()=>false},logPlay:()=>{},save:()=>true,setTimeout:fn=>timers.push(fn),
    world:{viewingFloor:false,viewFloor(){this.viewingFloor=true},
      setDigits:(device,effect)=>{
        selections.push([...device.steps]);
        if(effect.frame){
          assert.equal(effect.frame.turn,frames.length);
          frames.push([effect.frame.blue,effect.frame.yellow]);arrivals.push(effect.onArrive);
        }
      }},
    solve:replay=>{run.solved=true;replay(()=>doors++)}
  });
  const source=fs.readFileSync(path.join(__dirname,'..','lobby-game.js'),'utf8');
  const game=vm.runInContext(source+'\nLobbyGame',ctx);
  game.step(5); // The board itself has both clues even before either wall sign is collected.
  assert.equal(ctx.world.viewingFloor,true);assert.equal(run.device.steps.length,0);
  game.step(2);game.step(5);
  assert.equal(run.solved,false);assert.equal(run.device.steps.length,0);
  assert.deepEqual(selections.at(-1),[]);
  game.step(5);
  assert.equal(byId('firstMeeting').textContent,'5번');assert.equal(run.solved,false);
  assert.deepEqual(frames,[]);
  assert.deepEqual(selections.at(-1),[5]);
  game.step(2);
  assert.equal(run.solved,true);assert.equal(doors,0);
  assert.deepEqual(selections.at(-1),[5,2]);
  for(let i=0;i<q.blue.length;i++){
    timers.shift()();
    assert.equal(timers.length,0);assert.equal(doors,0);
    arrivals.shift()();
  }
  timers.shift()();
  assert.deepEqual(frames,q.blue.map((v,i)=>[v,q.yellow[i]]));assert.equal(doors,1);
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
    case 'lobby': return q.meetings.join('');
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
