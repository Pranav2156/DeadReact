import {
  mat4Create,
  mat4Multiply,
  mat4Perspective,
  mat4Ortho,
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
uniform float uTime;
out vec4 outColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbmClouds(vec2 p) {
  float v = 0.0;
  v += 0.55 * noise2(p);
  v += 0.30 * noise2(p * 2.1 + vec2(3.2, -1.7));
  v += 0.15 * noise2(p * 4.3 + vec2(-2.1, 4.4));
  return v;
}

void main() {
  vec3 dir = normalize(vDir);
  float h = clamp(dir.y, -0.2, 1.0);

  vec3 col = mix(uFogColor, uMidSkyColor, smoothstep(-0.02, 0.28, h));
  col = mix(col, uZenithColor, smoothstep(0.25, 0.88, h));

  // Soft drifting stylized sky clouds above horizon
  if (dir.y > 0.03) {
    vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.35 + vec2(uTime * 0.012, uTime * 0.006);
    float c = fbmClouds(cloudUv);
    float cloudMask = smoothstep(0.56, 0.82, c) * smoothstep(0.04, 0.28, dir.y);
    vec3 cloudCol = mix(uFogColor * 0.95 + vec3(0.08), vec3(1.0, 0.98, 0.95), 0.65);
    col = mix(col, cloudCol, cloudMask * 0.42);
  }

  float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
  col += vec3(1.0, 0.92, 0.75) * pow(sunAmt, 14.0) * 0.32;
  col += vec3(1.0, 0.98, 0.92) * smoothstep(0.9965, 0.9992, sunAmt) * 0.9;

  if (dir.y < 0.0) {
    col = mix(uFogColor, uFogColor * 0.72, clamp(-dir.y * 5.0, 0.0, 1.0));
  }
  outColor = vec4(col, 1.0);
}
`;

const SHADOW_VS = `#version 300 es
precision highp float;
in vec3 aPosition;
uniform mat4 uModel;
uniform mat4 uLightViewProj;
void main() {
  gl_Position = uLightViewProj * uModel * vec4(aPosition, 1.0);
}
`;

const SHADOW_FS = `#version 300 es
precision highp float;
void main() {}
`;

const SHADOW_INST_VS = `#version 300 es
precision highp float;
in vec3 aPosition;
in vec4 aInstCol0;
in vec4 aInstCol1;
in vec4 aInstCol2;
in vec4 aInstCol3;
uniform mat4 uLightViewProj;
void main() {
  mat4 model = mat4(aInstCol0, aInstCol1, aInstCol2, aInstCol3);
  gl_Position = uLightViewProj * model * vec4(aPosition, 1.0);
}
`;

const LIT_VS = `#version 300 es
precision highp float;
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat4 uLightViewProj;

out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUv;
out vec4 vShadowPos;

void main() {
  vec4 worldPos = uModel * vec4(aPosition, 1.0);
  vec3 worldNormal = normalize(mat3(uModel) * aNormal);
  vWorldPos = worldPos.xyz;
  vNormal = worldNormal;
  vUv = aUv;
  // Normal-offset shadow sampling eliminates ramp & wall shadow acne cleanly
  vShadowPos = uLightViewProj * vec4(worldPos.xyz + worldNormal * 0.06, 1.0);
  gl_Position = uViewProj * worldPos;
}
`;

const LIT_INST_VS = `#version 300 es
precision highp float;
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUv;
in vec4 aInstCol0;
in vec4 aInstCol1;
in vec4 aInstCol2;
in vec4 aInstCol3;
in vec4 aInstColor;
in vec4 aInstEmissiveScale;
in vec2 aInstSpecWorld;

uniform mat4 uViewProj;
uniform mat4 uLightViewProj;

out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUv;
out vec4 vShadowPos;
out vec4 vColor;
out vec3 vEmissive;
out float vTexScale;
out float vSpecStrength;
out float vWorldUV;

void main() {
  mat4 model = mat4(aInstCol0, aInstCol1, aInstCol2, aInstCol3);
  vec4 worldPos = model * vec4(aPosition, 1.0);
  vec3 worldNormal = normalize(mat3(model) * aNormal);
  vWorldPos = worldPos.xyz;
  vNormal = worldNormal;
  vUv = aUv;
  vShadowPos = uLightViewProj * vec4(worldPos.xyz + worldNormal * 0.06, 1.0);
  vColor = aInstColor;
  vEmissive = aInstEmissiveScale.rgb;
  vTexScale = aInstEmissiveScale.w;
  vSpecStrength = aInstSpecWorld.x;
  vWorldUV = aInstSpecWorld.y;
  gl_Position = uViewProj * worldPos;
}
`;

function buildLitFS(instanced) {
  const decls = instanced
    ? `in vec4 vColor;
in vec3 vEmissive;
in float vTexScale;
in float vSpecStrength;
in float vWorldUV;
#define M_COLOR vColor
#define M_EMISSIVE vEmissive
#define M_WORLD_UV vWorldUV
#define M_TEX_SCALE vTexScale
#define M_SPEC vSpecStrength
#define M_UNLIT 0.0`
    : `uniform vec4 uColor;
uniform vec3 uEmissive;
uniform float uWorldUV;
uniform float uTexScale;
uniform float uSpecStrength;
uniform float uUnlit;
#define M_COLOR uColor
#define M_EMISSIVE uEmissive
#define M_WORLD_UV uWorldUV
#define M_TEX_SCALE uTexScale
#define M_SPEC uSpecStrength
#define M_UNLIT uUnlit`;

  return `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUv;
in vec4 vShadowPos;

uniform sampler2D uTex;
uniform highp sampler2DShadow uShadowMap;
uniform float uShadowEnabled;
uniform float uShadowTexel;

${decls}

uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFogColor;
uniform float uFogDensity;

uniform vec3 uFlashPos;
uniform vec3 uFlashColor;
uniform float uFlashIntensity;

out vec4 outColor;

float calcShadow(vec4 shadowPos, float ndl) {
  if (uShadowEnabled < 0.5 || ndl <= 0.0) return 0.25;
  vec3 proj = shadowPos.xyz / shadowPos.w * 0.5 + 0.5;
  if (proj.z > 0.999 || proj.z < 0.0) return 1.0;

  float edgeDist = max(abs(proj.x - 0.5), abs(proj.y - 0.5));
  if (edgeDist > 0.495) return 1.0;

  float bias = max(0.00045, 0.0014 * (1.0 - ndl));
  float refZ = proj.z - bias;

  // 3x3 PCF soft shadow filter
  float sum = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      vec2 off = vec2(float(x), float(y)) * uShadowTexel;
      sum += texture(uShadowMap, vec3(proj.xy + off, refZ));
    }
  }
  float rawShadow = sum / 9.0;
  float borderFade = smoothstep(0.42, 0.495, edgeDist);
  return mix(rawShadow, 1.0, borderFade);
}

vec3 acesToneMap(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec3 n = normalize(vNormal);
  vec2 uv = vUv;
  if (M_WORLD_UV > 0.5) {
    vec3 an = abs(n);
    if (an.y >= an.x && an.y >= an.z) {
      uv = vWorldPos.xz * M_TEX_SCALE;
    } else if (an.x >= an.z) {
      uv = vWorldPos.zy * M_TEX_SCALE;
    } else {
      uv = vWorldPos.xy * M_TEX_SCALE;
    }
  } else {
    uv = vUv * M_TEX_SCALE;
  }

  vec4 texel = texture(uTex, uv);
  vec3 albedo = texel.rgb * M_COLOR.rgb;
  float alpha = texel.a * M_COLOR.a;

  vec3 lit;
  if (M_UNLIT > 0.5) {
    lit = albedo + M_EMISSIVE;
  } else {
    vec3 sun = normalize(uSunDir);
    vec3 viewDir = normalize(uCameraPos - vWorldPos);

    float ndl = dot(n, sun);
    float shadow = calcShadow(vShadowPos, ndl);

    float diff = max(ndl, 0.0) * 0.85 * shadow + max(ndl * 0.4 + 0.6, 0.0) * 0.10;

    // Grounded contact AO near floor plane + hemisphere ambient
    float groundAo = mix(0.84, 1.0, smoothstep(0.0, 0.6, vWorldPos.y));
    float hemi = n.y * 0.5 + 0.5;
    vec3 ambient = mix(vec3(0.30, 0.34, 0.40), vec3(0.56, 0.66, 0.78), hemi) * 0.62 * groundAo;

    // Subtle secondary rim fill & sky fresnel silhouette separation
    float backFill = max(dot(n, normalize(vec3(-sun.x, 0.3, -sun.z))), 0.0) * 0.14;
    float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.2) * 0.12;

    vec3 halfVec = normalize(sun + viewDir);
    float spec = pow(max(dot(n, halfVec), 0.0), 38.0) * M_SPEC * shadow;

    vec3 flashLight = vec3(0.0);
    if (uFlashIntensity > 0.001) {
      vec3 toFlash = uFlashPos - vWorldPos;
      float d2 = dot(toFlash, toFlash) + 0.5;
      float atten = uFlashIntensity / (1.0 + d2 * 0.2);
      float fDiff = max(dot(n, normalize(toFlash)), 0.0);
      flashLight = uFlashColor * atten * (0.25 + 0.75 * fDiff);
    }

    lit = albedo * (ambient + uSunColor * (diff + backFill) + flashLight)
        + uSunColor * spec
        + vec3(0.75, 0.85, 1.0) * fresnel
        + M_EMISSIVE;

    lit = mix(lit, acesToneMap(lit * 1.08), 0.55);
  }

  if (uFogDensity > 0.0001) {
    float dist = length(uCameraPos - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.5));
    lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 0.84));
  }

  outColor = vec4(lit, alpha);
}
`;
}

const LIT_FS = buildLitFS(false);
const LIT_INST_FS = buildLitFS(true);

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

  let normBuf = null;
  if (normLoc >= 0 && geom.normals) {
    normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, geom.normals, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(normLoc);
    gl.vertexAttribPointer(normLoc, 3, gl.FLOAT, false, 0, 0);
  }

  let uvBuf = null;
  if (uvLoc >= 0 && geom.uvs) {
    uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, geom.uvs, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0);
  }

  const idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);

  gl.bindVertexArray(null);
  return { vao, posBuf, normBuf, uvBuf, idxBuf, count: geom.indices.length };
}

function createInstancedBatchVAO(gl, prog, baseMesh, instanceData, strideBytes, setupAttribs) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const posLoc = gl.getAttribLocation(prog, 'aPosition');
  const normLoc = gl.getAttribLocation(prog, 'aNormal');
  const uvLoc = gl.getAttribLocation(prog, 'aUv');

  if (posLoc >= 0 && baseMesh.posBuf) {
    gl.bindBuffer(gl.ARRAY_BUFFER, baseMesh.posBuf);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
  }
  if (normLoc >= 0 && baseMesh.normBuf) {
    gl.bindBuffer(gl.ARRAY_BUFFER, baseMesh.normBuf);
    gl.enableVertexAttribArray(normLoc);
    gl.vertexAttribPointer(normLoc, 3, gl.FLOAT, false, 0, 0);
  }
  if (uvLoc >= 0 && baseMesh.uvBuf) {
    gl.bindBuffer(gl.ARRAY_BUFFER, baseMesh.uvBuf);
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0);
  }

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, baseMesh.idxBuf);

  const instBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
  gl.bufferData(gl.ARRAY_BUFFER, instanceData, gl.STATIC_DRAW);
  setupAttribs(strideBytes);

  gl.bindVertexArray(null);
  return { vao, instBuf, count: baseMesh.count };
}

export class WebGLRenderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 is not supported in this browser.');
    }
    this.gl = gl;
    this.canvas = canvas;

    this.skyProg = createProgram(gl, SKY_VS, SKY_FS);
    this.shadowProg = createProgram(gl, SHADOW_VS, SHADOW_FS);
    this.shadowInstProg = createProgram(gl, SHADOW_INST_VS, SHADOW_FS);
    this.litProg = createProgram(gl, LIT_VS, LIT_FS);
    this.litInstProg = createProgram(gl, LIT_INST_VS, LIT_INST_FS);

    this.skyUniforms = {
      uViewProj: gl.getUniformLocation(this.skyProg, 'uViewProj'),
      uSunDir: gl.getUniformLocation(this.skyProg, 'uSunDir'),
      uFogColor: gl.getUniformLocation(this.skyProg, 'uFogColor'),
      uZenithColor: gl.getUniformLocation(this.skyProg, 'uZenithColor'),
      uMidSkyColor: gl.getUniformLocation(this.skyProg, 'uMidSkyColor'),
      uTime: gl.getUniformLocation(this.skyProg, 'uTime'),
    };

    this.shadowUniforms = {
      uModel: gl.getUniformLocation(this.shadowProg, 'uModel'),
      uLightViewProj: gl.getUniformLocation(this.shadowProg, 'uLightViewProj'),
    };

    this.shadowInstUniforms = {
      uLightViewProj: gl.getUniformLocation(this.shadowInstProg, 'uLightViewProj'),
    };

    this.litUniforms = {
      uModel: gl.getUniformLocation(this.litProg, 'uModel'),
      uViewProj: gl.getUniformLocation(this.litProg, 'uViewProj'),
      uLightViewProj: gl.getUniformLocation(this.litProg, 'uLightViewProj'),
      uTex: gl.getUniformLocation(this.litProg, 'uTex'),
      uShadowMap: gl.getUniformLocation(this.litProg, 'uShadowMap'),
      uShadowEnabled: gl.getUniformLocation(this.litProg, 'uShadowEnabled'),
      uShadowTexel: gl.getUniformLocation(this.litProg, 'uShadowTexel'),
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

    this.litInstUniforms = {
      uViewProj: gl.getUniformLocation(this.litInstProg, 'uViewProj'),
      uLightViewProj: gl.getUniformLocation(this.litInstProg, 'uLightViewProj'),
      uTex: gl.getUniformLocation(this.litInstProg, 'uTex'),
      uShadowMap: gl.getUniformLocation(this.litInstProg, 'uShadowMap'),
      uShadowEnabled: gl.getUniformLocation(this.litInstProg, 'uShadowEnabled'),
      uShadowTexel: gl.getUniformLocation(this.litInstProg, 'uShadowTexel'),
      uCameraPos: gl.getUniformLocation(this.litInstProg, 'uCameraPos'),
      uSunDir: gl.getUniformLocation(this.litInstProg, 'uSunDir'),
      uSunColor: gl.getUniformLocation(this.litInstProg, 'uSunColor'),
      uFogColor: gl.getUniformLocation(this.litInstProg, 'uFogColor'),
      uFogDensity: gl.getUniformLocation(this.litInstProg, 'uFogDensity'),
      uFlashPos: gl.getUniformLocation(this.litInstProg, 'uFlashPos'),
      uFlashColor: gl.getUniformLocation(this.litInstProg, 'uFlashColor'),
      uFlashIntensity: gl.getUniformLocation(this.litInstProg, 'uFlashIntensity'),
    };

    this.textures = createProceduralTextures(gl);
    this._initShadowMap(gl);

    const boxGeom = createUnitBox();
    const cylGeom = createCylinder(14);
    const sphGeom = createSphere(10, 14);
    const skyGeom = createSphere(12, 18);

    this.meshes = {
      box: createMeshVAO(gl, this.litProg, boxGeom),
      cylinder: createMeshVAO(gl, this.litProg, cylGeom),
      sphere: createMeshVAO(gl, this.litProg, sphGeom),
      sky: createMeshVAO(gl, this.skyProg, skyGeom),
    };

    this.rampMeshes = [];
    this.registeredMapRef = null;
    this.staticShadowBatches = [];
    this.staticLitBatches = [];

    this.projMat = mat4Create();
    this.viewMat = mat4Create();
    this.viewProjMat = mat4Create();
    this.lightProjMat = mat4Create();
    this.lightViewMat = mat4Create();
    this.lightViewProjMat = mat4Create();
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

  _initShadowMap(gl) {
    this.shadowSize = 2048;
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.DEPTH_COMPONENT24,
      this.shadowSize,
      this.shadowSize,
      0,
      gl.DEPTH_COMPONENT,
      gl.UNSIGNED_INT,
      null
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);

    this.shadowFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);

    this.shadowSupported = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  _clearStaticBatches() {
    const gl = this.gl;
    for (const b of this.staticShadowBatches) {
      gl.deleteVertexArray(b.vao);
      gl.deleteBuffer(b.instBuf);
    }
    for (const b of this.staticLitBatches) {
      gl.deleteVertexArray(b.vao);
      gl.deleteBuffer(b.instBuf);
    }
    this.staticShadowBatches = [];
    this.staticLitBatches = [];
  }

  registerMap(map) {
    if (!map) return;
    this.registerMapRamps(map.ramps);
    this._buildStaticBatches(map);
  }

  _buildStaticBatches(map) {
    if (this.registeredMapRef === map) return;
    this.registeredMapRef = map;
    this._clearStaticBatches();
    const gl = this.gl;

    // 1. Build hardware-instanced shadow caster batches (box casters + cylinder casters -> 2 draws!)
    const shadowGroups = { box: [], cyl: [] };
    // 2. Build hardware-instanced lit batches grouped by (shape|tex|decal)
    const litGroups = new Map();

    for (let i = 0; i < map.renderBlocks.length; i++) {
      const b = map.renderBlocks[i];
      const shapeKey = b.shape === 'cyl' ? 'cyl' : 'box';
      if (!(b.max[1] <= 0.05 || b.sy <= 0.05 || b.tex === 'glass' || b.skyline)) {
        shadowGroups[shapeKey].push(b);
      }
      const isDecal = b.sy <= 0.05 && !b.collider ? 1 : 0;
      const gKey = `${shapeKey}|${b.tex}|${isDecal}`;
      if (!litGroups.has(gKey)) {
        litGroups.set(gKey, { shapeKey, tex: b.tex, isDecal: Boolean(isDecal), list: [] });
      }
      litGroups.get(gKey).list.push(b);
    }

    const tmpMat = mat4Create();
    const shCols = [
      gl.getAttribLocation(this.shadowInstProg, 'aInstCol0'),
      gl.getAttribLocation(this.shadowInstProg, 'aInstCol1'),
      gl.getAttribLocation(this.shadowInstProg, 'aInstCol2'),
      gl.getAttribLocation(this.shadowInstProg, 'aInstCol3'),
    ];
    for (const shapeKey of ['box', 'cyl']) {
      const list = shadowGroups[shapeKey];
      if (!list.length) continue;
      const data = new Float32Array(list.length * 16);
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        mat4Compose(tmpMat, b.cx, b.cy, b.cz, 0, b.rotY || 0, 0, b.sx, b.sy, b.sz);
        data.set(tmpMat, i * 16);
      }
      const baseMesh = shapeKey === 'cyl' ? this.meshes.cylinder : this.meshes.box;
      const batch = createInstancedBatchVAO(gl, this.shadowInstProg, baseMesh, data, 64, (stride) => {
        for (let c = 0; c < 4; c++) {
          if (shCols[c] >= 0) {
            gl.enableVertexAttribArray(shCols[c]);
            gl.vertexAttribPointer(shCols[c], 4, gl.FLOAT, false, stride, c * 16);
            gl.vertexAttribDivisor(shCols[c], 1);
          }
        }
      });
      this.staticShadowBatches.push({ ...batch, instanceCount: list.length });
    }

    const lCols = [
      gl.getAttribLocation(this.litInstProg, 'aInstCol0'),
      gl.getAttribLocation(this.litInstProg, 'aInstCol1'),
      gl.getAttribLocation(this.litInstProg, 'aInstCol2'),
      gl.getAttribLocation(this.litInstProg, 'aInstCol3'),
    ];
    const lColor = gl.getAttribLocation(this.litInstProg, 'aInstColor');
    const lEmScale = gl.getAttribLocation(this.litInstProg, 'aInstEmissiveScale');
    const lSpecWorld = gl.getAttribLocation(this.litInstProg, 'aInstSpecWorld');

    for (const grp of litGroups.values()) {
      const list = grp.list;
      const floatsPerInst = 26;
      const data = new Float32Array(list.length * floatsPerInst);
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const off = i * floatsPerInst;
        mat4Compose(tmpMat, b.cx, b.cy, b.cz, 0, b.rotY || 0, 0, b.sx, b.sy, b.sz);
        data.set(tmpMat, off);
        data[off + 16] = b.color[0];
        data[off + 17] = b.color[1];
        data[off + 18] = b.color[2];
        data[off + 19] = b.color[3] ?? 1.0;
        const em = b.emissive || [0, 0, 0];
        data[off + 20] = em[0];
        data[off + 21] = em[1];
        data[off + 22] = em[2];
        data[off + 23] = b.texScale ?? 0.35;
        data[off + 24] = b.spec ?? 0.12;
        data[off + 25] = grp.shapeKey !== 'cyl' ? 1.0 : 0.0;
      }
      const baseMesh = grp.shapeKey === 'cyl' ? this.meshes.cylinder : this.meshes.box;
      const batch = createInstancedBatchVAO(gl, this.litInstProg, baseMesh, data, floatsPerInst * 4, (stride) => {
        for (let c = 0; c < 4; c++) {
          if (lCols[c] >= 0) {
            gl.enableVertexAttribArray(lCols[c]);
            gl.vertexAttribPointer(lCols[c], 4, gl.FLOAT, false, stride, c * 16);
            gl.vertexAttribDivisor(lCols[c], 1);
          }
        }
        if (lColor >= 0) {
          gl.enableVertexAttribArray(lColor);
          gl.vertexAttribPointer(lColor, 4, gl.FLOAT, false, stride, 64);
          gl.vertexAttribDivisor(lColor, 1);
        }
        if (lEmScale >= 0) {
          gl.enableVertexAttribArray(lEmScale);
          gl.vertexAttribPointer(lEmScale, 4, gl.FLOAT, false, stride, 80);
          gl.vertexAttribDivisor(lEmScale, 1);
        }
        if (lSpecWorld >= 0) {
          gl.enableVertexAttribArray(lSpecWorld);
          gl.vertexAttribPointer(lSpecWorld, 2, gl.FLOAT, false, stride, 96);
          gl.vertexAttribDivisor(lSpecWorld, 1);
        }
      });
      this.staticLitBatches.push({
        ...batch,
        tex: grp.tex,
        isDecal: grp.isDecal,
        instanceCount: list.length,
      });
    }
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

  _renderShadowPass(sceneData) {
    const gl = this.gl;
    const { cameraPos, map, bots } = sceneData;

    const span = Math.min(62, Math.max(44, map.halfSize * 1.1));
    // Texel-snap light target to prevent shadow shimmer while moving
    const texelWorld = (span * 2) / this.shadowSize;
    const snapX = Math.round(cameraPos[0] / texelWorld) * texelWorld;
    const snapZ = Math.round(cameraPos[2] / texelWorld) * texelWorld;

    const sdLen = Math.hypot(this.sunDir[0], this.sunDir[1], this.sunDir[2]) || 1;
    const sx = this.sunDir[0] / sdLen;
    const sy = this.sunDir[1] / sdLen;
    const sz = this.sunDir[2] / sdLen;

    const lightEye = [snapX + sx * 75, sy * 75, snapZ + sz * 75];
    mat4LookAt(this.lightViewMat, lightEye, [snapX, 0, snapZ], [0, 1, 0]);
    mat4Ortho(this.lightProjMat, -span, span, -span, span, 10, 165);
    mat4Multiply(this.lightViewProjMat, this.lightProjMat, this.lightViewMat);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFBO);
    gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.8, 3.0);

    // Instanced static map shadow casters (2 draws total!)
    this._buildStaticBatches(map);
    gl.useProgram(this.shadowInstProg);
    this.boundVao = null;
    gl.uniformMatrix4fv(this.shadowInstUniforms.uLightViewProj, false, this.lightViewProjMat);
    for (let i = 0; i < this.staticShadowBatches.length; i++) {
      const batch = this.staticShadowBatches[i];
      this._bindMesh(batch);
      gl.drawElementsInstanced(gl.TRIANGLES, batch.count, gl.UNSIGNED_SHORT, 0, batch.instanceCount);
    }

    gl.useProgram(this.shadowProg);
    gl.uniformMatrix4fv(this.shadowUniforms.uLightViewProj, false, this.lightViewProjMat);
    this.boundVao = null;

    const drawShadowMesh = (mesh) => {
      this._bindMesh(mesh);
      gl.uniformMatrix4fv(this.shadowUniforms.uModel, false, this.modelMat);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    };

    mat4Compose(this.modelMat, 0, 0, 0, 0, 0, 0, 1, 1, 1);
    for (let i = 0; i < this.rampMeshes.length; i++) {
      drawShadowMesh(this.rampMeshes[i]);
    }

    // Bots cast crisp articulated silhouettes
    for (let i = 0; i < bots.length; i++) {
      const bot = bots[i];
      if (!bot.alive) continue;
      const h = bot.crouching ? 1.15 : 1.65;
      mat4Compose(this.modelMat, bot.x, bot.y + h * 0.5, bot.z, 0, -bot.yaw, 0, 0.56, h, 0.36);
      drawShadowMesh(this.meshes.box);
    }

    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  renderScene(sceneData) {
    const gl = this.gl;
    const {
      cameraPos,
      cameraYaw,
      cameraPitch,
      cameraRoll = 0,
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

    // 0. Directional Sun Shadow Pass
    if (this.shadowSupported) {
      this._renderShadowPass(sceneData);
    }

    const aspect = Math.max(this.canvas.width, 1) / Math.max(this.canvas.height, 1);
    mat4Perspective(this.projMat, fovDeg * DEG2RAD, aspect, 0.08, 360);

    const fwd = getForwardVector(cameraYaw, cameraPitch);
    const target = [cameraPos[0] + fwd[0], cameraPos[1] + fwd[1], cameraPos[2] + fwd[2]];
    const rollRight = [Math.cos(cameraYaw), 0, Math.sin(cameraYaw)];
    const camUp = [
      rollRight[0] * Math.sin(cameraRoll),
      Math.cos(cameraRoll),
      rollRight[2] * Math.sin(cameraRoll),
    ];
    mat4LookAt(this.viewMat, cameraPos, target, camUp);
    mat4Multiply(this.viewProjMat, this.projMat, this.viewMat);

    gl.clearColor(this.fogColor[0], this.fogColor[1], this.fogColor[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 1. Animated Sky Dome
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
    gl.uniform1f(this.skyUniforms.uTime, time);
    this._bindMesh(this.meshes.sky);
    gl.drawElements(gl.TRIANGLES, this.meshes.sky.count, gl.UNSIGNED_SHORT, 0);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);

    // 2. Static Map Geometry Pass (Hardware Instanced per shape/tex/decal batch!)
    this._buildStaticBatches(map);
    gl.useProgram(this.litInstProg);
    this.boundVao = null;
    this.boundTex = null;
    const iu = this.litInstUniforms;
    gl.uniform1i(iu.uTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(iu.uShadowMap, 1);
    gl.uniform1f(iu.uShadowEnabled, this.shadowSupported ? 1.0 : 0.0);
    gl.uniform1f(iu.uShadowTexel, 1.0 / this.shadowSize);
    gl.uniformMatrix4fv(iu.uLightViewProj, false, this.lightViewProjMat);
    gl.uniformMatrix4fv(iu.uViewProj, false, this.viewProjMat);
    gl.uniform3fv(iu.uCameraPos, cameraPos);
    gl.uniform3fv(iu.uSunDir, this.sunDir);
    gl.uniform3fv(iu.uSunColor, sunColor);
    gl.uniform3fv(iu.uFogColor, this.fogColor);
    gl.uniform1f(iu.uFogDensity, fogDensity);
    if (muzzleFlash && muzzleFlash.intensity > 0.01) {
      gl.uniform3fv(iu.uFlashPos, muzzleFlash.pos);
      gl.uniform3f(iu.uFlashColor, 1.0, 0.72, 0.25);
      gl.uniform1f(iu.uFlashIntensity, muzzleFlash.intensity);
    } else {
      gl.uniform1f(iu.uFlashIntensity, 0.0);
    }

    for (let i = 0; i < this.staticLitBatches.length; i++) {
      const batch = this.staticLitBatches[i];
      if (batch.isDecal) {
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(-1.5, -1.5);
      }
      this._bindMesh(batch);
      this._bindTex(batch.tex);
      gl.drawElementsInstanced(gl.TRIANGLES, batch.count, gl.UNSIGNED_SHORT, 0, batch.instanceCount);
      if (batch.isDecal) {
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }
    }

    // 3. Dynamic Entities, Ramps, Pickups, Tracers & Viewmodel Pass
    gl.useProgram(this.litProg);
    this.boundVao = null;
    this.boundTex = null;
    const u = this.litUniforms;
    gl.uniform1i(u.uTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(u.uShadowMap, 1);
    gl.uniform1f(u.uShadowEnabled, this.shadowSupported ? 1.0 : 0.0);
    gl.uniform1f(u.uShadowTexel, 1.0 / this.shadowSize);
    gl.uniformMatrix4fv(u.uLightViewProj, false, this.lightViewProjMat);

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

    // Ramps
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

      const floatY = pad.y + 0.45 + Math.sin(time * 4.5 + i) * 0.12;
      mat4Compose(this.modelMat, pad.x, floatY, pad.z, 0, time * 2.5, Math.PI * 0.25, 0.35, 0.35, 0.35);
      this._drawMesh(this.meshes.box, 'solid', [0.2, 0.95, 1.0, 1], {
        emissive: [0.1, 0.8, 1.0],
        unlit: true,
      });
    }

    // Pickups
    for (let i = 0; i < pickups.length; i++) {
      const p = pickups[i];
      if (!p.active) continue;
      const bob = Math.sin(time * 3.5 + i * 1.3) * 0.14;
      const rot = time * 2.1 + i;

      mat4Compose(this.modelMat, p.x, p.y + 0.04, p.z, 0, 0, 0, 0.9, 0.08, 0.9);
      this._drawMesh(this.meshes.cylinder, 'solid', [0.2, 0.24, 0.28, 1], { spec: 0.3 });

      if (p.type === 'health') {
        mat4Compose(this.modelMat, p.x, p.y + 0.65 + bob, p.z, 0, rot, 0, 0.56, 0.56, 0.56);
        this._drawMesh(this.meshes.box, 'solid', [0.95, 0.98, 1.0, 1], { spec: 0.35 });
        mat4Compose(this.modelMat, p.x, p.y + 0.65 + bob, p.z, 0, rot, 0, 0.6, 0.14, 0.38);
        this._drawMesh(this.meshes.box, 'solid', [0.15, 0.92, 0.48, 1], {
          emissive: [0.06, 0.55, 0.22],
        });
        mat4Compose(this.modelMat, p.x, p.y + 0.65 + bob, p.z, 0, rot, 0, 0.6, 0.38, 0.14);
        this._drawMesh(this.meshes.box, 'solid', [0.15, 0.92, 0.48, 1], {
          emissive: [0.06, 0.55, 0.22],
        });
      } else {
        mat4Compose(this.modelMat, p.x, p.y + 0.68 + bob, p.z, 0.3, rot, 0.2, 0.52, 0.52, 0.52);
        this._drawMesh(this.meshes.box, 'solid', [0.18, 0.68, 1.0, 1], {
          emissive: [0.08, 0.38, 0.72],
          spec: 0.5,
        });
      }
    }

    // 3. Articulated Bots & Remote Players
    for (let i = 0; i < bots.length; i++) {
      const bot = bots[i];
      if (!bot.alive && bot.deathTimer <= 0) continue;
      this._renderBot(bot, time);
    }

    // 4. Tracers & Particles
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
      mat4Compose(
        this.modelMat,
        pt.x,
        pt.y,
        pt.z,
        pt.rx,
        pt.ry,
        0,
        pt.sx ? pt.sx : s,
        pt.sy ? pt.sy : s,
        pt.sz ? pt.sz : s
      );
      this._drawMesh(this.meshes.box, 'solid', [pt.color[0], pt.color[1], pt.color[2], alpha], {
        emissive: pt.emissive ? [pt.color[0] * 0.9, pt.color[1] * 0.9, pt.color[2] * 0.9] : [0, 0, 0],
        unlit: Boolean(pt.emissive),
        spec: pt.spec ?? 0.4,
      });
    }

    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // 5. First-Person Animated Viewmodel Pass (with shadow disabled so gun is crisp)
    if (viewmodel && viewmodel.visible) {
      gl.uniform1f(u.uShadowEnabled, 0.0);
      this._renderViewmodel(viewmodel, cameraYaw, cameraPitch, aspect);
    }

    return this.viewProjMat;
  }

  _renderBot(bot, time) {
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

    const cy = Math.cos(yawRot);
    const sy = Math.sin(yawRot);
    const speedRatio = Math.min(1, (bot.moveSpeed || 0) / 6.5);
    const inAir = bot.onGround === false;
    const stride = inAir ? 0.25 : Math.sin(bot.walkPhase) * speedRatio * 0.62;
    const strideBounce = inAir || !bot.alive ? 0 : Math.abs(Math.sin(bot.walkPhase)) * speedRatio * 0.045;
    const leanFwd = bot.alive ? -speedRatio * 0.14 : 0;
    const reloadDip = bot.reloadTimer > 0 && bot.alive ? 0.45 : 0;

    const placeLocal = (lx, ly, lz, rx, ry, rz, sx, syScale, sz) => {
      let px = lx;
      let py = ly * crouchScale + strideBounce;
      let pz = lz;
      if (deathFall > 0) {
        const angle = deathFall * 1.48;
        const ca = Math.cos(angle);
        const sa = Math.sin(angle);
        const npy = py * ca - pz * sa;
        const npz = py * sa + pz * ca;
        py = npy + 0.14 * deathFall;
        pz = npz;
        rx += angle;
      }
      const wx = bx + px * cy + pz * sy;
      const wy = by + py;
      const wz = bz - px * sy + pz * cy;
      mat4Compose(this.modelMat, wx, wy, wz, rx, yawRot + ry, rz, sx, syScale, sz);
    };

    // Articulated Legs + Knee Pads
    placeLocal(-0.15, 0.34, 0, stride, 0, 0, 0.2, 0.66 * crouchScale, 0.22);
    this._drawMesh(this.meshes.box, 'solid', darkArmor, { emissive: emFlash, spec: 0.2 });

    placeLocal(0.15, 0.34, 0, -stride, 0, 0, 0.2, 0.66 * crouchScale, 0.22);
    this._drawMesh(this.meshes.box, 'solid', darkArmor, { emissive: emFlash, spec: 0.2 });

    // Torso tactical vest + backpack + shoulder pads
    placeLocal(0, 1.0, 0, leanFwd, 0, 0, 0.54, 0.64 * crouchScale, 0.32);
    this._drawMesh(this.meshes.box, 'solid', primary, { emissive: emFlash, spec: 0.32 });

    placeLocal(0, 1.06, -0.14, leanFwd, 0, 0, 0.4, 0.32 * crouchScale, 0.1);
    this._drawMesh(this.meshes.box, 'solid', darkArmor, { emissive: emFlash, spec: 0.4 });

    // Tactical Backpack
    placeLocal(0, 1.04, 0.2, leanFwd, 0, 0, 0.34, 0.44 * crouchScale, 0.14);
    this._drawMesh(this.meshes.box, 'solid', [0.22, 0.26, 0.32, 1], { emissive: emFlash, spec: 0.25 });

    // Helmet + Visor
    placeLocal(0, 1.54, 0, bot.pitch * 0.5 + leanFwd * 0.5, 0, 0, 0.36, 0.36, 0.36);
    this._drawMesh(this.meshes.box, 'solid', primary, { emissive: emFlash, spec: 0.38 });

    placeLocal(0, 1.56, -0.16, bot.pitch * 0.5 + leanFwd * 0.5, 0, 0, 0.31, 0.12, 0.08);
    this._drawMesh(this.meshes.box, 'solid', [visorGlow[0], visorGlow[1], visorGlow[2], 1], {
      emissive: visorGlow,
      unlit: true,
    });

    // Arms (left swings opposite stride, right aims gun)
    placeLocal(-0.35, 1.02, -0.05, -0.35 - stride * 0.5, 0, 0.12, 0.16, 0.52 * crouchScale, 0.18);
    this._drawMesh(this.meshes.box, 'solid', darkArmor, { emissive: emFlash });

    placeLocal(0.32, 1.04, -0.18, -1.15 + bot.pitch * 0.8 + reloadDip, 0, -0.08, 0.16, 0.52 * crouchScale, 0.18);
    this._drawMesh(this.meshes.box, 'solid', darkArmor, { emissive: emFlash });

    // Bot 3D Weapon + muzzle flash
    const recoilZ = bot.recoil * 0.12;
    placeLocal(0.24, 1.12 - reloadDip * 0.2, -0.45 + recoilZ, bot.pitch + reloadDip * 0.6, 0, 0, 0.1, 0.12, 0.58);
    this._drawMesh(this.meshes.box, 'solid', [0.12, 0.14, 0.17, 1], { spec: 0.5 });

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

    const cy = Math.cos(cameraYaw), sy = Math.sin(cameraYaw);
    const cp = Math.cos(cameraPitch), sp = Math.sin(cameraPitch);
    const sx = this.sunDir[0], syy = this.sunDir[1], sz = this.sunDir[2];
    const rx = sx * cy + sz * sy;
    const fz = -(sx * sy * cp + syy * sp - sz * cy * cp);
    const ux = -sy * sp, uy = cp, uz = cy * sp;
    const ry = sx * ux + syy * uy + sz * uz;
    gl.uniform3f(u.uSunDir, rx, ry, fz);

    const {
      weaponId,
      ads,
      recoil,
      reloadProgress,
      equipProgress = 1,
      bobX,
      bobY,
      swayX = 0,
      swayY = 0,
      landDip = 0,
      slideTilt,
      muzzleTimer,
    } = vm;

    const equipDrop = (1 - equipProgress) * -0.22;
    const reloadWave = Math.sin(reloadProgress * Math.PI);
    const magDrop = reloadProgress > 0 && reloadProgress < 0.85 ? Math.sin((reloadProgress / 0.85) * Math.PI) * -0.18 : 0;

    const baseX = (1 - ads) * 0.24 + bobX * (1 - ads * 0.8) + swayX * (1 - ads * 0.75);
    const baseY =
      (1 - ads) * -0.21 +
      ads * -0.135 +
      bobY * (1 - ads * 0.8) +
      swayY * (1 - ads * 0.75) -
      landDip -
      reloadWave * 0.1 +
      equipDrop;
    const baseZ = (1 - ads) * -0.44 + ads * -0.34 + recoil * 0.078;

    const rotX = recoil * 0.17 - reloadWave * 0.42 + (1 - equipProgress) * -0.45;
    const rotY = reloadWave * 0.36;
    const rotZ = slideTilt * (1 - ads * 0.7) - reloadWave * 0.48;

    const drawVMPart = (lx, ly, lz, sxScale, syScale, szScale, color, opts = {}) => {
      const cxr = Math.cos(rotX), sxr = Math.sin(rotX);
      const czr = Math.cos(rotZ), szr = Math.sin(rotZ);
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
        spec: opts.spec ?? 0.5,
        emissive: opts.emissive,
        unlit: opts.unlit,
      });
    };

    const gunDark = [0.14, 0.16, 0.19, 1];
    const gunMetal = [0.30, 0.34, 0.40, 1];
    const accent = vm.accent || [0.18, 0.72, 0.96, 1];
    const glove = [0.22, 0.24, 0.28, 1];
    const sleeve = [0.14, 0.18, 0.24, 1];
    const slidePull = recoil * 0.055;

    if (weaponId === 'ar') {
      drawVMPart(0, 0.01, 0.0, 0.075, 0.09, 0.34, gunDark);
      drawVMPart(0, 0.062, -0.02, 0.05, 0.022, 0.3, gunMetal);
      drawVMPart(0.038, 0.028, 0.04 + slidePull, 0.014, 0.014, 0.06, gunMetal); // Animated bolt
      drawVMPart(0, 0.02, -0.24, 0.064, 0.068, 0.2, accent);
      drawVMPart(0, 0.024, -0.39, 0.024, 0.024, 0.16, gunMetal);
      drawVMPart(0, -0.08 + magDrop, -0.04, 0.045, 0.12, 0.07, gunMetal); // Animated detachable magazine
      drawVMPart(0, -0.065, 0.1, 0.042, 0.1, 0.05, gunDark);
      drawVMPart(0, 0.078, 0.02, 0.048, 0.012, 0.065, gunDark);
      drawVMPart(-0.02, 0.10, 0.02, 0.009, 0.036, 0.058, gunDark);
      drawVMPart(0.02, 0.10, 0.02, 0.009, 0.036, 0.058, gunDark);
      drawVMPart(0, 0.118, 0.02, 0.048, 0.008, 0.058, gunDark);
      drawVMPart(0, 0.10, 0.02, 0.007, 0.007, 0.007, [0.1, 1.0, 0.6, 1], {
        emissive: [0.15, 1.0, 0.55],
        unlit: true,
      });
      drawVMPart(-0.04, -0.04, -0.18, 0.07, 0.065, 0.12, glove);
      drawVMPart(-0.07, -0.08, -0.04, 0.08, 0.07, 0.18, sleeve);
    } else if (weaponId === 'sniper') {
      drawVMPart(0, 0.01, 0.02, 0.072, 0.088, 0.42, [0.19, 0.24, 0.22, 1]);
      drawVMPart(0, 0.022, -0.35, 0.028, 0.028, 0.42, gunMetal);
      drawVMPart(0, 0.022, -0.57, 0.044, 0.044, 0.07, gunDark);
      drawVMPart(0.04, 0.03, 0.06 + slidePull * 1.4, 0.018, 0.018, 0.07, gunMetal);
      drawVMPart(0, 0.088, -0.02, 0.056, 0.056, 0.26, gunDark);
      drawVMPart(0, 0.088, -0.16, 0.068, 0.068, 0.06, accent);
      drawVMPart(0, -0.07 + magDrop, 0.04, 0.046, 0.09, 0.08, gunDark);
      drawVMPart(-0.03, -0.04, -0.2, 0.07, 0.065, 0.12, glove);
      drawVMPart(-0.06, -0.08, -0.05, 0.08, 0.07, 0.18, sleeve);
    } else if (weaponId === 'smg') {
      drawVMPart(0, 0.015, -0.02, 0.074, 0.092, 0.28, gunDark);
      drawVMPart(0, 0.045, -0.05, 0.058, 0.036, 0.22, accent);
      drawVMPart(0, 0.02, -0.21, 0.032, 0.032, 0.14, gunMetal);
      drawVMPart(0, -0.1 + magDrop, -0.09, 0.038, 0.15, 0.048, gunMetal);
      drawVMPart(0, 0.068, 0.01, 0.042, 0.01, 0.048, gunDark);
      drawVMPart(-0.017, 0.086, 0.01, 0.007, 0.03, 0.044, gunDark);
      drawVMPart(0.017, 0.086, 0.01, 0.007, 0.03, 0.044, gunDark);
      drawVMPart(0, 0.101, 0.01, 0.042, 0.007, 0.044, gunDark);
      drawVMPart(0, 0.086, 0.01, 0.007, 0.007, 0.007, [0.2, 0.9, 1.0, 1], {
        emissive: [0.1, 0.85, 1.0],
        unlit: true,
      });
      drawVMPart(-0.04, -0.04, -0.14, 0.065, 0.06, 0.1, glove);
      drawVMPart(-0.06, -0.08, -0.02, 0.075, 0.065, 0.16, sleeve);
    } else if (weaponId === 'shotgun') {
      drawVMPart(0, 0.01, 0.02, 0.084, 0.095, 0.34, gunDark);
      drawVMPart(0, 0.035, -0.26, 0.038, 0.038, 0.3, gunMetal);
      drawVMPart(0, -0.006, -0.24, 0.034, 0.034, 0.26, gunDark);
      drawVMPart(0, -0.01, -0.17 + slidePull * 1.1, 0.074, 0.064, 0.14, accent); // Pump slide action
      drawVMPart(0, 0.072, 0.02, 0.036, 0.022, 0.04, [1.0, 0.5, 0.15, 1], {
        emissive: [0.8, 0.35, 0.05],
      });
      drawVMPart(-0.03, -0.045, -0.17, 0.075, 0.065, 0.12, glove);
      drawVMPart(-0.06, -0.08, -0.04, 0.08, 0.07, 0.18, sleeve);
    } else {
      drawVMPart(0, 0.03, -0.03 + slidePull, 0.054, 0.054, 0.22, gunMetal); // Blowback pistol slide
      drawVMPart(0, -0.002, -0.02, 0.048, 0.032, 0.19, gunDark);
      drawVMPart(0, -0.06 + magDrop * 0.7, 0.05, 0.044, 0.1, 0.055, accent);
      drawVMPart(0, 0.064, -0.12, 0.012, 0.014, 0.012, [0.2, 1.0, 0.6, 1], {
        emissive: [0.2, 1.0, 0.5],
        unlit: true,
      });
    }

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
    this._clearStaticBatches();
    gl.deleteProgram(this.skyProg);
    gl.deleteProgram(this.shadowProg);
    gl.deleteProgram(this.shadowInstProg);
    gl.deleteProgram(this.litProg);
    gl.deleteProgram(this.litInstProg);
    if (this.shadowTex) gl.deleteTexture(this.shadowTex);
    if (this.shadowFBO) gl.deleteFramebuffer(this.shadowFBO);
  }
}
