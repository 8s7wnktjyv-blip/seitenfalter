/* SEITENFALTER: Echtzeit-Szenen der Beispiele. Reines WebGL2, keine fremde Bibliothek.
   Eine Leinwand wandert zwischen Vorschau und Vollbild. Jede Szene reagiert auf Finger, Auswahl und Scrollen. */
window.Szenen = (function () {
  "use strict";
  var cv = document.createElement("canvas"), gl = null, half = false;
  cv.className = "szene"; cv.setAttribute("aria-hidden", "true");
  try { gl = cv.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" }); } catch (e) {}
  if (gl) half = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));

  /* ---------- Rechnen ---------- */
  var PI = Math.PI, sin = Math.sin, cos = Math.cos;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, t) { return a + (b - a) * t; }
  function weich(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function zufall(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function hop(t) { /* Aufprall mit Nachfedern */
    if (t <= 0) return 0; if (t >= 1) return 1;
    var n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) { t -= 1.5 / d; return n * t * t + .75; }
    if (t < 2.5 / d) { t -= 2.25 / d; return n * t * t + .9375; }
    t -= 2.625 / d; return n * t * t + .984375;
  }
  function mul(a, b) { var o = new Float32Array(16), i, j; for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) o[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3]; return o; }
  function einheit() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  function lage(x, y, z, sx, sy, sz) { return new Float32Array([sx === undefined ? 1 : sx, 0, 0, 0, 0, sy === undefined ? (sx === undefined ? 1 : sx) : sy, 0, 0, 0, 0, sz === undefined ? (sx === undefined ? 1 : sx) : sz, 0, x, y, z, 1]); }
  function dreh(achse, w) {
    var c = cos(w), s = sin(w), m = einheit();
    if (achse === 0) { m[5] = c; m[6] = s; m[9] = -s; m[10] = c; }
    else if (achse === 1) { m[0] = c; m[2] = -s; m[8] = s; m[10] = c; }
    else { m[0] = c; m[1] = s; m[4] = -s; m[5] = c; }
    return m;
  }
  function kette() { var m = arguments[0]; for (var i = 1; i < arguments.length; i++) m = mul(m, arguments[i]); return m; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function kreuz(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function punkt(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function blick(von, auf) {
    var z = norm([von[0] - auf[0], von[1] - auf[1], von[2] - auf[2]]), x = norm(kreuz(Math.abs(z[1]) > .99 ? [0, 0, -1] : [0, 1, 0], z)), y = kreuz(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -punkt(x, von), -punkt(y, von), -punkt(z, von), 1]);
  }
  /* sx, sy verschieben das Motiv im Bild, ohne es zu verzerren */
  function linse(fov, asp, sx, sy) { var f = 1 / Math.tan(fov / 2), n = 1.5, w = 40; return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, -(sx || 0), -(sy || 0), (w + n) / (n - w), -1, 0, 0, 2 * w * n / (n - w), 0]); }
  function parallel(r, n, f) { return new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); }

  /* ---------- WebGL-Kleinkram ---------- */
  var KOPF = "#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n";
  var RAUSCH = "float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\nfloat vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}\n";
  function prog(v, f) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) {
      var o = gl.createShader(s[0]); gl.shaderSource(o, KOPF + s[1]); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i), name = a.name.replace("[0]", ""); u[name] = gl.getUniformLocation(p, a.name); }
    p.u = u; return p;
  }
  function puffer(d) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; }
  function attr(p, name, g, stride, off, teil) { var l = gl.getAttribLocation(p, name); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, g, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(l, teil || 0); }
  function ziel(w, h, fmt) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); });
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
    var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t: t, f: f, w: w, h: h };
  }
  function paar(w, h) { return { a: ziel(w, h), b: ziel(w, h), tausch: function () { var x = this.a; this.a = this.b; this.b = x; } }; }
  function weg(p) { [p.a, p.b].forEach(function (z) { gl.deleteTexture(z.t); gl.deleteFramebuffer(z.f); }); }
  var VOLL = "out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0,1);}";
  var leer;
  function flaeche(p, z) {
    gl.bindVertexArray(leer);
    gl.bindFramebuffer(gl.FRAMEBUFFER, z ? z.f : null); gl.viewport(0, 0, z ? z.w : cv.width, z ? z.h : cv.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function tex(p, name, t, n) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[name], n); }
  var gemerkt = {};
  function einmal(k, f) { return gemerkt[k] || (gemerkt[k] = f()); }

  /* ---------- Formen: Ort 3, Richtung 3, Farbe 3 ---------- */
  function netz(v, idx) {
    var m = { n: idx.length }; m.v = puffer(new Float32Array(v));
    m.i = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
    m.inst = gl.createBuffer(); m.vao = {}; return m;
  }
  function kasten(w, h, d, r, farbe, teile) {
    var v = [], ix = [], s = teile || 6;
    [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]].forEach(function (f) {
      var o = v.length / 9, H = [w, h, d];
      for (var j = 0; j <= s; j++) for (var i = 0; i <= s; i++) {
        /* Punkte zu den Kanten hin verdichten, damit die Rundung sauber wird */
        var a = -cos(i / s * PI), b = -cos(j / s * PI), p = [0, 0, 0];
        p[f[0]] = a * H[f[0]]; p[f[1]] = b * H[f[1]]; p[f[2]] = f[3] * H[f[2]];
        var k = p.map(function (x, q) { return clamp(x, -H[q] + r, H[q] - r); }), n = norm([p[0] - k[0], p[1] - k[1], p[2] - k[2]]);
        var c = farbe ? farbe(p[0] / w, p[1] / h, p[2] / d) : [1, 1, 1];
        v.push(k[0] + n[0] * r, k[1] + n[1] * r, k[2] + n[2] * r, n[0], n[1], n[2], c[0], c[1], c[2]);
      }
      for (j = 0; j < s; j++) for (i = 0; i < s; i++) { var q = o + j * (s + 1) + i; ix.push(q, q + 1, q + s + 2, q, q + s + 2, q + s + 1); }
    });
    return [v, ix];
  }
  function drehteil(pr, seg, zu) { /* Profil [r, y] um die y-Achse */
    var v = [], ix = [], n = pr.length;
    for (var i = 0; i < n; i++) {
      var a = pr[zu ? (i - 1 + n - (i === 0 ? 1 : 0)) % n : Math.max(0, i - 1)], b = pr[zu ? (i + 1 + (i === n - 1 ? 1 : 0)) % n : Math.min(n - 1, i + 1)];
      var nx = b[1] - a[1], ny = -(b[0] - a[0]), l = Math.hypot(nx, ny) || 1;
      for (var j = 0; j <= seg; j++) { var w = j / seg * PI * 2; v.push(pr[i][0] * cos(w), pr[i][1], pr[i][0] * sin(w), nx / l * cos(w), ny / l, nx / l * sin(w), 1, 1, 1); }
    }
    for (i = 0; i < n - 1; i++) for (j = 0; j < seg; j++) { var q = i * (seg + 1) + j; ix.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2); }
    return [v, ix];
  }
  function kugel(seg) { var p = []; for (var i = 0; i <= seg; i++) { var a = -PI / 2 + i / seg * PI; p.push([Math.max(1e-4, cos(a)), sin(a)]); } return drehteil(p, seg * 2); }
  function zusammen(liste) { /* [form, matrix] */
    var v = [], ix = [];
    liste.forEach(function (t) {
      var o = v.length / 9, f = t[0], m = t[1];
      for (var i = 0; i < f[0].length; i += 9) {
        var x = f[0][i], y = f[0][i + 1], z = f[0][i + 2], a = f[0][i + 3], b = f[0][i + 4], c = f[0][i + 5];
        var sx = m[0] * m[0] + m[1] * m[1] + m[2] * m[2], sy = m[4] * m[4] + m[5] * m[5] + m[6] * m[6], sz = m[8] * m[8] + m[9] * m[9] + m[10] * m[10];
        a /= sx; b /= sy; c /= sz;
        var n = norm([m[0] * a + m[4] * b + m[8] * c, m[1] * a + m[5] * b + m[9] * c, m[2] * a + m[6] * b + m[10] * c]);
        v.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], n[0], n[1], n[2], f[0][i + 6], f[0][i + 7], f[0][i + 8]);
      }
      f[1].forEach(function (k) { ix.push(k + o); });
    });
    return [v, ix];
  }

  /* ---------- Körper mit Studiolicht und Schatten ---------- */
  var KV = "in vec3 o,n,c;in mat4 m;in vec4 f;uniform mat4 vp,lp;out vec3 P,N,C;out vec4 S;out float G;void main(){vec4 w=m*vec4(o,1);P=w.xyz;vec3 s=vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz));N=mat3(m)*(n/max(s,1e-6));C=c*f.rgb;G=f.a;S=lp*w;gl_Position=vp*w;}";
  var KF = "in vec3 P,N,C;in vec4 S;in float G;uniform vec3 eye,L,himmel,boden;uniform sampler2DShadow sm;uniform float schatten;out vec4 A;\n" +
    "float kas(vec2 q,vec2 b,float w){vec2 d=abs(q)-b;return smoothstep(w,-w,max(d.x,d.y));}\n" +
    "vec3 env(vec3 r){vec3 c=mix(boden,himmel,smoothstep(-.5,.7,r.y));if(r.y>.02)c+=2.6*kas(r.xz/r.y-vec2(-.55,.5),vec2(.75,.55),.12);if(r.x>.05)c+=1.1*kas(r.yz/r.x-vec2(.15,.35),vec2(.9,.16),.07);if(r.x<-.05)c+=.7*kas(r.yz/-r.x-vec2(.1,.2),vec2(.7,.12),.07);return c;}\n" +
    "float sch(){vec3 q=S.xyz*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.)return 1.;float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture(sm,vec3(q.xy+vec2(i,j)*1.6/1024.,q.z-.0035));return s/9.;}\n" +
    "void main(){if(schatten>0.){float s=1.-sch();float r=smoothstep(schatten,schatten*.25,length(P.xz));A=vec4(0,0,0,s*.30*r);return;}\n" +
    "vec3 n=normalize(N);vec3 v=normalize(eye-P);if(dot(n,v)<0.)n=-n;float nl=dot(n,L),s=nl>0.?sch():0.;vec3 h=normalize(L+v);float fr=pow(1.-max(dot(n,v),0.),5.);float F=mix(.045,1.,fr);\n" +
    "vec3 al=C*C;vec3 li=vec3(1.75,1.66,1.5)*max(nl,0.)*s+mix(boden*boden,himmel*himmel,n.y*.5+.5)*.95+.06;vec3 c=al*li;float g=abs(G);\n" +
    "if(G<0.){c=mix(al,vec3(1),fr)*env(reflect(-v,n))*.9*mix(1.,s,.35)+c*.25;}else c+=env(reflect(-v,n))*F*g*1.5*mix(.55,1.,s)+pow(max(dot(n,h),0.),mix(18.,160.,g))*g*.9*s;\n" +
    "c=c/(1.+c*.22);A=vec4(sqrt(max(c,0.)),1);}";
  var SF = "out vec4 A;void main(){A=vec4(1);}";
  var schattenbild;
  function bereit() {
    if (schattenbild) return;
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1024, 1024, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    schattenbild = { t: t, f: f };
  }
  function binde(p, m, art) {
    if (!m.vao[art]) {
      m.vao[art] = gl.createVertexArray(); gl.bindVertexArray(m.vao[art]);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.v); attr(p, "o", 3, 9, 0); attr(p, "n", 3, 9, 3); attr(p, "c", 3, 9, 6);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.inst); var l = gl.getAttribLocation(p, "m");
      for (var i = 0; i < 4; i++) { gl.enableVertexAttribArray(l + i); gl.vertexAttribPointer(l + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(l + i, 1); }
      attr(p, "f", 4, 20, 16, 1); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
    }
    gl.bindVertexArray(m.vao[art]);
  }
  /* liste: [{m: netz, d: [[matrix, r, g, b, glanz], ...]}], Farben 0..1 */
  function koerper(liste, k) {
    bereit();
    var p = einmal("koerper", function () { return prog(KV, KF); }), s = einmal("schatten", function () { return prog(KV, SF); });
    var L = norm(k.licht || [-.55, .8, .6]), z = k.mitte || [0, 0, 0], R = k.radius || 2.4;
    var lp = mul(parallel(R, .1, 20), blick([z[0] + L[0] * 9, z[1] + L[1] * 9, z[2] + L[2] * 9], z)), vp = mul(k.linse, blick(k.von, k.auf));
    liste.forEach(function (e) {
      var a = new Float32Array(e.d.length * 20);
      e.d.forEach(function (x, i) { a.set(x[0], i * 20); a.set([x[1], x[2], x[3], x[4]], i * 20 + 16); });
      gl.bindBuffer(gl.ARRAY_BUFFER, e.m.inst); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW);
    });
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, schattenbild.f); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(s); gl.uniformMatrix4fv(s.u.vp, false, lp);
    liste.forEach(function (e) { if (e.ohne) return; binde(s, e.m, "s"); gl.drawElementsInstanced(gl.TRIANGLES, e.m.n, gl.UNSIGNED_INT, 0, e.d.length); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(p);
    gl.uniformMatrix4fv(p.u.vp, false, vp); gl.uniformMatrix4fv(p.u.lp, false, lp); gl.uniform3fv(p.u.eye, k.von); gl.uniform3fv(p.u.L, L); gl.uniform3fv(p.u.himmel, k.himmel || [.92, .94, .97]); gl.uniform3fv(p.u.boden, k.boden || [.5, .45, .4]);
    tex(p, "sm", schattenbild.t, 0); gl.uniform1f(p.u.schatten, 0);
    liste.forEach(function (e) { binde(p, e.m, "k"); gl.drawElementsInstanced(gl.TRIANGLES, e.m.n, gl.UNSIGNED_INT, 0, e.d.length); });
    if (k.grund !== undefined) {
      var g = einmal("grund", function () { return netz([-9, 0, -9, 0, 1, 0, 1, 1, 1, 9, 0, -9, 0, 1, 0, 1, 1, 1, 9, 0, 9, 0, 1, 0, 1, 1, 1, -9, 0, 9, 0, 1, 0, 1, 1, 1], [0, 2, 1, 0, 3, 2]); });
      gl.bindBuffer(gl.ARRAY_BUFFER, g.inst); var a = new Float32Array(20); a.set(lage(0, k.grund, 0)); a[19] = 0; a[16] = 1; gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(p.u.schatten, k.schattenweite || 3); binde(p, g, "k"); gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_INT, 0, 1); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    return vp;
  }
  function hex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }
  function folge(s, k, ziel, tempo, dt) { s[k] += (ziel - s[k]) * (1 - Math.exp(-tempo * dt)); }
  function feder(s, k, ziel, steif, daempf, dt) { var v = k + "V"; s[v] = (s[v] || 0) + ((ziel - s[k]) * steif - (s[v] || 0) * daempf) * dt; s[k] += s[v] * dt; }

  var S = {};

  /* ===== FRISEUR: Strähnen, durch die man streichen kann ===== */
  S.friseur = function () {
    var N = 8200, SEG = 30, FARBEN = [[[.40, .185, .085], [.98, .66, .40]], [[.72, .53, .30], [1.0, .93, .74]], [[.085, .07, .075], [.55, .60, .72]], [[.50, .075, .05], [1.0, .42, .30]], [[.62, .22, .42], [1.0, .72, .86]]];
    var p = einmal("haar", function () {
      return prog("in vec2 a;in vec4 b,c;in float k;uniform float t,asp,breit,auf,sc,tief;uniform vec2 res,ptr,druck;out vec4 F;out float E;uniform vec3 f0,f1;\n" + RAUSCH +
        "vec2 ort(float u){float l=u*c.w;float X=-.08+l*1.17;float fan=.34+.62*l;float Y=.84-.735*sin(l*1.75+.05)*.92+.26*l*l+b.x*.56*fan;Y+=.038*(.8+.5*b.z)*sin(l*7.5+b.w*2.+b.x*3.)*l+c.z*.034*l*l;\n" +
        "Y+=sin(t*.9+l*4.2+b.w)*.013*l+sin(t*1.7+l*8.+k*.7)*.005*l;Y+=(1.-auf)*(.5+b.y*.5)*l;X-=(1.-auf)*.55*l;\n" +
        "vec2 q=vec2(X,Y);q.y-=sc*.16*l;q.x+=sc*.10*l*l;vec2 s=breit>.5?vec2(q.x,q.y*.78+.11):vec2((q.x-.50)*1.42+.46,q.y*.74+.155);\n" +
        "s.y+=tief;vec2 d=(s-ptr)*vec2(asp,1.);float g=exp(-dot(d,d)*20.);s+=druck*g*smoothstep(0.,.35,u)*(.7+.6*b.y);return s;}\n" +
        "void main(){float u=a.x;vec2 p0=ort(u),p1=ort(u+.012);vec2 T=normalize((p1-p0)*vec2(asp,1.));vec2 q=p0+vec2(-T.y/asp,T.x)*a.y*.0013*(1.-.75*u*u);\n" +
        "float sl=T.x*.35+T.y*-.94,sn=sqrt(max(0.,1.-sl*sl));float z=sl+.24;float band=pow(sn,24.)*.85+pow(sqrt(max(0.,1.-z*z)),60.)*.5;\n" +
        "float sh=(.24+.56*b.y+.24*b.z)*(.55+.62*vn(vec2(u*5.+k,k*3.)))*c.y;vec3 col=f0*(1.+.42*c.x)*sh+f1*band*(.18+.72*b.y)*c.y*(.35+.9*vn(vec2(u*7.+k*2.,b.x*60.)));col/=1.+col*.35;\n" +
        "F=vec4(pow(max(col,0.),vec3(.88)),.86);E=u;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1);}",
        "in vec4 F;in float E;out vec4 A;void main(){float a=F.a*smoothstep(1.,.86,E);A=vec4(F.rgb*a,a);}");
    });
    var g = einmal("haarform", function () {
      var a = [], d = [], i, j;
      for (i = 0; i <= SEG; i++) a.push(i / SEG, -1, i / SEG, 1);
      for (i = 0; i < N; i++) { var k = Math.floor(zufall(i * 3.1) * 46), r = function (q) { return zufall(k * 7.7 + q); }, R = function (q) { return zufall(i * 1.37 + q * 91.3); }; var fly = R(1) < .010;
        d.push((r(1) - .5) + (R(2) - .5) * (.09 + .12 * r(3)) + (fly ? (R(3) - .5) * .4 : 0), i / N, r(9), r(5) * 1.4, r(7), .55 + .9 * R(4), R(5) - .5, .80 + .42 * R(6), k); }
      var vao = gl.createVertexArray(); gl.bindVertexArray(vao); puffer(new Float32Array(a)); attr(p, "a", 2, 2, 0); puffer(new Float32Array(d)); attr(p, "b", 4, 9, 0, 1); attr(p, "c", 4, 9, 4, 1); attr(p, "k", 1, 9, 8, 1); return vao;
    });
    var z = { x: 0, y: 0, i: 0, f: FARBEN[0].map(function (c) { return c.slice(); }) };
    return {
      wahl: function (i) { z.i = i; },
      bild: function (st, dt) {
        feder(z, "x", clamp(st.vx * .10, -.16, .16), 60, 7, dt); feder(z, "y", clamp(st.vy * .10 + (st.ruhe ? sin(st.t * .8) * .035 : 0), -.15, .15), 60, 7, dt);
        for (var a = 0; a < 2; a++) for (var b = 0; b < 3; b++) z.f[a][b] += (FARBEN[z.i][a][b] - z.f[a][b]) * (1 - Math.exp(-4 * dt));
        gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(p); gl.bindVertexArray(g);
        gl.uniform1f(p.u.t, st.t); gl.uniform1f(p.u.asp, st.asp); gl.uniform1f(p.u.breit, st.breit ? 1 : 0); gl.uniform1f(p.u.auf, 1 - Math.pow(1 - clamp(st.alter / 1.5, 0, 1), 4)); gl.uniform1f(p.u.sc, st.p); gl.uniform1f(p.u.tief, st.unten ? Math.max(0, st.unten - (st.breit ? .27 : .235)) : 0);
        gl.uniform2f(p.u.ptr, st.x, st.y); gl.uniform2f(p.u.druck, z.x, z.y); gl.uniform3fv(p.u.f0, z.f[0]); gl.uniform3fv(p.u.f1, z.f[1]);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, N);
      }
    };
  };

  /* ===== KOSMETIK: echte Creme, in die man malt ===== */
  S.kosmetik = function () {
    var FARBEN = [[.955, .885, .855], [.93, .80, .74], [.88, .925, .87], [.955, .915, .80]], f = FARBEN[0].slice(), fi = 0;
    var pinsel = einmal("pinsel", function () {
      return prog(VOLL, "in vec2 uv;uniform sampler2D alt;uniform vec2 a,b,px;uniform float w,seed,asp;out vec4 A;\n" + RAUSCH +
        "void main(){vec2 k=vec2(asp,1.);vec2 p=uv*k,q=a*k,r=b*k,d=r-q;float l=max(length(d),1e-5);vec2 T=d/l;float s=dot(p-q,T),e=dot(p-q,vec2(-T.y,T.x))/w;vec4 o=texture(alt,uv);\n" +
        "float laengs=smoothstep(-w*.20,-w*.12,s)*smoothstep(l+w*.28,l+w*.12,s+w*.22*e*e);float inn=smoothstep(1.,.88,abs(e))*laengs;\n" +
        "float g=.12*(vn(vec2(e*7.+seed*9.,seed))-.5)+.055*(vn(vec2(e*22.+seed*5.,seed*2.))-.5)+.018*(vn(vec2(e*64.,seed*3.))-.5);float n=.16*e*e+g+.10;\n" +
        "float rand=.21*exp(-pow((abs(e)-1.03)/.085,2.))*(.62+.55*vn(vec2(dot(p,vec2(4.,5.))+seed*3.,e>0.?5.:0.)))*smoothstep(-w*.24,-w*.10,s)*smoothstep(l+w*.24,l+w*.10,s);\n" +
        "float wulst=.20*exp(-pow((s-l-w*.20+w*.22*e*e)/(w*.11),2.))*smoothstep(.92,.6,abs(e));\n" +
        "float h=mix(o.r,n,inn);h=max(h,rand+.05*smoothstep(0.,.05,rand));h=max(h,wulst);A=vec4(h,1,0,1);}");
    });
    var licht = einmal("cremelicht", function () {
      return prog(VOLL, "in vec2 uv;uniform sampler2D h;uniform vec2 px;uniform vec3 f;uniform float asp;uniform vec2 l2;out vec4 A;\n" + RAUSCH +
        "float H(vec2 u){return texture(h,u).r;}void main(){vec2 e=px*1.3;float gx=(H(uv+vec2(e.x,0))-H(uv-vec2(e.x,0)))/(2.*e.x*asp),gy=(H(uv+vec2(0,e.y))-H(uv-vec2(0,e.y)))/(2.*e.y);\n" +
        "vec3 n=normalize(vec3(-gx*.24,-gy*.24,1.));vec3 L=normalize(vec3(l2,.62));float z=H(uv),sh=1.;for(int i=1;i<16;i++){float s=float(i)*.0065;float o=H(uv+normalize(L.xy)*s*vec2(1./asp,1.))-z-s*3.4;sh=min(sh,1.-smoothstep(0.,.045,o));}\n" +
        "float d=max(0.,dot(n,L)*.75+.25)*(.38+.62*sh);vec3 hv=normalize(L+vec3(0,0,1));float sp=pow(max(0.,dot(n,hv)),50.)*.42*sh;vec3 c=f*(.60+.08*n.y)+f*vec3(.50,.47,.45)*d+sp;c-=(1.-sh)*vec3(.02,.05,.055);A=vec4(min(c,1.),1);}");
    });
    var bw = 0, bh = 0, bild = null, warte = [], seed = 1, letzter = null, start = 0;
    function strich(a, b, w, s) { gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(pinsel); tex(pinsel, "alt", bild.a.t, 0); gl.uniform2fv(pinsel.u.a, a); gl.uniform2fv(pinsel.u.b, b); gl.uniform1f(pinsel.u.w, w); gl.uniform1f(pinsel.u.seed, s); gl.uniform1f(pinsel.u.asp, bw / bh); flaeche(pinsel, bild.b); bild.tausch(); }
    function neu(st) {
      if (bild) weg(bild); bh = Math.min(st.h, 900) | 0; bw = Math.round(bh * st.asp); if (bw > 1100) { bh = Math.round(bh * 1100 / bw); bw = 1100; }
      bild = paar(bw, bh); warte = [];
      var B = st.breit ? [[-.15, .80, .5, 1.05, 1.2, .62, .17, 3], [1.1, .66, .75, .2, -.1, .34, .18, 7], [-.1, .12, .4, -.05, 1.15, .22, .17, 11], [.42, 1.15, .6, .55, 1.15, .10, .16, 17]] : [[-.2, .86, .5, 1.02, 1.25, .74, .115, 3], [1.2, .66, .5, .60, -.2, .50, .115, 7], [-.2, .30, .5, .16, 1.25, .30, .12, 11], [1.2, .06, .6, .0, -.2, .12, .12, 13], [-.1, .72, .5, .60, 1.15, .06, .115, 17]];
      B.forEach(function (k, n) { for (var i = 0; i < 26; i++) { var P = function (u) { var a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; return [a * k[0] + b * k[2] + c * k[4], a * k[1] + b * k[3] + c * k[5]]; }; warte.push({ t: n * .28 + i * .021, a: P(i / 26), b: P((i + 1) / 26), w: k[6], s: k[7] }); } });
      start = st.t;
    }
    return {
      braucht: true, wahl: function (i) { fi = i; }, ende: function () { if (bild) weg(bild); bild = null; },
      bild: function (st, dt) {
        if (!bild || Math.abs(bw / bh - st.asp) > .02) neu(st);
        while (warte.length && warte[0].t <= st.t - start) { var w = warte.shift(); strich(w.a, w.b, w.w, w.s); }
        if (!warte.length) {
          var hier = [st.x, 1 - st.y];
          if (st.ruhe) { var u = st.t * .33; hier = [.5 + .42 * sin(u * 1.7), .55 + .28 * sin(u * 2.3 + 1)]; }
          if (st.aktiv || st.ruhe) {
            if (letzter && Math.hypot((hier[0] - letzter[0]) * st.asp, hier[1] - letzter[1]) > .5 * (st.breit ? 1 : .8)) letzter = null;
            if (!letzter) { letzter = hier; seed += 1.7; }
            else if (Math.hypot((hier[0] - letzter[0]) * st.asp, hier[1] - letzter[1]) > .010) { var ziel2 = [mix(letzter[0], hier[0], .45), mix(letzter[1], hier[1], .45)]; strich(letzter, ziel2, st.breit ? .075 : .058, seed); letzter = ziel2; }
          } else letzter = null;
        }
        for (var i = 0; i < 3; i++) folge(f, i, FARBEN[fi][i], 4, dt);
        gl.disable(gl.BLEND); gl.useProgram(licht); tex(licht, "h", bild.a.t, 0); gl.uniform2f(licht.u.px, 1 / bw, 1 / bh); gl.uniform3fv(licht.u.f, f); gl.uniform1f(licht.u.asp, bw / bh); gl.uniform2f(licht.u.l2, -.62 + st.p * 1.1, .55); flaeche(licht);
      }
    };
  };

  /* ===== IMBISS: Pommes fallen in die Tüte ===== */
  S.imbiss = function () {
    var n = 66, m = einmal("pommes", function () {
      var stab = kasten(.074, 1, .070, .022, function (x, y, z) { var b = clamp(Math.pow(Math.abs(y), 8) * .9 + .10 * zufall(x * 9 + z * 5), 0, 1); return [mix(1, .86, b), mix(.80, .53, b), mix(.36, .16, b)]; }, 9);
      var v = [], ix = [];
      function wand(p0, p1, oben, streifen, innen) {
        for (var s = 0; s < streifen; s++) { var rot = s % 2 === 0, c = innen ? [.90, .86, .78] : rot ? [.86, .13, .10] : [.98, .96, .91], o = v.length / 9, T = 5, H = 10;
          for (var j = 0; j <= H; j++) for (var i = 0; i <= T; i++) { var u = (s + i / T) / streifen, y = -1.12 + (oben(u * 2 - 1) + 1.12) * j / H, k = .74 + .26 * (y + 1.12) / 2, x = mix(p0[0], p1[0], u) * k, z = mix(p0[1], p1[1], u) * k, nn = norm([p1[1] - p0[1], -.12, -(p1[0] - p0[0])]); v.push(x, y, z, -nn[0], nn[1], -nn[2], c[0], c[1], c[2]); }
          for (j = 0; j < H; j++) for (i = 0; i < T; i++) { var q = o + j * (T + 1) + i; ix.push(q, q + 1, q + T + 2, q, q + T + 2, q + T + 1); } }
      }
      var W = .92, D = .42, vorn = function (x) { return .22 + .42 * x * x; }, hinten = function (x) { return .94 - .30 * x * x; }, seite = function () { return .64; };
      wand([-W, D], [W, D], vorn, 11); wand([W, -D], [-W, -D], hinten, 11); wand([W, D], [W, -D], seite, 5); wand([-W, -D], [-W, D], seite, 5); wand([-W * .97, D * .94], [W * .97, D * .94], vorn, 1, true);
      return { stab: netz(stab[0], stab[1]), tuete: netz(v, ix) };
    });
    var z = { dreh: -.25, sprung: 0, neig: 0 }, st0 = [], i;
    for (i = 0; i < n; i++) { var r = function (k) { return zufall(i * 7.13 + k * 3.7); }, a = r(1) * 2 - 1, b = r(2) * 2 - 1, bx = a * .66, bz = b * .27, ho = .40 + .62 * r(8) + .24 * (1 - a * a) - .20 * b;
      st0.push({ x: bx, z: bz, kx: bz * .45 + (r(3) - .5) * .12, kz: -(bx * .55 + (r(4) - .5) * .24), h: ho, l: (ho + .72) / 2, w: r(5) * 6, dl: .15 + r(6) * .9, v: 0, y: 0, f: .92 + .12 * r(7) }); }
    return {
      tipp: function () { st0.forEach(function (q, i) { if (q.y < .05) q.v = 2.4 + 2.6 * zufall(i + z.sprung++); }); }, wahl: function () { this.tipp(); },
      bild: function (st, dt) {
        folge(z, "dreh", -.25 + (st.x - .5) * 1.5 + (st.ruhe ? sin(st.t * .6) * .28 : 0), 5, dt); feder(z, "neig", clamp(st.vx * .06, -.2, .2), 90, 7, dt);
        var basis = kette(dreh(2, -z.neig - .05), dreh(1, z.dreh)), stab = [];
        st0.forEach(function (q, i) {
          q.v -= 13 * dt; q.y += q.v * dt; if (q.y < 0) { q.y = 0; q.v = q.v < -1 ? -q.v * .28 : 0; }
          var fall = (1 - hop((st.alter - q.dl) / .75)) * 4.2, sc = st.p * (1.2 + zufall(i) * 1.4), hoch = fall + q.y + sc * sc * .8;
          var M = kette(basis, lage(q.x * (1 + st.p * .5), .16 + hoch, q.z), dreh(2, q.kz * (1 + st.p * .7) + hoch * .22 * (zufall(i * 3) - .5)), dreh(0, q.kx + hoch * .3 * (zufall(i * 5) - .5)), dreh(1, q.w + hoch * .6), lage(0, q.h - q.l - .16 * 0, 0, 1, q.l, 1));
          stab.push([M, q.f, q.f, q.f, .22]);
        });
        var b = st.breit, gr = b ? 5.6 : 6.1;
        koerper([{ m: m.tuete, d: [[basis, 1, 1, 1, .30]] }, { m: m.stab, d: stab }], { linse: linse(.62, st.asp, b ? .44 : .04, b ? -.10 : -.05), von: [.5, 1.35, gr * (b ? 1.02 : Math.max(1.12, .70 / st.asp))], auf: [0, .1, 0], grund: -1.13, schattenweite: 2.4, boden: [.86, .62, .22], himmel: [1, .97, .9], radius: 2.6 });
      }
    };
  };

  /* ===== HANDWERK: eine Fliesenwand legt sich selbst ===== */
  S.handwerk = function () {
    var F = [["#1f6b57", "#d9a441"], ["#1d4f8f", "#e7ecef"], ["#b5482f", "#f0dcc4"], ["#e9e4da", "#2a3b3a"]].map(function (x) { return x.map(hex); });
    var m = einmal("fliese", function () { var k = kasten(.47, .47, .06, .035, null, 6); return netz(k[0], k[1]); });
    var z = { i: 0, nx: 0, ny: 0 }, sp = 0, ze = 0, feld = [], welle = null;
    return {
      wahl: function (i) { z.i = i; welle = { x: 0, y: 0, t: 0 }; }, tipp: function (st) { welle = { x: st.wx || 0, y: st.wy || 0, t: 0, kipp: true }; },
      bild: function (st, dt) {
        var h = 6.4, w = h * st.asp, s = Math.ceil(w) + 3, r = 9;
        if (s !== sp) { sp = s; ze = r; feld = []; for (var y = 0; y < r; y++) for (var x = 0; x < s; x++) feld.push({ x: x - (s - 1) / 2, y: y - (r - 1) / 2, d: 0, dV: 0, k: 0, f: F[z.i][0].slice(), hebe: 0, n: zufall(x * 3 + y * 17), s: zufall(x * 5 + y * 23) > .90 ? 1 : 0 }); }
        var mx = (st.x - .5) * w, my = (.5 - st.y) * h; if (st.ruhe) { mx = sin(st.t * .7) * w * .34; my = -1 + cos(st.t * .9) * 1.6; } st.wx = mx; st.wy = my;
        if (welle) { welle.t += dt * 9; if (welle.t > 16) welle = null; }
        var d = feld.map(function (q) {
          var e = Math.hypot(q.x - mx, q.y - my), nah = Math.exp(-e * e * .75) * st.da;
          if (welle && Math.abs(Math.hypot(q.x - welle.x, q.y - welle.y) - welle.t) < .6 && !q.lauf) { q.k += PI; q.lauf = 1; if (welle.kipp) q.s = 1 - q.s; }
          if (!welle) q.lauf = 0;
          var zu = q.k + (st.p > (q.x / s + .5) * .5 + (.5 - q.y / r) * .4 + .05 ? PI : 0); q.dV += ((zu - q.d) * 60 - q.dV * 10) * dt; q.d += q.dV * dt; q.hebe += ((nah * .55) - q.hebe) * (1 - Math.exp(-9 * dt));
          var ziel = F[z.i][q.s]; for (var c = 0; c < 3; c++) q.f[c] += (ziel[c] - q.f[c]) * (1 - Math.exp(-14 * dt));
          var rein = clamp((st.alter - (q.x + s / 2) * .055 - (r / 2 - q.y) * .06) / .55, 0, 1), fl = 1 - Math.pow(1 - rein, 3), hell = .93 + q.n * .12;
          return [kette(lage(q.x, q.y, (1 - fl) * 3.2 + q.hebe), dreh(0, q.d + (q.y - my) * nah * -.35 + (1 - fl) * 1.4), dreh(1, (q.x - mx) * nah * .35 + (q.n - .5) * .03), lage(0, 0, 0, fl < .01 ? .001 : 1)), q.f[0] * hell, q.f[1] * hell, q.f[2] * hell, .85];
        });
        koerper([{ m: m, d: d }], { linse: linse(.62, st.asp), von: [0, 0, 10], auf: [0, 0, 0], licht: [-.5, .75, .62], radius: Math.max(4.6, w / 2 + 1), himmel: [.80, .87, .90], boden: [.42, .45, .43] });
      }
    };
  };

  /* ===== PRAXIS: Wirbelsäule richtet sich auf und biegt sich mit ===== */
  S.praxis = function () {
    var m = einmal("wirbel", function () {
      var k = kasten(.30, .115, .24, .085, null, 8), a = kasten(.30, .05, .065, .045, null, 6), d = kasten(.05, .13, .22, .045, null, 6), bg = kasten(.17, .085, .10, .06, null, 6), sch = drehteil([[.001, -.05], [.20, -.05], [.262, -.032], [.28, 0], [.262, .032], [.20, .05], [.001, .05]], 26);
      var w = zusammen([[k, einheit()], [bg, lage(0, .01, -.30)], [a, kette(lage(.31, .01, -.31), dreh(1, .45), dreh(2, -.18))], [a, kette(lage(-.31, .01, -.31), dreh(1, -.45), dreh(2, .18))], [d, kette(lage(0, -.09, -.53), dreh(0, -.55))]]);
      return { w: netz(w[0], w[1]), s: netz(sch[0], sch[1]) };
    });
    var N = 15, b = [], i, z = { dreh: 2.5, bx: 0, bz: 0 }; for (i = 0; i < N; i++) b.push({ x: 0, z: 0 });
    return {
      bild: function (st, dt) {
        var auf = weich(.5, 2.6, st.alter), zx = st.ruhe ? sin(st.t * 1.05) * .55 : (st.x - .5) * 1.7, buck = (1 - auf) * .07;
        folge(z, "dreh", 2.50 + st.p * 2.2 + (st.x - .5) * .5, 3, dt);
        b.forEach(function (q, i) { var v = i ? b[i - 1] : { x: buck, z: -clamp(zx, -1, 1) * .042 }; feder(q, "z", v.z, 260, 15, dt); feder(q, "x", v.x, 260, 17, dt); });
        var W = [], D = [], M = kette(lage(0, -2.42, 0), dreh(1, z.dreh));
        for (i = 0; i < N; i++) {
          var g = mix(1.22, .74, i / (N - 1)), s = sin(i / (N - 1) * PI * 2 + .5) * .045 * auf;
          M = kette(M, dreh(2, b[i].z * (i < 2 ? .4 : 1)), dreh(0, b[i].x + s)); var an = clamp((st.alter - i * .07) / .5, 0, 1); an = 1 - Math.pow(1 - an, 3);
          W.push([kette(M, lage(0, 0, 0, g * an + .001)), .97, .955, .92, .42]);
          M = kette(M, lage(0, .165 * g, 0)); if (i < N - 1) D.push([kette(M, lage(0, .0, 0, g * .97 * an + .001, g * .9 * an + .001, g * .82 * an + .001)), 1, .52, .36, .5]); M = kette(M, lage(0, .165 * g, 0));
        }
        var br = st.breit; koerper([{ m: m.w, d: W }, { m: m.s, d: D }], { linse: linse(.60, st.asp, br ? .44 : .40, br ? .02 : .06 - Math.max(0, (st.unten || 0) - .2) * 1.1), von: [0, .5, (br ? 7.9 : 9.0) - st.p * 1.3], auf: [0, .15 + st.p * .3, 0], himmel: [.80, .95, .94], boden: [.10, .44, .44], radius: 3.3 });
      }
    };
  };

  /* ===== FAHRRAD: Laufrad mit dem Namen auf der Felge ===== */
  S.fahrrad = function () {
    var SP = 24, F = [[1, 1, 1], [1, .42, .20], [1, .83, .25], [.45, .95, .75]], m = einmal("rad", function () {
      var pr = [], i, felge = [[1.62, -.115], [1.655, -.125], [1.66, -.10], [1.64, 0], [1.66, .10], [1.655, .125], [1.62, .115], [1.42, .135], [1.26, .115], [1.17, .06], [1.145, 0], [1.17, -.06], [1.26, -.115], [1.42, -.135], [1.62, -.115]];
      for (i = 0; i <= 18; i++) { var a = i / 18 * PI * 2; pr.push([1.745 + cos(a) * .118, sin(a) * .125]); }
      var nabe = drehteil([[.001, -.34], [.075, -.34], [.075, -.28], [.20, -.265], [.205, -.235], [.10, -.20], [.085, 0], [.10, .20], [.205, .235], [.20, .265], [.075, .28], [.075, .34], [.045, .345], [.045, .36], [.001, .36]], 40);
      var sp = drehteil([[1, 0], [1, 1]], 6), nip = drehteil([[1, 0], [1, 1]], 8);
      return { reifen: netz.apply(0, drehteil(pr, 120)), felge: netz.apply(0, drehteil(felge, 120)), nabe: netz.apply(0, nabe), sp: netz.apply(0, sp), nip: netz.apply(0, nip) };
    });
    var pd = einmal("dekor", function () {
      return prog("in vec2 a;uniform mat4 vp,M;out vec2 uv;out vec3 N,P;void main(){float w=a.x*6.2831853;float r=mix(1.275,1.60,a.y);float z=.152;vec4 q=M*vec4(cos(w)*r,z,sin(w)*r,1);P=q.xyz;N=mat3(M)*vec3(0,1,0);uv=vec2(a.x,a.y);gl_Position=vp*q;}",
        "in vec2 uv;in vec3 N,P;uniform sampler2D tx;uniform vec3 f;out vec4 A;void main(){float a=texture(tx,vec2(uv.x*2.,1.-uv.y)).a;if(a<.02)discard;A=vec4(f*(.80+.20*smoothstep(-1.,1.,P.y))*a,a);}");
    }), ring = einmal("ring", function () { var v = [], i; for (i = 0; i <= 160; i++) v.push(i / 160, 0, i / 160, 1); var o = gl.createVertexArray(); gl.bindVertexArray(o); puffer(new Float32Array(v)); attr(pd, "a", 2, 2, 0); return o; });
    var t = gl.createTexture(), alt = "", z = { v: 0, w: .5, neig: 0 }, f = F[0].slice(), fi = 0;
    function schrift(name) {
      var c = document.createElement("canvas"); c.width = 2048; c.height = 160; var x = c.getContext("2d"), s = name.toUpperCase(); x.fillStyle = "#fff"; x.textBaseline = "middle"; x.textAlign = "center"; try { x.fontStretch = "expanded"; } catch (e) {}
      var g = 132; do { x.font = "900 " + g + "px Archivo"; g -= 6; } while (x.measureText(s).width > 1500 && g > 40);
      x.fillText(s, 1024, 86); var b = x.measureText(s).width; x.fillRect(120, 70, Math.max(0, 1024 - b / 2 - 200), 20); x.fillRect(1024 + b / 2 + 80, 70, Math.max(0, 1024 - b / 2 - 200), 20);
      gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    return {
      nach: 3800, wahl: function (i) { fi = i; z.v += 3; }, tipp: function () { z.v += 7; }, ende: function () { gl.deleteTexture(t); },
      bild: function (st, dt) {
        if (alt !== st.name + st.schrift) { alt = st.name + st.schrift; schrift(st.name); }
        if (st.aktiv) z.v += st.vx * dt * 26; z.v *= Math.exp(-1.1 * dt); z.v += st.dp * 30; z.w += clamp(z.v, -16, 16) * dt; folge(z, "neig", (st.x - .5) * .5, 4, dt);
        for (var c = 0; c < 3; c++) folge(f, c, F[fi][c], 5, dt);
        var an = 1 - Math.pow(1 - clamp(st.alter / 1.1, 0, 1), 3), M = kette(lage((1 - an) * 5, 0, 0), dreh(1, -.42 + z.neig + st.p * 1.1), dreh(0, PI / 2), dreh(1, z.w)), sp = [], ni = [];
        for (var i = 0; i < SP; i++) { var seite = i % 2 ? 1 : -1, w = i / SP * PI * 2, w0 = w + (i % 4 < 2 ? 1 : -1) * .95, a = [cos(w0) * .185, seite * .25, sin(w0) * .185], b = [cos(w) * 1.16, seite * .03, sin(w) * 1.16], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]), y = [d[0] / l, d[1] / l, d[2] / l], x = norm(kreuz(y, [0, 1, .01])), q = kreuz(x, y);
          var R = new Float32Array([x[0] * .011, x[1] * .011, x[2] * .011, 0, d[0], d[1], d[2], 0, q[0] * .011, q[1] * .011, q[2] * .011, 0, a[0], a[1], a[2], 1]); sp.push([mul(M, R), .80, .83, .88, -.8]);
          var e = .90, R2 = new Float32Array([x[0] * .022, x[1] * .022, x[2] * .022, 0, y[0] * .11, y[1] * .11, y[2] * .11, 0, q[0] * .022, q[1] * .022, q[2] * .022, 0, a[0] + d[0] * e, a[1] + d[1] * e, a[2] + d[2] * e, 1]); ni.push([mul(M, R2), f[0], f[1], f[2], .6]); }
        var br = st.breit, dist = br ? 5.4 : Math.max(5.4, 4.05 / st.asp);
        var vp = koerper([{ m: m.reifen, d: [[M, .13, .13, .14, .10]] }, { m: m.felge, d: [[M, .10, .105, .12, .95]] }, { m: m.nabe, d: [[M, f[0], f[1], f[2], .9]] }, { m: m.sp, d: sp }, { m: m.nip, d: ni }], { linse: linse(.70, st.asp, br ? .42 : .16, br ? -.02 : .02), von: [0, .1, dist - st.p * 1.8], auf: [0, 0, 0], himmel: [.75, .85, 1], boden: [.16, .28, .72], radius: 2.3, licht: [-.4, .7, .9] });
        gl.useProgram(pd); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniformMatrix4fv(pd.u.vp, false, vp); gl.uniformMatrix4fv(pd.u.M, false, M); gl.uniform3fv(pd.u.f, f); tex(pd, "tx", t, 0); gl.bindVertexArray(ring); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 322); gl.disable(gl.BLEND);
      }
    };
  };

  /* ===== CAFÉ: Milch im Kaffee, zum Umrühren ===== */
  S.cafe = function () {
    var FARBEN = [[[.27, .125, .05], [.97, .88, .74]], [[.13, .055, .025], [.72, .42, .18]], [[.36, .50, .16], [.95, .97, .84]]], f = FARBEN[0].map(function (c) { return c.slice(); }), fi = 0;
    var K = "in vec2 uv;uniform sampler2D v,d;uniform vec2 px;uniform float dt,k;out vec4 A;\n";
    var adv = einmal("adv", function () { return prog(VOLL, K + "void main(){vec2 q=uv-dt*texture(v,uv).xy;A=texture(d,q)*k;}"); });
    var stoss = einmal("stoss", function () { return prog(VOLL, K + "uniform vec2 p,s;uniform float r;void main(){vec2 e=uv-p;vec4 o=texture(d,uv);A=o+vec4(s*exp(-dot(e,e)/r),0,0);float c=length(uv-.5);A.xy*=smoothstep(.5,.46,c);}"); });
    var div = einmal("div", function () { return prog(VOLL, K + "void main(){float l=texture(v,uv-vec2(px.x,0)).x,r=texture(v,uv+vec2(px.x,0)).x,b=texture(v,uv-vec2(0,px.y)).y,t=texture(v,uv+vec2(0,px.y)).y;A=vec4(.5*(r-l+t-b),0,0,1);}"); });
    var druck = einmal("druck", function () { return prog(VOLL, K + "void main(){float l=texture(v,uv-vec2(px.x,0)).x,r=texture(v,uv+vec2(px.x,0)).x,b=texture(v,uv-vec2(0,px.y)).x,t=texture(v,uv+vec2(0,px.y)).x;A=vec4((l+r+b+t-texture(d,uv).x)*.25,0,0,1);}"); });
    var grad = einmal("grad", function () { return prog(VOLL, K + "void main(){float l=texture(d,uv-vec2(px.x,0)).x,r=texture(d,uv+vec2(px.x,0)).x,b=texture(d,uv-vec2(0,px.y)).x,t=texture(d,uv+vec2(0,px.y)).x;A=vec4(texture(v,uv).xy-.5*vec2(r-l,t-b),0,1);}"); });
    var kunst = einmal("kunst", function () {
      return prog(VOLL, "in vec2 uv;uniform sampler2D d;uniform float m,auf;out vec4 A;\n" + RAUSCH +
        "float herz(vec2 p){p.x=abs(p.x);p.y+=.25;if(p.y+p.x>1.)return sqrt(dot(p-vec2(.25,.75),p-vec2(.25,.75)))-sqrt(2.)/4.;return sqrt(min(dot(p-vec2(0,1),p-vec2(0,1)),dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y);}\n" +
        "void main(){vec2 p=(uv-.5)*2.;float g=1e3,s=0.;for(int i=0;i<5;i++){float w=1.5-float(i)*.27;if(w>auf*1.55+.02)continue;float h=herz((p-vec2(0,-.02+.05*float(i)))/w+vec2(0,.34));float b=smoothstep(.035,-.035,h);s=(i%2==0)?max(s,b):s*(1.-b);}\n" +
        "float r=length(p);s=max(s*.97,smoothstep(.80,.98,r+.05*vn(p*6.))*.42);A=mix(texture(d,uv),vec4(s,0,0,1),m);}");
    });
    var tasse = einmal("tasse", function () {
      return prog(VOLL, "in vec2 uv;uniform sampler2D d;uniform vec2 c,res;uniform float R,dreh;uniform vec3 f0,f1;out vec4 A;\n" + RAUSCH +
        "float D(vec2 q){return texture(d,q).x;}void main(){vec2 p=(uv*res-c)/R;p*=mat2(cos(dreh),-sin(dreh),sin(dreh),cos(dreh));float r=length(p),e=1.5/R;vec3 L=normalize(vec3(-.55,.62,.75));vec4 o=vec4(0);\n" +
        "float s0=length(p-vec2(.10,-.16));o=vec4(0,0,0,.34*smoothstep(1.86,1.35,s0));\n" +
        "float a1=smoothstep(1.62+e,1.62-e,r);{float q=clamp((r-1.18)/.44,0.,1.);float hoeh=mix(-.25,.55,smoothstep(0.,1.,q));vec3 n=normalize(vec3(p/r*-hoeh,1.));float l=.70+.36*dot(n,L);l*=1.-.27*smoothstep(1.62,1.08,length(p-vec2(.13,-.17)));l+=.16*smoothstep(.03,0.,abs(r-1.585));vec3 k=vec3(1.,.985,.96)*l;o=mix(o,vec4(k,1),a1);}\n" +
        "vec2 hp=p-vec2(1.22,.10);float hd=abs(length(hp*vec2(1.,1.25))-.27)-.075;float ha=smoothstep(e*1.5,-e*1.5,hd)*step(1.02,r);{float l=.82+.26*clamp(-hd/.075,0.,1.)-.10*hp.y;o=mix(o,vec4(vec3(1.,.985,.96)*l,1),ha);}\n" +
        "float a2=smoothstep(1.14+e,1.14-e,r);{float q=(r-1.075)/.065;vec3 n=normalize(vec3(p/r*q*1.1,1.));float l=.62+.46*max(dot(n,L),0.)+.35*pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),40.);o=mix(o,vec4(vec3(1.,.985,.96)*l,1),a2);}\n" +
        "float a3=smoothstep(1.01+e,1.01-e,r);if(a3>0.){vec2 q=p*.48+.5;float m=D(q),g=.004;vec3 n=normalize(vec3((D(q-vec2(g,0))-D(q+vec2(g,0)))*.9,(D(q-vec2(0,g))-D(q+vec2(0,g)))*.9,1.));float t=smoothstep(.05,.82,m);vec3 k=mix(f0,f1,t);k=mix(k,mix(f0,f1,.45)*1.12,smoothstep(.0,.3,m)*(1.-smoothstep(.3,.75,m))*.55);\n" +
        "k*=.86+.20*dot(n,L)/L.z;k+=.20*pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),70.);k*=1.-.62*smoothstep(.80,1.02,length(p-vec2(.14,-.16)*.6)*.93+.03);float b=smoothstep(.06,.0,abs(r-.965))*.18;k+=b*f1*vn(p*30.);k*=.96+.08*vn(p*90.);o=mix(o,vec4(k,1),a3);}\n" +
        "A=vec4(o.rgb*o.a,o.a);}");
    });
    var G = 128, V = paar(G, G), P = paar(G, G), Q = paar(G, G), D = paar(512, 512), px = 0, py = 0, da = false, giess = 0;
    function lauf(p, z, setz) { gl.useProgram(p); gl.uniform2f(p.u.px, 1 / G, 1 / G); setz(p.u); flaeche(p, z.b); z.tausch(); }
    return {
      braucht: true, wahl: function (i) { fi = i; giess = 1; }, tipp: function () { giess = 1; }, ende: function () { [V, P, Q, D].forEach(weg); },
      bild: function (st, dt) {
        gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
        var b = st.breit, R = (b ? Math.min(st.h * .315, st.w * .19) : Math.min(st.w * .305, st.h * .215)) * (1 + st.p * .9), cx = st.w * (b ? .70 : .54), cy = st.h * (b ? .47 : .52), x = ((st.x * st.w - cx) / R) * .48 + .5, y = (((1 - st.y) * st.h - cy) / R) * .48 + .5;
        if (!da) { px = x; py = y; da = true; }
        giess = Math.max(0, giess - dt); var sx = (x - px) / Math.max(dt, .004), sy = (y - py) / Math.max(dt, .004); px = x; py = y;
        
        var zeig = st.alter < 1.9 ? clamp((st.alter - .25) / 1.5, 0, 1) : 1, m = st.alter < 1.9 ? 1 : giess > 0 ? 1 - Math.exp(-5 * dt) : 0;
        if (Math.hypot(sx, sy) > .02 && st.aktiv) lauf(stoss, V, function (u) { tex(stoss, "d", V.a.t, 0); gl.uniform2f(u.p, x, y); gl.uniform2f(u.s, clamp(sx * .55, -3, 3), clamp(sy * .55, -3, 3)); gl.uniform1f(u.r, .0045); });
        if (st.dp) lauf(stoss, V, function (u) { tex(stoss, "d", V.a.t, 0); gl.uniform2f(u.p, .7, .5); gl.uniform2f(u.s, 0, clamp(st.dp * 40, -2, 2)); gl.uniform1f(u.r, .01); });
        lauf(adv, V, function (u) { tex(adv, "v", V.a.t, 0); tex(adv, "d", V.a.t, 1); gl.uniform1f(u.dt, dt); gl.uniform1f(u.k, Math.exp(-.9 * dt)); });
        lauf(div, Q, function () { tex(div, "v", V.a.t, 0); });
        for (var i = 0; i < 14; i++) lauf(druck, P, function () { tex(druck, "v", P.a.t, 0); tex(druck, "d", Q.a.t, 1); });
        lauf(grad, V, function () { tex(grad, "v", V.a.t, 0); tex(grad, "d", P.a.t, 1); });
        lauf(adv, D, function (u) { tex(adv, "v", V.a.t, 0); tex(adv, "d", D.a.t, 1); gl.uniform1f(u.dt, dt); gl.uniform1f(u.k, 1); });
        if (m > 0) lauf(kunst, D, function (u) { tex(kunst, "d", D.a.t, 0); gl.uniform1f(u.m, m); gl.uniform1f(u.auf, fi === 1 ? 0 : zeig); });
        for (var a = 0; a < 2; a++) for (var c = 0; c < 3; c++) folge(f[a], c, FARBEN[fi][a][c], 4, dt);
        var an = 1 - Math.pow(1 - clamp(st.alter / .9, 0, 1), 3); gl.useProgram(tasse); tex(tasse, "d", D.a.t, 0); gl.uniform2f(tasse.u.c, cx * st.dpr, (cy - (1 - an) * st.h * .8) * st.dpr); gl.uniform2f(tasse.u.res, cv.width, cv.height); gl.uniform1f(tasse.u.R, R * st.dpr); gl.uniform1f(tasse.u.dreh, .22 - (1 - an) * 1.2 + st.p * .8); gl.uniform3fv(tasse.u.f0, f[0]); gl.uniform3fv(tasse.u.f1, f[1]); flaeche(tasse);
      }
    };
  };

  /* ===== HUNDESALON: ein flauschiger Kopf, der dem Finger folgt ===== */
  S.hund = function () {
    var F = [[.93, .78, .58], [.97, .95, .91], [.36, .23, .16], [.60, .60, .63]], f = F[0].slice(), fi = 0;
    var TEILE = [ /* Ort, Halbachsen, Haarlänge, Anzahl, Gelenk */
      { o: [0, .05, 0], r: [.92, .86, .82], l: .30, n: 11500, g: 0 }, { o: [0, -.30, .62], r: [.44, .34, .42], l: .15, n: 4600, g: 0 }, { o: [0, .72, .12], r: [.50, .30, .44], l: .36, n: 3000, g: 0 },
      { o: [-.62, -.30, .22], r: [.42, .40, .42], l: .32, n: 3400, g: 0 }, { o: [.62, -.30, .22], r: [.42, .40, .42], l: .32, n: 3400, g: 0 },
      { o: [-.98, -.10, -.05], r: [.24, .66, .36], l: .34, n: 5200, g: 1 }, { o: [.98, -.10, -.05], r: [.24, .66, .36], l: .34, n: 5200, g: 2 }, { o: [0, -1.55, -.35], r: [.95, .95, .72], l: .36, n: 7000, g: 3 }];
    var p = einmal("fell", function () {
      return prog("in vec2 a;in vec3 o,n;in vec4 s;uniform mat4 vp,J[4];uniform vec3 f,wind,L,eye;uniform float t,wach;out vec3 C;\n" + RAUSCH +
        "void main(){mat4 M=J[int(s.w+.5)];float u=a.x;vec3 N=normalize(mat3(M)*n);vec3 r=(M*vec4(o,1)).xyz;float l=s.x*wach*(.75+.5*s.y);float kl=vn(o.xy*9.+o.z*7.);vec3 fl=normalize(vec3(N.x*.8,-.75,N.z*.5));vec3 dir=normalize(N*.95+fl*.55+vec3(sin(kl*20.),cos(kl*17.),sin(kl*13.))*.30);\n" +
        "vec3 w=wind*(.6+.6*sin(t*17.+o.x*5.+s.y*3.))+vec3(sin(t*1.7+o.y*3.),0,cos(t*1.3+o.x*3.))*.03;vec3 q=r+dir*l*u+(fl*.42+vec3(0,-.10,0)+w)*l*u*u;vec3 T=normalize(dir+2.*u*(fl*.42+w));\n" +
        "vec4 c=vp*vec4(q,1),c2=vp*vec4(q+T*.02,1);vec2 d=normalize(c2.xy/c2.w-c.xy/c.w+1e-6);float wd=.0050*(1.-.8*u);c.xy+=vec2(-d.y,d.x)*a.y*wd*c.w*vec2(vp[0][0]/vp[1][1],1.)*1.9*.5;\n" +
        "float nl=max(dot(N,L)*.6+.4,0.);float sl=dot(T,L);float sp=pow(sqrt(max(0.,1.-sl*sl)),14.);vec3 al=f*f*s.z*(.80+.42*s.y)*(.88+.3*kl);float okk=mix(.40,1.,u);C=al*(nl*1.25+.24)*okk+al*sp*.28*u*nl;C=sqrt(C/(1.+C*.18));gl_Position=c;}",
        "in vec3 C;out vec4 A;void main(){A=vec4(C,1);}");
    });
    var G = einmal("fellform", function () {
      var a = [], d = [], n = 0, k = 0; for (var i = 0; i <= 4; i++) a.push(i / 4, -1, i / 4, 1);
      TEILE.forEach(function (T) { for (var i = 0; i < T.n; i++) { k++; var y = 1 - 2 * (i + .5) / T.n, w = i * 2.399963, r = Math.sqrt(1 - y * y), v = norm([cos(w) * r + (zufall(k) - .5) * .05, y, sin(w) * r + (zufall(k + .5) - .5) * .05]);
        var o = [T.o[0] + v[0] * T.r[0], T.o[1] + v[1] * T.r[1], T.o[2] + v[2] * T.r[2]], q = norm([v[0] / T.r[0], v[1] / T.r[1], v[2] / T.r[2]]), l = T.l;
        if (T.g === 0) { [[-.34, .10, .80], [.34, .10, .80]].forEach(function (e) { var x = Math.hypot(o[0] - e[0], o[1] - e[1], o[2] - e[2]); l *= mix(.12, 1, weich(.13, .40, x)); }); var x = Math.hypot(o[0], o[1] + .17, o[2] - 1.02); l *= mix(.15, 1, weich(.12, .32, x)); }
        d.push(o[0], o[1], o[2], q[0], q[1], q[2], l, zufall(k * 1.7), T.g === 1 || T.g === 2 ? .62 : T === TEILE[1] ? 1.06 : 1, T.g); n++; } });
      var vao = gl.createVertexArray(); gl.bindVertexArray(vao); puffer(new Float32Array(a)); attr(p, "a", 2, 2, 0); puffer(new Float32Array(d)); attr(p, "o", 3, 10, 0, 1); attr(p, "n", 3, 10, 3, 1); attr(p, "s", 4, 10, 6, 1); return { v: vao, n: n };
    }), ku = einmal("kugel", function () { return netz.apply(0, kugel(20)); });
    var z = { x: 0, y: 0, r: 0, ol: 0, or: 0, wx: 0, wy: 0, zu: 0, hupf: 0 };
    return {
      wahl: function (i) { fi = i; z.hupfV = 2.4; }, tipp: function () { z.hupfV = 3; z.freu = 1; },
      bild: function (st, dt) {
        var zx = st.ruhe ? sin(st.t * .7) * .6 : st.zuletzt ? (st.x - (st.breit ? .71 : .5)) * 1.8 : -.12, zy = st.ruhe ? sin(st.t * .5) * .25 : (st.y - .5) * 1.2;
        folge(z, "x", clamp(zx, -.75, .75), 5, dt); folge(z, "y", clamp(zy, -.4, .45), 5, dt); feder(z, "r", clamp(st.vx * -.05, -.25, .25) + sin(st.t * .9) * .05, 60, 7, dt); feder(z, "hupf", 0, 90, 8, dt);
        feder(z, "ol", z.x * .35 + z.hupf * 1.6 + z.wx * .8, 45, 4.5, dt); feder(z, "or", z.x * .35 - z.hupf * 1.6 + z.wx * .8, 45, 4.5, dt); folge(z, "wx", clamp(st.vx * .5, -1.3, 1.3), 6, dt); folge(z, "wy", clamp(-st.vy * .4, -1, 1), 6, dt); z.freu = Math.max(0, (z.freu || 0) - dt * .7);
        for (var c = 0; c < 3; c++) folge(f, c, F[fi][c], 4, dt);
        var an = clamp((st.alter - .1) / .8, 0, 1), s = 1 + 1.7 * Math.pow(an - 1, 3) + .7 * Math.pow(an - 1, 2) * 1; s = Math.max(.001, s);
        var K = kette(lage(0, z.hupf * .7 + sin(st.t * 1.6) * .012 + (1 - s) * -1.4, 0), dreh(1, z.x * .75 + st.p * 0), dreh(0, z.y * .6 - .04 - st.p * .3), dreh(2, z.r + (z.freu ? sin(st.t * 16) * .10 * z.freu : 0)));
        var J = [K, kette(K, lage(-.72, .42, -.05), dreh(2, -.22 + z.ol), lage(.72, -.42, .05)), kette(K, lage(.72, .42, -.05), dreh(2, .22 + z.or), lage(-.72, -.42, .05)), lage(0, (1 - s) * -1.4, 0)], j = new Float32Array(64); J.forEach(function (m, i) { j.set(m, i * 16); });
        var bl = Math.pow(Math.max(0, sin(st.t * 1.13) * sin(st.t * .57 + 1)), 60), lid = Math.max(.08, 1 - bl - (z.freu > .3 ? .75 : 0)), koe = TEILE.map(function (T) { return [kette(J[T.g], lage(T.o[0], T.o[1], T.o[2], T.r[0] * .99, T.r[1] * .99, T.r[2] * .99)), f[0] * (T.g === 1 || T.g === 2 ? .5 : .70), f[1] * (T.g === 1 || T.g === 2 ? .47 : .66), f[2] * (T.g === 1 || T.g === 2 ? .44 : .62), .0]; });
        [[-.34, .10], [.34, .10]].forEach(function (e) { koe.push([kette(K, lage(e[0], e[1], .795, .118, .128 * lid, .085)), .045, .035, .035, 1]); });
        koe.push([kette(K, lage(0, -.165, 1.045, .145, .10, .085)), .07, .055, .06, .75], [kette(K, lage(0, -.50, 1.06, .095, .15 + .06 * (z.freu || 0), .05)), .93, .45, .48, .5]);
        var b = st.breit, kam = { linse: linse(.60, st.asp, b ? .42 : 0, b ? -.10 : -.16), von: [0, .15, (b ? 6.3 : Math.max(5.6, 4.1 / st.asp)) - st.p * 1.9], auf: [0, -.35 + st.p * .3, 0], himmel: [.95, 1, .97], boden: [.52, .66, .56], radius: 2.5, licht: [-.5, .75, .75] };
        var vp = koerper([{ m: ku, d: koe }], kam); gl.useProgram(p); gl.bindVertexArray(G.v); gl.uniformMatrix4fv(p.u.vp, false, vp); gl.uniformMatrix4fv(p.u.J, false, j); gl.uniform3fv(p.u.f, f); gl.uniform3f(p.u.wind, z.wx, z.wy * .7, 0); gl.uniform3fv(p.u.L, norm(kam.licht)); gl.uniform1f(p.u.t, st.t); gl.uniform1f(p.u.wach, clamp((st.alter - .3) / .9, .1, 1)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 10, G.n);
      }
    };
  };

  /* ===== RESTAURANT: Weinglas, das den Namen bricht ===== */
  S.restaurant = function () {
    var FARBEN = [[.34, .012, .035], [.92, .42, .34], [.88, .74, .30]], f = FARBEN[0].slice(), fi = 0;
    var p = einmal("wein", function () {
      return prog(VOLL, "in vec2 uv;uniform sampler2D tx;uniform vec2 res,mitte,kipp;uniform float gr,t,fuell,nah;uniform vec3 f,bg;out vec4 A;\n" +
        "float ei(vec2 q){float y=q.y-.30;float a=y>0.?1.05:.60;return (length(vec2(q.x/.64,y/a))-1.)*.56;}\n" +
        "float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}\n" +
        "float glas(vec3 p){vec2 q=vec2(length(p.xz),p.y);float d=max(ei(q),q.y-1.04);float s=max(q.x-.034-.05*smoothstep(-1.2,-1.45,q.y),abs(q.y+.85)-.62);d=sm(d,s,.09);float fu=length(vec2(max(q.x-.46,0.),(q.y+1.47+.05*smoothstep(.0,.46,q.x))))-.018;return sm(d,fu,.05);}\n" +
        "float eb(vec3 p){return p.y-fuell-dot(kipp,p.xz)-.010*sin(p.x*9.+t*5.)*length(kipp)*2.;}\n" +
        "float wein(vec3 p){vec2 q=vec2(length(p.xz),p.y);return max(ei(q)+.035,eb(p)*.8);}\n" +
        "vec3 ng(vec3 p){vec2 e=vec2(.0015,0);return normalize(vec3(glas(p+e.xyy)-glas(p-e.xyy),glas(p+e.yxy)-glas(p-e.yxy),glas(p+e.yyx)-glas(p-e.yyx)));}\n" +
        "vec3 nw(vec3 p){vec2 e=vec2(.0015,0);return normalize(vec3(wein(p+e.xyy)-wein(p-e.xyy),wein(p+e.yxy)-wein(p-e.yxy),wein(p+e.yyx)-wein(p-e.yyx)));}\n" +
        "float ka(vec2 q,vec2 b,float w){vec2 d=abs(q)-b;return smoothstep(w,-w,max(d.x,d.y));}\n" +
        "vec3 env(vec3 r){vec3 c=vec3(.030,.018,.014);if(r.x<-.1)c+=vec3(1.,.90,.76)*1.5*ka(r.yz/-r.x-vec2(.12,.25),vec2(.85,.22),.05);if(r.x>.1)c+=vec3(1.,.72,.44)*.8*ka(r.yz/r.x-vec2(.05,.10),vec2(1.,.09),.04);float k=max(0.,dot(r,normalize(vec3(.5,.42,.75))));c+=vec3(1.,.66,.28)*(pow(k,260.)*3.+pow(k,18.)*.16);return c;}\n" +
        "vec3 hint(vec2 u){vec3 c=bg+vec3(.17,.075,.03)*exp(-dot(u-vec2(.72,.62),u-vec2(.72,.62))*5.);vec4 s=texture(tx,vec2(u.x,1.-u.y));return c*(1.-s.a)+s.rgb;}\n" +
        "void main(){vec2 s=(uv*res-mitte)/gr;vec3 grund=bg+vec3(.17,.075,.03)*exp(-dot(uv-vec2(.72,.62),uv-vec2(.72,.62))*5.);A=vec4(0);\n" +
        "float kl=exp(-pow((s.y+1.50)*7.,2.)-s.x*s.x*2.2);vec3 li=f*kl*.55;A=vec4(li,kl*.4);\n" +
        "if(abs(s.x)>.78||s.y>1.32||s.y<-1.72)return;vec3 o=vec3(s.x*.90,s.y*.90+.85,4.2),d=normalize(vec3(s.x*.10,s.y*.10-.20,-1.));float z=2.6;bool g=false;vec3 q;for(int i=0;i<90;i++){q=o+d*z;float h=glas(q);if(h<.0012){g=true;break;}z+=h*.85;if(z>6.4)break;}\n" +
        "if(!g){float w=glas(o+d*z);return;}vec3 n=ng(q);bool deckel=q.y>1.03&&length(q.xz)<.50;float fr=pow(1.-abs(dot(n,-d)),3.);if(deckel){fr=0.;}\n" +
        "vec2 br=n.xy*vec2(-.085,-.085)*(deckel?0.:1.)*(1.-.5*fr);vec3 c=hint(uv+br);float zw=max(z,2.6);bool w=false;vec3 r;for(int i=0;i<60;i++){r=o+d*zw;float h=wein(r);if(h<.0015){w=true;break;}zw+=h*.85;if(zw>6.2)break;}\n" +
        "if(w&&q.y>-.42){vec3 m=nw(r);bool ob=eb(r)>-.012;if(ob){float e=max(0.,1.-length(r.xz)/.62);c=mix(f*1.5+.02,f*.75,smoothstep(.0,.35,e))+env(reflect(d,vec3(kipp.x*-1.,1.,kipp.y*-1.)))*.30;}else{float di=abs(dot(m,-d));vec3 tief=mix(f*2.1+vec3(.05,.01,.01),f*.55,smoothstep(.1,.85,di));float du=pow(max(0.,1.-length(r.xy-vec2(-.18,.0))*1.5),2.);c=tief+f*du*1.3+hint(uv+br*2.)*f*.9;}}\n" +
        "if(!deckel){c=mix(c,c*.72,fr*.5)+env(reflect(d,n))*(.10+.95*fr);c+=vec3(.95,.86,.76)*smoothstep(.72,1.,1.-abs(dot(n,-d)))*.22;}\n" +
        "float ra=smoothstep(.030,.0,abs(length(q.xz)-.475))*step(1.0,q.y);c+=vec3(1.,.93,.84)*ra*.5;c=c/(1.+c*.12);A=vec4(max(c,0.),1);}");
    });
    var t = gl.createTexture(), alt = "", tc = document.createElement("canvas"), z = { x: 0, y: 0, voll: .22 };
    function text(st) {
      var s = Math.min(st.dpr, 2); tc.width = st.w * s; tc.height = st.h * s; var x = tc.getContext("2d"); x.scale(s, s); var el = st.el && st.el.querySelector("[data-name]"); if (!el) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return; }
      var c = getComputedStyle(el), a = cv.getBoundingClientRect(), k = a.width / st.w || 1; x.fillStyle = c.color; x.font = c.fontWeight + " " + c.fontSize + " " + c.fontFamily; x.textBaseline = "alphabetic";
      var kn = el.firstChild; while (kn && kn.nodeType !== 3) kn = kn.firstChild; if (!kn) return; var wort = /\S+/g, m; while ((m = wort.exec(kn.data))) { var r = document.createRange(); r.setStart(kn, m.index); r.setEnd(kn, m.index + m[0].length); var b = r.getBoundingClientRect(), q = x.measureText(m[0]); x.fillText(m[0], (b.left - a.left) / k, (b.top - a.top) / k + (b.height / k + q.fontBoundingBoxAscent - q.fontBoundingBoxDescent) / 2); }
      gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); }); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
    }
    return {
      wahl: function (i) { fi = i; z.voll = -.30; z.xV = 1.2; }, tipp: function () { z.xV = 2.4; z.yV = 1.4; }, ende: function () { gl.deleteTexture(t); },
      bild: function (st, dt) {
        var k = [st.name, st.w, st.h, st.schrift].join(); if (alt !== k) { alt = k; text(st); }
        feder(z, "x", clamp(-st.vx * .13, -.34, .34) + (st.ruhe ? sin(st.t * 1.6) * .07 : 0), 70, 3.2, dt); feder(z, "y", clamp(st.vy * .09, -.2, .2) + (st.ruhe ? cos(st.t * 1.6) * .05 : 0), 70, 3.2, dt); folge(z, "voll", st.alter < .5 ? -.32 : .22 + st.p * .34, st.p > 0 ? 6 : 1.5, dt);
        for (var c = 0; c < 3; c++) folge(f, c, FARBEN[fi][c], 5, dt);
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(p); tex(p, "tx", t, 0); var b = st.breit, gr = (b ? Math.min(st.h * .33, st.w * .27) : Math.min(st.h * .27, st.w * .46)) * (1 + st.p * .28), an = 1 - Math.pow(1 - clamp(st.alter / .9, 0, 1), 3);
        gl.uniform2f(p.u.res, cv.width, cv.height); gl.uniform2f(p.u.mitte, st.w * (b ? .74 : .68) * st.dpr, (st.h * (b ? .53 : .56) + (1 - an) * st.h * -.2) * st.dpr); gl.uniform1f(p.u.gr, gr * st.dpr); gl.uniform1f(p.u.t, st.t); gl.uniform1f(p.u.fuell, z.voll); gl.uniform2f(p.u.kipp, z.x, z.y); gl.uniform3fv(p.u.f, f); gl.uniform3f(p.u.bg, .102, .055, .055); flaeche(p);
      }
    };
  };

  /* ===== BÄCKEREI: Breze mit Salz ===== */
  function roehre(ort, dicke, n, seg, farbe) {
    var v = [], ix = [], i, j;
    for (i = 0; i <= n; i++) {
      var t = i / n, a = ort(t), T = norm(ort(Math.min(1, t + .004)).map(function (x, k) { return x - ort(Math.max(0, t - .004))[k]; })), X = norm(kreuz(T, [0, 0, 1])), Y = kreuz(X, T), r = dicke(t);
      for (j = 0; j <= seg; j++) { var w = j / seg * PI * 2, q = [X[0] * cos(w) + Y[0] * sin(w), X[1] * cos(w) + Y[1] * sin(w), X[2] * cos(w) + Y[2] * sin(w)], c = farbe(t, w, q); v.push(a[0] + q[0] * r, a[1] + q[1] * r, a[2] + q[2] * r, q[0], q[1], q[2], c[0], c[1], c[2]); }
    }
    for (i = 0; i < n; i++) for (j = 0; j < seg; j++) { var k = i * (seg + 1) + j; ix.push(k, k + seg + 1, k + 1, k + 1, k + seg + 1, k + seg + 2); }
    return [v, ix];
  }
  var HALB = [[0, -.98, 0], [.62, -.90, 0], [1.16, -.42, 0], [1.30, .30, 0], [.98, .88, 0], [.44, .86, .02], [.02, .40, .15], [-.30, -.14, .17], [-.58, -.62, .27], [-.74, -.90, .22]];
  function brezenweg(t) {
    var s = t < .5 ? -1 : 1, u = Math.abs(t - .5) * 2 * (HALB.length - 1), i = Math.min(HALB.length - 2, Math.floor(u)), f = u - i, g = function (k) { var p = HALB[Math.abs(k)] || HALB[HALB.length - 1]; return k < 0 ? [-p[0], p[1], p[2]] : p; }, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), o = [];
    for (var k = 0; k < 3; k++) o.push(.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f));
    o[0] *= s; if (s < 0 && u > 5) o[2] -= .34 * Math.exp(-Math.pow((u - 6) / .9, 2)); return o;
  }
  function brezendicke(t) { var u = Math.abs(t - .5) * 2; return mix(.275, .125, weich(.06, .62, u)) * (u > .985 ? Math.sqrt(Math.max(.02, 1 - Math.pow((u - .985) / .015, 2))) : 1); }
  S.baeckerei = function () {
    var m = einmal("breze", function () {
      var b = roehre(brezenweg, brezendicke, 260, 30, function (t, w, q) {
        var u = Math.abs(t - .5) * 2, x = brezenweg(t)[0], riss = weich(.20, .06, Math.abs(q[1] * .75 + q[2] * -.35 + .22 + .07 * sin(x * 17)) ) * weich(.62, .44, Math.abs(x)) * (u < .3 ? 1 : 0) * (q[2] > 0 ? 1 : 0), n = .92 + .12 * zufall(Math.floor(t * 90) + Math.floor(w * 5) * 7);
        return [mix(.72 * n, 1, riss), mix(.40 * n, .88, riss), mix(.16 * n, .64, riss)];
      }), k = kasten(.032, .026, .028, .008, null, 3); return { b: netz(b[0], b[1]), s: netz(k[0], k[1]) };
    });
    var salz = [], i, z = { dreh: 0, kipp: 0 }; for (i = 0; i < 74; i++) { var t = .12 + .76 * zufall(i * 3.3), w = (zufall(i * 7.1) - .5) * 1.7, a = brezenweg(t), T = norm(brezenweg(t + .004).map(function (x, k) { return x - brezenweg(t - .004)[k]; })), X = norm(kreuz(T, [0, 0, 1])), Y = kreuz(X, T), r = brezendicke(t) + .012, vz = Y[2] > 0 ? 1 : -1, q = [0, 1, 2].map(function (k) { return Y[k] * vz * cos(w) + X[k] * sin(w); }); salz.push({ o: [a[0] + q[0] * r, a[1] + q[1] * r, a[2] + q[2] * r], h: 0, v: 0, d: .5 + zufall(i) * .9, r: zufall(i * 9) * 6 }); }
    return {
      tipp: function () { salz.forEach(function (s, i) { s.v = 1.6 + 2.4 * zufall(i * 5.5); }); }, wahl: function () {},
      bild: function (st, dt) {
        feder(z, "dreh", (st.x - .5) * 1.5 + (st.ruhe ? sin(st.t * .8) * .42 : 0) + st.p * PI * 2, 40, 7, dt); feder(z, "kipp", (st.y - .5) * .7, 40, 7, dt);
        var an = clamp(st.alter / 1, 0, 1), s = Math.max(.001, 1 + 2.2 * Math.pow(an - 1, 3) + 1.2 * Math.pow(an - 1, 2)), M = kette(lage(0, sin(st.t * 1.1) * .03, 0), dreh(0, -.10 + z.kipp), dreh(1, z.dreh - (1 - an) * 3), dreh(2, -.10), lage(0, 0, 0, s)), k = [];
        salz.forEach(function (q) { q.v -= 9 * dt; q.h += q.v * dt; if (q.h < 0) { q.h = 0; q.v = q.v < -1 ? -q.v * .25 : 0; } var f = (1 - hop((st.alter - q.d) / .6)) * 2.6; k.push([kette(M, lage(q.o[0], q.o[1], q.o[2] + q.h + f), dreh(2, q.r), dreh(0, q.r + q.h * 6)), 1, .99, .96, .9]); });
        var b = st.breit; koerper([{ m: m.b, d: [[M, 1, 1, 1, .72]] }, { m: m.s, d: k }], { linse: linse(.62, st.asp, b ? .40 : 0, b ? .02 : .12 - Math.max(0, (st.unten || 0) - .2) * .9), von: [0, .1, (b ? 6.1 : Math.max(5.4, 4.7 / st.asp)) - st.p * .8], auf: [0, 0, 0], himmel: [1, .97, .90], boden: [.72, .50, .28], radius: 2.2, licht: [-.55, .8, .75] });
      }
    };
  };

  /* ===== AUTOWERKSTATT: Zahnräder, die wirklich ineinandergreifen ===== */
  S.auto = function () {
    var MO = .17;
    function rad(n, b, loch) {
      var R = MO * n / 2, v = [], ix = [], um = [], i, k; for (i = 0; i < n; i++) [[-.36, -1.05], [-.25, -.2], [-.13, .88], [.13, .88], [.25, -.2], [.36, -1.05]].forEach(function (p) { var w = (i + p[0]) / n * PI * 2, r = R + p[1] * MO; um.push([cos(w) * r, sin(w) * r]); });
      function fl(a, c, d, e, N, f) { var o = v.length / 9; [a, c, d, e].forEach(function (p) { v.push(p[0], p[1], p[2], N[0], N[1], N[2], f, f, f); }); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      var L = um.length, FA = .035; for (i = 0; i < L; i++) { var a = um[i], c = um[(i + 1) % L], N = norm([c[1] - a[1], -(c[0] - a[0]), 0]), s = 1 - FA / R * .8, a2 = [a[0] * s, a[1] * s], c2 = [c[0] * s, c[1] * s], w = Math.atan2(a[1], a[0]), w2 = Math.atan2(c[1], c[0]);
        fl([a[0], a[1], -b], [c[0], c[1], -b], [c[0], c[1], b - FA], [a[0], a[1], b - FA], N, 1); fl([a[0], a[1], b - FA], [c[0], c[1], b - FA], [c2[0], c2[1], b], [a2[0], a2[1], b], norm([N[0], N[1], 1]), 1);
        var r1 = R * .80, r2 = R * .74, r3 = Math.max(loch + .10, R * .36); var P = function (w, r, z) { return [cos(w) * r, sin(w) * r, z]; };
        fl([a2[0], a2[1], b], [c2[0], c2[1], b], P(w2, r1, b), P(w, r1, b), [0, 0, 1], 1); fl(P(w, r1, b), P(w2, r1, b), P(w2, r2, b - .09), P(w, r2, b - .09), norm([-cos(w), -sin(w), .7]), 1); fl(P(w, r2, b - .09), P(w2, r2, b - .09), P(w2, r3, b - .09), P(w, r3, b - .09), [0, 0, 1], .86); fl(P(w, r3, b - .09), P(w2, r3, b - .09), P(w2, r3 - .04, b + .03), P(w, r3 - .04, b + .03), norm([cos(w), sin(w), .5]), 1); fl(P(w, r3 - .04, b + .03), P(w2, r3 - .04, b + .03), P(w2, loch, b + .03), P(w, loch, b + .03), [0, 0, 1], 1); fl(P(w, loch, b + .03), P(w2, loch, b + .03), P(w2, loch, -b), P(w, loch, -b), [-cos(w), -sin(w), 0], .5); }
      return netz(v, ix);
    }
    var Z = [{ n: 22, w: 0 }, { n: 13, an: 0, phi: .62 }, { n: 10, an: 0, phi: 2.45 }, { n: 16, an: 1, phi: 2.02 }, { n: 9, an: 0, phi: -.72 }, { n: 12, an: 0, phi: -1.72 }];
    var m = einmal("getriebe", function () { var bo = drehteil([[.001, .30], [.10, .30], [.12, .28], [.12, -.3]], 24); return { r: Z.map(function (q) { return rad(q.n, .15, .13); }), b: netz(bo[0], bo[1]) }; });
    var pos = [[0, 0]], z = { v: 0, w: 0, x: 0, y: 0 }; Z.forEach(function (q, i) { if (i) { var d = MO * (Z[q.an].n + q.n) / 2 + .012; pos[i] = [pos[q.an][0] + cos(q.phi) * d, pos[q.an][1] + sin(q.phi) * d]; } });
    return {
      nach: 3400, tipp: function () { z.v += 7; }, wahl: function () {},
      bild: function (st, dt) {
        if (st.aktiv) z.v += st.vx * dt * 16; z.v *= Math.exp(-1.2 * dt); z.v = clamp(z.v, -9, 9); z.w += z.v * dt + st.dp * 5; folge(z, "x", st.x - .5, 4, dt); folge(z, "y", st.y - .5, 4, dt);
        var W = [], G = kette(dreh(1, -.34 + z.x * .5), dreh(0, -.30 + z.y * .35)), D = [], bo = [];
        Z.forEach(function (q, i) { if (!i) W[0] = z.w; else { var o = Z[q.an]; W[i] = -(W[q.an] - q.phi) * o.n / q.n + q.phi + PI + PI / q.n; } var an = hop((st.alter - .1 - i * .13) / .75), zz = (1 - an) * 6 + st.p * [0, .9, 1.5, .4, 1.2, .7][i]; var M = kette(G, lage(pos[i][0], pos[i][1], zz)); var f = i === 1 ? [1, .80, .18, .75] : i === 5 ? [.10, .10, .11, .8] : [.50, .52, .56, -.6]; D.push({ m: m.r[i], d: [[kette(M, dreh(2, W[i])), f[0], f[1], f[2], f[3]]] }); bo.push([kette(M, dreh(0, PI / 2)), .16, .16, .18, .9]); });
        D.push({ m: m.b, d: bo }); var b = st.breit; koerper(D, { linse: linse(.62, st.asp, b ? .40 : .12, b ? 0 : .04 - Math.max(0, (st.unten || 0) - .2) * .7), von: [.1, .1, (b ? 7.4 : Math.max(7, 6.4 / st.asp)) - st.p * .6], auf: [.1, .1, 0], himmel: [.98, .95, .93], boden: [.62, .26, .17], radius: 3.4, licht: [-.5, .75, .85] });
      }
    };
  };

  /* ===== BLUMENLADEN: ein Strauß, der aufblüht ===== */
  S.blumen = function () {
    var PAL = [["#f0567f", "#ffb3a7", "#fff1e6"], ["#ffb81f", "#ff7a3c", "#fff3c9"], ["#ffffff", "#fbe3ea", "#f3f0ff"], ["#7a4fd0", "#c79bf2", "#ff9ccb"]].map(function (a) { return a.map(hex); }), fi = 0;
    var m = einmal("blume", function () {
      function blatt(sp, br, wo) { var v = [], ix = [], U = 12, V = 6, i, j, P = function (u, w) { var b = br * Math.pow(sin(PI * Math.pow(u, .72) * .96 + .02), .8), x = w * b; return [x, u - .0, sp * u * u - .55 * x * x / Math.max(.05, br) * (1 - u * .4) * -1 + wo * sin(w * 6) * u * u]; };
        for (i = 0; i <= U; i++) for (j = 0; j <= V; j++) { var u = i / U, w = j / V * 2 - 1, p = P(u, w), a = P(Math.min(1, u + .02), w), b = P(Math.max(0, u - .02), w), c = P(u, w + .05), d = P(u, w - .05), n = norm(kreuz([c[0] - d[0], c[1] - d[1], c[2] - d[2]], [a[0] - b[0], a[1] - b[1], a[2] - b[2]])), h = mix(.72, 1, weich(0, .55, u)) * (1 - .07 * Math.abs(sin(w * 9)) * (1 - u)); v.push(p[0], p[1], p[2], n[0], n[1], n[2], h, h, h); }
        for (i = 0; i < U; i++) for (j = 0; j < V; j++) { var q = i * (V + 1) + j; ix.push(q, q + 1, q + V + 2, q, q + V + 2, q + V + 1); } return netz(v, ix); }
      var st = drehteil([[1, 0], [1, 1]], 8), pa = [], k = drehteil([[.001, 0], [.20, .02], [.23, .25], [.40, .85], [.82, 1.62], [.80, 1.63], [.38, .88], [.20, .3]], 60);
      for (var i = 0; i < k[0].length; i += 9) { var w = Math.atan2(k[0][i + 2], k[0][i]), f = 1 + .055 * sin(w * 11) * weich(.2, 1.6, k[0][i + 1]); k[0][i] *= f; k[0][i + 2] *= f; k[0][i + 1] += .10 * sin(w * 5 + 1) * weich(1, 1.6, k[0][i + 1]); var c = .95 + .05 * sin(w * 11); k[0][i + 6] = c; k[0][i + 7] = c; k[0][i + 8] = c; }
      return { p: blatt(.20, .36, .012), l: blatt(-.25, .24, 0), s: netz(st[0], st[1]), k: netz.apply(0, kugel(8)), t: netz(k[0], k[1]) };
    });
    var BL = [[0, .92, .32, .60, 0], [-.74, .70, .22, .52, 1], [.76, .74, .16, .54, 2], [-.40, 1.40, -.10, .46, 2], [.42, 1.42, -.08, .50, 1], [-1.05, 1.22, -.22, .38, 0], [1.08, 1.26, -.26, .38, 0], [.02, 1.86, -.30, .38, 1]], z = { zu: 0, dreh: 0 }, feld = BL.map(function () { return { x: 0, y: 0 }; }), far = BL.map(function (b) { return PAL[0][b[4]].slice(); });
    return {
      wahl: function (i) { fi = i; z.zu = .8; }, tipp: function () { z.zu = 1; },
      bild: function (st, dt) {
        z.zu = Math.max(0, z.zu - dt * 1.1); folge(z, "dreh", (st.x - .5) * .7 + (st.ruhe ? sin(st.t * .5) * .16 : 0), 4, dt); var B = dreh(1, z.dreh), pet = [], bl = [], stl = [], kn = [], fuss = [0, -1.25, 0], b = st.breit, W = b ? 5.6 : 3.1;
        BL.forEach(function (q, i) {
          var mx = (st.x - (b ? .72 : .5)) * W * (b ? 1.2 : 1), my = (.45 - st.y) * 5 + 1, nah = Math.exp(-(Math.pow(q[0] - mx, 2) + Math.pow(q[1] - my, 2)) * .8), f = feld[i]; feder(f, "x", clamp(st.vx * .28 * nah, -.5, .5) + sin(st.t * 1.1 + i) * .022, 55, 5, dt); feder(f, "y", clamp(-st.vy * .22 * nah, -.4, .4) + cos(st.t * .9 + i * 2) * .015, 55, 5, dt);
          var rein = clamp((st.alter - .1 - i * .10) / 1.1, 0, 1), w = 1 - Math.pow(1 - rein, 3), auf = weich(.35, 1.5, st.alter - i * .10) * (1 - weich(0, 1, z.zu) * .8), sp = 1 + st.p * .22, X = q[0] * sp + f.x, Y = mix(-.7, q[1] * (1 + st.p * .10), w) + f.y, Zz = q[2] + st.p * .2, g = q[3] * w * (1 + st.p * .18) + .001;
          var ri = norm([X * .55 + f.x, .42 + f.y, 1.05 + q[2]]), xx = norm(kreuz([0, 1, 0], ri)), yy = kreuz(ri, xx), K = kette(B, new Float32Array([xx[0], xx[1], xx[2], 0, yy[0], yy[1], yy[2], 0, ri[0], ri[1], ri[2], 0, X, Y, Zz, 1]), lage(0, 0, 0, g)), c = far[i]; for (var a = 0; a < 3; a++) c[a] += (PAL[fi][q[4]][a] - c[a]) * (1 - Math.exp(-3 * dt));
          [[5, .50, .40, .10], [8, .78, .78, .04], [11, 1.0, 1.22, 0]].forEach(function (r, ri2) { for (var j = 0; j < r[0]; j++) { var o = r[2] * mix(.25, 1, auf) + (zufall(i * 31 + j * 7 + ri2) - .5) * .14, s = r[1] * (.94 + .12 * zufall(i + j * 3)), h = 1 - ri2 * .05 + (zufall(j + ri2 * 5 + i) - .5) * .08; pet.push([kette(K, dreh(2, (j + ri2 * .5) / r[0] * PI * 2 + i), lage(0, .05, r[3]), dreh(0, PI / 2 - o), lage(0, 0, 0, s, s, s)), c[0] * h, c[1] * h, c[2] * h, .16]); } });
          for (var j = 0; j < 14; j++) { var aa = j * 2.4, rr = .035 * Math.sqrt(j); kn.push([kette(K, lage(cos(aa) * rr, sin(aa) * rr, .15 - rr * .3, .032)), .98, .80, .28, .3]); }
          var e = [fuss[0] - X, fuss[1] - Y, fuss[2] - Zz], l = Math.hypot(e[0], e[1], e[2]), y = [e[0] / l, e[1] / l, e[2] / l], x = norm(kreuz(y, [0, 0, 1])), k = kreuz(x, y), t = .024; stl.push([mul(B, new Float32Array([x[0] * t, x[1] * t, x[2] * t, 0, e[0], e[1], e[2], 0, k[0] * t, k[1] * t, k[2] * t, 0, X, Y, Zz, 1])), .34, .56, .28, .3]);
        });
        for (var i = 0; i < 16; i++) { var w = i / 16 * PI * 2 + .3, an = 1 - Math.pow(1 - clamp((st.alter - .2 - i * .03) / 1, 0, 1), 3), gr = (.55 + .28 * zufall(i)) * an + .001, h = .9 + .25 * zufall(i * 3); bl.push([kette(B, lage(cos(w) * .55, -.05 + .35 * zufall(i * 7), sin(w) * .40 - .05), dreh(1, PI / 2 - w), dreh(0, .55 + .25 * zufall(i * 5) + sin(st.t * 1.2 + i) * .03), lage(0, 0, 0, gr)), .30 * h, .52 * h, .30 * h, .35]); }
        koerper([{ m: m.p, d: pet }, { m: m.l, d: bl }, { m: m.s, d: stl }, { m: m.k, d: kn }, { m: m.t, d: [[kette(B, lage(0, -1.62, 0, 1.08, 1, .95)), .99, .95, .88, .12]] }], { linse: linse(.62, st.asp, b ? .42 : .04, b ? -.02 : .06 - Math.max(0, (st.unten || 0) - .2) * .8), von: [0, .9, (b ? 6.3 : Math.max(6.4, 4.5 / st.asp)) - st.p * 1.1], auf: [0, .32 + st.p * .4, 0], himmel: [1, .97, 1], boden: [.60, .50, .66], radius: 2.7, licht: [-.5, .8, .8] });
      }
    };
  };

  /* ===== FOTO: Unter dem Finger fließt ein zweites Bild hervor ===== */
  S.foto = function (bilder) {
    var K = "in vec2 uv;uniform sampler2D v,d;uniform vec2 px;uniform float dt,k;out vec4 A;\n";
    var adv = einmal("adv", function () { return prog(VOLL, K + "void main(){vec2 q=uv-dt*texture(v,uv).xy;A=texture(d,q)*k;}"); }), div = einmal("div", function () { return prog(VOLL, K + "void main(){float l=texture(v,uv-vec2(px.x,0)).x,r=texture(v,uv+vec2(px.x,0)).x,b=texture(v,uv-vec2(0,px.y)).y,t=texture(v,uv+vec2(0,px.y)).y;A=vec4(.5*(r-l+t-b),0,0,1);}"); });
    var druck = einmal("druck", function () { return prog(VOLL, K + "void main(){float l=texture(v,uv-vec2(px.x,0)).x,r=texture(v,uv+vec2(px.x,0)).x,b=texture(v,uv-vec2(0,px.y)).x,t=texture(v,uv+vec2(0,px.y)).x;A=vec4((l+r+b+t-texture(d,uv).x)*.25,0,0,1);}"); }), grad = einmal("grad", function () { return prog(VOLL, K + "void main(){float l=texture(d,uv-vec2(px.x,0)).x,r=texture(d,uv+vec2(px.x,0)).x,b=texture(d,uv-vec2(0,px.y)).x,t=texture(d,uv+vec2(0,px.y)).x;A=vec4(texture(v,uv).xy-.5*vec2(r-l,t-b),0,1);}"); });
    var tupf = einmal("tupf", function () { return prog(VOLL, K + "uniform vec2 a,b,s;uniform float r,asp,m;void main(){vec2 q=vec2(asp,1.),p=(uv-a)*q,l=(b-a)*q;float h=clamp(dot(p,l)/max(dot(l,l),1e-7),0.,1.);float g=exp(-dot(p-l*h,p-l*h)/r);vec4 o=texture(d,uv);A=m>.5?vec4(min(1.,max(o.x,g*1.25)),0,0,1):o+vec4(s*g,0,0);}"); });
    var zeig = einmal("fotozeig", function () {
      return prog(VOLL, "in vec2 uv;uniform sampler2D a,b,m,v;uniform vec2 fa,fb,px;uniform float ab,bb;out vec4 A;\n" + RAUSCH +
        "void main(){vec2 w=texture(v,uv).xy;float e=texture(m,uv).x;vec2 g=vec2(texture(m,uv+vec2(px.x,0)).x-texture(m,uv-vec2(px.x,0)).x,texture(m,uv+vec2(0,px.y)).x-texture(m,uv-vec2(0,px.y)).x);\n" +
        "float k=smoothstep(.30,.52,e+.10*(vn(uv*9.)-.5)),rand=k*(1.-k)*4.;vec2 q=uv-w*.045-g*.35*rand;vec2 ua=(q-.5)*fa+.5,ub=(q-.5)*fb+.5;ua.y=1.-ua.y;ub.y=1.-ub.y;\n" +
        "vec3 ca=vec3(texture(a,ua+w*.004).r,texture(a,ua).g,texture(a,ua-w*.004).b),cb=texture(b,ub).rgb;vec3 c=mix(ca,mix(ca,cb,bb),k);c+=rand*bb*(.10+.35*max(0.,dot(normalize(g+1e-5),normalize(vec2(-.5,.8)))))*smoothstep(.0,.12,length(g));A=vec4(c,1)*ab;}");
    });
    var G = 128, V = paar(G, G), P = paar(G, G), Q = paar(G, G), M = paar(256, 256), t = [gl.createTexture(), gl.createTexture()], da = [0, 0], fa = [1, 1], tot2 = false, lx = null, ly = 0;
    bilder.forEach(function (url, i) {
      gl.bindTexture(gl.TEXTURE_2D, t[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
      var b = new Image(); b.crossOrigin = "anonymous"; b.onload = function () {
        if (tot2) return; gl.bindTexture(gl.TEXTURE_2D, t[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); fa[i] = b.naturalWidth / b.naturalHeight; da[i] = 1; los(); if (api.fertig) api.fertig();
      }; b.onerror = function () { /* Notfall: Foto als normaler Hintergrund */ if (!tot2 && i === 0) { cv.parentNode.style.background = "url('" + url + "') 50% 50%/cover"; } }; b.src = url;
    });
    function lauf(p, z, setz) { gl.useProgram(p); if (p.u.px) gl.uniform2f(p.u.px, 1 / z.a.w, 1 / z.a.h); setz(p.u); flaeche(p, z.b); z.tausch(); }
    return {
      braucht: true, nach: 2600, ende: function () { tot2 = true; [V, P, Q, M].forEach(weg); t.forEach(function (x) { gl.deleteTexture(x); }); },
      tipp: function (st) { var a = [st.x, 1 - st.y]; lauf(tupf, M, function (u) { tex(tupf, "d", M.a.t, 0); gl.uniform2fv(u.a, a); gl.uniform2fv(u.b, a); gl.uniform1f(u.r, .05); gl.uniform1f(u.asp, st.asp); gl.uniform1f(u.m, 1); }); },
      bild: function (st, dt) {
        gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); var x = st.x, y = 1 - st.y;
        if (st.aktiv) {
          if (lx !== null && Math.hypot(x - lx, y - ly) < .5) {
            var A = [lx, ly], B = [x, y], s = [clamp((x - lx) / Math.max(dt, .008) * .35, -2.2, 2.2), clamp((y - ly) / Math.max(dt, .008) * .35, -2.2, 2.2)];
            lauf(tupf, V, function (u) { tex(tupf, "d", V.a.t, 0); gl.uniform2fv(u.a, A); gl.uniform2fv(u.b, B); gl.uniform2fv(u.s, s); gl.uniform1f(u.r, .008); gl.uniform1f(u.asp, st.asp); gl.uniform1f(u.m, 0); });
            lauf(tupf, M, function (u) { tex(tupf, "d", M.a.t, 0); gl.uniform2fv(u.a, A); gl.uniform2fv(u.b, B); gl.uniform1f(u.r, st.breit ? .022 : .016); gl.uniform1f(u.asp, st.asp); gl.uniform1f(u.m, 1); });
          } lx = x; ly = y;
        } else lx = null;
        lauf(adv, V, function (u) { tex(adv, "v", V.a.t, 0); tex(adv, "d", V.a.t, 1); gl.uniform1f(u.dt, dt); gl.uniform1f(u.k, Math.exp(-2.4 * dt)); }); lauf(div, Q, function () { tex(div, "v", V.a.t, 0); });
        for (var i = 0; i < 12; i++) lauf(druck, P, function () { tex(druck, "v", P.a.t, 0); tex(druck, "d", Q.a.t, 1); }); lauf(grad, V, function () { tex(grad, "v", V.a.t, 0); tex(grad, "d", P.a.t, 1); });
        lauf(adv, M, function (u) { tex(adv, "v", V.a.t, 0); tex(adv, "d", M.a.t, 1); gl.uniform1f(u.dt, dt); gl.uniform1f(u.k, Math.exp(-.10 * dt)); });
        gl.useProgram(zeig); tex(zeig, "a", t[0], 0); tex(zeig, "b", t[1], 1); tex(zeig, "m", M.a.t, 2); tex(zeig, "v", V.a.t, 3); gl.uniform2f(zeig.u.px, 1 / 128, 1 / 128); gl.uniform1f(zeig.u.ab, da[0]); gl.uniform1f(zeig.u.bb, da[1]);
        [["fa", 0], ["fb", 1]].forEach(function (q) { var f = fa[q[1]]; gl.uniform2f(zeig.u[q[0]], st.asp > f ? 1 : st.asp / f, st.asp > f ? f / st.asp : 1); }); flaeche(zeig);
      }
    };
  };

  /* ---------- Ablauf ---------- */
  var akt = null, st = null, lauf = 0, vorher = 0, sicht = true, bis = 0, guete = 1, lang = 0, io = null, tot = false;
  if (gl) { leer = gl.createVertexArray(); cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); tot = true; stopp(); cv.remove(); }); }
  function mass() {
    if (!st) return; var b = cv.clientWidth, h = cv.clientHeight; if (!b || !h) return; var d = Math.min(window.devicePixelRatio || 1, 2) * guete;
    d = Math.min(d, Math.sqrt(3.4e6 / (b * h))); var W = Math.round(b * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    st.w = b; st.h = h; st.dpr = d; st.asp = b / h; st.breit = b / h > .95;
  }
  function schritt(dt) {
    mass(); if (!st.w) return; st.t += dt; st.alter += dt;
    st.aktiv = !!st.zuletzt && performance.now() - st.zuletzt < 160; st.ruhe = false; folge(st, "da", st.zuletzt && performance.now() - st.zuletzt < 350 ? 1 : 0, 9, dt);
    if (!st.aktiv) { st.vx *= Math.exp(-9 * dt); st.vy *= Math.exp(-9 * dt); if (Math.abs(st.vx) < 1e-3) st.vx = 0; if (Math.abs(st.vy) < 1e-3) st.vy = 0; }
    st.dp = st.pz - st.p; st.p += st.dp * (1 - Math.exp(-12 * dt)); st.dp *= (1 - Math.exp(-12 * dt));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); akt.bild(st, dt);
  }
  function runde(jetzt) {
    lauf = 0; if (!akt || !sicht || document.hidden) return; var dt = Math.min(.05, (jetzt - vorher) / 1000 || .016), rest = clamp((bis - performance.now()) / 700, 0, 1);
    /* Zu langsames Gerät: Auflösung senken statt ruckeln */
    if (jetzt - vorher > 26 && jetzt - vorher < 200) { if (++lang > 24 && guete > .72) { guete *= .82; lang = 0; } } else lang = Math.max(0, lang - .25);
    vorher = jetzt; schritt(Math.max(.0001, dt * rest)); if (rest > .01) lauf = requestAnimationFrame(runde); /* läuft weich aus und steht dann still */
  }
  function los() { if (!lauf && akt && sicht && !document.hidden) { vorher = performance.now(); lauf = requestAnimationFrame(runde); } }
  function wecken() { bis = performance.now() + (akt && akt.nach || 1900); los(); }
  function stopp() { if (lauf) cancelAnimationFrame(lauf); lauf = 0; if (akt && akt.ende) akt.ende(); akt = null; if (io) io.disconnect(); }
  function zeiger(e) {
    if (!st) return; var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, n = performance.now(), dt = Math.max(.008, (n - st.zuletzt) / 1000);
    if (n - st.zuletzt < 200) { st.vx = mix(st.vx, clamp((x - st.x) / dt, -8, 8), .4); st.vy = mix(st.vy, clamp((y - st.y) / dt, -8, 8), .4); } st.x = x; st.y = y; st.zuletzt = n; wecken();
  }
  document.addEventListener("visibilitychange", los); addEventListener("resize", los);
  var api = {
    fertig: null, kann: !!gl, leinwand: cv,
    /* Szene in ein Element setzen. Gibt false zurück, wenn das Gerät sie nicht kann. */
    start: function (name, ort, betrieb, bilder) {
      stopp(); if (!gl || tot || !S[name]) return false; ort.prepend(cv);
      try { akt = S[name](bilder); if (akt.braucht && !half) { akt = null; cv.remove(); return false; } } catch (e) { console.error(e); akt = null; cv.remove(); return false; }
      st = { t: 10, alter: 0, x: .5, y: .5, vx: 0, vy: 0, p: 0, pz: 0, dp: 0, zuletzt: 0, name: betrieb, el: ort, schrift: 0, w: 0, h: 0 }; sicht = true;
      /* Das Motiv steht sofort fertig da. Bewegung gibt es erst beim Berühren. */
      st.da = 0; bis = 0; st.alter = 1.85; schritt(.0001); st.t += 6; st.alter = 6; schritt(.02); schritt(.02);
      io = new IntersectionObserver(function (e) { sicht = e[e.length - 1].isIntersecting; los(); }); io.observe(cv); los(); return true;
    },
    zeiger: zeiger, tipp: function (e) { if (akt) { zeiger(e); if (akt.tipp) akt.tipp(st); wecken(); } },
    name: function (n, unten) { if (st) { st.name = n; st.unten = unten || 0; st.schrift++; los(); } }, wahl: function (i) { if (akt && akt.wahl) { akt.wahl(i); wecken(); } }, still: function (i) { if (akt && akt.wahl) { akt.wahl(i); for (var k = 0; k < 30; k++) schritt(.05); } },
    /* Standbild als 2D-Leinwand, für Klappflügel und Bauplan */
    foto: function () { if (!akt || !st.w) return null; schritt(.0001); var c = document.createElement("canvas"); c.width = cv.width; c.height = cv.height; c.getContext("2d").drawImage(cv, 0, 0); return c; },
    _vor: function (s) { for (var i = 0; i < s * 30; i++) schritt(1 / 30); }, _st: function () { return st; }
  };
  return api;
})();
