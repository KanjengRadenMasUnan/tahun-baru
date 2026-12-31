



import {
  ARCHETYPE_LIST,
  CONFETTI_RGB_NORM,
  CORNER_COLORS_BY_IDX,
  CORNER_GLOW_NORM_BY_IDX,
  CORNER_MIX_NORM_BY_IDX,
  FADE_POW_125,
  FADE_POW_135,
  FADE_POW_140,
  FLASH_INDEX,
  GLOW_INDEX,
} from './fireworksAtlas.js';
import {
  CONFETTI_KIND_GLITTER,
  MAX_HISTORY_LEN,
  MAX_ROCKET_TRAIL,
} from './fireworksEngine.js';

const MAX_BATCH_QUADS = 12000;
const MAX_SMOKE_QUADS = 64;
const MAX_FLASH_QUADS = 32;
const MAX_GLOW_QUADS = 5200;
const MAX_CORNER_QUADS = 256;
const MAX_CONFETTI_QUADS = 640;

const SPRITE_FLOATS_PER_VERT = 5; 
const SPRITE_STRIDE = SPRITE_FLOATS_PER_VERT * 4;

const SOLID_VERT_BYTES = 16;
const SOLID_QUAD_BYTES = SOLID_VERT_BYTES * 4;
const SOLID_STRIDE = SOLID_VERT_BYTES;
const SOFT_SCALE = 0.5; 
const FULL_UV = { u0: 0, v0: 0, u1: 1, v1: 1 };

const SPRITE_VS = `
precision highp float;
attribute vec2 aPos;
attribute vec2 aUv;
attribute float aAlpha;
uniform vec2 uScale;
varying vec2 vUv;
varying float vAlpha;
void main() {
  vec2 clip = aPos * uScale - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  vUv = aUv;
  vAlpha = aAlpha;
}
`;

const SPRITE_FS = `
precision mediump float;
uniform sampler2D uAtlas;
varying vec2 vUv;
varying float vAlpha;
void main() {
  vec4 tex = texture2D(uAtlas, vUv);
  gl_FragColor = tex * vAlpha;
}
`;

const SOLID_VS = `
precision highp float;
attribute vec2 aPos;
attribute vec4 aColor;
attribute float aEdge;
uniform vec2 uScale;
varying vec4 vColor;
varying float vEdge;
void main() {
  vec2 clip = aPos * uScale - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  vColor = aColor;
  vEdge = aEdge;
}
`;

const SOLID_FS = `
precision mediump float;
varying vec4 vColor;
varying float vEdge;
void main() {
  // Feather linear (tanpa smoothstep) — profil identik: 1.0 pada |edge|<=0.55, 0.0 pada 1.0
  float feather = clamp((1.0 - abs(vEdge)) * 2.2222, 0.0, 1.0);
  float a = vColor.a * feather;
  gl_FragColor = vec4(vColor.rgb * a, a);
}
`;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl, vsSrc, fsSrc, attribBindings) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  if (!vs) return null;
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!fs) {
    gl.deleteShader(vs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  for (let i = 0; i < attribBindings.length; i++) {
    gl.bindAttribLocation(prog, i, attribBindings[i]);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  return { prog, vs, fs };
}

export function createWebGLRenderer(canvas, atlasData, options = {}) {
  if (!canvas || !atlasData || !atlasData.atlas) return null;
  const onContextLost = typeof options.onContextLost === 'function' ? options.onContextLost : null;

  const ctxAttrs = {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  };

  let gl = null;
  try {
    gl = canvas.getContext('webgl', ctxAttrs) || canvas.getContext('experimental-webgl', ctxAttrs);
  } catch {
    return null;
  }
  if (!gl) return null;

  const spriteProgInfo = createProgram(gl, SPRITE_VS, SPRITE_FS, ['aPos', 'aUv', 'aAlpha']);
  if (!spriteProgInfo) return null;
  const solidProgInfo = createProgram(gl, SOLID_VS, SOLID_FS, ['aPos', 'aColor', 'aEdge']);
  if (!solidProgInfo) {
    gl.deleteProgram(spriteProgInfo.prog);
    gl.deleteShader(spriteProgInfo.vs);
    gl.deleteShader(spriteProgInfo.fs);
    return null;
  }

  const spriteProg = spriteProgInfo.prog;
  const solidProg = solidProgInfo.prog;

  
  const spPosLoc = gl.getAttribLocation(spriteProg, 'aPos');
  const spUvLoc = gl.getAttribLocation(spriteProg, 'aUv');
  const spAlphaLoc = gl.getAttribLocation(spriteProg, 'aAlpha');
  const spResLoc = gl.getUniformLocation(spriteProg, 'uScale');
  const spAtlasLoc = gl.getUniformLocation(spriteProg, 'uAtlas');

  const soPosLoc = gl.getAttribLocation(solidProg, 'aPos');
  const soColorLoc = gl.getAttribLocation(solidProg, 'aColor');
  const soEdgeLoc = gl.getAttribLocation(solidProg, 'aEdge');
  const soResLoc = gl.getUniformLocation(solidProg, 'uScale');

  
  const atlasTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, atlasTex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasData.atlas);
  const atlasW = atlasData.atlas.width || 0;
  const atlasH = atlasData.atlas.height || 0;
  const atlasIsPOT = atlasW > 0 && atlasH > 0 &&
    (atlasW & (atlasW - 1)) === 0 && (atlasH & (atlasH - 1)) === 0;
  if (atlasIsPOT) {
    
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  
  const indexArray = new Uint16Array(MAX_BATCH_QUADS * 6);
  for (let q = 0; q < MAX_BATCH_QUADS; q++) {
    const v = q * 4;
    const o = q * 6;
    indexArray[o] = v;
    indexArray[o + 1] = v + 1;
    indexArray[o + 2] = v + 2;
    indexArray[o + 3] = v;
    indexArray[o + 4] = v + 2;
    indexArray[o + 5] = v + 3;
  }
  const sharedIbo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sharedIbo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indexArray, gl.STATIC_DRAW);

  
  function allocDynamicVbo(quads, floatsPerVert) {
    const data = new Float32Array(quads * 4 * floatsPerVert);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    return { vbo, data, maxQuads: quads };
  }

  
  function allocSolidVbo(quads) {
    const buffer = new ArrayBuffer(quads * SOLID_QUAD_BYTES);
    const f32 = new Float32Array(buffer);
    const u8 = new Uint8Array(buffer);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, buffer.byteLength, gl.DYNAMIC_DRAW);
    return { vbo, buffer, f32, u8, byteLength: buffer.byteLength, maxQuads: quads };
  }

  const smokeBatch = allocDynamicVbo(MAX_SMOKE_QUADS, SPRITE_FLOATS_PER_VERT);
  const flashBatch = allocDynamicVbo(MAX_FLASH_QUADS, SPRITE_FLOATS_PER_VERT);
  const glowBatch = allocDynamicVbo(MAX_GLOW_QUADS, SPRITE_FLOATS_PER_VERT);
  const cornerBatch = allocSolidVbo(MAX_CORNER_QUADS);
  const ribbonBatch = allocSolidVbo(MAX_BATCH_QUADS);
  const confettiBatch = allocSolidVbo(MAX_CONFETTI_QUADS);
  
  const compositeBatch = allocDynamicVbo(1, SPRITE_FLOATS_PER_VERT);

  
  const polyX = new Float32Array(MAX_HISTORY_LEN + 2);
  const polyY = new Float32Array(MAX_HISTORY_LEN + 2);
  const polyNx = new Float32Array(MAX_HISTORY_LEN + 2);
  const polyNy = new Float32Array(MAX_HISTORY_LEN + 2);

  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);

  
  gl.useProgram(spriteProg);
  gl.uniform1i(spAtlasLoc, 0);

  
  
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sharedIbo);
  gl.enableVertexAttribArray(spPosLoc);
  gl.enableVertexAttribArray(spUvLoc);
  gl.enableVertexAttribArray(spAlphaLoc);
  gl.enableVertexAttribArray(soPosLoc);
  gl.enableVertexAttribArray(soColorLoc);
  gl.enableVertexAttribArray(soEdgeLoc);

  let logicalW = 1280;
  let logicalH = 720;
  let pixelW = 1;
  let pixelH = 1;
  let contextLost = false;
  let disposed = false;

  
  let boundProgram = null;
  let spScaleW = -1;
  let spScaleH = -1;
  let soScaleW = -1;
  let soScaleH = -1;

  
  const BLEND_OVER = 1;
  const BLEND_ADD = 2;
  let boundBlend = 0;
  function setBlend(mode) {
    if (boundBlend === mode) return;
    if (mode === BLEND_ADD) {
      gl.blendFunc(gl.ONE, gl.ONE);
    } else {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    boundBlend = mode;
  }

  const glowUVList = atlasData.glowUVList;
  const flashUVList = atlasData.flashUVList;
  const smokeUVList = atlasData.smokeUVList;
  const microBurstUVList = atlasData.microBurstUVList;
  const glintUV = atlasData.glintUV;
  const goldUV = glowUVList[GLOW_INDEX.gold];

  function handleContextLost(e) {
    e.preventDefault();
    contextLost = true;
    onContextLost?.();
  }
  canvas.addEventListener('webglcontextlost', handleContextLost, false);

  function resize(width, height, transformScale) {
    logicalW = width > 0 ? width : 1;
    logicalH = height > 0 ? height : 1;
    pixelW = Math.max(1, Math.round(logicalW * transformScale));
    pixelH = Math.max(1, Math.round(logicalH * transformScale));
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
    if (!contextLost && !disposed) {
      gl.viewport(0, 0, pixelW, pixelH);
    }
  }

  
  
  
  let softEnabled = true;
  let softFbo = null;
  let softTex = null;
  let softW = 0;
  let softH = 0;
  let softScale = SOFT_SCALE;

  
  function setSoftScale(scale) {
    const next = scale > 0 ? scale : SOFT_SCALE;
    if (next === softScale) return;
    softScale = next;
    disposeSoftTarget();
  }

  function disposeSoftTarget() {
    if (softFbo) {
      gl.deleteFramebuffer(softFbo);
      softFbo = null;
    }
    if (softTex) {
      gl.deleteTexture(softTex);
      softTex = null;
    }
    softW = 0;
    softH = 0;
  }

  function ensureSoftTarget() {
    if (!softEnabled) return false;
    const w = Math.max(1, Math.round(pixelW * softScale));
    const h = Math.max(1, Math.round(pixelH * softScale));
    if (softFbo && softW === w && softH === h) return true;
    disposeSoftTarget();
    const tex = gl.createTexture();
    const fbo = gl.createFramebuffer();
    if (!tex || !fbo) {
      softEnabled = false;
      return false;
    }
    gl.bindTexture(gl.TEXTURE_2D, tex);
    
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, atlasTex);
    if (!complete) {
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(tex);
      softEnabled = false;
      return false;
    }
    softFbo = fbo;
    softTex = tex;
    softW = w;
    softH = h;
    return true;
  }

  
  function toByte(v) {
    if (v <= 0) return 0;
    if (v >= 1) return 255;
    return (v * 255 + 0.5) | 0;
  }

  function writeSpriteQuad(buf, quadIdx, x0, y0, x1, y1, uv, alpha) {
    let o = quadIdx * 20; 
    const u0 = uv.u0;
    const v0 = uv.v0;
    const u1 = uv.u1;
    const v1 = uv.v1;

    buf[o++] = x0; buf[o++] = y0; buf[o++] = u0; buf[o++] = v0; buf[o++] = alpha;
    buf[o++] = x1; buf[o++] = y0; buf[o++] = u1; buf[o++] = v0; buf[o++] = alpha;
    buf[o++] = x1; buf[o++] = y1; buf[o++] = u1; buf[o++] = v1; buf[o++] = alpha;
    buf[o++] = x0; buf[o++] = y1; buf[o++] = u0; buf[o++] = v1; buf[o] = alpha;
  }

  function writeSolidQuad(
    batch, quadIdx,
    x0, y0, r0, g0, b0, a0, e0,
    x1, y1, r1, g1, b1, a1, e1,
    x2, y2, r2, g2, b2, a2, e2,
    x3, y3, r3, g3, b3, a3, e3
  ) {
    const f = batch.f32;
    const u = batch.u8;
    
    let o = quadIdx * 16; 
    let bo = quadIdx * SOLID_QUAD_BYTES + 8; 

    f[o] = x0; f[o + 1] = y0; f[o + 3] = e0;
    u[bo] = toByte(r0); u[bo + 1] = toByte(g0); u[bo + 2] = toByte(b0); u[bo + 3] = toByte(a0);
    o += 4; bo += SOLID_VERT_BYTES;

    f[o] = x1; f[o + 1] = y1; f[o + 3] = e1;
    u[bo] = toByte(r1); u[bo + 1] = toByte(g1); u[bo + 2] = toByte(b1); u[bo + 3] = toByte(a1);
    o += 4; bo += SOLID_VERT_BYTES;

    f[o] = x2; f[o + 1] = y2; f[o + 3] = e2;
    u[bo] = toByte(r2); u[bo + 1] = toByte(g2); u[bo + 2] = toByte(b2); u[bo + 3] = toByte(a2);
    o += 4; bo += SOLID_VERT_BYTES;

    f[o] = x3; f[o + 1] = y3; f[o + 3] = e3;
    u[bo] = toByte(r3); u[bo + 1] = toByte(g3); u[bo + 2] = toByte(b3); u[bo + 3] = toByte(a3);
  }

  function writeUniformQuad(batch, quadIdx, x0, y0, x1, y1, x2, y2, x3, y3, r, g, b, a, edge) {
    writeSolidQuad(
      batch, quadIdx,
      x0, y0, r, g, b, a, edge,
      x1, y1, r, g, b, a, edge,
      x2, y2, r, g, b, a, edge,
      x3, y3, r, g, b, a, edge
    );
  }

  function writeTriangle(batch, quadIdx, x0, y0, x1, y1, x2, y2, r, g, b, a) {
    writeUniformQuad(batch, quadIdx, x0, y0, x1, y1, x2, y2, x2, y2, r, g, b, a, 0);
  }

  function bindSpriteProgram() {
    if (boundProgram !== spriteProg) {
      gl.useProgram(spriteProg);
      boundProgram = spriteProg;
    }
    const sx = 2 / logicalW;
    const sy = 2 / logicalH;
    if (sx !== spScaleW || sy !== spScaleH) {
      gl.uniform2f(spResLoc, sx, sy);
      spScaleW = sx;
      spScaleH = sy;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlasTex);
  }

  function drawSpriteBatch(batch, quadCount) {
    if (quadCount <= 0) return 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, batch.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, batch.data.subarray(0, quadCount * 20));
    gl.vertexAttribPointer(spPosLoc, 2, gl.FLOAT, false, SPRITE_STRIDE, 0);
    gl.vertexAttribPointer(spUvLoc, 2, gl.FLOAT, false, SPRITE_STRIDE, 8);
    gl.vertexAttribPointer(spAlphaLoc, 1, gl.FLOAT, false, SPRITE_STRIDE, 16);
    gl.drawElements(gl.TRIANGLES, quadCount * 6, gl.UNSIGNED_SHORT, 0);
    return 1;
  }

  function bindSolidProgram() {
    if (boundProgram !== solidProg) {
      gl.useProgram(solidProg);
      boundProgram = solidProg;
    }
    const sx = 2 / logicalW;
    const sy = 2 / logicalH;
    if (sx !== soScaleW || sy !== soScaleH) {
      gl.uniform2f(soResLoc, sx, sy);
      soScaleW = sx;
      soScaleH = sy;
    }
  }

  function drawSolidBatch(batch, quadCount) {
    if (quadCount <= 0) return 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, batch.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, batch.u8.subarray(0, quadCount * SOLID_QUAD_BYTES));
    gl.vertexAttribPointer(soPosLoc, 2, gl.FLOAT, false, SOLID_STRIDE, 0);
    gl.vertexAttribPointer(soColorLoc, 4, gl.UNSIGNED_BYTE, true, SOLID_STRIDE, 8);
    gl.vertexAttribPointer(soEdgeLoc, 1, gl.FLOAT, false, SOLID_STRIDE, 12);
    gl.drawElements(gl.TRIANGLES, quadCount * 6, gl.UNSIGNED_SHORT, 0);
    return 1;
  }

  
  
  
  
  function computePolylineNormals(n) {
    for (let k = 0; k < n; k++) {
      let dx = 0;
      let dy = 0;
      if (k > 0) {
        dx += polyX[k] - polyX[k - 1];
        dy += polyY[k] - polyY[k - 1];
      }
      if (k < n - 1) {
        dx += polyX[k + 1] - polyX[k];
        dy += polyY[k + 1] - polyY[k];
      }
      const len = Math.sqrt(dx * dx + dy * dy);
      if (len > 1e-4) {
        polyNx[k] = -dy / len;
        polyNy[k] = dx / len;
      } else {
        polyNx[k] = 0;
        polyNy[k] = 1;
      }
    }
  }

  function render(engine, now, flags = {}) {
    if (contextLost || disposed) return 0;

    const clearOnly = Boolean(flags.clearOnly);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (clearOnly) return 0;

    let drawCalls = 0;
    const lowTier = engine.isMobilePerf || engine.isLowTier();
    const burstScale = engine.burstScale;
    const rocketScale = engine.rocketScale;
    const glowMult = engine.glowMult;
    const maxGlints = engine.maxGlints;

    
    const SMOKE_ALPHA_CUTOFF = lowTier ? 0.06 : 0.004;
    const FLASH_ALPHA_CUTOFF = lowTier ? 0.06 : 0.005;
    const FUSE_SPARK_ALPHA_CUTOFF = lowTier ? 0.06 : 0.01;
    const PARTICLE_TRAIL_ALPHA_CUTOFF = lowTier ? 0.06 : 0.02;
    const PARTICLE_GLOW_ALPHA_CUTOFF = lowTier ? 0.06 : 0.1;
    const MICRO_BURST_ALPHA_CUTOFF = lowTier ? 0.06 : 0.02;
    const CONFETTI_ALPHA_CUTOFF = lowTier ? 0.06 : 0.02;

    
    
    
    const smCount = engine.smCount;
    if (smCount > 0) {
      let q = 0;
      const buf = smokeBatch.data;
      const smx = engine.smx;
      const smy = engine.smy;
      const smSize = engine.smSize;
      const smMaxAlpha = engine.smMaxAlpha;
      const smLife = engine.smLife;
      const smAge = engine.smAge;
      const smKeyIdx = engine.smKeyIdx;

      for (let i = 0; i < smCount && q < MAX_SMOKE_QUADS; i++) {
        const uv = smokeUVList[smKeyIdx[i]];
        if (!uv) continue;
        const t = smAge[i] / smLife[i];
        const fade = t < 0.16
          ? t / 0.16
          : FADE_POW_140[clamp(Math.round(((t - 0.16) / 0.84) * 255), 0, 255)];
        const alpha = fade * smMaxAlpha[i];
        if (alpha <= SMOKE_ALPHA_CUTOFF) continue;
        const hs = smSize[i] * 0.5;
        writeSpriteQuad(buf, q++, smx[i] - hs, smy[i] - hs, smx[i] + hs, smy[i] + hs, uv, alpha);
      }

      if (q > 0) {
        if (ensureSoftTarget()) {
          
          gl.bindFramebuffer(gl.FRAMEBUFFER, softFbo);
          gl.viewport(0, 0, softW, softH);
          gl.clear(gl.COLOR_BUFFER_BIT);
          setBlend(BLEND_OVER);
          bindSpriteProgram();
          drawCalls += drawSpriteBatch(smokeBatch, q);

          
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.viewport(0, 0, pixelW, pixelH);
          setBlend(BLEND_OVER);
          bindSpriteProgram();
          gl.bindTexture(gl.TEXTURE_2D, softTex);
          writeSpriteQuad(compositeBatch.data, 0, 0, 0, logicalW, logicalH, FULL_UV, 1);
          drawCalls += drawSpriteBatch(compositeBatch, 1);
          gl.bindTexture(gl.TEXTURE_2D, atlasTex);
        } else {
          setBlend(BLEND_OVER);
          bindSpriteProgram();
          drawCalls += drawSpriteBatch(smokeBatch, q);
        }
      }
    }

    
    
    
    const isFuse = engine.mode === 'fuse' || engine.mode === 'fuse-critical';
    const isCritical = engine.mode === 'fuse-critical';
    if (isFuse) {
      if (!engine.cornerPosesValid) {
        engine.updateCornerPoses(engine.getFuseBurn(isCritical));
      }
      const cBuf = cornerBatch;
      let cq = 0;
      const hw = 5.5 * rocketScale;
      const cornerConfigs = engine.cornerConfigs;
      const cornerPoses = engine.cornerPoses;

      for (let ci = 0; ci < 4; ci++) {
        const c = cornerConfigs[ci];
        const pose = cornerPoses[ci];
        const colors = CORNER_COLORS_BY_IDX[c.glowIdx] || CORNER_COLORS_BY_IDX[GLOW_INDEX.gold];
        const cr = colors.rgbNorm[0];
        const cg = colors.rgbNorm[1];
        const cb = colors.rgbNorm[2];

        const cos = Math.cos(pose.angle);
        const sin = Math.sin(pose.angle);
        const cx0 = c.x;
        const cy0 = c.y;

        
        const segs = 10;
        for (let k = 0; k <= segs; k++) {
          const u = k / segs;
          const inv = 1 - u;
          const lx = inv * inv * pose.tailLocalX + 2 * inv * u * pose.cpLX + u * u * pose.endLX;
          const ly = 2 * inv * u * pose.cpLY + u * u * pose.endLY;
          polyX[k] = cx0 + lx * cos - ly * sin;
          polyY[k] = cy0 + lx * sin + ly * cos;
        }
        computePolylineNormals(segs + 1);

        
        const outerHW = 1.3 * rocketScale + 0.45;
        for (let k = 0; k < segs && cq < MAX_CORNER_QUADS; k++) {
          const nx0 = polyNx[k] * outerHW;
          const ny0 = polyNy[k] * outerHW;
          const nx1 = polyNx[k + 1] * outerHW;
          const ny1 = polyNy[k + 1] * outerHW;
          writeSolidQuad(
            cBuf, cq++,
            polyX[k] - nx0, polyY[k] - ny0, 28 / 255, 18 / 255, 38 / 255, 0.85, -1,
            polyX[k] + nx0, polyY[k] + ny0, 28 / 255, 18 / 255, 38 / 255, 0.85, 1,
            polyX[k + 1] + nx1, polyY[k + 1] + ny1, 28 / 255, 18 / 255, 38 / 255, 0.85, 1,
            polyX[k + 1] - nx1, polyY[k + 1] - ny1, 28 / 255, 18 / 255, 38 / 255, 0.85, -1
          );
        }

        
        const innerHW = 0.75 * rocketScale + 0.35;
        for (let k = 0; k < segs && cq < MAX_CORNER_QUADS; k++) {
          const nx0 = polyNx[k] * innerHW;
          const ny0 = polyNy[k] * innerHW;
          const nx1 = polyNx[k + 1] * innerHW;
          const ny1 = polyNy[k + 1] * innerHW;
          writeSolidQuad(
            cBuf, cq++,
            polyX[k] - nx0, polyY[k] - ny0, 1.0, 240 / 255, 190 / 255, 0.9, -1,
            polyX[k] + nx0, polyY[k] + ny0, 1.0, 240 / 255, 190 / 255, 0.9, 1,
            polyX[k + 1] + nx1, polyY[k + 1] + ny1, 1.0, 240 / 255, 190 / 255, 0.9, 1,
            polyX[k + 1] - nx1, polyY[k + 1] - ny1, 1.0, 240 / 255, 190 / 255, 0.9, -1
          );
        }

        
        const tx = pose.tailLocalX;
        const nb = pose.noseBaseLocalX;
        const nt = pose.noseTipLocalX;

        
        if (cq < MAX_CORNER_QUADS) {
          const lx0 = tx + 1.5 * rocketScale; const ly0 = -hw;
          const lx1 = tx - 6 * rocketScale; const ly1 = -(hw + 5.2 * rocketScale);
          const lx2 = tx + 8.5 * rocketScale; const ly2 = -hw;
          writeTriangle(
            cBuf, cq++,
            cx0 + lx0 * cos - ly0 * sin, cy0 + lx0 * sin + ly0 * cos,
            cx0 + lx1 * cos - ly1 * sin, cy0 + lx1 * sin + ly1 * cos,
            cx0 + lx2 * cos - ly2 * sin, cy0 + lx2 * sin + ly2 * cos,
            cr, cg, cb, 0.88
          );
        }
        
        if (cq < MAX_CORNER_QUADS) {
          const lx0 = tx + 1.5 * rocketScale; const ly0 = hw;
          const lx1 = tx - 6 * rocketScale; const ly1 = hw + 5.2 * rocketScale;
          const lx2 = tx + 8.5 * rocketScale; const ly2 = hw;
          writeTriangle(
            cBuf, cq++,
            cx0 + lx0 * cos - ly0 * sin, cy0 + lx0 * sin + ly0 * cos,
            cx0 + lx1 * cos - ly1 * sin, cy0 + lx1 * sin + ly1 * cos,
            cx0 + lx2 * cos - ly2 * sin, cy0 + lx2 * sin + ly2 * cos,
            cr, cg, cb, 0.88
          );
        }

        
        const midY = -hw + 0.38 * (hw * 2); 
        if (cq + 1 < MAX_CORNER_QUADS) {
          const rTop = 68 / 255; const gTop = 56 / 255; const bTop = 94 / 255;
          const rMid = 118 / 255; const gMid = 102 / 255; const bMid = 152 / 255;
          const rBot = 30 / 255; const gBot = 22 / 255; const bBot = 46 / 255;

          const xTL = cx0 + tx * cos - (-hw) * sin; const yTL = cy0 + tx * sin + (-hw) * cos;
          const xTR = cx0 + nb * cos - (-hw) * sin; const yTR = cy0 + nb * sin + (-hw) * cos;
          const xML = cx0 + tx * cos - midY * sin; const yML = cy0 + tx * sin + midY * cos;
          const xMR = cx0 + nb * cos - midY * sin; const yMR = cy0 + nb * sin + midY * cos;
          const xBL = cx0 + tx * cos - hw * sin; const yBL = cy0 + tx * sin + hw * cos;
          const xBR = cx0 + nb * cos - hw * sin; const yBR = cy0 + nb * sin + hw * cos;

          writeSolidQuad(
            cBuf, cq++,
            xTL, yTL, rTop, gTop, bTop, 0.96, 0,
            xTR, yTR, rTop, gTop, bTop, 0.96, 0,
            xMR, yMR, rMid, gMid, bMid, 0.96, 0,
            xML, yML, rMid, gMid, bMid, 0.96, 0
          );
          writeSolidQuad(
            cBuf, cq++,
            xML, yML, rMid, gMid, bMid, 0.96, 0,
            xMR, yMR, rMid, gMid, bMid, 0.96, 0,
            xBR, yBR, rBot, gBot, bBot, 0.96, 0,
            xBL, yBL, rBot, gBot, bBot, 0.96, 0
          );
        }

        
        if (cq < MAX_CORNER_QUADS) {
          const bx0 = tx + 7.5 * rocketScale;
          const bx1 = bx0 + 4 * rocketScale;
          writeUniformQuad(
            cBuf, cq++,
            cx0 + bx0 * cos - (-hw) * sin, cy0 + bx0 * sin + (-hw) * cos,
            cx0 + bx1 * cos - (-hw) * sin, cy0 + bx1 * sin + (-hw) * cos,
            cx0 + bx1 * cos - hw * sin, cy0 + bx1 * sin + hw * cos,
            cx0 + bx0 * cos - hw * sin, cy0 + bx0 * sin + hw * cos,
            cr, cg, cb, 0.9, 0
          );
        }

        
        if (cq < MAX_CORNER_QUADS) {
          const bx0 = tx + 18.5 * rocketScale;
          const bx1 = bx0 + 3.2 * rocketScale;
          writeUniformQuad(
            cBuf, cq++,
            cx0 + bx0 * cos - (-hw) * sin, cy0 + bx0 * sin + (-hw) * cos,
            cx0 + bx1 * cos - (-hw) * sin, cy0 + bx1 * sin + (-hw) * cos,
            cx0 + bx1 * cos - hw * sin, cy0 + bx1 * sin + hw * cos,
            cx0 + bx0 * cos - hw * sin, cy0 + bx0 * sin + hw * cos,
            1.0, 232 / 255, 178 / 255, 0.85, 0
          );
        }

        
        if (cq + 1 < MAX_CORNER_QUADS) {
          const rim = 0.8 * rocketScale;
          writeUniformQuad(
            cBuf, cq++,
            cx0 + tx * cos - (-hw) * sin, cy0 + tx * sin + (-hw) * cos,
            cx0 + nb * cos - (-hw) * sin, cy0 + nb * sin + (-hw) * cos,
            cx0 + nb * cos - (-hw + rim) * sin, cy0 + nb * sin + (-hw + rim) * cos,
            cx0 + tx * cos - (-hw + rim) * sin, cy0 + tx * sin + (-hw + rim) * cos,
            1, 1, 1, 0.28, 0
          );
          writeUniformQuad(
            cBuf, cq++,
            cx0 + tx * cos - (hw - rim) * sin, cy0 + tx * sin + (hw - rim) * cos,
            cx0 + nb * cos - (hw - rim) * sin, cy0 + nb * sin + (hw - rim) * cos,
            cx0 + nb * cos - hw * sin, cy0 + nb * sin + hw * cos,
            cx0 + tx * cos - hw * sin, cy0 + tx * sin + hw * cos,
            1, 1, 1, 0.28, 0
          );
        }

        
        if (cq + 1 < MAX_CORNER_QUADS) {
          const nTopY = -(hw + 1.8 * rocketScale);
          const nBotY = hw + 1.8 * rocketScale;
          const nxTop = cx0 + nb * cos - nTopY * sin; const nyTop = cy0 + nb * sin + nTopY * cos;
          const nxTip = cx0 + nt * cos; const nyTip = cy0 + nt * sin;
          const nxBot = cx0 + nb * cos - nBotY * sin; const nyBot = cy0 + nb * sin + nBotY * cos;
          const nxMid = cx0 + nb * cos; const nyMid = cy0 + nb * sin;
          writeTriangle(cBuf, cq++, nxTop, nyTop, nxTip, nyTip, nxBot, nyBot, cr, cg, cb, 0.96);
          writeTriangle(cBuf, cq++, nxTop, nyTop, nxTip, nyTip, nxMid, nyMid, 1, 1, 1, 0.22);
        }
      }

      if (cq > 0) {
        setBlend(BLEND_OVER);
        bindSolidProgram();
        drawCalls += drawSolidBatch(cornerBatch, cq);
      }
    }

    
    
    
    const fCount = engine.fCount;
    if (fCount > 0) {
      let fq = 0;
      const fBuf = flashBatch.data;
      const fx = engine.fx;
      const fy = engine.fy;
      const fRadius = engine.fRadius;
      const fOpacity = engine.fOpacity;
      const fLife = engine.fLife;
      const fAge = engine.fAge;
      const fKeyIdx = engine.fKeyIdx;

      for (let i = 0; i < fCount && fq < MAX_FLASH_QUADS; i++) {
        const t = clamp(fAge[i] / fLife[i], 0, 1);
        const inv = 1 - t;
        const alpha = fOpacity[i] * inv * inv;
        if (alpha <= FLASH_ALPHA_CUTOFF) continue;
        const uv = flashUVList[fKeyIdx[i]] || flashUVList[FLASH_INDEX.gold];
        const rad = fRadius[i];
        writeSpriteQuad(fBuf, fq++, fx[i] - rad, fy[i] - rad, fx[i] + rad, fy[i] + rad, uv, alpha);
      }

      if (fq > 0) {
        setBlend(BLEND_ADD);
        bindSpriteProgram();
        drawCalls += drawSpriteBatch(flashBatch, fq);
      }
    }

    
    
    
    let rq = 0;
    const rBuf = ribbonBatch;
    let solidAdditiveBound = false;

    function flushRibbons() {
      if (rq <= 0) return;
      if (!solidAdditiveBound) {
        setBlend(BLEND_ADD);
        bindSolidProgram();
        solidAdditiveBound = true;
      }
      
      
      drawCalls += drawSolidBatch(ribbonBatch, rq);
      rq = 0;
    }

    
    const rCount = engine.rCount;
    if (rCount > 0) {
      const rx = engine.rx;
      const ry = engine.ry;
      const rHero = engine.rHero;
      const rMaxTrail = engine.rMaxTrail;
      const rTrailHead = engine.rTrailHead;
      const rTrailCount = engine.rTrailCount;
      const rTrailRow = engine.rTrailRow;
      const rTrailX = engine.rTrailX;
      const rTrailY = engine.rTrailY;
      const scale = Math.max(burstScale, 0.48);

      for (let i = 0; i < rCount; i++) {
        const cnt = rTrailCount[i];
        if (cnt < 1) continue;
        const len = rMaxTrail[i];
        const rowOff = rTrailRow[i] * MAX_ROCKET_TRAIL;
        const base = rTrailHead[i] - cnt + len;
        let pts = 0;
        for (let k = 0; k < cnt; k++) {
          const idx = (base + k) % len;
          polyX[pts] = rTrailX[rowOff + idx];
          polyY[pts] = rTrailY[rowOff + idx];
          pts++;
        }
        
        const tipDx = rx[i] - polyX[pts - 1];
        const tipDy = ry[i] - polyY[pts - 1];
        if (tipDx * tipDx + tipDy * tipDy > 0.0625) {
          polyX[pts] = rx[i];
          polyY[pts] = ry[i];
          pts++;
        }
        if (pts < 2) continue;

        computePolylineNormals(pts);
        const hero = rHero[i] === 1;
        const baseAlpha = (hero ? 0.9 : 0.72) * 0.85;
        const maxHW = (hero ? 2.0 : 1.1) * scale + 0.5;
        const segs = pts - 1;
        if (rq + segs >= MAX_BATCH_QUADS) flushRibbons();

        for (let k = 0; k < segs; k++) {
          const u0 = k / segs;
          const u1 = (k + 1) / segs;
          const w0 = maxHW * (0.35 + 0.65 * u0);
          const w1 = maxHW * (0.35 + 0.65 * u1);
          const a0 = baseAlpha * (0.25 + 0.75 * u0);
          const a1 = baseAlpha * (0.25 + 0.75 * u1);
          const nx0 = polyNx[k] * w0;
          const ny0 = polyNy[k] * w0;
          const nx1 = polyNx[k + 1] * w1;
          const ny1 = polyNy[k + 1] * w1;
          writeSolidQuad(
            rBuf, rq++,
            polyX[k] - nx0, polyY[k] - ny0, 1.0, 214 / 255, 138 / 255, a0, -1,
            polyX[k] + nx0, polyY[k] + ny0, 1.0, 214 / 255, 138 / 255, a0, 1,
            polyX[k + 1] + nx1, polyY[k + 1] + ny1, 1.0, 214 / 255, 138 / 255, a1, 1,
            polyX[k + 1] - nx1, polyY[k + 1] - ny1, 1.0, 214 / 255, 138 / 255, a1, -1
          );
        }
      }
    }

    
    const fsCount = engine.fsCount;
    if (isFuse && fsCount > 0) {
      const fsx = engine.fsx;
      const fsy = engine.fsy;
      const fsPrevX = engine.fsPrevX;
      const fsPrevY = engine.fsPrevY;
      const fsAge = engine.fsAge;
      const fsLife = engine.fsLife;
      const fsSize = engine.fsSize;
      const fsGlowIdx = engine.fsGlowIdx;
      const fsIsMix = engine.fsIsMix;

      if (rq + fsCount >= MAX_BATCH_QUADS) flushRibbons();
      for (let i = 0; i < fsCount; i++) {
        const t = clamp(fsAge[i] / fsLife[i], 0, 1);
        const alpha = (1 - t) * 0.8;
        if (alpha <= FUSE_SPARK_ALPHA_CUTOFF) continue;
        const dx = fsx[i] - fsPrevX[i];
        const dy = fsy[i] - fsPrevY[i];
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len < 0.1) continue;
        const hw = fsSize[i] * 0.55 + 0.35;
        const nx = (-dy / len) * hw;
        const ny = (dx / len) * hw;
        const col = fsIsMix[i] === 1
          ? CORNER_MIX_NORM_BY_IDX[fsGlowIdx[i]]
          : CORNER_GLOW_NORM_BY_IDX[fsGlowIdx[i]];
        const r = col[0]; const g = col[1]; const b = col[2];
        writeSolidQuad(
          rBuf, rq++,
          fsPrevX[i] - nx, fsPrevY[i] - ny, r, g, b, alpha * 0.65, -1,
          fsPrevX[i] + nx, fsPrevY[i] + ny, r, g, b, alpha * 0.65, 1,
          fsx[i] + nx, fsy[i] + ny, r, g, b, alpha, 1,
          fsx[i] - nx, fsy[i] - ny, r, g, b, alpha, -1
        );
      }
    }

    
    const pCount = engine.pCount;
    const px = engine.px;
    const py = engine.py;
    const pAge = engine.pAge;
    const pLife = engine.pLife;
    const pAlphaScale = engine.pAlphaScale;
    const pAlpha = engine.pAlpha;
    const pT = engine.pT;
    const pHCount = engine.pHCount;
    const pHHead = engine.pHHead;
    const pHistLen = engine.pHistLen;
    const pHistRow = engine.pHistRow;
    const hx = engine.hx;
    const hy = engine.hy;
    const pArchIdx = engine.pArchIdx;

    const tipHalfW = (lowTier ? 1.55 : 1.72) * burstScale + 0.5;
    const tailHalfW = 0.65 * burstScale + 0.35;

    for (let i = 0; i < pCount; i++) {
      const t = clamp(pAge[i] / pLife[i], 0, 1);
      const alpha = FADE_POW_135[clamp(Math.round(t * 255), 0, 255)] * pAlphaScale[i];
      pAlpha[i] = alpha <= PARTICLE_TRAIL_ALPHA_CUTOFF ? 0 : alpha;
      pT[i] = t;

      const cnt = pHCount[i];
      if (pAlpha[i] === 0 || cnt < 2) continue;

      const len = pHistLen[i];
      const rowOff = pHistRow[i] * MAX_HISTORY_LEN;
      const base = pHHead[i] - cnt + len;

      let pts = 0;
      for (let k = 0; k < cnt; k++) {
        const idx = (base + k) % len;
        polyX[pts] = hx[rowOff + idx];
        polyY[pts] = hy[rowOff + idx];
        pts++;
      }
      
      const tipDx = px[i] - polyX[pts - 1];
      const tipDy = py[i] - polyY[pts - 1];
      if (tipDx * tipDx + tipDy * tipDy > 0.0625) {
        polyX[pts] = px[i];
        polyY[pts] = py[i];
        pts++;
      }
      if (pts < 2) continue;

      const segs = pts - 1;
      if (rq + segs >= MAX_BATCH_QUADS) flushRibbons();

      computePolylineNormals(pts);
      const spec = ARCHETYPE_LIST[pArchIdx[i]];
      const tr = spec.tailNorm[0]; const tg = spec.tailNorm[1]; const tb = spec.tailNorm[2];
      const mr = spec.midNorm[0]; const mg = spec.midNorm[1]; const mb = spec.midNorm[2];
      const hr = spec.headNorm[0]; const hg = spec.headNorm[1]; const hb = spec.headNorm[2];
      const baseA = pAlpha[i];

      for (let k = 0; k < segs; k++) {
        const u0 = k / segs;
        const u1 = (k + 1) / segs;

        
        let r0; let g0; let b0;
        if (u0 <= 0.5) {
          const f = u0 * 2;
          r0 = tr + (mr - tr) * f;
          g0 = tg + (mg - tg) * f;
          b0 = tb + (mb - tb) * f;
        } else {
          const f = (u0 - 0.5) * 2;
          r0 = mr + (hr - mr) * f;
          g0 = mg + (hg - mg) * f;
          b0 = mb + (hb - mb) * f;
        }
        const a0 = baseA * (0.42 + 0.56 * u0);
        const w0 = tailHalfW + (tipHalfW - tailHalfW) * u0;

        
        let r1; let g1; let b1;
        if (u1 <= 0.5) {
          const f = u1 * 2;
          r1 = tr + (mr - tr) * f;
          g1 = tg + (mg - tg) * f;
          b1 = tb + (mb - tb) * f;
        } else {
          const f = (u1 - 0.5) * 2;
          r1 = mr + (hr - mr) * f;
          g1 = mg + (hg - mg) * f;
          b1 = mb + (hb - mb) * f;
        }
        const a1 = baseA * (0.42 + 0.56 * u1);
        const w1 = tailHalfW + (tipHalfW - tailHalfW) * u1;

        const nx0 = polyNx[k] * w0;
        const ny0 = polyNy[k] * w0;
        const nx1 = polyNx[k + 1] * w1;
        const ny1 = polyNy[k + 1] * w1;

        writeSolidQuad(
          rBuf, rq++,
          polyX[k] - nx0, polyY[k] - ny0, r0, g0, b0, a0, -1,
          polyX[k] + nx0, polyY[k] + ny0, r0, g0, b0, a0, 1,
          polyX[k + 1] + nx1, polyY[k + 1] + ny1, r1, g1, b1, a1, 1,
          polyX[k + 1] - nx1, polyY[k + 1] - ny1, r1, g1, b1, a1, -1
        );
      }
    }

    flushRibbons();

    
    
    
    let gq = 0;
    const gBuf = glowBatch.data;

    
    if (rCount > 0) {
      const rx = engine.rx;
      const ry = engine.ry;
      const rHero = engine.rHero;
      const scale = Math.max(burstScale, 0.48);
      for (let i = 0; i < rCount && gq < MAX_GLOW_QUADS; i++) {
        const hero = rHero[i] === 1;
        const hs = (hero ? 18 : 12) * scale;
        writeSpriteQuad(gBuf, gq++, rx[i] - hs, ry[i] - hs, rx[i] + hs, ry[i] + hs, goldUV, hero ? 0.98 : 0.9);
      }
    }

    
    if (isFuse) {
      if (fsCount > 0) {
        const fsx = engine.fsx;
        const fsy = engine.fsy;
        const fsAge = engine.fsAge;
        const fsLife = engine.fsLife;
        const fsSize = engine.fsSize;
        const fsGlowIdx = engine.fsGlowIdx;
        for (let i = 0; i < fsCount && gq < MAX_GLOW_QUADS; i++) {
          const t = clamp(fsAge[i] / fsLife[i], 0, 1);
          const alpha = (1 - t) * 0.8 * 0.6;
          if (alpha <= FUSE_SPARK_ALPHA_CUTOFF) continue;
          const uv = glowUVList[fsGlowIdx[i]] || glowUVList[0];
          const hs = fsSize[i] * 2;
          writeSpriteQuad(gBuf, gq++, fsx[i] - hs, fsy[i] - hs, fsx[i] + hs, fsy[i] + hs, uv, alpha);
        }
      }

      const cornerConfigs = engine.cornerConfigs;
      const cornerPoses = engine.cornerPoses;
      const isNarrow = engine.isNarrow;
      for (let ci = 0; ci < 4 && gq + 3 <= MAX_GLOW_QUADS; ci++) {
        const c = cornerConfigs[ci];
        const pose = cornerPoses[ci];
        const uv = glowUVList[c.glowIdx] || glowUVList[0];
        const haloSize = ((isNarrow ? 30 : 40) + (isCritical ? (isNarrow ? 14 : 20) : 0)) * rocketScale;
        const hs = haloSize * 0.5;
        const hsGold = haloSize * 0.6;
        const pulse = 0.7 + 0.3 * Math.sin(now * 0.01 + ci);
        writeSpriteQuad(gBuf, gq++, pose.tipX - hs, pose.tipY - hs, pose.tipX + hs, pose.tipY + hs, uv, 0.5 * pulse);
        writeSpriteQuad(gBuf, gq++, pose.tipX - hsGold, pose.tipY - hsGold, pose.tipX + hsGold, pose.tipY + hsGold, goldUV, 0.35 * pulse);
        if (isCritical) {
          const glintPulse = 0.5 + 0.5 * Math.sin(now * 0.02);
          const ghs = (12 + 6 * glintPulse) * rocketScale * 0.5;
          writeSpriteQuad(gBuf, gq++, pose.tipX - ghs, pose.tipY - ghs, pose.tipX + ghs, pose.tipY + ghs, glintUV, 0.9 * glintPulse);
        }
      }
    }

    
    if (pCount > 0) {
      const pHeadW = engine.pHeadW;
      const pGlowIdx = engine.pGlowIdx;
      for (let i = 0; i < pCount && gq < MAX_GLOW_QUADS; i++) {
        const a = pAlpha[i] * 0.86;
        if (a <= PARTICLE_GLOW_ALPHA_CUTOFF) continue;
        const uv = glowUVList[pGlowIdx[i]] || glowUVList[0];
        const hs = pHeadW[i] * glowMult * 0.5;
        writeSpriteQuad(gBuf, gq++, px[i] - hs, py[i] - hs, px[i] + hs, py[i] + hs, uv, a);
      }

      
      if (maxGlints > 0) {
        const pHasGlint = engine.pHasGlint;
        const pGlintSize = engine.pGlintSize;
        let glintCount = 0;
        for (let i = 0; i < pCount && gq < MAX_GLOW_QUADS; i++) {
          if (pAlpha[i] > 0 && pHasGlint[i] === 1 && pT[i] > 0.06 && pT[i] < 0.78) {
            if (glintCount >= maxGlints) break;
            glintCount++;
            const pulse = 0.6 + 0.4 * Math.sin(pAge[i] * 11 + pGlintSize[i]);
            const ghs = pGlintSize[i] * pAlpha[i] * pulse * 0.5;
            writeSpriteQuad(gBuf, gq++, px[i] - ghs, py[i] - ghs, px[i] + ghs, py[i] + ghs, glintUV, pAlpha[i] * 0.95);
          }
        }
      }

      
      const mbCount = engine.mbCount;
      if (mbCount > 0 && microBurstUVList && microBurstUVList.length > 0) {
        const mbx = engine.mbx;
        const mby = engine.mby;
        const mbSize = engine.mbSize;
        const mbAlpha = engine.mbAlpha;
        const mbUVIdx = engine.mbUVIdx;
        for (let i = 0; i < mbCount && gq < MAX_GLOW_QUADS; i++) {
          const a = mbAlpha[i];
          if (a <= MICRO_BURST_ALPHA_CUTOFF) continue;
          const uv = microBurstUVList[mbUVIdx[i]] || microBurstUVList[0];
          const hs = mbSize[i] * 0.5;
          writeSpriteQuad(gBuf, gq++, mbx[i] - hs, mby[i] - hs, mbx[i] + hs, mby[i] + hs, uv, a);
        }
      }
    }

    
    const sCount = engine.sCount;
    if (sCount > 0) {
      const sx = engine.sx;
      const sy = engine.sy;
      const sAge = engine.sAge;
      const sLife = engine.sLife;
      const sFreq = engine.sFreq;
      const sPhase = engine.sPhase;
      const sSize = engine.sSize;
      const sGlowIdx = engine.sGlowIdx;
      const strobeCutoff = lowTier ? 0.08 : 0.06;

      for (let i = 0; i < sCount && gq < MAX_GLOW_QUADS; i++) {
        const t = clamp(sAge[i] / sLife[i], 0, 1);
        const fade = FADE_POW_125[clamp(Math.round(t * 255), 0, 255)];
        const sn = Math.sin(sAge[i] * sFreq[i] + sPhase[i]);
        const twinkle = sn > 0 ? 0.2 + 0.8 * sn * sn : 0.2;
        const a = fade * twinkle;
        if (a <= strobeCutoff) continue;
        const uv = glowUVList[sGlowIdx[i]] || glowUVList[0];
        const hs = sSize[i] * (0.75 + 0.35 * twinkle) * 0.5;
        writeSpriteQuad(gBuf, gq++, sx[i] - hs, sy[i] - hs, sx[i] + hs, sy[i] + hs, uv, a * 0.9);
      }
    }

    if (gq > 0) {
      setBlend(BLEND_ADD);
      bindSpriteProgram();
      drawCalls += drawSpriteBatch(glowBatch, gq);
    }

    
    
    
    const cCount = engine.cCount;
    if (cCount > 0) {
      let cfq = 0;
      const cfBuf = confettiBatch;
      const cx = engine.cx;
      const cy = engine.cy;
      const cAge = engine.cAge;
      const cLife = engine.cLife;
      const cAngle = engine.cAngle;
      const cFlipFreq = engine.cFlipFreq;
      const cPhase = engine.cPhase;
      const cw = engine.cw;
      const ch = engine.ch;
      const cKind = engine.cKind;
      const cColorIdx = engine.cColorIdx;

      for (let i = 0; i < cCount && cfq < MAX_CONFETTI_QUADS; i++) {
        const t = cAge[i] / cLife[i];
        const fade = t < 0.75 ? 1 : Math.max(0, (1 - t) / 0.25);
        if (fade <= CONFETTI_ALPHA_CUTOFF) continue;
        const rgb = CONFETTI_RGB_NORM[cColorIdx[i]];
        const r = rgb[0]; const g = rgb[1]; const b = rgb[2];

        if (cKind[i] === CONFETTI_KIND_GLITTER) {
          const a = fade * (0.35 + 0.65 * Math.abs(Math.sin(cAge[i] * 11 + cPhase[i])));
          const hw = cw[i] * 0.5;
          const hh = ch[i] * 0.5;
          const x = cx[i];
          const y = cy[i];
          writeUniformQuad(
            cfBuf, cfq++,
            x - hw, y - hh,
            x + hw, y - hh,
            x + hw, y + hh,
            x - hw, y + hh,
            r, g, b, a, 0
          );
        } else {
          const a = fade * 0.92;
          const fw = Math.max(1.2, cw[i] * Math.abs(Math.cos(cAge[i] * cFlipFreq[i] + cPhase[i])));
          const hw = fw * 0.5;
          const hh = ch[i] * 0.5;
          const cos = Math.cos(cAngle[i]);
          const sin = Math.sin(cAngle[i]);
          const ux = hw * cos;
          const uy = hw * sin;
          const vx = -hh * sin;
          const vy = hh * cos;
          const x = cx[i];
          const y = cy[i];
          writeUniformQuad(
            cfBuf, cfq++,
            x - ux - vx, y - uy - vy,
            x + ux - vx, y + uy - vy,
            x + ux + vx, y + uy + vy,
            x - ux + vx, y - uy + vy,
            r, g, b, a, 0
          );
        }
      }

      if (cfq > 0) {
        setBlend(BLEND_OVER);
        bindSolidProgram();
        drawCalls += drawSolidBatch(confettiBatch, cfq);
      }
    }

    return drawCalls;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener('webglcontextlost', handleContextLost, false);
    try {
      gl.deleteBuffer(smokeBatch.vbo);
      gl.deleteBuffer(flashBatch.vbo);
      gl.deleteBuffer(glowBatch.vbo);
      gl.deleteBuffer(cornerBatch.vbo);
      gl.deleteBuffer(ribbonBatch.vbo);
      gl.deleteBuffer(confettiBatch.vbo);
      gl.deleteBuffer(sharedIbo);
      gl.deleteBuffer(compositeBatch.vbo);
      disposeSoftTarget();
      gl.deleteTexture(atlasTex);
      gl.deleteProgram(spriteProg);
      gl.deleteShader(spriteProgInfo.vs);
      gl.deleteShader(spriteProgInfo.fs);
      gl.deleteProgram(solidProg);
      gl.deleteShader(solidProgInfo.vs);
      gl.deleteShader(solidProgInfo.fs);
      if (!contextLost) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      
    }
  }

  return {
    backend: 'webgl',
    resize,
    render,
    dispose,
    setSoftScale,
  };
}
