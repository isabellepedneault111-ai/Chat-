// L'image de « Mon corps ». Chaque geste s'y voit comme il s'entend :
//   l'espace qui s'ouvre : une nef d'arches se déploie autour du corps ;  le chœur : le corps se multiplie, une silhouette par voix ;
//   le temps suspendu : une empreinte de glace reste là, la poussière cesse de tomber ;  le géant grandit ;  sous l'eau, tout ondule.
import { rythme } from './rythme.js';

const VS = 'attribute vec2 a;varying vec2 q;void main(){q=a;gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;varying vec2 q;uniform sampler2D corps,glace;uniform vec2 res;uniform vec4 md,mg;uniform vec3 cd,cg,cb;
uniform float t,ts,esp,cho,gel,gea,eau,niv,bas,vu,mir,mirg,gla;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 lire(sampler2D s,vec2 u,float m){vec2 b=smoothstep(vec2(-.015),vec2(.015),u)*smoothstep(vec2(-.015),vec2(.015),1.-u);if(m>.5)u.x=1.-u.x;return texture2D(s,u).ra*b.x*mix(b.y,1.,step(.5,u.y));}
vec3 lignes(float h,float v,float f){float k=h*f-v,w=fwidth(k)+.02;return vec3(smoothstep(.5-w*1.4,.5,abs(fract(k)-.5)+.0)*(1.-smoothstep(.6,1.2,w)));}
void main(){
  float ar=res.x/res.y;vec2 p=vec2(q.x*ar,q.y);
  if(eau>.001)p+=eau*vec2(sin(p.y*7.+t*2.1)*.035+sin(p.y*17.-t*3.)*.008,cos(p.x*6.+t*1.6)*.022);
  vec2 u=vec2(p.x*.4098+.5,.4535-p.y*.5465);                 // le champ de la caméra (4:3), posé au bas de l'écran : le haut reste libre pour les mots
  float g=1.+gea*.13;vec2 c=vec2(.5,1.);vec2 uc=(u-c)/g+c;
  // la nef : des arches qui s'éloignent, éclairées du fond
  vec2 o=p-vec2(0.,-.08);float d=o.y>0.?length(o):abs(o.x);float l=log(max(d,.004));
  float z=l*2.6-ts*.16,w=fwidth(z);float trait=smoothstep(.5-.05-w,.5,abs(fract(z)-.5))*(1.-smoothstep(.5,1.,w));
  float port=mix(.05,3.2,esp*esp);float ouvre=smoothstep(port,port*.35,d)*smoothstep(.0,.12,esp);
  float fond=exp(-d*2.2);vec3 nuit=mix(vec3(.026,.022,.045),vec3(.05,.03,.075),esp);
  vec3 col=nuit*(1.1-.35*length(p)/ar);
  float an=atan(o.x,max(o.y,-.2)+.35);float rais=pow(.5+.5*sin(an*9.+sin(ts*.13)*2.),3.);
  col+=ouvre*(cb*(trait*(.16+.55*exp(-abs(l+.35)*1.1)+.3*niv)+fond*(.42+.5*niv)+rais*.10*exp(-d*.9)));
  // la poussière : elle tombe tant que le temps passe
  for(int i=0;i<2;i++){float f=float(i);vec2 e=p*(7.+f*6.)+vec2(sin(ts*.2+f)*.6,ts*(.35+.2*f));vec2 id=floor(e);float r=h21(id+f*17.);vec2 v=fract(e)-.5-.32*vec2(sin(r*40.+ts*.6),cos(r*70.+ts*.5));
    float s=smoothstep(.055,.0,length(v))*step(.72,r);col+=s*mix(vec3(1.,.78,.52),vec3(.72,.92,1.),gel)*(.18+.5*r*niv+.35*esp);}
  // le chœur : une silhouette par voix, derrière
  if(cho>.004){for(int i=0;i<4;i++){float f=float(i),s=mod(f,2.)<.5?1.:-1.,r=floor(f*.5)+1.;float e=smoothstep(f*.13,f*.13+.4,cho);
    float ech=1.-.075*r;vec2 b=(uc-c)/ech+c;b.x-=s*r*(.155*e)*(1.+.03*sin(t*.9+f));b.y+=.012*sin(t*1.7+f*2.1)*niv;
    vec2 m=lire(corps,b,mir);float bord=smoothstep(.12,.5,m.x)*(1.-smoothstep(.55,.98,m.x));float in_=smoothstep(.4,.6,m.x);
    vec3 te=i==0?vec3(1.,.43,.66):i==1?vec3(.66,.46,1.):i==2?vec3(1.,.62,.36):vec3(.36,.70,1.);
    float a=e*vu*(.95-.22*r);col=mix(col,te*(.13+.20*m.y),in_*a*.82);col+=te*a*(bord*(.75+.8*niv)+lignes(m.y,t*.25+f*.3,7.)*in_*(.16+.3*niv)+m.y*(1.-in_)*.16);}}
  // l'empreinte de glace
  if(gla>.004){vec2 m=lire(glace,uc,mirg);float in_=smoothstep(.42,.58,m.x),bord=smoothstep(.10,.5,m.x)*(1.-smoothstep(.5,.92,m.x));vec3 ic=vec3(.62,.88,1.);
    float fa=lignes(m.y+.05*sin(uc.x*60.+uc.y*37.),0.,11.).x;col=mix(col,ic*.12,in_*gla*.6);col+=ic*gla*(bord*1.25+fa*in_*.5+m.y*(1.-in_)*.45);}
  // le corps, fait de lumière et de son
  vec2 m=lire(corps,uc,mir);float in_=smoothstep(.40,.58,m.x),bord=smoothstep(.10,.5,m.x)*(1.-smoothstep(.55,1.,m.x));
  vec3 chaud=mix(vec3(1.,.30,.20),vec3(1.,.66,.36),clamp(m.y*1.05+.25*sin(t*.4+u.y*4.),0.,1.));chaud=mix(chaud,vec3(.35,.85,.78),eau*.75);
  col+=vu*chaud*m.y*(1.-in_)*(.38+1.1*niv);
  col+=vu*chaud*lignes(m.y,t*.35,6.)*(1.-in_)*m.y*(.10+1.2*niv);
  vec3 dedans=chaud*(.12+.26*m.y+.24*bas)+chaud*lignes(m.y,t*.45,9.)*(.28+.9*niv);
  col=mix(col,dedans,in_*vu);col+=vu*mix(chaud,vec3(1.,.93,.82),.6)*bord*(.8+.7*niv);
  // les mains : un anneau qui se remplit à mesure que le geste agit
  for(int i=0;i<2;i++){vec4 a=i==0?md:mg;vec3 te=i==0?cd:cg;if(a.w<.01)continue;a.xy=(a.xy-c)*g+c;vec2 e=p-vec2((a.x-.5)/.4098,(.4535-a.y)/.5465);float r=length(e),rr=.085+.018*niv*a.z;
    float an2=atan(e.x,e.y)/6.28318;an2=an2<0.?an2+1.:an2;float px=2./res.y;
    float an1=smoothstep(.010+px,.004,abs(r-rr));float pl=step(an2,a.z)*step(.004,a.z);
    col+=a.w*(vec3(1.)*an1*.20+te*an1*pl*1.5+te*exp(-r*r*90.)*(.10+1.15*a.z));}
  if(gel>.001){float gr=dot(col,vec3(.3,.59,.11));col=mix(col,mix(vec3(gr),col,.55)*vec3(.80,.98,1.16)+vec3(.008,.02,.035),gel*.75);}
  if(eau>.001)col=mix(col,col*vec3(.45,1.,1.05)+vec3(0.,.035,.05),eau*.8);
  col*=1.-.32*pow(length(q*vec2(.72,.8)),3.);col=1.-exp(-col*1.35);col+=(h21(gl_FragCoord.xy+fract(t))-.5)/200.;
  gl_FragColor=vec4(col,1.);}`;

const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

export function scene(cv) {
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  gl.getExtension('OES_standard_derivatives');
  const prog = gl.createProgram();
  for (const [ty, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, `#extension GL_OES_standard_derivatives : enable\n${FS}`]]) { const o = gl.createShader(ty); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(prog, o); }
  gl.linkProgram(prog); gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a'); const la = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
  const U = new Proxy({}, { get: (o, k) => (o[k] ??= gl.getUniformLocation(prog, k)) }), W = 160, H = 120;
  const texture = (n) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, x); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, W, H, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, new Uint8Array(W * H * 2)); return x; };
  texture(0); texture(1); gl.uniform1i(U.corps, 0); gl.uniform1i(U.glace, 1);
  const mettre = (n, o) => { gl.activeTexture(gl.TEXTURE0 + n); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, o); };
  // Entre deux images de la caméra (30 par seconde), la silhouette glisse de l'une à l'autre : l'écran, lui, en montre 60.
  const but = new Float32Array(W * H * 2), vif = new Float32Array(W * H * 2), oct = new Uint8Array(W * H * 2); let bouge = 0, mir = 1, mirg = 1;
  let ts = 0, avant = performance.now(), gelAv = 0; const e = { espace: 0, choeur: 0, temps: 0, geant: 0, eau: 0, vu: 0, niv: 0, bas: 0, glace: 0 }; const mains = { d: [0.8, 0.5, 0, 0], g: [0.2, 0.5, 0, 0] };
  let q = 1; const taille = () => { const r = Math.min(devicePixelRatio || 1, 2) * q, w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r); if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; } };
  const ryt = rythme((x) => { q = x; }, 0.8, 0.35); q = ryt.q;
  return {
    corps(m, miroir) { for (let i = 0; i < m.length; i++) but[i] = m[i]; bouge = 1; mir = miroir ? 1 : 0; },
    // etat : { v: effets 0..1, vu, mains, forces: {d,g}, couleurs: {d,g,bras}, niveau, basses }
    peindre(s) {
      const n = performance.now(), ms = n - avant, dt = Math.min(0.1, ms / 1000); avant = n; ryt.image(ms); const k = (r) => 1 - Math.exp(-dt * r);
      if (bouge > 0) { const a = k(26); for (let i = 0; i < but.length; i++) { vif[i] += (but[i] - vif[i]) * a; oct[i] = vif[i]; } mettre(0, oct); bouge -= dt; }
      if (s.v.temps > 0.5 && gelAv <= 0.5) { mettre(1, oct); mirg = mir; } gelAv = s.v.temps;
      for (const x of ['espace', 'choeur', 'temps', 'geant', 'eau']) e[x] += ((s.v[x] || 0) - e[x]) * k(x === 'temps' ? 16 : 10);
      e.vu += ((s.vu ? 1 : 0) - e.vu) * k(5); e.niv += (s.niveau - e.niv) * k(s.niveau > e.niv ? 40 : 9); e.bas += (s.basses - e.bas) * k(12); e.glace += ((s.v.temps > 0.5 ? 1 : 0) - e.glace) * k(s.v.temps > 0.5 ? 30 : 3.2);
      ts += dt * (1 - Math.min(1, e.temps * 1.02)) * (0.8 + e.espace * 0.7);
      for (const c of ['d', 'g']) { const a = mains[c], m = s.mains?.[c]; if (m) { if (a[3] < 0.02) { a[0] = m[0]; a[1] = m[1]; } a[0] += (m[0] - a[0]) * k(28); a[1] += (m[1] - a[1]) * k(28); } a[2] += ((s.forces[c] || 0) - a[2]) * k(18); a[3] += ((m ? 1 : 0) - a[3]) * k(9); }
      taille(); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.res, cv.width, cv.height);
      for (const [x, v] of [['t', (n / 1000) % 1000], ['ts', ts], ['esp', e.espace], ['cho', e.choeur], ['gel', e.temps], ['gea', e.geant], ['eau', e.eau], ['niv', e.niv], ['bas', e.bas], ['vu', e.vu], ['mir', mir], ['mirg', mirg], ['gla', e.glace]]) gl.uniform1f(U[x], v);
      gl.uniform4fv(U.md, mains.d); gl.uniform4fv(U.mg, mains.g); gl.uniform3fv(U.cd, rvb(s.couleurs.d)); gl.uniform3fv(U.cg, rvb(s.couleurs.g)); gl.uniform3fv(U.cb, rvb(s.couleurs.bras));
      gl.drawArrays(gl.TRIANGLES, 0, 3); return mains;
    },
    get ips() { return ryt.ips; },
    fin() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
