// The camera and the light. Paintings and the creatures' cel layer go in; a lit,
// graded frame comes out. One canvas, WebGL2, with a plain 2D fallback.
import { isStill } from './sprite.js';

const VS = `#version 300 es
in vec2 p; out vec2 uv; uniform float fy; void main(){ uv = vec2(p.x*.5+.5, .5+fy*p.y*.5); gl_Position = vec4(p,0.,1.); }`;
const LIB = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec2 res; uniform float t;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
uniform sampler2D nz; float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return textureLod(nz,(i+f+.5)/256.,0.).r; } vec2 vn2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return textureLod(nz,(i+f+.5)/256.,0.).rg; } // one look-up in a tile of noise
uniform sampler2D fz; float fb(vec2 p){ return textureLod(fz,p/32.,0.).r; } // cloudy noise, three layers deep, worked out once by BAKE
float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
`;
const BAKE = LIB + `float w(vec2 p, float n){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 a=mod(i,n), b=mod(i+1.,n); vec4 k=vec4(texelFetch(nz,ivec2(a),0).r,texelFetch(nz,ivec2(b.x,a.y),0).r,texelFetch(nz,ivec2(a.x,b.y),0).r,texelFetch(nz,ivec2(b),0).r); return mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y); }
void main(){ vec2 p=gl_FragCoord.xy/16.; o=vec4(w(p,32.)*.55+w(p*2.+vec2(7.,3.),64.)*.3+w(p*4.+vec2(3.,11.),128.)*.15); }`;
// One painting. kind: 0 still, 1 grass field, 2 rooted blades, 3 leaves, 4 water, 5 cloud
const LAYER = LIB + `uniform sampler2D tex; uniform vec4 box; uniform int kind; uniform float a, blur, edge, sat, rot; uniform vec3 tint; uniform vec4 clip, haze;
void main(){ vec2 P=uv*res, q=(P-box.xy)/box.zw; if(P.x<clip.x||P.x>clip.y) discard; if(rot!=0.){ vec2 d=(q-.5)*box.zw; float C=cos(rot), S=sin(rot); q=vec2(d.x*C+d.y*S,d.y*C-d.x*S)/box.zw+.5; } if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) discard; vec2 s=q; float ar=box.z/abs(box.w); if(kind==6) s.x+=(vn(vec2(uv.x*50.,uv.y*330.-t*1.3))-.5)*.09*(1.2-q.y);
  if(kind==2){ float k=pow(1.-q.y,1.4); s.x+=k*(.0075*sin(t*1.15+q.x*17.)+.0035*sin(t*2.7+q.x*53.)); }
  if(kind==4&&q.y>edge){ float d=(q.y-edge)/(1.-edge), n=vn(vec2(q.x*70./(.35+d*2.),q.y*340./(.5+d)-t*1.1))-.5; float calm=smoothstep(.5,.62,q.y)*.75+.25*smoothstep(.62,.8,q.y); s.x+=n*.009*calm*(.15+d); s.y+=n*.0035*d; }
  if(kind==5){ s+=(vn2(q*5.+t*.05)-.5)*.008; }
  vec4 c=textureLod(tex,s,blur);
  if(kind==1||kind==3){ float g=smoothstep(.02,.16,(c.g-max(c.r*.86,c.b))/max(c.a,.01));
    if(kind==3&&q.y<.75&&g>0.){ vec2 d=(vn2(q*vec2(ar,1.)*26.+vec2(t*.5,t*.3))-.5)*.0042*smoothstep(.75,.2,q.y); c=mix(c,textureLod(tex,s+d,blur),g); }
    // wind crossing the grass is seen as light: long bands of blades turning over
    if(q.y>.6){ float dep=smoothstep(.66,1.,q.y); vec2 w=vec2(q.x*ar*mix(5.,2.2,dep),q.y*mix(34.,13.,dep)); float gust=smoothstep(.5,.78,fb(w+vec2(-t*.62,t*.16)))*smoothstep(.62,.72,q.y); c.rgb*=1.+g*gust*(kind==1?.2:.1);
      if(kind==1){ float cs=smoothstep(.42,.62,fb(vec2(q.x*ar*1.5-t*.022,q.y*5.+t*.006)+3.)); c.rgb*=mix(vec3(1.),vec3(.66,.8,.92),(1.-cs)*.62*smoothstep(.6,.7,q.y)); } } }
  if(kind==4&&q.y>edge){ float d=(q.y-edge)/(1.-edge), sp=vn(vec2(q.x*150./(.4+d),q.y*560./(.4+d)-t*1.6)); c.rgb+=vec3(1.,.72,.5)*smoothstep(.86,.97,sp)*exp(-pow((q.x-.645)*4.2,2.))*(.75-d*.45); }
  c.rgb=mix(vec3(lum(c.rgb)),c.rgb,sat)*tint; c.rgb=mix(c.rgb,haze.rgb*c.a,haze.a); o=c*a*(1.-smoothstep(clip.z-clip.w,clip.z,P.y)); }`;
// Lights the creatures as if they stood in the painting.
const CEL = LIB + `uniform sampler2D bg, cel; uniform vec2 sun; uniform vec3 key, fill, rim; uniform float dapple, water, k; uniform vec4 lamp; uniform vec2 off;
float leaf(vec2 p){ p+=vec2(sin(t*.35)*.012,cos(t*.28)*.008); return smoothstep(.44,.6,fb(p*vec2(9.,11.)+vec2(p.y*3.,0.))); }
void main(){ vec2 at=uv+off; vec4 c=texture(cel,at); vec2 px=1./res; vec3 rc=vec3(0.); float ra=0.; // rc, ra: their reflection in the water
  if(water>0.&&uv.y>water){ float d=uv.y-water; vec2 r=vec2(uv.x+(vn(vec2(uv.x*60.,uv.y*260.-t*1.3))-.5)*.02*(.4+d*8.), water-d*1.05); vec4 m=textureLod(cel,r+off,1.); ra=m.a*.68*exp(-d*3.4); rc=(m.rgb/max(m.a,.01))*fill*.95; }
  if(c.a<.004){ if(ra<.004) discard; o=vec4(rc*ra,ra); return; } vec3 col=c.rgb/c.a; vec2 L=lamp.w>0.?normalize((lamp.xy-uv)*res):sun;
  float hi=max(col.r,max(col.g,col.b)), who=smoothstep(.17,.28,(hi-min(col.r,min(col.g,col.b)))/max(hi,.01)); vec3 fil=mix(fill,vec3(.86,.77,.71),who*.75); float line=smoothstep(.2,.55,lum(col)), dp=dapple>0.?mix(1.,leaf(uv*vec2(res.x/res.y,1.)),dapple*(1.-who*.75)):1., li=mix(1.,dp,.55);
  if(lamp.w>0.){ float d=length((uv-lamp.xy)*vec2(res.x/res.y,1.)); li=exp(-d*d*lamp.z); }
  float core=clamp(c.a-textureLod(cel,at+L*px*k*15.,3.2).a,0.,1.), back=clamp(c.a-textureLod(cel,at-L*px*k*17.,3.4).a,0.,1.);
  vec3 lit=mix(fil,key,li); col*=mix(vec3(1.),lit,mix(.55,1.,line)); col*=mix(vec3(1.),fil,back*.75);
  col+=rim*core*line*li*.13; col=mix(col,min(col,vec3(.957,.925,.85)),line*.9); float r=clamp(c.a-textureLod(cel,at+L*px*k*2.6,0.).a,0.,1.); col+=rim*r*line*mix(.15,.5,li);
  float e=1.-textureLod(cel,at,3.).a; col=mix(col,textureLod(bg,uv,3.).rgb,e*.2*line);
  o=vec4(mix(rc*ra,col,c.a),1.-(1.-c.a)*(1.-ra)); }`;
const OVER = LIB + `uniform sampler2D a, b; uniform float m, dir; void main(){ vec4 A=texture(a,uv), B=texture(b,uv); float x=dir>0.?uv.x:1.-uv.x; float e=m*1.5-.25+(fb(uv*vec2(5.,4.))-.5)*.34+(vn(uv*vec2(19.,13.))-.5)*.06+(vn(uv*vec2(90.,70.))-.5)*.012; float k=smoothstep(e+.05,e-.05,x); float wet=smoothstep(.09,0.,abs(x-e)); o=vec4(mix(A.rgb,B.rgb,k)*(1.-wet*.12)+vec3(1.,.97,.88)*wet*.16,1.); }`;
const GLOW = LIB + `uniform sampler2D s; uniform vec2 src; uniform float rays, thr; void main(){ vec3 c=textureLod(s,uv,2.).rgb, g=c*smoothstep(thr,1.02,lum(c)); vec3 r=vec3(0.); if(rays>0.){ vec2 d=(src-uv)/17., q=uv+d*vn(uv*res*.5); float w=1.; for(int i=0;i<17;i++){ vec2 z=clamp(q,vec2(.002),vec2(.998)); vec3 v=textureLod(s,z,3.).rgb; r+=v*smoothstep(.62,.95,lum(v))*w; q+=d; w*=.932; } r*=rays/9.8; } o=vec4(g,1.)+vec4(r*.8,0.); }`;
const BLUR = LIB + `uniform sampler2D s; uniform vec2 d, top; uniform vec4 veil; void main(){ vec3 c=texture(s,uv).rgb*.2; float w[4]=float[4](.17,.12,.07,.04); for(int i=0;i<4;i++){ vec2 q=d*(float(i)*1.7+1.); c+=(texture(s,uv+q).rgb+texture(s,uv-q).rgb)*w[i]; } float vs=1.; if(d.y>0.){ // the shade the controls sit in: leaf-edged, and part of the picture. Soft, so worked out small and kept in the alpha
  vec2 a=uv*vec2(res.x/res.y,1.); float n=(fb(a*3.2+vec2(t*.02,0.))-.5)*.3+(fb(a*11.+vec2(0.,t*.05))-.5)*.09; vs=max(smoothstep(veil.y,veil.x,uv.x+n*(veil.y-veil.x)*1.4),smoothstep(veil.z,veil.w,uv.y+n*(veil.w-veil.z)*1.4)); vs=max(vs,smoothstep(top.x,0.,uv.y+n*top.x)*top.y); }
  o=vec4(c,vs); }`;
const GRADE = LIB + `uniform sampler2D s, g; uniform vec3 warm, cool; uniform vec2 src; uniform float bloom, dim, zoom; uniform vec2 slide; uniform vec3 vcol; void main(){ vec2 z=(uv-.5)*zoom+.5+slide; vec3 c=texture(s,z).rgb; vec4 gl=texture(g,uv); vec3 b=gl.rgb; float vs=gl.a; c=1.-(1.-c)*(1.-b*bloom);
  vec2 p=(uv-src)*vec2(res.x/res.y,1.); float f=exp(-dot(p,p)*1.15); c=1.-(1.-c)*(1.-warm*f*.34); c*=mix(vec3(1.),cool,smoothstep(.55,1.75,length(p))*.5);
  c=mix(c,c*vcol+vcol*vcol*.025,vs);
  float l=lum(c); c=mix(c,c*c*(3.-2.*c),.16); c=mix(vec3(lum(c)),c,1.05); c+=(h1(uv*res+fract(t)*91.)-.5)*.016; o=vec4(c*(1.-dim),1.); }`;

// What the wind carries: petals, leaves, seeds, dust, fireflies. All of it lives on the graphics chip.
const AIRV = `#version 300 es
precision highp float; uniform vec2 res, wind; uniform float t, k, boost; uniform vec4 area; uniform vec3 c1, c2; uniform int sort; out vec2 q; flat out vec4 col; flat out float sd;
float h(float n){ return fract(sin(n*127.1+area.z*3.3)*43758.5453); }
void main(){ float i=float(gl_InstanceID), a=h(i), b=h(i+71.), c=h(i+143.), z=mix(.55,1.5,b*b); q=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID>3?1.:-1.); sd=c;
  float gust=sin(t*.31+b*2.)*.05+sin(t*.83+c*6.)*.012; float x=fract(a+t*wind.x*(.55+z*.6)+gust)*1.16-.08, v=fract(c+t*wind.y*(.5+z*.6)); float y=mix(area.x,area.y,v)+sin(t*(.9+a)+a*40.)*.018; float al=smoothstep(0.,.08,v)*smoothstep(1.,.9,v);
  if(sort<2||sort==4) al*=smoothstep(-.3,.45,sin(t*.4+b*1.3)); // the wind comes and goes
  float r=area.z*z*k; vec2 p=q; if(sort<2){ float w=t*(1.1+b*1.6)+a*9.; p=vec2(p.x*.62,p.y*mix(.3,1.,abs(cos(w*1.3)))); float s=sin(w), C=cos(w); p=vec2(p.x*C-p.y*s,p.x*s+p.y*C); } else if(sort==4){ float s=sin(sin(t+a*9.)*.3), C=cos(sin(t+a*9.)*.3); p=vec2(p.x*C-p.y*s,p.x*s+p.y*C); }
  if(sort==2) al*=.35+.65*max(0.,sin(t*(.6+a)+c*30.)); if(sort==3){ al*=pow(max(0.,sin(t*(.7+a*.6)+c*40.)),2.); r*=2.6; }
  col=vec4(mix(c1,c2,b)*mix(.86,1.1,a),al*area.w*boost); gl_Position=vec4((vec2(x,y)+p*r/res)*2.-1.,0.,1.); }`;
const AIR = `#version 300 es
precision highp float; in vec2 q; flat in vec4 col; flat in float sd; uniform highp int sort; out vec4 o;
void main(){ float d=length(q), a=0., add=0.; vec3 c=col.rgb;
  if(sort==0){ float w=.92*sqrt(max(0.,1.-q.y*q.y))*(1.-.28*q.y); a=smoothstep(w,w-.16,abs(q.x)); a*=1.-smoothstep(.1,.0,length(q-vec2(0.,1.02)))*1.; c*=.86+.2*q.y; }
  else if(sort==1){ float w=.62*(1.-q.y*q.y); a=smoothstep(w,w-.14,abs(q.x)); c*=1.-.22*smoothstep(.08,0.,abs(q.x))-.12*step(0.,q.x); }
  else if(sort==2){ a=exp(-d*d*4.5)*.9-.01; }
  else if(sort==3){ a=max(0.,exp(-d*d*42.)+exp(-d*d*4.)*.34-.007); add=1.; }
  else { float an=atan(q.y+.2,q.x), l=length(q-vec2(0.,-.2)); a=smoothstep(.16,.0,abs(sin(an*5.5)))*smoothstep(.8,.62,l)*step(q.y,.12)*.8+smoothstep(.1,.02,abs(q.x))*step(-.2,q.y)*step(q.y,.8)*.7+smoothstep(.14,.06,length((q-vec2(0.,.82))*vec2(1.2,.7))); }
  a=clamp(a,0.,1.)*col.a; o=vec4(min(c,vec3(1.))*a,a*(1.-add)); }`;
// Lamps, candles, stars: soft pools of light laid over the finished picture
const LAMPV = `#version 300 es
precision highp float; uniform vec2 res; uniform vec4 pt[24], hue[24]; out vec2 q; flat out vec4 c; void main(){ q=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID>3?1.:-1.); vec4 p=pt[gl_InstanceID]; c=hue[gl_InstanceID]; gl_Position=vec4((p.xy+q*p.zw)/res*2.-1.,0.,1.); }`;
const LAMP = `#version 300 es
precision highp float; in vec2 q; flat in vec4 c; out vec4 o; void main(){ float d=dot(q,q); float a=max(0.,exp(-d*5.)*.55+exp(-d*60.)*.8-.004)*c.a; o=vec4(c.rgb*a,0.); }`;

export const cover = (w, h, fx = .5, fy = 1, W = 2400, H = 1350) => { const k = Math.max(w / W, h / H); return { k, x: (w - W * k) * fx, y: (h - H * k) * fy, w: W * k, h: H * k }; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

const clampK = v => Math.max(.7, Math.min(1.5, v));
const SEEN = {}, tint3 = c => SEEN[c] ||= rgb(c), HUGE = /^(sky|hills|meadow|clearing|dusk|night|gym)(-near)?$/;
const NOVEIL = { box: [-2, -1, 2, 3], col: [1, 1, 1], top: [.1, 0] };
export class Film {
  constructor(canvas) {
    this.c = canvas; this.t = 7; this.img = {}; this.cap = +sessionStorage.getItem('lb-cap') || 1.5; this.slow = 0; this.cam = [0, 0]; this.zoom = 1; this.fine = true; this.eager = true; // before the first frame, each painting goes to the graphics chip as it lands
    const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    this.cels = [0, 1, 2].map(() => { const e = document.createElement('canvas'); return { e, x: e.getContext('2d'), tex: null }; });
    if (!g) { this.x = canvas.getContext('2d'); return; }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); });
    this.setup();
  }
  setup() {
    const g = this.g, sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s; };
    const prog = (fs, vs = VS) => { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, vs)); g.attachShader(p, sh(g.FRAGMENT_SHADER, fs)); g.bindAttribLocation(p, 0, 'p'); g.linkProgram(p); return { p, u: {} }; };
    this.p = Object.fromEntries(Object.entries({ BAKE: [BAKE], LAYER: [LAYER], CEL: [CEL], OVER: [OVER], GLOW: [GLOW], BLUR: [BLUR], GRADE: [GRADE], AIR: [AIR, AIRV], LAMP: [LAMP, LAMPV] }).map(([k, v]) => [k, prog(...v)])); this.primed = false; this.par = g.getExtension('KHR_parallel_shader_compile');
    const N = new Uint8Array(131072); let n = 9; for (let i = 0; i < 131072; i++) { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; N[i] = (n ^ n >>> 13) >>> 24; }
    this.nz = g.createTexture(); g.activeTexture(g.TEXTURE7); g.bindTexture(g.TEXTURE_2D, this.nz); g.texImage2D(g.TEXTURE_2D, 0, g.RG8, 256, 256, 0, g.RG, g.UNSIGNED_BYTE, N); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR); g.activeTexture(g.TEXTURE0);
    const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3, 0, 0, 0, 0, 0, 0]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); for (const c of this.cels) { c.tex = null; c.fresh = true; } this.img = {}; this.fb = null; this.w = 0; this.size();
  }
  // The shaders are built off to one side. now: do not ask, just finish
  prime(now) {
    if (this.primed || !this.g) return true; const g = this.g, all = Object.values(this.p); if (!now && this.par && !all.every(({ p }) => g.getProgramParameter(p, this.par.COMPLETION_STATUS_KHR))) return false;
    for (const { p, u } of all) { if (!g.getProgramParameter(p, g.LINK_STATUS)) { if (g.isContextLost()) return false; throw new Error(g.getProgramInfoLog(p) || g.getAttachedShaders(p).map(s => g.getShaderInfoLog(s)).join()); } for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const a = g.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = [g.getUniformLocation(p, a.name), a.type]; } g.useProgram(p); if (u.nz) g.uniform1i(u.nz[0], 7); if (u.fz) g.uniform1i(u.fz[0], 6); }
    const n = g.createTexture(), f = g.createFramebuffer(); g.activeTexture(g.TEXTURE6); g.bindTexture(g.TEXTURE_2D, n); g.texStorage2D(g.TEXTURE_2D, 1, g.R8, 512, 512); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR);
    g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, n, 0); g.useProgram(this.p.BAKE.p); g.viewport(0, 0, 512, 512); g.drawArrays(g.TRIANGLES, 0, 3); g.deleteFramebuffer(f); g.activeTexture(g.TEXTURE0);
    return this.primed = true;
  }
  tex(mip = true) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; }
  // Paintings are unpacked off the main thread, then handed to the graphics chip and let go
  load(name) {
    if (!this.g || !self.createImageBitmap) return this.plainLoad(name); const o = this.img[name] ||= {}; if (o.p) return o;
    o.p = fetch(this.url(name)).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: 'premultiply', ...(innerWidth <= 760 && HUGE.test(name) ? { resizeWidth: 1700, resizeQuality: 'high' } : {}) }).catch(() => createImageBitmap(b))).then(e => { o.el = e; o.ok = true; if (this.eager && !this.lost) { this.g.activeTexture(this.g.TEXTURE0); this.paint(o); } }).catch(() => { this.img[name] = {}; return this.plainLoad(name).p; }); return o;
  }
  paint(o) { if (o.tex || !o.ok) return; const g = this.g; o.tex = this.tex(); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, o.el); g.generateMipmap(g.TEXTURE_2D); o.el.close?.(); }
  ready(sc) { return sc.layers.every(l => (l.when && !l.when()) || this.load(l.img).ok) && this.prime(); }
  // One painting at a time, in the gaps between frames, so that a change of scene never waits
  async warm(list) {
    if (this.g && this.primed && !this.lost && !this.band) { // the first change of scene should not have to build anything
      const F = this.fb; this.band = [0, 1]; this.use('OVER', F.c, { m: .5, dir: 1 }, { a: F.b.tex, b: F.a.tex }); this.use('AIR', F.c, { sort: 0 }, {}, 1); this.band = null; for (const i of [1, 2]) if (!this.cels[i].tex) { this.cels[i].cam ||= [0, 0]; this.upload(i); }
    }
    for (const n of list) this.load(n); for (const n of list) { const o = this.load(n); await o.p; await new Promise(r => (self.requestIdleCallback || setTimeout)(r, { timeout: 900 })); if (this.g && !this.lost && this.img[n]?.ok) { this.g.activeTexture(this.g.TEXTURE0); this.paint(this.img[n]); } } }
  plainLoad(name) { const o = this.img[name] ||= {}; if (!o.el) { o.el = new Image(); o.el.decoding = 'async'; o.p = new Promise(r => { o.el.onload = () => { o.ok = true; r(); }; o.el.onerror = r; }); o.el.src = this.url(name); } return o; }
  url(n) { return `art/${n}.webp`; }
  target(w, h, deep = 1) { const g = this.g, tex = this.tex(deep > 1); g.texStorage2D(g.TEXTURE_2D, deep, g.RGBA8, w, h); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0); return { tex, f, w, h }; }
  size() {
    const w = innerWidth, h = innerHeight, d = Math.min(this.cap, devicePixelRatio || 1, 2300 / Math.max(w, h)); if (this.w === w && this.h === h && this.d === d) return; Object.assign(this, { w, h, d }); const W = this.W = Math.round(w * d), H = this.H = Math.round(h * d);
    this.c.width = W; this.c.height = H; for (const c of this.cels) { c.e.width = W; c.e.height = H; c.fresh = true; if (c.tex) { this.g.deleteTexture(c.tex); c.tex = null; } } const g = this.g; if (!g) return;
    for (const f of Object.values(this.fb || {})) { g.deleteTexture(f.tex); g.deleteFramebuffer(f.f); } const q = 4; this.stale = true; this.have = {}; this.at = [...this.cam]; this.fb = { a: this.target(W, H, 4), b: this.target(W, H, 4), c: this.target(W, H, 4), s: this.target(W / q | 0, H / q | 0, 4), g1: this.target(W / q | 0, H / q | 0), g2: this.target(W / q | 0, H / q | 0) };
  }
  // A cleared drawing surface in CSS pixels.
  cel(i) { const { e, x } = this.cels[i]; this.cels[i].fresh = true; this.cels[i].cam = [...this.cam]; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, e.width, e.height); x.setTransform(this.d, 0, 0, this.d, 0, 0); x.dpr = this.d; return x; }
  use(name, to, u, tex = {}, many = 0) {
    const g = this.g, { p, u: loc } = this.p[name]; g.useProgram(p); g.bindFramebuffer(g.FRAMEBUFFER, to ? to.f : null); g.viewport(0, 0, to ? to.w : this.W, to ? to.h : this.H); let n = 0; if (this.band && name !== 'LAYER') { g.enable(g.SCISSOR_TEST); g.scissor(this.band[0], 0, Math.max(0, this.band[1] - this.band[0]), this.H); }
    for (const [k, v] of Object.entries({ res: [this.W, this.H], t: this.t, fy: to ? 1 : -1, ...u })) { const l = loc[k]; if (!l) continue; if (l[1] === g.INT) g.uniform1i(l[0], v); else if (typeof v === 'number') g.uniform1f(l[0], v); else g[{ [g.FLOAT_VEC2]: 'uniform2fv', [g.FLOAT_VEC3]: 'uniform3fv', [g.FLOAT_VEC4]: 'uniform4fv' }[l[1]]](l[0], v); }
    for (const k in tex) if (loc[k]) { g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, tex[k]); g.uniform1i(loc[k][0], n++); } if (many) g.drawArraysInstanced(g.TRIANGLES, 0, 6, many); else g.drawArrays(g.TRIANGLES, 0, 3); if (this.band && name !== 'LAYER') g.disable(g.SCISSOR_TEST);
  }
  // Offscreen pictures keep their first row at the top, like an image; only the screen is flipped (fy).
  mips(f) { const g = this.g; g.bindTexture(g.TEXTURE_2D, f.tex); g.generateMipmap(g.TEXTURE_2D); }
  layers(sc, to, front) {
    const g = this.g; g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    for (const l of sc.layers) { if (!!l.front !== front || (l.when && !l.when())) continue; const o = this.load(l.img); if (!o.ok) continue; g.activeTexture(g.TEXTURE0); this.paint(o);
      const b = l.box(this.w, this.h, this.t); if (!b) continue; const cl = l.clip?.(this.w, this.h) || [-1e4, 1e4, 1e4, 1], dep = l.depth || 0, x = b.x - this.cam[0] * dep, y = b.y - this.cam[1] * dep * .5; const B = [x, y, b.w, b.h].map(v => v * this.d), band = this.band || [0, this.W], x0 = Math.max(band[0], Math.floor(Math.max(B[0], cl[0] * this.d))), x1 = Math.min(band[1], Math.ceil(Math.min(B[0] + B[2], cl[1] * this.d))), y0 = Math.max(0, Math.floor(Math.min(B[1], B[1] + B[3]))), y1 = Math.min(this.H, Math.ceil(Math.min(Math.max(B[1], B[1] + B[3]), cl[2] * this.d, l.to ? this.under(sc, l.to) : 1e5))), top = l.from ? Math.max(y0, Math.floor(y * this.d + b.h * this.d * l.from / 1350) - 3) : y0; if (x1 <= x0 || y1 <= top) continue; g.enable(g.SCISSOR_TEST); g.scissor(x0, top, x1 - x0, y1 - top); // only the pixels it covers
      this.use('LAYER', to, { box: B, kind: l.kind || 0, a: l.a ?? 1, blur: l.blur || 0, edge: l.edge || 0, sat: l.sat ?? .84, tint: l.tint || [1, 1, 1], rot: l.rot?.(this.t) || 0, haze: l.haze || [0, 0, 0, 0], clip: cl.map(v => v * this.d) }, { tex: o.tex }); }
    g.disable(g.SCISSOR_TEST); g.disable(g.BLEND);
  }
  under(sc, y) { const p = sc.layers.find(l => l.to).box(this.w, this.h, this.t); return (p.y + p.h * y / 1350) * this.d + 2; } // no need to paint what the next painting covers
  air(sc, to, m, dir, back = false) { // petals and leaves pass behind everyone; dust and light hang in front
    const g = this.g, k = this.d * clampK(this.h / 860); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    for (const a of sc.air || []) if ((a.sort < 2 || a.sort === 4) === back) this.use('AIR', to, { wind: a.wind, k, boost: 1, area: [...a.y, a.size, a.a ?? 1], c1: tint3(a.cols[0]), c2: tint3(a.cols[1]), sort: a.sort }, {}, Math.round(a.n * (this.w < 760 ? .5 : 1)));
    if (back) return g.disable(g.BLEND); const L = sc.glows?.(this.w, this.h, this.t); if (L?.length) { const n = Math.min(24, L.length), p = new Float32Array(96), h = new Float32Array(96); for (let i = 0; i < n; i++) { const [x, y, r, c, al] = L[i]; p.set([(x - this.cam[0] * .5) * this.d, (y - this.cam[1] * .25) * this.d, r * this.d, r * this.d], i * 4); h.set([...tint3(c), al], i * 4); } this.use('LAMP', to, { pt: p, hue: h }, {}, n); }
    if (m < 1 && sc.sweep && !isStill()) this.use('AIR', to, { wind: [-dir * .75, .1], k, boost: Math.sin(m * Math.PI), area: [-.05, 1.05, 11, 1], c1: tint3(sc.sweep[0]), c2: tint3(sc.sweep[1]), sort: sc.sweep[2] }, {}, 110);
    g.disable(g.BLEND);
  }
  upload(i) { const g = this.g, c = this.cels[i]; if (!c.fresh && c.tex) return c; c.fresh = false; g.activeTexture(g.TEXTURE0); if (!c.tex) { c.tex = this.tex(); g.texStorage2D(g.TEXTURE_2D, 5, g.RGBA8, this.W, this.H); } g.bindTexture(g.TEXTURE_2D, c.tex); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, g.RGBA, g.UNSIGNED_BYTE, c.e); g.generateMipmap(g.TEXTURE_2D); return c; }
  copy(a, b) { const g = this.g; g.bindFramebuffer(g.READ_FRAMEBUFFER, a.f); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, b.f); g.blitFramebuffer(0, 0, a.w, a.h, 0, 0, b.w, b.h, g.COLOR_BUFFER_BIT, a.w === b.w ? g.NEAREST : g.LINEAR); }
  // A small copy of the picture, for the colour that spills on to whoever stands in it
  spill(from) { const g = this.g, s = this.fb.s; this.copy(from, s); g.activeTexture(g.TEXTURE0); this.mips(s); }
  light(sc, c, to) { const g = this.g, L = sc.light, s = L.sun, m = Math.hypot(...s); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); this.use('CEL', to, { sun: [s[0] / m, s[1] / m], key: tint3(L.key), fill: tint3(L.fill), rim: tint3(L.rim), dapple: L.dapple || 0, water: L.water ? L.water(this.w, this.h) / this.h : 0, lamp: L.lamp ? L.lamp(this.w, this.h) : [0, 0, 0, 0], k: this.d, off: [(this.cam[0] - c.cam[0]) / this.w, (this.cam[1] - c.cam[1]) * .5 / this.h] }, { bg: this.fb.s.tex, cel: c.tex }); g.disable(g.BLEND); }
  shot(sc, i, to) { this.layers(sc, to, false); this.air(sc, to, 1, 1, true); this.spill(to); this.light(sc, this.upload(i), to); }
  // now/was: scenes; m: 0..1 progress of the change; the third cel is whoever is flying between them
  frame(dt, now, was, m, dir, flying, dim = 0, veil = NOVEIL, paint = [true, true]) { // a new scene wipes in from dir
    if (this.lost) return; if (!this.g) return this.plain(now, flying, veil); if (!this.primed && !this.prime(true)) return;
    // A painting is kept clean and used again until it is due to be repainted; the wipe, the fliers, the air and a drifting camera go over a copy.
    // In a wipe the new scene is in a and the old one in b, each painted only on its own side of the edge (and a little beyond). Otherwise the scene is in b.
    const F = this.fb, H = this.have, cam = this.cam, edge = m * 1.5 - .25, ahead = edge + .3, put = (sc, i, to, key) => { this.shot(sc, i, to); this.layers(sc, to, true); H[key] = sc; if (sc === now) this.at = [...cam]; }; let out, drew = false;
    const side = (a, b) => { const [p, q] = dir > 0 ? [a, b] : [1 - b, 1 - a]; this.band = [Math.max(0, Math.floor(p * this.W)), Math.min(this.W, Math.ceil(q * this.W))]; };
    if (was) {
      if (paint[0] || H.a !== now || (this.cov < 1 && ahead > this.cov)) { this.cov = ahead + .3; side(-1, this.cov); put(now, 0, F.a, 'a'); drew = true; }
      if (paint[1] || H.b !== was) { side(edge - .3, 2); if (this.band[1] > this.band[0]) put(was, 1, F.b, 'b'); }
      this.band = null; this.use('OVER', out = F.c, { m, dir }, { a: F.b.tex, b: F.a.tex });
    } else { if (paint[0] || H.b !== now) { put(now, 0, F.b, 'b'); drew = true; } H.a = null; this.copy(F.b, out = F.a); }
    this.cam = this.at; if (flying) this.light(now, this.upload(2), out); this.air(now, out, m, dir); this.cam = cam;
    const L = now.light, src = L.src(this.w, this.h), s = [src[0] / this.w, src[1] / this.h];
    if (this.stale) { this.stale = false; this.mips(out); this.use('GLOW', F.g1, { src: s, rays: this.fine ? L.rays || 0 : 0, thr: L.thr ?? .78 }, { s: out.tex }); this.use('BLUR', F.g2, { d: [1.5 / F.g1.w, 0] }, { s: F.g1.tex }); this.use('BLUR', F.g1, { d: [0, 1.5 / F.g1.h], veil: veil.box, top: veil.top }, { s: F.g2.tex }); } else this.stale = drew; // bloom is soft and slow: the frames in between will do
    this.use('GRADE', null, { warm: tint3(L.warm), cool: tint3(L.cool), src: s, bloom: L.bloom ?? .3, dim, zoom: this.zoom, slide: [(cam[0] - this.at[0]) * .6 / this.w, (cam[1] - this.at[1]) * .3 / this.h], vcol: veil.col }, { s: out.tex, g: F.g1.tex }); 
  }
  // Drop resolution, then rays, if this machine cannot keep up.
  pace(raf) { if (document.hidden || raf <= 0) return; this.slow = this.slow * .97 + (raf > .045 ? 1 : 0) * .03; if (this.slow > .6 && this.t > 3 && this.d > .75) { this.slow = 0; if (this.d > 1) this.cap = 1; else if (this.fine) this.fine = false; else this.cap = .75; try { sessionStorage.setItem('lb-cap', this.cap); } catch {} this.size(); } }
  plain(sc, flying, veil) { const x = this.x; x.setTransform(this.d, 0, 0, this.d, 0, 0); for (const front of [false, true]) { for (const l of sc.layers) if (!!l.front === front && !(l.when && !l.when())) { const o = this.load(l.img), b = l.box(this.w, this.h, this.t); if (!o.ok || !b || b.h < 0) continue; const c = l.clip?.(this.w, this.h), r = l.rot?.(this.t) || 0; x.save(); if (c) { x.beginPath(); x.rect(c[0], -9, c[1] - c[0], c[2] + 9); x.clip(); } x.globalAlpha = (l.a ?? 1) * (1 - (l.haze?.[3] || 0) * .7); x.translate(b.x + b.w / 2, b.y + b.h / 2); x.rotate(r); x.drawImage(o.el, -b.w / 2, -b.h / 2, b.w, b.h); x.restore(); } if (!front) for (const i of flying ? [0, 2] : [0]) x.drawImage(this.cels[i].e, 0, 0, this.w, this.h); }
    const v = veil.box, c = veil.col.map(n => n * 90 | 0), w = this.w, h = this.h, shade = (g) => { g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(1, `rgba(${c},.68)`); x.fillStyle = g; x.fillRect(0, 0, w, h); }; if (v[0] > -1) shade(x.createLinearGradient(v[1] * w, 0, v[0] * w, 0)); if (v[2] < 1) shade(x.createLinearGradient(0, v[2] * h, 0, v[3] * h)); }
}
