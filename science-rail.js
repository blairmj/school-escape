'use strict';

const ScienceRail=(()=>{
  // Coordinates are in metres above the lab bench. The rear of the track is raised.
  const feed=[[0,.68,-.67],[0,.735,-.807]],upper=[0,.55,-.34],lower=[-.30,.39,.065];
  const exits=[-.55,-.005,.55].map(x=>[x,.245,.475]);
  const cupZ=.64,radius=.044,travelMs=2300;
  const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  const interpolate=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
  function group(parent,position){
    const g=new School3D.Group();g.position.set(...position);parent.add(g);return g;
  }
  function buildModel(scene,origin,grain){
    const {standard,rounded,cylinder,rod,patchPlane}=SchoolInterior;
    const base=group(scene,origin);
    base.userData.inspectId='marbleRail';
    const birch=standard('#dbb080',.7),edge=standard('#aa7446',.72);
    birch.bumpMap=grain;birch.bumpScale=.016;
    const enamel=standard('#256f74',.48,.16),metal=standard('#a9bac0',.35,.48);
    const dark=standard('#35484a',.49),stop=standard('#be442d',.47),brass=standard('#cd9e50',.36,.38);
    const rim=standard('#eff0df',.40,.12);
    for(const x of [-.61,.61])for(const z of [-.68,.71])cylinder(base,.045,.052,.043,x,.0215,z,dark);
    rounded(base,1.46,.052,1.65,0,.068,-.004,edge,.014);
    rounded(base,1.46,.026,1.65,0,.10,-.004,birch,.008);
    // The parallel rods carry the marble. Narrow saddle blocks leave each fork open.
    function rail(a,b){
      const dx=b[0]-a[0],dz=b[2]-a[2],span=Math.hypot(dx,dz);
      const cross=[dz/span,0,-dx/span];
      for(const side of [-1,1]){
        const offset=cross.map(v=>v*.029*side);
        rod(base,a.map((v,i)=>v+offset[i]),b.map((v,i)=>v+offset[i]),.009,metal);
      }
      const middle=interpolate(a,b,.50),saddle=group(base,middle);
      saddle.rotation.y=Math.atan2(dx,dz);
      rounded(saddle,.101,.018,.037,0,-.014,0,enamel,.005);
      cylinder(saddle,.012,.017,middle[1]-.13,0,-(middle[1]-.13)/2-.022,0,enamel,12);
    }
    rail(feed[1],upper);rail(upper,lower);rail(upper,exits[2]);rail(lower,exits[0]);rail(lower,exits[1]);
    function support(point){
      const [x,y,z]=point,height=y-.128;
      rounded(base,.065,height,.069,x,.113+height/2,z,birch,.007);
      rounded(base,.10,.019,.09,x,y-.015,z,enamel,.004);
    }
    support(feed[1]);support(upper);support(lower);exits.forEach(support);
    // The feed has a separate retaining finger for each ball.
    for(const x of [-.061,.061])rod(base,[x,.75,-.83],[x,.661,-.60],.010,enamel);
    rod(base,[-.062,.75,-.84],[.062,.75,-.84],.012,enamel);
    const fingers=feed.map(([x,y,z])=>{
      const latch=group(base,[x+.062,y+.040,z+.032]);
      cylinder(latch,.016,.02,.060,0,-.019,0,enamel,16);
      rod(latch,[0,0,0],[-.098,0,0],.009,brass);
      return latch;
    });
    const trigger=group(base,[-.175,.704,-.72]);
    rod(base,[-.175,.116,-.72],[-.175,.683,-.72],.021,enamel);
    rod(base,[-.175,.681,-.72],[.063,.681,-.72],.011,metal);
    cylinder(trigger,.057,.066,.035,0,-.014,0,dark);
    const cap=cylinder(trigger,.046,.05,.033,0,.013,0,enamel);
    const startMark=InteriorArtwork.canvasMap(60,60,(g,w,h)=>{
      g.fillStyle='#256f74';g.fillRect(0,0,w,h);g.fillStyle='#fff5d5';
      g.beginPath();g.moveTo(21,13);g.lineTo(45,30);g.lineTo(21,47);g.closePath();g.fill();
    });
    const mark=patchPlane(cap,.056,.056,0,.017,0,startMark);mark.rotation.x=-Math.PI/2;

    function gate(at,left,right){
      const crossing=end=>interpolate(at,end,.145/(end[2]-at[2]));
      const a=crossing(left),b=crossing(right),pivot=interpolate(a,b,.5);
      pivot[1]+=.028;pivot[2]-=.047;
      const node=group(base,pivot);
      cylinder(node,.036,.039,.039,0,-.017,0,enamel);
      const swing=group(node,[0,0,0]);
      const reach=Math.hypot(a[0]-pivot[0],a[2]-pivot[2])+.032;
      rounded(swing,.037,.046,reach,0,.015,reach/2,stop,.007);
      rounded(swing,.039,.005,.014,0,.039,reach-.028,rim,.002);
      cylinder(node,.027,.023,.032,0,.036,0,brass);
      const angle=end=>Math.atan2(end[0]-pivot[0],end[2]-pivot[2]);
      const angles={left:angle(b),right:angle(a)};
      return {node,swing,angle:side=>angles[side]??0};
    }
    const gates={top:gate(upper,lower,exits[2]),lower:gate(lower,exits[0],exits[1])};
    const handles=[];
    const controls={top:gates.top.node,lower:gates.lower.node,release:trigger};
    for(const [id,node] of Object.entries(controls))node.traverse(part=>{
      if(part.isMesh){part.userData.railControl=id;handles.push(part)}
    });
    // A ring-shaped wall and a separate bottom leave the three cups genuinely hollow.
    const wall=new School3D.Shape(),hole=new School3D.Path();
    wall.absarc(0,0,.108,0,Math.PI*2,false);hole.absarc(0,0,.096,0,Math.PI*2,true);wall.holes.push(hole);
    const cupWall=new School3D.ExtrudeGeometry(wall,{depth:.113,curveSegments:20});
    const cupRim=new School3D.TorusGeometry(.102,.008,8,40);
    exits.forEach(([x],i)=>{
      const finish=standard(['#658691','#648c80','#677d98'][i],.44,.14);
      const cup=new School3D.Mesh(cupWall,finish);cup.rotation.x=-Math.PI/2;cup.position.set(x,.116,cupZ);base.add(cup);
      cylinder(base,.097,.10,.016,x,.123,cupZ,finish);
      const lip=new School3D.Mesh(cupRim,rim);lip.rotation.x=Math.PI/2;lip.position.set(x,.229,cupZ);base.add(lip);
      const tag=InteriorArtwork.canvasMap(220,78,(g,w,h)=>{
        g.fillStyle='#fcf4da';g.fillRect(0,0,w,h);g.fillStyle='#293e45';g.font='bold 52px "Malgun Gothic",sans-serif';
        g.textAlign='center';g.textBaseline='middle';g.fillText(CT.cups[i],w/2,h*.51);
      });
      const plaque=rounded(base,.237,.082,.009,x,.137,cupZ+.125,edge,.003);
      plaque.rotation.x=-1.04;
      patchPlane(plaque,.228,.074,0,0,.005,tag);
    });
    const sphere=new School3D.SphereGeometry(radius,24,16),stripe=new School3D.TorusGeometry(radius-.001,.003,6,28);
    const marbles=['#f0ac37','#3997ae'].map((color,i)=>{
      const marble=group(base,[0,0,0]),ball=new School3D.Mesh(sphere,standard(color,.19,.19));
      marble.name=(i+1)+'번 구슬';
      marble.add(ball);const band=new School3D.Mesh(stripe,rim);band.rotation.y=.51;marble.add(band);
      return marble;
    });
    const onRails=p=>[p[0],p[1]+.044,p[2]];
    const lamp=scene.parent?.children.find(light=>light.castShadow&&light.shadow);
    let motion=null,shadowAt=0;
    function updateShadow(){if(lamp)lamp.shadow.needsUpdate=true}
    function pose(top,lowerSide){
      gates.top.swing.rotation.y=gates.top.angle(top);gates.lower.swing.rotation.y=gates.lower.angle(lowerSide);
      updateShadow();
    }
    function reset(state){
      if(motion){const {done}=motion;motion=null;done(false)}
      pose(state?.top,state?.lower);
      marbles.forEach((m,i)=>{m.position.set(...onRails(feed[i]));m.rotation.x=0});
      fingers.forEach(f=>f.rotation.y=0);cap.position.y=.013;
    }
    function roll(index,top,lowerSide,step){
      if(index===0)reset({top,lower:lowerSide});
      const cup=CT.cups.indexOf(step.cup),end=exits[cup];
      const route=[feed[index],upper,...(step.lowerVisited?[lower]:[]),end].map(onRails);
      route.push([end[0],.275,cupZ-.07],[end[0],.175,cupZ]);
      const travelled=[0];
      for(let i=1;i<route.length;i++)travelled.push(travelled[i-1]+distance(route[i-1],route[i]));
      return new Promise(done=>{
        motion={index,top,lowerSide,step,route,travelled,start:performance.now(),done};
      });
    }
    function animate(){
      if(!motion)return false;
      const {index,top,lowerSide,step,route,travelled,start,done}=motion;
      const t=Math.min(1,(performance.now()-start)/travelMs);
      const rolling=Math.max(0,(t-.06)/.94),length=travelled.at(-1)*rolling*(.75+.25*rolling);
      fingers[index].rotation.y=Math.min(1,t/.06)*Math.PI/2;
      cap.position.y=.013-.014*Math.max(0,1-t/.14);
      let segment=1;
      while(segment<travelled.length-1&&length>travelled[segment])segment++;
      const startAt=travelled[segment-1],u=(length-startAt)/(travelled[segment]-startAt);
      const marble=marbles[index];
      marble.position.set(...interpolate(route[segment-1],route[segment],u));marble.rotation.x=length/radius;
      function swing(gate,from,to,at){
        const progress=School3D.MathUtils.clamp((length-travelled[at]-.195)/.078,0,1);
        gate.swing.rotation.y=gate.angle(from)+(gate.angle(to)-gate.angle(from))*progress;
      }
      swing(gates.top,top,step.nextTop,1);
      if(step.lowerVisited)swing(gates.lower,lowerSide,step.nextLower,2);
      if(performance.now()-shadowAt>100){updateShadow();shadowAt=performance.now()}
      if(t<1)return true;
      pose(step.nextTop,step.nextLower);motion=null;done(true);return false;
    }
    return {reset,pose,roll,animate,controls,handles};
  }

  function build(scene,origin,grain){
    const rig=buildModel(scene,origin,grain);
    const game=document.getElementById('musicGame'),panel=document.getElementById('railWorkbench');
    const layer=document.getElementById('railHandles'),details=document.getElementById('railDetails');
    const buttons=Array.from(layer.querySelectorAll('button'));
    const camera=new School3D.PerspectiveCamera(48,1,.04,42),projected=new School3D.Vector3();
    const [x,y,z]=origin;
    camera.position.set(x+.16,y+1.80,z+1.75);camera.lookAt(x,y+.30,z-.005);
    camera.updateMatrixWorld();
    // Frame the high magazine and low front cups, including on portrait tablets.
    const bounds=[[-.75,0,.83],[.75,0,.83],[-.75,.12,-.83],[.75,.12,-.83],[-.1,.82,-.86],[.1,.82,-.86]];
    const viewBounds=bounds.map(([a,b,c])=>new School3D.Vector3(x+a,y+b,z+c).transform(camera.view));
    let session=null,selectGate=null,release=null,savedState=null,width=1,height=1;
    function operate(id){if(id==='release')release?.();else selectGate?.(id)}
    for(const button of buttons)button.onclick=()=>operate(button.dataset.control);
    const pointer=new School3D.Vector2(),picker=new School3D.Raycaster();
    layer.addEventListener('click',event=>{
      if(event.target!==layer||!selectGate)return;
      const rect=layer.getBoundingClientRect();
      pointer.set(2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height);
      picker.setFromCamera(pointer,camera);
      const hit=picker.intersectObjects(rig.handles,false)[0];
      if(hit)operate(hit.object.userData.railControl);
    });
    document.getElementById('leaveRail').onclick=()=>session?.leave();
    document.addEventListener('keydown',e=>{
      if(session&&e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('dialog[open]')){
        e.preventDefault();session.leave();
      }
    });
    const workbench={
      id:'marbleRail',surface:layer,get active(){return !!session},
      sizeCamera(w,h,zoom){
        width=w;height=h;camera.aspect=w/h;
        const halfView=Math.max(...viewBounds.map(v=>Math.max(Math.abs(v.x)/camera.aspect,Math.abs(v.y))/-v.z));
        camera.fov=Math.atan(halfView*1.12/zoom)*360/Math.PI;
        camera.updateProjectionMatrix();return camera;
      },
      drawTargets(){
        for(const button of buttons){
          const node=rig.controls[button.dataset.control];
          node.localToWorld(projected.set(0,.04,0)).project(camera);
          button.style.left=(1+projected.x)*width/2+'px';button.style.top=(1-projected.y)*height/2+'px';
        }
      },
      enter(options){
        session=options;game.classList.add('using-rail');panel.hidden=false;layer.hidden=false;
        rig.reset(savedState);selectGate=null;release=null;buttons.forEach(b=>b.disabled=true);
        options.mount(details,{
          bindControls(choose,start){
            selectGate=choose;release=start;
            for(const b of buttons)b.disabled=b.dataset.control==='release'?!release:!selectGate;
          },
          restoreGates(top,lower){rig.pose(top,lower);options.refresh()},
          roll(index,top,lower,step){const arrival=rig.roll(index,top,lower,step);options.refresh();return arrival}
        });
        document.getElementById('railTitle').focus({preventScroll:true});
      },
      exit(){
        session=null;selectGate=null;release=null;details.replaceChildren();rig.reset(savedState);
        panel.hidden=true;layer.hidden=true;game.classList.remove('using-rail');
      }
    };
    return {workbench,animate:rig.animate,setDigits(state){savedState=state;rig.reset(state)}};
  }
  return {build};
})();
