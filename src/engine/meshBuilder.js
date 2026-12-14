/**
 * Procedural 3D geometry builders returning { positions, normals, uvs, indices }
 * with verified outward CCW triangle winding.
 */

export function createUnitBox() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const faces = [
    // +Z
    {
      n: [0, 0, 1],
      v: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]],
    },
    // -Z
    {
      n: [0, 0, -1],
      v: [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]],
    },
    // +X
    {
      n: [1, 0, 0],
      v: [[0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5]],
    },
    // -X
    {
      n: [-1, 0, 0],
      v: [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]],
    },
    // +Y
    {
      n: [0, 1, 0],
      v: [[-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]],
    },
    // -Y
    {
      n: [0, -1, 0],
      v: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]],
    },
  ];

  const faceUVs = [[0, 0], [1, 0], [1, 1], [0, 1]];

  faces.forEach((face, fIdx) => {
    const base = fIdx * 4;
    for (let i = 0; i < 4; i++) {
      positions.push(...face.v[i]);
      normals.push(...face.n);
      uvs.push(...faceUVs[i]);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

/**
 * Cylinder centered at origin, height 1 along Y [-0.5, 0.5], radius 0.5
 */
export function createCylinder(segments = 12) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  // Side vertices
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const angle = u * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const x = cos * 0.5;
    const z = sin * 0.5;

    // Bottom ring
    positions.push(x, -0.5, z);
    normals.push(cos, 0, sin);
    uvs.push(u, 0);

    // Top ring
    positions.push(x, 0.5, z);
    normals.push(cos, 0, sin);
    uvs.push(u, 1);
  }

  for (let i = 0; i < segments; i++) {
    const b0 = i * 2;
    const t0 = b0 + 1;
    const b1 = b0 + 2;
    const t1 = b0 + 3;
    // Outward normal: (b0->t0) is +Y, (b0->b1) is (-sin, 0, cos) wait: angle increases +X -> +Z so tangent is (-sin, 0, cos).
    // (0,1,0) x (-sin,0,cos) = (cos, 0, sin) -> outward!
    // Wait: (b1-b0) x (t0-b0) = (-sin,0,cos) x (0,1,0) = (-cos, 0, -sin) INWARD!
    // So CCW outward is (b0, t0, t1) and (b0, t1, b1)!
    indices.push(b0, t0, t1, b0, t1, b1);
  }

  // Top cap (+Y)
  const topCenterIdx = positions.length / 3;
  positions.push(0, 0.5, 0);
  normals.push(0, 1, 0);
  uvs.push(0.5, 0.5);
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    positions.push(cos * 0.5, 0.5, sin * 0.5);
    normals.push(0, 1, 0);
    uvs.push(0.5 + cos * 0.5, 0.5 + sin * 0.5);
  }
  for (let i = 0; i < segments; i++) {
    // From above (+Y), angle goes +X toward +Z which is CLOCKWISE from +Y looking down,
    // so CCW from +Y looking down is (center, i+1, i).
    indices.push(topCenterIdx, topCenterIdx + 1 + i + 1, topCenterIdx + 1 + i);
  }

  // Bottom cap (-Y)
  const botCenterIdx = positions.length / 3;
  positions.push(0, -0.5, 0);
  normals.push(0, -1, 0);
  uvs.push(0.5, 0.5);
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    positions.push(cos * 0.5, -0.5, sin * 0.5);
    normals.push(0, -1, 0);
    uvs.push(0.5 + cos * 0.5, 0.5 + sin * 0.5);
  }
  for (let i = 0; i < segments; i++) {
    indices.push(botCenterIdx, botCenterIdx + 1 + i, botCenterIdx + 1 + i + 1);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

/**
 * Sphere radius 0.5 centered at origin
 */
export function createSphere(latBands = 12, lonBands = 16) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let lat = 0; lat <= latBands; lat++) {
    const theta = (lat * Math.PI) / latBands;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let lon = 0; lon <= lonBands; lon++) {
      const phi = (lon * 2 * Math.PI) / lonBands;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const nx = cosP * sinT;
      const ny = cosT;
      const nz = sinP * sinT;

      positions.push(nx * 0.5, ny * 0.5, nz * 0.5);
      normals.push(nx, ny, nz);
      uvs.push(lon / lonBands, lat / latBands);
    }
  }

  for (let lat = 0; lat < latBands; lat++) {
    for (let lon = 0; lon < lonBands; lon++) {
      const first = lat * (lonBands + 1) + lon;
      const second = first + lonBands + 1;
      if (lat !== 0) {
        indices.push(first, first + 1, second);
      }
      if (lat !== latBands - 1) {
        indices.push(second, first + 1, second + 1);
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

/**
 * Helper to push a triangle with outward winding verified against expected normal or center point.
 */
function addTriangleOutward(positions, normals, uvs, indices, a, b, c, centroid) {
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let nx = e1[1] * e2[2] - e1[2] * e2[1];
  let ny = e1[2] * e2[0] - e1[0] * e2[2];
  let nz = e1[0] * e2[1] - e1[1] * e2[0];
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len; ny /= len; nz /= len;

  const mid = [(a[0] + b[0] + c[0]) / 3 - centroid[0], (a[1] + b[1] + c[1]) / 3 - centroid[1], (a[2] + b[2] + c[2]) / 3 - centroid[2]];
  let v0 = a, v1 = b, v2 = c;
  if (nx * mid[0] + ny * mid[1] + nz * mid[2] < 0) {
    v1 = c;
    v2 = b;
    nx = -nx; ny = -ny; nz = -nz;
  }

  const base = positions.length / 3;
  positions.push(...v0, ...v1, ...v2);
  normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  uvs.push(0, 0, 1, 0, 0.5, 1);
  indices.push(base, base + 1, base + 2);
}

/**
 * Builds both renderable mesh data and exact world triangles for a sloped solid ramp prism.
 * Ramp spec: { xMin, xMax, zMin, zMax, yLow, yHigh, axis: 'x'|'z', dir: 1|-1 }
 */
export function buildRampGeometry(ramp) {
  const { xMin, xMax, zMin, zMax, yLow, yHigh, axis, dir } = ramp;

  // 6 vertices of triangular wedge prism:
  // Low edge has 2 bottom verts (at yLow), High edge has 2 bottom verts (yLow) and 2 top verts (yHigh).
  let lowA, lowB, highBotA, highBotB, highTopA, highTopB;

  if (axis === 'z') {
    const zLow = dir > 0 ? zMin : zMax;
    const zHigh = dir > 0 ? zMax : zMin;
    lowA = [xMin, yLow, zLow];
    lowB = [xMax, yLow, zLow];
    highBotA = [xMin, yLow, zHigh];
    highBotB = [xMax, yLow, zHigh];
    highTopA = [xMin, yHigh, zHigh];
    highTopB = [xMax, yHigh, zHigh];
  } else {
    const xLow = dir > 0 ? xMin : xMax;
    const xHigh = dir > 0 ? xMax : xMin;
    lowA = [xLow, yLow, zMin];
    lowB = [xLow, yLow, zMax];
    highBotA = [xHigh, yLow, zMin];
    highBotB = [xHigh, yLow, zMax];
    highTopA = [xHigh, yHigh, zMin];
    highTopB = [xHigh, yHigh, zMax];
  }

  const centroid = [
    (xMin + xMax) * 0.5,
    yLow + (yHigh - yLow) * 0.35,
    (zMin + zMax) * 0.5,
  ];

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const tris = [
    // Slope surface
    [lowA, lowB, highTopB],
    [lowA, highTopB, highTopA],
    // Back vertical face
    [highBotA, highBotB, highTopB],
    [highBotA, highTopB, highTopA],
    // Bottom face
    [lowA, highBotA, highBotB],
    [lowA, highBotB, lowB],
    // Side A
    [lowA, highBotA, highTopA],
    // Side B
    [lowB, highBotB, highTopB],
  ];

  for (const [a, b, c] of tris) {
    addTriangleOutward(positions, normals, uvs, indices, a, b, c, centroid);
  }

  const triangles = [];
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3;
    const i1 = indices[i + 1] * 3;
    const i2 = indices[i + 2] * 3;
    triangles.push([
      [positions[i0], positions[i0 + 1], positions[i0 + 2]],
      [positions[i1], positions[i1 + 1], positions[i1 + 2]],
      [positions[i2], positions[i2 + 1], positions[i2 + 2]],
    ]);
  }

  return {
    mesh: {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      uvs: new Float32Array(uvs),
      indices: new Uint16Array(indices),
    },
    triangles,
  };
}
