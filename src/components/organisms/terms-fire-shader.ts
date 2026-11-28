export type BurnMark = { x: number; y: number; radius: number };
type FlamePoint = { x: number; y: number };

export interface FireRenderer {
  resize(width: number, height: number): void;
  setScale(scale: number): void;
  draw(marks: BurnMark[], flame: FlamePoint | null, seconds: number): void;
  dispose(): void;
}

const maxMarks = 12;
const vertexSource = `
attribute vec2 aCorner;
varying vec2 vPaper;

void main() {
  gl_Position = vec4(aCorner, 0.0, 1.0);
  vPaper = vec2(aCorner.x + 1.0, 1.0 - aCorner.y) * 0.5;
}
`;

const fragmentSource = `
precision mediump float;
varying vec2 vPaper;
uniform vec3 uMarks[${maxMarks}];
uniform vec2 uFlame;
uniform float uAspect;
uniform float uSeconds;
uniform float uActive;

float hash(vec2 p) {
  vec3 a = fract(vec3(p.x, p.y, p.y) * 0.1031);
  a += dot(a, a.yzx + 19.19);
  return fract((a.x + a.y) * a.z);
}

float noise(vec2 p) {
  vec2 f = fract(p);
  vec2 i = floor(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
    f.y
  );
}

void main() {
  vec2 scale = vec2(uAspect, 1.0);
  vec2 p = vPaper * scale;
  float d = 2.0;
  for (int i = 0; i < ${maxMarks}; ++i) {
    vec3 stamp = uMarks[i];
    if (stamp.z > 0.0) {
      d = min(d, length(p - stamp.xy * scale) - stamp.z);
    }
  }
  if (d > 0.16) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float broad = noise(p * 16.0);
  float fine = noise(p * 57.0);
  float grain = hash(floor(p * 220.0));
  float edge = d + 0.11 * (broad - 0.5) + 0.034 * (fine - 0.5);

  float hole = 1.0 - smoothstep(-0.021, -0.004, edge);
  float crust = 1.0 - smoothstep(-0.004, 0.021, edge);
  float soot = 1.0 - smoothstep(0.006, 0.11 + 0.03 * broad, edge);
  float ember = (1.0 - smoothstep(0.004, 0.027, abs(edge))) * (0.46 + grain * 0.54);
  vec3 ash = mix(vec3(0.25, 0.15, 0.11), vec3(0.045, 0.036, 0.041), crust);
  vec3 cavity = mix(vec3(0.077, 0.080, 0.074), vec3(0.125, 0.098, 0.082), fine * 0.42 + grain * 0.1);
  vec3 color = mix(ash, cavity, hole);
  color = mix(color, vec3(0.75, 0.275, 0.095), ember * 0.54);
  float alpha = max(hole, max(crust * 0.825, soot * (0.24 + fine * 0.7)));

  if (uActive > 0.0) {
    vec2 fromFlame = (vPaper - uFlame) * scale;
    float heat = 1.0 - smoothstep(0.11, 0.44, length(fromFlame));
    float wave = 0.85 + 0.15 * sin(uSeconds * 9.0 + broad * 9.0);
    float glow = heat * wave * (1.0 - smoothstep(0.015, 0.076, abs(edge)));
    float hotRim = heat * (1.0 - smoothstep(0.004, 0.037, abs(edge)));
    float whiteCrest = heat * (1.0 - smoothstep(0.003, 0.014, abs(edge + 0.003)));
    color = mix(color, vec3(0.98, 0.28, 0.045), clamp(glow * 0.6 + hotRim, 0.0, 1.0));
    color = mix(color, vec3(1.0, 0.92, 0.65), whiteCrest * wave);
    alpha = max(alpha, clamp(glow * 0.66 + hotRim, 0.0, 1.0));
  }

  gl_FragColor = vec4(color, alpha);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

export function createFireRenderer(canvas: HTMLCanvasElement): FireRenderer | undefined {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) return;
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  const dispose = () => {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    if (program) gl.deleteProgram(program);
    if (buffer) gl.deleteBuffer(buffer);
    canvas.dataset.ready = "false";
  };
  if (!vertex || !fragment || !program || !buffer) {
    dispose();
    return;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose();
    return;
  }

  gl.useProgram(program);
  gl.clearColor(0, 0, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "aCorner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const marksLocation = gl.getUniformLocation(program, "uMarks[0]");
  const aspectLocation = gl.getUniformLocation(program, "uAspect");
  const flameLocation = gl.getUniformLocation(program, "uFlame");
  const intensityLocation = gl.getUniformLocation(program, "uActive");
  const timeLocation = gl.getUniformLocation(program, "uSeconds");
  const marksBuffer = new Float32Array(maxMarks * 3);
  let width = 1;
  let height = 1;
  let quality = 1;
  canvas.dataset.ready = "true";

  function resize(nextWidth: number, nextHeight: number) {
    width = nextWidth;
    height = nextHeight;
    // The flame is vector art. Only the scorch buffer uses this pixel budget.
    const ratio = Math.min(1.15, window.devicePixelRatio || 1, Math.sqrt(145_000 / (width * height))) * quality;
    const pixelsWide = Math.max(1, Math.round(width * ratio));
    const pixelsHigh = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
      canvas.width = pixelsWide;
      canvas.height = pixelsHigh;
      gl?.viewport(0, 0, pixelsWide, pixelsHigh);
    }
  }

  function draw(marks: BurnMark[], flame: FlamePoint | null, seconds: number) {
    if (!gl || gl.isContextLost()) {
      canvas.dataset.ready = "false";
      return;
    }
    if (marks.length === 0) {
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    marksBuffer.fill(0);
    let left = canvas.width;
    let right = 0;
    let bottom = canvas.height;
    let top = 0;
    for (let i = 0; i < marks.length && i < maxMarks; i++) {
      const { x, y, radius } = marks[i];
      marksBuffer[i * 3] = x;
      marksBuffer[i * 3 + 1] = y;
      marksBuffer[i * 3 + 2] = radius;
      const centerX = x * canvas.width;
      const centerY = (1 - y) * canvas.height;
      const reach = (radius + 0.16) * canvas.height;
      left = Math.min(left, Math.floor(centerX - reach));
      right = Math.max(right, Math.ceil(centerX + reach));
      bottom = Math.min(bottom, Math.floor(centerY - reach));
      top = Math.max(top, Math.ceil(centerY + reach));
    }
    // Marks only grow until the sheet is reset, so the pixels outside this
    // box stay transparent without running the fragment shader over them.
    left = Math.max(0, left);
    right = Math.min(canvas.width, right);
    bottom = Math.max(0, bottom);
    top = Math.min(canvas.height, top);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(left, bottom, right - left, top - bottom);
    gl.uniform3fv(marksLocation, marksBuffer);
    gl.uniform1f(aspectLocation, canvas.width / canvas.height);
    gl.uniform1f(timeLocation, seconds % 180);
    gl.uniform1f(intensityLocation, Number(Boolean(flame)));
    gl.uniform2f(flameLocation, flame?.x ?? 0, flame?.y ?? 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const onLost = () => { canvas.dataset.ready = "false"; };
  canvas.addEventListener("webglcontextlost", onLost);
  return {
    resize,
    setScale(scale) {
      quality = scale;
      resize(width, height);
    },
    draw,
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      dispose();
    },
  };
}
