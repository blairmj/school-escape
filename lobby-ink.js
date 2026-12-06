'use strict';

// 발판 위에 놓인 투명한 질감 한 장에 학생의 실제 포인터 경로를 그린다.
// 좌표는 발판에 상대적인 값으로 저장하므로 화면을 돌리거나 크기를 바꿔도 같은 자리에 남는다.
function createLobbyInk(scene,width,depth,centerZ,starts){
  const pixels=900,height=Math.round(pixels*depth/width);
  const texture=InteriorArtwork.canvasMap(pixels,height,()=>{});
  const ctx=texture.image.getContext('2d');
  const surface=SchoolInterior.flat(scene,width,depth,0,.063,centerZ,texture);
  surface.material.transparent=true;surface.material.depthWrite=false;
  surface.userData.pickThrough=()=>true;surface.visible=false;
  const empty=[];
  let stored=empty,pen='blue',current=null;

  function usePen(color){
    const blue=color==='blue';
    // 같은 선분을 두 색으로 덧그려도 가는 노란 선 양옆에 파란 선이 보인다.
    ctx.globalCompositeOperation=blue?'destination-over':'source-over';
    ctx.strokeStyle=blue?'#176eb5':'#e1a016';ctx.lineWidth=blue?15:10;
    ctx.lineCap='round';ctx.lineJoin='round';
  }
  function paint(points,start=0){
    ctx.beginPath();ctx.moveTo(points[start]*pixels/1000,points[start+1]*height/1000);
    for(let i=start+2;i<points.length;i+=2)ctx.lineTo(points[i]*pixels/1000,points[i+1]*height/1000);
    ctx.stroke();
  }
  function redraw(){
    ctx.clearRect(0,0,pixels,height);
    for(const stroke of stored){usePen(stroke.color);paint(stroke.points)}
    surface.visible=stored.length>0;texture.needsUpdate=true;
  }
  function coord(n){return Math.round(1000*Math.max(-1,Math.min(2,n)))}
  return {
    // 바깥에서 움직인 좌표도 반영하되 실제 선은 발판의 테두리에서 잘린다.
    point(x,z){return [coord(x/width+.5),coord((z-centerZ)/depth+.5)]},
    begin(point){
      if(!point||point.some(n=>n<0||n>1000))return false;
      const x=(point[0]/1000-.5)*width,z=centerZ+(point[1]/1000-.5)*depth;
      const bulb=starts.find(start=>Math.hypot(x-start.x,z-start.z)<.22);
      const color=bulb?.color??pen;
      current={color,points:point.slice()};usePen(color);return color;
    },
    extend(point){
      if(!current||!point)return false;
      const p=current.points,i=p.length-2,dx=point[0]-p[i],dy=point[1]-p[i+1];
      if(dx*dx+dy*dy<4)return false;
      p.push(...point);paint(p,i);
      // 직선 구간의 중간 점은 모양에 영향을 주지 않으므로 저장할 필요가 없다.
      if(i>=2){
        const ax=p[i]-p[i-2],ay=p[i+1]-p[i-1];
        if(ax*dy===ay*dx&&ax*dx+ay*dy>=0)p.splice(i,2);
      }
      surface.visible=true;texture.needsUpdate=true;return true;
    },
    finish(){
      const stroke=current;current=null;
      return stroke&&stroke.points.length>=4?stroke:null;
    },
    cancel(){current=null;redraw()},
    restore(device){
      pen=device?.pen==='yellow'?'yellow':'blue';
      const strokes=device?.strokes??empty;
      if(strokes!==stored){stored=strokes;current=null;redraw()}
    }
  };
}
