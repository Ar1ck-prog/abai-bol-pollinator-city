"use client";

import { useEffect, useRef } from "react";

// Фон первого экрана: медленное «медовое» течение на WebGL (шейдер, без библиотек).
// Пауза, когда экран не виден или вкладка скрыта; при reduced-motion рисуется один кадр.
const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision mediump float;
uniform vec2 r;uniform float t;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
 vec2 uv=gl_FragCoord.xy/r;vec2 p=(gl_FragCoord.xy-.5*r)/r.y;
 float s=t*.035;
 vec2 q=vec2(fbm(p*1.6+s),fbm(p*1.6-s+4.3));
 float f=fbm(p*1.4+2.2*q+vec2(s*.6,-s));
 vec3 bg=vec3(.051,.051,.047);
 vec3 honey=vec3(1.,.722,.11);
 vec3 amber=vec3(.55,.28,.05);
 vec3 c=mix(bg,amber,smoothstep(.35,.95,f)*.55);
 c=mix(c,honey,smoothstep(.62,1.,f)*.32);
 float top=smoothstep(.0,.55,uv.y);
 float side=1.-.55*abs(uv.x-.5);
 c=mix(bg,c,top*side);
 c+=(h(gl_FragCoord.xy+t)-.5)*.018;
 gl_FragColor=vec4(c,1.);
}`;

export function HeroShader() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) return;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(pr, "r");
    const uT = gl.getUniformLocation(pr, "t");

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let visible = true;
    const t0 = performance.now();

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * 0.6; // мягкий фон: считаем в пониженном разрешении
      const w = Math.max(1, Math.round(cv.clientWidth * dpr));
      const h = Math.max(1, Math.round(cv.clientHeight * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uR, w, h);
    };
    const draw = () => {
      gl.uniform1f(uT, still ? 12 : (performance.now() - t0) / 1000 + 12);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = () => {
      draw();
      if (!still && visible && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const restart = () => { cancelAnimationFrame(raf); if (visible && !document.hidden) raf = requestAnimationFrame(loop); };

    size();
    draw();
    cv.dataset.ready = "1";
    const ro = new ResizeObserver(() => { size(); draw(); });
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; restart(); });
    io.observe(cv);
    document.addEventListener("visibilitychange", restart);
    if (!still) restart();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", restart);
    };
  }, []);

  return <canvas ref={ref} className="hb-shader" aria-hidden />;
}
