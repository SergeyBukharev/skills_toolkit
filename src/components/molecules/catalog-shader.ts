const vertexSource = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_uv = a_position * 0.5 + 0.5;
}`;
const fragmentSource = `
precision mediump float;
varying vec2 v_uv;
uniform float u_time;
uniform float u_variant;
void main() {
  vec2 point = v_uv - vec2(0.5);
  float body = 1.0 - smoothstep(0.22, 0.42, length(point * vec2(1.0, 1.16)));
  float band = point.x + point.y * (0.32 + u_variant * 0.12);
  float offset = mix(-0.64, 0.64, u_time);
  float thinDistance = (band - offset) * 24.0;
  float broadDistance = (band - offset) * 9.0;
  float lobe = exp(-thinDistance * thinDistance);
  float broad = exp(-broadDistance * broadDistance);
  gl_FragColor = vec4(mix(vec3(0.98, 0.66, 0.44), vec3(1.0), lobe),
    (lobe * 0.38 + broad * 0.13) * body);
}`;

export function playCatalogShader(canvas: HTMLCanvasElement, variant: number) {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: false,
  });
  if (!gl) return;
  const vertex = gl.createShader(gl.VERTEX_SHADER);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  let frame = 0;
  const cleanup = () => {
    cancelAnimationFrame(frame);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
  };
  if (!vertex || !fragment || !program || !buffer) {
    cleanup();
    return;
  }
  gl.shaderSource(vertex, vertexSource);
  gl.shaderSource(fragment, fragmentSource);
  gl.compileShader(vertex);
  gl.compileShader(fragment);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    cleanup();
    return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const position = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const time = gl.getUniformLocation(program, "u_time");
  gl.uniform1f(gl.getUniformLocation(program, "u_variant"), variant);
  gl.viewport(0, 0, canvas.width, canvas.height);
  const start = performance.now();
  let stopped = false;
  function stop() {
    if (!stopped) {
      stopped = true;
      cleanup();
    }
  }
  function draw(now: number) {
    if (!gl || gl.isContextLost()) {
      stop();
      return;
    }
    const progress = Math.min(1, (now - start) / 820);
    gl.uniform1f(time, progress);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (progress < 1) frame = requestAnimationFrame(draw);
    else stop();
  }
  frame = requestAnimationFrame(draw);
  return stop;
}
