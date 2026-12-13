const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');

function timerHarness(){
 let now=1_000_000,expires=0,reloads=0;
 const values=new Map(),events={},labels=[],jobs=[],badges=[],records=[];
 const element=()=>({dataset:{},className:'',innerHTML:'',textContent:'',setAttribute(){},append(){}});
 const timerBadge=()=>{
  const badge=element(),classes=new Set();
  badge.classList={toggle:(name,enabled)=>enabled?classes.add(name):classes.delete(name),contains:name=>classes.has(name)};
  badge.querySelector=()=>{const label={textContent:''};labels.push(label);return label};
  badges.push(badge);
  return badge;
 };
 const context=vm.createContext({
  Date:{now:()=>now},localStorage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)},
  SchoolRecords:{event:(_book,room,kind)=>records.push([room,kind])}, location:{reload:()=>reloads++},
  document:{createElement:timerBadge,querySelector:selector=>selector==='.hint-confirm[open]'?null:element(),addEventListener:(k,fn)=>events[k]=fn},
  window:{addEventListener:(k,fn)=>events[k]=fn},setInterval:()=>1,clearInterval(){},queueMicrotask:fn=>jobs.push(fn)
 });
 vm.runInContext(fs.readFileSync(path.join(root,'school-questions.js'),'utf8'),context);
 vm.runInContext(fs.readFileSync(path.join(root,'review-rooms.js'),'utf8'),context);
 vm.runInContext(fs.readFileSync(path.join(root,'school-timer.js'),'utf8'),context);
 const storyKey=vm.runInContext('SCHOOL_STORY_KEY',context);
 return {advance:ms=>now+=ms,storyKey,records,
  startSchool:()=>context.beginSchoolAttempt({path:['classroom'],stops:[],step:0}),
  storyBook:()=>context.readSchoolBook(storyKey),
  saveStory:book=>context.writeSchoolBook(storyKey,book),
  load:(kind='music')=>{const timer=context.setupSchoolTimer(kind,()=>expires++);while(jobs.length)jobs.shift()();return timer},
  get label(){return labels.at(-1).textContent},get warning(){return badges.at(-1).classList.contains('running-low')},get expires(){return expires},get reloads(){return reloads},events};
}
test('deadline survives reload and expiration fires exactly once',()=>{
 const h=timerHarness();h.startSchool();h.load();assert.equal(h.label,'20:00');h.advance(1_140_000);
 const timer=h.load();assert.equal(h.label,'1:00');h.advance(59_999);assert.equal(timer.check(),false);assert.equal(h.label,'0:01');
 h.advance(1);assert.equal(timer.check(),true);assert.equal(h.label,'0:00');assert.equal(h.expires,1);
 timer.check();assert.equal(h.expires,1);assert.equal(timer.stop(),false,'a late answer cannot escape');
});
test('a failed science experiment spends 30 seconds once per submission, including a final attempt',()=>{
 const h=timerHarness();h.startSchool();
 const timer=h.load('science'),start=h.storyBook().escapeTimer.deadline;
 assert.equal(timer.spendRailMiss(),true);
 assert.equal(h.storyBook().escapeTimer.deadline,start-30_000);
 const resumed=h.load('science');assert.equal(h.label,'19:30');
 h.advance(1_141_000);assert.equal(resumed.spendRailMiss(),false);
 assert.equal(h.label,'0:00');assert.equal(h.expires,1);
 assert.equal(resumed.spendRailMiss(),false);
 assert.deepEqual(h.records,[['science','wrong'],['science','wrong']]);
});
test('finishing freezes the timer and a new attempt gets the full twenty minutes',()=>{
 const h=timerHarness();h.startSchool();const timer=h.load();h.advance(32_000);assert.equal(timer.stop(),true);assert.equal(h.label,'19:28');
 h.advance(180_000);assert.equal(timer.check(),false);assert.equal(h.expires,0);assert.equal(h.label,'19:28');
 h.startSchool();const next=h.load();assert.equal(h.label,'20:00');
 h.advance(1_200_000);assert.equal(next.check(),true);assert.equal(h.expires,1);
});

test('a hint shortens the saved deadline by thirty seconds',()=>{
 const h=timerHarness();h.startSchool();const timer=h.load();h.advance(6_000);
 assert.equal(timer.spendHint(),true);
 assert.equal(h.label,'19:24');
 h.advance(3_000);h.load();
 assert.equal(h.label,'19:21');
});

test('a paid switch and its cost are saved together, including when that switch opens the gate',()=>{
  const h=timerHarness();h.startSchool();
  const timer=h.load('lobby');
  const before=h.storyBook().escapeTimer.deadline;
  assert.equal(timer.spendHint(game=>{game.visits[209]={restoration:{device:{path:[3]}}}}),true);
  assert.equal(h.storyBook().escapeTimer.deadline,before-30_000);
  assert.deepEqual(Array.from(h.storyBook().visits[209].restoration.device.path),[3]);
  assert.equal(timer.spendHint(()=>false),false);
  assert.equal(h.storyBook().escapeTimer.deadline,before-30_000);
  assert.equal(timer.spendHint(game=>{game.visits[209].restoration.solved=true},true),true);
  const ended=h.storyBook();
  assert.ok(ended.visits[209].restoration.solved);
  assert.ok(ended.escapeTimer.stopped);
  assert.equal(ended.escapeTimer.deadline,before-60_000);
  assert.equal(timer.spendHint(()=>{}),false);
  assert.deepEqual(h.records,[['lobby','hint'],['lobby','hint']]);
});

test('an unaffordable switch hint leaves the existing path and final seconds available to play',()=>{
  const h=timerHarness();h.startSchool();
  const timer=h.load('lobby');
  h.advance(1_170_000);
  assert.equal(timer.canAffordHint,false);
  for(const finish of [false,true])assert.equal(timer.spendHint(()=>assert.fail('unexpected move'),finish),false);
  assert.equal(h.label,'0:30');
  assert.equal(h.expires,0);
  assert.deepEqual(h.records,[]);
});

test('the last-ten-seconds warning begins at 0:10 and ends when the room is solved',()=>{
 const h=timerHarness();h.startSchool();const timer=h.load();h.advance(1_189_999);timer.check();
 assert.equal(h.label,'0:11');assert.equal(h.warning,false);
 h.advance(1);timer.check();
 assert.equal(h.label,'0:10');assert.equal(h.warning,true);
 assert.equal(timer.stop(),true);assert.equal(h.warning,false);
 assert.equal(timer.spendHint(),false);assert.equal(h.label,'0:10');
});

test('when a hint uses all the remaining time, expiration happens instead of revealing it',()=>{
 const h=timerHarness();h.startSchool();const timer=h.load();h.advance(1_170_000);
 assert.equal(timer.spendHint(),false);assert.equal(h.label,'0:00');assert.equal(h.warning,false);
 assert.equal(h.expires,1);assert.equal(timer.spendHint(),false);assert.equal(h.expires,1);
 h.load();assert.equal(h.label,'0:00');
});

test('a superseded room cannot spend the new attempt’s time or record a solve',()=>{
 const h=timerHarness();h.startSchool();const previous=h.load();
 h.advance(35_000);h.startSchool();
 const next=h.load(),untouched=h.storyBook().escapeTimer;
 assert.equal(previous.spendHint(),false);assert.equal(previous.stop(),false);
 assert.equal(h.reloads,1);assert.deepEqual(h.storyBook().escapeTimer,untouched);
 assert.equal(next.check(),false);assert.equal(h.label,'20:00');assert.deepEqual(h.records,[]);
});

test('the same twenty-minute countdown runs in solved rooms, the hallway and the next room',()=>{
 const h=timerHarness();h.startSchool();h.load('classroom');assert.equal(h.label,'20:00');
 h.advance(125_000);h.load('classroom');assert.equal(h.label,'17:55');
 h.advance(5_000);h.load('hallway');assert.equal(h.label,'17:50');
 const room=h.load('library');assert.equal(room.spendHint(),true);assert.equal(h.label,'17:20');
 assert.equal(h.storyBook().escapeTimer.remaining,1_040_000);
 assert.equal(h.storyBook().escapeTimer.limitMs,1_200_000);
 h.advance(1_030_000);
 const last=h.load('lobby');assert.equal(h.label,'0:10');assert.equal(h.warning,true);
 h.advance(10_000);assert.equal(last.stop(),false);assert.equal(last.check(),true);
 assert.equal(h.label,'0:00');assert.equal(h.expires,1);
});

test('an existing ten-minute game keeps its deadline when the page updates',()=>{
 const h=timerHarness();h.startSchool();
 const saved=h.storyBook();
 delete saved.escapeTimer.limitMs;
 saved.escapeTimer.deadline=saved.escapeTimer.startedAt+600_000;
 h.saveStory(saved);h.advance(360_000);
 const timer=h.load('classroom');assert.equal(h.label,'4:00');
 h.advance(240_000);assert.equal(timer.check(),true);assert.equal(h.expires,1);
 h.startSchool();h.load('classroom');assert.equal(h.label,'20:00');
});

test('finishing writes the last puzzle and freezes the shared time together',()=>{
 const h=timerHarness();h.startSchool();
 const timer=h.load('lobby');h.advance(68_000);
 assert.equal(timer.stop(book=>{book.visits[209]={restoration:{solved:true}}}),true);
 const saved=h.storyBook();
 assert.equal(saved.visits[209].restoration.solved,true);assert.equal(saved.escapeTimer.stopped,true);
 h.advance(1_200_000);h.load('lobby');
 assert.equal(h.label,'18:52');assert.equal(h.expires,0);
});
