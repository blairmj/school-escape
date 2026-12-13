'use strict';

// 바닥 배치와 입력이 같은 좌표를 쓴다. 문제에는 끊어진 구간과 일방통행만 담고, 출발 번호나 정답 경로는 두지 않는다.
const LobbyPadGrid=(()=>{
  const columns=4,rows=4,spacing=1.04,tileWidth=1.027,centerZ=3.72,exit=6;
  const deckWidth=columns*spacing+.08,padDepth=rows*spacing+.08;
  const tiles=Array.from({length:columns*rows},(_,i)=>({
    n:i+1,x:(i%columns-(columns-1)/2)*spacing,z:centerZ+(Math.floor(i/columns)-(rows-1)/2)*spacing
  }));
  const key=(a,b)=>Math.min(a,b)+'-'+Math.max(a,b);
  function circuit({gaps,arrows}){
    const missing=new Set(gaps.map(([a,b])=>key(a,b)));
    const links=[],adjacent=tiles.map(()=>[]);
    function link(a,b){
      if(missing.has(key(a,b)))return;
      links.push([a,b]);adjacent[a-1].push(b);adjacent[b-1].push(a);
    }
    for(const {n} of tiles){
      if(n%columns)link(n,n+1);
      if(n+columns<=tiles.length)link(n,n+columns);
    }
    const neighbors=n=>adjacent[n-1]??[];
    function problem(path,next){
      if(!Number.isInteger(next)||!tiles[next-1])return 'gap';
      if(!path.length)return '';
      const last=path.at(-1);
      if(last===exit)return 'finish';
      if(!neighbors(last).includes(next))return 'gap';
      if(arrows.some(([a,b])=>next===a&&last===b))return 'direction';
      if(path.includes(next))return 'used';
      return '';
    }
    function valid(path){
      return Array.isArray(path)&&path.length<=tiles.length&&
        path.every((n,i)=>!problem(path.slice(0,i),n));
    }
    function complete(path){
      return path.length===tiles.length&&path.at(-1)===exit&&valid(path);
    }
    // 현재까지 켠 칸은 그대로 두고, 정문까지 빠짐없이 이을 수 있는 길을 찾는다.
    function extend(route){
      const last=route.at(-1);
      if(last===exit)return route.length===tiles.length;
      const choices=last===undefined?tiles.map(tile=>tile.n):neighbors(last);
      for(const next of choices){
        if(problem(route,next))continue;
        route.push(next);
        if(extend(route))return true;
        route.pop();
      }
      return false;
    }
    function hint(path){
      if(!valid(path)||complete(path))return null;
      for(let keep=path.length;keep>=0;keep--){
        const route=path.slice(0,keep);
        if(extend(route))return {undo:path.length-keep,next:route[keep]};
      }
      return null;
    }
    function begin(point,endpoint,visit,miss,preview){
      const hit=point&&tiles.find(t=>Math.hypot(point.x-t.x,point.z-t.z)<=spacing*.32);
      if(!hit||(endpoint!=null&&hit.n!==endpoint)){miss('start');return null}
      if(endpoint==null&&!visit(hit.n))return null;
      let current=hit,last=point,active=true;
      function stop(reason){active=false;preview(null);if(reason)miss(reason)}
      function sample(p){
        const dx=p.x-current.x,dz=p.z-current.z;
        if(Math.hypot(dx,dz)<=spacing*.18){preview(null);return}
        const horizontal=Math.abs(dx)>=Math.abs(dz);
        const cross=Math.abs(horizontal?dz:dx),forward=horizontal?dx:dz;
        if(cross>spacing*.31){stop('gap');return}
        const next=neighbors(current.n).map(n=>tiles[n-1]).find(tile=>
          horizontal?tile.z===current.z&&Math.sign(tile.x-current.x)===Math.sign(dx):
                     tile.x===current.x&&Math.sign(tile.z-current.z)===Math.sign(dz));
        if(!next){if(Math.abs(forward)>spacing*.34)stop('gap');else preview(null);return}
        if(Math.hypot(p.x-next.x,p.z-next.z)<=spacing*.18){
          preview(null);
          if(visit(next.n))current=next;else stop();
        }else preview({from:current.n,to:next.n,t:Math.min(1,Math.abs(forward)/spacing)});
      }
      return {
        move(point){
          if(!active)return;
          if(!point){stop('gap');return}
          // 포인터 이벤트가 드문 기기에서도 중간 스위치를 건너뛰거나 대각선으로 모서리를 자르지 않는다.
          const dx=point.x-last.x,dz=point.z-last.z;
          const count=Math.min(160,Math.max(1,Math.ceil(Math.hypot(dx,dz)/(spacing*.10))));
          for(let i=1;active&&i<=count;i++)sample({x:last.x+dx*i/count,z:last.z+dz*i/count});
          last=point;
        },
        end(){active=false;preview(null)}
      };
    }
    return {arrows,links,neighbors,problem,valid,complete,hint,begin};
  }
  return {tiles,columns,rows,key,tileWidth,centerZ,deckWidth,padDepth,exit,circuit};
})();

function createLobbyCircuit(scene,board,switches){
  const {tiles,key,deckWidth,padDepth,centerZ,exit}=LobbyPadGrid;
  const width=1024,height=Math.round(width*padDepth/deckWidth);
  const texture=InteriorArtwork.canvasMap(width,height,()=>{});
  const g=texture.image.getContext('2d');
  const surface=SchoolInterior.flat(scene,deckWidth,padDepth,0,.074,centerZ,texture);
  surface.material.transparent=true;surface.material.depthWrite=false;
  surface.userData.pickThrough=()=>true;
  const centers=tiles.map(({x,z})=>({x:(x/deckWidth+.5)*width,y:((z-centerZ)/padDepth+.5)*height}));
  let path=[],partial=null,dirty=true;
  function line(from,to,t,color,size){
    const a=centers[from-1],b=centers[to-1];
    g.beginPath();g.moveTo(a.x,a.y);g.lineTo(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
    g.strokeStyle=color;g.lineWidth=size;g.lineCap='round';g.stroke();
  }
  function live(a,b,t){line(a,b,t,'#9b4407',19);line(a,b,t,'#ffad20',13);line(a,b,t,'#fff0a8',4)}
  function draw(){
    if(!dirty)return;
    g.clearRect(0,0,width,height);
    const used=new Set(path.slice(1).map((n,i)=>key(path[i],n)));
    for(const [a,b] of board.links){
      line(a,b,1,'#3c4b57',16);line(a,b,1,'#97a6ad',7);
    }
    for(let i=1;i<path.length;i++)live(path[i-1],path[i],1);
    if(partial)live(partial.from,partial.to,partial.t);
    for(const arrow of board.arrows){
      const [from,to]=arrow.map(n=>centers[n-1]);
      g.save();g.translate((from.x+to.x)/2,(from.y+to.y)/2);
      g.rotate(Math.atan2(to.y-from.y,to.x-from.x));
      g.fillStyle='#fff4d7';g.strokeStyle='#485560';g.lineWidth=4;
      g.beginPath();g.roundRect(-32,-24,64,48,10);g.fill();g.stroke();
      g.fillStyle=used.has(key(...arrow))?'#7a3807':'#263644';
      g.beginPath();g.moveTo(-20,-6);g.lineTo(0,-6);g.lineTo(0,-17);g.lineTo(23,0);
      g.lineTo(0,17);g.lineTo(0,6);g.lineTo(-20,6);g.closePath();g.fill();g.restore();
    }
    const last=path.at(-1);
    if(last){
      const {x,y}=centers[last-1];
      g.strokeStyle='#ad530d';g.lineWidth=6;g.beginPath();g.roundRect(x-73,y-56,146,112,13);g.stroke();
    }
    const end=centers[exit-1];
    g.textAlign='center';g.textBaseline='middle';g.fillStyle='#23384a';g.fillRect(end.x-37,end.y+65,74,32);
    g.font='bold 23px "Malgun Gothic",sans-serif';g.fillStyle='#fff';g.fillText('정문',end.x,end.y+81);
    texture.needsUpdate=true;dirty=false;
  }
  function preview(next){
    if(next&&board.problem(path,next.to))next=null;
    if(!partial&&!next)return;
    partial=next;dirty=true;
  }
  draw();
  return {
    begin(point,visit,miss){return board.begin(point,path.at(-1),visit,miss,preview)},
    setPath(next){
      path=next;partial=null;dirty=true;
      const lit=new Set(path);
      switches.forEach(({n,setOn})=>setOn(lit.has(n)));
    },
    draw
  };
}
