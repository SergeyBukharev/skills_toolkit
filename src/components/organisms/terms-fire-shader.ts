import type { BurnModel, BurnPoint } from "./terms-burn-model.ts";

export interface FireRenderer {
  resize(width: number, height: number): void;
  setScale(scale: number): void;
  refreshPrint(): void;
  draw(model: BurnModel, seconds: number): void;
  dispose(): void;
}

export interface TorchRenderer {
  resize(width: number, height: number): void;
  draw(seconds: number, intensity: number, nozzle: BurnPoint, lighterWidth: number): void;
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
  float paper = 1.0 - smoothstep(0.72, 0.995, consumed);
  // Rising heat toasts the paper above a hot patch before it reaches the opening.
  float lower = texture2D(uFuel, sampleAt + vec2(0.0, 0.042)).r;
  float side = texture2D(uFuel, sampleAt + vec2((fine - 0.5) * 0.09 / uAspect, -0.017)).r;
  float scorch = smoothstep(0.025, 0.77, max(lower * 0.88, side * 0.63) - consumed * 0.36);
  scorch *= (0.61 + pulp * 0.36) * (1.0 - smoothstep(0.34, 0.85, consumed));

  vec3 parchment = mix(vec3(0.86, 0.81, 0.69), vec3(0.98, 0.95, 0.86),
    0.58 + pulp * 0.19 + (fibres - 0.5) * 0.16 + (grain - 0.5) * 0.10);
  parchment += (0.4 - length(vPaper - vec2(0.40, 0.22))) * 0.035;
  vec3 toasted = mix(vec3(0.47, 0.19, 0.055), vec3(0.87, 0.58, 0.30), fibres * 0.52 + pulp * 0.28);
  vec3 charcoal = mix(vec3(0.05, 0.031, 0.021), vec3(0.29, 0.144, 0.063), grain * 0.43 + pulp * 0.22);
  vec3 material = mix(parchment, toasted, max(scorch * 0.87, smoothstep(0.035, 0.50, consumed)));
  material = mix(material, charcoal, smoothstep(0.29, 0.74, consumed));

  vec4 glyph = texture2D(uPrint, vPaper);
  float ink = glyph.a * (1.0 - smoothstep(0.27, 0.76, consumed));
  vec3 heatedInk = mix(glyph.rgb, vec3(0.58, 0.22, 0.07), smoothstep(0.22, 0.64, consumed) * fuel.g);
  material = mix(material, heatedInk, ink);

  float currents = noise(p * 12.0 + vec2(uSeconds * 0.72, -uSeconds * 1.38));
  float pulse = 0.5 + 0.5 * sin(uSeconds * mix(3.0, 8.0, fuel.b) + fine * 7.0 + pulp * 14.0);
  float patches = smoothstep(0.24, 0.78, currents * 0.60 + pulse * 0.24 + fibres * 0.16);
  float rim = smoothstep(0.53, 0.81, consumed) * (1.0 - smoothstep(0.92, 0.998, consumed));
  float glowing = rim * fuel.g * (0.36 + patches * 0.81);
  float heat = smoothstep(0.08, 0.84, glowing * (0.82 + fibres * 0.37));
  vec3 ember = mix(vec3(0.55, 0.086, 0.018), vec3(1.0, 0.30, 0.035), smoothstep(0.0, 0.54, heat));
  ember = mix(ember, vec3(1.0, 0.66, 0.22), smoothstep(0.31, 0.82, heat));
  ember = mix(ember, vec3(1.0, 0.90, 0.55), smoothstep(0.78, 1.0, heat) * (0.45 + grain * 0.55));
  vec3 color = mix(material, ember, clamp(glowing * 1.52, 0.0, 1.0));
  gl_FragColor = vec4(color, max(paper, glowing * (0.63 + patches * 0.24)));
}
`;

const torchSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vPaper;
uniform vec2 uScene;
uniform vec2 uNozzle;
uniform float uSize;
uniform float uIntensity;
uniform float uSeconds;

${noiseSource}

void main() {
  if (uIntensity < 0.01) {
    gl_FragColor = vec4(0.0);
    return;
  }
  vec2 position = vPaper * uScene;
  vec2 jet = (position - uNozzle) * vec2(1.0, -1.0);
  float turbo = pow(uIntensity, 0.72);
  float draft = noise(vec2(uSeconds * 6.4, 2.9));
  float plumeLength = uSize * mix(40.0, 152.0, turbo) * (0.92 + 0.15 * draft);
  float reach = min(plumeLength, max(1.0, (uNozzle.y - 6.0) / 1.15));
  if (jet.y > reach * 1.14 || jet.y < -15.0 * uSize || abs(jet.x) > 54.0 * uSize) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float h = jet.y / reach;
  float flow = uSeconds * mix(7.0, 16.0, turbo);
  float curl = noise(vec2(h * 5.4 - flow * 0.32, uSeconds * 2.3));
  float eddy = noise(vec2(jet.x * 0.18 / uSize, h * 10.0 - flow));
  float breadth = uSize * max(0.42, sqrt(reach / plumeLength));
  float sway = (curl - 0.46) * mix(18.0, 10.0, turbo) * breadth * smoothstep(0.04, 0.82, h);
  float taper = 1.0 - 0.85 * smoothstep(0.37, 1.10, h);
  float belly = 0.55 + 0.60 * sin(clamp(h, 0.0, 1.0) * 3.1416);
  float width = mix(7.1, 14.6, turbo) * breadth * taper * belly * (0.68 + eddy * 0.54);
  float axis = jet.x - sway;
  float crossSection = abs(axis) / max(width, 0.8);
  float foot = smoothstep(-3.0, max(2.5, reach * 0.042), jet.y);
  float tip = 1.0 - smoothstep(0.70 + curl * 0.10, 1.01 + eddy * 0.10, h);
  float sheath = (1.0 - smoothstep(0.29, 1.42, crossSection)) * tip * foot;
  float heart = (1.0 - smoothstep(0.06, 0.80, crossSection)) * (1.0 - smoothstep(0.50, 0.92, h)) * foot;
  float blueRoot = 1.0 - smoothstep(0.12, 0.47 + turbo * 0.03, h);
  vec3 gold = mix(vec3(1.0, 0.25, 0.024), vec3(1.0, 0.70, 0.29), 0.21 * eddy + heart * 0.75);
  vec3 blue = mix(vec3(0.18, 0.38, 0.97), vec3(0.55, 0.89, 1.0), heart);
  vec3 flame = mix(gold, blue, blueRoot);
  flame = mix(flame, vec3(1.0, 0.95, 0.77), smoothstep(0.24, 0.96, heart) * (0.66 + 0.32 * turbo));

  vec2 glowPosition = vec2(axis / (breadth * mix(20.0, 43.0, turbo)), (h - 0.24) / 0.75);
  float glow = (1.0 - smoothstep(0.05, 1.0, dot(glowPosition, glowPosition))) * (0.11 + 0.12 * turbo);
  glow *= smoothstep(-14.0 * uSize, 12.0 * uSize, jet.y) * tip;
  vec3 light = mix(vec3(1.0, 0.32, 0.065), vec3(0.32, 0.56, 0.95), blueRoot * 0.75);
  glow *= 1.0 - sheath;
  float alpha = sheath + glow;
  vec3 color = (flame * sheath + light * glow) / max(0.001, alpha);
  vec2 wall = min(position, uScene - position);
  float fade = smoothstep(0.0, 9.0, min(wall.x, wall.y));
  gl_FragColor = vec4(color, alpha * fade);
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
      if (canvas.dataset.ready !== "true") canvas.dataset.ready = "true";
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
  const scaleX = paper.width / Math.max(1, element.offsetWidth) || 1;
  const scaleY = paper.height / Math.max(1, element.offsetHeight) || 1;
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
      if (line) ctx.fillText(text.data.slice(start, end).trimEnd(), (line.left - paper.left) / scaleX, (line.top - paper.top) / scaleY + ascent);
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
      ctx.fillRect((rect.left - paper.left) / scaleX, (rect.bottom - paper.top) / scaleY - border, rect.width / scaleX, border);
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
    layer?.resize(width, height, quality, 192_000);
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
  const scene = gl.getUniformLocation(program, "uScene");
  const origin = gl.getUniformLocation(program, "uNozzle");
  const size = gl.getUniformLocation(program, "uSize");
  return {
    resize(width, height) {
      layer.resize(Math.max(1, width), Math.max(1, height), 1, 65_000);
      gl.uniform2f(scene, width, height);
    },
    draw(seconds, boost, nozzle, lighterWidth) {
      gl.uniform1f(time, seconds % 180);
      gl.uniform1f(intensity, Math.max(0, Math.min(1, boost)));
      gl.uniform2f(origin, nozzle.x, nozzle.y);
      gl.uniform1f(size, lighterWidth / 76);
      layer.draw();
    },
    dispose: layer.dispose,
  };
}
