const VERTEX = /* glsl */ `
  attribute vec2 position;

  void main() {
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision mediump float;
  uniform vec2 resolution;
  uniform float scan;
  uniform float lockOn;

  const float TAU = 6.2831853;

  void main() {
    vec2 point = (gl_FragCoord.xy - 0.5 * resolution) / min(resolution.x, resolution.y);
    float distanceToCenter = length(point);
    float angle = atan(point.y, point.x);
    float detail = 1.0 / min(resolution.x, resolution.y);

    float frame = 1.0 - smoothstep(0.47, 0.49, distanceToCenter);
    float trace = abs(fract(distanceToCenter * 18.0 + 0.5) - 0.5) / 18.0;
    float rings = 1.0 - smoothstep(detail * 0.45, detail * 1.4, trace);
    float ticks = smoothstep(0.43, 0.445, distanceToCenter) * frame;
    ticks *= 1.0 - smoothstep(0.025, 0.045, abs(fract(angle / TAU * 64.0) - 0.5));
    float opacity = (rings * frame * 0.12 + ticks * 0.40) * smoothstep(0.12, 0.24, distanceToCenter);

    float phase = clamp(scan, 0.0, 1.0);
    float sweepAngle = TAU * (0.25 - phase);
    float angleBehind = mod(angle - sweepAngle + TAU, TAU);
    float cone = exp(-angleBehind * 3.1) * (1.0 - smoothstep(0.75, 1.45, angleBehind));
    float sweepEnvelope = smoothstep(0.0, 0.09, phase) * (1.0 - smoothstep(0.81, 1.0, phase));
    opacity += cone * frame * smoothstep(0.05, 0.23, distanceToCenter) * sweepEnvelope * 0.74;

    float beacon = max(0.0, 1.0 - abs(distanceToCenter - 0.32) * 15.0);
    opacity = min(0.86, opacity + beacon * lockOn * 0.31);
    vec3 tint = mix(vec3(0.65, 0.76, 0.57), vec3(1.0, 0.66, 0.37), max(sweepEnvelope, lockOn));
    gl_FragColor = vec4(tint * opacity, opacity);
  }
`;

function compileShader(gl: WebGLRenderingContext, kind: number, source: string) {
  const shader = gl.createShader(kind);
  if (!shader) return null;

  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;

  gl.deleteShader(shader);
  return null;
}

export function attachSignalShader(canvas: HTMLCanvasElement): (() => void) | undefined {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  });
  if (!gl) return;

  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  const buffer = gl.createBuffer();

  if (vertex && fragment && program) {
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
  }

  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!program || !buffer || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteBuffer(buffer);
    return;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const size = gl.getUniformLocation(program, "resolution");
  const scan = gl.getUniformLocation(program, "scan");
  const lock = gl.getUniformLocation(program, "lockOn");
  let frame = 0;
  let scanStart = 0;
  let width = 0;
  let height = 0;

  function draw(time: number) {
    frame = 0;
    if (!gl || gl.isContextLost() || width === 0 || height === 0) return;

    const state = canvas.dataset.state;
    const sweep = state === "scanning" ? (time - scanStart) / 700 : 0;
    gl.uniform2f(size, width, height);
    gl.uniform1f(scan, sweep);
    gl.uniform1f(lock, state === "found" ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.dataset.ready = "true";
    if (state === "scanning" && sweep < 1) queueDraw();
  }

  function queueDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  const resize = new ResizeObserver(([entry]) => {
    const bounds = entry.contentRect;
    if (!bounds.width || !bounds.height) return;

    const scale = Math.min(window.devicePixelRatio || 1, 600 / Math.max(bounds.width, bounds.height));
    width = Math.max(1, Math.round(bounds.width * scale));
    height = Math.max(1, Math.round(bounds.height * scale));
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
    queueDraw();
  });
  resize.observe(canvas);

  const changes = new MutationObserver(() => {
    scanStart = performance.now();
    queueDraw();
  });
  changes.observe(canvas, { attributes: true, attributeFilter: ["data-state"] });
  scanStart = performance.now();

  function clearCanvas() {
    cancelAnimationFrame(frame);
    frame = 0;
    delete canvas.dataset.ready;
  }

  canvas.addEventListener("webglcontextlost", clearCanvas);

  return () => {
    clearCanvas();
    resize.disconnect();
    changes.disconnect();
    canvas.removeEventListener("webglcontextlost", clearCanvas);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  };
}
