/**
 * IRON YARD (72x72m Industrial Foundry) - Dense, fast-paced 3-lane Deadshot.io-style arena.
 * Zones:
 *  - Left Lane (x < -13): Red/Orange Cargo (2 angled walk-through containers, pallets, parkour, balcony)
 *  - Mid Hub (x: -13..13): Open-sided steel warehouse, overhead trusses & strips, 2-tier Control Deck
 *  - Right Lane (x > 13): Blue/Cyan Loading Bay (office peek windows, underpass tunnel, silos, jump pad)
 */
export function buildIronYardMap(h) {
  const {
    makeBox,
    makeRotatedBox,
    makeCyl,
    addPerimeter,
    addBuilding,
    addOrientedContainer,
    addDrumCluster,
    addJerseyBarrier,
    addLampPost,
    finalizeMap,
  } = h;

  const half = 36;
  const blocks = [];

  // Industrial compound floor + 8.6m perimeter compound walls + orange accent strip
  addPerimeter(
    blocks,
    half,
    8.6,
    'floor',
    [0.45, 0.48, 0.52, 1],
    [0.27, 0.30, 0.35, 1],
    [0.15, 0.18, 0.22, 1],
    [0.96, 0.44, 0.12, 1]
  );

  // Palette constants
  const cSteel = [0.46, 0.51, 0.58, 1];
  const cDarkSteel = [0.20, 0.23, 0.28, 1];
  const cBeam = [0.28, 0.32, 0.38, 1];
  const cCargoRed = [0.84, 0.25, 0.17, 1];
  const cCargoOrange = [0.92, 0.46, 0.14, 1];
  const cCyanBay = [0.14, 0.60, 0.86, 1];
  const cDeepBlue = [0.18, 0.34, 0.52, 1];
  const cPallet = [0.74, 0.54, 0.32, 1];
  const cCrate = [0.80, 0.63, 0.40, 1];

  // --------------------------------------------------------------------------
  // 0. INDUSTRIAL COMPOUND PERIMETER DETAILS & SKYLINE HORIZON SILHOUETTES
  // --------------------------------------------------------------------------
  // Corrugated steel roof eaves overhanging upper perimeter so walls read as a factory compound
  blocks.push(makeBox(-half, half, 7.6, 8.6, -half, -half + 1.15, 'metal', cDarkSteel, { collider: false, castShadow: false }));
  blocks.push(makeBox(-half, half, 7.6, 8.6, half - 1.15, half, 'metal', cDarkSteel, { collider: false, castShadow: false }));
  blocks.push(makeBox(-half, -half + 1.15, 7.6, 8.6, -half + 1.15, half - 1.15, 'metal', cDarkSteel, { collider: false, castShadow: false }));
  blocks.push(makeBox(half - 1.15, half, 7.6, 8.6, -half + 1.15, half - 1.15, 'metal', cDarkSteel, { collider: false, castShadow: false }));

  // External factory silhouette skyline outside playable bounds (skyline: true, zero shadow cost)
  for (let i = -36; i <= 36; i += 14) {
    const hVar = 13 + ((Math.abs(i) * 7) % 10);
    blocks.push(makeBox(i - 5.5, i + 5.5, 0, hVar, -54, -40, 'metal', [0.24, 0.27, 0.32, 1], { collider: false, skyline: true, castShadow: false }));
    blocks.push(makeBox(i - 5.5, i + 5.5, 0, hVar, 40, 54, 'metal', [0.24, 0.27, 0.32, 1], { collider: false, skyline: true, castShadow: false }));
    blocks.push(makeBox(-54, -40, 0, hVar + 2, i - 5.5, i + 5.5, 'brick', [0.46, 0.24, 0.19, 1], { collider: false, skyline: true, castShadow: false }));
    blocks.push(makeBox(40, 54, 0, hVar + 2, i - 5.5, i + 5.5, 'metal', [0.22, 0.34, 0.44, 1], { collider: false, skyline: true, castShadow: false }));
  }
  // Towering refinery chimneys with hazard light collars beyond perimeter corners
  for (const [sx, sz, hStack] of [[-44, -26, 26], [-44, 24, 24], [44, -22, 28], [44, 26, 25], [-20, -45, 23], [22, 45, 24]]) {
    blocks.push(makeCyl(sx, sz, 2.0, 0, hStack, 'metal', [0.26, 0.29, 0.34, 1], { collider: false, skyline: true, castShadow: false }));
    blocks.push(makeCyl(sx, sz, 2.15, hStack - 2.2, hStack - 1.2, 'solid', [1.0, 0.45, 0.12, 1], { emissive: [1.0, 0.45, 0.12], collider: false, skyline: true, castShadow: false }));
  }

  // Color-coded zone lane floor stripes (y = 0..0.03 polygon-offset decals, zero z-fighting)
  blocks.push(makeBox(-25.6, -24.8, 0, 0.03, -32, 32, 'solid', cCargoOrange, { collider: false, castShadow: false }));
  blocks.push(makeBox(-21.2, -20.5, 0, 0.03, -32, 32, 'solid', cCargoRed, { collider: false, castShadow: false }));
  blocks.push(makeBox(20.5, 21.2, 0, 0.03, -32, 32, 'solid', cCyanBay, { collider: false, castShadow: false }));
  blocks.push(makeBox(24.8, 25.6, 0, 0.03, -32, 32, 'solid', cDeepBlue, { collider: false, castShadow: false }));
  blocks.push(makeBox(-11.2, 11.2, 0, 0.03, -11.4, -10.8, 'hazard', [1, 1, 1, 1], { collider: false, castShadow: false }));
  blocks.push(makeBox(-11.2, 11.2, 0, 0.03, 10.8, 11.4, 'hazard', [1, 1, 1, 1], { collider: false, castShadow: false }));

  // --------------------------------------------------------------------------
  // 1. MID HUB (x: -13..13, z: -14.5..14.5) - Open-Sided Steel Warehouse & Control Deck
  // --------------------------------------------------------------------------
  // Central Elevated Control Deck (y = 3.2m) - open underneath on all 4 sides!
  blocks.push(makeBox(-6.5, 6.5, 2.85, 3.2, -6.5, 6.5, 'metal', cSteel, { spec: 0.34, castShadow: false }));
  // Slim deck support columns (leave 10m passages wide open underneath)
  for (const [px, pz] of [[-5.9, -5.9], [5.9, -5.9], [-5.9, 5.9], [5.9, 5.9]]) {
    blocks.push(makeBox(px - 0.42, px + 0.42, 0, 2.85, pz - 0.42, pz + 0.42, 'metal', cDarkSteel));
  }
  // Under-mid staggered core cover (turbine junction housing + hazard bumper)
  blocks.push(makeBox(-1.35, 1.35, 0, 1.48, -1.35, 1.35, 'metal', cDarkSteel));
  blocks.push(makeBox(-1.42, 1.42, 1.25, 1.45, -1.42, 1.42, 'hazard', [1, 1, 1, 1], { collider: false, castShadow: false }));

  // Upper Control Deck cover (waist-high telemetry console + staggered N/S cover rims)
  blocks.push(makeBox(-1.25, 1.25, 3.2, 4.22, -0.95, 0.95, 'metal', cDarkSteel, { castShadow: false }));
  blocks.push(makeBox(-1.28, 1.28, 3.92, 4.10, -0.98, 0.98, 'solid', [0.16, 0.78, 0.96, 1], { emissive: [0.12, 0.65, 0.85], collider: false, castShadow: false }));
  // Parapet cover walls flanking N & S ramp entrances (center x = -2.6..2.6 completely open!)
  for (const sx of [-4.4, 4.4]) {
    blocks.push(makeBox(sx - 1.5, sx + 1.5, 3.2, 4.15, -6.45, -6.05, 'metal', cBeam, { castShadow: false }));
    blocks.push(makeBox(sx - 1.5, sx + 1.5, 3.2, 4.15, 6.05, 6.45, 'metal', cBeam, { castShadow: false }));
  }

  // Open-Sided Steel Warehouse Frame: Corner/Side I-Beams + Overhead Trusses + Hanging Light Strips
  for (const [bx, bz] of [
    [-10.6, -10.6], [10.6, -10.6], [-10.6, 10.6], [10.6, 10.6],
    [-10.6, -4.4], [10.6, -4.4], [-10.6, 4.4], [10.6, 4.4],
  ]) {
    blocks.push(makeBox(bx - 0.5, bx + 0.5, 0, 6.4, bz - 0.5, bz + 0.5, 'metal', cBeam));
  }
  // Overhead steel girders & roof cross-trusses (collider: false above combat envelope y >= 5.9)
  blocks.push(makeBox(-11.2, -10.0, 5.95, 6.55, -11.4, 11.4, 'metal', cDarkSteel, { collider: false, castShadow: false }));
  blocks.push(makeBox(10.0, 11.2, 5.95, 6.55, -11.4, 11.4, 'metal', cDarkSteel, { collider: false, castShadow: false }));
  for (const tz of [-10.6, -4.4, 0, 4.4, 10.6]) {
    blocks.push(makeBox(-11.0, 11.0, 6.0, 6.5, tz - 0.35, tz + 0.35, 'metal', cDarkSteel, { collider: false, castShadow: false }));
  }
  // Overhead roof vents & industrial ducting
  blocks.push(makeBox(-7.5, -5.5, 6.5, 7.25, -9.0, 9.0, 'metal', [0.34, 0.38, 0.44, 1], { collider: false, castShadow: false }));
  blocks.push(makeBox(5.5, 7.5, 6.5, 7.25, -9.0, 9.0, 'metal', [0.34, 0.38, 0.44, 1], { collider: false, castShadow: false }));
  // Hanging Light Strips suspended underneath trusses (y = 5.45..5.65m)
  for (const lz of [-6.8, 0, 6.8]) {
    blocks.push(makeBox(-5.2, 5.2, 5.55, 5.72, lz - 0.28, lz + 0.28, 'metal', cDarkSteel, { collider: false, castShadow: false }));
    blocks.push(makeBox(-5.0, 5.0, 5.45, 5.58, lz - 0.18, lz + 0.18, 'solid', [1.0, 0.90, 0.65, 1], { emissive: [1.0, 0.85, 0.55], collider: false, castShadow: false }));
    for (const rx of [-3.8, 3.8]) {
      blocks.push(makeCyl(rx, lz, 0.06, 5.65, 6.05, 'metal', cDarkSteel, { collider: false, castShadow: false }));
    }
  }

  // East & West Metal Catwalk Connectors (y = 3.2m) linking Mid Control Deck directly to both Side Lanes!
  blocks.push(makeBox(-16.2, -6.3, 2.85, 3.2, -2.15, 2.15, 'metal', cSteel, { spec: 0.32, castShadow: false }));
  blocks.push(makeBox(6.3, 16.2, 2.85, 3.2, -2.15, 2.15, 'metal', cSteel, { spec: 0.32, castShadow: false }));
  // Color-coded catwalk trim rails on outer catwalk bridges (left = orange, right = cyan)
  blocks.push(makeBox(-16.0, -6.5, 3.2, 3.42, -2.18, -1.96, 'solid', cCargoOrange, { collider: false, castShadow: false }));
  blocks.push(makeBox(-16.0, -6.5, 3.2, 3.42, 1.96, 2.18, 'solid', cCargoOrange, { collider: false, castShadow: false }));
  blocks.push(makeBox(6.5, 16.0, 3.2, 3.42, -2.18, -1.96, 'solid', cCyanBay, { collider: false, castShadow: false }));
  blocks.push(makeBox(6.5, 16.0, 3.2, 3.42, 1.96, 2.18, 'solid', cCyanBay, { collider: false, castShadow: false }));

  // --------------------------------------------------------------------------
  // 2. LEFT LANE (x: -35..-13) - RED / ORANGE CARGO ZONE
  // --------------------------------------------------------------------------
  // Left Cargo Upper Balcony (y = 3.2m, x: -22.2..-16.0, z: -5.8..5.8)
  blocks.push(makeBox(-22.2, -16.0, 2.85, 3.2, -5.8, 5.8, 'metal', cSteel, { spec: 0.32, castShadow: false }));
  blocks.push(makeBox(-22.2, -21.95, 3.2, 3.45, -5.6, 5.6, 'solid', cCargoRed, { collider: false, castShadow: false }));
  for (const [px, pz] of [[-21.7, -5.2], [-16.5, -5.2], [-21.7, 5.2], [-16.5, 5.2]]) {
    blocks.push(makeBox(px - 0.38, px + 0.38, 0, 2.85, pz - 0.38, pz + 0.38, 'metal', cDarkSteel));
  }

  // 2 ANGLED HOLLOW WALK-THROUGH SHIPPING CONTAINERS (exact rotY OBB visual + collision + radar!)
  addOrientedContainer(blocks, -27.2, -16.5, 0.40, cCargoRed, { len: 7.4, w: 3.1, h: 2.85, interiorCrate: true });
  addOrientedContainer(blocks, -27.2, 16.5, -0.40, cCargoOrange, { len: 7.4, w: 3.1, h: 2.85, interiorCrate: true });

  // Outer West solid double cargo stack (breaks long perimeter lane at z = 0)
  blocks.push(makeBox(-35.2, -31.8, 0, 2.85, -3.5, 3.5, 'container', cCargoOrange, { texScale: 0.42 }));
  blocks.push(makeBox(-35.2, -32.2, 2.85, 5.2, -2.5, 2.5, 'container', cCargoRed, { texScale: 0.42 }));

  // Skill Jump #1: Staggered Stacked Cargo Crates climbing straight onto SW Balcony edge (y = 0 -> 1.15 -> 2.28 -> 3.2)
  blocks.push(makeBox(-21.5, -19.2, 0, 1.15, 8.6, 10.9, 'crate', cCrate, { texScale: 0.72 }));
  blocks.push(makeBox(-19.2, -16.8, 0, 2.28, 6.2, 8.6, 'crate', cCrate, { texScale: 0.72 }));
  // Stacked wooden pallet piles & staggered cover along Left Lane + hazard curbs
  blocks.push(makeBox(-32.2, -29.8, 0, 1.25, -8.8, -6.4, 'wood', cPallet));
  blocks.push(makeBox(-32.2, -29.8, 0, 1.25, 6.4, 8.8, 'wood', cPallet));
  blocks.push(makeBox(-25.8, -23.6, 0, 1.38, -1.2, 1.2, 'crate', cCrate));
  blocks.push(makeBox(-26.0, -23.4, 0, 0.42, -1.4, 1.4, 'hazard', [1, 1, 1, 1], { collider: false, castShadow: false }));
  // Front-left angled sightline breakers near North/South Cargo entry
  blocks.push(makeRotatedBox(-17.8, -23.2, 4.2, 1.45, 1.6, 0, -0.35, 'crate', cCrate));
  blocks.push(makeRotatedBox(-17.8, 23.2, 4.2, 1.45, 1.6, 0, 0.35, 'crate', cCrate));

  // --------------------------------------------------------------------------
  // 3. RIGHT LANE (x: 13..35) - BLUE / CYAN LOADING BAY
  // --------------------------------------------------------------------------
  // Side Control Office Building with N/S doors & E/W waist-high peek windows!
  addBuilding(blocks, 26.0, 34.4, -5.0, 5.0, {
    height: 3.6,
    wallTex: 'wall',
    wallColor: [0.56, 0.60, 0.66, 1],
    trimColor: cCyanBay,
    roofColor: cDeepBlue,
    doors: ['n', 's'],
    windows: ['w', 'e'],
    interiorCrate: true,
  });

  // Elevated East Gantry Balcony (y = 3.2m, x: 16.0..21.5, z: -5.8..5.8)
  blocks.push(makeBox(16.0, 21.5, 2.85, 3.2, -5.8, 5.8, 'metal', cSteel, { spec: 0.32, castShadow: false }));
  blocks.push(makeBox(21.25, 21.5, 3.2, 3.45, -5.6, 5.6, 'solid', cCyanBay, { collider: false, castShadow: false }));
  for (const [px, pz] of [[16.5, -5.2], [21.0, -5.2], [16.5, 5.2], [21.0, 5.2]]) {
    blocks.push(makeBox(px - 0.38, px + 0.38, 0, 2.85, pz - 0.38, pz + 0.38, 'metal', cDarkSteel));
  }

  // Cyan Underpass Flank Tunnel & Elevated Overpass Deck (x: 26.0..34.4, z: -20.5..-10.5, headroom = 2.85m!)
  blocks.push(makeBox(25.2, 26.0, 0, 2.85, -20.5, -10.5, 'wall', [0.36, 0.40, 0.46, 1]));
  blocks.push(makeBox(34.4, 36.0, 0, 2.85, -20.5, -10.5, 'wall', [0.36, 0.40, 0.46, 1]));
  // Overpass upper bridge slab (y = 2.85..3.20) + connector tongue joining East Gantry at x: 21.3..25.6
  blocks.push(makeBox(25.0, 35.8, 2.85, 3.2, -20.5, -10.5, 'metal', cSteel, { spec: 0.30, castShadow: false }));
  blocks.push(makeBox(21.2, 25.4, 2.85, 3.2, -10.6, -3.2, 'metal', cSteel, { spec: 0.30, castShadow: false }));
  // Glowing cyan guide strips inside underpass walls
  blocks.push(makeBox(26.0, 26.12, 2.3, 2.52, -20.0, -11.0, 'solid', cCyanBay, { emissive: [0.14, 0.72, 0.96], collider: false, castShadow: false }));
  blocks.push(makeBox(34.28, 34.4, 2.3, 2.52, -20.0, -11.0, 'solid', cCyanBay, { emissive: [0.14, 0.72, 0.96], collider: false, castShadow: false }));

  // Industrial Blue/Cyan Refinery Silos & Elevated Overhead Coolant Pipes
  blocks.push(makeCyl(29.5, 19.5, 1.85, 0, 6.2, 'metal', cDeepBlue, { spec: 0.42 }));
  blocks.push(makeCyl(29.5, 19.5, 1.96, 2.2, 2.7, 'solid', cCyanBay, { collider: false, castShadow: false }));
  blocks.push(makeCyl(29.5, -25.0, 1.45, 0, 5.6, 'metal', cDeepBlue, { spec: 0.42 }));
  blocks.push(makeCyl(29.5, -25.0, 1.56, 2.2, 2.65, 'solid', cCyanBay, { collider: false, castShadow: false }));
  // Overhead industrial pipes running across Right Bay (collider: false above head height y = 4.35..4.95)
  blocks.push(makeBox(21.5, 35.8, 4.4, 4.95, 19.0, 20.0, 'metal', cCyanBay, { collider: false, castShadow: false }));
  blocks.push(makeBox(21.5, 35.8, 4.4, 4.95, -25.4, -24.6, 'metal', cCyanBay, { collider: false, castShadow: false }));
  blocks.push(makeBox(35.1, 35.9, 1.6, 4.8, -10.5, 22.0, 'metal', cBeam, { collider: false, castShadow: false }));

  // Concrete Jersey Barriers & Staggered Cover across Right Bay & Mid Cut-throughs
  addJerseyBarrier(blocks, 20.5, 22.0, 'x', 4.4);
  addJerseyBarrier(blocks, 20.5, -22.5, 'x', 4.4);
  addJerseyBarrier(blocks, 13.5, 18.5, 'z', 4.0);
  addJerseyBarrier(blocks, 13.5, -18.5, 'z', 4.0);
  addJerseyBarrier(blocks, -13.5, 18.5, 'z', 4.0);
  addJerseyBarrier(blocks, -13.5, -18.5, 'z', 4.0);
  addJerseyBarrier(blocks, 24.0, 12.2, 'x', 3.6);

  // North & South Spawn Approach Staggered Cover (breaks direct spawn-to-spawn sniping!)
  addJerseyBarrier(blocks, 0, -21.0, 'x', 5.2);
  addJerseyBarrier(blocks, 0, 21.0, 'x', 5.2);
  blocks.push(makeBox(-6.8, -4.6, 0, 1.45, -25.8, -23.6, 'crate', cCrate));
  blocks.push(makeBox(4.6, 6.8, 0, 1.45, -25.8, -23.6, 'crate', cCrate));
  blocks.push(makeBox(-6.8, -4.6, 0, 1.45, 23.6, 25.8, 'crate', cCrate));
  blocks.push(makeBox(4.6, 6.8, 0, 1.45, 23.6, 25.8, 'crate', cCrate));

  addDrumCluster(blocks, -13.0, -7.5, cCargoRed, cCargoOrange);
  addDrumCluster(blocks, 13.0, 7.5, cCyanBay, cDeepBlue);
  addDrumCluster(blocks, -32.2, -16.5, cCargoOrange, cCargoRed);
  addDrumCluster(blocks, 32.5, 12.5, cCyanBay, cDeepBlue);

  // Caution bollards + industrial floodlights
  for (const [bx, bz] of [[-12.2, -26.5], [12.2, -26.5], [-12.2, 26.5], [12.2, 26.5]]) {
    blocks.push(makeCyl(bx, bz, 0.24, 0, 1.05, 'hazard', [1, 1, 1, 1], { collider: true, castShadow: false }));
  }
  addLampPost(blocks, -15.5, -16.0, [1.0, 0.72, 0.36]);
  addLampPost(blocks, 15.5, 16.0, [0.45, 0.88, 1.0]);
  addLampPost(blocks, -15.5, 16.0, [1.0, 0.72, 0.36]);
  addLampPost(blocks, 15.5, -16.0, [0.45, 0.88, 1.0]);

  // --------------------------------------------------------------------------
  // 4. SMOOTH SLIDE-FRIENDLY RAMPS (No steep jagged steps!)
  // --------------------------------------------------------------------------
  const rampDefs = [
    // Mid North & South Steel Ramps (0 -> 3.2m onto Central Control Deck)
    { xMin: -2.4, xMax: 2.4, zMin: -14.6, zMax: -6.2, yLow: 0, yHigh: 3.2, axis: 'z', dir: 1, tex: 'metal', color: cSteel },
    { xMin: -2.4, xMax: 2.4, zMin: 6.2, zMax: 14.6, yLow: 0, yHigh: 3.2, axis: 'z', dir: -1, tex: 'metal', color: cSteel },
    // North-West Cargo Ramp (0 -> 3.2m onto Left Cargo Balcony)
    { xMin: -21.8, xMax: -16.6, zMin: -14.4, zMax: -5.6, yLow: 0, yHigh: 3.2, axis: 'z', dir: 1, tex: 'metal', color: cSteel },
    // South-East Loading Ramp (0 -> 3.2m onto East Gantry)
    { xMin: 16.2, xMax: 21.4, zMin: 5.6, zMax: 14.4, yLow: 0, yHigh: 3.2, axis: 'z', dir: -1, tex: 'metal', color: cSteel },
  ];

  // --------------------------------------------------------------------------
  // 5. 12 WELL-COVERED SPAWNS (6 Blue South, 6 Red North, >=4m clear sightlines)
  // --------------------------------------------------------------------------
  const spawns = [
    // Blue Team (South Compound Base facing North across 3 lanes)
    { x: 0, y: 0, z: 31.5, yaw: 0, team: 'blue' },
    { x: -24.0, y: 0, z: 31.5, yaw: 0, team: 'blue' },
    { x: 24.0, y: 0, z: 31.5, yaw: 0, team: 'blue' },
    { x: -12.5, y: 0, z: 29.0, yaw: 0, team: 'blue' },
    { x: 12.5, y: 0, z: 29.0, yaw: 0, team: 'blue' },
    { x: -32.5, y: 0, z: 24.5, yaw: 0.35, team: 'blue' },
    // Red Team (North Compound Base facing South across 3 lanes)
    { x: 0, y: 0, z: -31.5, yaw: Math.PI, team: 'red' },
    { x: -24.0, y: 0, z: -31.5, yaw: Math.PI, team: 'red' },
    { x: 24.0, y: 0, z: -31.5, yaw: Math.PI, team: 'red' },
    { x: -12.5, y: 0, z: -29.0, yaw: Math.PI, team: 'red' },
    { x: 12.5, y: 0, z: -29.0, yaw: Math.PI, team: 'red' },
    { x: 32.5, y: 0, z: -24.5, yaw: Math.PI + 0.35, team: 'red' },
  ];

  // --------------------------------------------------------------------------
  // 6. CONNECTED BOT WAYPOINT GRAPH (covers all 3 lanes, hollow containers, office, underpass & catwalks)
  // --------------------------------------------------------------------------
  const nodes = [
    // Mid Ground & Cross-Connectors (0..13)
    /* 0 */ { x: 0, y: 0, z: -4.0 },
    /* 1 */ { x: 0, y: 0, z: 4.0 },
    /* 2 */ { x: -4.5, y: 0, z: 0 },
    /* 3 */ { x: 4.5, y: 0, z: 0 },
    /* 4 */ { x: -8.0, y: 0, z: -8.0 },
    /* 5 */ { x: 8.0, y: 0, z: -8.0 },
    /* 6 */ { x: -8.0, y: 0, z: 8.0 },
    /* 7 */ { x: 8.0, y: 0, z: 8.0 },
    /* 8 */ { x: 0, y: 0, z: -15.5 }, // N mid ramp bottom
    /* 9 */ { x: 0, y: 0, z: 15.5 }, // S mid ramp bottom
    /* 10 */ { x: -12.5, y: 0, z: 0 }, // Mid -> West corridor
    /* 11 */ { x: 12.5, y: 0, z: 0 }, // Mid -> East corridor
    /* 12 */ { x: -8.0, y: 0, z: -18.5 },
    /* 13 */ { x: 8.0, y: 0, z: -18.5 },

    // Upper Tier: Mid Deck, Catwalks, Balconies & Overpass (y = 3.2m) (14..23)
    /* 14 */ { x: 0, y: 3.2, z: -4.8 }, // Mid upper N
    /* 15 */ { x: 0, y: 3.2, z: 4.8 }, // Mid upper S
    /* 16 */ { x: -3.5, y: 3.2, z: 0 }, // Mid upper W
    /* 17 */ { x: 3.5, y: 3.2, z: 0 }, // Mid upper E
    /* 18 */ { x: -19.2, y: 3.2, z: 0 }, // W Cargo Balcony
    /* 19 */ { x: -19.2, y: 3.2, z: -5.0 }, // W Balcony ramp top
    /* 20 */ { x: 18.8, y: 3.2, z: 0 }, // E Loading Gantry
    /* 21 */ { x: 18.8, y: 3.2, z: 5.0 }, // E Gantry ramp top
    /* 22 */ { x: 23.6, y: 3.2, z: -7.0 }, // E Overpass Bridge
    /* 23 */ { x: 30.0, y: 3.2, z: -15.5 }, // Above Underpass

    // Left Lane — Red/Orange Cargo & Walk-Through Angled Containers (24..33)
    /* 24 */ { x: -19.2, y: 0, z: -15.5 }, // NW ramp bottom
    /* 25 */ { x: -26.75, y: 0, z: -16.68 }, // Inside Red Angled Container (beside interior crate)
    /* 26 */ { x: -28.9, y: 0, z: -21.75 }, // N end of Red Container
    /* 27 */ { x: -24.6, y: 0, z: -11.6 }, // S end of Red Container
    /* 28 */ { x: -26.75, y: 0, z: 16.68 }, // Inside Orange Angled Container (beside interior crate)
    /* 29 */ { x: -24.6, y: 0, z: 11.6 }, // N end of Orange Container
    /* 30 */ { x: -28.9, y: 0, z: 21.75 }, // S end of Orange Container
    /* 31 */ { x: -19.2, y: 0, z: 0 }, // Under W Balcony
    /* 32 */ { x: -32.8, y: 0, z: -22.0 }, // Outer NW Cargo aisle
    /* 33 */ { x: -32.8, y: 0, z: 22.0 }, // Outer SW Cargo aisle

    // Right Lane — Blue/Cyan Loading Bay, Office & Underpass (34..45)
    /* 34 */ { x: 18.8, y: 0, z: 15.5 }, // SE ramp bottom
    /* 35 */ { x: 30.2, y: 0, z: 0 }, // Inside East Office Building!
    /* 36 */ { x: 30.2, y: 0, z: -8.0 }, // Outside Office N door
    /* 37 */ { x: 30.2, y: 0, z: 8.0 }, // Outside Office S door
    /* 38 */ { x: 30.2, y: 0, z: -15.5 }, // Inside Cyan Underpass Tunnel!
    /* 39 */ { x: 30.2, y: 0, z: -22.2 }, // North mouth of Underpass
    /* 40 */ { x: 19.0, y: 0, z: -14.5 }, // Near E Jump Pad
    /* 41 */ { x: 24.0, y: 0, z: 0 }, // Alley West of Office
    /* 42 */ { x: 24.5, y: 0, z: 19.5 }, // Loading bay W of South Silo
    /* 43 */ { x: 24.5, y: 0, z: -25.0 }, // Loading bay W of North Silo

    // North & South Team Bases (44..51)
    /* 44 */ { x: 0, y: 0, z: -29.0 },
    /* 45 */ { x: -24.0, y: 0, z: -29.0 },
    /* 46 */ { x: 24.0, y: 0, z: -29.0 },
    /* 47 */ { x: 0, y: 0, z: 29.0 },
    /* 48 */ { x: -24.0, y: 0, z: 29.0 },
    /* 49 */ { x: 24.0, y: 0, z: 29.0 },
    /* 50 */ { x: -8.0, y: 0, z: 18.5 },
    /* 51 */ { x: 8.0, y: 0, z: 18.5 },
    // Additional Connector & Flank Nodes (52..58)
    /* 52 */ { x: -16.0, y: 0, z: 14.5 }, // SW Balcony -> Mid connector
    /* 53 */ { x: -12.5, y: 0, z: 29.0 }, // S Mid-Left base lane
    /* 54 */ { x: 12.5, y: 0, z: 29.0 }, // S Mid-Right base lane
    /* 55 */ { x: -12.5, y: 0, z: -29.0 }, // N Mid-Left base lane
    /* 56 */ { x: 12.5, y: 0, z: -29.0 }, // N Mid-Right base lane
    /* 57 */ { x: -28.5, y: 0, z: 5.0 }, // W Outer corridor S
    /* 58 */ { x: -28.5, y: 0, z: -5.0 }, // W Outer corridor N
  ];

  const explicitEdges = [
    // Mid Ramps (0 <-> 3.2m)
    [8, 14],
    [9, 15],
    // Side Balcony & Gantry Ramps (0 <-> 3.2m)
    [24, 19],
    [34, 21],
    // Upper Control Deck & Catwalk Circuit
    [16, 18],
    [17, 20],
    [20, 22],
    [22, 23],
    // Angled Hollow Container Walkthrough Corridors (clear axis through containers)
    [26, 25],
    [25, 27],
    [29, 28],
    [28, 30],
    // Cyan Underpass Corridor & Side Office Doors
    [39, 38],
    [38, 36],
    [36, 35],
    [35, 37],
  ];

  return finalizeMap({
    id: 'ironyard',
    name: 'IRON YARD',
    subtitle: '72m Dense Industrial 3-Lane Foundry',
    halfSize: half,
    blocks,
    rampDefs,
    jumpPads: [
      // Skill Jump #2: Kinetic Jump Pad on Right Lane launching directly onto East Gantry!
      { x: 18.8, y: 0, z: -14.2, radius: 1.4, boostVy: 11.4, boostVx: 0, boostVz: 4.0 },
    ],
    pickups: [
      { id: 'iy_sh_mid', type: 'shield', x: 0, y: 3.2, z: 3.4, amount: 50, respawn: 14 },
      { id: 'iy_hp_red', type: 'health', x: -26.75, y: 0, z: -16.68, amount: 45, respawn: 12 },
      { id: 'iy_hp_org', type: 'health', x: -26.75, y: 0, z: 16.68, amount: 45, respawn: 12 },
      { id: 'iy_sh_off', type: 'shield', x: 30.2, y: 0, z: 0, amount: 40, respawn: 14 },
      { id: 'iy_hp_und', type: 'health', x: 30.2, y: 0, z: -15.5, amount: 45, respawn: 12 },
    ],
    spawns,
    nodes,
    explicitEdges,
    maxLinkDist: 17,
    theme: {
      zenith: [0.14, 0.25, 0.42],
      midSky: [0.46, 0.56, 0.68],
      fogColor: [0.68, 0.72, 0.77],
      fogDensity: 0.0068,
      sunDir: [0.48, 0.74, 0.46],
      sunColor: [1.0, 0.93, 0.82],
    },
  });
}
