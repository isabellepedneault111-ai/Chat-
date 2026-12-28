// 🌀 Le rendu psychédélique : l'écran Telidon (ses formes, ses mots, ton image en miroir) passe dans la carte
// graphique, qui le replie, le réinjecte dans lui-même et le fait tourner. Quatre effets :
// · Tunnel infini : chaque image retombe dans la précédente, un peu plus petite et tournée → des tunnels de traînées.
// · Fractale : l'image est pliée sur elle-même plusieurs fois, puis en mandala (6 branches).
// · Spirale sans fin : coordonnées log-polaires, l'image se répète en elle-même à l'infini (effet Droste).
// · Liquide : l'image ondule, les couleurs se séparent (aberration chromatique), avec un écho.
// La basse et le volume pilotent tout ; « Tout seul » change d'effet toutes les 16 basses fortes ou 20 secondes.
const VS = 'attribute vec2 a;varying vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;
uniform sampler2D src,fb;uniform vec2 res;uniform float t,bass,lvl,mode,hue;varying vec2 uv;
vec3 teinte(vec3 c,float a){const vec3 k=vec3(.57735);float ca=cos(a);return c*ca+cross(k,c)*sin(a)+k*dot(k,c)*(1.-ca);}
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
vec3 S(vec2 q){return texture2D(src,vec2(q.x,1.-q.y)).rgb;}
void main(){
  float ar=res.x/res.y;vec2 p=uv-.5;p.x*=ar;vec3 col;
  if(mode<.5){
    vec2 q=rot(p*(.93-.06*bass),.02+.03*lvl+.025*sin(t*.3));q.x/=ar;
    vec3 prev=texture2D(fb,q+.5).rgb;vec3 s=S(uv);float lum=max(s.r,max(s.g,s.b));
    col=mix(clamp(teinte(max(prev*.9-.02,0.),.04+hue),0.,1.),s,(.2+.35*bass)*smoothstep(.1,.6,lum));col*=.45+.55*smoothstep(0.,.5,length(p));
  }else if(mode<1.5){
    vec2 q=p*(1.2-.25*bass);float a=t*.07;
    for(int i=0;i<5;i++){q=abs(rot(q,a+float(i)*.4))-vec2(.16+.06*bass,.11);q*=1.18;}
    float n=6.;float an=atan(q.y,q.x);float r=length(q);an=mod(an,6.2831/n);an=abs(an-3.1416/n);q=vec2(cos(an),sin(an))*r;
    col=teinte(S(fract(q*.45+.5)),t*.25+hue+r);col=mix(col,texture2D(fb,uv).rgb*.92,.3);
  }else if(mode<2.5){
    float r=length(p)+1e-4,an=atan(p.y,p.x),k=.6931;
    float lr=log(r)-t*(.18+.5*bass);float sp=lr+an/6.2831*k;float z=fract(sp/k);
    vec2 q=vec2(cos(an+t*.1),sin(an+t*.1))*exp(z*k)*.24;q.x/=ar;
    col=teinte(S(q+.5),log(r)*.8+hue+t*.1);col*=.55+.6*smoothstep(0.,.35,r);
  }else{
    vec2 q=uv+.025*(1.+2.5*bass)*vec2(sin(uv.y*13.+t*1.3)+sin(uv.y*31.-t*.7)*.4,cos(uv.x*11.-t*1.1));
    float ca=.006+.025*bass;col=vec3(S(q+vec2(ca,0.)).r,S(q).g,S(q-vec2(ca,0.)).b);
    col=mix(col,teinte(max(texture2D(fb,mix(uv,q,.6)).rgb*.9-.01,0.),.06+hue),.42);
  }
  gl_FragColor=vec4(col,1.);
}`;
const BLIT = 'precision mediump float;uniform sampler2D tx;varying vec2 uv;void main(){gl_FragColor=texture2D(tx,uv);}';
export const EFFETS = { auto: 'Tout seul (change avec la musique)', tunnel: 'Tunnel infini', fractale: 'Fractale (mandala)', spirale: 'Spirale sans fin', liquide: 'Liquide' };
const NUM = { tunnel: 0, fractale: 1, spirale: 2, liquide: 3 };

export function creerTrip(source, { L = 960, H = 720 } = {}) {
  const cv = document.createElement('canvas'); cv.width = L; cv.height = H; cv.className = 'tl-trip';
  const gl = cv.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) return null;
  const prog = (fs) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(([t, s]) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh); }); gl.linkProgram(p); return p; };
  const pMain = prog(FS), pBlit = prog(BLIT);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const tex = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); return t; };
  const tSrc = tex();
  const fbs = [0, 1].map(() => { const t = tex(L, H); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; });
  const dessiner = (p) => { gl.useProgram(p); const loc = gl.getAttribLocation(p, 'a'); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  const U = (n) => gl.getUniformLocation(pMain, n);
  let k = 0, mode = 0, auto = true, rotVu = 0, depuis = performance.now(), hue = 0;
  const etat = { canvas: cv, effet: 'auto', nom: EFFETS.tunnel };
  etat.choisir = (e) => { etat.effet = e; auto = e === 'auto'; if (!auto) mode = NUM[e] ?? 0; depuis = performance.now(); etat.nom = auto ? `${EFFETS.auto} · ${Object.keys(NUM).map((x) => EFFETS[x])[mode]}` : EFFETS[e]; };
  etat.suivant = () => { mode = (mode + 1) % 4; depuis = performance.now(); etat.nom = `${auto ? `${EFFETS.auto} · ` : ''}${Object.keys(NUM).map((x) => EFFETS[x])[mode]}`; };
  etat.image = ({ bass = 0, lvl = 0, rot = 0 }, now) => {
    if (auto && (rot - rotVu >= 16 || now - depuis > 20000)) { rotVu = rot; etat.suivant(); }
    hue += 0.002 + lvl * 0.02;
    gl.bindTexture(gl.TEXTURE_2D, tSrc); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    const a = fbs[k], b = fbs[1 - k];
    gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.viewport(0, 0, L, H); gl.useProgram(pMain);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tSrc); gl.uniform1i(U('src'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.t); gl.uniform1i(U('fb'), 1);
    gl.uniform2f(U('res'), L, H); gl.uniform1f(U('t'), now / 1000); gl.uniform1f(U('bass'), bass); gl.uniform1f(U('lvl'), lvl); gl.uniform1f(U('mode'), mode); gl.uniform1f(U('hue'), hue % 6.2831);
    dessiner(pMain);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, L, H); gl.useProgram(pBlit); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform1i(gl.getUniformLocation(pBlit, 'tx'), 0); dessiner(pBlit);
    k = 1 - k;
  };
  etat.choisir('auto');
  return etat;
}
