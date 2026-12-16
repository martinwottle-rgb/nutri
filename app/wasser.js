// Ruhiges Wasser über einem Foto, WebGL 1, eigener Shader. Tippen macht Ringe.
// Hält an, sobald es nicht sichtbar ist. Bei reduzierter Bewegung steht ein einzelnes Bild.
const WASSER_VS = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
const WASSER_FS = `precision highp float;
uniform sampler2D bild; uniform vec2 gr; uniform float zeit, seite, mitte; uniform vec3 ring[4];
// Höhe der Oberfläche: wenige schräge Wellen, die sich gegenseitig verbiegen
float hoehe(vec2 q){
  float t = zeit * .42, h = 0., a = 1.; vec2 v = q;
  for (int i = 0; i < 5; i++) {
    float w = float(i) * 2.1 + .6; vec2 d = vec2(cos(w), sin(w));
    h += a * sin(dot(v, d) * 2.2 + t * (1. + float(i) * .23));
    v += a * .34 * vec2(cos(v.y * 1.7 + t), sin(v.x * 1.5 - t * .8)); v *= 1.42; a *= .62;
  }
  for (int i = 0; i < 4; i++) {
    float alt = zeit - ring[i].z; if (ring[i].z < 0. || alt > 4.) continue;
    float r = length(q - ring[i].xy) - alt * 1.15;
    h += 1.5 * sin(r * 9.) * exp(-r * r * 5.) * exp(-alt * 1.1);
  }
  return h;
}
void main(){
  vec2 uv = gl_FragCoord.xy / gr.x; float H = gr.y / gr.x; vec2 q = vec2(uv.x, H - uv.y) * 3.1; float e = .035;
  float m = hoehe(q), x1 = hoehe(q + vec2(e, 0.)), x0 = hoehe(q - vec2(e, 0.)), y1 = hoehe(q + vec2(0., e)), y0 = hoehe(q - vec2(0., e));
  vec2 n = vec2(x1 - x0, y1 - y0) / (2. * e); float buendel = -(x1 + x0 + y1 + y0 - 4. * m) / (e * e);
  // Foto: volle Breite, Bildmitte auf Höhe mitte; außerhalb läuft der Rand weiter
  vec2 b = vec2(uv.x, .5 + (H - uv.y - mitte) * seite) + n * .0052;
  vec3 c = texture2D(bild, clamp(b, .004, .996)).rgb;
  // Lichtnetz am Grund und Glanz auf der Oberfläche
  float licht = smoothstep(2., 26., buendel), dunkel = smoothstep(4., 30., -buendel);
  c += licht * licht * vec3(.13, .14, .11); c *= 1. - dunkel * .07;
  c += pow(max(0., dot(normalize(vec3(-n * .16, 1.)), normalize(vec3(.35, -.5, .8)))), 60.) * .16;
  gl_FragColor = vec4(c, 1.);
}`;

/** @param {HTMLCanvasElement} cv @param {HTMLImageElement} foto @param {{mitte: number}} p mitte: Bildmitte in Bildschirmbreiten von oben */
export function wasser(cv, foto, { mitte }) {
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const teil = (art, text) => { const s = gl.createShader(art); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, teil(gl.VERTEX_SHADER, WASSER_VS)); gl.attachShader(pr, teil(gl.FRAGMENT_SHADER, WASSER_FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const ort = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(ort); gl.vertexAttribPointer(ort, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, foto);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const u = (n) => gl.getUniformLocation(pr, n), U = { gr: u('gr'), zeit: u('zeit'), seite: u('seite'), mitte: u('mitte'), ring: u('ring') };
  const ringe = new Float32Array(12).fill(-1), ruhig = matchMedia('(prefers-reduced-motion: reduce)'); let t = 8, vor = 0, lauf = 0, an = false, naechster = 0;
  const male = () => { gl.uniform2f(U.gr, cv.width, cv.height); gl.uniform1f(U.zeit, t); gl.uniform1f(U.seite, foto.naturalWidth / foto.naturalHeight); gl.uniform1f(U.mitte, mitte); gl.uniform3fv(U.ring, ringe); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const masse = () => { const d = Math.min(devicePixelRatio || 1, 1.5); cv.width = Math.round(cv.clientWidth * d); cv.height = Math.round(cv.clientHeight * d); gl.viewport(0, 0, cv.width, cv.height); male(); };
  // 30 Bilder je Sekunde genügen für langsames Wasser und schonen den Akku
  const takt = (jetzt) => { lauf = an ? requestAnimationFrame(takt) : 0; if (jetzt - vor < 30) return; t += Math.min(0.1, (jetzt - vor) / 1000); vor = jetzt; male(); };
  const schalte = (x) => { an = x && !ruhig.matches && !document.hidden; if (an && !lauf) { vor = performance.now(); lauf = requestAnimationFrame(takt); } };
  let gewollt = false; const sicht = () => schalte(gewollt), groesse = new ResizeObserver(masse); document.addEventListener('visibilitychange', sicht); groesse.observe(cv); masse();
  return {
    an(x) { gewollt = x; schalte(x); },
    ende() { gewollt = false; an = false; cancelAnimationFrame(lauf); groesse.disconnect(); document.removeEventListener('visibilitychange', sicht); },
    tropfen(x, y) { if (ruhig.matches) return; const r = cv.getBoundingClientRect(); ringe.set([((x - r.left) / r.width) * 3.1, ((y - r.top) / r.width) * 3.1, t], naechster * 3); naechster = (naechster + 1) % 4; },
  };
}
