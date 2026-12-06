'use strict';

const LobbyFloor=(()=>{
  const {box,flat,patchPlane,cylinder,rod,enclosure,groundShadow,standard}=SchoolInterior;
  const map=InteriorArtwork.canvasMap;
  const width=11.6,depth=11.5,height=3.8,spacing=1.39,tileWidth=1.30;
  const centerZ=3.60;
  const deckWidth=3*spacing+.09, padDepth=2*spacing+.09, guideDepth=1.48;
  const guideZ=centerZ-padDepth/2-guideDepth/2, deckCenter=centerZ-guideDepth/2;
  const tiles=Array.from({length:6},(_,i)=>({
    n:i+1,x:(i%3-1)*spacing,z:centerZ+(Math.floor(i/3)-.5)*spacing
  }));
  const colors={blue:'#1769be',yellow:'#e9a925'};
  const font=' "Malgun Gothic","Apple SD Gothic Neo",Arial,sans-serif';
  const names={blue:'파란불',yellow:'노란불'};
  const arrows={1:'→','-1':'←',3:'↓','-3':'↑'};
  const directions={1:'오른쪽','-1':'왼쪽',3:'아래','-3':'위'};
  function routeMarks(path,words=false){
    return path.slice(1).map((n,i)=>(words?directions:arrows)[n-path[i]]);
  }
  // 두 안내판을 모으면 바닥에도 같은 화살표가 나타난다. 한 세로줄은 같은 시각이다.
  function guideMap(known){
    return map(1440,500,(g,w,h)=>{
      g.fillStyle='#1d2b3b';g.fillRect(0,0,w,h);
      const startWidth=345,col=(w-startWidth-28)/5;
      g.textAlign='center';g.textBaseline='middle';
      ['blue','yellow'].forEach((color,r)=>{
        const cy=(r+.5)*h/2,ink=r?'#ffd052':'#7ac8ff',path=schoolQuestion[color];
        g.fillStyle=ink;g.beginPath();
        if(r)g.roundRect(25,cy-57,114,114,12);else g.arc(82,cy,58,0,2*Math.PI);
        g.fill();g.fillStyle='#182536';g.font='bold 83px Arial';
        g.fillText(known.includes(color+'Route')?path[0]:'?',82,cy+3);
        g.fillStyle=ink;g.font='bold 67px'+font;g.fillText('출발',238,cy);
        if(!known.includes(color+'Route')){
          g.fillStyle='#eff4fa';g.font='bold 58px'+font;g.fillText(r?'정문 오른쪽 안내판':'정문 왼쪽 안내판',startWidth+(w-startWidth)/2,cy);
          return;
        }
        routeMarks(path).forEach((mark,i)=>{
          const x=startWidth+i*col,top=r*h/2;
          if(i%2){g.fillStyle='#2b4054';g.fillRect(x,top,col,h/2)}
          g.fillStyle='#657687';g.fillRect(x,top+8,3,h/2-16);
          g.save();g.translate(startWidth+(i+.5)*col,cy);
          g.rotate({'→':0,'↓':Math.PI/2,'←':Math.PI,'↑':-Math.PI/2}[mark]);
          g.scale(1.13,1.13);
          g.fillStyle=ink;g.beginPath();g.moveTo(-61,-14);g.lineTo(8,-14);
          g.lineTo(8,-46);g.lineTo(66,0);g.lineTo(8,46);g.lineTo(8,14);g.lineTo(-61,14);
          g.closePath();g.fill();g.restore();
        });
      });
      g.fillStyle='#728190';g.fillRect(18,h/2-1,w-36,3);
    });
  }
  function tileAt(x,z){
    return tiles.find(tile=>Math.abs(x-tile.x)<=tileWidth/2&&Math.abs(z-tile.z)<=tileWidth/2)?.n??0;
  }
  function definition(){
    const clues=['blue','yellow'].map((color,i)=>{
      const x=(i?1:-1)*2.88;
      return {id:color+'Route',name:names[color]+' 길 안내판',xyz:[x,1.53,.16],
        surface:{width:1.77,height:.84},approach:{x,z:1.95}};
    });
    const lock={center:[1.67,1.24,.16],width:.34,height:.44};
    const pads=tiles.map(({n,x,z})=>{
      const color=['blue','yellow'].find(light=>schoolQuestion[light][0]===n);
      return {id:'tile'+n,name:n+'번 발판'+(color?', '+names[color]+' 출발':''),floorTile:n,
        xyz:[x,.052,z],surface:{width:tileWidth,height:tileWidth,tilt:-Math.PI/2},
        approach:{x,z},inspectFromAnySide:true};
    });
    const overview={x:0,z:6.8},floorView=[0,.06,centerZ];
    return {...RECOVERY_ROOMS.find(r=>r.kind==='lobby'),interior:true,kind:'lobby',
      wall:{width,height,z:0,back:depth},depth,ceilingMinimum:height,viewAngle:60,
      bounds:{left:-width/2+.25,right:width/2-.25,front:.32,back:depth-.28},
      entrance:{x:0,width:2.55,height:2.70},door:[0,1.35,.04],lock,clues,
      targets:[{id:'lock',name:'정문 출입 패드',xyz:lock.center,surface:lock,approach:{x:1.72,z:1.80}},...clues,...pads],
      obstacles:[[-5.77,-4.76,1.85,6.55],[4.76,5.77,1.85,6.55]],
      start:[0,1.55,8.55],portraitStart:[0,1.55,11.12],firstView:[0,.88,2.0],portraitView:[0,.74,2.0],
      overview,floorView,doorReveal:{x:0,z:2.35},
      stops:[floorView,...clues.map(c=>c.xyz),[0,1.5,0],[0,1.4,depth]]};
  }

  // The signs and the collected clues use the very same arrow sequence.
  function signMap(color,path){
    return map(760,296,(g,w,h)=>{
      g.fillStyle=color==='blue'?'#e3f1fd':'#fff3c8';g.fillRect(0,0,w,h);
      g.fillStyle=colors[color];g.fillRect(0,0,w,85);
      g.textAlign='center';g.textBaseline='middle';
      g.fillStyle=color==='blue'?'#fff':'#302b20';g.font='bold 48px'+font;g.fillText(names[color]+'의 길',w/2,43);
      g.fillStyle='#35404a';g.font='bold 30px'+font;g.fillText('출발',85,124);
      for(let i=0;i<5;i++)g.fillText(i+1,207+i*108,124);
      g.fillStyle='#b5c1c6';g.fillRect(37,151,w-74,3);
      g.fillStyle=colors[color];g.beginPath();
      if(color==='blue')g.arc(85,213,34,0,2*Math.PI);else g.roundRect(51,179,68,68,8);
      g.fill();
      g.fillStyle=color==='blue'?'#ffffff':'#322918';g.font='bold 42px'+font;g.fillText(path[0],85,214);
      g.font='bold 67px Arial';g.fillStyle='#303346';
      routeMarks(path).forEach((a,i)=>g.fillText(a,207+i*108,211));
    });
  }
  function surface(name,span,h,side){
    return map(1024,512,(g,w,hh)=>{
      const floor=name==='floor',ceiling=name==='ceiling';
      g.fillStyle=floor?'#e5e6e8':ceiling?'#faf9f3':'#fff4ba';g.fillRect(0,0,w,hh);
      if(floor){
        let seed=756;
        const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
        for(let i=0;i<7200;i++){
          const x=random()*w,y=random()*hh;
          g.fillStyle=['#c1c2c7','#f6f6f4','#c7cbd1','#e9d7bf'][i%4];
          g.fillRect(x,y,1+random()*2,.7+random()*1.3);
        }
        g.strokeStyle='#c1c4c7';g.lineWidth=1;
        for(let i=1;i<8;i++){g.beginPath();g.moveTo(i*w/8,0);g.lineTo(i*w/8,hh);g.stroke()}
        for(let i=1;i<6;i++){g.beginPath();g.moveTo(0,i*hh/6);g.lineTo(w,i*hh/6);g.stroke()}
      }else if(!ceiling){
        const wash=g.createLinearGradient(0,0,0,hh);
        wash.addColorStop(0,'#fff6cf');wash.addColorStop(.53,'#fff7c2');wash.addColorStop(1,'#ffe988');
        g.fillStyle=wash;g.fillRect(0,0,w,hh);
        g.fillStyle='#ffcf48';g.fillRect(0,hh*.73,w,hh*.27);
        g.fillStyle='#e77832';g.fillRect(0,hh*.73,w,5);
        if(side==='left'||side==='right'||side==='back'){
          const flip=side==='right';g.save();if(flip){g.translate(w,0);g.scale(-1,1)}
          ['#f8b22d','#f57934','#f05841'].forEach((ink,i)=>{
            const y=hh*.69+i*10;g.strokeStyle=ink;g.lineWidth=8;
            g.beginPath();g.moveTo(0,y);g.lineTo(w*.18,y);
            g.bezierCurveTo(w*.42,y,w*.48,y-hh*.33,w*.70,y-hh*.33);g.lineTo(w,y-hh*.33);g.stroke();
          });g.restore();
        }
      }
    });
  }
  function makeDoors(scene){
    const frame=standard('#ff8129',.48,.24),steel=standard('#bdc1c9',.46,.35);
    const glass=map(280,450,(g,w,h)=>{
      const light=g.createLinearGradient(0,0,w,h);light.addColorStop(0,'#ecf1fc');light.addColorStop(.52,'#cfdaed');light.addColorStop(1,'#aabed8');
      g.fillStyle=light;g.fillRect(0,0,w,h);
      g.fillStyle='#ffffff96';g.beginPath();g.moveTo(0,h*.67);g.lineTo(w,0);g.lineTo(w*.68,0);g.lineTo(0,h*.46);g.fill();
      g.fillStyle='#fff9f0c4';g.fillRect(0,h*.63,w,6);g.fillRect(0,h*.66,w,3);
    });
    for(const x of [-1.27,1.27])box(scene,.09,2.72,.17,x,1.36,.015,frame);
    box(scene,2.64,.10,.18,0,2.68,.02,frame);
    const leaves=[-1,1].map(side=>{
      const leaf=new School3D.Group();leaf.position.set(1.22*side,.015,.018);scene.add(leaf);
      const x=-.605*side;
      box(leaf,1.216,2.59,.066,x,1.295,0,frame);
      patchPlane(leaf,1.09,2.14,x,1.46,.036,glass);
      box(leaf,1.09,.23,.036,x,.21,.041,steel);
      box(leaf,.68,.045,.09,x,1.05,.10,steel);
      return {leaf,side};
    });
    const outside=map(1024,550,(g,w,h)=>{
      const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#7bbde3');sky.addColorStop(.69,'#ebeed3');sky.addColorStop(1,'#bdcf9f');
      g.fillStyle=sky;g.fillRect(0,0,w,h);
      for(const [x,y,r] of [[80,280,101],[198,294,74],[352,316,49],[758,285,78],[912,248,103]]){
        g.fillStyle='#708e70';g.fillRect(x-5,y,10,130);g.fillStyle='#80ab75';g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
        g.fillStyle='#a8c887';g.beginPath();g.arc(x-14,y-15,r*.74,Math.PI,Math.PI*1.88);g.fill();
      }
      g.fillStyle='#b6cf94';g.fillRect(0,380,w,h-380);
      g.fillStyle='#e3d3ad';g.beginPath();g.moveTo(480,380);g.lineTo(538,380);g.lineTo(740,h);g.lineTo(280,h);g.fill();
    });
    patchPlane(scene,11.4,6.1,0,2.55,-6.5,outside);
    box(scene,7,.08,7,0,-.056,-3.48,standard('#e4d8ba'));
    return amount=>leaves.forEach(({leaf,side})=>{leaf.rotation.y=-side*1.47*amount});
  }
  function fittings(scene){
    const timber=standard('#eea65e'),metal=standard('#46506a'),milk=new School3D.MeshBasicMaterial({color:'#fffaf0'});
    for(const x of [-3.5,0,3.5])for(const z of [2.12,6.1]){
      box(scene,.23,.055,1.77,x,height-.04,z,metal);box(scene,.19,.012,1.70,x,height-.075,z,milk);
    }
    const shadow=groundShadow(scene);
    for(const side of [-1,1]){
      const x=side*5.20;
      shadow(1.16,3.45,x,4.58,.005,.60);
      for(const z of [3.59,5.50])box(scene,.49,.39,.11,x,.2,z,metal);
      for(const offset of [-.18,0,.18])box(scene,.16,.10,2.63,x+offset,.44,4.54,timber);
      for(const y of [.66,.85])box(scene,.065,.13,2.63,x+side*.24,y,4.54,timber);
      for(const z of [3.59,5.50])box(scene,.05,.57,.05,x+side*.25,.56,z,metal);
      const z=2.32;
      cylinder(scene,.32,.25,.52,x,.26,z,standard('#f38647'));
      const greens=['#508346','#91b75d','#66964b'];
      for(let i=0;i<8;i++){
        const a=i*2.4,h=.8+.22*(i%3),dx=.24*Math.cos(a),dz=.24*Math.sin(a);
        rod(scene,[x,.43,z],[x+dx,h,z+dz],.014,metal);
        const leaf=new School3D.Mesh(new School3D.SphereGeometry(.21,10,8),standard(greens[i%3]));
        leaf.scale.set(.71,1.33,.59);leaf.position.set(x+dx,h,z+dz);leaf.rotation.z=-dx;scene.add(leaf);
      }
    }
    const sign=map(640,144,(g,w,h)=>{
      g.fillStyle='#ff9739';g.fillRect(0,0,w,h);g.fillStyle='#303346';g.textAlign='center';g.textBaseline='middle';
      g.font='bold 82px'+font;g.fillText('정  문',w/2,h/2);
    });
    patchPlane(scene,1.38,.31,0,2.98,.075,sign);
  }
  function tileTexture(n,pressed=false){
    return map(240,240,(g,w,h)=>{
      const grad=g.createLinearGradient(0,0,w,h);
      grad.addColorStop(0,'#fffef7');grad.addColorStop(1,'#e9e9ed');
      g.fillStyle=grad;g.fillRect(0,0,w,h);
      g.lineWidth=pressed?12:4;g.strokeStyle=pressed?'#465563':'#b4bbc3';g.strokeRect(8,8,w-16,h-16);
      g.font='bold 112px Arial';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#303346';g.fillText(n,w/2,h*.52);
    });
  }
  // 학생이 직접 고른 순서와 정답 재생에서 불빛이 지나온 길을 따로 그린다.
  function choiceBadge(scene,order){
    const ink=map(128,128,g=>{
      g.beginPath();g.arc(64,64,56,0,2*Math.PI);
      g.fillStyle='#26374b';g.fill();g.strokeStyle='#fffef5';g.lineWidth=7;g.stroke();
      g.fillStyle='white';g.textAlign='center';g.textBaseline='middle';
      g.font='bold 78px Arial';g.fillText(String(order),64,67);
    });
    const badge=flat(scene,.39,.39,0,.101,0,ink);
    badge.material.alphaTest=.12;badge.material.transparent=true;
    badge.visible=false;
    return badge;
  }
  function meetingRim(scene){
    const ink=map(256,256,g=>{
      const pair=g.createLinearGradient(0,0,256,128);
      pair.addColorStop(0,'#1673b9');pair.addColorStop(.47,'#439ada');
      pair.addColorStop(.51,'#ffcf49');pair.addColorStop(1,'#eba324');
      g.beginPath();g.roundRect(14,14,228,228,16);
      g.strokeStyle='#fffef5';g.lineWidth=24;g.stroke();
      g.strokeStyle=pair;g.lineWidth=14;g.stroke();
    });
    const rim=flat(scene,tileWidth-.02,tileWidth-.02,0,.094,0,ink);
    rim.material.transparent=true;rim.material.depthWrite=false;rim.visible=false;
    rim.userData.pickThrough=()=>true;
    return rim;
  }
  function lightRoute(scene,color,path){
    const blue=color==='blue',offset=blue?-.38:.38;
    const points=path.map(n=>({n,x:tiles[n-1].x+offset,z:tiles[n-1].z+offset}));
    const head=blue?cylinder(scene,.145,.145,.048,0,.12,0,standard('#267ec9'))
      :box(scene,.26,.048,.26,0,.12,0,standard('#ffc436'));
    const outline=new School3D.MeshBasicMaterial({color:blue?'#165484':'#945f0d'});
    const ink=new School3D.MeshBasicMaterial({color:blue?'#439ee0':'#ffca44'});
    // 두 색은 서로 다른 레인에 놓여 같은 구간을 지나도 한 색이 다른 색을 덮지 않는다.
    const links=points.slice(1).map((to,i)=>{
      const from=points[i],dx=to.x-from.x,dz=to.z-from.z,horizontal=dx!==0;
      const link=new School3D.Group();scene.add(link);link.visible=false;
      const y=blue?.068:.078;
      box(link,horizontal?1:.083,.004,horizontal?.083:1,0,y,0,outline);
      box(link,horizontal?1:.055,.004,horizontal?.055:1,0,y+.004,0,ink);
      return {link,from,dx,dz,horizontal,shown:0};
    });
    return function draw(turn,progress,pressed=0){
      links.forEach((part,index)=>{
        const amount=index+1<turn?1:index+1===turn?progress:0;
        if(amount===part.shown)return;
        part.shown=amount;part.link.visible=amount>0;
        if(!amount)return;
        part.link.position.set(part.from.x+part.dx*amount/2,0,part.from.z+part.dz*amount/2);
        if(part.horizontal)part.link.scale.x=Math.abs(part.dx)*amount;
        else part.link.scale.z=Math.abs(part.dz)*amount;
      });
      const from=points[Math.max(0,turn-1)],to=points[turn],n=progress<.5?from.n:to.n;
      head.position.set(from.x+(to.x-from.x)*progress,pressed===n?.097:.120,from.z+(to.z-from.z)*progress);
      head.userData.floorTile=n;
    };
  }
  function build(scene,room){
    scene.add(new School3D.HemisphereLight('#fff8ec','#bcbfc8',2.15));
    const sun=new School3D.DirectionalLight('#fff3d4',1.15);sun.position.set(-3,5,1);scene.add(sun);
    enclosure(scene,room,{surface},'#e37a35');fittings(scene);
    const setDoor=makeDoors(scene),rim=standard('#465069',.5,.24);
    for(const clue of room.clues){
      const color=clue.id==='blueRoute'?'blue':'yellow',[x,y,z]=clue.xyz;
      box(scene,clue.surface.width+.07,clue.surface.height+.07,.06,x,y,z-.05,rim);
      patchPlane(scene,clue.surface.width,clue.surface.height,x,y,z,signMap(color,schoolQuestion[color]));
    }
    const [x,y,z]=room.lock.center;
    box(scene,.35,.46,.12,x,y,z-.07,rim);
    const padMap=map(120,160,(g,w,h)=>{
      g.fillStyle='#393e56';g.fillRect(0,0,w,h);g.fillStyle='#f6f2de';g.textAlign='center';g.font='bold 23px'+font;g.fillText('발판',60,40);
      for(let i=0;i<6;i++)g.fillRect(21+(i%3)*28,67+Math.floor(i/3)*29,20,20);
    });
    patchPlane(scene,.34,.44,x,y,z,padMap);
    const deck=box(scene,deckWidth,.028,padDepth+guideDepth,0,.014,deckCenter,rim);
    deck.userData.floorGuide=true;
    const guide=flat(scene,deckWidth-.06,guideDepth-.04,0,.059,guideZ,guideMap([]));
    guide.userData.floorGuide=true;
    const pads=tiles.map(({n,x,z})=>{
      const group=new School3D.Group();group.position.set(x,0,z);scene.add(group);
      const edge=box(group,tileWidth,.036,tileWidth,0,.040,0,standard('#a2a6b3'));
      const normal=tileTexture(n);
      const face=flat(group,tileWidth-.025,tileWidth-.025,0,.060,0,normal);
      edge.userData.floorTile=face.userData.floorTile=n;
      return {group,face,normal};
    });
    const routes=['blue','yellow'].map(color=>lightRoute(scene,color,schoolQuestion[color]));
    const badges=[choiceBadge(scene,1),choiceBadge(scene,2)],meeting=meetingRim(scene);
    let choices=[],pressed=0,release=0,leg=null,glowUntil=0,guideMask='';
    function drawRoutes(turn,progress){
      for(const draw of routes)draw(turn,progress,pressed);
    }
    function placeBadges(){
      badges.forEach((badge,i)=>{
        const n=choices[i];badge.visible=!!n;
        if(!n)return;
        const tile=tiles[n-1];
        badge.position.set(tile.x+.425,.101+pads[n-1].group.position.y,tile.z-.425);
        badge.userData.floorTile=n;
      });
    }
    function setPressed(n){
      if(pressed){
        const pad=pads[pressed-1];pad.group.position.y=0;pad.face.material.map=pad.normal;
      }
      pressed=n;
      if(n){
        const pad=pads[n-1];pad.group.position.y=-.023;
        pad.face.material.map=pad.pressed??=tileTexture(n,true);
      }
      placeBadges();
    }
    drawRoutes(0,1);
    document.getElementById('roomView').dataset.interior='lobby';
    const floorCamera=new School3D.PerspectiveCamera(56,1,.04,42);
    // 발판과 위쪽 화살표판을 한 물체로 맞춘다. 카메라는 로비 천장 아래에 둔다.
    const rise=3.47,offset=.36,halfDepth=(padDepth+guideDepth)/2+.10;
    const distance=Math.hypot(rise,offset),nearEdge=distance-halfDepth*offset/distance;
    floorCamera.position.set(0,rise+.06,deckCenter+offset);floorCamera.lookAt(0,.06,deckCenter);
    return {setDoor,tileAt,
      floorCamera(aspect){
        const halfHeight=Math.max(halfDepth*rise/distance,(deckWidth/2+.10)/aspect)/nearEdge;
        const fov=2*Math.atan(halfHeight)*180/Math.PI;
        if(floorCamera.aspect!==aspect||floorCamera.fov!==fov){
          floorCamera.aspect=aspect;floorCamera.fov=fov;floorCamera.updateProjectionMatrix();
        }
        floorCamera.updateMatrixWorld();return floorCamera;
      },
      onFloorView(active){
        document.getElementById('musicGame').classList.toggle('floor-mode',active);
        document.getElementById('floorGuide').hidden=!active;
        document.getElementById('floorResponse').hidden=!active;
      },
      setFloorRoutes(found){
        const mask=['blueRoute','yellowRoute'].filter(id=>found.includes(id)).join(',');
        if(mask===guideMask)return;
        guide.material.map.dispose();guide.material.map=guideMap(found);guideMask=mask;
      },
      setDigits(device,effect){
        const now=performance.now();
        choices=device?.steps??[];
        setPressed(effect?.press??0);release=pressed?now+190:0;
        meeting.visible=false;glowUntil=0;
        leg=effect?.frame?{...effect.frame,start:now,arrive:effect.onArrive}:null;
        drawRoutes(leg?.turn??0,leg?.turn?0:1);
      },
      animate(_dt,reducedMotion){
        const now=performance.now();
        if(release&&now>=release){release=0;setPressed(0);if(!leg)drawRoutes(0,1)}
        if(leg){
          const t=reducedMotion||leg.turn===0?1:Math.min(1,(now-leg.start)/500);
          drawRoutes(leg.turn,t);
          if(t===1){
            const done=leg;leg=null;
            if(done.turn>0&&done.blue===done.yellow){
              const tile=tiles[done.blue-1];
              meeting.position.set(tile.x,.094,tile.z);meeting.visible=true;
              meeting.material.opacity=1;glowUntil=reducedMotion?0:now+620;
            }
            done.arrive();
          }
        }
        if(glowUntil){
          const t=Math.min(1,1-(glowUntil-now)/620);
          meeting.material.opacity=.64+.36*Math.sin(Math.PI*t);
          if(t===1)glowUntil=0;
        }
        return !!(release||leg||glowUntil);
      }
    };
  }
  return {definition,build,routeMarks,names};
})();
