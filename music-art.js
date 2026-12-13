'use strict';

function clockPoint(mark,length,center=0){
  const angle=(mark%12)*Math.PI/6;
  return [center+length*Math.sin(angle),center-length*Math.cos(angle)];
}

function clockArtwork() {
  const image = document.createElement('canvas');
  image.width=image.height=320;
  const g=image.getContext('2d'),r=143;
  g.translate(159,155);
  g.shadowColor='rgba(48,39,27,.38)';g.shadowBlur=7;g.shadowOffsetY=4;
  let light=g.createLinearGradient(-110,-135,85,145);
  light.addColorStop(0,'#979d87');light.addColorStop(.35,'#596757');light.addColorStop(1,'#37483c');
  g.fillStyle=light;g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.fill();g.strokeStyle='#d6b77a';g.lineWidth=5;g.stroke();
  g.shadowColor='transparent';
  light=g.createRadialGradient(-45,-80,8,0,0,138);
  light.addColorStop(0,'#fffcf2');light.addColorStop(.92,'#eee9d7');light.addColorStop(1,'#cdc6ae');
  g.fillStyle=light;g.beginPath();g.arc(0,0,134,0,2*Math.PI);g.fill();
  g.fillStyle='#3a4036';g.textAlign='center';g.textBaseline='middle';g.font='20px Arial,sans-serif';
  for(let i=0;i<60;i++){
    const a=i*Math.PI/30;
    g.save();g.rotate(a);g.fillRect(-.8,-127,i%5===0?2.4:1.4,i%5===0?7:3);g.restore();
    if(i%5===0)g.fillText(i===0?12:i/5,104*Math.sin(a),-104*Math.cos(a)+1);
  }
  g.strokeStyle='#363a34';g.lineCap='round';
  for(const [mark,length,weight] of [[schoolQuestion.clock.minuteMark,91,5],[schoolQuestion.clock.hour,71,7]]){
    const [x,y]=clockPoint(mark,length);
    g.lineWidth=weight;g.beginPath();g.moveTo(0,0);g.lineTo(x,y);g.stroke();
  }
  g.fillStyle='#74634e';g.beginPath();g.arc(0,0,5.5,0,2*Math.PI);g.fill();
  {
    g.save();g.beginPath();g.arc(0,0,132,0,2*Math.PI);g.clip();
    const glass=g.createLinearGradient(-82,-115,93,84);
    glass.addColorStop(0,'#ffffff00');glass.addColorStop(.30,'#ffffff38');
    glass.addColorStop(.32,'#ffffff07');glass.addColorStop(1,'#ffffff00');
    g.fillStyle=glass;g.fillRect(-135,-135,270,270);g.restore();
  }
  return image;
}

function dialArtwork(values) {
  const img=document.createElement('canvas');img.width=240;img.height=176;
  const g=img.getContext('2d');
  const body=g.createLinearGradient(0,0,196,165);
  body.addColorStop(0,'#637364');body.addColorStop(.52,'#516356');body.addColorStop(1,'#38473a');
  g.shadowColor='#40382a66';g.shadowOffsetY=4;g.shadowBlur=5;g.fillStyle=body;
  g.beginPath();g.roundRect(5,4,230,164,13);g.fill();g.shadowColor='transparent';g.strokeStyle='#ceac6d';g.lineWidth=6;g.stroke();
  {
    g.save();g.clip();g.lineWidth=.7;
    for(let y=9;y<162;y+=2){
      g.strokeStyle=y%5===0?'#eef1dc30':'#202c261c';g.beginPath();g.moveTo(8,y);g.lineTo(231,y);g.stroke();
    }
    g.restore();
  }
  g.textAlign='center';g.textBaseline='middle';g.font='600 68px Georgia,serif';
  for(let i=0;i<2;i++){
    const x=37+i*92,roll=g.createLinearGradient(0,35,0,136);
    roll.addColorStop(0,'#b4ab96');roll.addColorStop(.35,'#f3eedc');roll.addColorStop(.67,'#f0ead8');roll.addColorStop(1,'#aaa18b');
    g.fillStyle=roll;g.fillRect(x,35,73,99);g.fillStyle='#363a34';g.fillText(values[i],x+36,87);
  }
  for(const x of [16,223])for(const y of [15,156]){
    g.fillStyle='#a5a48d';g.beginPath();g.arc(x,y,3.5,0,2*Math.PI);g.fill();
  }
  return img;
}
