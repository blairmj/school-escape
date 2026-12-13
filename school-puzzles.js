'use strict';

const BALLS = ['A','B','C','D','E','F'];
const BALL_COLORS = ['#b76744','#527e9d','#6d8c62','#a97a45','#86678f','#5c9b91'];
const BALL_REMOVE_MS = 340, BALL_SLIDE_MS = 800;
function ballRowAfter(picked){
  const removed=schoolQuestion.pickup.slice(0,picked);
  return BALLS.filter(ball=>!removed.includes(ball));
}
function countBallMoves(first, removal) {
  const row = first.slice();
  return removal.map(ball=>{
    const index=row.indexOf(ball);
    const moves=row.length-index-1;
    row.splice(index,1);
    return String(moves);
  });
}

const SHELF_LIMIT = 3;
const LIBRARY_NOTICES = {
  shelfGuide:['책의 번호는 오른쪽으로 갈수록 커집니다.', '3번 내로 필요한 책을 찾으세요.'],
  get loanSlip(){return ['대출하려는 책의 번호는', schoolQuestion.loan+'번입니다.']}
};
const SHELF_BINDINGS = ['#3b6a95','#b67a32','#9f584e','#36587d','#517c72','#95694a','#746889'];
function makeLibraryShelf(random=Math.random){
  const size=SHELF_BINDINGS.length,slot=Math.floor(random()*size);
  const books=Array(size);
  books[slot]=schoolQuestion.loan;
  const gap=()=>2+Math.floor(random()*5);
  for(let i=slot-1;i>=0;i--)books[i]=books[i+1]-gap();
  for(let i=slot+1;i<size;i++)books[i]=books[i-1]+gap();
  return books;
}
function validLibraryShelf(books){
  return Array.isArray(books)&&books.length===SHELF_BINDINGS.length&&books.includes(schoolQuestion.loan)&&
    books.every((n,i)=>Number.isInteger(n)&&n>=10&&n<=99&&(i===0||n>books[i-1]));
}
function canOpenLibraryBook(books,opened,slot){
  return Number.isInteger(slot)&&slot>=0&&slot<books.length&&opened.length<SHELF_LIMIT&&
    !opened.includes(slot)&&!opened.some(index=>books[index]===schoolQuestion.loan);
}

const BROADCAST_COMMANDS = {
  meal:{label:'급식 안내',display:'MEAL',code:'짧'},
  weather:{label:'날씨',display:'WX',code:'길 짧'},
  song:{label:'신청곡',display:'SONG',code:'길 길'}
};
const SCHOOL_PUZZLES = {
  lobby:{control:'device',revision:12,title:'정문 스위치',surveyName:'바닥의 번호 스위치 잇기',
    instructions:'어느 스위치에서 시작하면 좋을까요? 16개의 스위치를 한 번씩 켜고, 마지막에 6번을 켜세요. 화살표가 있는 길은 그 방향으로만 갈 수 있어요.',
    hint:'모서리의 스위치를 살펴보세요. 그 옆 스위치를 먼저 둘 다 켜 버리면, 나중에 그 모서리로 들어가거나 나올 길이 남을까요?'},
  sports:{control:'pin',revision:3,title:'문 옆 번호판',surveyName:'자리를 옮긴 공 세기',keys:Array.from('1234567890'),get answer(){return countBallMoves(BALLS,schoolQuestion.pickup)},
    instructions:'라커에서 회수표를 찾아 선반의 공 세 개를 차례로 빼 보세요. 공을 뺄 때마다 남은 공 중 이동하는 공의 개수가 비밀번호에요.',
    hint:'공을 하나 빼면 어느 쪽에 있던 공이 빈자리를 채울까요? 선반의 ‘움직임 다시 보기’를 눌러 빼기 전과 후를 비교해 보세요.'},
  library:{control:'shelf',revision:2,title:'곡선 서가',doorTitle:'도서실 탈출',surveyName:'세 번 안에 책 찾기',
    instructions:'대출하려는 책은 어디에 있는지 찾아보세요.',
    hint:'남은 책의 가운데를 펼쳐 보세요. 찾는 번호가 더 크면 오른쪽에, 더 작으면 왼쪽에 있어요.'},
  classroom:{control:'device',revision:4,title:'교실 출입 패드',surveyName:'뒤바뀐 불 찾기',
    instructions:'불 하나가 반대로 표시됐어요. 책상 위 봉투에 든 점검 쪽지를 보고, 어느 칸을 바꿔야 할지 찾아보세요.',
    hint:'켜진 불이 홀수 개인 가로줄과 세로줄을 각각 찾고, 두 줄이 만나는 칸을 살펴보세요.'},
  music:{control:'device',revision:5,title:'문 옆 다이얼',surveyName:'악보로 시계 암호 풀기',
    instructions:'악보에 적힌 네 개의 기록을 보고, 멈춘 시계의 두 바늘이 나타내는 수를 찾아보세요.',
    hint:'악보에 그린 두 바늘을 시계판에 겹쳐 보세요.'},
  art:{control:'device',revision:5,title:'벽화 물감판',surveyName:'물감으로 같은 무늬 만들기',
    instructions:'물감 일곱 방울로 견본과 똑같은 무늬를 만들려면 어느 칸에 떨어뜨려야 할까요?',
    hint:'한 방울은 같은 세로줄만 칠해요. 가장자리에서는 두 칸만 칠해지고, 이미 칠한 칸에 겹칠 수도 있어요.'},
  science:{control:'device',revision:6,title:'실험대의 구슬 레일',surveyName:'구슬 갈림길 맞추기',
    instructions:'처음에 어느 길을 열어야 두 구슬이 일지에 적힌 컵에 들어갈까요?',
    hint:'첫 번째 컵에서 길을 거슬러 올라가 보세요. 첫 구슬이 지나간 갈림판만 방향을 바꿔 두 번째 길을 따라가세요.'},
  broadcast:{control:'device',revision:4,title:'방송 믹서',
    instructions:'방송 순서가 불빛으로 도착했어요. 세 방송을 어떤 순서로 틀라는 뜻일까요?',
    hint:'짧은 빛으로 시작하면 한 번에 한 방송이에요. 긴 빛으로 시작하면 다음 빛까지 함께 읽으세요.'},
  computer:{control:'device',revision:7,title:'현관 안내 화면',
    instructions:'복도 사진 다섯 장이 뒤섞였어요. 잘린 물건을 이어서 우리 반에서 현관까지 한 장면을 만들어 보세요.',
    hint:'같은 물건이 복도에 두 번 있어요. 후보가 두 장이면, 그다음 사진까지 이어지는 쪽을 찾아보세요.'},
  print:{control:'device',revision:1,title:'인쇄 작업표',
    instructions:'별 포스터와 달 포스터가 한 장씩 필요해요. 세 차례 안에 모두 인쇄하려면 두 기계에 언제 어떤 포스터를 맡겨야 할까요?',
    hint:'첫 포스터를 인쇄하는 동안 비어 있는 스캐너는 두 번째 포스터를 읽을 수 있어요.'},
  council:{control:'device',revision:1,title:'공개 전광판',
    instructions:'이름을 숨겨도 친구들이 자기 입장 시간을 찾으려면, 전광판에 어떤 두 가지를 띄워야 할까요?',
    hint:'같은 반인 두 학생을 구별할 수 있고, 각자의 접수증에도 적혀 있는 항목이 무엇인가요?'}
};
