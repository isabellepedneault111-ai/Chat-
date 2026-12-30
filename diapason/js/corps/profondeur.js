import {esquisse,oublier} from './ombre.js';
// Copie fidèle du labo Kinect (enfants-montagnes, version du 2026-12-30, 5 h 06 UTC pour ombre.js). Ne pas la modifier ici.
// Les corps vus en profondeur, pour les jeux du labo. Tout se passe dans cet ordinateur : aucune image n'est gardée ni envoyée.
const B=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),R=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const lire=(k,d)=>{try{return localStorage.getItem(k)??d}catch{return d}},garder=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
/* ===== 1. La profondeur : 320 x 240, foncé = proche, noir = aucune mesure ===== */
const W=320,H=240,N=W*H,URLK='http://127.0.0.1:8767/profondeur.png',LW=80,LH=60,LOIN=235;
export const LARGE=W,HAUTE=H;
const F=()=>new Float32Array(N),brut=new Uint8Array(N),avant=new Uint8Array(N),trou=new Uint8Array(N),fond=F(),vides=F(),masque=F(),fige=F(),relief=F(),calmePx=F(),fiab=F();
const m3=F(),m10=F(),m4=F(),m12=F(),p0=F(),p4=F(),p12=F(),tmp=F(),env=new Float32Array(N*4);
export {LW,LH,masque,relief,calmePx,avant,env,m3};
export let sens=true,corps=[],nouvelle=false,zones=new Int16Array(LW*LH),tic=0;
let cleSens='montagnes-sens',bas=new Uint8Array(LW*LH),basAv=new Uint8Array(LW*LH),images=0,numero=0,bloque=0;
export function reapprendre(){images=0;for(const a of [fond,vides,fige,masque])a.fill(0);if(src.mode==='camera')fixerFond()}
function fixerFond(){images=13;fond.fill(215)} // la caméra détoure elle-même : le fond est déjà connu
function flou(src,dst,r){const k=1/(2*r+1);
  for(let y=0;y<H;y++){let s=0;const o=y*W;for(let x=-r;x<=r;x++)s+=src[o+B(x,0,W-1)];for(let x=0;x<W;x++){tmp[o+x]=s*k;s+=src[o+Math.min(W-1,x+r+1)]-src[o+Math.max(0,x-r)]}}
  for(let x=0;x<W;x++){let s=0;for(let y=-r;y<=r;y++)s+=tmp[B(y,0,H-1)*W+x];for(let y=0;y<H;y++){dst[y*W+x]=s*k;s+=tmp[Math.min(H-1,y+r+1)*W+x]-tmp[Math.max(0,y-r)*W+x]}}}
export function analyser(dt){
  images++;let aire=0,figes=0;
  for(let i=0;i<N;i++){
    let v=brut[i];vides[i]+=((v?0:1)-vides[i])*.08;fiab[i]+=((v?1:0)-fiab[i])*.34;
    if(!v){if(avant[i]&&trou[i]<8&&(masque[i]||fiab[i]>.4)){trou[i]++;v=avant[i]}}else trou[i]=0;
    if(images<12)fond[i]=Math.max(fond[i],v);
    else{if(v>fond[i])fond[i]+=(v-fond[i])*.3;else if(v&&!masque[i]&&fond[i]!==LOIN)fond[i]-=(fond[i]-v)*.03;if(vides[i]>.95&&!masque[i])fond[i]=Math.max(fond[i],LOIN)}
    const m=images>12&&v&&v<fond[i]-(masque[i]?5.5:7.5)&&(masque[i]?fiab[i]>.2:fiab[i]>(i>W&&i<N-W&&masque[i-1]+masque[i+1]+masque[i-W]+masque[i+W]>1?.3:fond[i]===LOIN||vides[i]>.35?.68:.5))?1:0; // un pixel qui clignote (vitre, plancher, bord) n'est pas une personne
    fige[i]=m&&Math.abs(v-avant[i])<2?fige[i]+dt:0;if(fige[i]>75&&src.mode!=='camera')fond[i]=v; // un meuble déplacé finit par rejoindre le décor
    masque[i]=m;aire+=m;if(fige[i]>3)figes++;avant[i]=v;
  }
  bloque=aire>N*.7&&figes>N*.5?bloque+dt:0;if(bloque>4){bloque=0;reapprendre()} // la caméra a été déplacée
  [bas,basAv]=[basAv,bas];
  for(let y=0;y<LH;y++)for(let x=0;x<LW;x++){let s=0;for(let j=0;j<4;j++)for(let i=0;i<4;i++)s+=masque[(y*4+j)*W+x*4+i];bas[y*LW+x]=s>7?1:0}
  const zone=new Int16Array(LW*LH),liste=[],pile=[];
  for(let s=0;s<LW*LH;s++)if(bas[s]&&!zone[s]){
    const id=liste.length+1,c={z:id,n:0,x:0,y:0,p:0,haut:LH,hx:0,g:LW,d:0,cells:[],bouge:0};pile.push(s);zone[s]=id;
    while(pile.length){const q=pile.pop(),x=q%LW,y=q/LW|0;c.n++;c.x+=x;c.y+=y;c.p+=avant[(y*4+2)*W+x*4+2]||150;c.cells.push(q);if(y<c.haut){c.haut=y;c.hx=x}c.g=Math.min(c.g,x);c.d=Math.max(c.d,x);
      for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=x+a,v=y+b,t=v*LW+u;if(u>=0&&v>=0&&u<LW&&v<LH&&bas[t]&&!zone[t]){zone[t]=id;pile.push(t)}}
      // un trou de mesure (cheveux, vêtement foncé) coupe un corps en morceaux : on saute par-dessus, à la même distance
      const ici=avant[(y*4+2)*W+x*4+2];if(ici)for(const [a,b] of [[2,0],[-2,0],[0,2],[0,-2],[0,3],[0,-3]]){const u=x+a,v=y+b,t=v*LW+u;if(u>=0&&v>=0&&u<LW&&v<LH&&bas[t]&&!zone[t]){const la=avant[(v*4+2)*W+u*4+2];if(la&&Math.abs(la-ici)<14){zone[t]=id;pile.push(t)}}}}
    liste.push(c)}
  const vrais=liste.filter(c=>c.n>=34),ok=new Set(vrais.map(c=>c.z));
  for(let q=0;q<LW*LH;q++)if(!ok.has(zone[q])){bas[q]=0;const x=q%LW*4,y=(q/LW|0)*4;for(let j=0;j<4;j++)for(let i=0;i<4;i++)masque[(y+j)*W+x+i]*=voisin(q,zone,ok)}
  for(const c of vrais){c.x/=c.n;c.y/=c.n;c.p/=c.n;for(const q of c.cells)if(!basAv[q])c.bouge++;c.bouge/=c.n}
  suivre(vrais,dt);for(const c of corps)c.os=c.n>=60?esquisse(c,masque,zone,dt):null;
  for(let i=0;i<N;i++)p0[i]=masque[i]*hauteur(avant[i]);
  flou(masque,m3,3);flou(masque,m4,4);flou(masque,m10,9);flou(masque,m12,12);flou(p0,p4,4);flou(p0,p12,12);
  for(let i=0;i<N;i++){let h=0;
    if(m3[i]>.02){const pres=p4[i]/Math.max(.05,m4[i]),large=p12[i]/Math.max(.05,m12[i]); // relief bombé, plus haut quand on s'approche
      h=B(m3[i]*1.2)*(.45+.55*B(m10[i]*1.35))*(.22+.9*large+B((pres-large)*2.4,-.12,.18))}
    const e=h-relief[i];relief[i]+=e*(e>0?.42:.22);
    calmePx[i]=Math.abs(e)<.07&&h>.05?Math.min(1,calmePx[i]+dt*.8):Math.max(0,calmePx[i]-dt*3);
    const k=(sens?(i/W|0)*W+W-1-i%W:i)*4;env[k]=relief[i];env[k+1]=calmePx[i]}
  zones=zone;nouvelle=true;tic++;
}
const voisin=(q,zone,ok)=>{const x=q%LW;return x>0&&ok.has(zone[q-1])||x<LW-1&&ok.has(zone[q+1])||ok.has(zone[q-LW])||ok.has(zone[q+LW])?1:0};
/* Chaque corps garde son numéro d'une image à l'autre. Deux corps qui n'en font plus qu'un : un pont. */
export let pont=null;let loin=120; // loin : gris de référence, tiré des personnes elles-mêmes, pour toutes les pièces
const hauteur=p=>B(.6+.4*(loin-35-p)/70,.5,1); // au fond de la pièce, on est aussi lumineux que tout près
function suivre(v,dt){
  const vieux=corps,pris=new Set();
  for(const c of v){const s=new Set(c.cells),anc=vieux.map(o=>[o,o.cells.reduce((a,q)=>a+(s.has(q)?1:0),0)]).filter(([o,k])=>k>o.n*.3).sort((a,b)=>b[1]-a[1]);
    const libre=anc.filter(([o])=>!pris.has(o)),o=libre[0]?.[0];for(const [q] of libre)pris.add(q);
    Object.assign(c,o?{id:o.id,age:o.age+dt,calme:o.calme,agite:o.agite,pMin:Math.max(o.pMin-dt*.5,c.p),duo:o.duo,mv:o.mv}:{id:++numero,age:0,calme:0,agite:0,pMin:c.p,duo:0,mv:0});
    if(libre.length>1&&libre.slice(0,2).every(([q])=>q.age>1&&q.n>40))c.duo=1;
    if(c.duo&&c.d-c.g<12)c.duo=0;
    c.xl=o?o.xl+(c.x-o.xl)*.06:c.x;c.mv+=(c.bouge-c.mv)*.2;c.calme=c.mv<.03?c.calme+dt:Math.max(0,c.calme-dt*4);c.agite=c.mv>.045&&Math.abs(c.x-c.xl)<2.2&&c.age>2.5?c.agite+dt:Math.max(0,c.agite-dt*2);c.pres=hauteur(c.p);c.act=(o?.act||0)+c.mv*dt;c.pose=o&&c.mv<.006?(o.pose||0)+dt:0;
    if(c.pose>25&&src.mode!=='camera')for(const q of c.cells){const x=q%LW*4,y=(q/LW|0)*4;for(let j=-2;j<6;j++)for(let i=-2;i<6;i++){const k=B(y+j,0,H-1)*W+B(x+i,0,W-1);if(avant[k])fond[k]=avant[k]}}} // une chaise déplacée rejoint le décor
  if(v.length){const l=Math.max(...v.map(c=>c.p))+35;loin=l>loin?loin+(l-loin)*Math.min(1,dt*4):Math.max(l,loin-dt*.4)}
  corps=v;const d=v.find(c=>c.duo);pont=d?chemin(d):null;
}
function chemin(c){ // le sentier des animaux, d'un sommet à l'autre, à travers les corps réunis
  const l=c.d-c.g,som=(a,b)=>c.cells.filter(q=>{const x=q%LW;return x>=a&&x<=b}).reduce((m,q)=>(m<0||(q/LW|0)<(m/LW|0)?q:m),-1),A=som(c.g+l*.1,c.g+l*.4),Z=som(c.d-l*.4,c.d-l*.1);if(A<0||Z<0||A===Z)return null;
  const de=new Int32Array(LW*LH).fill(-1),f=[A];de[A]=A;for(let i=0;i<f.length&&de[Z]<0;i++){const q=f[i],x=q%LW;for(const t of [x>0?q-1:-1,x<LW-1?q+1:-1,q-LW,q+LW])if(t>=0&&t<LW*LH&&bas[t]&&de[t]<0){de[t]=q;f.push(t)}}
  if(de[Z]<0)return null;let p=[],q=Z;while(q!==A){p.push(q);q=de[q]}p.push(A);p=p.map(q=>[q%LW+.5,(q/LW|0)+.5]);
  return p.map((_,i)=>{let x=0,y=0,n=0;for(let j=Math.max(0,i-4);j<=Math.min(p.length-1,i+4);j++){x+=p[j][0];y+=p[j][1];n++}return [x/n/LW,y/n/LH]});
}

/* ===== 2. Les enfants simulés de la démonstration ===== */
export const seg=(x,y,s)=>{const u=s[2]-s[0],v=s[3]-s[1],t=B(((x-s[0])*u+(y-s[1])*v)/(u*u+v*v||1)),a=x-s[0]-u*t,b=y-s[1]-v*t;return s[4]*s[4]-a*a-b*b};
export function enfant(x,y,s,prof,g,d,pas=0){const m=(a,b,c,e,r)=>[x+a*s,y+b*s,x+c*s,y+e*s,r*s,prof];
  return [m(0,-1.02,0,-1,.115),m(0,-.78,0,-.48,.135),m(-.05,-.45,-.09-pas,0,.075),m(.05,-.45,.09+pas,0,.075),m(-.1,-.82,-.1+g[0]*.5,-.82+g[1]*.5,.05),m(-.1+g[0]*.5,-.82+g[1]*.5,-.1+g[0],-.82+g[1],.045),m(.1,-.82,.1+d[0]*.5,-.82+d[1]*.5,.05),m(.1+d[0]*.5,-.82+d[1]*.5,.1+d[0],-.82+d[1],.045)]}
export const doux=(a,b,x)=>{x=B((x-a)/(b-a));return x*x*(3-2*x)};
export function simuler(s){for(let y=0;y<H;y++)for(let x=0;x<W;x++){let d=y>200?218-(y-200)*1.4:218;for(const q of s){const k=seg(x,y,q);if(k>0)d=Math.min(d,q[5]-Math.sqrt(k)*.7)}brut[y*W+x]=Math.random()<.012?0:d+R(-1,1)}}

/* ===== 3. D'où viennent les corps : la Kinect, sinon la caméra de l'ordinateur ===== */
const dec=document.createElement('canvas');dec.width=W;dec.height=H;const dg=dec.getContext('2d',{willReadFrequently:true});
export const src={mode:'arret',derniere:0};let tour=0,video,flux,detoure;
export const inverser=()=>{sens=!sens;garder(cleSens,sens?'1':'0')},vu=()=>{nouvelle=false};
export function raz(m){src.mode=m;cleSens=m==='camera'?'camera-sens':'montagnes-sens';sens=lire(cleSens,'1')==='1';avant.fill(0);relief.fill(0);calmePx.fill(0);corps=[];pont=null;loin=120;oublier();src.derniere=performance.now();reapprendre()}
let faux=null;export const simulerPar=f=>{faux=f},decorActuel=()=>images>30?fond.slice():null; // faux : une personne simulée, pour la démonstration
async function lireKinect(ms){if(faux){await new Promise(r=>setTimeout(r,16));simuler(faux(performance.now()/1000));return true}
  const a=new AbortController(),t=setTimeout(()=>a.abort(),ms);
  try{const r=await fetch(URLK+'?'+Date.now(),{cache:'no-store',signal:a.signal});if(!r.ok)throw Error('http '+r.status);const im=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});dg.drawImage(im,0,0,W,H);im.close?.();const p=dg.getImageData(0,0,W,H).data;let n=0;for(let i=0;i<N;i++){brut[i]=p[i*4];if(brut[i])n++}return n>N*.02}finally{clearTimeout(t)}}
async function ouvrirCamera(){
  flux=await navigator.mediaDevices.getUserMedia({audio:false,video:{width:{ideal:640},height:{ideal:480}}});
  // OBS transporte l'image de la Kinect : sans elle, on préfère une vraie caméra
  if(/obs|virtual/i.test(flux.getVideoTracks()[0].label)){const v=(await navigator.mediaDevices.enumerateDevices()).find(d=>d.kind==='videoinput'&&!/obs|virtual/i.test(d.label));if(v){flux.getTracks().forEach(t=>t.stop());flux=await navigator.mediaDevices.getUserMedia({audio:false,video:{deviceId:{exact:v.deviceId},width:{ideal:640},height:{ideal:480}}})}}
  video??=document.createElement('video');video.muted=video.playsInline=true;video.srcObject=flux;await video.play();
  await chargerPoses()}
/* Le squelette : 33 points par personne, trouvés par Chrome dans l'image. x et y sont dans le repère de la profondeur. */
export let squelettes=[];const CDN='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';let prete,moteurs=['GPU','CPU'],creux=0,change=false;
function chargerPoses(){return prete??=(async()=>{const {FilesetResolver,PoseLandmarker}=await import(CDN+'/vision_bundle.mjs'),f=await FilesetResolver.forVisionTasks(CDN+'/wasm');
  for(const delegate of moteurs)try{detoure=await PoseLandmarker.createFromOptions(f,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',delegate},runningMode:'VIDEO',numPoses:3,minPoseDetectionConfidence:.4,minPosePresenceConfidence:.4,minTrackingConfidence:.4,outputSegmentationMasks:true});return}catch(e){if(delegate==='CPU')throw e}})().catch(e=>{prete=null;throw e})}
const garderPoses=r=>{const t=performance.now();squelettes=r.landmarks.map(l=>({t,p:l.map(q=>{const x=q.x*W,y=q.y*H,k=B(y|0,0,H-1)*W+B(x|0,0,W-1);return {x,y,v:q.visibility??1,z:relief[k]}})}))};
let pres=.4;
/* Certains ordinateurs trouvent le squelette mais rendent une silhouette vide : on refait alors le calcul sans la carte graphique. */
function sansCarte(){if(change||moteurs.length<2)return;change=true;moteurs=['CPU'];const vieux=detoure;prete=null;chargerPoses().then(()=>vieux.close()).catch(()=>{}).finally(()=>{change=false;creux=0})}
function lireCamera(){if(video.readyState<2)return false;
  const v=video.videoWidth,h=video.videoHeight,k=Math.min(v,h*4/3),l=k*3/4;dg.drawImage(video,(v-k)/2,(h-l)/2,k,l,0,0,W,H);
  detoure.detectForVideo(dec,performance.now(),r=>{garderPoses(r);const M=(r.segmentationMasks||[]).map(m=>[m.getAsFloat32Array(),m.width,m.height]);let n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){let c=0;for(const [a,mw,mh] of M)if(a[(y*mh/H|0)*mw+(x*mw/W|0)]>.5){c=1;break}if(c)n++;brut[y*W+x]=c?1:215}
    if(!n&&r.landmarks.length){if(++creux>4)sansCarte()}else creux=0;
    pres+=(B(Math.sqrt(n/N)*1.35-.05)-pres)*.2;const g=Math.round(170-140*pres);for(let i=0;i<N;i++)if(brut[i]===1)brut[i]=g});return true}
async function boucle(){const moi=++tour;let pr=performance.now(),erreurs=0;
  while(moi===tour){if(document.hidden){await new Promise(r=>setTimeout(r,400));src.derniere=pr=performance.now();continue} // onglet caché : on ne lit plus rien
    const t=performance.now();
    try{const ok=src.mode==='kinect'?await lireKinect(1500):lireCamera();if(moi!==tour)return;if(ok){const n=performance.now();analyser(B((n-pr)/1000,0,.2));pr=n;src.derniere=n}}catch(e){src.erreur=String(e);if(moi!==tour)return;if(++erreurs>5)await new Promise(r=>setTimeout(r,700))}
    await new Promise(r=>setTimeout(r,Math.max(4,(src.mode==='kinect'?26:48)-(performance.now()-t))))}}
/* La Kinect d'abord. Jamais de caméra de l'ordinateur sans que la personne l'ait choisie. */
export async function brancher(dit,sansKinect){let k=false;const moi=tour,suite=()=>{if(moi!==tour)throw 'annule'}; // « Arrêter » pendant la recherche : on n'ouvre rien ensuite
  if(!sansKinect){dit('Je cherche la Kinect. Si Chrome demande une permission, clique « Autoriser ».');try{k=await lireKinect(20000)}catch{}suite()}
  if(k){raz('kinect');boucle();return 'kinect'}
  if(!sansKinect)throw 'sans-kinect';
  dit('J’ouvre la caméra de l’ordinateur. Si Chrome demande une permission, clique « Autoriser ».');
  try{await ouvrirCamera();suite()}catch(e){flux?.getTracks().forEach(t=>t.stop());throw e}
  raz('camera');boucle();return 'camera'}
/* Vrai dès qu'une image de la Kinect arrive (ni noire, ni absente). */
export const image=()=>src.mode==='camera'?'Image : caméra de l’ordinateur':'Image : Kinect';
export const kinectVit=()=>lireKinect(1500);
addEventListener('visibilitychange',()=>{src.derniere=performance.now()});
export function debrancher(){tour++;squelettes=[];oublier();src.mode='arret';flux?.getTracks().forEach(t=>t.stop());flux=null;corps=[];pont=null}
export function injecter(f,dt){for(let i=0;i<N;i++)brut[i]=f(i%W,i/W|0);analyser(dt)}
/* Pour les essais : pose inventée, dans le repère de la profondeur. */
export const poserSquelettes=l=>{squelettes=l.map(p=>({t:performance.now(),p}))};
export function squeletteDe(c){const n=performance.now();return squelettes.find(s=>{if(n-s.t>400)return false;const p=s.p,x=(p[11].x+p[12].x+p[23].x+p[24].x)/4,y=(p[11].y+p[12].y+p[23].y*.5+p[24].y*.5)/3,q=(B(y,0,H-1)>>2)*LW+(B(x,0,W-1)>>2);return zones[q]===c.z})?.p||c.os||null}
export const osVrai=p=>!!p&&!p.r;
