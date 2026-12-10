'use strict';

const LobbyFloor=(()=>{
  const {box,flat,patchPlane,cylinder,rod,enclosure,groundShadow,standard}=SchoolInterior;
  const map=InteriorArtwork.canvasMap;
  const width=11.6,depth=11.5,height=3.8,guideDepth=.54;
  const {tiles,tileWidth,centerZ,deckWidth,padDepth}=LobbyPadGrid;
  const guideZ=centerZ-padDepth/2-guideDepth/2, deckCenter=centerZ-guideDepth/2;
  const font=' "Malgun Gothic","Apple SD Gothic Neo",Arial,sans-serif';
  const signTitles={wirePlan:'정문 스위치',oneWaySign:'한쪽으로 가는 길'};
  function guideMap(){
    return map(1280,200,(g,w,h)=>{
      g.fillStyle='#283746';g.fillRect(0,0,w,h);
      g.fillStyle='#ffb53e';g.fillRect(0,0,18,h);
      g.fillStyle='#fff9e8';g.font='bold 97px'+font;g.textBaseline='middle';
      g.fillText('정문 스위치',73,h/2);
      g.lineWidth=12;g.strokeStyle='#ffc557';g.lineCap='round';
      g.beginPath();g.arc(w-110,h/2+5,43,-Math.PI*.27,Math.PI*1.27);g.stroke();
      g.beginPath();g.moveTo(w-110,h/2-51);g.lineTo(w-110,h/2-4);g.stroke();
    });
  }
  function definition(){
    const clues=Object.entries(signTitles).map(([id,name],i)=>{
      const x=(i?1:-1)*2.88;
      return {id,name,xyz:[x,1.53,.16],surface:{width:1.77,height:.84},approach:{x,z:1.95}};
    });
    const lock={center:[1.67,1.24,.16],width:.34,height:.44};
    const pads=tiles.map(({n,x,z})=>({
      id:'tile'+n,name:n+'번 스위치'+(n===LobbyPadGrid.exit?', 정문':''),floorTile:n,
      xyz:[x,.166,z],surface:{width:tileWidth,height:tileWidth,tilt:-Math.PI/2},
      approach:{x,z},inspectFromAnySide:true
    }));
    const overview={x:0,z:6.8},floorView=[0,.166,centerZ];
    return {...RECOVERY_ROOMS.find(r=>r.kind==='lobby'),interior:true,kind:'lobby',circuit:LobbyPadGrid.circuit(schoolQuestion),
      wall:{width,height,z:0,back:depth},depth,ceilingMinimum:height,viewAngle:60,
      bounds:{left:-width/2+.25,right:width/2-.25,front:.32,back:depth-.28},
      entrance:{x:0,width:2.55,height:2.70},door:[0,1.35,.04],lock,clues,
      targets:[{id:'lock',name:'정문 스위치 안내판',xyz:lock.center,surface:lock,approach:{x:1.72,z:1.80}},...clues,...pads],
      obstacles:[[-5.77,-4.76,1.85,6.55],[4.76,5.77,1.85,6.55]],
      start:[0,1.55,8.55],portraitStart:[0,1.55,11.12],firstView:[0,.88,2.0],portraitView:[0,.74,2.0],
      overview,floorView,doorReveal:{x:0,z:2.35,holdClosedMs:0},
      stops:[floorView,...clues.map(c=>c.xyz),[0,1.5,0],[0,1.4,depth]]};
  }

  function signMap(id){
    return map(760,296,(g,w,h)=>{
      g.fillStyle='#fff4d4';g.fillRect(0,0,w,h);g.fillStyle='#314354';g.fillRect(0,0,w,86);
      g.font='bold 45px'+font;g.textAlign='center';g.textBaseline='middle';
      g.fillStyle='#fff8e6';g.fillText(signTitles[id],w/2,43);
      g.fillStyle='#384651';g.font='bold 60px'+font;
      if(id==='wirePlan')g.fillText('마지막 스위치   6번',w/2,175);
      else schoolQuestion.arrows.forEach(([a,b],i)=>g.fillText(a+'  →  '+b,w*(.26+.48*i),175));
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
  // Each numbered rocker tilts about its own hinge. Returning to a switch keeps it lit.
  function makeSwitch(scene,{n,x,z},plate,metal){
    const rim=box(scene,tileWidth,.038,tileWidth,x,.041,z,metal);
    const base=flat(scene,tileWidth-.010,tileWidth-.010,x,.062,z,plate);
    const socket=box(scene,.55,.055,.42,x,.092,z,standard('#303c46'));
    const hinge=new School3D.Group();hinge.position.set(x,.129,z);scene.add(hinge);
    const key=box(hinge,.47,.074,.355,0,0,0,standard('#4d5b66'));
    const faces=[false,true].map(lit=>map(224,170,(g,w,h)=>{
      const color=g.createLinearGradient(0,0,0,h);
      color.addColorStop(0,lit?'#ffe499':'#758692');color.addColorStop(.60,lit?'#ffc64d':'#526372');
      color.addColorStop(1,lit?'#e8911b':'#354553');g.fillStyle=color;g.fillRect(0,0,w,h);
      g.fillStyle=lit?'#392800':'#ffffff';g.textAlign='center';g.textBaseline='middle';
      g.font='bold 105px Arial,sans-serif';g.fillText(n,w/2,h*.48);
      g.fillStyle=lit?'#fff3c7':'#b6c2c8';g.fillRect(w*.37,h*.85,w*.26,5);
    }));
    const face=flat(hinge,.467,.35,0,.039,0,faces[0]);
    for(const part of [rim,base,socket,key,face])part.userData.floorTile=n;
    let powered=null;
    function setOn(lit){
      if(lit===powered)return;
      powered=lit;hinge.rotation.x=lit ? .12 : -.15;face.material.map=faces[Number(lit)];
    }
    setOn(false);
    return {n,setOn};
  }
  function build(scene,room){
    scene.add(new School3D.HemisphereLight('#fff8ec','#bcbfc8',2.15));
    const sun=new School3D.DirectionalLight('#fff3d4',1.15);sun.position.set(-3,5,1);scene.add(sun);
    enclosure(scene,room,{surface},'#e37a35');fittings(scene);
    const setDoor=makeDoors(scene),rim=standard('#465069',.5,.24);
    for(const clue of room.clues){
      const [x,y,z]=clue.xyz;
      box(scene,clue.surface.width+.07,clue.surface.height+.07,.06,x,y,z-.05,rim);
      patchPlane(scene,clue.surface.width,clue.surface.height,x,y,z,signMap(clue.id));
    }
    const [x,y,z]=room.lock.center;
    box(scene,.35,.46,.12,x,y,z-.07,rim);
    const padMap=map(120,160,(g,w,h)=>{
      g.fillStyle='#393e56';g.fillRect(0,0,w,h);g.fillStyle='#f6f2de';g.textAlign='center';g.font='bold 23px'+font;g.fillText('스위치',60,40);
      for(let i=0;i<16;i++)g.fillRect(18+(i%4)*22,56+Math.floor(i/4)*22,15,15);
    });
    patchPlane(scene,.34,.44,x,y,z,padMap);
    const deck=box(scene,deckWidth,.028,padDepth+guideDepth,0,.014,deckCenter,rim);
    deck.userData.floorGuide=true;
    const guide=flat(scene,deckWidth-.06,guideDepth-.04,0,.059,guideZ,guideMap());
    guide.userData.floorGuide=true;
    const plate=map(128,128,(g,w,h)=>{
      g.fillStyle='#eeeae2';g.fillRect(0,0,w,h);
      g.strokeStyle='#d5d7d3';g.lineWidth=1;g.strokeRect(2,2,w-4,h-4);
    });
    const metal=standard('#c5cacc');
    const switches=tiles.map(tile=>makeSwitch(scene,tile,plate,metal));
    const floorCircuit=createLobbyCircuit(scene,room.circuit,switches);
    document.getElementById('roomView').dataset.interior='lobby';
    const floorCamera=new School3D.PerspectiveCamera(56,1,.04,42);
    // 스위치판 전체가 보이도록 맞춘다. 카메라는 로비 천장 아래에 둔다.
    const rise=3.47,offset=.36,halfDepth=(padDepth+guideDepth)/2+.10;
    const distance=Math.hypot(rise,offset),nearEdge=distance-halfDepth*offset/distance;
    floorCamera.position.set(0,rise+.06,deckCenter+offset);floorCamera.lookAt(0,.06,deckCenter);
    return {setDoor,floorCircuit,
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
      setDigits(device){
        const path=device?.path??[];
        floorCircuit.setPath(path);
        for(const button of document.querySelectorAll('#spots [data-object^="tile"]')){
          const number=Number(button.dataset.object.slice(4));
          button.setAttribute('aria-pressed',String(path.includes(number)));
        }
      }
    };
  }
  return {definition,build,signTitles};
})();
