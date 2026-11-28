export type WaveRequest =
  | { kind: "init"; canvas: OffscreenCanvas }
  | { kind: "play"; id: number; startsAt: number; duration: number; width: number; height: number }
  | { kind: "stop" };

export type WaveEvent = { kind: "ready" } | { kind: "painted"; id: number } | { kind: "unavailable" };

const vertexSource = `
attribute vec2 aCorner;
varying vec2 vScreen;
void main() {
  vScreen = vec2(aCorner.x + 1.0, 1.0 - aCorner.y) * 0.5;
  gl_Position = vec4(aCorner, 0.0, 1.0);
}
`;

const fragmentSource = `
precision mediump float;
varying vec2 vScreen;
uniform float uProgress;

void main() {
  float across = vScreen.x - 0.5;
  float bow = across * across * 0.10;
  float distance = vScreen.y - mix(-0.17, 1.15, uProgress) - bow;
  float body = distance / 0.115;
  float edge = (distance + 0.018) / 0.022;
  float wake = (distance + 0.065) / 0.19;
  float band = exp(-body * body) * 0.099 + exp(-wake * wake) * 0.056;
  float trace = exp(-edge * edge);
  float rows = 0.91 + 0.09 * cos(vScreen.y * 226.0);
  float envelope = smoothstep(0.02, 0.22, uProgress) * (1.0 - smoothstep(0.76, 1.0, uProgress));
  float sides = 1.0 - 1.25 * across * across;
  vec3 amber = mix(vec3(0.77, 0.24, 0.12), vec3(1.0, 0.68, 0.46), trace * 0.58 + 0.24);
  gl_FragColor = vec4(amber, (band + trace * 0.043) * envelope * sides * rows);
}
`;

function createWave(canvas: OffscreenCanvas) {
  const gl = canvas.getContext("webgl", {
    alpha: true, antialias: false, depth: false, powerPreference: "low-power", premultipliedAlpha: false,
  });
  if (!gl) return;

  const program = gl.createProgram();
  const triangle = gl.createBuffer();
  if (!program || !triangle) return;

  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      gl.deleteBuffer(triangle);
      return;
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }

  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteBuffer(triangle);
    return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "aCorner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const progress = gl.getUniformLocation(program, "uProgress");

  return { canvas, gl, progress };
}

let renderer: ReturnType<typeof createWave>;
let cancel: (() => void) | undefined;

function stop() {
  cancel?.();
  cancel = undefined;
  const gl = renderer?.gl;
  if (gl && !gl.isContextLost()) gl.clear(gl.COLOR_BUFFER_BIT);
}

function enqueue(draw: (now: number) => void) {
  if (typeof requestAnimationFrame === "function") {
    const frame = requestAnimationFrame(draw);
    cancel = () => cancelAnimationFrame(frame);
  } else {
    const timer = setTimeout(() => draw(performance.now()), 16);
    cancel = () => clearTimeout(timer);
  }
}

function play(next: Extract<WaveRequest, { kind: "play" }>) {
  if (!renderer) return;
  stop();
  const { gl, canvas, progress } = renderer;
  canvas.width = next.width;
  canvas.height = next.height;
  gl.viewport(0, 0, next.width, next.height);
  let painted = false;

  function draw(now: number) {
    const time = (performance.timeOrigin + now - next.startsAt) / next.duration;
    if (time >= 1 || gl.isContextLost()) {
      stop();
      return;
    }
    gl.uniform1f(progress, Math.max(0, time));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!painted) {
      painted = true;
      postMessage({ kind: "painted", id: next.id } satisfies WaveEvent);
    }
    enqueue(draw);
  }

  draw(performance.now());
}

addEventListener("message", ({ data }: MessageEvent<WaveRequest>) => {
  if (data.kind === "init") {
    renderer = createWave(data.canvas);
    postMessage({ kind: renderer ? "ready" : "unavailable" } satisfies WaveEvent);
  } else if (data.kind === "play") play(data);
  else stop();
});
