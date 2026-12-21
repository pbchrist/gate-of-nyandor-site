import * as THREE from '../vendor/three.module.js';
import { ART_MANIFEST } from '../config/art-manifest.js?v=13';

const cache = new Map();
const imgLoader = new THREE.TextureLoader();
const TEX_BUST = '?v=13';

export function loadImageTexture(url, repeat = false, isLinear = false) {
  if (!url) return null;
  const busted = url.includes('?') ? url : url + TEX_BUST;
  const key = `img_${busted}_${repeat}_${isLinear}`;
  if (cache.has(key)) return cache.get(key);
  const tex = imgLoader.load(busted);
  tex.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  cache.set(key, tex);
  return tex;
}

export function getGlowParticleTexture() {
  if (cache.has('glow_particle')) return cache.get('glow_particle');
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.35, 'rgba(255, 240, 210, 0.72)');
  g.addColorStop(1, 'rgba(255, 220, 180, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  cache.set('glow_particle', tex);
  return tex;
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function getAmethystTexture(variant = 'polished') {
  const key = `amethyst_${variant}`;
  if (ART_MANIFEST.surfaces[key]) return loadImageTexture(ART_MANIFEST.surfaces[key], true);
  if (cache.has(key)) return cache.get(key);

  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const rnd = seededRand(variant === 'geode' ? 77 : variant === 'scorched' ? 99 : variant === 'ancient' ? 131 : 42);

  // Base gradient
  const palettes = {
    polished: ['#271647', '#3b216b', '#4d2b8a', '#1b0f32'],
    geode: ['#31185c', '#532896', '#6f3cc2', '#1d0d38'],
    scorched: ['#1a1026', '#28183b', '#120b1a', '#3a224d'],
    ancient: ['#1d1133', '#2c184c', '#140b24', '#38205c'],
    exterior: ['#321b5c', '#4e2b8c', '#6337a8', '#20103d'],
  };
  const pal = palettes[variant] || palettes.polished;

  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, 512, 512);

  // Stepped masonry / crystalline facets
  const rows = variant === 'geode' ? 10 : 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4 + Math.floor(rnd() * 3);
    const offset = (r % 2) * (512 / cols / 2);
    for (let i = -1; i <= cols; i++) {
      const x = i * (512 / cols) + offset;
      const w = 512 / cols;
      const y = r * rowH;

      // Crystalline polygon facets inside each block
      const g = ctx.createLinearGradient(x, y, x + w, y + rowH);
      const c1 = pal[Math.floor(rnd() * pal.length)];
      const c2 = pal[Math.floor(rnd() * pal.length)];
      g.addColorStop(0, c1);
      g.addColorStop(0.55, c2);
      g.addColorStop(1, pal[3]);
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y + 1, w - 2, rowH - 2);

      // Diagonal crystal cleavage facet
      ctx.fillStyle = `rgba(176, 126, 255, ${0.05 + rnd() * (variant === 'geode' ? 0.16 : 0.09)})`;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 2);
      ctx.lineTo(x + w * (0.4 + rnd() * 0.5), y + 2);
      ctx.lineTo(x + w * (0.1 + rnd() * 0.6), y + rowH - 2);
      ctx.closePath();
      ctx.fill();

      // Mortar seam
      ctx.strokeStyle = 'rgba(8, 4, 16, 0.72)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, rowH - 1);
    }
  }

  // Dark veins ("as if hewn whole from the bones of the world", DP p.87)
  for (let v = 0; v < 22; v++) {
    ctx.beginPath();
    let vx = rnd() * 512;
    let vy = rnd() * 512;
    ctx.moveTo(vx, vy);
    for (let s = 0; s < 10; s++) {
      vx += (rnd() - 0.5) * 70;
      vy += (rnd() - 0.25) * 65;
      ctx.lineTo(vx, vy);
    }
    ctx.strokeStyle = `rgba(10, 5, 20, ${0.35 + rnd() * 0.35})`;
    ctx.lineWidth = 1.2 + rnd() * 2.4;
    ctx.stroke();
  }

  // Subtle luminous quartz striations
  for (let v = 0; v < 16; v++) {
    ctx.beginPath();
    let vx = rnd() * 512;
    let vy = rnd() * 512;
    ctx.moveTo(vx, vy);
    for (let s = 0; s < 6; s++) {
      vx += (rnd() - 0.5) * 60;
      vy += (rnd() - 0.5) * 50;
      ctx.lineTo(vx, vy);
    }
    ctx.strokeStyle = variant === 'geode'
      ? `rgba(216, 175, 255, ${0.14 + rnd() * 0.2})`
      : `rgba(190, 150, 255, ${0.06 + rnd() * 0.1})`;
    ctx.lineWidth = 0.8 + rnd() * 1.3;
    ctx.stroke();
  }

  // Scorch soot for Pyromancy chamber (DP p.119)
  if (variant === 'scorched') {
    for (let i = 0; i < 18; i++) {
      const gx = rnd() * 512, gy = rnd() * 512, gr = 40 + rnd() * 110;
      const sg = ctx.createRadialGradient(gx, gy, 5, gx, gy, gr);
      sg.addColorStop(0, 'rgba(6, 3, 8, 0.72)');
      sg.addColorStop(1, 'rgba(6, 3, 8, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getFloorTileTexture(variant = 'amethyst') {
  const key = `floor_${variant}`;
  if (ART_MANIFEST.surfaces[key]) return loadImageTexture(ART_MANIFEST.surfaces[key], true);
  if (cache.has(key)) return cache.get(key);

  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const rnd = seededRand(variant === 'wood' ? 303 : 202);

  if (variant === 'wood') {
    ctx.fillStyle = '#362116';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16; i++) {
      const y = i * 32;
      ctx.fillStyle = i % 2 === 0 ? '#3f2719' : '#321e13';
      ctx.fillRect(0, y, 512, 31);
      ctx.strokeStyle = 'rgba(15,8,4,0.65)';
      ctx.strokeRect(0, y, 512, 32);
      for (let g = 0; g < 6; g++) {
        ctx.strokeStyle = `rgba(92, 58, 34, ${0.15 + rnd() * 0.18})`;
        ctx.beginPath();
        ctx.moveTo(0, y + rnd() * 30);
        ctx.lineTo(512, y + rnd() * 30);
        ctx.stroke();
      }
    }
  } else {
    ctx.fillStyle = variant === 'vault' ? '#160e24' : '#1e1333';
    ctx.fillRect(0, 0, 512, 512);
    const step = 128;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        const shade = ((x + y) / step) % 2 === 0 ? '#24163d' : '#1b112e';
        ctx.fillStyle = shade;
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
        // Subtle diamond inlay
        ctx.strokeStyle = 'rgba(224, 184, 96, 0.16)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x + step / 2, y + 12);
        ctx.lineTo(x + step - 12, y + step / 2);
        ctx.lineTo(x + step / 2, y + step - 12);
        ctx.lineTo(x + 12, y + step / 2);
        ctx.closePath();
        ctx.stroke();
        // Stone speckle
        for (let k = 0; k < 25; k++) {
          ctx.fillStyle = rnd() > 0.5 ? 'rgba(155,112,235,0.08)' : 'rgba(5,2,12,0.22)';
          ctx.fillRect(x + rnd() * step, y + rnd() * step, 3 + rnd() * 7, 2 + rnd() * 5);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getScrollStackTexture(kind = 'scrolls') {
  const key = `stacks_${kind}`;
  if (ART_MANIFEST.surfaces[key]) return loadImageTexture(ART_MANIFEST.surfaces[key], true);
  if (cache.has(key)) return cache.get(key);

  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const rnd = seededRand(kind === 'diaries' ? 515 : kind === 'forbidden' ? 616 : 414);

  ctx.fillStyle = '#1b1128';
  ctx.fillRect(0, 0, 512, 512);

  const shelfCount = 6;
  const sh = 512 / shelfCount;
  for (let s = 0; s < shelfCount; s++) {
    const sy = s * sh;
    // Deep recessed shelf shadow
    ctx.fillStyle = '#0e0717';
    ctx.fillRect(8, sy + 6, 496, sh - 16);

    if (kind === 'diaries') {
      // Leather-bound Archmage diaries marked S.E.
      let x = 14;
      while (x < 488) {
        const bw = 16 + Math.floor(rnd() * 18);
        const bh = sh - 22 - Math.floor(rnd() * 12);
        const hue = 18 + Math.floor(rnd() * 34);
        const lit = 16 + Math.floor(rnd() * 18);
        ctx.fillStyle = `hsl(${hue}, 38%, ${lit}%)`;
        ctx.fillRect(x, sy + sh - 10 - bh, bw - 2, bh);
        // Gold spine bands
        ctx.fillStyle = 'rgba(226, 186, 98, 0.72)';
        ctx.fillRect(x + 2, sy + sh - 10 - bh + 7, bw - 6, 2);
        ctx.fillRect(x + 2, sy + sh - 22, bw - 6, 2);
        if (bw >= 22) {
          ctx.fillStyle = 'rgba(240, 212, 138, 0.75)';
          ctx.font = 'bold 9px serif';
          ctx.fillText('S.E.', x + 3, sy + sh - 34);
        }
        x += bw;
      }
    } else {
      // Cubbies packed with parchment scrolls & dark tomes
      let x = 14;
      while (x < 490) {
        if (rnd() < 0.65) {
          // Rolled scroll end
          const r = 8 + rnd() * 5;
          const cx = x + r;
          const cy = sy + sh - 12 - r - rnd() * (sh - 34);
          ctx.fillStyle = kind === 'forbidden' ? '#c5a57a' : '#e6d3ad';
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#6f5230';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 1.7);
          ctx.stroke();
          // Ribbon seal
          if (rnd() < 0.35) {
            ctx.fillStyle = kind === 'forbidden' ? '#9e2639' : '#6f32b8';
            ctx.fillRect(cx - 2, cy - r, 4, r * 2);
          }
          x += r * 1.75;
        } else {
          const bw = 14 + Math.floor(rnd() * 14);
          const bh = sh - 20 - Math.floor(rnd() * 10);
          ctx.fillStyle = kind === 'forbidden' ? '#3a1624' : '#3a224a';
          ctx.fillRect(x, sy + sh - 10 - bh, bw - 2, bh);
          ctx.fillStyle = 'rgba(229,189,92,0.55)';
          ctx.fillRect(x + 2, sy + sh - 10 - bh + 8, bw - 6, 2);
          x += bw;
        }
      }
    }

    // Thick carved wood/amethyst shelf plank
    ctx.fillStyle = '#38224a';
    ctx.fillRect(0, sy + sh - 10, 512, 10);
    ctx.fillStyle = 'rgba(228,190,104,0.22)';
    ctx.fillRect(0, sy + sh - 10, 512, 2);
  }

  // Iron bars across forbidden stacks
  if (kind === 'forbidden') {
    ctx.fillStyle = 'rgba(18, 16, 26, 0.85)';
    for (let bx = 32; bx < 512; bx += 64) {
      ctx.fillRect(bx, 0, 8, 512);
      ctx.fillStyle = 'rgba(160, 140, 210, 0.22)';
      ctx.fillRect(bx + 1, 0, 2, 512);
      ctx.fillStyle = 'rgba(18, 16, 26, 0.85)';
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

// Bespoke painted gold-leaf reliefs & frescoes from canon descriptions
export function getReliefTexture(type) {
  const artMap = {
    illumination: ART_MANIFEST.artwork.frieze_illumination,
    binding: ART_MANIFEST.artwork.frieze_binding,
    pact: ART_MANIFEST.artwork.frieze_pact,
    ascension: ART_MANIFEST.artwork.fresco_ascension,
    shavetail: ART_MANIFEST.artwork.ceiling_shavetail,
    battles: ART_MANIFEST.artwork.frieze_battles,
    portrait: ART_MANIFEST.artwork.archmage_portrait,
    portrait2: ART_MANIFEST.artwork.archmage_portrait_2,
    portrait3: ART_MANIFEST.artwork.archmage_portrait_3,
    portrait4: ART_MANIFEST.artwork.archmage_portrait_4,
    portrait5: ART_MANIFEST.artwork.archmage_portrait_5,
    portrait6: ART_MANIFEST.artwork.archmage_portrait_6,
    eye_banner: ART_MANIFEST.artwork.eye_banner,
  };
  if (artMap[type]) return loadImageTexture(artMap[type], false);
  const key = `relief_${type}`;
  if (cache.has(key)) return cache.get(key);

  const w = type === 'shavetail' ? 1024 : 768;
  const h = type === 'shavetail' ? 1024 : 384;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Deep carved amethyst backing
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#231240');
  bg.addColorStop(0.5, '#351d61');
  bg.addColorStop(1, '#1c0e35');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Ornate gold-leaf border
  ctx.strokeStyle = '#d9ae57';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = 'rgba(246, 216, 138, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  if (type === 'illumination') {
    // Leoran the Creator parting clouds, breath of golden light onto 9 First Magicians
    const sunG = ctx.createRadialGradient(w / 2, 92, 10, w / 2, 190, 280);
    sunG.addColorStop(0, 'rgba(255, 232, 160, 0.92)');
    sunG.addColorStop(0.45, 'rgba(229, 180, 82, 0.45)');
    sunG.addColorStop(1, 'rgba(229, 180, 82, 0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(30, 30, w - 60, h - 60);

    // Celestial feline silhouette above clouds
    ctx.strokeStyle = '#f2cc78';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(w / 2, 102, 145, 42, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Ears
    ctx.fillStyle = '#e8bf66';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 48, 86); ctx.lineTo(w / 2 - 30, 44); ctx.lineTo(w / 2 - 12, 82);
    ctx.moveTo(w / 2 + 48, 86); ctx.lineTo(w / 2 + 30, 44); ctx.lineTo(w / 2 + 12, 82);
    ctx.fill();
    // Closed serene eyes
    ctx.strokeStyle = '#241240';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2 - 18, 96, 10, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.moveTo(w / 2 + 8, 96);
    ctx.arc(w / 2 + 18, 96, 10, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();

    // Streaming breath rays into ground circle
    for (let i = -4; i <= 4; i++) {
      ctx.strokeStyle = 'rgba(255, 224, 138, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(w / 2, 128);
      ctx.lineTo(w / 2 + i * 62, 318);
      ctx.stroke();
    }
    // 9 standing figures
    for (let i = 0; i < 9; i++) {
      const fx = 110 + i * 68;
      ctx.fillStyle = '#e5be69';
      ctx.beginPath();
      ctx.ellipse(fx, 290, 12, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx, 248, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'binding') {
    // King and Archmagus on raised dais pressing paws to radiant crystal orb
    const orbG = ctx.createRadialGradient(w / 2, 162, 6, w / 2, 162, 145);
    orbG.addColorStop(0, '#fff4cf');
    orbG.addColorStop(0.35, 'rgba(182, 132, 255, 0.78)');
    orbG.addColorStop(1, 'rgba(182, 132, 255, 0)');
    ctx.fillStyle = orbG;
    ctx.fillRect(30, 30, w - 60, h - 60);
    // Spiraling Voreath arcs
    ctx.strokeStyle = '#f3ce7a';
    ctx.lineWidth = 3;
    for (let r = 36; r <= 126; r += 30) {
      ctx.beginPath();
      ctx.arc(w / 2, 162, r, 0, Math.PI * 1.65);
      ctx.stroke();
    }
    // King & Archmagus silhouettes
    [w / 2 - 96, w / 2 + 96].forEach((fx) => {
      ctx.fillStyle = '#e6bd67';
      ctx.beginPath();
      ctx.moveTo(fx - 26, 286); ctx.lineTo(fx, 136); ctx.lineTo(fx + 26, 286);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx, 122, 18, 0, Math.PI * 2);
      ctx.fill();
    });
    // Dais & sea of onlookers
    ctx.fillStyle = '#c89e4b';
    ctx.fillRect(w / 2 - 170, 286, 340, 24);
    for (let x = 58; x < w - 58; x += 26) {
      ctx.fillStyle = 'rgba(229,189,92,0.52)';
      ctx.beginPath();
      ctx.arc(x, 336, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'pact') {
    // The Pact of the Nine: 9 mages around jagged hovering Voreath glyph beneath a rifted sky
    ctx.strokeStyle = 'rgba(165, 198, 255, 0.65)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 18, 30);
    ctx.lineTo(w / 2 + 10, 90);
    ctx.lineTo(w / 2 - 8, 140);
    ctx.lineTo(w / 2 + 4, 210);
    ctx.stroke();
    // Jagged central Voreath glyph
    ctx.strokeStyle = '#ffe59c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w / 2, 130); ctx.lineTo(w / 2 + 26, 178); ctx.lineTo(w / 2 - 16, 196);
    ctx.lineTo(w / 2 + 20, 240); ctx.lineTo(w / 2 - 22, 224);
    ctx.stroke();
    // Braided ring of 9 mages
    ctx.strokeStyle = '#d9ae57';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(w / 2, 248, 225, 68, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const fx = w / 2 + Math.cos(a) * 210;
      const fy = 248 + Math.sin(a) * 58;
      ctx.fillStyle = '#e8c16a';
      ctx.beginPath();
      ctx.ellipse(fx, fy, 13, 28, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'ascension') {
    // Refectory Ascension Fresco: Leoran's paw skyward, fur like fire, fractal Voreath ribbons
    const fg = ctx.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, 320);
    fg.addColorStop(0, 'rgba(255, 178, 72, 0.85)');
    fg.addColorStop(0.5, 'rgba(196, 86, 52, 0.45)');
    fg.addColorStop(1, 'rgba(35, 16, 56, 0)');
    ctx.fillStyle = fg;
    ctx.fillRect(30, 30, w - 60, h - 60);
    for (let r = 0; r < 14; r++) {
      ctx.strokeStyle = r % 2 === 0 ? 'rgba(255, 214, 118, 0.7)' : 'rgba(186, 138, 255, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w / 2, 330);
      ctx.bezierCurveTo(w / 2 - 180 + r * 28, 240, w / 2 + 180 - r * 26, 140, w / 2 + (r - 7) * 48, 48);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffdb8a';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 42, 340); ctx.lineTo(w / 2 - 18, 120); ctx.lineTo(w / 2 + 18, 120); ctx.lineTo(w / 2 + 42, 340);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'shavetail') {
    // Carved amethyst ceiling medallion: Battle of Shavetail Gorge (DP pp.173, 371)
    const cg = ctx.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, 480);
    cg.addColorStop(0, '#5a3299');
    cg.addColorStop(0.65, '#33195c');
    cg.addColorStop(1, '#190b30');
    ctx.fillStyle = cg;
    ctx.fillRect(24, 24, w - 48, h - 48);

    // Concentric carved amethyst rings
    ctx.strokeStyle = '#e5be68';
    ctx.lineWidth = 5;
    [440, 340, 170].forEach(r => {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    // Guild pikes unleashing Voreath volleys across the gorge
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(246, 206, 114, 0.85)' : 'rgba(186, 134, 255, 0.82)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * 140, h / 2 + Math.sin(a) * 140);
      ctx.lineTo(w / 2 + Math.cos(a + 0.12) * 430, h / 2 + Math.sin(a + 0.12) * 430);
      ctx.stroke();
    }
    // Hairline stress seam hint down the center (foreshadowing DP p.371)
    ctx.strokeStyle = 'rgba(20, 8, 36, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w / 2, 24);
    ctx.lineTo(w / 2 - 8, h * 0.35);
    ctx.lineTo(w / 2 + 12, h * 0.68);
    ctx.lineTo(w / 2 - 4, h - 24);
    ctx.stroke();
  } else if (type === 'portrait') {
    // Solemn former Archmage in purple and gold-trimmed robes
    const pg = ctx.createRadialGradient(w / 2, h * 0.36, 10, w / 2, h * 0.5, 240);
    pg.addColorStop(0, '#44266e');
    pg.addColorStop(1, '#120820');
    ctx.fillStyle = pg;
    ctx.fillRect(28, 28, w - 56, h - 56);
    // Robe shoulders
    ctx.fillStyle = '#3c1b68';
    ctx.beginPath();
    ctx.moveTo(w * 0.25, h - 28);
    ctx.quadraticCurveTo(w / 2, h * 0.44, w * 0.75, h - 28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e5be68';
    ctx.lineWidth = 6;
    ctx.stroke();
    // Feline head + ears
    ctx.fillStyle = '#5c4e6b';
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.36, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w / 2 - 40, h * 0.28); ctx.lineTo(w / 2 - 48, h * 0.12); ctx.lineTo(w / 2 - 14, h * 0.24);
    ctx.moveTo(w / 2 + 40, h * 0.28); ctx.lineTo(w / 2 + 48, h * 0.12); ctx.lineTo(w / 2 + 14, h * 0.24);
    ctx.fill();
    // Solemn gold eyes
    ctx.fillStyle = '#f2c868';
    ctx.beginPath();
    ctx.ellipse(w / 2 - 16, h * 0.35, 9, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(w / 2 + 16, h * 0.35, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'eye_banner') {
    // Seeing Feline Eye purple banner (DP p.174)
    ctx.fillStyle = '#2d1254';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e5be68';
    ctx.lineWidth = 12;
    ctx.strokeRect(20, 20, w - 40, h - 40);
    // Radiant feline eye
    ctx.strokeStyle = '#f2cc78';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(w * 0.18, h / 2);
    ctx.quadraticCurveTo(w / 2, h * 0.14, w * 0.82, h / 2);
    ctx.quadraticCurveTo(w / 2, h * 0.86, w * 0.18, h / 2);
    ctx.stroke();
    ctx.fillStyle = '#f5d27e';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, 22, 86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#18092b';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, 8, 72, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Ancient Battles / General relief
    ctx.strokeStyle = '#e5be68';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const rx = 70 + i * 56;
      ctx.beginPath();
      ctx.moveTo(rx, 310);
      ctx.lineTo(rx + (i % 2 ? 26 : -26), 110);
      ctx.stroke();
      ctx.fillStyle = 'rgba(235,194,102,0.72)';
      ctx.beginPath();
      ctx.arc(rx, 240 + (i % 3) * 14, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Title plaque caption at bottom
  const titles = {
    illumination: 'THE ILLUMINATION OF THE FIRST MAGICIANS',
    binding: 'THE BINDING OF CROWN AND GUILD',
    pact: 'THE PACT OF THE NINE',
    ascension: 'THE ASCENSION OF LEORAN',
    shavetail: 'THE BATTLE OF SHAVETAIL GORGE',
    battles: 'CHRONICLES OF THE SECOND WAR OF ACCESSION',
  };
  if (titles[type]) {
    ctx.fillStyle = 'rgba(14, 7, 28, 0.78)';
    ctx.fillRect(60, h - 54, w - 120, 32);
    ctx.fillStyle = '#f3d384';
    ctx.font = '600 18px serif';
    ctx.textAlign = 'center';
    ctx.fillText(titles[type], w / 2, h - 32);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getOakDoorTexture() {
  if (ART_MANIFEST.surfaces.oak_door) return loadImageTexture(ART_MANIFEST.surfaces.oak_door, false);
  if (cache.has('oak_door')) return cache.get('oak_door');
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d1a10';
  ctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = (x / 64) % 2 === 0 ? '#362014' : '#2a180f';
    ctx.fillRect(x, 0, 62, 512);
    ctx.strokeStyle = '#120804';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, 0, 64, 512);
  }
  // Iron strapping & brass rings
  ctx.fillStyle = '#1d1a24';
  [84, 256, 428].forEach(y => ctx.fillRect(0, y - 10, 512, 20));
  ctx.strokeStyle = '#d9ae57';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(216, 272, 26, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(296, 272, 26, 0, Math.PI * 2); ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set('oak_door', tex);
  return tex;
}

export function getFirstEraRuneTexture() {
  if (cache.has('first_era')) return cache.get('first_era');
  const c = makeCanvas(512, 128);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.strokeStyle = '#e8c474';
  ctx.shadowColor = '#b47cff';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 4;
  // Stylized claw-scratch First Era strokes
  for (let i = 0; i < 12; i++) {
    const x = 22 + i * 40;
    ctx.beginPath();
    ctx.moveTo(x, 30);
    ctx.lineTo(x + 12, 94);
    ctx.moveTo(x + 14, 26);
    ctx.lineTo(x + 24, 88);
    if (i % 2 === 0) {
      ctx.moveTo(x - 4, 62);
      ctx.lineTo(x + 28, 48);
    } else {
      ctx.moveTo(x + 2, 82);
      ctx.lineTo(x + 26, 36);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set('first_era', tex);
  return tex;
}
