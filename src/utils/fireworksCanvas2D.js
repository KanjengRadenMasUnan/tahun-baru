


import {
  ARCHETYPE_COUNT,
  CONFETTI_COLORS,
  CORNER_COLORS_BY_IDX,
  CORNER_GLOW_CSS_BY_IDX,
  CORNER_MIX_CSS_BY_IDX,
  FADE_POW_125,
  FADE_POW_135,
  FADE_POW_140,
  FLASH_INDEX,
  GLOW_INDEX,
  STROKE_COLORS,
} from './fireworksAtlas.js';
import {
  CONFETTI_KIND_GLITTER,
  MAX_HISTORY_LEN,
  MAX_ROCKET_TRAIL,
} from './fireworksEngine.js';

const ALPHA_LEVELS = [0.3, 0.62, 0.94];
const ALPHA_BUCKET_COUNT = ALPHA_LEVELS.length;
const STROKE_SLOT_COUNT = ARCHETYPE_COUNT * 3;
const STROKE_BUCKET_COUNT = STROKE_SLOT_COUNT * ALPHA_BUCKET_COUNT;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function toAlphaBucket(alpha) {
  if (alpha >= 0.72) return 2;
  if (alpha >= 0.42) return 1;
  return 0;
}

export function createCanvas2DRenderer(canvas, atlasData) {
  if (!canvas || !atlasData || !atlasData.atlas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const spriteAtlas = atlasData.atlas;
  const glowUVList = atlasData.glowUVList;
  const flashUVList = atlasData.flashUVList;
  const smokeUVList = atlasData.smokeUVList;
  const microBurstUVList = atlasData.microBurstUVList;
  const glintUV = atlasData.glintUV;
  const goldUV = glowUVList[GLOW_INDEX.gold];

  
  const strokeBucketIdx = Array.from({ length: STROKE_BUCKET_COUNT }, () => []);
  const strokeBucketOffs = Array.from({ length: STROKE_BUCKET_COUNT }, () => []);
  const confettiSolidBuckets = Array.from({ length: CONFETTI_COLORS.length }, () => []);
  const confettiFadeIdx = [];

  let logicalW = 1280;
  let logicalH = 720;
  let currentTransformScale = 1;
  let cornerBodyGrad = null;
  let gradRocketScale = -1;

  function ensureCornerGradient(rocketScale) {
    if (cornerBodyGrad && gradRocketScale === rocketScale) return cornerBodyGrad;
    gradRocketScale = rocketScale;
    const hw = 5.5 * rocketScale;
    cornerBodyGrad = ctx.createLinearGradient(0, -hw, 0, hw);
    cornerBodyGrad.addColorStop(0, 'rgba(68, 56, 94, 0.96)');
    cornerBodyGrad.addColorStop(0.38, 'rgba(118, 102, 152, 0.96)');
    cornerBodyGrad.addColorStop(1, 'rgba(30, 22, 46, 0.96)');
    return cornerBodyGrad;
  }

  function resize(width, height, transformScale) {
    logicalW = width > 0 ? width : 1;
    logicalH = height > 0 ? height : 1;
    currentTransformScale = transformScale > 0 ? transformScale : 1;
    const pixelW = Math.max(1, Math.round(logicalW * currentTransformScale));
    const pixelH = Math.max(1, Math.round(logicalH * currentTransformScale));
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
    ctx.setTransform(currentTransformScale, 0, 0, currentTransformScale, 0, 0);
  }

  function strokeRingSoA(engine, i, startOffset) {
    const cnt = engine.pHCount[i];
    if (cnt - startOffset < 2) return false;
    const len = engine.pHistLen[i];
    const rowOff = engine.pHistRow[i] * MAX_HISTORY_LEN;
    const base = engine.pHHead[i] - cnt + len;
    const hx = engine.hx;
    const hy = engine.hy;
    let idx = (base + startOffset) % len;
    ctx.moveTo(hx[rowOff + idx], hy[rowOff + idx]);
    for (let k = startOffset + 1; k < cnt; k++) {
      idx = (base + k) % len;
      ctx.lineTo(hx[rowOff + idx], hy[rowOff + idx]);
    }
    return true;
  }

  function render(engine, now, flags = {}) {
    ctx.setTransform(currentTransformScale, 0, 0, currentTransformScale, 0, 0);
    ctx.clearRect(0, 0, logicalW, logicalH);
    if (flags.clearOnly) return 0;

    let drawCalls = 0;
    const lowTier = engine.isMobilePerf || engine.isLowTier();
    const isLowOnly = engine.isLowTier();
    const burstScale = engine.burstScale;
    const rocketScale = engine.rocketScale;
    const glowMult = engine.glowMult;
    const maxGlints = engine.maxGlints;

    
    ctx.globalCompositeOperation = 'source-over';
    const smCount = engine.smCount;
    if (smCount > 0) {
      const smx = engine.smx;
      const smy = engine.smy;
      const smSize = engine.smSize;
      const smMaxAlpha = engine.smMaxAlpha;
      const smLife = engine.smLife;
      const smAge = engine.smAge;
      const smKeyIdx = engine.smKeyIdx;
      for (let i = 0; i < smCount; i++) {
        const uv = smokeUVList[smKeyIdx[i]];
        if (!uv) continue;
        const t = smAge[i] / smLife[i];
        const fade = t < 0.16
          ? t / 0.16
          : FADE_POW_140[clamp(Math.round(((t - 0.16) / 0.84) * 255), 0, 255)];
        ctx.globalAlpha = fade * smMaxAlpha[i];
        const sz = smSize[i];
        ctx.drawImage(spriteAtlas, uv.x, uv.y, uv.w, uv.h, smx[i] - sz * 0.5, smy[i] - sz * 0.5, sz, sz);
        drawCalls++;
      }
    }

    
    ctx.globalCompositeOperation = 'lighter';
    const fCount = engine.fCount;
    if (fCount > 0) {
      const fx = engine.fx;
      const fy = engine.fy;
      const fRadius = engine.fRadius;
      const fOpacity = engine.fOpacity;
      const fLife = engine.fLife;
      const fAge = engine.fAge;
      const fKeyIdx = engine.fKeyIdx;
      for (let i = 0; i < fCount; i++) {
        const t = clamp(fAge[i] / fLife[i], 0, 1);
        const inv = 1 - t;
        const alpha = fOpacity[i] * inv * inv;
        if (alpha <= 0.005) continue;
        const uv = flashUVList[fKeyIdx[i]] || flashUVList[FLASH_INDEX.gold];
        const rad = fRadius[i];
        ctx.globalAlpha = alpha;
        ctx.drawImage(spriteAtlas, uv.x, uv.y, uv.w, uv.h, fx[i] - rad, fy[i] - rad, rad * 2, rad * 2);
        drawCalls++;
      }
    }

    
    const rCount = engine.rCount;
    if (rCount > 0) {
      ctx.lineCap = 'round';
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
        const hero = rHero[i] === 1;
        const cnt = rTrailCount[i];
        if (cnt >= 1) {
          const len = rMaxTrail[i];
          const rowOff = rTrailRow[i] * MAX_ROCKET_TRAIL;
          const base = rTrailHead[i] - cnt + len;
          ctx.globalAlpha = hero ? 0.9 : 0.72;
          ctx.lineWidth = (hero ? 4.0 : 2.2) * scale;
          ctx.strokeStyle = 'rgba(255, 214, 138, 0.85)';
          ctx.beginPath();
          let idx = base % len;
          ctx.moveTo(rTrailX[rowOff + idx], rTrailY[rowOff + idx]);
          for (let k = 1; k < cnt; k++) {
            idx = (base + k) % len;
            ctx.lineTo(rTrailX[rowOff + idx], rTrailY[rowOff + idx]);
          }
          ctx.lineTo(rx[i], ry[i]);
          ctx.stroke();
          drawCalls++;
        }
        const sw = (hero ? 36 : 24) * scale;
        ctx.globalAlpha = hero ? 0.98 : 0.9;
        ctx.drawImage(spriteAtlas, goldUV.x, goldUV.y, goldUV.w, goldUV.h, rx[i] - sw * 0.5, ry[i] - sw * 0.5, sw, sw);
        drawCalls++;
      }
    }

    
    if (engine.mode === 'fuse' || engine.mode === 'fuse-critical') {
      const isCritical = engine.mode === 'fuse-critical';
      if (!engine.cornerPosesValid) {
        engine.updateCornerPoses(engine.getFuseBurn(isCritical));
      }
      const bodyGrad = ensureCornerGradient(rocketScale);
      const cornerConfigs = engine.cornerConfigs;
      const cornerPoses = engine.cornerPoses;

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let ci = 0; ci < 4; ci++) {
        const c = cornerConfigs[ci];
        const pose = cornerPoses[ci];
        const colors = CORNER_COLORS_BY_IDX[c.glowIdx] || CORNER_COLORS_BY_IDX[GLOW_INDEX.gold];
        const hw = 5.5 * rocketScale;
        const bodyLen = pose.noseBaseLocalX - pose.tailLocalX;

        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(pose.angle);

        ctx.beginPath();
        ctx.moveTo(pose.tailLocalX, 0);
        ctx.quadraticCurveTo(pose.cpLX, pose.cpLY, pose.endLX, pose.endLY);
        ctx.strokeStyle = 'rgba(28, 18, 38, 0.85)';
        ctx.lineWidth = 2.6 * rocketScale;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(pose.tailLocalX, 0);
        ctx.quadraticCurveTo(pose.cpLX, pose.cpLY, pose.endLX, pose.endLY);
        ctx.strokeStyle = 'rgba(255, 240, 190, 0.9)';
        ctx.lineWidth = 1.5 * rocketScale;
        ctx.stroke();

        ctx.fillStyle = colors.fin;
        ctx.beginPath();
        ctx.moveTo(pose.tailLocalX + 1.5 * rocketScale, -hw);
        ctx.lineTo(pose.tailLocalX - 6 * rocketScale, -(hw + 5.2 * rocketScale));
        ctx.lineTo(pose.tailLocalX + 8.5 * rocketScale, -hw);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(pose.tailLocalX + 1.5 * rocketScale, hw);
        ctx.lineTo(pose.tailLocalX - 6 * rocketScale, hw + 5.2 * rocketScale);
        ctx.lineTo(pose.tailLocalX + 8.5 * rocketScale, hw);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = bodyGrad;
        ctx.fillRect(pose.tailLocalX, -hw, bodyLen, hw * 2);

        ctx.fillStyle = colors.band;
        ctx.fillRect(pose.tailLocalX + 7.5 * rocketScale, -hw, 4 * rocketScale, hw * 2);
        ctx.fillStyle = 'rgba(255, 232, 178, 0.85)';
        ctx.fillRect(pose.tailLocalX + 18.5 * rocketScale, -hw, 3.2 * rocketScale, hw * 2);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 0.8 * rocketScale;
        ctx.strokeRect(pose.tailLocalX, -hw, bodyLen, hw * 2);

        ctx.beginPath();
        ctx.moveTo(pose.noseBaseLocalX, -(hw + 1.8 * rocketScale));
        ctx.lineTo(pose.noseTipLocalX, 0);
        ctx.lineTo(pose.noseBaseLocalX, hw + 1.8 * rocketScale);
        ctx.closePath();
        ctx.fillStyle = colors.nose;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(pose.noseBaseLocalX, -(hw + 1.8 * rocketScale));
        ctx.lineTo(pose.noseTipLocalX, 0);
        ctx.lineTo(pose.noseBaseLocalX, 0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fill();

        ctx.restore();
        drawCalls += 10;
      }

      ctx.globalCompositeOperation = 'lighter';
      const fsCount = engine.fsCount;
      if (fsCount > 0) {
        const fsx = engine.fsx;
        const fsy = engine.fsy;
        const fsPrevX = engine.fsPrevX;
        const fsPrevY = engine.fsPrevY;
        const fsAge = engine.fsAge;
        const fsLife = engine.fsLife;
        const fsSize = engine.fsSize;
        const fsGlowIdx = engine.fsGlowIdx;
        const fsIsMix = engine.fsIsMix;

        for (let i = 0; i < fsCount; i++) {
          const t = clamp(fsAge[i] / fsLife[i], 0, 1);
          const alpha = (1 - t) * 0.8;
          if (alpha <= 0.01) continue;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = fsSize[i];
          ctx.strokeStyle = fsIsMix[i] === 1
            ? CORNER_MIX_CSS_BY_IDX[fsGlowIdx[i]]
            : CORNER_GLOW_CSS_BY_IDX[fsGlowIdx[i]];
          ctx.beginPath();
          ctx.moveTo(fsPrevX[i], fsPrevY[i]);
          ctx.lineTo(fsx[i], fsy[i]);
          ctx.stroke();
          const uv = glowUVList[fsGlowIdx[i]] || glowUVList[0];
          const sw2 = fsSize[i] * 4;
          ctx.globalAlpha = alpha * 0.6;
          ctx.drawImage(spriteAtlas, uv.x, uv.y, uv.w, uv.h, fsx[i] - sw2 * 0.5, fsy[i] - sw2 * 0.5, sw2, sw2);
          drawCalls += 2;
        }
      }

      const isNarrow = engine.isNarrow;
      for (let ci = 0; ci < 4; ci++) {
        const c = cornerConfigs[ci];
        const pose = cornerPoses[ci];
        const uv = glowUVList[c.glowIdx] || glowUVList[0];
        const haloSize = ((isNarrow ? 30 : 40) + (isCritical ? (isNarrow ? 14 : 20) : 0)) * rocketScale;
        const pulse = 0.7 + 0.3 * Math.sin(now * 0.01 + ci);
        ctx.globalAlpha = 0.5 * pulse;
        ctx.drawImage(spriteAtlas, uv.x, uv.y, uv.w, uv.h, pose.tipX - haloSize * 0.5, pose.tipY - haloSize * 0.5, haloSize, haloSize);
        ctx.globalAlpha = 0.35 * pulse;
        ctx.drawImage(spriteAtlas, goldUV.x, goldUV.y, goldUV.w, goldUV.h, pose.tipX - haloSize * 0.6, pose.tipY - haloSize * 0.6, haloSize * 1.2, haloSize * 1.2);
        drawCalls += 2;
        if (isCritical) {
          const glintPulse = 0.5 + 0.5 * Math.sin(now * 0.02);
          const gsSize = (12 + 6 * glintPulse) * rocketScale;
          ctx.globalAlpha = 0.9 * glintPulse;
          ctx.drawImage(spriteAtlas, glintUV.x, glintUV.y, glintUV.w, glintUV.h, pose.tipX - gsSize * 0.5, pose.tipY - gsSize * 0.5, gsSize, gsSize);
          drawCalls++;
        }
      }
      ctx.globalAlpha = 1;
    }

    
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'bevel';

    const pCount = engine.pCount;
    if (pCount > 0) {
      for (let b = 0; b < STROKE_BUCKET_COUNT; b++) {
        strokeBucketIdx[b].length = 0;
        strokeBucketOffs[b].length = 0;
      }

      const px = engine.px;
      const py = engine.py;
      const pAge = engine.pAge;
      const pLife = engine.pLife;
      const pAlphaScale = engine.pAlphaScale;
      const pAlpha = engine.pAlpha;
      const pT = engine.pT;
      const pHCount = engine.pHCount;
      const pArchIdx = engine.pArchIdx;

      for (let i = 0; i < pCount; i++) {
        const t = clamp(pAge[i] / pLife[i], 0, 1);
        const alpha = FADE_POW_135[clamp(Math.round(t * 255), 0, 255)] * pAlphaScale[i];
        pAlpha[i] = alpha <= 0.02 ? 0 : alpha;
        pT[i] = t;
        const cnt = pHCount[i];
        if (pAlpha[i] === 0 || cnt < 2) continue;

        const baseSlot = pArchIdx[i] * 3;
        if (!isLowOnly) {
          const tailA = pAlpha[i] * 0.48;
          if (tailA >= 0.08) {
            const b = (baseSlot + 0) * ALPHA_BUCKET_COUNT + toAlphaBucket(tailA);
            strokeBucketIdx[b].push(i);
            strokeBucketOffs[b].push(0);
          }
          const midOff = Math.floor((cnt - 1) * 0.42);
          if (cnt - midOff >= 2) {
            const midA = pAlpha[i] * 0.78;
            if (midA >= 0.08) {
              const b = (baseSlot + 1) * ALPHA_BUCKET_COUNT + toAlphaBucket(midA);
              strokeBucketIdx[b].push(i);
              strokeBucketOffs[b].push(midOff);
            }
          }
        } else {
          const midA = pAlpha[i] * 0.65;
          if (midA >= 0.08) {
            const b = (baseSlot + 1) * ALPHA_BUCKET_COUNT + toAlphaBucket(midA);
            strokeBucketIdx[b].push(i);
            strokeBucketOffs[b].push(0);
          }
        }

        const tipOff = Math.max(0, cnt - 3);
        if (cnt - tipOff >= 2) {
          const tipA = pAlpha[i] * 0.96;
          if (tipA >= 0.08) {
            const b = (baseSlot + 2) * ALPHA_BUCKET_COUNT + toAlphaBucket(tipA);
            strokeBucketIdx[b].push(i);
            strokeBucketOffs[b].push(tipOff);
          }
        }
      }

      const w0 = 1.15 * burstScale;
      const w1 = (isLowOnly ? 2.0 : 2.15) * burstScale;
      const w2 = (isLowOnly ? 2.9 : 3.15) * burstScale;

      for (let slot = 0; slot < STROKE_SLOT_COUNT; slot++) {
        const role = slot % 3;
        ctx.strokeStyle = STROKE_COLORS[slot];
        ctx.lineWidth = role === 0 ? w0 : role === 1 ? w1 : w2;
        for (let a = 0; a < ALPHA_BUCKET_COUNT; a++) {
          const b = slot * ALPHA_BUCKET_COUNT + a;
          const list = strokeBucketIdx[b];
          const count = list.length;
          if (count === 0) continue;
          const offs = strokeBucketOffs[b];
          ctx.globalAlpha = ALPHA_LEVELS[a];
          ctx.beginPath();
          for (let j = 0; j < count; j++) {
            const pIdx = list[j];
            if (strokeRingSoA(engine, pIdx, offs[j])) {
              ctx.lineTo(px[pIdx], py[pIdx]);
            }
          }
          ctx.stroke();
          drawCalls++;
        }
      }

      
      const pHeadW = engine.pHeadW;
      const pGlowIdx = engine.pGlowIdx;
      let lastAlpha = -1;
      for (let i = 0; i < pCount; i++) {
        const a = pAlpha[i] * 0.86;
        if (a > 0.1) {
          const qa = Math.round(a * 10) * 0.1;
          if (qa !== lastAlpha) {
            ctx.globalAlpha = qa;
            lastAlpha = qa;
          }
          const uv = glowUVList[pGlowIdx[i]] || glowUVList[0];
          const sw = pHeadW[i] * glowMult;
          ctx.drawImage(spriteAtlas, uv.x, uv.y, uv.w, uv.h, px[i] - sw * 0.5, py[i] - sw * 0.5, sw, sw);
          drawCalls++;
        }
      }

      
      if (maxGlints > 0) {
        const pHasGlint = engine.pHasGlint;
        const pGlintSize = engine.pGlintSize;
        let glintCount = 0;
        lastAlpha = -1;
        for (let i = 0; i < pCount; i++) {
          if (pAlpha[i] > 0 && pHasGlint[i] === 1 && pT[i] > 0.06 && pT[i] < 0.78) {
            if (glintCount >= maxGlints) break;
            glintCount++;
            const pulse = 0.6 + 0.4 * Math.sin(pAge[i] * 11 + pGlintSize[i]);
            const gs = pGlintSize[i] * pAlpha[i] * pulse;
            const qa = Math.round(pAlpha[i] * 0.95 * 10) * 0.1;
            if (qa !== lastAlpha) {
              ctx.globalAlpha = qa;
              lastAlpha = qa;
            }
            ctx.drawImage(spriteAtlas, glintUV.x, glintUV.y, glintUV.w, glintUV.h, px[i] - gs * 0.5, py[i] - gs * 0.5, gs, gs);
            drawCalls++;
          }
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
      ctx.globalCompositeOperation = 'lighter';
      let lastAlpha = -1;
      for (let i = 0; i < mbCount; i++) {
        const a = mbAlpha[i];
        if (a <= 0.02) continue;
        const qa = Math.round(a * 10) * 0.1;
        if (qa !== lastAlpha) {
          ctx.globalAlpha = qa;
          lastAlpha = qa;
        }
        const uv = microBurstUVList[mbUVIdx[i]] || microBurstUVList[0];
        const sw = mbSize[i];
        ctx.drawImage(spriteAtlas, uv.x, uv.y, uv.w, uv.h, mbx[i] - sw * 0.5, mby[i] - sw * 0.5, sw, sw);
        drawCalls++;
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
      const strobeCutoff = lowTier ? 0.12 : 0.08;
      let lastAlpha = -1;

      for (let i = 0; i < sCount; i++) {
        const t = clamp(sAge[i] / sLife[i], 0, 1);
        const fade = FADE_POW_125[clamp(Math.round(t * 255), 0, 255)];
        const sn = Math.sin(sAge[i] * sFreq[i] + sPhase[i]);
        const twinkle = sn > 0 ? 0.2 + 0.8 * sn * sn : 0.2;
        const a = fade * twinkle;
        if (a <= strobeCutoff) continue;
        const qa = Math.round(a * 0.9 * 10) * 0.1;
        if (qa !== lastAlpha) {
          ctx.globalAlpha = qa;
          lastAlpha = qa;
        }
        const uv = glowUVList[sGlowIdx[i]] || glowUVList[0];
        const sw = sSize[i] * (0.75 + 0.35 * twinkle);
        ctx.drawImage(spriteAtlas, uv.x, uv.y, uv.w, uv.h, sx[i] - sw * 0.5, sy[i] - sw * 0.5, sw, sw);
        drawCalls++;
      }
    }

    
    ctx.globalCompositeOperation = 'source-over';
    const cCount = engine.cCount;
    if (cCount > 0) {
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

      for (let ci = 0; ci < CONFETTI_COLORS.length; ci++) confettiSolidBuckets[ci].length = 0;
      confettiFadeIdx.length = 0;

      for (let i = 0; i < cCount; i++) {
        const t = cAge[i] / cLife[i];
        if (t < 0.75 && cKind[i] !== CONFETTI_KIND_GLITTER) {
          confettiSolidBuckets[cColorIdx[i]].push(i);
        } else {
          confettiFadeIdx.push(i);
        }
      }

      if (engine.isSimplifiedTier()) {
        ctx.globalAlpha = 0.92;
        for (let ci = 0; ci < CONFETTI_COLORS.length; ci++) {
          const list = confettiSolidBuckets[ci];
          if (list.length === 0) continue;
          ctx.fillStyle = CONFETTI_COLORS[ci];
          for (let j = 0; j < list.length; j++) {
            const idx = list[j];
            const fw = Math.max(1.2, cw[idx] * Math.abs(Math.cos(cAge[idx] * cFlipFreq[idx] + cPhase[idx])));
            ctx.fillRect(cx[idx] - fw * 0.5, cy[idx] - ch[idx] * 0.5, fw, ch[idx]);
          }
          drawCalls += list.length;
        }

        let lastAlpha = -1;
        for (let j = 0; j < confettiFadeIdx.length; j++) {
          const idx = confettiFadeIdx[j];
          const t = cAge[idx] / cLife[idx];
          const fade = t < 0.75 ? 1 : Math.max(0, (1 - t) / 0.25);
          if (fade <= 0.02) continue;
          ctx.fillStyle = CONFETTI_COLORS[cColorIdx[idx]];
          if (cKind[idx] === CONFETTI_KIND_GLITTER) {
            const qa = Math.round(fade * (0.35 + 0.65 * Math.abs(Math.sin(cAge[idx] * 11 + cPhase[idx]))) * 10) * 0.1;
            if (qa !== lastAlpha) {
              ctx.globalAlpha = qa;
              lastAlpha = qa;
            }
            ctx.fillRect(cx[idx] - cw[idx] * 0.5, cy[idx] - ch[idx] * 0.5, cw[idx], ch[idx]);
          } else {
            const qa = Math.round(fade * 0.92 * 10) * 0.1;
            if (qa !== lastAlpha) {
              ctx.globalAlpha = qa;
              lastAlpha = qa;
            }
            const fw = Math.max(1.2, cw[idx] * Math.abs(Math.cos(cAge[idx] * cFlipFreq[idx] + cPhase[idx])));
            ctx.fillRect(cx[idx] - fw * 0.5, cy[idx] - ch[idx] * 0.5, fw, ch[idx]);
          }
          drawCalls++;
        }
      } else {
        ctx.globalAlpha = 0.92;
        for (let ci = 0; ci < CONFETTI_COLORS.length; ci++) {
          const list = confettiSolidBuckets[ci];
          if (list.length === 0) continue;
          ctx.fillStyle = CONFETTI_COLORS[ci];
          ctx.beginPath();
          for (let j = 0; j < list.length; j++) {
            const idx = list[j];
            const fw = Math.max(1.2, cw[idx] * Math.abs(Math.cos(cAge[idx] * cFlipFreq[idx] + cPhase[idx])));
            const hw = fw * 0.5;
            const hh = ch[idx] * 0.5;
            const cos = Math.cos(cAngle[idx]);
            const sin = Math.sin(cAngle[idx]);
            const ux = hw * cos;
            const uy = hw * sin;
            const vx = -hh * sin;
            const vy = hh * cos;
            const x = cx[idx];
            const y = cy[idx];
            ctx.moveTo(x - ux - vx, y - uy - vy);
            ctx.lineTo(x + ux - vx, y + uy - vy);
            ctx.lineTo(x + ux + vx, y + uy + vy);
            ctx.lineTo(x - ux + vx, y - uy + vy);
            ctx.closePath();
          }
          ctx.fill();
          drawCalls++;
        }

        let lastAlpha = -1;
        for (let j = 0; j < confettiFadeIdx.length; j++) {
          const idx = confettiFadeIdx[j];
          const t = cAge[idx] / cLife[idx];
          const fade = t < 0.75 ? 1 : Math.max(0, (1 - t) / 0.25);
          if (fade <= 0.02) continue;
          ctx.fillStyle = CONFETTI_COLORS[cColorIdx[idx]];
          if (cKind[idx] === CONFETTI_KIND_GLITTER) {
            const qa = Math.round(fade * (0.35 + 0.65 * Math.abs(Math.sin(cAge[idx] * 11 + cPhase[idx]))) * 10) * 0.1;
            if (qa !== lastAlpha) {
              ctx.globalAlpha = qa;
              lastAlpha = qa;
            }
            ctx.fillRect(cx[idx] - cw[idx] * 0.5, cy[idx] - ch[idx] * 0.5, cw[idx], ch[idx]);
          } else {
            const qa = Math.round(fade * 0.92 * 10) * 0.1;
            if (qa !== lastAlpha) {
              ctx.globalAlpha = qa;
              lastAlpha = qa;
            }
            const fw = Math.max(1.2, cw[idx] * Math.abs(Math.cos(cAge[idx] * cFlipFreq[idx] + cPhase[idx])));
            const hw = fw * 0.5;
            const hh = ch[idx] * 0.5;
            const cos = Math.cos(cAngle[idx]);
            const sin = Math.sin(cAngle[idx]);
            const ux = hw * cos;
            const uy = hw * sin;
            const vx = -hh * sin;
            const vy = hh * cos;
            const x = cx[idx];
            const y = cy[idx];
            ctx.beginPath();
            ctx.moveTo(x - ux - vx, y - uy - vy);
            ctx.lineTo(x + ux - vx, y + uy - vy);
            ctx.lineTo(x + ux + vx, y + uy + vy);
            ctx.lineTo(x - ux + vx, y - uy + vy);
            ctx.closePath();
            ctx.fill();
          }
          drawCalls++;
        }
      }
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    return drawCalls;
  }

  function dispose() {
    cornerBodyGrad = null;
  }

  return {
    backend: 'canvas2d',
    resize,
    render,
    dispose,
  };
}
