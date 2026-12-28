// The camera and the light. Paintings and the creatures' cel layer go in; a lit,
// graded frame comes out. One canvas, WebGL2, with a plain 2D fallback.
import { isStill } from './sprite.js';

const VS = `#version 300 es
in vec2 p; out vec2 uv; uniform float fy; void main(){ uv = vec2(p.x*.5+.5, .5+fy*p.y*.5); gl_Position = vec4(p,0.,1.); }`;
const LIB = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec2 res; uniform float t;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.03+7.1)*.3+vn(p*4.1+3.7)*.15; }
float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
`;
// One painting. kind: 0 still, 1 grass field, 2 rooted blades, 3 leaves, 4 water, 5 cloud
const LAYER = LIB + `uniform sampler2D tex; uniform vec4 box; uniform int kind; uniform float a, blur, edge, sat; uniform vec3 tint;
void main(){ vec2 q=(uv*res-box.xy)/box.zw; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) discard; vec2 s=q; float ar=box.z/box.w;
  if(kind==2){ float k=pow(1.-q.y,1.4); s.x+=k*(.0075*sin(t*1.15+q.x*17.)+.0035*sin(t*2.7+q.x*53.)); }
  if(kind==4&&q.y>edge){ float d=(q.y-edge)/(1.-edge), n=vn(vec2(q.x*70./(.35+d*2.),q.y*340./(.5+d)-t*1.1))-.5; float calm=smoothstep(.5,.62,q.y)*.75+.25*smoothstep(.62,.8,q.y); s.x+=n*.009*calm*(.15+d); s.y+=n*.0035*d; }
  if(kind==5){ s+=(vec2(vn(q*5.+t*.05),vn(q*5.+9.-t*.04))-.5)*.008; }
  vec4 c=textureLod(tex,s,blur);
  if(kind==1||kind==3){ float g=smoothstep(.02,.16,(c.g-max(c.r*.86,c.b))/max(c.a,.01));
    if(kind==3){ vec2 d=(vec2(vn(q*vec2(ar,1.)*26.+vec2(t*.5,0.)),vn(q*vec2(ar,1.)*26.+vec2(4.,t*.42)))-.5)*.0042*smoothstep(.75,.2,q.y); c=mix(c,textureLod(tex,s+d,blur),g); }
    // wind crossing the grass is seen as light: long bands of blades turning over
    float dep=smoothstep(.66,1.,q.y); vec2 w=vec2(q.x*ar*mix(5.,2.2,dep),q.y*mix(34.,13.,dep)); float gust=smoothstep(.5,.78,fb(w+vec2(-t*.62,t*.16)))*smoothstep(.62,.72,q.y);
    float cs=smoothstep(.42,.62,fb(vec2(q.x*ar*1.5-t*.022,q.y*5.+t*.006)+3.));
    c.rgb*=1.+g*gust*(kind==1?.2:.1); if(kind==1) c.rgb*=mix(vec3(1.),vec3(.66,.8,.92),(1.-cs)*.62*smoothstep(.6,.7,q.y)); }
  if(kind==4&&q.y>edge){ float d=(q.y-edge)/(1.-edge), sp=vn(vec2(q.x*150./(.4+d),q.y*560./(.4+d)-t*1.6)); c.rgb+=vec3(1.,.72,.5)*smoothstep(.86,.97,sp)*exp(-pow((q.x-.645)*4.2,2.))*(.75-d*.45); }
  c.rgb=mix(vec3(lum(c.rgb)),c.rgb,sat)*tint; o=c*a; }`;
// Lights the creatures as if they stood in the painting.
const CEL = LIB + `uniform sampler2D bg, cel; uniform vec2 sun; uniform vec3 key, fill, rim; uniform float dapple, water, k; uniform vec4 lamp;
float leaf(vec2 p){ p+=vec2(sin(t*.35)*.012,cos(t*.28)*.008); return smoothstep(.44,.6,fb(p*vec2(9.,11.)+vec2(p.y*3.,0.))); }
void main(){ vec3 b=texture(bg,uv).rgb; vec2 px=1./res;
  if(water>0.&&uv.y>water){ float d=uv.y-water; vec2 r=vec2(uv.x+(vn(vec2(uv.x*60.,uv.y*260.-t*1.3))-.5)*.02*(.4+d*8.), water-d*1.05); vec4 m=textureLod(cel,r,1.); float f=.68*exp(-d*3.4); b=mix(b,(m.rgb/max(m.a,.01))*fill*.95,m.a*f); }
  vec4 c=texture(cel,uv); if(c.a<.004){ o=vec4(b,1.); return; } vec3 col=c.rgb/c.a; vec2 L=lamp.w>0.?normalize((lamp.xy-uv)*res):sun;
  float hi=max(col.r,max(col.g,col.b)), who=smoothstep(.17,.28,(hi-min(col.r,min(col.g,col.b)))/max(hi,.01)); vec3 fil=mix(fill,vec3(.86,.77,.71),who*.75); float line=smoothstep(.2,.55,lum(col)), dp=mix(1.,leaf(uv*vec2(res.x/res.y,1.)),dapple*(1.-who*.75)), li=mix(1.,dp,.55);
  if(lamp.w>0.){ float d=length((uv-lamp.xy)*vec2(res.x/res.y,1.)); li=exp(-d*d*lamp.z); }
  float core=clamp(c.a-textureLod(cel,uv+L*px*k*15.,3.2).a,0.,1.), back=clamp(c.a-textureLod(cel,uv-L*px*k*17.,3.4).a,0.,1.);
  vec3 lit=mix(fil,key,li); col*=mix(vec3(1.),lit,mix(.55,1.,line)); col*=mix(vec3(1.),fil,back*.75);
  col+=rim*core*line*li*.13; col=mix(col,min(col,vec3(.957,.925,.85)),line*.9); float r=clamp(c.a-textureLod(cel,uv+L*px*k*2.6,0.).a,0.,1.); col+=rim*r*line*mix(.15,.5,li);
  float e=1.-textureLod(cel,uv,3.).a; col=mix(col,textureLod(bg,uv,5.).rgb,e*.2*line);
  o=vec4(mix(b,col,c.a),1.); }`;
const OVER = LIB + `uniform sampler2D a, b; uniform float m, dir; void main(){ vec4 A=texture(a,uv), B=texture(b,uv); float x=dir>0.?uv.x:1.-uv.x; float e=m*1.5-.25+(fb(uv*vec2(5.,4.))-.5)*.34+(vn(uv*vec2(19.,13.))-.5)*.06+(vn(uv*vec2(90.,70.))-.5)*.012; float k=smoothstep(e+.05,e-.05,x); float wet=smoothstep(.09,0.,abs(x-e)); o=vec4(mix(A.rgb,B.rgb,k)*(1.-wet*.12)+vec3(1.,.97,.88)*wet*.16,1.); }`;
const GLOW = LIB + `uniform sampler2D s; uniform vec2 src; uniform float rays, thr; void main(){ vec3 c=textureLod(s,uv,2.).rgb, g=c*smoothstep(thr,1.02,lum(c)); vec3 r=vec3(0.); if(rays>0.){ vec2 d=(src-uv)/26., q=uv+d*vn(uv*res*.5); float w=1.; for(int i=0;i<26;i++){ vec2 z=clamp(q,vec2(.002),vec2(.998)); vec3 v=textureLod(s,z,3.).rgb; r+=v*smoothstep(.62,.95,lum(v))*w; q+=d; w*=.955; } r*=rays/15.; } o=vec4(g,1.)+vec4(r*.8,0.); }`;
const BLUR = LIB + `uniform sampler2D s; uniform vec2 d; void main(){ vec3 c=texture(s,uv).rgb*.2; float w[4]=float[4](.17,.12,.07,.04); for(int i=0;i<4;i++){ vec2 q=d*(float(i)*1.7+1.); c+=(texture(s,uv+q).rgb+texture(s,uv-q).rgb)*w[i]; } o=vec4(c,1.); }`;
const GRADE = LIB + `uniform sampler2D s, g; uniform vec3 warm, cool; uniform vec2 src; uniform float bloom, rays, dim; uniform vec4 veil; uniform vec3 vcol; uniform vec2 top; void main(){ vec3 c=texture(s,uv).rgb, b=texture(g,uv).rgb; c=1.-(1.-c)*(1.-b*bloom);
  vec2 p=(uv-src)*vec2(res.x/res.y,1.); float f=exp(-dot(p,p)*1.15); c=1.-(1.-c)*(1.-warm*f*.34); c*=mix(vec3(1.),cool,smoothstep(.55,1.75,length(p))*.5);
  // the shade the controls sit in: leaf-edged, and part of the picture
  vec2 a=uv*vec2(res.x/res.y,1.); float n=(fb(a*3.2+vec2(t*.02,0.))-.5)*.3+(fb(a*11.+vec2(0.,t*.05))-.5)*.09; float vs=max(smoothstep(veil.y,veil.x,uv.x+n*(veil.y-veil.x)*1.4),smoothstep(veil.z,veil.w,uv.y+n*(veil.w-veil.z)*1.4)); vs=max(vs,smoothstep(top.x,0.,uv.y+n*top.x)*top.y);
  c=mix(c,c*vcol+vcol*vcol*.025,vs);
  float l=lum(c); c=mix(c,c*c*(3.-2.*c),.16); c=mix(vec3(lum(c)),c,1.05); c+=(h1(uv*res+fract(t)*91.)-.5)*.016; o=vec4(c*(1.-dim),1.); }`;

export const cover = (w, h, fx = .5, fy = 1, W = 2400, H = 1350) => { const k = Math.max(w / W, h / H); return { k, x: (w - W * k) * fx, y: (h - H * k) * fy, w: W * k, h: H * k }; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

const NOVEIL = { box: [-2, -1, 2, 3], col: [1, 1, 1], top: [.1, 0] };
export class Film {
  constructor(canvas) {
    this.c = canvas; this.t = 7; this.img = {}; this.cap = 1.5; this.slow = 0; this.cam = [0, 0]; this.fine = true;
    const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    this.cels = [0, 1, 2].map(() => { const e = document.createElement('canvas'); return { e, x: e.getContext('2d'), tex: null }; });
    if (!g) { this.x = canvas.getContext('2d'); return; }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); });
    this.setup();
  }
  setup() {
    const g = this.g, sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(s)); return s; };
    const prog = fs => { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, fs)); g.bindAttribLocation(p, 0, 'p'); g.linkProgram(p); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const a = g.getActiveUniform(p, i); u[a.name] = [g.getUniformLocation(p, a.name), a.type]; } return { p, u }; };
    this.p = Object.fromEntries(Object.entries({ LAYER, CEL, OVER, GLOW, BLUR, GRADE }).map(([k, v]) => [k, prog(v)]));
    const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); for (const c of this.cels) c.tex = this.tex(); for (const n in this.img) this.img[n].tex = null; this.w = 0; this.size();
  }
  tex(mip = true) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; }
  load(name) { const o = this.img[name] ||= {}; if (!o.el) { o.el = new Image(); o.el.decoding = 'async'; o.p = new Promise(r => { o.el.onload = () => { o.ok = true; r(); }; o.el.onerror = r; }); o.el.src = this.url(name); } return o; }
  url(n) { return `art/${n}.webp`; }
  target(w, h) { const g = this.g, tex = this.tex(); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0); return { tex, f, w, h }; }
  size() {
    const w = innerWidth, h = innerHeight, d = Math.min(this.cap, devicePixelRatio || 1, 2300 / Math.max(w, h)); if (this.w === w && this.h === h && this.d === d) return; Object.assign(this, { w, h, d }); const W = this.W = Math.round(w * d), H = this.H = Math.round(h * d);
    this.c.width = W; this.c.height = H; for (const c of this.cels) { c.e.width = W; c.e.height = H; } const g = this.g; if (!g) return;
    for (const f of Object.values(this.fb || {})) { g.deleteTexture(f.tex); g.deleteFramebuffer(f.f); } const q = 4; this.fb = { bg: this.target(W, H), a: this.target(W, H), b: this.target(W, H), c: this.target(W, H), g1: this.target(W / q | 0, H / q | 0), g2: this.target(W / q | 0, H / q | 0) };
  }
  // A cleared drawing surface in CSS pixels.
  cel(i) { const { e, x } = this.cels[i]; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, e.width, e.height); x.setTransform(this.d, 0, 0, this.d, 0, 0); x.dpr = this.d; return x; }
  use(name, to, u, tex = {}) {
    const g = this.g, { p, u: loc } = this.p[name]; g.useProgram(p); g.bindFramebuffer(g.FRAMEBUFFER, to ? to.f : null); g.viewport(0, 0, to ? to.w : this.W, to ? to.h : this.H); let n = 0;
    for (const [k, v] of Object.entries({ res: [this.W, this.H], t: this.t, fy: to ? 1 : -1, ...u })) { const l = loc[k]; if (!l) continue; if (l[1] === g.INT) g.uniform1i(l[0], v); else if (typeof v === 'number') g.uniform1f(l[0], v); else g[`uniform${v.length}fv`](l[0], v); }
    for (const k in tex) if (loc[k]) { g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, tex[k]); g.uniform1i(loc[k][0], n++); } g.drawArrays(g.TRIANGLES, 0, 3);
  }
  // Offscreen pictures keep their first row at the top, like an image; only the screen is flipped (fy).
  mips(f) { const g = this.g; g.bindTexture(g.TEXTURE_2D, f.tex); g.generateMipmap(g.TEXTURE_2D); }
  layers(sc, to, front) {
    const g = this.g; g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    for (const l of sc.layers) { if (!!l.front !== front || (l.when && !l.when())) continue; const o = this.load(l.img); if (!o.ok) continue; if (!o.tex) { o.tex = this.tex(); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, o.el); g.generateMipmap(g.TEXTURE_2D); }
      const b = l.box(this.w, this.h, this.t), dep = l.depth || 0, x = b.x - this.cam[0] * dep, y = b.y - this.cam[1] * dep * .5; this.use('LAYER', to, { box: [x, y, b.w, b.h].map(v => v * this.d), kind: l.kind || 0, a: l.a ?? 1, blur: l.blur || 0, edge: l.edge || 0, sat: l.sat ?? .84, tint: l.tint || [1, 1, 1] }, { tex: o.tex }); }
    g.disable(g.BLEND);
  }
  upload(i) { const g = this.g, c = this.cels[i]; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, c.tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c.e); g.generateMipmap(g.TEXTURE_2D); return c.tex; }
  light(sc, bg, cel, to) { const L = sc.light, s = L.sun, m = Math.hypot(...s); this.use('CEL', to, { sun: [s[0] / m, s[1] / m], key: rgb(L.key), fill: rgb(L.fill), rim: rgb(L.rim), dapple: L.dapple || 0, water: L.water ? L.water(this.w, this.h) / this.h : 0, lamp: L.lamp ? L.lamp(this.w, this.h) : [0, 0, 0, 0], k: this.d }, { bg: bg.tex, cel }); }
  shot(sc, i, to) { const F = this.fb; this.layers(sc, F.bg, false); this.mips(F.bg); this.light(sc, F.bg, this.upload(i), to); }
  // now/was: scenes; m: 0..1 progress of the change; the third cel is whoever is flying between them
  frame(dt, now, was, m, dir, flying, dim = 0, veil = NOVEIL) { // a new scene wipes in from dir
    if (!isStill()) this.t += dt; if (this.lost) return; if (!this.g) return this.plain(now, flying, veil);
    const F = this.fb, g = this.g; this.shot(now, 0, F.a); this.layers(now, F.a, true); let out = F.a;
    if (was) { this.shot(was, 1, F.b); this.layers(was, F.b, true); this.mips(F.a); this.mips(F.b); this.use('OVER', F.c, { m, dir }, { a: F.b.tex, b: F.a.tex }); out = F.c; }
    if (flying) { this.mips(out); const to = out === F.a ? F.b : F.a; this.light(now, out, this.upload(2), to); out = to; }
    this.mips(out); const L = now.light, src = L.src(this.w, this.h), s = [src[0] / this.w, src[1] / this.h];
    this.use('GLOW', F.g1, { src: s, rays: this.fine ? L.rays || 0 : 0, thr: L.thr ?? .78 }, { s: out.tex }); this.use('BLUR', F.g2, { d: [1.5 / F.g1.w, 0] }, { s: F.g1.tex }); this.use('BLUR', F.g1, { d: [0, 1.5 / F.g1.h] }, { s: F.g2.tex });
    this.use('GRADE', null, { warm: rgb(L.warm), cool: rgb(L.cool), src: s, bloom: L.bloom ?? .3, dim, veil: veil.box, vcol: veil.col, top: veil.top }, { s: out.tex, g: F.g1.tex }); 
  }
  // Drop resolution, then rays, if this machine cannot keep up.
  pace(raf) { if (document.hidden || raf <= 0) return; this.slow = this.slow * .97 + (raf > .045 ? 1 : 0) * .03; if (this.slow > .7 && this.t > 12 && this.d > .75) { this.slow = 0; if (this.d > 1) this.cap = 1; else if (this.fine) this.fine = false; else this.cap = .75; this.size(); } }
  plain(sc, flying, veil) { const x = this.x; x.setTransform(this.d, 0, 0, this.d, 0, 0); for (const front of [false, true]) { for (const l of sc.layers) if (!!l.front === front && !(l.when && !l.when())) { const o = this.load(l.img), b = l.box(this.w, this.h, this.t); if (o.ok) x.drawImage(o.el, b.x, b.y, b.w, b.h); } if (!front) for (const i of flying ? [0, 2] : [0]) x.drawImage(this.cels[i].e, 0, 0, this.w, this.h); }
    const v = veil.box, c = veil.col.map(n => n * 90 | 0), w = this.w, h = this.h, shade = (g) => { g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(1, `rgba(${c},.68)`); x.fillStyle = g; x.fillRect(0, 0, w, h); }; if (v[0] > -1) shade(x.createLinearGradient(v[1] * w, 0, v[0] * w, 0)); if (v[2] < 1) shade(x.createLinearGradient(0, v[2] * h, 0, v[3] * h)); }
}
