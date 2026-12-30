/* Le squelette tiré de la silhouette seule : tête, épaules, coudes, poignets et hanches, sans aucune image de la personne.
   Rend 33 points, dans l'ordre de MediaPipe, dans le repère de la profondeur (320 x 240). Les jambes cachées par un meuble sont devinées. */
const B=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),GW=160,GH=120,N=GW*GH,D=new Float32Array(N),moi=new Uint8Array(N),memoire=new Map();
export const oublier=()=>memoire.clear();
export function esquisse(c,masque,zones,dt){
  const LW=80,x0=B(c.g*2-2,1,GW-2)|0,x1=B(c.d*2+3,1,GW-2)|0,y0=B(c.haut*2-2,1,GH-2)|0;moi.fill(0);D.fill(0);let yb=0;
  for(const q of c.cells){const x=q%LW*2,y=(q/LW|0)*2;for(let j=0;j<2;j++)for(let i=0;i<2;i++){const k=((y+j)*2)*320+(x+i)*2;if(masque[k]+masque[k+1]+masque[k+320]+masque[k+321]>1){moi[(y+j)*GW+x+i]=1;yb=Math.max(yb,y+j)}}}
  // petits trous de mesure rebouchés, puis distance au bord : le tronc est la partie la plus épaisse
  const y1=Math.min(GH-2,yb+1);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const k=y*GW+x;if(!moi[k]&&moi[k-1]+moi[k+1]+moi[k-GW]+moi[k+GW]>=3)moi[k]=1}
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const k=y*GW+x;if(moi[k])D[k]=Math.min(D[k-1]+1,D[k-GW]+1,D[k-GW-1]+1.41,D[k-GW+1]+1.41)}
  let m=0;for(let y=y1;y>=y0;y--)for(let x=x1;x>=x0;x--){const k=y*GW+x;if(moi[k]){const bas=y>=yb-1?99:0;D[k]=Math.min(D[k],Math.max(bas,D[k+GW]+1),D[k+1]+1,Math.max(bas,D[k+GW+1]+1.41),Math.max(bas,D[k+GW-1]+1.41));m=Math.max(m,D[k])}}
  if(m<2)return null;let a=memoire.get(c.id);
  // première rangée épaisse : la tête d'un enfant, sinon les épaules. Elle donne l'axe du corps.
  let haut0=y0;for(let y=y0,q=0;y<=y1&&q<=m*.6;y++){haut0=y;for(let x=x0;x<=x1;x++)q=Math.max(q,D[y*GW+x])}
  if(!a){a={r:m,t:0};memoire.set(c.id,a)}a.r+=(m-a.r)*(1-Math.exp(-dt/(a.t<1?.25:1.6)));a.t+=dt;const r=a.r;
  const milieu=(u,v)=>{let q=0,n=0;for(let y=Math.max(y0,u|0);y<=Math.min(y1,v);y++)for(let x=x0;x<=x1;x++)if(D[y*GW+x]>m*.62){q+=x;n++}return n?q/n:(x0+x1)/2};let tx=milieu(haut0,haut0+2.6*r);
  // la tête : on remonte l'axe du corps depuis les épaules jusqu'au premier vide, puis on prend la première boule en partant du haut.
  // Des mains jointes plus haut sont séparées par ce vide; un bras levé à côté reste hors de l'axe.
  let ax=tx,som=haut0;const rang=(y,l)=>{let q=0,n=0,d=0;for(let x=Math.max(x0,Math.ceil(ax-l));x<=Math.min(x1,ax+l);x++){const k=D[y*GW+x];if(k>0){q+=x*k;n+=k;d=Math.max(d,k)}}return [n?q/n:ax,d]},voie=[];
  for(let y=haut0,vide=0;y>=y0;y--){const [x,d]=rang(y,.6*r);if(d<=0){if(++vide>1)break;continue}vide=0;som=y;ax+=B(x-ax,-.4,.4);ax=B(ax,tx-.8*r,tx+.8*r);voie[y]=ax}
  let H,haute=0,hy0=som,pal=0;for(let y=som;y<=Math.min(y1,som+1.5*r);y++){ax=voie[y]??tx;const d=rang(y,.6*r)[1];if(d>haute*1.02){haute=d;hy0=y;pal=0}else if(haute>r*.24&&(++pal>2||d<haute*.8))break}
  for(let y=som;y<=hy0;y++){ax=voie[y]??tx;const [x,d]=rang(y,.6*r);if(d>=haute*.93){hy0=y;H=[x,y,haute];break}}
  H??=[tx,som+r*.7,r*.6];
  tx=milieu(H[1]+1.5*r,H[1]+3.6*r);
  let ux=tx-H[0],uy=2.8*r,l=Math.hypot(ux,uy);ux/=l;uy/=l;l=2.8*r;const S=[H[0]+ux*l*.52,H[1]+uy*l*.52],F=[H[0]+ux*l*1.5,H[1]+uy*l*1.5],hr=Math.max(H[2],r*.55),axe=y=>H[0]+ux/Math.max(.5,uy)*(y-H[1]);
  // les bras : ce qui dépasse du tronc et de la tête, au-dessus des hanches
  const cote=[{s:-1,l:[],ext:0},{s:1,l:[],ext:0}],yF=Math.min(y1,F[1]+.35*r);for(let y=y0;y<=yF;y++)for(let x=x0;x<=x1;x++){if(!moi[y*GW+x])continue;const dx=x-axe(Math.max(y,H[1])),dl=Math.abs(dx),dt=Math.hypot(x-H[0],y-H[1]);
    const libre=y>S[1]?dl>1.5*r:y>H[1]?dl>1.0*r+.5*r*(y-H[1])/Math.max(1,S[1]-H[1])&&dt>hr*1.35:dt>hr*1.45;if(!libre)continue;const z=cote[dx<0?0:1];z.l.push([x,y]);if(y>H[1]-1.2*hr)z.ext=Math.max(z.ext,dl)}
  const bout=z=>{const e=[S[0]+z.s*1.05*r,S[1]];let f=0;for(const p of z.l){p[2]=Math.hypot(p[0]-e[0],p[1]-e[1])+Math.max(0,S[1]-p[1])*.15;f=Math.max(f,p[2])}z.e=e;if(z.l.length<r*r*.35||f<1.05*r)return null;let x=0,y=0,n=0;for(const p of z.l)if(p[2]>f-.55*r){x+=p[0];y+=p[1];n++}return [x/n,y/n]};
  for(const z of cote)z.w=bout(z);let [g,d]=cote;const haut=H[1]-hr*1.15;
  // deux bras droits au ciel : un vide net entre les deux, au-dessus de la tête
  const separes=()=>{let gx=-1,dx=999,a=0,b=0;for(const p of g.l)if(p[1]<haut){gx=Math.max(gx,p[0]);a++}for(const p of d.l)if(p[1]<haut){dx=Math.min(dx,p[0]);b++}return dx-gx>.3*r&&Math.min(a,b)>.3*Math.max(a,b)};
  // deux mains voisines au-dessus de la tête : une porte si les coudes s'écartent des deux côtés, sinon un seul bras levé
  const plusHaut=z=>z.l.reduce((m,p)=>Math.min(m,p[1]),999);
  if(g.w&&d.w&&plusHaut(g)<haut&&plusHaut(d)<haut&&Math.abs(g.w[0]-d.w[0])<1.7*r){if(Math.min(g.ext,d.ext)>1.12*Math.max(r,hr)){const t=z=>{let x=0,n=0,y=plusHaut(z);for(const p of z.l)if(p[1]<y+.8*r){x+=p[0];n++}return [x/n,y+.4*r]};g.w=t(g);d.w=t(d)}else if(!separes()){const [u,v]=g.l.length>=d.l.length?[g,d]:[d,g];u.l.push(...v.l);v.l=[];v.w=null;u.w=bout(u)}}
  else for(const [u,v] of [[g,d],[d,g]])if(u.w&&v.w&&v.w[1]<haut&&u.w[1]<haut&&u.l.length<v.l.length*.22)u.w=null;
  const os=[];for(const z of cote){let w=z.w,co;const e=z.e,vu=!!w;if(!w)w=[S[0]+z.s*1.3*r,F[1]-.1*r];
    co=[(e[0]+w[0])/2+(vu?0:z.s*.12*r),(e[1]+w[1])/2];if(vu){let far=.45*r;const vx=w[0]-e[0],vy=w[1]-e[1],L=Math.hypot(vx,vy)||1;for(const p of z.l){const u=((p[0]-e[0])*vx+(p[1]-e[1])*vy)/L/L,h=Math.abs((p[0]-e[0])*vy-(p[1]-e[1])*vx)/L;if(u>.05&&u<.95&&h>far&&(p[0]-e[0]-u*vx)*z.s>-.2*r){far=h;co=[p[0],p[1]]}}}
    os.push({e,co,w})}
  // les pieds : vus, ou devinés sous le meuble; accroupi, ils restent au plancher
  const visibles=yb-F[1]>2.1*r,plancher=visibles?yb:F[1]+5*r;a.sol=a.sol===undefined||plancher>a.sol||visibles?plancher:a.sol+(plancher-a.sol)*(1-Math.exp(-dt/(a.sol-plancher>2.2*r?4:.12)));
  const pieds=[-1,1].map(s=>{let x=0,n=0;if(visibles)for(let y=Math.max(y0,yb-r|0);y<=yb;y++)for(let i=x0;i<=x1;i++)if(moi[y*GW+i]&&(i-F[0])*s>0){x+=i;n++}return [n?x/n:F[0]+s*.75*r,a.sol-.3*r]}),hx=[F[0]-.7*r,F[0]+.7*r];
  const P=Array(33),met=(i,x,y,v=.9)=>{P[i]={x:x*2+1,y:y*2+1,v}};met(0,H[0],H[1]);for(let i=1;i<11;i++)met(i,H[0]+(i%2?-1:1)*hr*.4*(i>6&&i<9?2:1)*(i<9?-1:1),H[1]-(i<7?hr*.2:0)+(i>8?hr*.35:0));
  [[1,0],[0,1]].forEach(([q,o])=>{const {e,co,w}=os[q],L=Math.hypot(w[0]-co[0],w[1]-co[1])||1,fx=(w[0]-co[0])/L*.4*r,fy=(w[1]-co[1])/L*.4*r;met(11+o,...e);met(13+o,...co);met(15+o,...w);for(const k of [17,19,21])met(k+o,w[0]+fx,w[1]+fy);met(23+o,hx[q],F[1]);met(25+o,(hx[q]+pieds[q][0])/2,(F[1]+pieds[q][1])/2);met(27+o,...pieds[q],.7);met(29+o,pieds[q][0],pieds[q][1]+.15*r,.7);met(31+o,pieds[q][0]+(q?1:-1)*.3*r,pieds[q][1]+.25*r,.7)});
  // lissage : les gestes vifs passent, le tremblement non
  if(a.P)for(let i=0;i<33;i++){const p=P[i],o=a.P[i],e=Math.hypot(p.x-o.x,p.y-o.y)/(r*2),k=1-Math.pow(1-B(.3+e*.7,.3,.92),B(dt*20,.4,3));p.x=o.x+(p.x-o.x)*k;p.y=o.y+(p.y-o.y)*k}
  a.P=P;a.vu=performance.now();if(memoire.size>12)for(const [k,q] of memoire)if(a.vu-q.vu>5000)memoire.delete(k);
  P.r=r*2;P.jambes=visibles;P.bas=yb*2;return P}
