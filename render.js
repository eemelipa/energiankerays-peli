const sky = document.querySelector("#sky");
export const field = document.querySelector("#field");
export const fx = document.querySelector("#effects").getContext("2d");
const gl = field.getContext("webgl", {
  alpha: true,
  antialias: false,
  depth: false,
});
const tau = Math.PI * 2;
const rand = Math.random;

function paintSky(w, h, ratio) {
  const c = sky.getContext("2d");
  c.scale(ratio, ratio);
  c.fillStyle = "#010313";
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = "lighter";
  // Overlapping wisps on different scales make a faint, stationary star cloud.
  for (let i = 0; i < 320; i++) {
    const t = rand(),
      r = (0.01 + rand() ** 3 * 0.36) * Math.min(w, h);
    const x = t * w,
      y =
        h *
        (0.68 - 0.45 * t + 0.17 * Math.sin(7 * t) + 0.34 * (rand() - rand()));
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, i % 3 ? "#0c45a212" : "#5829b114");
    g.addColorStop(1, "#00000000");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let i = 0; i < (w * h) / 340; i++) {
    const x = rand() * w,
      y = rand() * h,
      z = rand() ** 9;
    c.fillStyle = "rgba(176,211,255," + (0.12 + 0.7 * z) + ")";
    c.beginPath();
    c.arc(x, y, 0.28 + z * 0.74, 0, tau);
    c.fill();
    if (z > 0.9) {
      const g = c.createRadialGradient(x, y, 0, x, y, 9);
      g.addColorStop(0, "#83cfff88");
      g.addColorStop(0.24, "#429fff30");
      g.addColorStop(1, "#00000000");
      c.fillStyle = g;
      c.fillRect(x - 9, y - 9, 18, 18);
      c.fillRect(x - 0.36, y - 6, 0.72, 12);
      c.fillRect(x - 4, y - 0.36, 8, 0.72);
    }
  }
}

let program;
function init() {
  program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  attach(
    gl.VERTEX_SHADER,
    `
    attribute vec4 particle;
    uniform vec3 screen;
    varying lowp float light;
    void main() {
      gl_Position=vec4((particle.xy/screen.xy*2.-1.)*vec2(1.,-1.),0.,1.);
      gl_PointSize=screen.z*particle.z*5.;
      light=particle.w;
    }`,
  );
  attach(
    gl.FRAGMENT_SHADER,
    `
    precision mediump float;
    varying lowp float light;
    void main() {
      vec2 uv=gl_PointCoord*2.-1.;
      float r=dot(uv,uv);
      float halo=max(0.,1.-r);
      float core=max(0.,1.-r*14.);
      vec3 color=vec3(.012,.134,.55)*halo*halo*halo
        +vec3(.36,.86,1.)*core*core;
      gl_FragColor=vec4(color*light,color.b*light);
    }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const loc = gl.getAttribLocation(program, "particle");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
}
if (gl) {
  init();
  field.addEventListener("webglcontextlost", (e) => e.preventDefault());
  field.addEventListener("webglcontextrestored", () => {
    init();
    resize(innerWidth, innerHeight);
  });
}
const fallback = gl ? null : field.getContext("2d");
export const count = gl ? 30000 : 6000;
export const points = new Float32Array(count * 4);

export function resize(w, h) {
  const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(3600000 / (w * h)));
  for (const canvas of [sky, field, fx.canvas]) {
    canvas.width = w * ratio;
    canvas.height = h * ratio;
  }
  paintSky(w, h, ratio);
  fx.scale(ratio, ratio);
  if (gl) {
    gl.viewport(0, 0, field.width, field.height);
    gl.uniform3f(gl.getUniformLocation(program, "screen"), w, h, ratio);
  } else fallback.scale(ratio, ratio);
}
export function draw() {
  if (gl) {
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STREAM_DRAW);
    gl.drawArrays(gl.POINTS, 0, count);
  } else {
    fallback.clearRect(0, 0, innerWidth, innerHeight);
    fallback.globalCompositeOperation = "lighter";
    fallback.fillStyle = "#459bff";
    for (let i = 0; i < points.length; i += 4) {
      fallback.globalAlpha = Math.min(1, points[i + 3]);
      fallback.fillRect(points[i], points[i + 1], points[i + 2], points[i + 2]);
    }
  }
}
