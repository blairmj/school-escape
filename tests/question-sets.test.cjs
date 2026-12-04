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

test('all 22 sets agree with their clues and every admissible redraw changes all seven solutions',()=>{
  const ctx=gameContext(),{bank,ct,puzzles}=vm.runInContext('({bank:SchoolQuestions,ct:CT,puzzles:SCHOOL_PUZZLES})',ctx);
  const answers=[];
  assert.equal(bank.count,22);
  for(let id=0;id<bank.count;id++){
    const q=vm.runInContext('schoolQuestion=SchoolQuestions.get('+id+')',ctx);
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
    const science=ct.fresh('science'),cup=ct.experiment(science.lower)[2].cup;
    const correct=ct.cards.filter(card=>ct.readCard(card)===q.code);
    assert.deepEqual([...correct],[q.card]);
    for(const [input,output] of ct.padLog.slice(1))assert.equal(ct.readCard(input.replaceAll(' ','')),output.replaceAll(' ',''));
    answers.push([repair[0],dial,paint.join(),counts.join(),q.loan,cup,q.card]);
  }
  for(let before=0;before<answers.length;before++){
    const drawn=new Set(Array.from({length:100},(_,i)=>bank.draw(before,()=>(i+.5)/100)));
    assert.ok(drawn.size>=2);
    for(const next of drawn){
      answers[before].forEach((answer,room)=>assert.notEqual(answers[next][room],answer,'room '+room+' sets '+before+'/'+next));
    }
  }
});

test('a new attempt draws once, while revisiting a saved game or opening the next room retains its set',()=>{
  const ctx=gameContext(),key=vm.runInContext('SCHOOL_STORY_KEY',ctx),plan={path:['classroom','music']};
  ctx.beginSchoolAttempt(plan);
  const first=ctx.readSchoolBook(key);
  assert.ok(Number.isInteger(first.questionSet));
  first.room=203;first.visits[502]={restoration:{solved:true}};
  ctx.writeSchoolBook(key,first);
  assert.equal(ctx.readSchoolBook(key).questionSet,first.questionSet);
  ctx.beginSchoolAttempt(plan,{id:'lesson'});
  const second=ctx.readSchoolBook(key);
  assert.notEqual(second.questionSet,first.questionSet);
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
  assert.notEqual(ctx.readSchoolBook(key).questionSet,first.questionSet);
});
