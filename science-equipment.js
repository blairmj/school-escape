'use strict';

const ScienceEquipment=(()=>{
  const {box,rounded,cylinder,rod,tube,standard}=SchoolInterior;
  const halfTurn=Math.PI,quarterTurn=Math.PI/2;

  function group(parent,name,x,y,z,angle=0){
    const node=new School3D.Group();
    node.name=name;
    node.position.set(x,y,z);
    node.rotation.y=angle;
    parent.add(node);
    return node;
  }

  // Revolve an open cross-section. The lip turns inwards so a glass mouth stays open from above.
  function turned(parent,profile,material,spout=0){
    const sides=32,vertices=[],uv=[],indices=[];
    for(const [row,[radius,y]] of profile.entries()){
      for(let i=0;i<sides;i++){
        const angle=i*2*halfTurn/sides;
        const lip=row>=profile.length-3?spout*Math.max(0,-Math.sin(angle))**24:0;
        vertices.push((radius+lip)*Math.sin(angle),y+lip*.28,(radius+lip)*Math.cos(angle));
        uv.push(i/sides,row/(profile.length-1));
        if(row){
          const a=(row-1)*sides+i,b=(row-1)*sides+(i+1)%sides;
          indices.push(a,b,a+sides,b,b+sides,a+sides);
        }
      }
    }
    const geometry=new School3D.BufferGeometry().fill(vertices,null,uv,indices);
    const mesh=new School3D.Mesh(geometry,material);
    parent.add(mesh);
    return mesh;
  }

  function glassware(parent,paint){
    const {glass,edge,water,amber,ink,steel}=paint;
    const beaker=group(parent,'비커',-.98,.012,.03,-.18);
    turned(beaker,[[.002,.003],[.102,.003],[.110,.014],[.110,.236],[.115,.252],[.108,.254],[.105,.235]],glass,.027);
    cylinder(beaker,.104,.102,.111,0,.071,0,water);
    for(let i=0;i<5;i++)box(beaker,i%2?.030:.049,.005,.004,.022,.053+i*.037,.107,ink);
    const flask=group(parent,'삼각 플라스크',-.63,.012,-.065);
    turned(flask,[[.002,.003],[.098,.003],[.117,.019],[.118,.052],[.044,.213],[.035,.230],[.035,.328],[.044,.337],[.038,.344],[.032,.331]],glass);
    cylinder(flask,.089,.111,.081,0,.063,0,amber,32);
    const graduate=group(parent,'눈금실린더',-.37,.012,.125);
    cylinder(graduate,.079,.089,.021,0,.011,0,steel,8);
    turned(graduate,[[.001,.020],[.044,.020],[.044,.389],[.051,.404],[.043,.407],[.040,.391]],glass,.014);
    cylinder(graduate,.040,.040,.132,0,.096,0,water,24);
    for(let i=0;i<9;i++)box(graduate,i%2?.016:.029,.004,.003,.008,.066+i*.035,.043,ink);
    // The tray gives the transparent instruments a continuous edge against the dark worktop.
    for(const s of [-1,1])box(parent,1.05,.017,.018,-.681,.016,s*.269,edge);
    for(const s of [-1,1])box(parent,.018,.017,.54,-.681+s*.525,.016,0,edge);
  }

  function balance(parent,paint){
    const {ink,enamel,steel,wood,edge}=paint;
    const unit=group(parent,'양팔저울',.66,0,-.03);
    rounded(unit,.44,.047,.28,0,.026,0,ink,.017);
    rounded(unit,.38,.033,.23,0,.065,0,enamel,.012);
    cylinder(unit,.030,.058,.44,0,.298,0,enamel);
    cylinder(unit,.063,.069,.030,0,.510,0,edge);
    rounded(unit,.91,.030,.040,0,.531,0,steel,.011);
    const pivot=cylinder(unit,.051,.051,.070,0,.527,0,wood);
    pivot.rotation.x=quarterTurn;
    box(unit,.015,.17,.012,0,.422,.054,ink);
    for(const x of [-.421,.421]){
      const bowl=group(unit,'저울 접시',x,.179,0);
      turned(bowl,[[.002,0],[.082,.003],[.153,.023],[.169,.044],[.164,.048],[.142,.030],[.079,.009],[.002,.006]],steel);
      for(const a of [0,2*halfTurn/3,4*halfTurn/3]){
        rod(unit,[x,.527,0],[x+.155*Math.sin(a),.220,.155*Math.cos(a)],.0045,ink);
      }
    }
    for(const [i,r] of [.034,.027,.021].entries()){
      const x=.36+i*.08;
      cylinder(unit,r,r,.052,x,.026,.267,wood,20);
      cylinder(unit,r*.43,r*.67,.022,x,.063,.267,wood,16);
    }
  }

  function microscope(parent,paint){
    const {ink,enamel,steel,edge,water}=paint;
    const unit=group(parent,'광학 현미경',-.25,0,.55,-.43);
    rounded(unit,.399,.054,.33,0,.028,0,ink,.018);
    rounded(unit,.343,.055,.285,-.010,.073,0,enamel,.018);
    cylinder(unit,.052,.078,.060,.080,.121,.013,steel);
    cylinder(unit,.045,.049,.014,.080,.158,.013,edge);
    tube(unit,[[-.113,.090,.012],[-.170,.236,.015],[-.157,.367,.012],[-.073,.441,.010],[.060,.447,.013]],.049,enamel);
    rounded(unit,.220,.021,.184,.062,.245,.012,ink,.008);
    box(unit,.122,.006,.044,.076,.260,.011,water);
    for(const x of [-.017,.139])box(unit,.013,.006,.065,x,.263,-.011,steel);
    const knob=cylinder(unit,.057,.057,.129,-.142,.265,.024,ink);
    knob.rotation.x=quarterTurn;
    cylinder(unit,.031,.031,.012,-.142,.265,.092,steel).rotation.x=quarterTurn;
    cylinder(unit,.060,.068,.036,.073,.392,.011,ink);
    for(const x of [.038,.091])cylinder(unit,.017,.013,x>.05?.075:.048,x,.346,.018,steel,18);
    rod(unit,[.076,.395,.011],[-.005,.533,.040],.044,enamel);
    rod(unit,[-.005,.533,.040],[-.048,.607,.055],.034,ink);
    rod(unit,[-.039,.592,.052],[-.052,.615,.057],.044,ink);
  }

  function slideBox(parent,paint){
    const holder=group(parent,'슬라이드 표본함',.324,0,.39,-.20);
    const {wood,edge,glass,ink}=paint;
    box(holder,.32,.015,.20,0,.010,0,wood);
    for(const x of [-.152,.152])box(holder,.015,.064,.20,x,.038,0,wood);
    for(const z of [-.094,.094])box(holder,.31,.064,.013,0,.038,z,wood);
    for(let i=0;i<5;i++){
      const slide=group(holder,'표본 슬라이드',-.100+i*.049,.035,0);
      slide.rotation.z=-.16;
      box(slide,.009,.119,.137,0,.059,0,glass);
      box(slide,.011,.031,.138,0,.105,0,i===2?ink:edge);
    }
  }

  function testTubeRack(parent,paint){
    const rack=group(parent,'시험관대',-.075,0,-.44,-.23);
    const {wood,glass,ink,water,amber,rose}=paint;
    box(rack,.65,.030,.226,0,.019,0,wood);
    for(const x of [-.302,.302])rounded(rack,.039,.236,.208,x,.148,0,wood,.010);
    // The two rails and spacers leave real openings around the upright tubes.
    for(const z of [-.074,.074])box(rack,.625,.031,.060,0,.186,z,wood);
    for(const x of [-.175,-.058,.058,.175])box(rack,.031,.029,.102,x,.186,0,wood);
    for(const [i,liquid] of [water,amber,null,rose,water].entries()){
      if(!liquid)continue;
      const vial=group(rack,'시험관',(i-2)*.116,.032,0);
      turned(vial,[[.003,.002],[.022,.008],[.031,.025],[.032,.253],[.038,.260],[.032,.265],[.029,.254]],glass);
      const h=[.126,.160,0,.112,.144][i];
      cylinder(vial,.029,.024,h,0,.020+h/2,0,liquid,20);
    }
    for(const x of [-.235,.235])cylinder(rack,.006,.006,.005,x,.187,.106,ink,12).rotation.x=quarterTurn;
  }

  function dryingBoard(parent,paint){
    const board=group(parent,'유리 기구 건조대',-2.28,1.52,.047);
    const {ink,steel,enamel,glass}=paint;
    rounded(board,1.11,.62,.044,0,0,0,ink,.018);
    rounded(board,1.075,.585,.032,0,0,.026,enamel,.013);
    for(const y of [-.145,.090])for(const x of [-.37,-.12,.13,.38]){
      rod(board,[x,y,.044],[x,y+.092,.168],.012,steel);
    }
    for(const x of [-.37,.13]){
      const inverted=group(board,'말리는 비커',x,.285,.225);
      inverted.rotation.x=Math.PI+.53;
      turned(inverted,[[.002,.006],[.070,.006],[.077,.020],[.077,.142],[.083,.154],[.075,.155],[.072,.147]],glass);
    }
    box(board,1.14,.032,.18,0,-.317,.085,steel);
  }

  function solarModel(parent,{ink,steel,wood,enamel}){
    const unit=group(parent,'태양·지구·달 모형',2.04,.884,.51,.14);
    function globe(x,y,z,r,material){
      const ball=new School3D.Mesh(new School3D.SphereGeometry(r,28,20),material);
      ball.position.set(x,y,z);unit.add(ball);
      return ball;
    }
    cylinder(unit,.177,.207,.042,-.24,.021,0,ink);
    cylinder(unit,.031,.055,.351,-.24,.213,0,wood);
    cylinder(unit,.071,.071,.056,-.24,.162,0,ink);
    rod(unit,[-.24,.166,0],[.343,.166,0],.024,steel);
    rod(unit,[.343,.166,0],[.301,.416,.012],.015,steel);
    rod(unit,[.322,.249,.008],[.508,.249,.087],.012,wood);
    rod(unit,[.508,.249,.087],[.508,.342,.087],.009,steel);
    globe(-.24,.427,0,.165,standard('#efb33a',.58));
    const atlas=InteriorArtwork.canvasMap(256,128,(g,w,h)=>{
      g.fillStyle='#3674ae';g.fillRect(0,0,w,h);g.fillStyle='#87b98b';
      const continents=[
        [[-168,63],[-140,70],[-114,72],[-95,60],[-62,54],[-82,30],[-94,17],[-83,9],[-102,16],[-118,34],[-135,57]],
        [[-81,10],[-64,12],[-48,1],[-35,-6],[-46,-24],[-55,-39],[-70,-56],[-76,-23]],
        [[-53,60],[-67,75],[-42,84],[-19,78],[-30,66]],
        [[-10,36],[-9,44],[6,53],[24,71],[43,67],[72,73],[113,75],[150,67],[178,62],[157,48],[136,46],[124,33],[107,19],[102,5],[91,22],[78,8],[70,23],[55,25],[48,14],[36,31],[23,38],[12,42]],
        [[-17,15],[-12,31],[10,37],[32,31],[41,13],[51,11],[42,-3],[38,-18],[22,-35],[13,-18],[9,0],[-5,5]],
        [[113,-22],[121,-17],[136,-12],[146,-19],[153,-27],[148,-39],[133,-33],[116,-35]]
      ];
      for(const outline of continents){
        g.beginPath();
        for(const [i,[lon,lat]] of outline.entries()){
          const x=(lon+180)*w/360,y=(90-lat)*h/180;
          if(i===0)g.moveTo(x,y);else g.lineTo(x,y);
        }
        g.closePath();g.fill();
      }
    });
    const earth=globe(.313,.362,.012,.084,new School3D.MeshStandardMaterial({map:atlas,roughness:.51}));
    earth.rotation.set(0,2.75,-.40);
    globe(.508,.345,.087,.032,enamel);
  }

  function build(scene,observation,measuring,topY,{enamel,steel,ink}){
    const paint={enamel,steel,ink,
      edge:standard('#c1dadd',.38,.17),wood:standard('#bd834d',.66),
      glass:new School3D.MeshPhysicalMaterial({color:'#92bfca',roughness:.20,metalness:.06,
        transparent:true,opacity:.44,depthWrite:false,side:School3D.DoubleSide}),
      water:standard('#63b9c5',.32,.08),amber:standard('#dfaa50',.40,.07),rose:standard('#cf8a83',.42)
    };
    const optics=group(scene,'현미경 관찰대',observation.x,topY,observation.z);
    microscope(optics,paint);
    slideBox(optics,paint);
    testTubeRack(optics,paint);
    const measuringTop=group(scene,'측정 실험대',measuring.x,topY,measuring.z,quarterTurn);
    box(measuringTop,1.06,.012,.54,-.681,.006,0,paint.ink);
    glassware(measuringTop,paint);
    balance(measuringTop,paint);
    dryingBoard(scene,paint);
    solarModel(scene,paint);
  }
  return {build};
})();
