'use strict';

// The order is part of the save format. Set 0 also serves games saved before sets existed.
const SchoolQuestions = (() => {
  const originalArt=['#.#.','###.','.##.','###.','####','#.##'];
  const drawerCards=['★●★','●★●','★★●'];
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
  // Each reader rule moves three positions. Two logs with three distinct marks expose the order.
  const readers=[
    {order:[2,1,0],card:2},{order:[1,2,0],card:0},{order:[2,0,1],card:1},
    {order:[1,0,2],card:0},{order:[0,2,1],card:1},{order:[2,0,1],card:2}
  ];
  function read(card,order){return order.map(index=>card[index]).join('')}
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
    const reader=readers[id%readers.length];
    const card=drawerCards[reader.card],code=read(card,reader.order);
    return {id,error,lights,clock,score,art,pickup:[...pickup],loan,top,lower,reader,card,code};
  });
  function get(id){return Number.isInteger(id)&&sets[id]?sets[id]:sets[0]}
  function draw(previousId,random=Math.random){
    const previous=Number.isInteger(previousId)?get(previousId):null;
    const pool=previous?sets.filter(s=>s.error!==previous.error&&s.loan!==previous.loan&&
      s.clock.hour*s.clock.minuteMark!==previous.clock.hour*previous.clock.minuteMark&&
      (s.top!==previous.top||(s.top==='left'&&s.lower!==previous.lower))&&
      s.card!==previous.card&&s.code!==previous.code):sets;
    return pool[Math.floor(random()*pool.length)].id;
  }
  return {get,draw,read,drawerCards,count:sets.length};
})();
let schoolQuestion=SchoolQuestions.get(0);
