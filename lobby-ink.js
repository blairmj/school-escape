'use strict';

// 화면 크기와 관계없이 입력, 선, 불빛 모두 같은 여섯 발판의 중심을 사용한다.
const LobbyPadGrid=(()=>{
  const spacing=1.39,tileWidth=1.30,centerZ=3.60;
  const deckWidth=3*spacing+.09,padDepth=2*spacing+.09;
  const tiles=Array.from({length:6},(_,i)=>({
    n:i+1,x:(i%3-1)*spacing,z:centerZ+(Math.floor(i/3)-.5)*spacing
  }));
  const edges=new Map();
  for(const [a,b] of [[1,2],[2,3],[4,5],[5,6],[1,4],[2,5],[3,6]]){
    const from=tiles[a-1],to=tiles[b-1],axis=from.x===to.x?'z':'x';
    const id=a+'-'+b;
    edges.set(id,{id,from,to,axis,along:axis==='x'?'z':'x',middle:(from[axis]+to[axis])/2});
  }
  function tileAt(x,z){
    return tiles.find(tile=>Math.abs(x-tile.x)<=tileWidth/2&&Math.abs(z-tile.z)<=tileWidth/2)?.n??0;
  }
  function addCrossings(route,start,end){
    // 두 포인터 입력 사이에 실제로 가로지른 경계만 잇는다. 빠르게 두 칸을 지나도 가운데 칸이 포함된다.
    const hits=[];
    for(const {id,from,axis,along,middle} of edges.values()){
      if(route.includes(id)||(start[axis]<middle)===(end[axis]<middle))continue;
      const t=(middle-start[axis])/(end[axis]-start[axis]);
      const across=start[along]+t*(end[along]-start[along]);
      if(Math.abs(across-from[along])<=tileWidth/2)hits.push({id,t});
    }
    for(const hit of hits.sort((a,b)=>a.t-b.t))route.push(hit.id);
  }
  function restoreStroke(stroke){
    if(stroke?.color!=='blue'&&stroke?.color!=='yellow')return null;
    if(Array.isArray(stroke.edges)){
      if(!stroke.edges.length||stroke.edges.length>edges.size||!stroke.edges.every(id=>edges.has(id)))return null;
      return {color:stroke.color,edges:[...new Set(stroke.edges)]};
    }
    // 이전 판은 자유선의 좌표를 0~1000 비율로 저장했다. 그 선이 지나간 발판 사이만 복원한다.
    const p=stroke.points;
    if(!Array.isArray(p)||p.length<4||p.length%2||!p.every(n=>Number.isInteger(n)&&n>=-1000&&n<=2000))return null;
    const point=i=>({x:(p[i]/1000-.5)*deckWidth,z:centerZ+(p[i+1]/1000-.5)*padDepth});
    const route=[];
    let last=point(0);
    for(let i=2;i<p.length;i+=2){
      const next=point(i);addCrossings(route,last,next);last=next;
    }
    return route.length?{color:stroke.color,edges:route}:null;
  }
  return {tiles,edges,tileWidth,centerZ,deckWidth,padDepth,tileAt,addCrossings,restoreStroke};
})();

function createLobbyInk(scene,starts){
  const {tiles,edges,tileAt,addCrossings,deckWidth,padDepth,centerZ}=LobbyPadGrid;
  const pixels=900,height=Math.round(pixels*padDepth/deckWidth);
  const texture=InteriorArtwork.canvasMap(pixels,height,()=>{});
  const ctx=texture.image.getContext('2d');
  const surface=SchoolInterior.flat(scene,deckWidth,padDepth,0,.063,centerZ,texture);
  surface.material.transparent=true;surface.material.depthWrite=false;
  surface.userData.pickThrough=()=>true;surface.visible=false;
  const centers=tiles.map(({x,z})=>[(x/deckWidth+.5)*pixels,((z-centerZ)/padDepth+.5)*height]);
  const empty=[];
  let stored=empty,pen='blue',current=null,last=null;

  function paint(stroke,begin=0){
    const blue=stroke.color==='blue';
    // 겹친 구간도 중심은 하나다. 넓은 파란 선 위로 가는 노란 선이 보이게 한다.
    ctx.globalCompositeOperation=blue?'destination-over':'source-over';
    ctx.strokeStyle=blue?'#176eb5':'#e1a016';ctx.lineWidth=blue?22:10;ctx.lineCap='round';
    ctx.beginPath();
    for(let i=begin;i<stroke.edges.length;i++){
      const {from,to}=edges.get(stroke.edges[i]);
      ctx.moveTo(...centers[from.n-1]);ctx.lineTo(...centers[to.n-1]);
    }
    ctx.stroke();
  }
  function redraw(){
    ctx.clearRect(0,0,pixels,height);
    for(const stroke of stored)paint(stroke);
    surface.visible=stored.length>0;texture.needsUpdate=true;
  }
  return {
    begin(point){
      if(!point||!tileAt(point.x,point.z))return false;
      const bulb=starts.find(start=>Math.hypot(point.x-start.x,point.z-start.z)<.22);
      current={color:bulb?.color??pen,edges:[]};last=point;
      return current.color;
    },
    extend(point){
      if(!current||!point)return false;
      const before=current.edges.length;
      addCrossings(current.edges,last,point);last=point;
      if(current.edges.length===before)return false;
      paint(current,before);surface.visible=true;texture.needsUpdate=true;return true;
    },
    finish(){
      const stroke=current;current=null;last=null;
      return stroke?.edges.length?stroke:null;
    },
    cancel(){current=null;last=null;redraw()},
    restore(device){
      pen=device?.pen==='yellow'?'yellow':'blue';
      const strokes=device?.strokes??empty;
      if(strokes!==stored){stored=strokes;current=null;last=null;redraw()}
    }
  };
}
