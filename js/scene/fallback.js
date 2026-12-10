/* Software-rendered 3D atlas for browsers without WebGL2. Same camera, routes and
   procedural city geometry as the WebGL path. No auto-animation or external assets. */
(function(){
'use strict';
const GD=window.GD, M=GD.math,V=M.v3;
const names={dubai:'Dubai',riyadh:'Riyadh',doha:'Doha',muscat:'Muscat',london:'London',frankfurt:'Europe'};
function makeTexture(){
  const W=2048,H=1024,c=document.createElement('canvas');c.width=W;c.height=H;
  const x=c.getContext('2d',{willReadFrequently:true}),data=GD.atlasData||GD.geoData;
  x.fillStyle='#000';x.fillRect(0,0,W,H);
  const path=(a)=>{x.beginPath();a.forEach((p,i)=>{const u=(p[0]+180)/360*W,v=(90-p[1])/180*H;i?x.lineTo(u,v):x.moveTo(u,v);});x.closePath();};
  x.fillStyle='#fff';Object.values(data.LAND).forEach(a=>{path(a);x.fill()});x.fillStyle='#000';Object.values(data.WATER).forEach(a=>{path(a);x.fill()});
  // The original project has more detail around the Gulf than the overview coastline.
  const R=document.createElement('canvas');R.width=2880;R.height=2400;const r=R.getContext('2d',{willReadFrequently:true});
  const rp=(a)=>{r.beginPath();a.forEach((p,i)=>{const u=(p[0]-30)/36*R.width,v=(38-p[1])/30*R.height;i?r.lineTo(u,v):r.moveTo(u,v);});r.closePath();};
  r.fillStyle='#000';r.fillRect(0,0,R.width,R.height);r.fillStyle='#fff';Object.values(GD.geoData.LAND).forEach(a=>{rp(a);r.fill()});r.fillStyle='#000';Object.values(GD.geoData.WATER).forEach(a=>{rp(a);r.fill()});
  return {W,H,a:x.getImageData(0,0,W,H).data,RW:R.width,RH:R.height,b:r.getImageData(0,0,R.width,R.height).data};
}
function SoftwareScene(canvas,director){this.canvas=canvas;this.director=director;this.tex=makeTexture();
  if(GD.earthImage){const t=document.createElement("canvas");t.width=GD.earthImage.width;t.height=GD.earthImage.height;const k=t.getContext("2d",{willReadFrequently:true});k.drawImage(GD.earthImage,0,0);this.tex.sat=k.getImageData(0,0,t.width,t.height).data;this.tex.sw=t.width;this.tex.sh=t.height;}
  this.mesh=GD.architecture.build('low');this.vals=null;this.lost=false;this.lastKey='';}
SoftwareScene.prototype.frame=function(){
  const d=this.director, cues=this.vals=d.update(), pose=d.pose(),c=this.canvas,r=c.getBoundingClientRect();
  const pixel=Math.min(window.devicePixelRatio||1,1.35,850/Math.max(r.width,r.height));
  const W=Math.max(1,Math.round(r.width*pixel)),H=Math.max(1,Math.round(r.height*pixel));
  const key=[W,H,d.t].join('/');if(key===this.lastKey)return;this.lastKey=key;
  if(c.width!==W||c.height!==H){c.width=W;c.height=H;}
  const ctx=c.getContext('2d'),img=ctx.createImageData(W,H), out=img.data, eye=pose.eye, F=V.norm(V.sub(pose.target,eye)),R=V.norm(V.cross(F,pose.up)),U=V.norm(V.cross(R,F)),aspect=W/H;
  let fovy=pose.fov;if(aspect<1.25)fovy=Math.min(1.25,2*Math.atan(Math.tan(pose.fov/2)*(1.25/aspect)*.82));
  const t=Math.tan(fovy/2), tx=t*aspect, C=V.dot(eye,eye)-1, light=V.norm(V.add(V.scale(V.norm(eye),.6),V.add(M.geo(30,20,1),[0,.35,0])));
  const texture=this.tex,rad=180/Math.PI;
  const project=(p)=>{const q=V.sub(p,eye),z=V.dot(q,F);return [(V.dot(q,R)/(z*tx)*.5+.5)*W,(.5-V.dot(q,U)/(z*t)*.5)*H,z];};
  const visible=(p)=>V.dot(p,V.sub(eye,p))>-.0005;
  for(let y=0;y<H;y++){
    const vy=(1-2*(y+.5)/H)*t,ax=F[0]+U[0]*vy,ay=F[1]+U[1]*vy,az=F[2]+U[2]*vy;
    for(let x=0;x<W;x++){
      const vx=(2*(x+.5)/W-1)*tx,dx=ax+R[0]*vx,dy=ay+R[1]*vx,dz=az+R[2]*vx;
      const A=dx*dx+dy*dy+dz*dz,B=eye[0]*dx+eye[1]*dy+eye[2]*dz,D=B*B-A*C;
      if(D<0)continue;const k=(-B-Math.sqrt(D))/A;if(k<=0)continue;
      const nx=eye[0]+k*dx,ny=eye[1]+k*dy,nz=eye[2]+k*dz,lat=Math.asin(Math.max(-1,Math.min(1,ny)))*rad,lon=Math.atan2(nx,nz)*rad;
      const {W:tw,H:th,a,RW:rw,RH:rh,b}=texture;
      const u=Math.max(0,Math.min(tw-1,Math.floor((lon+180)/360*tw))),v=Math.max(0,Math.min(th-1,Math.floor((90-lat)/180*th)));
      let land=a[(v*tw+u)*4]/255;
      if(lon>30&&lon<66&&lat>8&&lat<38){const sx=Math.min(rw-2,(lon-30)/36*rw),sy=Math.min(rh-2,(38-lat)/30*rh),ru=Math.floor(sx),rv=Math.floor(sy),fx=sx-ru,fy=sy-rv,si=(rv*rw+ru)*4;const blend=Math.min(1,(lon-30)*.7,(66-lon)*.7,(lat-8)*.7,(38-lat)*.7);const sample=((1-fy)*((1-fx)*b[si]+fx*b[si+4])+fy*((1-fx)*b[si+rw*4]+fx*b[si+rw*4+4]))/255;land=land*(1-blend)+sample*blend;}
      const shade=.62+.38*Math.max(0,nx*light[0]+ny*light[1]+nz*light[2]), arid=Math.max(0,1-Math.abs(lat-25)/30)*Math.max(0,1-Math.abs(lon-45)/75);
      let satLum=.45;
      if(texture.sat){const sw=texture.sw,sh=texture.sh,sx=Math.max(0,Math.min(sw-2,(lon+180)/360*sw)),sy=Math.max(0,Math.min(sh-2,(90-lat)/180*sh));const ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy,si=(iy*sw+ix)*4;const a=texture.sat;const lumAt=(i)=>.299*a[i]+.587*a[i+1]+.114*a[i+2];satLum=((1-fy)*((1-fx)*lumAt(si)+fx*lumAt(si+4))+fy*((1-fx)*lumAt(si+sw*4)+fx*lumAt(si+sw*4+4)))/255;}
      const detailScale=Math.min(1,Math.max(0,(pose.dist-1.06)/.24));
      const lum=shade*(.92+(satLum-.4)*(.18+.65*detailScale));const edge=Math.sqrt(D)/Math.sqrt(A);const rim=Math.max(0,1-edge*3)*7;
      const i=(y*W+x)*4;out[i]=(21+land*(107+arid*24))*lum+rim;out[i+1]=(51+land*(115+arid*11))*lum+rim;out[i+2]=(44+land*(95-arid*2))*lum+rim;out[i+3]=255;
    }
  }
  ctx.clearRect(0,0,W,H);ctx.putImageData(img,0,0);
  // The same actual city meshes are projected, shaded and painter-sorted on CPU.
  const a=this.mesh, tris=[];for(let i=0;i<a.position.length;i+=9){const id=a.info[i],reveal=cues.reveal[id];if(reveal<.01)continue;
    const normal=[a.normal[i],a.normal[i+1],a.normal[i+2]],pts=[];let depth=0;let good=true;
    for(let j=0;j<9;j+=3){const k=i+j,up=[a.up[k],a.up[k+1],a.up[k+2]],p=[a.position[k],a.position[k+1],a.position[k+2]],ground=[a.ground[k],a.ground[k+1],a.ground[k+2]];const h=V.dot(V.sub(p,ground),up);const v=V.sub(p,V.scale(up,h*(1-reveal)));if(!visible(ground)){good=false;break;}const q=project(v);if(q[2]<=0){good=false;break;}pts.push(q);depth+=q[2];}
    if(!good)continue;const s=.48+.52*Math.max(0,V.dot(normal,light));const color=a.info[i+1]>0?[217,207,176]:[153,177,156];tris.push({pts,depth,color:color.map(x=>Math.round(x*s))});
  }
  tris.sort((a,b)=>b.depth-a.depth);for(const t of tris){ctx.fillStyle='rgb('+t.color.join(',')+')';ctx.beginPath();t.pts.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.fill();}
  const hub=GD.places.dubai,A=M.geo(hub.lat,hub.lon,1);ctx.lineCap='round';ctx.lineJoin='round';
  for(const id of Object.keys(cues.route)){
    const progress=cues.route[id];if(progress<=0)continue;const pl=GD.places[id],B=M.geo(pl.lat,pl.lon,1),ang=Math.acos(M.clamp(V.dot(A,B),-1,1));let open=false;ctx.beginPath();
    for(let i=0;i<=100;i++){const t=progress*i/100,p=V.scale(V.slerp(A,B,t),1.002+(.006+.11*ang)*Math.sin(Math.PI*t));if(!visible(V.norm(p))){open=false;continue;}const q=project(p);if(q[2]<=0){open=false;continue;}open?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);open=true;}
    ctx.strokeStyle=id==='riyadh'?'#e8d6af':'#c8bb94';ctx.lineWidth=Math.max(1,1.55*pixel);ctx.stroke();
  }
  ctx.font=`600 ${Math.round(11*pixel)}px system-ui`;ctx.textBaseline='middle';
  for(const id of Object.keys(cues.markers)){
    if(cues.markers[id]<.08)continue;const pl=GD.places[id],p=M.geo(pl.lat,pl.lon,1.003);if(!visible(V.norm(p)))continue;const q=project(p);if(q[2]<=0||q[0]<8||q[0]>W-8||q[1]<20||q[1]>H-20)continue;
    const rad=(id==='dubai'?4:3)*pixel;ctx.fillStyle='#f2dfb7';ctx.beginPath();ctx.arc(q[0],q[1],rad,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#f2dfb799';ctx.lineWidth=pixel;ctx.beginPath();ctx.arc(q[0],q[1],rad+3*pixel,0,Math.PI*2);ctx.stroke();
    const label=names[id].toUpperCase(),w=ctx.measureText(label).width;const lx=q[0]>W-w-30?q[0]-w-12*pixel:q[0]+10*pixel,ly=q[1]-(id==='doha'?13:0)*pixel;
    ctx.fillStyle='#10271fdd';ctx.fillRect(lx-4*pixel,ly-9*pixel,w+8*pixel,18*pixel);ctx.fillStyle='#f1f0e8';ctx.fillText(label,lx,ly);
  }
};
GD.fallback={create:(canvas,director)=>new SoftwareScene(canvas,director)};
})();
