function makeCanvasTexture(size, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);
  return canvas;
}

function createGLTexture(gl, sourceCanvas, repeat = true) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

function pseudoNoise(i, seed) {
  return Math.abs((Math.sin(i * seed + 1.234) * 43758.5453) % 1);
}

export function createProceduralTextures(gl) {
  const solidCanvas = makeCanvasTexture(8, (ctx, s) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, s, s);
  });

  // Concrete arena floor tile
  const floorCanvas = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#dfe5ec';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      const px = pseudoNoise(i, 12.9898) * s;
      const py = pseudoNoise(i, 78.233) * s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(px, py, 3, 3);
    }
    ctx.strokeStyle = 'rgba(45, 58, 75, 0.2)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, s - 3, s - 3);
    ctx.strokeStyle = 'rgba(45, 58, 75, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(s / 2, 0);
    ctx.lineTo(s / 2, s);
    ctx.moveTo(0, s / 2);
    ctx.lineTo(s, s / 2);
    ctx.stroke();
  });

  // Corrugated shipping container
  const containerCanvas = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#e8edf2';
    ctx.fillRect(0, 0, s, s);
    const ribs = 16;
    const ribW = s / ribs;
    for (let i = 0; i < ribs; i++) {
      const x = i * ribW;
      const g = ctx.createLinearGradient(x, 0, x + ribW, 0);
      g.addColorStop(0, '#b8c2cc');
      g.addColorStop(0.28, '#ffffff');
      g.addColorStop(0.55, '#edf2f7');
      g.addColorStop(0.85, '#a8b2be');
      g.addColorStop(1, '#b8c2cc');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, ribW, s);
    }
    ctx.fillStyle = 'rgba(20, 28, 38, 0.3)';
    ctx.fillRect(0, 0, s, 14);
    ctx.fillRect(0, s - 14, s, 14);
    ctx.fillRect(0, 0, 8, s);
    ctx.fillRect(s - 8, 0, 8, s);
  });

  // Wooden tactical crate
  const crateCanvas = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#e9dcc6';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(110, 72, 35, 0.1)';
    for (let y = 0; y < s; y += 32) ctx.fillRect(0, y, s, 2);
    const pad = 22;
    ctx.strokeStyle = 'rgba(65, 42, 20, 0.4)';
    ctx.lineWidth = pad;
    ctx.strokeRect(pad / 2, pad / 2, s - pad, s - pad);
    ctx.lineWidth = 16;
    ctx.strokeStyle = 'rgba(85, 56, 28, 0.28)';
    ctx.beginPath();
    ctx.moveTo(pad, pad);
    ctx.lineTo(s - pad, s - pad);
    ctx.moveTo(s - pad, pad);
    ctx.lineTo(pad, s - pad);
    ctx.stroke();
  });

  // Industrial concrete wall panels
  const wallCanvas = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#e4e9ef';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(20, 30, 45, 0.08)';
    ctx.fillRect(0, s * 0.48, s, 4);
    ctx.fillRect(0, 0, s, 4);
    ctx.fillRect(s * 0.5, 0, 3, s);
    for (let i = 0; i < 450; i++) {
      ctx.fillStyle = 'rgba(0,0,0,0.035)';
      ctx.fillRect(pseudoNoise(i, 45.123) * s, pseudoNoise(i, 91.771) * s, 2, 2);
    }
  });

  // Anti-slip metal catwalk & ramp tread
  const metalCanvas = makeCanvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#cfd7e0';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(30, 42, 56, 0.2)';
    const step = 16;
    for (let y = 0; y < s; y += step) {
      for (let x = 0; x < s; x += step) {
        const offset = ((y / step) % 2) * (step * 0.5);
        ctx.fillRect((x + offset) % s, y + 4, 6, 3);
      }
    }
    ctx.strokeStyle = 'rgba(20, 28, 38, 0.25)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, s, s);
  });

  // Weathered Asphalt road surface
  const asphaltCanvas = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#c8cdd4';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 2400; i++) {
      const px = pseudoNoise(i, 19.31) * s;
      const py = pseudoNoise(i, 67.83) * s;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.07)';
      ctx.fillRect(px, py, 2, 2);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.3);
    ctx.lineTo(s * 0.45, s * 0.34);
    ctx.stroke();
  });

  // Architectural Brick Masonry
  const brickCanvas = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#d4d8de';
    ctx.fillRect(0, 0, s, s);
    const rows = 8;
    const cols = 4;
    const rh = s / rows;
    const cw = s / cols;
    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const shade = 215 + Math.floor(pseudoNoise(r * 13 + c, 17.7) * 32);
        ctx.fillStyle = `rgb(${shade},${shade - 4},${shade - 6})`;
        ctx.fillRect(c * cw + shift + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }
  });

  // Sandstone / Desert Stucco Blocks
  const sandstoneCanvas = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#ece3d5';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 95, 55, 0.08)' : 'rgba(255, 250, 240, 0.09)';
      ctx.fillRect(pseudoNoise(i, 31.17) * s, pseudoNoise(i, 53.91) * s, 3, 2);
    }
    ctx.strokeStyle = 'rgba(120, 88, 52, 0.14)';
    ctx.lineWidth = 2;
    for (let y = 64; y < s; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y);
      ctx.stroke();
    }
  });

  // Planked Timber / Boardwalk Wood
  const woodCanvas = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#e0cfb7';
    ctx.fillRect(0, 0, s, s);
    const planks = 6;
    const pw = s / planks;
    for (let p = 0; p < planks; p++) {
      const shade = 212 + Math.floor(pseudoNoise(p, 9.13) * 26);
      ctx.fillStyle = `rgb(${shade},${shade - 14},${shade - 28})`;
      ctx.fillRect(0, p * pw + 1, s, pw - 2);
      ctx.fillStyle = 'rgba(75, 48, 20, 0.25)';
      ctx.fillRect(0, p * pw, s, 2);
    }
  });

  // Natural Foliage / Pine / Shrubs
  const foliageCanvas = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#cedbc8';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 600; i++) {
      const px = pseudoNoise(i, 23.4) * s;
      const py = pseudoNoise(i, 81.9) * s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(30, 68, 35, 0.22)' : 'rgba(215, 240, 210, 0.18)';
      ctx.fillRect(px, py, 10, 10);
    }
  });

  // Industrial Caution Hazard Stripes
  const hazardCanvas = makeCanvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#f5b718';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#181c24';
    for (let i = -s; i < s * 2; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 16, 0);
      ctx.lineTo(i + 16 - s, s);
      ctx.lineTo(i - s, s);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Architectural Tinted Window Glass
  const glassCanvas = makeCanvasTexture(128, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, '#8ec5e8');
    g.addColorStop(0.45, '#5482a6');
    g.addColorStop(1, '#314f6b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(12, s - 12);
    ctx.lineTo(s - 12, 12);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(15, 22, 32, 0.55)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, s - 6, s - 6);
  });

  return {
    solid: createGLTexture(gl, solidCanvas, false),
    floor: createGLTexture(gl, floorCanvas, true),
    container: createGLTexture(gl, containerCanvas, true),
    crate: createGLTexture(gl, crateCanvas, true),
    wall: createGLTexture(gl, wallCanvas, true),
    metal: createGLTexture(gl, metalCanvas, true),
    asphalt: createGLTexture(gl, asphaltCanvas, true),
    brick: createGLTexture(gl, brickCanvas, true),
    sandstone: createGLTexture(gl, sandstoneCanvas, true),
    wood: createGLTexture(gl, woodCanvas, true),
    foliage: createGLTexture(gl, foliageCanvas, true),
    hazard: createGLTexture(gl, hazardCanvas, true),
    glass: createGLTexture(gl, glassCanvas, true),
  };
}
