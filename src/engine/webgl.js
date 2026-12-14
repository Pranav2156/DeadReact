import {
  mat4Create,
  mat4Multiply,
  mat4Perspective,
  mat4LookAt,
  mat4Compose,
  DEG2RAD,
  getForwardVector,
} from './math.js';
import {
  createUnitBox,
  createCylinder,
  createSphere,
  buildRampGeometry,
} from './meshBuilder.js';
import { createProceduralTextures } from './textures.js';

const SKY_VS = `#version 300 es
precision highp float;
in vec3 aPosition;
uniform mat4 uViewProj;
out vec3 vDir;
void main() {
  vDir = aPosition;
  vec4 pos = uViewProj * vec4(aPosition * 220.0, 1.0);
  gl_Position = pos.xyww;
}
`;

const SKY_FS = `#version 300 es
precision highp float;
in vec3 vDir;
uniform vec3 uSunDir;
uniform vec3 uFogColor;
uniform vec3 uZenithColor;
uniform vec3 uMidSkyColor;
out vec4 outColor;
void main() {
  vec3 dir = normalize(vDir);
  float h = clamp(dir.y, -0.2, 1.0);

  vec3 zenith = uZenithColor;
  vec3 midSky = uMidSkyColor;
  vec3 horizon = uFogColor;

  vec3 col = mix(horizon, midSky, smoothstep(-0.02, 0.28, h));
  col = mix(col, zenith, smoothstep(0.25, 0.88, h));

  float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
  col += vec3(1.0, 0.92, 0.75) * pow(sunAmt, 14.0) * 0.35;
  col += vec3(1.0, 0.98, 0.92) * smoothstep(0.9965, 0.9992, sunAmt) * 0.9;

  if (dir.y < 0.0) {
    col = mix(horizon, horizon * 0.72, clamp(-dir.y * 5.0, 0.0, 1.0));
  }
  outColor = vec4(col, 1.0);
}
`;

const LIT_VS = `#version 300 es
precision highp float;
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUv;

void main() {
  vec4 worldPos = uModel * vec4(aPosition, 1.0);
  vWorldPos = worldPos.xyz;
  vNormal = normalize(mat3(uModel) * aNormal);
  vUv = aUv;
  gl_Position = uViewProj * worldPos;
}
`;

const LIT_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUv;

uniform sampler2D uTex;
uniform vec4 uColor;
uniform vec3 uEmissive;
uniform float uWorldUV;
uniform float uTexScale;
uniform float uSpecStrength;
uniform float uUnlit;
uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFogColor;
uniform float uFogDensity;

uniform vec3 uFlashPos;
uniform vec3 uFlashColor;
uniform float uFlashIntensity;

out vec4 outColor;

void main() {
  vec3 n = normalize(vNormal);
  vec2 uv = vUv;
  if (uWorldUV > 0.5) {
    vec3 an = abs(n);
    if (an.y >= an.x && an.y >= an.z) {
      uv = vWorldPos.xz * uTexScale;
    } else if (an.x >= an.z) {
      uv = vWorldPos.zy * uTexScale;
    } else {
      uv = vWorldPos.xy * uTexScale;
    }
  } else {
    uv = vUv * uTexScale;
  }

  vec4 texel = texture(uTex, uv);
  vec3 albedo = texel.rgb * uColor.rgb;
  float alpha = texel.a * uColor.a;

  vec3 lit;
  if (uUnlit > 0.5) {
    lit = albedo + uEmissive;
  } else {
    vec3 sun = normalize(uSunDir);
    vec3 viewDir = normalize(uCameraPos - vWorldPos);

    // Directional sun + wrapped diffuse for clean readable shadows
    float ndl = dot(n, sun);
    float diff = max(ndl, 0.0) * 0.78 + max(ndl * 0.5 + 0.5, 0.0) * 0.14;

    // Hemisphere ambient (cool sky from above, warm bounce from concrete floor)
    float hemi = n.y * 0.5 + 0.5;
    vec3 ambient = mix(vec3(0.32, 0.34, 0.38), vec3(0.56, 0.65, 0.76), hemi) * 0.62;

    // Subtle secondary rim fill opposite sun
    float backFill = max(dot(n, normalize(vec3(-sun.x, 0.3, -sun.z))), 0.0) * 0.16;

    // Specular highlight
    vec3 halfVec = normalize(sun + viewDir);
    float spec = pow(max(dot(n, halfVec), 0.0), 36.0) * uSpecStrength;

    // Dynamic muzzle flash light
    vec3 flashLight = vec3(0.0);
    if (uFlashIntensity > 0.001) {
      vec3 toFlash = uFlashPos - vWorldPos;
      float d2 = dot(toFlash, toFlash) + 0.6;
      float atten = uFlashIntensity / (1.0 + d2 * 0.22);
      float fDiff = max(dot(n, normalize(toFlash)), 0.0);
      flashLight = uFlashColor * atten * (0.25 + 0.75 * fDiff);
    }

    lit = albedo * (ambient + uSunColor * (diff + backFill) + flashLight)
        + uSunColor * spec
        + uEmissive;
  }

  // Distance fog (disabled when density <= 0)
  if (uFogDensity > 0.0001) {
    float dist = length(uCameraPos - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.5));
    lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 0.85));
  }

  outColor = vec4(lit, alpha);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error: ${log}`);
  }
  return shader;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error: ${log}`);
  }
  return prog;
}

function createMeshVAO(gl, prog, geom) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const posLoc = gl.getAttribLocation(prog, 'aPosition');
  const normLoc = gl.getAttribLocation(prog, 'aNormal');
  const uvLoc = gl.getAttribLocation(prog, 'aUv');

  const posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, geom.positions, gl.STATIC_DRAW);
  if (posLoc >= 0) {
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
  }

  if (normLoc >= 0 && geom.normals) {
    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, geom.normals, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(normLoc);
    gl.vertexAttribPointer(normLoc, 3, gl.FLOAT, false, 0, 0);
  }

  if (uvLoc >= 0 && geom.uvs) {
    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, geom.uvs, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0);
  }

  const idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);

  gl.bindVertexArray(null);
  return { vao, count: geom.indices.length };
}

export class WebGLRenderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      stencil: true,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 is not supported in this browser.');
    }
    this.gl = gl;
    this.canvas = canvas;

    this.skyProg = createProgram(gl, SKY_VS, SKY_FS);
    this.litProg = createProgram(gl, LIT_VS, LIT_FS);

    this.skyUniforms = {
      uViewProj: gl.getUniformLocation(this.skyProg, 'uViewProj'),
      uSunDir: gl.getUniformLocation(this.skyProg, 'uSunDir'),
      uFogColor: gl.getUniformLocation(this.skyProg, 'uFogColor'),
      uZenithColor: gl.getUniformLocation(this.skyProg, 'uZenithColor'),
      uMidSkyColor: gl.getUniformLocation(this.skyProg, 'uMidSkyColor'),
    };

    this.litUniforms = {
      uModel: gl.getUniformLocation(this.litProg, 'uModel'),
      uViewProj: gl.getUniformLocation(this.litProg, 'uViewProj'),
      uTex: gl.getUniformLocation(this.litProg, 'uTex'),
      uColor: gl.getUniformLocation(this.litProg, 'uColor'),
      uEmissive: gl.getUniformLocation(this.litProg, 'uEmissive'),
      uWorldUV: gl.getUniformLocation(this.litProg, 'uWorldUV'),
      uTexScale: gl.getUniformLocation(this.litProg, 'uTexScale'),
      uSpecStrength: gl.getUniformLocation(this.litProg, 'uSpecStrength'),
      uUnlit: gl.getUniformLocation(this.litProg, 'uUnlit'),
      uCameraPos: gl.getUniformLocation(this.litProg, 'uCameraPos'),
      uSunDir: gl.getUniformLocation(this.litProg, 'uSunDir'),
      uSunColor: gl.getUniformLocation(this.litProg, 'uSunColor'),
      uFogColor: gl.getUniformLocation(this.litProg, 'uFogColor'),
      uFogDensity: gl.getUniformLocation(this.litProg, 'uFogDensity'),
      uFlashPos: gl.getUniformLocation(this.litProg, 'uFlashPos'),
      uFlashColor: gl.getUniformLocation(this.litProg, 'uFlashColor'),
      uFlashIntensity: gl.getUniformLocation(this.litProg, 'uFlashIntensity'),
    };

    this.textures = createProceduralTextures(gl);

    const boxGeom = createUnitBox();
    const cylGeom = createCylinder(12);
    const sphGeom = createSphere(10, 14);
    const skyGeom = createSphere(12, 18);

    this.meshes = {
      box: createMeshVAO(gl, this.litProg, boxGeom),
      cylinder: createMeshVAO(gl, this.litProg, cylGeom),
      sphere: createMeshVAO(gl, this.litProg, sphGeom),
      sky: createMeshVAO(gl, this.skyProg, skyGeom),
    };

    this.rampMeshes = [];

    this.projMat = mat4Create();
    this.viewMat = mat4Create();
    this.viewProjMat = mat4Create();
    this.skyViewMat = mat4Create();
    this.skyViewProjMat = mat4Create();
    this.vmProjMat = mat4Create();
    this.modelMat = mat4Create();

    this.sunDir = [0.46, 0.74, 0.49];
    this.fogColor = [0.76, 0.87, 0.95];

    this.boundVao = null;
    this.boundTex = null;

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
  }

  registerMapRamps(ramps) {
    for (const r of this.rampMeshes) {
      this.gl.deleteVertexArray(r.vao);
    }
    this.rampMeshes = ramps.map((ramp) => {
      const { mesh } = buildRampGeometry(ramp);
      return {
        ...createMeshVAO(this.gl, this.litProg, mesh),
        ramp,
      };
    });
  }

  resize(width, height) {
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.gl.viewport(0, 0, width, height);
  }

  _bindMesh(mesh) {
    if (this.boundVao !== mesh.vao) {
      this.gl.bindVertexArray(mesh.vao);
      this.boundVao = mesh.vao;
    }
  }

  _bindTex(texKey) {
    const tex = this.textures[texKey] || this.textures.solid;
    if (this.boundTex !== tex) {
      this.gl.activeTexture(this.gl.TEXTURE0);
      this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
      this.boundTex = tex;
    }
  }

  _drawMesh(mesh, texKey, color, opts = {}) {
    const gl = this.gl;
    const u = this.litUniforms;
    this._bindMesh(mesh);
    this._bindTex(texKey);

    gl.uniformMatrix4fv(u.uModel, false, this.modelMat);
    gl.uniform4f(u.uColor, color[0], color[1], color[2], color[3] ?? 1.0);
    const em = opts.emissive || [0, 0, 0];
    gl.uniform3f(u.uEmissive, em[0], em[1], em[2]);
    gl.uniform1f(u.uWorldUV, opts.worldUV ? 1.0 : 0.0);
    gl.uniform1f(u.uTexScale, opts.texScale ?? 1.0);
    gl.uniform1f(u.uSpecStrength, opts.spec ?? 0.14);
    gl.uniform1f(u.uUnlit, opts.unlit ? 1.0 : 0.0);

    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  renderScene(sceneData) {
    const gl = this.gl;
    const {
      cameraPos,
      cameraYaw,
      cameraPitch,
      fovDeg,
      map,
      bots,
      pickups,
      tracers,
      particles,
      muzzleFlash,
      viewmodel,
      time,
    } = sceneData;

    const theme = map.theme || {};
    this.sunDir = theme.sunDir || [0.46, 0.74, 0.49];
    this.fogColor = theme.fogColor || [0.76, 0.87, 0.95];
    const zenith = theme.zenith || [0.16, 0.43, 0.76];
    const midSky = theme.midSky || [0.46, 0.72, 0.92];
    const sunColor = theme.sunColor || [1.0, 0.96, 0.88];
    const fogDensity = theme.fogDensity ?? 0.0072;

    const aspect = Math.max(this.canvas.width, 1) / Math.max(this.canvas.height, 1);
    mat4Perspective(this.projMat, fovDeg * DEG2RAD, aspect, 0.08, 360);

    const fwd = getForwardVector(cameraYaw, cameraPitch);
    const target = [cameraPos[0] + fwd[0], cameraPos[1] + fwd[1], cameraPos[2] + fwd[2]];
    mat4LookAt(this.viewMat, cameraPos, target, [0, 1, 0]);
    mat4Multiply(this.viewProjMat, this.projMat, this.viewMat);

    gl.clearColor(this.fogColor[0], this.fogColor[1], this.fogColor[2], 1.0);
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    // 1. Sky Dome
    this.skyViewMat.set(this.viewMat);
    this.skyViewMat[12] = 0;
    this.skyViewMat[13] = 0;
    this.skyViewMat[14] = 0;
    mat4Multiply(this.skyViewProjMat, this.projMat, this.skyViewMat);

    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.useProgram(this.skyProg);
    gl.uniformMatrix4fv(this.skyUniforms.uViewProj, false, this.skyViewProjMat);
    gl.uniform3fv(this.skyUniforms.uSunDir, this.sunDir);
    gl.uniform3fv(this.skyUniforms.uFogColor, this.fogColor);
    gl.uniform3fv(this.skyUniforms.uZenithColor, zenith);
    gl.uniform3fv(this.skyUniforms.uMidSkyColor, midSky);
    this._bindMesh(this.meshes.sky);
    gl.drawElements(gl.TRIANGLES, this.meshes.sky.count, gl.UNSIGNED_SHORT, 0);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);

    // 2. World Geometry Pass
    gl.useProgram(this.litProg);
    this.boundVao = null;
    this.boundTex = null;
    const u = this.litUniforms;
    gl.uniform1i(u.uTex, 0);
    gl.uniformMatrix4fv(u.uViewProj, false, this.viewProjMat);
    gl.uniform3fv(u.uCameraPos, cameraPos);
    gl.uniform3fv(u.uSunDir, this.sunDir);
    gl.uniform3fv(u.uSunColor, sunColor);
    gl.uniform3fv(u.uFogColor, this.fogColor);
    gl.uniform1f(u.uFogDensity, fogDensity);

    if (muzzleFlash && muzzleFlash.intensity > 0.01) {
      gl.uniform3fv(u.uFlashPos, muzzleFlash.pos);
      gl.uniform3f(u.uFlashColor, 1.0, 0.72, 0.25);
      gl.uniform1f(u.uFlashIntensity, muzzleFlash.intensity);
    } else {
      gl.uniform1f(u.uFlashIntensity, 0.0);
    }

    // Map blocks (floor, walls, containers, crates, buildings, cylindrical tanks/drums)
    for (let i = 0; i < map.renderBlocks.length; i++) {
      const b = map.renderBlocks[i];
      mat4Compose(this.modelMat, b.cx, b.cy, b.cz, 0, 0, 0, b.sx, b.sy, b.sz);
      this._drawMesh(b.shape === 'cyl' ? this.meshes.cylinder : this.meshes.box, b.tex, b.color, {
        worldUV: b.shape !== 'cyl',
        texScale: b.texScale ?? 0.35,
        spec: b.spec ?? 0.12,
        emissive: b.emissive,
      });
    }

    // Stencil-guarded directional ground shadows for solid blocks (prevents double-darkening)
    const sunY = Math.max(0.45, this.sunDir[1]);
    const shOffX = -(this.sunDir[0] / sunY) * 0.42;
    const shOffZ = -(this.sunDir[2] / sunY) * 0.42;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.EQUAL, 0, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    gl.depthMask(false);
    for (let i = 0; i < map.renderBlocks.length; i++) {
      const b = map.renderBlocks[i];
      if (!b.castShadow) continue;
      const h = b.max[1];
      mat4Compose(
        this.modelMat,
        b.cx + shOffX * h,
        0.015,
        b.cz + shOffZ * h,
        0,
        0,
        0,
        b.sx + Math.abs(shOffX * h) * 0.65,
        0.01,
        b.sz + Math.abs(shOffZ * h) * 0.65
      );
      this._drawMesh(this.meshes.box, 'solid', [0.05, 0.07, 0.11, 0.24], { unlit: true });
    }
    gl.depthMask(true);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.BLEND);

    // Ramps (identity transform since ramp mesh vertices are in world coords)
    mat4Compose(this.modelMat, 0, 0, 0, 0, 0, 0, 1, 1, 1);
    for (let i = 0; i < this.rampMeshes.length; i++) {
      const rm = this.rampMeshes[i];
      this._drawMesh(rm, rm.ramp.tex || 'metal', rm.ramp.color || [0.55, 0.60, 0.66, 1], {
        worldUV: true,
        texScale: 0.45,
        spec: 0.28,
      });
    }

    // Jump pads
    for (let i = 0; i < map.jumpPads.length; i++) {
      const pad = map.jumpPads[i];
      const pulse = 0.65 + 0.35 * Math.sin(time * 6.0 + i * 2.0);
      mat4Compose(this.modelMat, pad.x, pad.y + 0.06, pad.z, 0, 0, 0, pad.radius * 2.1, 0.12, pad.radius * 2.1);
      this._drawMesh(this.meshes.cylinder, 'solid', [0.16, 0.2, 0.25, 1], { spec: 0.4 });

      mat4Compose(this.modelMat, pad.x, pad.y + 0.13, pad.z, 0, time * 1.8, 0, pad.radius * 1.55, 0.06, pad.radius * 1.55);
      this._drawMesh(this.meshes.cylinder, 'solid', [0.05, 0.9, 1.0, 1], {
        emissive: [0.05 * pulse, 0.78 * pulse, 0.95 * pulse],
        unlit: false,
      });

      // Floating chevron ring
      const floatY = pad.y + 0.45 + Math.sin(time * 4.5 + i) * 0.12;
      mat4Compose(this.modelMat, pad.x, floatY, pad.z, 0, time * 2.5, Math.PI * 0.25, 0.35, 0.35, 0.35);
      this._drawMesh(this.meshes.box, 'solid', [0.2, 0.95, 1.0, 1], {
        emissive: [0.1, 0.8, 1.0],
        unlit: true,
      });
    }

    // Pickups (rotating floating crates/medkits)
    for (let i = 0; i < pickups.length; i++) {
      const p = pickups[i];
      if (!p.active) continue;
      const bob = Math.sin(time * 3.5 + i * 1.3) * 0.14;
      const rot = time * 2.1 + i;

      // Pedestal ring
      mat4Compose(this.modelMat, p.x, p.y + 0.04, p.z, 0, 0, 0, 0.9, 0.08, 0.9);
      this._drawMesh(this.meshes.cylinder, 'solid', [0.2, 0.24, 0.28, 1], { spec: 0.3 });

      if (p.type === 'health') {
        mat4Compose(this.modelMat, p.x, p.y + 0.65 + bob, p.z, 0, rot, 0, 0.56, 0.56, 0.56);
        this._drawMesh(this.meshes.box, 'solid', [0.95, 0.98, 1.0, 1], { spec: 0.35 });
        // Red cross bars
        mat4Compose(this.modelMat, p.x, p.y + 0.65 + bob, p.z, 0, rot, 0, 0.6, 0.14, 0.38);
        this._drawMesh(this.meshes.box, 'solid', [0.15, 0.92, 0.48, 1], {
          emissive: [0.06, 0.55, 0.22],
        });
        mat4Compose(this.modelMat, p.x, p.y + 0.65 + bob, p.z, 0, rot, 0, 0.6, 0.38, 0.14);
        this._drawMesh(this.meshes.box, 'solid', [0.15, 0.92, 0.48, 1], {
          emissive: [0.06, 0.55, 0.22],
        });
      } else {
        // Shield / Armor orb
        mat4Compose(this.modelMat, p.x, p.y + 0.68 + bob, p.z, 0.3, rot, 0.2, 0.52, 0.52, 0.52);
        this._drawMesh(this.meshes.box, 'solid', [0.18, 0.68, 1.0, 1], {
          emissive: [0.08, 0.38, 0.72],
          spec: 0.5,
        });
      }
    }

    // 3. Bots (articulated 3D humanoid characters)
    for (let i = 0; i < bots.length; i++) {
      const bot = bots[i];
      if (!bot.alive && bot.deathTimer <= 0) continue;
      this._renderBot(bot, time);
    }

    // 4. Tracers & Particles (blended / unlit)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);

    for (let i = 0; i < tracers.length; i++) {
      const tr = tracers[i];
      const alpha = Math.max(0, tr.life / tr.maxLife);
      const dx = tr.x2 - tr.x1;
      const dy = tr.y2 - tr.y1;
      const dz = tr.z2 - tr.z1;
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.05) continue;

      const mx = (tr.x1 + tr.x2) * 0.5;
      const my = (tr.y1 + tr.y2) * 0.5;
      const mz = (tr.z1 + tr.z2) * 0.5;
      const yaw = Math.atan2(dx, -dz);
      const horiz = Math.hypot(dx, dz);
      const pitch = Math.atan2(dy, horiz);

      mat4Compose(this.modelMat, mx, my, mz, pitch, -yaw, 0, tr.thickness || 0.045, tr.thickness || 0.045, len);
      this._drawMesh(this.meshes.box, 'solid', [tr.color[0], tr.color[1], tr.color[2], alpha * 0.9], {
        emissive: [tr.color[0] * alpha, tr.color[1] * alpha, tr.color[2] * alpha],
        unlit: true,
      });
    }

    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const alpha = Math.max(0, pt.life / pt.maxLife);
      const s = pt.size * (0.4 + 0.6 * alpha);
      mat4Compose(this.modelMat, pt.x, pt.y, pt.z, pt.rx, pt.ry, 0, s, s, s);
      this._drawMesh(this.meshes.box, 'solid', [pt.color[0], pt.color[1], pt.color[2], alpha], {
        emissive: pt.emissive ? [pt.color[0] * 0.9, pt.color[1] * 0.9, pt.color[2] * 0.9] : [0, 0, 0],
        unlit: Boolean(pt.emissive),
      });
    }

    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // 5. First-person Weapon Viewmodel (rendered with cleared depth buffer)
    if (viewmodel && viewmodel.visible) {
      this._renderViewmodel(viewmodel, cameraYaw, cameraPitch, aspect);
    }

    return this.viewProjMat;
  }

  _renderBot(bot, time) {
    const gl = this.gl;
    const deathFall = bot.alive ? 0 : Math.min(1, 1 - bot.deathTimer / 0.65);
    const crouchScale = bot.crouching ? 0.72 : 1.0;
    const hitFlash = bot.hitFlash > 0 ? 0.55 : 0.0;

    const primary = bot.team === 'blue'
      ? [0.16, 0.56, 0.96, 1]
      : bot.team === 'red'
        ? [0.95, 0.25, 0.24, 1]
        : bot.accentColor;

    const darkArmor = [0.16, 0.19, 0.24, 1];
    const visorGlow = bot.team === 'blue'
      ? [0.2, 0.85, 1.0]
      : [1.0, 0.42, 0.16];
    const emFlash = [hitFlash, hitFlash * 0.8, hitFlash * 0.8];

    const bx = bot.x;
    const by = bot.y;
    const bz = bot.z;
    const yawRot = -bot.yaw;

    // Ground contact shadow beneath bot
    if (bot.alive) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      mat4Compose(this.modelMat, bx, by + 0.015, bz, 0, 0, 0, 0.85, 0.015, 0.85);
      this._drawMesh(this.meshes.cylinder, 'solid', [0.05, 0.08, 0.12, 0.34], { unlit: true });
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // Helper to position part in bot local frame (facing -Z)
    const cy = Math.cos(yawRot);
    const sy = Math.sin(yawRot);
    const placeLocal = (lx, ly, lz, rx, ry, rz, sx, syScale, sz) => {
      // Apply death pitch backward around feet
      let px = lx;
      let py = ly * crouchScale;
      let pz = lz;
      if (deathFall > 0) {
        const angle = deathFall * 1.45;
        const ca = Math.cos(angle);
        const sa = Math.sin(angle);
        const npy = py * ca - pz * sa;
        const npz = py * sa + pz * ca;
        py = npy + 0.12 * deathFall;
        pz = npz;
        rx += angle;
      }
      const wx = bx + px * cy + pz * sy;
      const wy = by + py;
      const wz = bz - px * sy + pz * cy;
      mat4Compose(this.modelMat, wx, wy, wz, rx, yawRot + ry, rz, sx, syScale, sz);
    };

    const stride = Math.sin(bot.walkPhase) * Math.min(1, bot.moveSpeed / 5.5) * 0.55;

    // Legs
    placeLocal(-0.15, 0.34, 0, stride, 0, 0, 0.2, 0.66 * crouchScale, 0.22);
    this._drawMesh(this.meshes.box, 'solid', darkArmor, { emissive: emFlash, spec: 0.15 });

    placeLocal(0.15, 0.34, 0, -stride, 0, 0, 0.2, 0.66 * crouchScale, 0.22);
    this._drawMesh(this.meshes.box, 'solid', darkArmor, { emissive: emFlash, spec: 0.15 });

    // Torso tactical vest
    placeLocal(0, 1.0, 0, 0, 0, 0, 0.54, 0.64 * crouchScale, 0.32);
    this._drawMesh(this.meshes.box, 'solid', primary, { emissive: emFlash, spec: 0.28 });

    // Chest plate accent
    placeLocal(0, 1.06, -0.14, 0, 0, 0, 0.4, 0.32 * crouchScale, 0.1);
    this._drawMesh(this.meshes.box, 'solid', darkArmor, { emissive: emFlash, spec: 0.35 });

    // Head + Visor
    placeLocal(0, 1.54, 0, bot.pitch * 0.5, 0, 0, 0.36, 0.36, 0.36);
    this._drawMesh(this.meshes.box, 'solid', primary, { emissive: emFlash, spec: 0.35 });

    // Glowing Visor slit facing -Z
    placeLocal(0, 1.56, -0.16, bot.pitch * 0.5, 0, 0, 0.31, 0.12, 0.08);
    this._drawMesh(this.meshes.box, 'solid', [visorGlow[0], visorGlow[1], visorGlow[2], 1], {
      emissive: visorGlow,
      unlit: true,
    });

    // Arms
    placeLocal(-0.34, 1.02, -0.05, -0.35 - stride * 0.4, 0, 0.12, 0.16, 0.52 * crouchScale, 0.18);
    this._drawMesh(this.meshes.box, 'solid', darkArmor, { emissive: emFlash });

    placeLocal(0.32, 1.04, -0.18, -1.15 + bot.pitch * 0.8, 0, -0.08, 0.16, 0.52 * crouchScale, 0.18);
    this._drawMesh(this.meshes.box, 'solid', darkArmor, { emissive: emFlash });

    // Bot 3D Weapon
    const recoilZ = bot.recoil * 0.1;
    placeLocal(0.24, 1.12, -0.45 + recoilZ, bot.pitch, 0, 0, 0.1, 0.12, 0.56);
    this._drawMesh(this.meshes.box, 'solid', [0.12, 0.14, 0.17, 1], { spec: 0.45 });

    // Bot muzzle burst if just fired
    if (bot.muzzleTimer > 0 && bot.alive) {
      placeLocal(0.24, 1.13, -0.82, 0, time * 15, time * 9, 0.26, 0.26, 0.26);
      this._drawMesh(this.meshes.box, 'solid', [1.0, 0.82, 0.3, 1], {
        emissive: [1.0, 0.72, 0.2],
        unlit: true,
      });
    }
  }

  _renderViewmodel(vm, cameraYaw, cameraPitch, aspect) {
    const gl = this.gl;
    gl.clear(gl.DEPTH_BUFFER_BIT);

    mat4Perspective(this.vmProjMat, 56 * DEG2RAD, aspect, 0.02, 12.0);
    const u = this.litUniforms;
    gl.uniformMatrix4fv(u.uViewProj, false, this.vmProjMat);
    gl.uniform3f(u.uCameraPos, 0, 0, 0);
    gl.uniform1f(u.uFogDensity, 0.0);

    // Transform world sun direction into camera space so turning rotates highlights on gun!
    const cy = Math.cos(cameraYaw), sy = Math.sin(cameraYaw);
    const cp = Math.cos(cameraPitch), sp = Math.sin(cameraPitch);
    const sx = this.sunDir[0], syy = this.sunDir[1], sz = this.sunDir[2];
    // Cam right = (cy, 0, sy), cam fwd = (sy*cp, sp, -cy*cp), cam up = cross(right, fwd)
    const rx = sx * cy + sz * sy;
    const fz = -(sx * sy * cp + syy * sp - sz * cy * cp);
    const ux = -sy * sp, uy = cp, uz = cy * sp;
    const ry = sx * ux + syy * uy + sz * uz;
    gl.uniform3f(u.uSunDir, rx, ry, fz);

    const { weaponId, ads, recoil, reloadProgress, bobX, bobY, slideTilt, muzzleTimer } = vm;

    // Base weapon offset: hipfire right-lower vs ADS centered
    const baseX = (1 - ads) * 0.24 + ads * 0.0 + bobX * (1 - ads * 0.8);
    const baseY = (1 - ads) * -0.21 + ads * -0.135 + bobY * (1 - ads * 0.8) - Math.sin(reloadProgress * Math.PI) * 0.12;
    const baseZ = (1 - ads) * -0.44 + ads * -0.34 + recoil * 0.075;

    const rotX = recoil * 0.16 - reloadProgress * 0.45;
    const rotY = reloadProgress * 0.35;
    const rotZ = slideTilt * (1 - ads * 0.7) - reloadProgress * 0.45;

    // Helper to compose viewmodel parts around weapon pivot
    const drawVMPart = (lx, ly, lz, sxScale, syScale, szScale, color, opts = {}) => {
      // Rotate local offset by (rotX, rotY, rotZ) roughly via compose parent
      const cxr = Math.cos(rotX), sxr = Math.sin(rotX);
      const czr = Math.cos(rotZ), szr = Math.sin(rotZ);
      // Apply Z then X
      const x1 = lx * czr - ly * szr;
      const y1 = lx * szr + ly * czr;
      const y2 = y1 * cxr - lz * sxr;
      const z2 = y1 * sxr + lz * cxr;

      mat4Compose(
        this.modelMat,
        baseX + x1,
        baseY + y2,
        baseZ + z2,
        rotX,
        rotY,
        rotZ,
        sxScale,
        syScale,
        szScale
      );
      this._drawMesh(opts.cyl ? this.meshes.cylinder : this.meshes.box, 'solid', color, {
        spec: opts.spec ?? 0.45,
        emissive: opts.emissive,
        unlit: opts.unlit,
      });
    };

    const gunDark = [0.14, 0.16, 0.19, 1];
    const gunMetal = [0.28, 0.32, 0.38, 1];
    const accent = vm.accent || [0.18, 0.72, 0.96, 1];
    const glove = [0.22, 0.24, 0.28, 1];

    if (weaponId === 'ar') {
      // Receiver + Upper rail
      drawVMPart(0, 0.01, 0.0, 0.075, 0.09, 0.34, gunDark);
      drawVMPart(0, 0.062, -0.02, 0.05, 0.022, 0.3, gunMetal);
      // Shroud + Barrel
      drawVMPart(0, 0.02, -0.24, 0.064, 0.068, 0.2, accent);
      drawVMPart(0, 0.024, -0.39, 0.024, 0.024, 0.16, gunMetal);
      // Mag + Grip + Stock
      drawVMPart(0, -0.08, -0.04, 0.045, 0.12, 0.07, gunMetal);
      drawVMPart(0, -0.065, 0.1, 0.042, 0.1, 0.05, gunDark);
      // Open holographic sight frame + glowing green reticle dot
      drawVMPart(0, 0.078, 0.02, 0.048, 0.012, 0.065, gunDark); // Base
      drawVMPart(-0.02, 0.10, 0.02, 0.009, 0.036, 0.058, gunDark); // Left post
      drawVMPart(0.02, 0.10, 0.02, 0.009, 0.036, 0.058, gunDark); // Right post
      drawVMPart(0, 0.118, 0.02, 0.048, 0.008, 0.058, gunDark); // Top hood
      drawVMPart(0, 0.10, 0.02, 0.007, 0.007, 0.007, [0.1, 1.0, 0.6, 1], {
        emissive: [0.15, 1.0, 0.55],
        unlit: true,
      });
      // Left support hand
      drawVMPart(-0.04, -0.04, -0.18, 0.07, 0.065, 0.12, glove);
    } else if (weaponId === 'sniper') {
      // Long chassis
      drawVMPart(0, 0.01, 0.02, 0.072, 0.088, 0.42, [0.19, 0.24, 0.22, 1]);
      drawVMPart(0, 0.022, -0.35, 0.028, 0.028, 0.42, gunMetal);
      drawVMPart(0, 0.022, -0.57, 0.044, 0.044, 0.07, gunDark); // Muzzle brake
      // Scope mount + long tube
      drawVMPart(0, 0.088, -0.02, 0.056, 0.056, 0.26, gunDark);
      drawVMPart(0, 0.088, -0.16, 0.068, 0.068, 0.06, accent);
      drawVMPart(0, -0.07, 0.04, 0.046, 0.09, 0.08, gunDark);
      drawVMPart(-0.03, -0.04, -0.2, 0.07, 0.065, 0.12, glove);
    } else if (weaponId === 'smg') {
      // Compact high-tech SMG
      drawVMPart(0, 0.015, -0.02, 0.074, 0.092, 0.28, gunDark);
      drawVMPart(0, 0.045, -0.05, 0.058, 0.036, 0.22, accent);
      drawVMPart(0, 0.02, -0.21, 0.032, 0.032, 0.14, gunMetal);
      // Extended angled stick mag
      drawVMPart(0, -0.1, -0.09, 0.038, 0.15, 0.048, gunMetal);
      // Open micro reflex sight + glowing cyan dot
      drawVMPart(0, 0.068, 0.01, 0.042, 0.01, 0.048, gunDark);
      drawVMPart(-0.017, 0.086, 0.01, 0.007, 0.03, 0.044, gunDark);
      drawVMPart(0.017, 0.086, 0.01, 0.007, 0.03, 0.044, gunDark);
      drawVMPart(0, 0.101, 0.01, 0.042, 0.007, 0.044, gunDark);
      drawVMPart(0, 0.086, 0.01, 0.007, 0.007, 0.007, [0.2, 0.9, 1.0, 1], {
        emissive: [0.1, 0.85, 1.0],
        unlit: true,
      });
      drawVMPart(-0.04, -0.04, -0.14, 0.065, 0.06, 0.1, glove);
    } else if (weaponId === 'shotgun') {
      // Heavy double-tube shotgun
      drawVMPart(0, 0.01, 0.02, 0.084, 0.095, 0.34, gunDark);
      drawVMPart(0, 0.035, -0.26, 0.038, 0.038, 0.3, gunMetal); // Barrel
      drawVMPart(0, -0.006, -0.24, 0.034, 0.034, 0.26, gunDark); // Under-tube
      drawVMPart(0, -0.01, -0.17, 0.074, 0.064, 0.14, accent); // Pump grip
      drawVMPart(0, 0.072, 0.02, 0.036, 0.022, 0.04, [1.0, 0.5, 0.15, 1], {
        emissive: [0.8, 0.35, 0.05],
      });
      drawVMPart(-0.03, -0.045, -0.17, 0.075, 0.065, 0.12, glove);
    } else {
      // Sidearm Pistol
      drawVMPart(0, 0.03, -0.03, 0.054, 0.054, 0.22, gunMetal); // Slide
      drawVMPart(0, -0.002, -0.02, 0.048, 0.032, 0.19, gunDark); // Frame
      drawVMPart(0, -0.06, 0.05, 0.044, 0.1, 0.055, accent); // Grip
      drawVMPart(0, 0.064, -0.12, 0.012, 0.014, 0.012, [0.2, 1.0, 0.6, 1], {
        emissive: [0.2, 1.0, 0.5],
        unlit: true,
      });
    }

    // Muzzle flash star on barrel tip
    if (muzzleTimer > 0) {
      const tipZ = weaponId === 'sniper' ? -0.64 : weaponId === 'pistol' ? -0.18 : -0.46;
      const ms = 0.11 + (muzzleTimer / 0.055) * 0.08;
      drawVMPart(0, 0.025, tipZ, ms, ms, ms * 1.4, [1.0, 0.88, 0.4, 1], {
        emissive: [1.0, 0.78, 0.25],
        unlit: true,
      });
    }
  }

  dispose() {
    const gl = this.gl;
    gl.deleteProgram(this.skyProg);
    gl.deleteProgram(this.litProg);
  }
}
