import type { BurnModel } from "./terms-burn-model.ts";

export interface FireRenderer {
  resize(width: number, height: number): void;
  setScale(scale: number): void;
  refreshPrint(): void;
  draw(model: BurnModel, seconds: number): void;
  dispose(): void;
}

export interface TorchRenderer {
  resize(width: number, height: number): void;
  draw(seconds: number, intensity: number): void;
  dispose(): void;
}

const vertexSource = `
attribute vec2 aCorner;
varying vec2 vPaper;

void main() {
  gl_Position = vec4(aCorner, 0.0, 1.0);
  vPaper = vec2(aCorner.x + 1.0, 1.0 - aCorner.y) * 0.5;
}
`;

const noiseSource = `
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
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
`;

const paperSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vPaper;
uniform sampler2D uFuel;
uniform sampler2D uPrint;
uniform float uAspect;
uniform float uSeconds;

${noiseSource}

void main() {
  vec2 p = vPaper * vec2(uAspect, 1.0);
  float pulp = noise(p * 17.0);
  float fine = noise(p * 54.0);
  vec2 grainDirection = vec2(pulp, noise(p * 15.0 + vec2(7.1, 4.2))) - 0.5;
  vec2 roughness = vec2(fine, noise(p * 68.0 + vec2(2.6, 9.1))) - 0.5;
  vec2 sampleAt = clamp(vPaper + (grainDirection * 0.158 + roughness * 0.051) / vec2(uAspect, 1.0), 0.0, 1.0);
  vec3 fuel = texture2D(uFuel, sampleAt).rgb;
  if (fuel.r > 0.998) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float grain = hash(floor(gl_FragCoord.xy));
  float fibres = noise(p * vec2(57.0, 230.0));
  float consumed = clamp(fuel.r + (0.38 * (fine - 0.5) + 0.26 * (grain - 0.5)) * fuel.r * (1.0 - fuel.r), 0.0, 1.0);
  float paper = 1.0 - smoothstep(0.67, 0.995, consumed);
  // Soot darkens the fibres ahead of the torn edge, especially above a hot patch.
  float lower = texture2D(uFuel, sampleAt + vec2(0.0, 0.061)).r;
  float side = texture2D(uFuel, sampleAt + vec2((fine - 0.5) * 0.14 / uAspect, -0.019)).r;
  float smoke = smoothstep(0.021, 0.68, max(lower * 0.88, side * 0.63) - consumed * 0.42);
  smoke *= (0.57 + pulp * 0.44) * (1.0 - smoothstep(0.17, 0.89, consumed));

  vec3 parchment = mix(vec3(0.86, 0.81, 0.69), vec3(0.98, 0.95, 0.86),
    0.58 + pulp * 0.19 + (fibres - 0.5) * 0.16 + (grain - 0.5) * 0.10);
  parchment += (0.4 - length(vPaper - vec2(0.40, 0.22))) * 0.035;
  vec3 toasted = mix(vec3(0.20, 0.105, 0.069), vec3(0.51, 0.32, 0.21),
    0.25 + fibres * 0.37 + fuel.b * 0.18);
  vec3 charcoal = mix(vec3(0.046, 0.035, 0.027), vec3(0.24, 0.153, 0.106), grain * 0.52 + pulp * 0.22);
  vec3 material = mix(parchment, vec3(0.22, 0.169, 0.134), smoke * 0.84);
  material = mix(material, toasted, smoothstep(0.045, 0.55, consumed));
  material = mix(material, charcoal, smoothstep(0.40, 0.85, consumed));

  vec4 glyph = texture2D(uPrint, vPaper);
  float ink = glyph.a * (1.0 - smoothstep(0.27, 0.76, consumed));
  vec3 heatedInk = mix(glyph.rgb, vec3(0.58, 0.22, 0.07), smoothstep(0.22, 0.64, consumed) * fuel.g);
  material = mix(material, heatedInk, ink);

  float patches = smoothstep(0.39, 0.77, noise(p * 22.0 + vec2(3.0, 11.0)) * 0.74 + fine * 0.26);
  float flicker = 0.78 + 0.22 * sin(uSeconds * 9.0 + pulp * 15.0 + p.y * 8.0);
  float coal = fuel.g * smoothstep(0.46, 0.77, consumed) * (1.0 - smoothstep(0.86, 0.99, consumed));
  float sparks = coal * (0.13 + 0.87 * patches) * flicker * (0.57 + grain * 0.43);
  vec3 ember = mix(vec3(0.82, 0.25, 0.066), vec3(1.0, 0.73, 0.38), pow(sparks, 2.0));
  vec3 color = mix(material, ember, clamp(sparks * 1.30, 0.0, 1.0));
  gl_FragColor = vec4(color, max(paper, sparks * 0.58));
}
`;

const torchSource = `
precision mediump float;
varying vec2 vPaper;
uniform float uIntensity;
uniform float uSeconds;

${noiseSource}

void main() {
  float turbo = pow(uIntensity, 0.65);
  float reach = mix(0.40, 0.98, turbo);
  float h = (1.0 - vPaper.y) / reach;
  if (h > 1.13 || uIntensity < 0.01) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float breeze = noise(vec2(vPaper.y * 7.0 + uSeconds * 5.0, uSeconds * 1.18));
  float gas = noise(vec2(vPaper.x * 18.0, h * 11.0 + uSeconds * (8.0 + 10.0 * turbo)));
  float sway = (breeze - 0.5) * h * mix(0.21, 0.10, turbo);
  float width = mix(0.102, 0.21, turbo) * (1.04 - 0.77 * smoothstep(0.11, 1.0, h));
  width *= 0.77 + gas * 0.45;
  float x = abs(vPaper.x - 0.5 - sway) / max(width, 0.006);
  float start = smoothstep(0.0, 0.04, h);
  float upper = 1.0 - smoothstep(0.65 + gas * 0.18, 1.10, h);
  float plume = (1.0 - smoothstep(0.22, 1.30, x)) * upper * start;
  float halo = (1.0 - smoothstep(0.30, 2.5, x)) * upper * start * (0.18 + turbo * 0.21);
  float core = (1.0 - smoothstep(0.08, 0.62, x)) * (1.0 - smoothstep(0.32, 0.86, h)) * start;

  vec3 warm = mix(vec3(1.0, 0.32, 0.045), vec3(1.0, 0.67, 0.23), gas * 0.58 + core * 0.28);
  vec3 blue = mix(vec3(0.09, 0.39, 1.0), vec3(0.50, 0.87, 1.0), core);
  float blueFront = 1.0 - smoothstep(0.11, 0.59 + turbo * 0.20, h);
  vec3 light = mix(warm, blue, clamp(blueFront + turbo * (1.0 - smoothstep(0.44, 1.01, h)) * 0.3, 0.0, 1.0));
  light = mix(light, vec3(0.98, 0.96, 0.83), core * (0.46 + turbo * 0.5));
  gl_FragColor = vec4(light, max(halo, plume * (0.77 + 0.23 * turbo)));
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

function createLayer(canvas: HTMLCanvasElement, fragmentSource: string) {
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
  const onLost = () => { canvas.dataset.ready = "false"; };
  const dispose = () => {
    canvas.removeEventListener("webglcontextlost", onLost);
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
  canvas.addEventListener("webglcontextlost", onLost);

  return {
    gl,
    program,
    dispose,
    resize(width: number, height: number, quality: number, budget: number) {
      const ratio = Math.min(1.3, window.devicePixelRatio || 1, Math.sqrt(budget / (width * height))) * quality;
      const pixelsWide = Math.max(1, Math.round(width * ratio));
      const pixelsHigh = Math.max(1, Math.round(height * ratio));
      if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
        canvas.width = pixelsWide;
        canvas.height = pixelsHigh;
        gl.viewport(0, 0, pixelsWide, pixelsHigh);
      }
    },
    draw() {
      if (gl.isContextLost()) return onLost();
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.dataset.ready = "true";
    },
  };
}

function texture(gl: WebGLRenderingContext, unit: number) {
  const image = gl.createTexture();
  if (!image) return null;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return image;
}

function paintPrint(ctx: CanvasRenderingContext2D, element: HTMLElement | null) {
  if (!element) return;
  const paper = element.getBoundingClientRect();
  const range = document.createRange();
  for (const child of Array.from(element.children)) {
    const text = child.firstChild;
    if (!(text instanceof Text)) continue;
    const style = getComputedStyle(child);
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.fillStyle = style.color;
    if ("letterSpacing" in ctx) ctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
    const ascent = ctx.measureText("Hg").fontBoundingBoxAscent || parseFloat(style.fontSize) * 0.81;
    let line: DOMRect | undefined;
    let start = 0;
    const printLine = (end: number) => {
      if (line) ctx.fillText(text.data.slice(start, end).trimEnd(), line.left - paper.left, line.top - paper.top + ascent);
    };
    for (let index = 0; index < text.length; index++) {
      range.setStart(text, index);
      range.setEnd(text, index + 1);
      const rect = range.getBoundingClientRect();
      if (rect.width === 0) continue;
      if (!line || Math.abs(rect.top - line.top) > 1) {
        printLine(index);
        line = rect;
        start = index;
      }
    }
    printLine(text.length);

    const border = parseFloat(style.borderBottomWidth);
    if (border > 0) {
      const rect = child.getBoundingClientRect();
      ctx.fillStyle = style.borderBottomColor;
      ctx.fillRect(rect.left - paper.left, rect.bottom - paper.top - border, rect.width, border);
    }
  }
}

export function createFireRenderer(canvas: HTMLCanvasElement, print: HTMLElement | null): FireRenderer | undefined {
  const layer = createLayer(canvas, paperSource);
  if (!layer) return;
  const { gl, program } = layer;
  const fuel = texture(gl, 0);
  const ink = texture(gl, 1);
  const raster = document.createElement("canvas");
  const ctx = raster.getContext("2d");
  const dispose = () => {
    if (fuel) gl.deleteTexture(fuel);
    if (ink) gl.deleteTexture(ink);
    layer.dispose();
  };
  if (!fuel || !ink || !ctx) {
    dispose();
    return;
  }
  gl.uniform1i(gl.getUniformLocation(program, "uFuel"), 0);
  gl.uniform1i(gl.getUniformLocation(program, "uPrint"), 1);
  const aspectLocation = gl.getUniformLocation(program, "uAspect");
  const timeLocation = gl.getUniformLocation(program, "uSeconds");
  let width = 1;
  let height = 1;
  let quality = 1;
  let initializedFuel = false;
  let dirtyPrint = true;

  function resize(nextWidth: number, nextHeight: number) {
    width = Math.max(1, nextWidth);
    height = Math.max(1, nextHeight);
    layer?.resize(width, height, quality, 150_000);
    dirtyPrint = true;
  }

  return {
    resize,
    setScale(scale) {
      quality = scale;
      resize(width, height);
    },
    refreshPrint() { dirtyPrint = true; },
    draw(model, seconds) {
      if (gl.isContextLost()) {
        canvas.dataset.ready = "false";
        return;
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fuel);
      if (initializedFuel) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, model.width, model.height, gl.RGBA, gl.UNSIGNED_BYTE, model.pixels);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, model.width, model.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, model.pixels);
        initializedFuel = true;
      }
      if (dirtyPrint) {
        raster.width = canvas.width;
        raster.height = canvas.height;
        ctx.setTransform(raster.width / width, 0, 0, raster.height / height, 0, 0);
        paintPrint(ctx, print);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, ink);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, raster);
        dirtyPrint = false;
      }
      gl.uniform1f(aspectLocation, width / height);
      gl.uniform1f(timeLocation, seconds % 180);
      layer.draw();
    },
    dispose,
  };
}

export function createTorchRenderer(canvas: HTMLCanvasElement): TorchRenderer | undefined {
  const layer = createLayer(canvas, torchSource);
  if (!layer) return;
  const { gl, program } = layer;
  const time = gl.getUniformLocation(program, "uSeconds");
  const intensity = gl.getUniformLocation(program, "uIntensity");
  return {
    resize(width, height) {
      layer.resize(Math.max(1, width), Math.max(1, height), 1, 26_000);
    },
    draw(seconds, boost) {
      gl.uniform1f(time, seconds % 180);
      gl.uniform1f(intensity, Math.max(0, Math.min(1, boost)));
      layer.draw();
    },
    dispose: layer.dispose,
  };
}
