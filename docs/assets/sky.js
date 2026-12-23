// The night sky of each app: curved glowing bands, drawn on the graphics card. The light follows the pointer. Stops when nobody can see it.
const FS = `#extension GL_OES_standard_derivatives:enable
precision highp float;uniform vec2 R,C,D;uniform float K,T,Z;uniform int M;uniform vec3 b,c;
float sm(float x,float y,float k){float h=clamp(.5+.5*(y-x)/k,0.,1.);return mix(y,x,h)-k*h*(1.-h);}
float cell(vec2 p){float d=9.;vec2 q=p/.42;float row=floor(q.y/.866);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){float r=row+float(j);float o=mod(r,2.)*.5;vec2 k=vec2(floor(q.x-o)+float(i)+.5+o,(r+.5)*.866);float s=.75+.35*sin(k.x*3.1+r*2.3+T*.8);d=sm(d,length(q-k)/s,.12);}return d;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 F=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y),p=(F-C)/K;float r=length(p)+1e-4,A=atan(p.y,p.x)/6.28318530718,f=0.,amp=1.,w;
if(M==0){f=p.y*4.2+.62*sin(p.x*3.1+p.y*1.6+T)+.28*sin(p.x*6.3-T*.7)-T*.3;}
if(M==1){f=6.*A+1.5*log(r)+T*.45+.25*sin(r*5.);amp=smoothstep(0.,.25,r);}
if(M==2){f=3.6*(p.x*.8+p.y*.45+.27*sin(p.y*4.4-p.x*1.3+T));}
if(M==3){f=r*4.4*(1.+.13*cos(5.*A*6.28318530718+r*3.+T))-T*.4;}
if(M==4){f=3.4*(p.y*.9-p.x*.35)+.75*sin(p.x*3.4+p.y*2.-T)+.2*sin(p.x*7.);}
if(M==5){vec2 q=p-vec2(.0,.42);f=5.*length(q*vec2(.62,1.15))+.35*sin(q.x*4.+T)-T*.5;}
if(M==6){f=2.1*cell(p+vec2(.1,T*.07));}
if(M==7){f=5.*sm(length(p-vec2(-.34,-.1)),length(p-vec2(.34,.12)),.34)-T*.4;}
if(M==8){f=3.*A+3.*log(r+.12)-r*.6-T*.4;amp=smoothstep(0.,.18,r);}
amp*=1.-.6*smoothstep(.35,1.5,r);vec3 k=vec3(.043,.043,.055);float s=fract(f);w=fwidth(f);
if(M==1)w=min(fwidth(6.*A),fwidth(6.*fract(A+.5)))+fwidth(1.5*log(r)+.25*sin(r*5.));if(M==8)w=min(fwidth(3.*A),fwidth(3.*fract(A+.5)))+fwidth(3.*log(r+.12)-r*.6);
vec2 n=F/R;float q=.86*(1.-smoothstep(.42,.80,n.x+.08*sin(n.y*5.)));q=max(q,.72*exp(-pow(r/.40,4.)));if(R.x<R.y*1.05)q=.80;amp*=1.-q;
float dl=length((F-D)/Z);amp*=1.+.9*exp(-dl*dl/90000.);amp+=.10*exp(-dl*dl/60000.);
vec3 col=mix(k,b,clamp(pow(s,2.2)*amp,0.,1.));col+=(c-b)*pow(s,14.)*.7*min(amp,1.);col=mix(col,k,smoothstep(1.-w*1.2,1.,s));
col+=(b*.75+c*.25)*(.10*exp(-dl*dl/52000.)+.04*exp(-dl/420.));col+=(hash(gl_FragCoord.xy)-.5)*(3./255.);gl_FragColor=vec4(clamp(col,0.,1.),1.);}`;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export function sky(cv, { mode, colors, at }) {
  const g = cv.getContext("webgl", { antialias: false, powerPreference: "low-power" }); if (!g || !g.getExtension("OES_standard_derivatives")) return cv.remove();
  const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, "attribute vec2 q;void main(){gl_Position=vec4(q,0.,1.);}"], [g.FRAGMENT_SHADER, FS]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) return cv.remove(); g.attachShader(p, h); }
  g.linkProgram(p); g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const l = g.getAttribLocation(p, "q"); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
  const u = {}; for (const n of ["R", "C", "D", "K", "T", "Z", "M", "b", "c"]) u[n] = g.getUniformLocation(p, n); g.uniform1i(u.M, mode); g.uniform3fv(u.b, rgb(colors[1])); g.uniform3fv(u.c, rgb(colors[2]));
  const still = matchMedia("(prefers-reduced-motion: reduce)"); let z, seen = true, last = 0, light = null, to = null, W, H;
  const size = () => { W = cv.clientWidth; H = cv.clientHeight; z = Math.min(devicePixelRatio || 1, W < 900 ? 1 : 1.25); cv.width = Math.round(W * z); cv.height = Math.round(H * z); g.viewport(0, 0, cv.width, cv.height); last = 0; if (still.matches) draw(4000); };
  const draw = (ms) => { const c = at(); to ||= c; light = light ? [light[0] + (to[0] - light[0]) * 0.09, light[1] + (to[1] - light[1]) * 0.09] : c; g.uniform2f(u.R, cv.width, cv.height); g.uniform2f(u.C, c[0] * z, c[1] * z); g.uniform2f(u.D, light[0] * z, light[1] * z); g.uniform1f(u.K, Math.min(620, Math.max(420, W * 0.42)) * z); g.uniform1f(u.T, ms / 1500); g.uniform1f(u.Z, z); g.drawArrays(g.TRIANGLES, 0, 3); };
  const loop = (ms) => { if (seen && !document.hidden && !still.matches && ms - last > 30) { last = ms; draw(ms + 4000); } requestAnimationFrame(loop); };
  new IntersectionObserver((e) => (seen = e[0].isIntersecting)).observe(cv); addEventListener("resize", size); if (matchMedia("(hover:hover)").matches) addEventListener("pointermove", (e) => (to = [e.pageX, e.pageY])); size(); if (!still.matches) requestAnimationFrame(loop);
}
