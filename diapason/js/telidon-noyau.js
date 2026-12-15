// Le noyau de l'écran Telidon : la palette de 16 couleurs et le tracé des primitives PDI (point, ligne, rectangle,
// polygone, arc, cercle, trait libre) en pixels, comme le décodeur d'un terminal vidéotex canadien de 1981.
// Les coordonnées sont normalisées (x de 0 à 1, y de 0 à 0,75, origine en bas à gauche), donc le dessin ne dépend pas de la résolution.
const PAL0=[[0,0,0],[7,7,7],[4,4,4],[2,2,2],[7,0,0],[7,3,0],[7,7,0],[3,7,0],[0,5,1],[0,7,7],[2,4,7],[0,0,7],[0,0,3],[3,0,5],[4,2,0],[7,6,4]];
const PALN=['Noir','Blanc','Gris','Gris foncé','Rouge','Orange','Jaune','Lime','Vert','Cyan','Bleu ciel','Bleu','Marine','Violet','Brun','Sable'];
const LTEX=[[1],[1,0],[1,1,1,0,0],[1,1,1,1,0,0,1,0,0]];
const LTEXN=['Continu','Pointillé','Tirets','Point-tiret'];
const PATN=['Plein','Hachures |','Hachures —','Quadrillé','Damier'];
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const fpx=(p,W,H)=>[p[0]*W,H-p[1]/0.75*H];
const ipx=(p,W,H)=>[clamp(Math.floor(p[0]*W),0,W-1),clamp(H-1-Math.floor(p[1]/0.75*H),0,H-1)];
function bres(x0,y0,x1,y1,out){let dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1,e=dx+dy;for(;;){out.push(x0,y0);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}return out}
function pathPx(pts,W,H,close){const o=[];const q=pts.map(p=>[clamp(Math.round(p[0]),0,W-1),clamp(Math.round(p[1]),0,H-1)]);if(close&&q.length>1)q.push(q[0]);if(q.length===1)return[q[0][0],q[0][1]];for(let i=1;i<q.length;i++){const s=bres(q[i-1][0],q[i-1][1],q[i][0],q[i][1],[]);if(i>1)s.splice(0,2);o.push(...s)}return o}
function polyFill(pts,W,H){const o=[];if(pts.length<3)return o;let ymin=Infinity,ymax=-Infinity;for(const p of pts){ymin=Math.min(ymin,p[1]);ymax=Math.max(ymax,p[1])}const y0=clamp(Math.floor(ymin),0,H-1),y1=clamp(Math.ceil(ymax),0,H-1);for(let y=y0;y<=y1;y++){const yc=y+0.5,xs=[];for(let i=0,n=pts.length;i<n;i++){const a=pts[i],b=pts[(i+1)%n];if((a[1]<=yc&&b[1]>yc)||(b[1]<=yc&&a[1]>yc))xs.push(a[0]+(yc-a[1])/(b[1]-a[1])*(b[0]-a[0]))}xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2){const xa=clamp(Math.ceil(xs[k]-0.5),0,W-1),xb=clamp(Math.floor(xs[k+1]-0.5),0,W-1);for(let x=xa;x<=xb;x++)o.push(x,y)}}return o}
function arcPts(a,m,b,full){// points flottants en pixels
 let cx,cy,r;if(full){cx=(a[0]+m[0])/2;cy=(a[1]+m[1])/2;r=Math.hypot(m[0]-a[0],m[1]-a[1])/2;const st=Math.max(16,Math.ceil(2*Math.PI*r/0.7)),o=[];for(let i=0;i<=st;i++){const t=i/st*2*Math.PI;o.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}return o}
 const d=2*(a[0]*(m[1]-b[1])+m[0]*(b[1]-a[1])+b[0]*(a[1]-m[1]));if(Math.abs(d)<1e-6)return[a,b];
 const A=a[0]**2+a[1]**2,M=m[0]**2+m[1]**2,B=b[0]**2+b[1]**2;cx=(A*(m[1]-b[1])+M*(b[1]-a[1])+B*(a[1]-m[1]))/d;cy=(A*(b[0]-m[0])+M*(a[0]-b[0])+B*(m[0]-a[0]))/d;r=Math.hypot(a[0]-cx,a[1]-cy);
 const ang=p=>Math.atan2(p[1]-cy,p[0]-cx),T=2*Math.PI,n=v=>((v%T)+T)%T;const ta=ang(a),sw=n(ang(b)-ta),sm=n(ang(m)-ta);const tot=sm<=sw?sw:-(T-sw);
 const st=Math.max(8,Math.ceil(Math.abs(tot)*r/0.7)),o=[];for(let i=0;i<=st;i++){const t=ta+tot*i/st;o.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}return o}
function patOk(pat,x,y,W){if(!pat)return true;const s=Math.max(1,Math.round(W/256)),X=Math.floor(x/s),Y=Math.floor(y/s);return pat===1?X%4===0:pat===2?Y%4===0:pat===3?(X%4===0||Y%4===0):(X+Y)%2===0}
function texture(px,tex){if(!tex)return px;const m=LTEX[tex],o=[];for(let i=0,k=0;i<px.length;i+=2,k++)if(m[k%m.length])o.push(px[i],px[i+1]);return o}
function pattern(px,pat,W){if(!pat)return px;const o=[];for(let i=0;i<px.length;i+=2)if(patOk(pat,px[i],px[i+1],W))o.push(px[i],px[i+1]);return o}
// Retourne une liste ordonnée [x,y,x,y...] des pixels d'une commande
function raster(c,W,H,textFn){const P=(c.p||[]).map(p=>fpx(p,W,H));
 switch(c.t){
 case'clear':{const o=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)o.push(x,y);return o}
 case'point':{const q=ipx(c.p[0],W,H),s=Math.max(1,Math.round(W/256)),o=[];for(let j=0;j<s;j++)for(let i=0;i<s;i++)if(q[0]+i<W&&q[1]+j<H)o.push(q[0]+i,q[1]+j);return o}
 case'line':return texture(pathPx(P,W,H,false),c.tex);
 case'incr':return c.fill?pattern(polyFill(P,W,H),c.pat,W):texture(pathPx(P,W,H,false),c.tex);
 case'rect':{const[a,b]=P;const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),y0=Math.min(a[1],b[1]),y1=Math.max(a[1],b[1]);const R=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];return c.fill?pattern(polyFill(R,W,H),c.pat,W):texture(pathPx(R,W,H,true),c.tex)}
 case'poly':return c.fill?pattern(polyFill(P,W,H),c.pat,W):texture(pathPx(P,W,H,true),c.tex);
 case'arc':case'circle':{const pts=c.t==='circle'?arcPts(P[0],P[1],null,true):arcPts(P[0],P[1],P[2],false);return c.fill?pattern(polyFill(pts,W,H),c.pat,W):texture(pathPx(pts,W,H,false),c.tex)}
 case'text':{if(!textFn)return[];const q=ipx(c.p[0],W,H),g=textFn(c.s,c.cols||40,W,H),o=[];for(let i=0;i<g.length;i+=2){const x=q[0]+g[i],y=q[1]-g[i+1];if(x>=0&&x<W&&y>=0&&y<H)o.push(x,y)}return o}
 }return[]}
// ---------- Encodage NAPLPS (sous-ensemble, DOMAIN par défaut : opérandes de 3 octets) ----------
export { PAL0, PALN, raster };
