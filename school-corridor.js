'use strict';

const corridorWings={
  classroom:{width:3.5,length:8.2,height:2.9,bays:3,windows:-1,wall:'#f5e8d7',base:'#97b5a1',trim:'#698579',floor:'#d2bc9f'},
  music:{width:3.2,length:6.4,height:3.35,bays:3,windows:1,wall:'#e5d3af',base:'#b18c60',trim:'#745747',floor:'#c6a479'},
  art:{width:4.0,length:6.0,height:3.18,bays:2,windows:-1,wall:'#fff1df',base:'#e6a28b',trim:'#a75e54',floor:'#e0c4a8'},
  sports:{width:4.3,length:8.8,height:3.55,bays:4,windows:1,wall:'#e7ecdc',base:'#4c9089',trim:'#366a6d',floor:'#84a7a5'},
  library:{width:3.1,length:5.8,height:2.75,bays:2,windows:1,wall:'#ece3c9',base:'#a99a6c',trim:'#7c6951',floor:'#c6b694'},
  science:{width:3.65,length:6.8,height:3.05,bays:3,windows:-1,wall:'#e1edf1',base:'#5380af',trim:'#365578',floor:'#b9cbd1'},
  lobby:{width:4.1,length:5.0,height:3.35,bays:2,windows:1,wall:'#fff4bf',base:'#ffc84b',trim:'#ce7038',floor:'#dfdcd2'},
  computer:{width:3.05,length:7.7,height:2.80,bays:4,windows:1,wall:'#dae6eb',base:'#5e748b',trim:'#344e69',floor:'#abbcc6'}
};

function corridorDisplay(parent,kind,width,height){
  const {box,cylinder,flat,patchPlane,standard}=SchoolInterior;
  const colors=['#587a8d','#edb762','#c97868','#7b9c86','#665f78'];
  const wood=standard('#b98e65'),paper=standard('#fff8e4'),ink=standard('#344654');
  const panel=(w,h,x,y,z,color)=>box(parent,w,h,.06,x,y,z,standard(color));
  function landscape(w,h,x,y,night){
    const art=InteriorArtwork.canvasMap(360,330,(g,W,H)=>{
      g.fillStyle=night?'#496e94':'#efd6a6';g.fillRect(0,0,W,H);
      g.fillStyle=night?'#f9deb0':'#dc745b';g.beginPath();g.arc(W*(night?.7:.28),H*.30,H*.14,0,2*Math.PI);g.fill();
      for(const [base,amplitude,color] of [[.58,.18,night?'#89abb0':'#a3b295'],[.77,.13,night?'#435b72':'#6b8b88']]){
        g.fillStyle=color;g.beginPath();g.moveTo(0,H);
        for(let px=0;px<=W;px+=2)g.lineTo(px,H*(base+amplitude*Math.sin(px/W*5.2+(night?2:0))));
        g.lineTo(W,H);g.fill();
      }
    });
    box(parent,w+.11,h+.11,.085,x,y,.04,wood);
    box(parent,w+.055,h+.055,.018,x,y,.092,paper);
    patchPlane(parent,w,h,x,y,.104,art);
  }
  if(kind==='classroom'){
    panel(width*.85,1.32,0,1.58,.03,'#ae845c');
    panel(width*.81,1.21,0,1.58,.08,'#d0ae79');
    for(let i=0;i<5;i++){
      const x=(i-2)*.47,y=1.64+(i%2)*.11;
      const sheet=box(parent,.38,.53,.014,x,y,.121,standard(['#fcf5dd','#e2ece3','#f9e2cc'][i%3]));
      sheet.rotation.z=.07*(i%3-1);
      panel(.24,.12,x,y,.135,colors[i]);panel(.036,.032,x,y+.23,.14,'#a56c59');
    }
  }else if(kind==='music'){
    for(let i=0;i<16;i++)box(parent,.098,height-.2,.14,(i-7.5)*width/17,height/2,.01,wood);
    panel(2.33,1.16,0,1.62,.12,'#59473e');
    for(let i=0;i<5;i++)box(parent,2.10,.019,.025,0,1.41+i*.118,.165,paper);
    for(const [x,y] of [[-.59,1.47],[-.02,1.65],[.55,1.53]]){
      const head=cylinder(parent,.098,.098,.037,x,y,.197,paper,20);
      head.rotation.x=Math.PI/2;head.scale.x=1.28;
      box(parent,.028,.34,.028,x+.103,y+.16,.20,paper);
    }
    const piano=standard('#725239');
    box(parent,1.96,.94,.42,0,.50,.37,piano);
    box(parent,1.98,.09,.59,0,.73,.50,piano);
    const keys=InteriorArtwork.canvasMap(504,80,(g,w,h)=>{
      g.fillStyle='#fff8ea';g.fillRect(0,0,w,h);
      const step=w/21;
      for(let i=0;i<21;i++){
        g.fillStyle='#968c7f';g.fillRect(i*step,0,1.5,h);
        if(i%7!==2&&i%7!==6){g.fillStyle='#29292d';g.fillRect((i+.73)*step,0,step*.52,h*.62)}
      }
    });
    flat(parent,1.81,.23,0,.78,.67,keys);
  }else if(kind==='art'){
    landscape(1.28,1.25,-.78,1.66,false);landscape(1.12,1.45,.81,1.69,true);
    box(parent,2.56,.10,.53,0,.77,.70,wood);
    for(const x of [-.96,.96])box(parent,.10,.72,.43,x,.36,.70,ink);
    for(const [i,color] of ['#e36750','#e7b343','#457da4'].entries()){
      cylinder(parent,.094,.083,.18,.29*i-.77,.91,.74,standard(color),16);
    }
  }else if(kind==='sports'){
    panel(width-.08,1.42,0,1.57,.0,'#699b9b');
    const court=InteriorArtwork.canvasMap(540,270,(g,w,h)=>{
      g.fillStyle='#b9ddea';g.fillRect(0,0,w,h);
      g.fillStyle='#7ea48b';g.fillRect(0,94,w,48);
      g.fillStyle='#c58163';g.fillRect(0,142,w,h-142);
      g.strokeStyle='#fff3d5';g.lineWidth=4;g.strokeRect(46,159,452,90);
      g.beginPath();g.ellipse(270,205,52,23,0,0,2*Math.PI);g.moveTo(270,159);g.lineTo(270,249);g.stroke();
      g.fillStyle='#536c71';g.fillRect(93,88,6,65);g.fillStyle='#f8f1d8';g.fillRect(72,74,49,33);
      g.strokeStyle='#c86d4e';g.lineWidth=3;g.strokeRect(85,87,23,13);
    });
    patchPlane(parent,width-.24,1.25,0,1.58,.05,court);
    for(const x of [-.99,.99])panel(.065,1.34,x,1.58,.08,'#446b71');
    for(let i=0;i<3;i++){
      const x=-1.53+i*.48;
      box(parent,.47,1.49,.40,x,.76,.46,ink);
      panel(.437,1.42,x,.76,.68,'#659b96');
      for(const y of [1.23,1.29,1.35])panel(.24,.018,x,y,.72,'#345a5e');
      panel(.028,.12,x+.155,.75,.72,'#dbe3d9');
    }
  }else if(kind==='library'){
    box(parent,width-.22,2.08,.11,0,1.19,-.01,wood);
    for(const y of [.22,.75,1.28,1.81,2.20])box(parent,width-.12,.075,.39,0,y,.15,wood);
    for(let r=0;r<3;r++)for(let i=0;i<15;i++){
      const h=.28+((i*7+r*3)%5)*.035,x=(i-7)*.169,y=.26+r*.53;
      const book=box(parent,.134,h,.22,x,y+h/2,.18,standard(colors[(i*3+r)%5]));
      if(i%5===3)book.rotation.z=.11;
      box(parent,.089,.024,.012,x,y+.09,.30,paper);
    }
  }else if(kind==='science'){
    panel(2.68,1.35,0,1.74,.02,'#233e66');
    const orbits=InteriorArtwork.canvasMap(550,250,(g,w,h)=>{
      g.fillStyle='#233e66';g.fillRect(0,0,w,h);g.strokeStyle='#87b8cc';g.lineWidth=2;
      for(const angle of [-1,0,1]){g.beginPath();g.ellipse(w/2,h/2,107,39,angle,0,Math.PI*2);g.stroke()}
      for(const [x,y,r,color] of [[275,125,10,'#efb359'],[379,131,8,'#a1d2cd'],[220,40,8,'#ef9b80'],[230,204,8,'#a1d2cd']]){
        g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
      }
    });
    patchPlane(parent,2.54,1.18,0,1.74,.068,orbits);
    box(parent,2.25,.81,.48,0,.43,.22,standard('#6691ae'));
    box(parent,2.34,.07,.56,0,.865,.22,paper);
    for(const [x,h,col] of [[-.69,.22,'#80b8ad'],[-.26,.16,'#d59c67'],[.57,.28,'#81abbf']]){
      const glass=standard(col);
      cylinder(parent,.07,.16,h,x,.90+h/2,.25,glass,16);
      cylinder(parent,.052,.052,.08,x,.94+h,.25,glass,16);
    }
  }else if(kind==='lobby'){
    for(const x of [-.56,.56]){
      panel(1.12,2.19,x,1.095,.04,'#425c68');
      panel(1.01,1.82,x,1.20,.084,'#a3d0d4');
      panel(.79,.052,x,.94,.123,'#536d78');
    }
    const sign=InteriorArtwork.canvasMap(300,84,(g,w,h)=>{
      g.fillStyle='#ffad3e';g.fillRect(0,0,w,h);g.fillStyle='#323746';
      g.font='bold 60px "Malgun Gothic",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('정 문',w/2,h/2);
    });
    patchPlane(parent,1.10,.31,0,2.52,.10,sign);
    const switches=InteriorArtwork.canvasMap(384,384,(g,w)=>{
      const tile=w/4;
      g.fillStyle='#e5a13c';g.fillRect(0,0,w,w);
      g.font='bold 40px Arial';g.textAlign='center';g.textBaseline='middle';
      for(let n=0;n<16;n++){
        const x=n%4*tile,y=Math.floor(n/4)*tile;
        g.fillStyle='#455464';g.fillRect(x+5,y+5,tile-10,tile-10);
        g.fillStyle='#fff3d5';g.fillText(String(n+1),x+tile/2,y+tile/2);
      }
    });
    flat(parent,2.35,2.35,0,.012,1.72,switches);
  }else if(kind==='computer'){
    const steel=standard('#586b7b');
    for(const x of [-.62,.32]){
      box(parent,.81,1.99,.38,x,1.11,.14,steel);
      for(let i=0;i<8;i++){
        const y=.31+i*.222;
        panel(.69,.178,x,y,.355,'#293844');
        for(let j=0;j<4;j++)panel(.036,.026,x-.23+j*.07,y,.39,j===i%4?'#efb865':'#7ab9ac');
      }
    }
    for(const x of [-.65,-.46,.28,.47])box(parent,.035,.71,.045,x,2.45,.11,ink);
  }
}

// The corridor is rendered beyond the real door frame, in the door's local coordinates.
function buildSchoolCorridor(parent,x,hinge,leafWidth,destination){
  const {box,flat,patchPlane,standard}=SchoolInterior;
  const {kind,place}=destination;
  const corridor=new School3D.Group();
  corridor.name=place+' 앞 복도';
  corridor.position.x=x;
  corridor.visible=false;
  parent.add(corridor);
  const wing=corridorWings[kind]??corridorWings.classroom;
  const {width,length,height,bays,windows}=wing;
  const half=width/2;
  const plaster=standard(wing.wall),base=standard(wing.base),wood=standard('#b68e64');
  const rail=standard('#887768'),frame=standard('#dfded5'),trim=standard(wing.trim);
  const lamp=new School3D.MeshBasicMaterial({color:'#fff8e3'});

  const floor=InteriorArtwork.canvasMap(448,1408,(g,w,h)=>{
    const shade=g.createLinearGradient(0,0,w,0);
    shade.addColorStop(0,wing.floor);shade.addColorStop(.39,wing.wall);shade.addColorStop(1,wing.floor);
    g.fillStyle=shade;g.fillRect(0,0,w,h);
    // Each pair of panes projects a patch of sun. The gaps are the mullion shadows.
    const bay=h/bays;
    g.save();if(windows===1){g.translate(w,0);g.scale(-1,1)}
    g.transform(1,-.38,0,1,0,0);g.filter='blur(2px)';
    for(let i=0;i<=bays;i++){
      for(const offset of [.07,.516]){
        const y=(i+offset)*bay;
        g.fillStyle='#f2e0bd';g.fillRect(w*.19,y,w*.39,bay*.418);
        g.fillStyle='#edddbf';g.fillRect(w*.60,y,w*.37,bay*.418);
      }
    }
    g.restore();
    g.fillStyle='#918b8147';
    for(let i=0;i<12500;i++)g.fillRect((i*117.73)%w,(i*179.39)%h,1.15,1);
    g.strokeStyle='#7b797555';g.lineWidth=1.1;g.beginPath();
    for(let xx=0;xx<w;xx+=w/6){g.moveTo(xx,0);g.lineTo(xx,h)}
    for(let yy=h;yy>0;yy-=h/19){g.moveTo(0,yy);g.lineTo(w,yy)}
    g.stroke();
    if(kind==='sports'||kind==='computer'){
      g.fillStyle=kind==='sports'?'#f3eee0':'#759cac';
      for(const edge of [.10,.88])g.fillRect(w*edge,0,kind==='sports'?5:3,h);
    }
  });
  flat(corridor,width,length+.04,0,-.001,-length/2,floor);
  box(corridor,width+.14,.10,length,0,height+.05,-length/2,plaster);
  for(let i=0;i<bays;i++){
    const z=-(i+.45)*length/bays;
    box(corridor,.32,.042,1.28,-.06,height-.021,z,trim);
    box(corridor,.275,.012,1.22,-.06,height-.048,z,lamp);
  }

  const outside=InteriorArtwork.canvasMap(1024,240,(g,w,h)=>{
    const sky=g.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#a6d3e7');sky.addColorStop(.66,'#ecf4eb');sky.addColorStop(1,'#c0ceac');
    g.fillStyle=sky;g.fillRect(0,0,w,h);
    g.fillStyle='#ddd2be';g.fillRect(74,150,543,90);
    for(let row=0;row<2;row++)for(let i=0;i<12;i++){
      g.fillStyle='#8da8b4';g.fillRect(90+i*44,159+row*34,29,17);
    }
    for(let i=0;i<48;i++){
      const px=(i*113)%w,y=h-15+22*Math.sin(i*1.8),r=18+12*(1+Math.cos(i*.9));
      g.fillStyle=['#94ad8a','#b0c396','#7f9e81'][i%3];
      g.beginPath();g.arc(px,y,r,0,Math.PI*2);g.fill();
    }
  });
  function windowWall(sideX,z,angle,span,panes){
    const wall=new School3D.Group();wall.position.set(sideX,0,z);wall.rotation.y=angle;corridor.add(wall);
    const sill=.90,head=2.48,glassHeight=head-sill;
    box(wall,span,sill,.13,0,sill/2,-.065,base);
    box(wall,span,height-head,.13,0,(head+height)/2,-.065,plaster);
    patchPlane(wall,span+.12,glassHeight+.12,0,(head+sill)/2,-.18,outside);
    box(wall,span,.068,.15,0,sill,.02,wood);
    box(wall,span,.045,.065,0,head,.009,frame);
    box(wall,span,.038,.044,0,sill+glassHeight*.62,.012,frame);
    box(wall,span,.09,.025,0,.045,.014,trim);
    for(let i=0;i<=panes;i++){
      const wide=i%2===0;
      box(wall,wide?.092:.038,glassHeight,.095,-span/2+i*span/panes,(head+sill)/2,0,frame);
    }
  }
  windowWall(windows*half,-length/2,-windows*Math.PI/2,length,bays*2);
  const end=new School3D.Group();end.position.z=-length;corridor.add(end);
  box(end,width+.14,height,.14,0,height/2,-.10,plaster);
  box(end,width,.87,.045,0,.435,-.01,base);
  corridorDisplay(end,kind,width,height);

  const inner=new School3D.Group();inner.position.set(-windows*half,0,-length/2);inner.rotation.y=windows*Math.PI/2;
  corridor.add(inner);
  box(inner,length,height,.13,0,height/2,-.07,plaster);
  box(inner,length,.92,.04,0,.46,.005,base);
  box(inner,length,.06,.075,0,.93,.028,wood);
  box(inner,length,.092,.05,0,.046,.022,trim);
  const leaf=standard('#cfac83'),glazing=standard('#879eaa',.42),paper=standard('#f5eddc');
  const doors=Math.max(1,Math.floor(length/3.15));
  for(let i=0;i<doors;i++){
    const along=length/2-(i+.37)*length/doors;
    box(inner,1.15,2.19,.094,along,1.095,.055,rail);
    box(inner,1.025,2.09,.052,along,1.045,.119,leaf);
    box(inner,.73,.59,.018,along,1.56,.155,frame);
    box(inner,.659,.519,.019,along,1.56,.168,glazing);
    box(inner,.175,.034,.067,along-.356,1.02,.178,trim);
    const sign=InteriorArtwork.canvasMap(150,73,(g,w,h)=>{
      g.fillStyle='#385773';g.fillRect(0,0,w,h);g.fillStyle='#f5f4ea';
      const label=i===0?(kind==='lobby'?'로비':String(destination.n)):String(201+i);
      g.textAlign='center';g.textBaseline='middle';g.font='bold 40px Arial,sans-serif';g.fillText(label,w/2,h/2+1);
    });
    patchPlane(inner,.35,.17,along,2.34,.075,sign);
    box(inner,.83,.53,.061,along-1.30,1.50,.055,wood);
    box(inner,.76,.46,.025,along-1.30,1.50,.094,base);
    for(const offset of [-.16,.13])box(inner,.22,.29,.009,along-1.30+offset,1.51,.111,paper);
  }

  // Soft-edged sunlight and the leaf's projected shadow reach across the actual classroom floor.
  const feather=InteriorArtwork.canvasMap(128,128,(g,w,h)=>{
    for(let i=0;i<12;i++){
      g.fillStyle='rgba(255,255,255,.18)';
      g.fillRect(i,i,w-2*i,h-2*i);
    }
  });
  function projection(color,y,order){
    const geometry=new School3D.BufferGeometry();
    geometry.setAttribute('position',new School3D.Float32BufferAttribute(new Float32Array(12),3));
    geometry.setAttribute('uv',new School3D.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
    geometry.setIndex([0,1,2,0,2,3]);
    const material=new School3D.MeshBasicMaterial({map:feather,color,transparent:true,depthWrite:false,side:School3D.DoubleSide});
    const mesh=new School3D.Mesh(geometry,material);mesh.position.y=y;mesh.renderOrder=order;
    mesh.frustumCulled=false;corridor.add(mesh);
    return (x1,z1,x2,z2,dx,dz,opacity)=>{
      const positions=geometry.getAttribute('position');
      positions.setXYZ(0,x1,0,z1);positions.setXYZ(1,x2,0,z2);
      positions.setXYZ(2,x2+dx,0,z2+dz);positions.setXYZ(3,x1+dx,0,z1+dz);
      positions.needsUpdate=true;material.opacity=opacity;
    };
  }
  const sun=projection('#ffe8b5',.010,3),shadow=projection('#443c46',.014,4);
  const hingeX=hinge.position.x-x,hingeZ=hinge.position.z;
  return amount=>{
    corridor.visible=amount>0;
    if(!corridor.visible)return;
    const angle=hinge.rotation.y;
    const latchX=hingeX-leafWidth*Math.cos(angle),latchZ=hingeZ+leafWidth*Math.sin(angle);
    sun(hingeX-leafWidth,.01,latchX,.01,-windows*.72,1.68,.42*amount);
    shadow(latchX,latchZ,hingeX,hingeZ,-windows*.72,1.68,.29*amount);
  };
}
