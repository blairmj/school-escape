'use strict';

const LobbyFloor=(()=>{
  const {box,flat,patchPlane,cylinder,rod,enclosure,groundShadow,standard}=SchoolInterior;
  const map=InteriorArtwork.canvasMap;
  const width=11.6,depth=11.5,height=3.8,spacing=1.39,tileWidth=1.30;
  const centerZ=3.60;
  const tiles=Array.from({length:6},(_,i)=>({
    n:i+1,x:(i%3-1)*spacing,z:centerZ+(Math.floor(i/3)-.5)*spacing
  }));
  const font=' "Malgun Gothic","Apple SD Gothic Neo",Arial,sans-serif';
  const names={blue:'파란불',yellow:'노란불'};
  const directions={1:{word:'오른쪽으로',angle:0},'-1':{word:'왼쪽으로',angle:Math.PI},
    3:{word:'아래로',angle:Math.PI/2},'-3':{word:'위로',angle:-Math.PI/2}};
  function lightOn(n){
    if(n===schoolQuestion.blueStart)return 'blue';
    if(n===schoolQuestion.yellowStart)return 'yellow';
    return null;
  }
  function tileAt(x,z){
    return tiles.find(tile=>Math.abs(x-tile.x)<=tileWidth/2&&Math.abs(z-tile.z)<=tileWidth/2)?.n??0;
  }
  function definition(){
    const lock={center:[1.67,1.24,.16],width:.34,height:.44};
    const pads=tiles.map(({n,x,z})=>{
      const light=lightOn(n),direction=directions[schoolQuestion.meeting-n];
      const name=n+'번 발판'+(light?', '+names[light]+', '+direction.word+' 한 칸':'');
      return {id:'tile'+n,name,floorTile:n,xyz:[x,.052,z],
        surface:{width:tileWidth,height:tileWidth,tilt:-Math.PI/2},approach:{x,z},inspectFromAnySide:true};
    });
    const overview={x:0,z:6.8},floorView=[0,.06,centerZ];
    return {...RECOVERY_ROOMS.find(r=>r.kind==='lobby'),interior:true,kind:'lobby',
      wall:{width,height,z:0,back:depth},depth,ceilingMinimum:height,viewAngle:60,
      bounds:{left:-width/2+.25,right:width/2-.25,front:.32,back:depth-.28},
      entrance:{x:0,width:2.55,height:2.70},door:[0,1.35,.04],lock,clues:[],
      targets:[{id:'lock',name:'정문 출입 패드',xyz:lock.center,surface:lock,approach:{x:1.72,z:1.80}},...pads],
      obstacles:[[-5.77,-4.76,1.85,6.55],[4.76,5.77,1.85,6.55]],
      start:[0,1.55,8.55],portraitStart:[0,1.55,10.90],firstView:[0,.88,2.0],portraitView:[0,.74,2.0],
      overview,floorView,doorReveal:{x:0,z:2.35},
      stops:[floorView,[width/2,1.5,depth/2],[0,1.5,0],[-width/2,1.5,depth/2],[0,1.4,depth]]};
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
  function tileTexture(n,state){
    return map(240,240,(g,w,h)=>{
      const light=lightOn(n);
      const palettes={idle:['#fffef7','#e9e9ed'],blue:['#b8e6ff','#73bcf5'],yellow:['#fff2ac','#ffcd53'],both:['#a7ddff','#ffcf53']};
      const [a,b]=palettes[state==='both'?'both':light??'idle'],grad=g.createLinearGradient(0,0,w,h);
      grad.addColorStop(0,a);if(state==='both'){grad.addColorStop(.49,a);grad.addColorStop(.51,b)}grad.addColorStop(1,b);
      g.fillStyle=grad;g.fillRect(0,0,w,h);
      g.lineWidth=state==='press'?12:5;g.strokeStyle=state==='press'?'#b74425':light||state==='both'?'#39465b':'#b6bdc4';
      g.strokeRect(8,8,w-16,h-16);g.textAlign='center';g.textBaseline='middle';g.fillStyle='#26344b';
      if(!light){g.font='bold 105px Arial';g.fillText(n,w/2,h*.53);return}
      g.font='bold 52px Arial';g.fillText(n,43,46);
      g.font='bold 33px'+font;g.fillText(names[light],153,46);
      // 숫자판 위에 직접 그린 화살표와 화면 읽기용 방향 설명은 같은 이동값을 사용한다.
      g.translate(w/2,144);g.rotate(directions[schoolQuestion.meeting-n].angle);
      g.beginPath();g.moveTo(-64,-15);g.lineTo(16,-15);g.lineTo(16,-44);
      g.lineTo(68,0);g.lineTo(16,44);g.lineTo(16,15);g.lineTo(-64,15);g.closePath();g.fill();
    });
  }
  function build(scene,room){
    scene.add(new School3D.HemisphereLight('#fff8ec','#bcbfc8',2.15));
    const sun=new School3D.DirectionalLight('#fff3d4',1.15);sun.position.set(-3,5,1);scene.add(sun);
    enclosure(scene,room,{surface},'#e37a35');fittings(scene);
    const setDoor=makeDoors(scene),rim=standard('#465069',.5,.24);
    const [x,y,z]=room.lock.center;
    box(scene,.35,.46,.12,x,y,z-.07,rim);
    const padMap=map(120,160,(g,w,h)=>{
      g.fillStyle='#393e56';g.fillRect(0,0,w,h);g.fillStyle='#f6f2de';g.textAlign='center';g.font='bold 23px'+font;g.fillText('발판',60,40);
      for(let i=0;i<6;i++)g.fillRect(21+(i%3)*28,67+Math.floor(i/3)*29,20,20);
    });
    patchPlane(scene,.34,.44,x,y,z,padMap);
    box(scene,spacing*3+.09,.028,spacing*2+.09,0,.014,centerZ,rim);
    const pads=tiles.map(({n,x,z})=>{
      const group=new School3D.Group();group.position.set(x,0,z);scene.add(group);
      const edge=box(group,tileWidth,.036,tileWidth,0,.040,0,standard('#a2a6b3'));
      const idle=tileTexture(n,'idle');
      const face=flat(group,tileWidth-.025,tileWidth-.025,0,.060,0,idle);
      edge.userData.floorTile=face.userData.floorTile=n;
      return {n,group,face,edge,cache:{idle},state:'idle'};
    });
    // 정답을 누르면 두 불빛이 동시에 출발하고 같은 칸에 도착한 뒤 문을 연다.
    const goal=tiles[schoolQuestion.meeting-1];
    const lights=[
      {from:tiles[schoolQuestion.blueStart-1],offset:-.22,mesh:cylinder(scene,.15,.15,.04,0,.10,0,standard('#176bb8'))},
      {from:tiles[schoolQuestion.yellowStart-1],offset:.22,mesh:box(scene,.27,.045,.27,0,.10,0,standard('#ef9e13'))}
    ];
    for(const light of lights)light.mesh.visible=false;
    let pressed=0,release=0,flight=null,joined=false;
    function paint(){
      for(const p of pads){
        const state=joined&&p.n===goal.n?'both':p.n===pressed?'press':'idle';
        p.group.position.y=pressed===p.n?-.024:0;
        if(p.state===state)continue;
        p.edge.material.color.set({idle:'#a2a6b3',press:'#a84a20',both:'#ffac35'}[state]);
        p.face.material.map=p.cache[state]??=tileTexture(p.n,state);p.state=state;
      }
    }
    document.getElementById('roomView').dataset.interior='lobby';
    const floorCamera=new School3D.PerspectiveCamera(56,1,.04,42);
    floorCamera.position.set(0,3.27,centerZ+2.04);floorCamera.lookAt(0,.06,centerZ);
    const distance=Math.hypot(3.21,2.04),nearEdge=distance-(spacing+.08)*2.04/distance;
    return {setDoor,tileAt,
      floorCamera(aspect,zoom){
        const halfHeight=Math.max((spacing+.36)/nearEdge,(spacing*1.5+.25)/(nearEdge*aspect));
        const fov=2*Math.atan(halfHeight/zoom)*180/Math.PI;
        if(floorCamera.aspect!==aspect||floorCamera.fov!==fov){
          floorCamera.aspect=aspect;floorCamera.fov=fov;floorCamera.updateProjectionMatrix();
        }
        floorCamera.updateMatrixWorld();return floorCamera;
      },
      onFloorView(active){
        document.getElementById('floorFeedback').hidden=!active;
        document.getElementById('floorView').textContent=active?'로비 둘러보기':'발판 보기';
      },
      setDigits(value,effect){
        pressed=effect?.press??0;release=pressed?performance.now()+550:0;joined=false;
        flight=effect?.onMeeting?{elapsed:0,done:effect.onMeeting}:null;
        for(const {mesh,from} of lights){mesh.visible=!!flight;mesh.position.set(from.x,.10,from.z)}
        paint();
      },
      animate(dt,reducedMotion){
        if(release&&performance.now()>=release){release=0;pressed=0;paint()}
        if(!flight)return !!release;
        flight.elapsed+=dt;
        const travel=reducedMotion?0:.55,t=travel?Math.min(1,flight.elapsed/travel):1;
        for(const {mesh,from,offset} of lights){
          mesh.position.x=from.x+(goal.x+offset-from.x)*t;
          mesh.position.z=from.z+(goal.z-.34-from.z)*t;
        }
        if(t===1&&!joined){joined=true;paint()}
        if(flight.elapsed>=travel+.6){const done=flight.done;flight=null;done();return false}
        return true;
      }
    };
  }
  return {definition,build};
})();
