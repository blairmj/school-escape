'use strict';

// Rendering, pointer tracing, keyboard input and restored saves use the same floor coordinates.
const LobbyPadGrid=(()=>{
  const spacing=1.39,tileWidth=1.30,centerZ=3.60;
  const deckWidth=3*spacing+.09,padDepth=2*spacing+.09,start=2,exit=6;
  const tiles=Array.from({length:6},(_,i)=>({
    n:i+1,x:(i%3-1)*spacing,z:centerZ+(Math.floor(i/3)-.5)*spacing
  }));
  const wires=[[1,2],[2,3],[1,4],[2,5],[4,5],[3,6]];
  const key=(a,b)=>Math.min(a,b)+'-'+Math.max(a,b);
  const neighbors=n=>wires.filter(wire=>wire.includes(n)).map(([a,b])=>a===n?b:a);
  function problem(path,next,arrow){
    const last=path.at(-1);
    if(!neighbors(last).includes(next))return 'gap';
    if(last===arrow[1]&&next===arrow[0])return 'direction';
    const edge=key(last,next);
    if(path.some((n,i)=>i>0&&key(path[i-1],n)===edge))return 'used';
    return '';
  }
  function valid(path,arrow){
    if(!Array.isArray(path)||path.length>wires.length+1||path[0]!==start)return false;
    return path.slice(1).every((n,i)=>!problem(path.slice(0,i+1),n,arrow));
  }
  function complete(path,arrow){
    return path.length===wires.length+1&&path.at(-1)===exit&&valid(path,arrow);
  }
  function begin(point,endpoint,visit,miss,preview){
    let current=tiles[endpoint-1],last=point,active=true;
    if(!point||Math.hypot(point.x-current.x,point.z-current.z)>spacing*.27){miss('start');return null}
    function stop(reason){active=false;preview(null);if(reason)miss(reason)}
    function sample(p){
      const dx=p.x-current.x,dz=p.z-current.z;
      if(Math.hypot(dx,dz)<=spacing*.16){preview(null);return}
      const horizontal=Math.abs(dx)>=Math.abs(dz);
      const cross=Math.abs(horizontal?dz:dx),forward=horizontal?dx:dz;
      if(cross>spacing*.30){stop('gap');return}
      const next=neighbors(current.n).map(n=>tiles[n-1]).find(tile=>
        horizontal?tile.z===current.z&&Math.sign(tile.x-current.x)===Math.sign(dx):
                   tile.x===current.x&&Math.sign(tile.z-current.z)===Math.sign(dz));
      if(!next){if(Math.abs(forward)>spacing*.32)stop('gap');else preview(null);return}
      if(Math.hypot(p.x-next.x,p.z-next.z)<=spacing*.16){
        preview(null);
        if(visit(next.n))current=next;else stop();
      }else preview({from:current.n,to:next.n,t:Math.min(1,Math.abs(forward)/spacing)});
    }
    return {
      move(point){
        if(!active)return;
        if(!point){stop('gap');return}
        // Sample along the segment as well, so a single fast event cannot skip a centre or cut a corner.
        const dx=point.x-last.x,dz=point.z-last.z;
        const count=Math.min(160,Math.max(1,Math.ceil(Math.hypot(dx,dz)/(spacing*.10))));
        for(let i=1;active&&i<=count;i++)sample({x:last.x+dx*i/count,z:last.z+dz*i/count});
        last=point;
      },
      end(){active=false;preview(null)}
    };
  }
  return {tiles,wires,neighbors,key,tileWidth,centerZ,deckWidth,padDepth,start,exit,problem,valid,complete,begin};
})();

function createLobbyCircuit(scene,arrow){
  const {tiles,wires,key,deckWidth,padDepth,centerZ,start,exit}=LobbyPadGrid;
  const width=900,height=Math.round(width*padDepth/deckWidth);
  const texture=InteriorArtwork.canvasMap(width,height,()=>{});
  const g=texture.image.getContext('2d');
  const surface=SchoolInterior.flat(scene,deckWidth,padDepth,0,.071,centerZ,texture);
  surface.material.transparent=true;surface.material.depthWrite=false;
  surface.userData.pickThrough=()=>true;
  const centers=tiles.map(({x,z})=>({x:(x/deckWidth+.5)*width,y:((z-centerZ)/padDepth+.5)*height}));
  let path=[start],partial=null,dirty=true;
  function line(from,to,t,color,size){
    const a=centers[from-1],b=centers[to-1];
    g.beginPath();g.moveTo(a.x,a.y);g.lineTo(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
    g.strokeStyle=color;g.lineWidth=size;g.lineCap='round';g.stroke();
  }
  function dot(x,y,r,color){
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill();
  }
  function draw(){
    if(!dirty)return;
    g.clearRect(0,0,width,height);
    const used=new Set(path.slice(1).map((n,i)=>key(path[i],n)));
    const powered=new Set(path);
    for(const [a,b] of wires){
      line(a,b,1,'#324153',21);
      line(a,b,1,'#83919e',9);
    }
    function live(a,b,t){line(a,b,t,'#ac510b',22);line(a,b,t,'#ffa311',16);line(a,b,t,'#fff192',6)}
    for(let i=1;i<path.length;i++)live(path[i-1],path[i],1);
    if(partial)live(partial.from,partial.to,partial.t);
    // The direction marker stays legible even when a glowing wire runs through it.
    const [from,to]=arrow.map(n=>centers[n-1]);
    g.save();g.translate((from.x+to.x)/2,(from.y+to.y)/2);
    g.rotate(Math.atan2(to.y-from.y,to.x-from.x));
    g.fillStyle=used.has(key(...arrow))?'#714109':'#344052';g.strokeStyle='#fff9e6';g.lineWidth=4;
    g.lineJoin='round';g.beginPath();g.moveTo(-22,-8);g.lineTo(0,-8);g.lineTo(0,-21);
    g.lineTo(28,0);g.lineTo(0,21);g.lineTo(0,8);g.lineTo(-22,8);g.closePath();g.stroke();g.fill();g.restore();
    tiles.forEach(({n},i)=>{
      const {x,y}=centers[i],lit=powered.has(n);
      if(n===path.at(-1)){dot(x,y,37,'#ffd77b');dot(x,y,30,'#613612')}
      dot(x,y,25,'#364350');dot(x,y,18,lit?'#ffb522':'#e4e9e9');
      dot(x-2,y-3,lit?8:5,lit?'#fff8cc':'#a0acb3');
      if(n===start||n===exit){
        const label=n===start?'전원':'정문';
        g.fillStyle='#344151';g.fillRect(x-38,y+41,76,35);
        g.fillStyle='#fff';g.font='bold 25px "Malgun Gothic", sans-serif';g.textAlign='center';
        g.textBaseline='middle';g.fillText(label,x,y+59);
      }
    });
    texture.needsUpdate=true;dirty=false;
  }
  function preview(next){
    if(next&&LobbyPadGrid.problem(path,next.to,arrow))next=null;
    if(!partial&&!next)return;
    partial=next;dirty=true;
  }
  draw();
  return {
    begin(point,visit,miss){return LobbyPadGrid.begin(point,path.at(-1),visit,miss,preview)},
    setPath(next){path=next;partial=null;dirty=true},
    draw
  };
}
