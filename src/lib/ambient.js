// The light that moves over the bottom of a pool, behind every page of the app.
//
// It is drawn very small and stretched, a dozen times a second: the light is soft,
// so nobody can tell, and a phone hardly notices. No WebGL means a plain page.

const VS = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FS = `precision highp float;
uniform vec2 R;uniform float T,S,L;
float net(vec2 p){p=mod(p,6.28318)-250.;vec2 i=p;float c=1.;
 for(int n=1;n<5;n++){float t=T*.3*(1.-3.2/float(n));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));
  c+=1./length(vec2(p.x/(sin(i.x+t)/.006),p.y/(cos(i.y+t)/.006)));}
 c=1.17-pow(c/4.,1.4);return min(pow(abs(c),8.),1.4);}
void main(){
 vec2 q=gl_FragCoord.xy/R;float down=1.-q.y;
 vec2 p=vec2((q.x-.5)*R.x/R.y,down*(1.+down*.5)+S);
 // Brightest near the surface, at the top of the page, and faint where people read.
 float k=net(p*4.6)*mix(1.,.16,smoothstep(0.,.75,down));
 float beam=pow(max(0.,1.-abs((q.x-.72)+down*.35)*1.5),2.)*(1.-smoothstep(0.,.9,down));
 vec3 c=mix(vec3(.9,.95,1.),vec3(.05,.08,.1),L); // silver on black, a soft shade on white
 float a=mix(k*.15+beam*.10,k*.045+beam*.03,L);
 gl_FragColor=vec4(c*a,a);}`;

export function startAmbient(canvas, { still }) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, "a");
  gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0);
  const at = (name) => gl.getUniformLocation(program, name);
  const U = { R: at("R"), T: at("T"), S: at("S"), L: at("L") };

  let frame = 0;
  let last = -1000;
  const isLight = () => (document.documentElement.dataset.theme === "light" ? 1 : 0);

  function draw(now) {
    const w = Math.max(1, Math.round(canvas.clientWidth / 3));
    const h = Math.max(1, Math.round(canvas.clientHeight / 3));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform2f(U.R, w, h);
    gl.uniform1f(U.T, 20 + now / 1000);
    gl.uniform1f(U.S, window.scrollY / 4000); // the floor drifts by slower than the page
    gl.uniform1f(U.L, isLight());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) {
    frame = requestAnimationFrame(loop);
    if (now - last < 66) return;
    last = now;
    draw(now);
  }
  const redraw = () => draw(0);
  if (still) {
    redraw();
    addEventListener("resize", redraw);
  } else {
    frame = requestAnimationFrame(loop);
  }
  const themed = new MutationObserver(() => still && redraw());
  themed.observe(document.documentElement, { attributeFilter: ["data-theme"] });

  return () => {
    cancelAnimationFrame(frame);
    removeEventListener("resize", redraw);
    themed.disconnect();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
}
