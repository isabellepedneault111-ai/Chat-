// Les mains de la personne, pour les mondes du labo : Kinect, webcam, souris ou doigt, démo.
// Tout se passe dans cet ordinateur : aucune image n'est gardée ni envoyée.
import * as prof from './profondeur.js';
export {prof};
const B=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const hote=(()=>{try{return parent!==window&&parent.labo||null}catch{return null}})();
const lire=(k,d)=>{try{return localStorage.getItem(k)??d}catch{return d}},garder=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
export const etat={mode:null,W:innerWidth,H:innerHeight,message:''};
const suivis=new Map(),pointeurs=new Map();

/* L'écran */
export function toile(cv){const c=cv.getContext('2d');const t=()=>{const r=Math.min(1.5,devicePixelRatio||1);etat.W=innerWidth;etat.H=innerHeight;cv.width=etat.W*r;cv.height=etat.H*r;c.setTransform(r,0,0,r,0,0)};addEventListener('resize',t);t();return c}

/* Le son : un seul contexte, réglé par le volume de la maison */
let ctx=null;
export function son(){if(ctx)return ctx;const A=window.AudioContext||window.webkitAudioContext;ctx=new A();const m=ctx.createGain(),comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;m.connect(comp).connect(ctx.destination);m.gain.value=hote?(hote.volume??1)**1.6:1;ctx.maitre=m;if(hote)hote.sorties?.push(ctx);ctx.resume?.();addEventListener('pointerdown',()=>ctx.resume?.(),{once:true});return ctx}

/* Choisir comment on joue. Dans la maison, elle a déjà choisi; seul, un petit écran le demande. */
function choisirSeul(){return new Promise(ok=>{const d=document.createElement('div');d.id='choixSeul';d.innerHTML='<p>Avec quoi veux-tu jouer?</p><div>'+[['kinect','Kinect'],['camera','Webcam'],['doigt','Souris ou doigt'],['demo','Démo']].map(([m,t])=>`<button data-m="${m}">${t}</button>`).join('')+'</div>';document.body.append(d);d.onclick=e=>{const m=e.target.dataset?.m;if(!m)return;d.remove();garder('labo-mode-seul',m);ok(m)}})}

export async function demarrer(dit=()=>{}){
  let m=hote?.mode||null;
  if(!m)m=await choisirSeul();
  if(m==='kinect'||m==='camera'){
    try{const r=await prof.brancher(dit,m==='camera');m=r}catch(e){dit(m==='kinect'?'La Kinect ne répond pas. Tu peux jouer à la souris.':'La caméra ne s’ouvre pas. Tu peux jouer à la souris.');m='doigt'}
  }
  etat.mode=m;ecouterPointeurs();return m;
}
export function arreter(){try{prof.debrancher()}catch{}}

/* La souris, le doigt : chaque pointeur est une main */
let ecoute=false;
function ecouterPointeurs(){if(ecoute)return;ecoute=true;const maj=(e,appui)=>{const p=pointeurs.get(e.pointerId)||{};p.x=e.clientX;p.y=e.clientY;if(appui!==undefined)p.appui=appui;p.t=performance.now();pointeurs.set(e.pointerId,p)};
  addEventListener('pointerdown',e=>{if(e.target.closest?.('button'))return;maj(e,true)});addEventListener('pointermove',e=>maj(e));
  addEventListener('pointerup',e=>{maj(e,false);if(e.pointerType!=='mouse')pointeurs.delete(e.pointerId)});addEventListener('pointercancel',e=>pointeurs.delete(e.pointerId));
  addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')pointeurs.delete(e.pointerId)})}

/* Du repère de la profondeur (320 x 240) à l'écran, en remplissant l'écran */
export function versEcran(x,y){const s=Math.max(etat.W/320,etat.H/240),ox=(etat.W-320*s)/2,oy=(etat.H-240*s)/2;return [ox+(prof.sens?319-x:x)*s,oy+y*s,s]}

/* La main est-elle poussée vers la Kinect? (foncé = proche) */
function poussee(x,y,ref){const a=prof.avant;if(!a||!ref)return 0;const l=[];for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const X=B(Math.round(x)+i,0,319),Y=B(Math.round(y)+j,0,239),g=a[Y*320+X];if(g)l.push(g)}if(l.length<4)return 0;l.sort((u,v)=>u-v);return ref-l[l.length>>2]} // en gris : environ 1,6 cm par unité

/* Les mains vues maintenant, lissées, avec leur vitesse. x,y en pixels d'écran; sw : largeur d'épaules à l'écran. */
export function mains(dt){
  const vues=[],n=performance.now();
  if(etat.mode==='kinect'||etat.mode==='camera'){
    let sq=[];
    if(etat.mode==='camera')sq=prof.squelettes.filter(s=>n-s.t<500).map((s,k)=>({id:'c'+k,p:s.p,ref:0}));
    else sq=prof.corps.filter(c=>c.os&&c.act>.01).map(c=>({id:'k'+c.id,p:c.os,ref:c.p}));
    for(const {id,p,ref} of sq){
      const v=i=>p[i]?(p[i].v??p[i].visibility??1):0;
      const [ax,ay,s]=versEcran(p[11].x,p[11].y),[bx,by]=versEcran(p[12].x,p[12].y);
      const sw=Math.max(18*s,Math.hypot(ax-bx,ay-by)),cx=(ax+bx)/2,cy=(ay+by)/2;
      for(const [i,cote] of [[15,'a'],[16,'b']]){if(v(i)<.35||!p[i])continue;const [x,y]=versEcran(p[i].x,p[i].y);
        const coude=p[i-2]?versEcran(p[i-2].x,p[i-2].y):[x,y+sw];
        vues.push({id:id+cote,corps:id,x,y,sw,cx,cy,pousse:etat.mode==='kinect'?poussee(p[i].x,p[i].y,ref):0,leve:y<coude[1]-sw*.1})}
    }
  }else if(etat.mode==='doigt'){
    for(const [k,p] of pointeurs)vues.push({id:'p'+k,corps:'p',x:p.x,y:p.y,sw:Math.min(etat.W,etat.H)*.13,cx:etat.W/2,cy:etat.H*.45,appui:!!p.appui,pousse:p.appui?20:0,leve:!!p.appui});
  }
  // lissage et vitesse
  const l=[];
  for(const h of vues){const o=suivis.get(h.id);if(!o){h.vx=h.vy=0;h.sx=h.x;h.sy=h.y;h.age=0}else{const a=etat.mode==='doigt'?1:.6;h.sx=o.sx+(h.x-o.sx)*a;h.sy=o.sy+(h.y-o.sy)*a;const d=Math.max(dt,1/120);h.vx=o.vx+((h.sx-o.sx)/d-o.vx)*.5;h.vy=o.vy+((h.sy-o.sy)/d-o.vy)*.5;h.age=o.age+dt;h.memo=o.memo}h.vu=n;h.memo??={};suivis.set(h.id,h);l.push(h)}
  for(const [k,o] of suivis)if(n-o.vu>600)suivis.delete(k);
  return l.map(h=>({...h,x:h.sx,y:h.sy}));
}
export const memo=id=>suivis.get(id)?.memo;

/* La personne, en poussière d'étoiles */
const PT=Array.from({length:2200},(_,i)=>({a:(i*.61803)%1,b:(i*.7548)%1,s:.6+((i*.37)%1)}));
export function silhouette(c,couleur='#ffd98a',force=.5,t=0){
  if(etat.mode!=='kinect'&&etat.mode!=='camera')return;const mq=prof.masque;if(!mq)return;c.fillStyle=couleur;
  for(const q of PT){const x=q.a*320|0,y=q.b*240|0;if(!mq[y*320+x])continue;const [X,Y,s]=versEcran(x,y);c.globalAlpha=force*(.35+.65*Math.abs(Math.sin(t*2+q.s*9)));c.fillRect(X,Y,q.s*s*.9,q.s*s*.9)}
  c.globalAlpha=1;for(const q of PT)if(Math.random()<.02){q.a=Math.random();q.b=Math.random()}
}
export const tropPres=()=>!!prof.tropPres;

/* Une ligne de texte douce, en bas */
export function mot(el,t){if(el.textContent===t)return;el.textContent=t;el.classList.toggle('vu',!!t)}
