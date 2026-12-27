// The sign-in page's picture: a sales sheet lying under clear water. Touch the
// water and it ripples; as it settles, the one wrong row glows yellow.
//
// One full-screen WebGL shader, no library. It drops its own resolution on a slow
// phone, slows down when nobody is touching it, and stops when the tab is hidden.

// The sheet, drawn once as a picture and laid on the floor of the pool.
const COLS=[['Order',90,'l'],['Date',215,'l'],['Item',375,'l'],['Paid by',610,'l'],['Amount',960,'r']];
const ITEMS=[['T-shirt',24],['Notebook',12],['Jacket',185],['Coffee beans',18],['Sneakers',95],['Water bottle',22],['Backpack',68],['Headphones',160],['Desk lamp',45],['Sunglasses',79]];
const PAY=['Card','Cash','Card','Online','Card','Transfer','Cash'];
const ROWS=30,HIT=15,RH=68;
function sheet(){
 const c=document.createElement('canvas');c.width=1024;c.height=2048;const x=c.getContext('2d');
 x.fillStyle='#fbfcfa';x.fillRect(0,0,1024,2048);
 x.fillStyle='#dfe9ee';x.fillRect(0,0,1024,RH);
 x.textBaseline='middle';
 for(let r=0;r<ROWS;r++){
  const y=r*RH,h=r===HIT;
  if(h){x.fillStyle='#ffd21f';x.fillRect(0,y,1024,RH);}
  x.fillStyle='rgba(20,60,85,.26)';x.fillRect(0,y+RH-2,1024,2);
  x.fillStyle=h?'#201600':'#122b3a';
  x.font=(r===0||h?'700 ':'500 ')+(h?'36px':'32px')+' "Geist Variable", sans-serif';
  const v=r===0?COLS.map(k=>k[0]):[String(5100+r),(1+Math.floor(r/2.4))+' Dec',h?'Jacket':ITEMS[r%10][0],PAY[r%7],h?'18,500':String(ITEMS[r%10][1])];
  COLS.forEach((k,i)=>{x.textAlign=k[2]==='r'?'right':'left';x.fillText(v[i],k[1],y+RH/2);});
 }
 x.fillStyle='rgba(20,60,85,.16)';[185,345,580,740].forEach(l=>x.fillRect(l,0,2,2048));
 return c;
}

const VS='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS=`precision highp float;
uniform vec2 R,A;uniform float T,calm,lt,dv,unit,cover;uniform vec4 D[10];uniform vec3 K;uniform sampler2D S;
float amb(vec2 p){float t=T;
 return .5*sin(dot(p,vec2(3.1,1.7))+t*.9)+.34*sin(dot(p,vec2(-2.3,4.1))+t*1.15)+.22*sin(dot(p,vec2(5.7,-3.9))-t*1.4)+.12*sin(dot(p,vec2(-8.3,-6.1))+t*1.9)+.07*sin(dot(p,vec2(13.1,9.7))-t*2.3);}
// x: the slow swell. y: ripples from a touch.
vec2 H(vec2 p){vec2 h=vec2(amb(p)*mix(.055,.011,calm),0.);
 for(int i=0;i<10;i++){float g=T-D[i].z;if(D[i].w>0.&&g>0.&&g<5.){float d=length(p-D[i].xy),f=d-g*.62;
  h.y+=D[i].w*.026*sin(f*30.)*exp(-f*f*34.)*exp(-g*1.05)/(1.+d*1.3);}}
 return h;}
float caus(vec2 p){p=mod(p,6.28318)-250.;vec2 i=p;float c=1.;
 for(int n=1;n<5;n++){float t=T*.42*(1.-3.2/float(n));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));
  c+=1./length(vec2(p.x/(sin(i.x+t)/.006),p.y/(cos(i.y+t)/.006)));}
 c=1.17-pow(c/4.,1.4);return min(pow(abs(c),8.),1.6);}
void main(){
 vec2 p=(gl_FragCoord.xy-A)/unit;
 float e=.006;vec2 h2=H(p),hx=(H(p+vec2(e,0.))-h2)/e,hy=(H(p+vec2(0.,e))-h2)/e;float h=h2.x+h2.y;vec2 n=vec2(hx.x+hx.y,hy.x+hy.y);
 // A ripple shines at full strength but moves the sheet only a little. More than
 // this and rows fold over each other, and nobody can read them.
 vec2 sway=vec2(hx.x,hy.x)+.15*vec2(hx.y,hy.y);
 float tilt=mix(.62,.05,dv);
 float per=max(1.-tilt*p.y,.12);vec2 w=p/per;
 float far=smoothstep(.1,1.35,p.y)*(1.-dv);
 float ang=mix(-.17,0.,dv),ca=cos(ang),sa=sin(ang);
 vec2 q=mat2(ca,-sa,sa,ca)*w/mix(.9,1.02,dv)+vec2(mix(.03,.13,dv),0.);
 vec2 bend=sway*mix(.16,.09,dv);
 vec2 W=vec2(1.42,2.84);
 vec2 base=vec2(q.x/W.x+.5,.5-q.y/W.y+${((HIT+.5)*RH/2048-.5).toFixed(5)});
 vec2 b=vec2(bend.x/W.x,-bend.y/W.y);
 vec3 paper;paper.r=texture2D(S,base+b*.92).r;paper.g=texture2D(S,base+b).g;paper.b=texture2D(S,base+b*1.08).b;
 vec2 u=base+b;
 vec2 ed=smoothstep(vec2(0.),vec2(.0035,.0018),u)*smoothstep(vec2(0.),vec2(.0035,.0018),1.-u);float on=ed.x*ed.y;
 vec2 su=base+b*.6+vec2(-.03,-.018);vec2 sd=smoothstep(vec2(-.03),vec2(.05),su)*smoothstep(vec2(-.03),vec2(.05),1.-su);float sh=sd.x*sd.y;
 float ca1=caus(q*5.2+n*.6+11.);
 vec3 deepD=vec3(.008,.075,.118),deepL=vec3(.60,.865,.945);
 vec3 floorD=vec3(.016,.17,.25),floorL=vec3(.50,.83,.93);
 vec3 deep=mix(deepD,deepL,lt),fl=mix(floorD,floorL,lt);
 fl*=1.-.45*sh;
 vec3 lit=mix(vec3(.30,.62,.78),vec3(.93,.985,1.),lt);
 vec3 col=mix(fl,paper*lit,on);
 col+=ca1*mix(vec3(.16,.42,.52),vec3(.32,.34,.30),lt)*mix(.7,1.,on);
 float ry=(u.y-${((HIT+.5)*RH/2048).toFixed(5)})*${(2048/RH).toFixed(3)};
 float reveal=smoothstep(.25,.95,calm);
 float row=on*(1.-smoothstep(.47,.5,abs(ry)));
 float pulse=.9+.1*sin(T*1.7);
 col=mix(col,paper*vec3(1.16,1.05,.62)*pulse+ca1*.18,row*reveal);
 col=mix(col,paper*lit*.72,row*(1.-reveal)*.75);
 float gl0=exp(-abs(ry)*mix(.85,1.2,lt))*exp(-pow(abs(q.x)*1.05,2.)*1.2);
 col+=vec3(1.,.72,.12)*gl0*reveal*pulse*mix(.42,.10,lt)*(1.-row);
 // Behind the words the water stays plain and still, whatever happens to it.
 vec2 sc=gl_FragCoord.xy/R;
 float words=(1.-dv)*max(smoothstep(K.x-.055,K.x,sc.y),smoothstep(K.z+.13,K.z,sc.x));
 float foot=mix(smoothstep(K.y,K.y-.07,sc.y)*.80,max(smoothstep(.56,.40,sc.y)*.96,smoothstep(.86,.97,sc.y)*.85),dv);
 float fog=clamp(max(max(far*1.08,words),foot)+mix(.10,.03,lt)*(1.-dv)+(1.-calm)*.42,0.,1.);
 fog=max(fog,cover*.93);
 col=mix(col,deep,fog);
 vec3 N=normalize(vec3(-n*1.9,1.));vec3 L=normalize(vec3(-.45,.75,.62)),V=normalize(vec3(-p.x*.25,-.55-p.y*.2,1.));
 float sp=pow(max(dot(N,normalize(L+V)),0.),190.);
 float fr=pow(1.-max(dot(N,V),0.),3.);
 float quiet=1.-.97*max(words,max(cover,foot*.8));
 col+=quiet*(sp*mix(.75,.9,lt)+fr*mix(vec3(.10,.30,.40),vec3(.35,.42,.45),lt)
  +max(h,0.)*mix(.5,.7,lt));
 // A little grain, so the soft colours show no bands. No sin() of a big number here:
 // some graphics drivers answer that with nothing at all, and part of the page went black.
 float dith=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));col+=(dith-.5)/255.;
 gl_FragColor=vec4(col,1.);}`;

const MAX_DROPS = 10;
const isWide = () => innerWidth >= 1024;

/** Draws into `canvas` until stop() is called. Returns null without WebGL. */
export function startWater(canvas, { dark, still, onReady }) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;

  const U = {};
  const drops = [];
  const s = { dive: 0, wantDive: 0, light: dark ? 0 : 1, wantLight: dark ? 0 : 1, cover: 0, wantCover: 0 };
  let W = 1, H = 1, unit = 1, anchor = [0.5, 0.375], next = 0;
  let dpr = Math.min(devicePixelRatio || 1, isWide() ? 1.25 : 1.75);
  let start = 0, last = 0, drawn = 0, touched = 0, nextDrop = 6, frame = 0, alive = true;
  let slow = 0, counted = 0;
  // Where the picture may show: below `top`, above `bottom`, right of `side`.
  // Shares of the canvas, measured from its bottom left.
  let clear = { top: 0.5, bottom: 0.25, side: -1 };

  const seconds = () => (performance.now() - start) / 1000;
  const centre = () => [W * (anchor[0] + (0.5 - anchor[0]) * s.dive), H * (anchor[1] + (0.7 - anchor[1]) * s.dive)];

  function setup() {
    const shader = (type, source) => {
      const o = gl.createShader(type);
      gl.shaderSource(o, source);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) || "shader");
      return o;
    };
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("link");
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ["R", "A", "T", "calm", "lt", "dv", "unit", "cover", "D", "K"]) U[n] = gl.getUniformLocation(program, n);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }

  function size() {
    W = Math.max(1, Math.round(canvas.clientWidth * dpr));
    H = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    const wide = isWide();
    unit = (wide ? Math.min(innerWidth * 0.43, innerHeight * 0.9) : Math.min(innerWidth * 0.86, innerHeight * 0.6)) * dpr;
    anchor = wide ? [0.75, 0.47] : [0.5, clear.bottom + (clear.top - clear.bottom) * 0.42];
    gl.viewport(0, 0, W, H);
    if (still) draw(9);
  }

  function draw(t) {
    const [ax, ay] = centre();
    const buffer = new Float32Array(MAX_DROPS * 4);
    drops.forEach((d, i) => buffer.set(d, i * 4));
    const c = Math.min(1, Math.max(0, (t - 0.5) / 2.6));
    gl.uniform2f(U.R, W, H);
    gl.uniform2f(U.A, ax, ay);
    gl.uniform1f(U.T, t);
    gl.uniform1f(U.calm, still ? 1 : c * c * (3 - 2 * c));
    gl.uniform1f(U.lt, s.light);
    gl.uniform1f(U.dv, s.dive);
    gl.uniform1f(U.cover, s.cover);
    gl.uniform1f(U.unit, unit);
    gl.uniform4fv(U.D, buffer);
    gl.uniform3f(U.K, clear.top, clear.bottom, clear.side);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop() {
    if (!alive) return;
    frame = requestAnimationFrame(loop);
    const t = seconds();
    // Nobody is touching it: half the frames are plenty.
    if (t - touched > 5 && t > 8 && t - drawn < 0.03) return;
    const gap = t - last;
    last = drawn = t;
    const dt = Math.min(0.05, gap);
    // A slow phone gets a softer picture, not a slow one.
    if (t > 1 && gap < 0.5 && t - touched <= 5 && dpr > 0.75) {
      counted += 1;
      if (gap > 0.026) slow += 1;
      if (counted === 45) {
        if (slow > 27) {
          dpr = Math.max(0.75, dpr * 0.72);
          size();
        }
        counted = slow = 0;
      }
    }
    const ease = (from, to, k) => from + (to - from) * (1 - Math.exp(-dt * k));
    s.dive = ease(s.dive, s.wantDive, 3.4);
    s.light = ease(s.light, s.wantLight, 5);
    s.cover = ease(s.cover, s.wantCover, 5);
    if (t > nextDrop) {
      nextDrop = t + 5 + Math.random() * 3;
      drop(innerWidth * (0.2 + Math.random() * 0.6), innerHeight * (0.45 + Math.random() * 0.35), 0.8, true);
    }
    draw(t);
  }

  /** A ripple at a point on the screen. */
  function drop(x, y, strength = 1, own = false) {
    if (still || !start) return;
    const [ax, ay] = centre();
    drops[next] = [(x * dpr - ax) / unit, (H - y * dpr - ay) / unit, seconds(), strength];
    next = (next + 1) % MAX_DROPS;
    if (!own) touched = seconds();
  }

  const settle = () => {
    if (!still || !start) return;
    s.dive = s.wantDive;
    s.light = s.wantLight;
    s.cover = s.wantCover;
    draw(9);
  };

  const fonts = ["700 36px", "500 32px"].map((f) => document.fonts?.load(`${f} "Geist Variable"`));
  Promise.all(fonts).catch(() => {}).then(() => {
    if (!alive) return;
    try {
      setup();
    } catch (e) {
      console.warn("Water picture unavailable:", e.message);
      return; // the plain water colour behind the canvas stays
    }
    start = performance.now();
    size();
    addEventListener("resize", size);
    onReady?.();
    if (still) return;
    const x = innerWidth * anchor[0];
    const y = innerHeight * (1 - anchor[1]);
    drop(x, y, 1.9, true);
    drop(x - 60, y + 30, 1.1, true);
    loop();
  });

  return {
    drop,
    setDark: (d) => { s.wantLight = d ? 0 : 1; settle(); },
    dive: (on) => {
      s.wantDive = on ? 1 : 0;
      drop(innerWidth / 2, innerHeight / 2, 2);
      settle();
    },
    /** Tell the water where the words are, in screen pixels. */
    keepClear: ({ top, bottom, side }) => {
      const h = canvas.clientHeight || 1;
      clear = isWide()
        ? { top: 2, bottom: -1, side: side / (canvas.clientWidth || 1) }
        : { top: 1 - top / h, bottom: 1 - bottom / h, side: -1 };
      if (start) size();
    },
    cover: (on) => { s.wantCover = on ? 1 : 0; settle(); },
    /** Is this point on the glowing row? */
    onRow: (x, y) => {
      const [ax, ay] = centre();
      const px = (x * dpr - ax) / unit;
      const py = (H - y * dpr - ay) / unit;
      return s.wantDive === 0 && Math.abs(py + px * 0.17) < 0.075 && Math.abs(px) < 0.8;
    },
    stop: () => {
      alive = false;
      cancelAnimationFrame(frame);
      removeEventListener("resize", size);
    },
  };
}
