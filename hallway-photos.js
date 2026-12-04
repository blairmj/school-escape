'use strict';

const HallwayPhotos=(()=>{
  const names={classroom:'우리 반 문',exit:'현관문',clock:'벽시계',plant:'화분',globe:'지구본',umbrella:'우산',trophy:'트로피'};
  const letters=['가','나','다','라','마'];
  const width=160,height=132,cache=new Map();
  function canvas(w,h){
    const el=document.createElement('canvas');el.width=w;el.height=h;return el;
  }
  function ellipse(g,x,y,rx,ry,fill,angle=0){
    g.fillStyle=fill;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,2*Math.PI);g.fill();
  }
  function path(g,shape,fill,stroke,line=2){
    const p=new Path2D(shape);
    if(fill){g.fillStyle=fill;g.fill(p)}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=line;g.lineCap='round';g.lineJoin='round';g.stroke(p)}
  }
  function rect(g,x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
  function words(g,text,x,y,size,color){
    g.textAlign='center';g.textBaseline='middle';g.font='bold '+size+'px "Malgun Gothic",sans-serif';
    g.fillStyle=color;g.fillText(text,x,y);
  }
  function door(g,exit,x){
    g.save();g.translate(x,0);
    rect(g,-30,35,60,76,exit?'#386775':'#995d43');
    rect(g,-26,39,52,70,exit?'#e7f1df':'#eaa963');
    if(exit){
      const sky=g.createLinearGradient(0,40,0,101);sky.addColorStop(0,'#72adc0');sky.addColorStop(1,'#ffdd9b');
      rect(g,-24,40,48,55,sky);
      path(g,'M-24 87L-13 71L-6 84L5 67L14 81L24 70V95H-24Z','#76a487');
      rect(g,-1.5,39,3,70,'#386775');rect(g,-25,83,50,3,'#386775');
    }else{
      rect(g,-21,44,42,27,'#527578');rect(g,-18,47,36,21,'#b4d3c9');
      path(g,'M-17 66L1 47H12L-6 66Z','#deebdc');
      rect(g,15,79,7,3,'#704b39');rect(g,-21,97,42,4,'#cf8754');
    }
    rect(g,-22,15,44,17,exit?'#1b6856':'#275e85');words(g,exit?'현관':'우리 반',0,24,11,'#fff');
    g.restore();
  }
  function object(g,id,x){
    g.save();g.translate(x,0);
    if(id==='clock'){
      ellipse(g,1,54,31,31,'#b1a894');ellipse(g,0,51,31,31,'#316884');
      ellipse(g,0,51,26,26,'#fffae8');
      g.save();g.translate(0,51);
      for(let n=0;n<12;n++){rect(g,-1,-23,2,n%3===0?5:3,'#376071');g.rotate(Math.PI/6)}
      path(g,'M-11 -6L0 0L10 -14',null,'#284655',3.3);ellipse(g,0,0,2.5,2.5,'#d07946');g.restore();
    }else if(id==='plant'){
      ellipse(g,0,112,27,4,'#bdab8c');
      path(g,'M0 88Q1 62 -9 38M1 84Q6 63 20 53M-1 81Q-9 67 -24 58',null,'#426648',3);
      for(const [a,b,rx,ry,tilt,color] of [[-15,45,10,17,-.7,'#3a765e'],[12,55,11,17,.8,'#619456'],[-24,60,9,15,-.95,'#64934d'],[0,41,9,16,.15,'#477e58'],[22,64,8,13,1.05,'#427d65']])
        ellipse(g,a,b,rx,ry,color,tilt);
      path(g,'M-20 81H20L15 110Q0 116 -15 110Z','#bb634b');rect(g,-23,79,46,8,'#db8b67');
      path(g,'M-12 91L-9 106',null,'#e5a27c',3);
    }else if(id==='globe'){
      ellipse(g,0,112,27,4,'#bdab8c');
      rect(g,-3,87,6,22,'#916442');ellipse(g,0,109,22,4,'#865c44');
      path(g,'M13 24C58 54 25 100 -8 91',null,'#b58344',5);
      ellipse(g,0,58,29,29,'#5596a7');
      g.save();g.beginPath();g.arc(0,58,28,0,2*Math.PI);g.clip();
      path(g,'M-29 44L-15 36L-5 40L-8 49L-17 52L-10 60L-16 66L-26 59ZM3 35L14 39L23 35L32 47L24 54L13 53L10 62L2 57L6 48ZM1 64L13 61L14 70L7 80L2 75Z','#d8d99d');
      g.restore();path(g,'M-12 26L-17 20M14 85L18 92',null,'#806749',3);
    }else if(id==='umbrella'){
      ellipse(g,0,112,26,4,'#bdab8c');
      path(g,'M0 29V103Q0 114 -10 109Q-15 106 -13 100',null,'#5a4851',4);
      path(g,'M-38 64Q-34 41 0 32Q34 41 38 64Q28 57 20 66Q9 57 0 66Q-11 57 -20 66Q-28 57 -38 64Z','#c7534e','#99494a',1.5);
      path(g,'M0 32Q-14 43 -20 65M0 32Q17 45 20 65',null,'#ee8d71',2);
    }else if(id==='trophy'){
      ellipse(g,0,112,27,4,'#bdab8c');
      path(g,'M-19 42H-35Q-37 64 -16 67M19 42H35Q37 64 16 67',null,'#b97c34',5);
      path(g,'M-23 35H23Q23 69 4 75V85L14 91H-14L-4 85V75Q-22 69 -23 35Z','#e6ad42','#ab7334',1.6);
      path(g,'M-14 41Q-13 58 -7 64',null,'#ffdf81',3);
      rect(g,-19,91,38,7,'#555565');rect(g,-24,98,48,12,'#836545');rect(g,-10,101,20,5,'#dfc18a');
    }
    g.restore();
  }
  function tile({left,right}){
    const key=left+'/'+right;
    if(cache.has(key))return cache.get(key);
    const art=canvas(width*2,height*2),g=art.getContext('2d');g.scale(2,2);
    const light=g.createLinearGradient(0,0,0,110);light.addColorStop(0,'#f5e2bb');light.addColorStop(.73,'#fff0d6');
    rect(g,0,0,width,height,light);rect(g,0,70,width,38,'#a8c7b6');rect(g,0,69,width,3,'#719987');
    rect(g,0,103,width,6,'#6d817d');rect(g,0,109,width,23,'#dcc9ab');
    rect(g,0,0,width,4,'#e0caa6');rect(g,0,117,width,1,'#cdbba0');
    path(g,'M71 109L59 132M151 109L139 132',null,'#cdbba0',1);
    // The same backdrop runs through all of the photos. Only the edge objects identify neighbours.
    rect(g,62,36,37,27,'#b9966d');rect(g,65,39,31,21,'#f5e2ab');
    const mural=(left.charCodeAt(1)+right.charCodeAt(1))%3;
    if(mural===0){
      path(g,'M66 58L76 46L82 52L88 44L95 57Z','#8ba7a0');ellipse(g,88,44,2.5,2.5,'#e3ad53');
    }else if(mural===1){
      rect(g,65,39,31,21,'#a8c6c3');rect(g,65,55,31,5,'#72939a');
      path(g,'M80 42V53H71ZM82 45L89 53H82Z','#fff5d9');path(g,'M69 54H92L87 58H74Z','#b77052');
    }else{
      path(g,'M73 58Q75 53 75 47M84 59Q82 53 85 45',null,'#68895d',1.6);
      ellipse(g,75,46,4,4,'#d49753');ellipse(g,86,45,4.5,4.5,'#bf7372');
      ellipse(g,75,46,1.4,1.4,'#825936');ellipse(g,86,45,1.4,1.4,'#825936');
    }
    if(left==='classroom')door(g,false,31);else object(g,left,0);
    if(right==='exit')door(g,true,width-31);else object(g,right,width);
    cache.set(key,art);return art;
  }
  function picture(photo){
    const img=document.createElement('img'),art=tile(photo);
    if(!art.dataset.url)art.dataset.url=art.toDataURL();
    img.src=art.dataset.url;img.draggable=false;img.alt=description(photo);
    return img;
  }
  function description(photo){return '왼쪽 '+names[photo.left]+', 오른쪽 '+names[photo.right]}
  function monitor(id,order=[]){
    const art=canvas(720,420),g=art.getContext('2d');
    const guide=id==='joinGuide',desk=id==='photoDesk';
    rect(g,0,0,720,420,guide?'#f5ecd8':'#233f4c');
    words(g,guide?'잘린 사진을 잇는 법':desk?'사진부 · 복도 사진첩':'현관 안내 화면',360,72,44,guide?'#3b4f48':'#eef5e6');
    if(guide){
      const y=118,w=230,h=190;
      g.drawImage(tile({left:'classroom',right:'clock'}),124,y,w,h);
      g.drawImage(tile({left:'clock',right:'exit'}),356,y,w,h);
      words(g,'두 장 사이에 시계 하나',360,355,31,'#315b52');
    }else{
      const photos=schoolQuestion.photos;
      for(let i=0;i<photos.length;i++){
        const idx=desk?i:order[i],x=26+i*134;
        rect(g,x,147,132,110,'#486471');
        if(idx!==undefined)g.drawImage(tile(photos[idx]),x,147,132,110);
        else words(g,'·',x+66,202,44,'#b8cfc8');
      }
      words(g,desk?'복도 사진 5장':order.length+' / 5',360,331,34,'#f0ce84');
    }
    return art;
  }
  function clue(id,host){
    const gallery=document.createElement('div');
    if(id==='joinGuide'){
      gallery.className='photo-example';
      gallery.append(picture({left:'classroom',right:'clock'}),picture({left:'clock',right:'exit'}));
    }else{
      gallery.className='photo-archive';
      for(const photo of schoolQuestion.photos)gallery.append(picture(photo));
    }
    const note=document.createElement('p');note.textContent=CT.clues[id][1];host.append(gallery,note);
  }
  function assemble(host,state,{change,alive,record,message,solve}){
    const photos=schoolQuestion.photos;
    host.innerHTML='<div class="hallway-editor"><div class="hallway-ends"><span>우리 반</span><span>현관</span></div>'+
      '<div class="hallway-strip" role="group" aria-label="이어 붙인 복도"></div>'+
      '<p class="hallway-tip">사진을 누르면 차례로 붙어요. 붙인 사진을 다시 누르면 뺄 수 있어요.</p>'+
      '<div class="hallway-tray" role="group" aria-label="복도 사진 다섯 장"></div></div>';
    const strip=host.querySelector('.hallway-strip'),tray=host.querySelector('.hallway-tray');
    const positions=['첫째','둘째','셋째','넷째','다섯째'];
    let dragging=null,locked=false;
    function edit(next,focusTo){
      if(locked||!alive()||next.join(',')===state.photos.join(','))return;
      state.photos=next;
      const full=next.length===photos.length;
      const seam=full?CT.photoBreak(next):null;
      locked=seam===-1;
      if(full)record('photo',next.map(id=>letters[id]).join(''));
      change();
      draw(seam);
      if(!full)message('');
      else if(locked){
        message('우리 반에서 현관까지 복도가 이어졌어요. 문이 열립니다!');
        solve(1000);
      }else{
        record('wrong');
        message(feedback(seam));
      }
      if(focusTo&&!locked){
        const target=tray.querySelector(focusTo)??strip.querySelector('button:not(:disabled)');
        target?.focus({preventScroll:true});
      }
    }
    function feedback(seam){
      if(seam===0)return '우리 반 문이 보이는 사진부터 놓아 보세요.';
      if(seam===photos.length)return '마지막 사진에서 현관문을 찾아보세요.';
      return positions[seam-1]+' 사진과 '+positions[seam]+' 사진 사이에서 물건이 이어지지 않아요.';
    }
    function move(id,slot,keyboard=false){
      const next=state.photos.filter(item=>item!==id);
      next.splice(Math.min(slot,next.length),0,id);
      edit(next,keyboard?'button:not(:disabled)':null);
    }
    function photoButton(id,label){
      const button=document.createElement('button');button.type='button';button.dataset.photo=id;
      button.setAttribute('aria-label',label+' · '+description(photos[id]));
      button.append(picture(photos[id]));
      const tag=document.createElement('span');tag.textContent=letters[id];tag.className='photo-letter';button.append(tag);
      button.draggable=true;
      button.ondragstart=e=>{
        if(locked||button.disabled){e.preventDefault();return}
        dragging=id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(id));
      };
      button.ondragend=()=>{dragging=null;strip.querySelectorAll('.drop-here').forEach(b=>b.classList.remove('drop-here'))};
      return button;
    }
    function draw(seam){
      strip.replaceChildren();tray.replaceChildren();
      strip.dataset.complete=String(locked);
      for(let i=0;i<photos.length;i++){
        const id=state.photos[i];
        const slot=id===undefined?document.createElement('span'):photoButton(id,positions[i]+' 자리, '+letters[id]+' 사진 빼기');
        slot.classList.add('photo-slot');slot.dataset.slot=i;
        if(id===undefined){slot.textContent=String(i+1);slot.setAttribute('aria-label',positions[i]+' 자리 비었음')}
        else{
          slot.disabled=locked;
          slot.onclick=e=>edit(state.photos.filter(item=>item!==id),e.detail===0?'[data-photo="'+id+'"]':null);
        }
        if(seam===i||seam===photos.length&&i===photos.length-1)slot.classList.add('broken-seam');
        slot.ondragover=e=>{if(dragging!==null&&!locked){e.preventDefault();e.dataTransfer.dropEffect='move';slot.classList.add('drop-here')}};
        slot.ondragleave=()=>slot.classList.remove('drop-here');
        slot.ondrop=e=>{
          e.preventDefault();const moving=dragging;dragging=null;
          if(moving!==null)move(moving,i);
        };
        strip.append(slot);
      }
      photos.forEach((_,id)=>{
        const button=photoButton(id,letters[id]+' 사진 붙이기');
        button.disabled=locked||state.photos.includes(id);
        button.onclick=e=>move(id,state.photos.length,e.detail===0);tray.append(button);
      });
    }
    const restored=state.photos.length===photos.length?CT.photoBreak(state.photos):null;
    draw(restored);
    if(restored===-1&&alive())solve(0);
    else if(restored!==null)message(feedback(restored));
  }
  return {monitor,clue,assemble};
})();
