// A tiny 3D engine: instanced low-poly shapes, sun, planar shadows, fog and a gradient sky.
'use strict';
const V3D = (() => {
  let gl, prog, sky, U = {}, SU = {}, meshes = {}, lists = {}, quadVao;
  const hexes = {}, hex = c => hexes[c] || (hexes[c] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255));
  function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
  function trs(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {   // rotation order: y, x, z
    const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
    return new Float32Array([(c * e + d * b * f) * sx, a * f * sx, (-d * e + c * b * f) * sx, 0, (-c * f + d * b * e) * sy, a * e * sy, (d * f + c * b * e) * sy, 0, d * a * sz, -b * sz, c * a * sz, 0, x, y, z, 1]);
  }
  const VS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 c; layout(location=5) in vec4 d; layout(location=6) in vec4 k;
  uniform mat4 uVP; uniform vec3 uSun; uniform float uShadow; out vec3 vN; out vec3 vW; out vec4 vC;
  void main(){ mat4 m = mat4(a,b,c,d); vec4 w = m*vec4(p,1.); vec3 s = vec3(dot(a,a),dot(b,b),dot(c,c)); vN = mat3(m)*(n/max(s,vec3(1e-6)));
    if(uShadow>.5){ float h=max(w.y,0.); w.xz -= uSun.xz/uSun.y*h; w.y=.04; } vW=w.xyz; vC=k; gl_Position=uVP*w; }`;
  const FS = `#version 300 es
  precision highp float; in vec3 vN; in vec3 vW; in vec4 vC; out vec4 o;
  uniform vec3 uSun,uCam,uFog,uTop,uSunC; uniform float uShadow,uFx,uNight,uO,uFar;
  float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); }
  void main(){
    float dist=length(vW-uCam), f=smoothstep(uFar*.38,uFar,dist);
    if(uShadow>.5){ o=vec4(.03,.02,.10,.42*(1.-f)); return; }
    if(uFx>.5){ o=vec4(vC.rgb,vC.a*(1.-f)); return; }
    vec3 n=normalize(vN), v=normalize(uCam-vW), c=vC.rgb; int k=int(vC.a+.5);
    float l=max(dot(n,uSun),0.); vec3 amb=mix(uFog*.56,uTop*.5+vec3(.24),n.y*.5+.5), r=c*(amb+uSunC*l);
    if(k==1) r=c;
    if(k==2 && abs(n.y)<.5){ float u=abs(n.x)>abs(n.z)?vW.z-uO:vW.x; vec2 g=vec2(u/2.6,vW.y/3.1), q=fract(g); float h=hs(floor(g)+floor(vC.r*40.));
      if(q.x>.2&&q.x<.8&&q.y>.22&&q.y<.78){ vec3 glass=mix(uTop*.45,uFog,.35+.4*h); r=h>1.-uNight?mix(vec3(1.,.82,.45),vec3(.55,.9,1.),step(.93,h)):glass; } }
    if(k==4) r=mix(c,uFog*1.05,.18+.7*pow(1.-max(dot(n,v),0.),2.5));
    if(k==5){ vec3 hv=normalize(uSun+v); r+=uSunC*pow(max(dot(n,hv),0.),48.)*.8; r=mix(r,uFog,.32*pow(1.-max(dot(n,v),0.),3.)); }
    o=vec4(mix(r,uFog,f),1.);
  }`;
  const SV = `#version 300 es
  layout(location=0) in vec2 p; out vec2 q; void main(){ q=p; gl_Position=vec4(p,.9999,1.); }`;
  const SF = `#version 300 es
  precision highp float; in vec2 q; out vec4 o; uniform vec3 uF,uR,uUp,uTop,uFog,uDisk,uDiskC; uniform vec2 uT; uniform float uNight;
  void main(){ vec3 d=normalize(uF+uR*q.x*uT.x+uUp*q.y*uT.y); float h=clamp(d.y*2.1+.02,0.,1.); vec3 c=mix(uFog,uTop,pow(h,.62)); float s=dot(d,normalize(uDisk));
    c=mix(c,uDiskC,smoothstep(.9962,.9969,s)); c+=uDiskC*pow(max(s,0.),22.)*.32;
    vec2 g=floor(d.xy/max(-d.z,.1)*70.); float st=fract(sin(dot(g,vec2(41.3,289.1)))*45758.5); if(st>.992&&d.y>.05) c+=vec3(.7)*uNight; o=vec4(c,1.); }`;
  function program(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s.trim()); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p; }
  function bevel(b, shape) {
    const P = [], N = [], I = [], id = (a, s) => a * 8 + (s[0] > 0 ? 1 : 0) + (s[1] > 0 ? 2 : 0) + (s[2] > 0 ? 4 : 0);
    for (let a = 0; a < 3; a++) for (let q = 0; q < 8; q++) { const s = [q & 1 ? 1 : -1, q & 2 ? 1 : -1, q & 4 ? 1 : -1], p = s.map((v, i) => v * (i === a ? .5 : .5 - b)); P.push(...(shape ? shape(p) : p)); N.push(...s.map((v, i) => i === a ? v : 0)); }
    const S = [-1, 1], at = (a, va, bb, vb, c, vc) => { const s = []; s[a] = va; s[bb] = vb; s[c] = vc; return s; };
    for (let a = 0; a < 3; a++) { const b1 = (a + 1) % 3, c = (a + 2) % 3; for (const s of S) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => id(a, at(a, s, b1, u, c, v))); I.push(q[0], q[1], q[2], q[0], q[2], q[3]); } for (const s of S) for (const u of S) { const q = [id(a, at(a, s, b1, u, c, -1)), id(b1, at(a, s, b1, u, c, -1)), id(b1, at(a, s, b1, u, c, 1)), id(a, at(a, s, b1, u, c, 1))]; I.push(q[0], q[1], q[2], q[0], q[2], q[3]); } }
    for (let q = 0; q < 8; q++) I.push(q, 8 + q, 16 + q); return [P, N, I];
  }
  function turn(axis, n, cone) {
    const P = [], N = [], I = [], put = (h, r, a, nh, nr) => { const c = Math.cos(a), s = Math.sin(a); if (axis) { P.push(c * r, h, s * r); N.push(c * nr, nh, s * nr); } else { P.push(h, c * r, s * r); N.push(nh, c * nr, s * nr); } return P.length / 3 - 1; };
    for (let i = 0; i < n; i++) { const a = i / n * 6.28318, b = (i + 1) / n * 6.28318, t = cone ? .001 : .5, y = cone ? .45 : 0; let q = [put(-.5, .5, a, y, 1), put(-.5, .5, b, y, 1), put(.5, t, b, y, 1), put(.5, t, a, y, 1)]; I.push(q[0], q[1], q[2], q[0], q[2], q[3]); for (const s of cone ? [-1] : [-1, 1]) I.push(put(s * .5, 0, 0, s, 0), put(s * .5, .5, a, s, 0), put(s * .5, .5, b, s, 0)); }
    return [P, N, I];
  }
  function sphere(n, m) { const P = [], I = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, b = j / m * 3.14159; P.push(Math.sin(b) * Math.cos(a) * .5, Math.cos(b) * .5, Math.sin(b) * Math.sin(a) * .5); if (i < n && j < m) { const k = j * (n + 1) + i; I.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); } } return [P, P.map(v => v * 2), I]; }
  function mesh(name, [P, N, I]) {
    const buf = (d, t = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; }, m = { n: I.length, vao: gl.createVertexArray() };
    gl.bindVertexArray(m.vao); buf(new Float32Array(P)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); buf(new Float32Array(N)); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); buf(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER);
    m.inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.inst); for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
    gl.bindVertexArray(null); meshes[name] = m; for (const l of ['ground', 'solid', 'fx']) (lists[l] = lists[l] || {})[name] = { d: new Float32Array(20 * 64), n: 0 };
  }
  function init(cv) {
    gl = cv.getContext('webgl2', { antialias: true, stencil: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
    prog = program(VS, FS); sky = program(SV, SF); const un = (p, l) => Object.fromEntries(l.map(k => [k, gl.getUniformLocation(p, k)]));
    U = un(prog, ['uVP', 'uSun', 'uCam', 'uFog', 'uTop', 'uSunC', 'uShadow', 'uFx', 'uNight', 'uO', 'uFar']); SU = un(sky, ['uF', 'uR', 'uUp', 'uTop', 'uFog', 'uDisk', 'uDiskC', 'uT', 'uNight']);
    mesh('box', bevel(.012)); mesh('soft', bevel(.13)); mesh('cab', bevel(.07, p => [p[0] * (p[1] > 0 ? .8 : 1), p[1], p[2] * (p[1] > 0 ? .62 : 1)])); mesh('cyl', turn(0, 14)); mesh('post', turn(1, 10)); mesh('cone', turn(1, 9, 1)); mesh('ball', sphere(12, 8));
    quadVao = gl.createVertexArray(); gl.bindVertexArray(quadVao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return true;
  }
  // put(list, mesh, parent matrix or null, x, y, z, sizes, colour, look, rotation) — look: 0 matt, 1 glowing, 2 windows, 4 glass, 5 car paint; for 'fx' it is the opacity
  function put(list, name, M, x, y, z, sx, sy, sz, col, look = 0, rx = 0, ry = 0, rz = 0) {
    const L = lists[list][name]; if ((L.n + 1) * 20 > L.d.length) { const d = new Float32Array(L.d.length * 2); d.set(L.d); L.d = d; }
    const m = trs(x, y, z, rx, ry, rz, sx, sy, sz), o = L.n++ * 20; L.d.set(M ? mul(M, m) : m, o); const c = typeof col === 'string' ? hex(col) : col; L.d[o + 16] = c[0]; L.d[o + 17] = c[1]; L.d[o + 18] = c[2]; L.d[o + 19] = look;
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function render(w, h, cam, env) {   // cam: eye, at, fov, roll
    const f = nrm(sub(cam.at, cam.eye)); let r = nrm(crs(f, [Math.sin(cam.roll || 0), Math.cos(cam.roll || 0), 0])), u = crs(r, f); const t = Math.tan(cam.fov / 2), as = w / h, N = .3, F = 420;
    const V = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dt3(r, cam.eye), -dt3(u, cam.eye), dt3(f, cam.eye), 1]), P = new Float32Array([1 / (t * as), 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, (F + N) / (N - F), -1, 0, 0, 2 * F * N / (N - F), 0]), VP = mul(P, V);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.useProgram(sky); gl.uniform3fv(SU.uF, f); gl.uniform3fv(SU.uR, r); gl.uniform3fv(SU.uUp, u); gl.uniform3fv(SU.uTop, env.top); gl.uniform3fv(SU.uFog, env.fog); gl.uniform3fv(SU.uDisk, [-.18, .2, -1]); gl.uniform3fv(SU.uDiskC, env.disk); gl.uniform2f(SU.uT, t * as, t); gl.uniform1f(SU.uNight, env.night); gl.bindVertexArray(quadVao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
    gl.useProgram(prog); gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uSun, nrm([-.32, .8, -.3])); gl.uniform3fv(U.uCam, cam.eye); gl.uniform3fv(U.uFog, env.fog); gl.uniform3fv(U.uTop, env.top); gl.uniform3fv(U.uSunC, env.sun); gl.uniform1f(U.uNight, env.night); gl.uniform1f(U.uO, env.o); gl.uniform1f(U.uFar, env.far);
    const go = (list, shadow, fx) => { gl.uniform1f(U.uShadow, shadow ? 1 : 0); gl.uniform1f(U.uFx, fx ? 1 : 0); for (const k in meshes) { const L = lists[list][k], m = meshes[k]; if (!L.n) continue; gl.bindVertexArray(m.vao); if (!shadow) { gl.bindBuffer(gl.ARRAY_BUFFER, m.inst); gl.bufferData(gl.ARRAY_BUFFER, L.d.subarray(0, L.n * 20), gl.STREAM_DRAW); } gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, L.n); } };
    go('ground'); go('solid');
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); go('solid', 1); gl.disable(gl.STENCIL_TEST); go('fx', 0, 1); gl.depthMask(true); gl.disable(gl.BLEND);
    for (const l in lists) for (const k in lists[l]) lists[l][k].n = 0;
  }
  return { init, put, render, trs, mul, hex };
})();
