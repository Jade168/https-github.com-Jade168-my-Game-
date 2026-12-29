import * as THREE from 'three';
import { BiomePalette, BUILDINGS, BuildingDef } from './data';
import { ProceduralTextureSet } from './textures';

export interface WorldRefs {
  group: THREE.Group;
  skyMat: THREE.ShaderMaterial;
  waterMat: THREE.ShaderMaterial;
  grassMat: THREE.MeshStandardMaterial;
  crystalGroup: THREE.Group;
  crystalRings: THREE.Mesh[];
  lanternMats: THREE.MeshStandardMaterial[];
  buildingGroups: Map<string, THREE.Group>;
  windmillBlades: THREE.Object3D | null;
  observatoryDome: THREE.Object3D | null;
  droneGroups: THREE.Group[];
  particles: THREE.Points;
  particlePositions: Float32Array;
  particleSpeeds: Float32Array;
  contactShadows: THREE.Group;
  sunMesh: THREE.Vector3;
  update: (t: number, dt: number, builtIds: Set<string>, droneCount: number) => void;
  applyBiome: (biome: BiomePalette, fog: THREE.FogExp2) => void;
  dispose: () => void;
}

// Deterministic terrain heightfield shared identically by world placement, character grounding, and the mini-game.
export function groundHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  // Central sanctuary meadow is smooth and gently terraced
  const flatMask = THREE.MathUtils.smoothstep(r, 8, 28);
  const hills =
    Math.sin(x * 0.065) * Math.cos(z * 0.058) * 3.1 +
    Math.sin(x * 0.14 + z * 0.11) * 1.15 +
    Math.cos(x * 0.032 - z * 0.042) * 4.2;

  // Natural lagoon basin to the south-east (x ~ 16, z ~ 14)
  const lakeDist = Math.hypot((x - 16) * 0.92, (z - 14) * 1.08);
  const lakeDip = (1 - THREE.MathUtils.smoothstep(lakeDist, 4.5, 13.5)) * 2.75;

  // Outer amphitheater mountain ridge wrapping around the horizon so there is never an abrupt edge
  const ridgeMask = THREE.MathUtils.smoothstep(r, 34, 88);
  const ridgeNoise =
    0.72 +
    0.28 * Math.sin(Math.atan2(z, x) * 5.0 + 0.8) +
    0.16 * Math.cos(Math.atan2(z, x) * 9.0 - 1.2);
  const outerRidges = ridgeMask * ridgeMask * 26.0 * ridgeNoise;

  // Keep the main village clearing gently raised above water
  const sanctuaryMound = (1 - THREE.MathUtils.smoothstep(r, 0, 12)) * 0.45;
  return sanctuaryMound + hills * flatMask * 0.65 - lakeDip + outerRidges;
}

export const WATER_LEVEL = -0.78;

function makeSkyMaterial(biome: BiomePalette): THREE.ShaderMaterial {
  const elev = THREE.MathUtils.degToRad(biome.sunElevationDeg);
  const azim = THREE.MathUtils.degToRad(biome.sunAzimuthDeg);
  const sunDir = new THREE.Vector3(
    Math.cos(elev) * Math.cos(azim),
    Math.sin(elev),
    Math.cos(elev) * Math.sin(azim)
  ).normalize();

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color(biome.skyTop) },
      uMidColor: { value: new THREE.Color(biome.skyMid) },
      uHorizonColor: { value: new THREE.Color(biome.skyHorizon) },
      uSunColor: { value: new THREE.Color(biome.sunColor) },
      uSunDir: { value: sunDir },
      uRidgeColor: { value: new THREE.Color(biome.fog).multiplyScalar(0.76) },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uRidgeColor;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float y = clamp(d.y, -0.25, 1.0);

        // 3-stop atmospheric Rayleigh gradient
        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(-0.02, 0.28, y));
        sky = mix(sky, uTopColor, smoothstep(0.22, 0.85, y));

        // Mie forward-scattering sun halo + crisp glowing solar disc
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        sky += uSunColor * pow(sunAmt, 6.0) * 0.32;
        sky += uSunColor * pow(sunAmt, 42.0) * 0.55;
        float disc = smoothstep(0.9965, 0.9986, sunAmt);
        sky = mix(sky, vec3(1.0, 0.98, 0.92), disc * 0.95);

        // Layered drifting painted clouds above the horizon
        if (y > 0.02) {
          vec2 cuv = d.xz / (y + 0.19) * 1.45;
          cuv.x += uTime * 0.012;
          float n1 = fbm(cuv * 1.1);
          float n2 = fbm(cuv * 2.1 + vec2(4.2, -1.7) - uTime * 0.008);
          float cloud = smoothstep(0.49, 0.78, n1 * 0.7 + n2 * 0.35);
          float horizonFade = smoothstep(0.02, 0.18, y) * (1.0 - smoothstep(0.68, 0.96, y) * 0.35);
          vec3 cloudShadow = mix(uMidColor, uHorizonColor, 0.45) * 0.9;
          vec3 cloudLit = mix(vec3(1.0, 0.97, 0.93), uSunColor, 0.35 + pow(sunAmt, 3.0) * 0.45);
          float rim = smoothstep(0.35, 0.85, n2);
          vec3 cloudCol = mix(cloudShadow, cloudLit, 0.45 + rim * 0.55);
          sky = mix(sky, cloudCol, cloud * horizonFade * 0.72);
        }

        // Far painterly mountain silhouette ring for grounded depth
        float az = atan(d.z, d.x);
        float ridge = 0.032 + 0.042 * abs(sin(az * 4.0 + 0.9)) + 0.024 * abs(sin(az * 9.0 + 2.1));
        float mtn = smoothstep(ridge, ridge - 0.01, y) * smoothstep(-0.08, 0.0, y);
        vec3 mtnCol = mix(uRidgeColor, uSunColor * 0.85, pow(sunAmt, 4.0) * 0.25);
        sky = mix(sky, mtnCol, mtn * 0.62);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

function makeWaterMaterial(biome: BiomePalette): THREE.ShaderMaterial {
  const elev = THREE.MathUtils.degToRad(biome.sunElevationDeg);
  const azim = THREE.MathUtils.degToRad(biome.sunAzimuthDeg);
  const sunDir = new THREE.Vector3(
    Math.cos(elev) * Math.cos(azim),
    Math.sin(elev),
    Math.cos(elev) * Math.sin(azim)
  ).normalize();

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWaterColor: { value: new THREE.Color(biome.waterColor) },
      uDeepColor: { value: new THREE.Color(biome.waterColor).multiplyScalar(0.5) },
      uFoamColor: { value: new THREE.Color(biome.waterFoam) },
      uSkyColor: { value: new THREE.Color(biome.skyMid) },
      uSunColor: { value: new THREE.Color(biome.sunColor) },
      uSunDir: { value: sunDir },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin(p.x * 0.9 + uTime * 1.6) * 0.045 + cos(p.y * 1.15 - uTime * 1.35) * 0.04;
        p.z += w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uWaterColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vec2 wp = vWorldPos.xz;
        float waveA = sin(wp.x * 1.35 + uTime * 1.8) * cos(wp.y * 1.1 - uTime * 1.3);
        float waveB = sin(wp.x * 2.6 - wp.y * 1.9 + uTime * 2.4);
        vec3 n = normalize(vec3(waveA * 0.11 + waveB * 0.05, 1.0, waveB * 0.09));
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.2);

        // Edge foam around lagoon rim
        float dist = length(vUv - 0.5) * 2.0;
        float foam = smoothstep(0.68, 0.93, dist + waveA * 0.06);

        vec3 base = mix(uWaterColor, uDeepColor, 1.0 - smoothstep(0.0, 0.78, dist));
        vec3 col = mix(base, uSkyColor, fresnel * 0.58);

        // Specular sun sparkle path
        vec3 halfV = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(n, halfV), 0.0), 64.0);
        col += uSunColor * spec * 1.35;

        col = mix(col, uFoamColor, foam * 0.55);
        float alpha = 0.88 * (1.0 - smoothstep(0.92, 1.0, dist));
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

function buildTerrainMesh(biome: BiomePalette, textures: ProceduralTextureSet): {
  mesh: THREE.Mesh;
  recolor: (b: BiomePalette) => void;
} {
  const size = 210;
  const segs = 96;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const cPrimary = new THREE.Color();
  const cSecondary = new THREE.Color();
  const cPath = new THREE.Color();
  const cCliff = new THREE.Color();
  const cTemp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, groundHeightAt(x, z));
  }
  geo.computeVertexNormals();

  const normals = geo.attributes.normal as THREE.BufferAttribute;

  const recolor = (b: BiomePalette) => {
    cPrimary.set(b.groundPrimary);
    cSecondary.set(b.groundSecondary);
    cPath.set(b.groundPath);
    cCliff.set(b.cliffColor);

    const colAttr = geo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ny = normals.getY(i);

      // Gentle mottled meadow blending
      const mottle = 0.5 + 0.5 * Math.sin(x * 0.14) * Math.cos(z * 0.13);
      cTemp.copy(cPrimary).lerp(cSecondary, mottle * 0.72);

      // Winding sunlit path from south archway (0,15) to sanctuary (0,0) and branching toward cottage/windmill
      const pathMainDist = Math.abs(x - Math.sin(z * 0.28) * 1.15);
      const onMainPath = z > -2 && z < 16 ? 1 - THREE.MathUtils.smoothstep(pathMainDist, 1.0, 2.35) : 0;
      const plazaDist = Math.hypot(x, z);
      const onPlaza = 1 - THREE.MathUtils.smoothstep(plazaDist, 3.6, 5.8);
      const pathMask = Math.max(onMainPath, onPlaza * 0.85);
      cTemp.lerp(cPath, pathMask * 0.82);

      // Sandy rim near water basin
      const shoreMask = 1 - THREE.MathUtils.smoothstep(y, WATER_LEVEL + 0.05, WATER_LEVEL + 1.05);
      cTemp.lerp(cPath, shoreMask * 0.72);

      // Cliff rock on steep slopes and high outer ridges
      const slopeMask = THREE.MathUtils.smoothstep(1.0 - ny, 0.11, 0.34);
      const altMask = THREE.MathUtils.smoothstep(y, 7.5, 18.0);
      cTemp.lerp(cCliff, Math.max(slopeMask * 0.9, altMask * 0.72));

      // Subtle atmospheric AO tint inside valley floor crease
      const darken = THREE.MathUtils.clamp(0.92 + y * 0.008, 0.84, 1.06);
      cTemp.multiplyScalar(darken);

      colAttr.setXYZ(i, cTemp.r, cTemp.g, cTemp.b);
    }
    colAttr.needsUpdate = true;
  };

  recolor(biome);

  const mat = new THREE.MeshStandardMaterial({
    map: textures.terrainAlbedo,
    bumpMap: textures.terrainBump,
    bumpScale: 0.18,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return { mesh, recolor };
}

function buildSanctuary(
  biome: BiomePalette,
  textures: ProceduralTextureSet,
  lanternMats: THREE.MeshStandardMaterial[]
): { group: THREE.Group; crystalGroup: THREE.Group; rings: THREE.Mesh[]; recolor: (b: BiomePalette) => void } {
  const g = new THREE.Group();
  const baseY = groundHeightAt(0, 0);
  g.position.set(0, baseY - 0.05, 0);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.08,
    color: 0xe6dfd3,
    roughness: 0.82,
    metalness: 0.05,
  });
  const trimGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd9a854,
    roughness: 0.28,
    metalness: 0.82,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodAlbedo,
    color: 0xd4b292,
    roughness: 0.78,
    metalness: 0.04,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roofAlbedo,
    color: new THREE.Color(biome.roofColor),
    roughness: 0.62,
    metalness: 0.08,
  });
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(biome.crystalColor),
    emissive: new THREE.Color(biome.crystalColor),
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfff1cf,
    emissive: 0xffc978,
    emissiveIntensity: 1.25,
    roughness: 0.35,
  });
  lanternMats.push(lanternMat);

  // Multi-tiered octagonal stone dais
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.9, 0.45, 8), stoneMat);
  tier1.position.y = 0.22;
  tier1.castShadow = true;
  tier1.receiveShadow = true;
  g.add(tier1);

  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.8, 0.35, 8), stoneMat);
  tier2.position.y = 0.62;
  tier2.castShadow = true;
  tier2.receiveShadow = true;
  g.add(tier2);

  // Brass inlay ring
  const inlay = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.065, 10, 40), trimGoldMat);
  inlay.rotation.x = Math.PI / 2;
  inlay.position.y = 0.81;
  g.add(inlay);

  // 4 Timber pavilion columns + carved stone bases + warm hanging lanterns
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const cx = Math.cos(a) * 2.85;
    const cz = Math.sin(a) * 2.85;

    const pBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.35, 8), stoneMat);
    pBase.position.set(cx, 0.96, cz);
    pBase.castShadow = true;
    g.add(pBase);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.6, 10), woodMat);
    col.position.set(cx, 2.9, cz);
    col.castShadow = true;
    g.add(col);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.24, 8), trimGoldMat);
    cap.position.set(cx, 4.7, cz);
    g.add(cap);

    // Warm paper lantern under eave
    const lCord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6), trimGoldMat);
    lCord.position.set(cx * 1.18, 4.35, cz * 1.18);
    g.add(lCord);
    const lantern = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.16, 6, 10), lanternMat);
    lantern.position.set(cx * 1.18, 4.02, cz * 1.18);
    g.add(lantern);
  }

  // Stepped pagoda-inspired canopy roof
  const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 1.5, 8), roofMat);
  lowerRoof.position.y = 5.2;
  lowerRoof.rotation.y = Math.PI / 8;
  lowerRoof.castShadow = true;
  lowerRoof.receiveShadow = true;
  g.add(lowerRoof);

  const upperEave = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.35, 0.55, 8), woodMat);
  upperEave.position.y = 5.85;
  g.add(upperEave);

  const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(2.9, 1.35, 8), roofMat);
  upperRoof.position.y = 6.7;
  upperRoof.rotation.y = Math.PI / 8;
  upperRoof.castShadow = true;
  g.add(upperRoof);

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 8), trimGoldMat);
  finial.position.y = 7.75;
  g.add(finial);

  // Floating Hero Crystal Core + orbiting brass astrolabe rings
  const crystalGroup = new THREE.Group();
  crystalGroup.position.set(0, 2.7, 0);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.66, 0), crystalMat);
  core.scale.set(0.85, 1.4, 0.85);
  core.castShadow = true;
  crystalGroup.add(core);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.04, 10, 48), trimGoldMat);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.028, 10, 48), trimGoldMat);
  ring2.rotation.x = Math.PI * 0.35;
  crystalGroup.add(ring1, ring2);
  g.add(crystalGroup);

  const recolor = (b: BiomePalette) => {
    roofMat.color.set(b.roofColor);
    crystalMat.color.set(b.crystalColor);
    crystalMat.emissive.set(b.crystalColor);
  };

  return { group: g, crystalGroup, rings: [ring1, ring2], recolor };
}

function buildCompositeBuilding(
  def: BuildingDef,
  biome: BiomePalette,
  textures: ProceduralTextureSet,
  lanternMats: THREE.MeshStandardMaterial[]
): {
  group: THREE.Group;
  windmillBlades?: THREE.Object3D;
  observatoryDome?: THREE.Object3D;
  recolor: (b: BiomePalette) => void;
} {
  const g = new THREE.Group();
  const y = groundHeightAt(def.position[0], def.position[1]);
  g.position.set(def.position[0], y - 0.12, def.position[1]);
  g.rotation.y = def.rotationY;

  const wallMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(biome.wallColor), roughness: 0.86, metalness: 0.02 });
  const roofMat = new THREE.MeshStandardMaterial({ map: textures.roofAlbedo, color: new THREE.Color(biome.roofColor), roughness: 0.62, metalness: 0.08 });
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodAlbedo, color: 0xcaa078, roughness: 0.82 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stoneAlbedo, color: 0xd9d2c5, roughness: 0.84 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xc99c52, roughness: 0.28, metalness: 0.85 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffe4aa, emissive: 0xffb95c, emissiveIntensity: 0.9, roughness: 0.3 });
  lanternMats.push(winMat);

  let windmillBlades: THREE.Object3D | undefined;
  let observatoryDome: THREE.Object3D | undefined;

  if (def.kind === 'cottage') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.55, 2.9), stoneMat);
    base.position.y = 0.27;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.0, 2.6), wallMat);
    body.position.y = 1.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.85, 1.9, 4), roofMat);
    roof.position.y = 3.45;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.12, 1, 0.96);
    roof.castShadow = true;
    g.add(roof);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.25, 0.14), woodMat);
    door.position.set(0, 1.12, 1.32);
    g.add(door);

    for (const sx of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.12), winMat);
      win.position.set(sx * 0.95, 1.62, 1.31);
      g.add(win);
    }

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.6, 0.5), stoneMat);
    chimney.position.set(1.0, 3.6, -0.5);
    chimney.castShadow = true;
    g.add(chimney);
  } else if (def.kind === 'windmill') {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.25, 1.6, 10), stoneMat);
    plinth.position.y = 0.8;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.65, 4.1, 10), wallMat);
    tower.position.y = 3.6;
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.32, 1.5, 10), roofMat);
    cap.position.y = 6.3;
    cap.castShadow = true;
    g.add(cap);

    const win = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.15), winMat);
    win.position.set(0, 2.4, 1.48);
    g.add(win);

    // Spinning 4-sail rotor
    const hub = new THREE.Group();
    hub.position.set(0, 4.95, 1.25);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.65, 12), metalMat);
    axle.rotation.x = Math.PI / 2;
    hub.add(axle);

    const sailMat = new THREE.MeshStandardMaterial({ color: 0xfbf3e4, roughness: 0.76, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.3, 0.12), woodMat);
      spar.position.y = 1.65;
      arm.add(spar);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 2.4), sailMat);
      cloth.position.set(0.45, 2.0, 0.06);
      cloth.rotation.y = 0.2;
      arm.add(cloth);
      hub.add(arm);
    }
    g.add(hub);
    windmillBlades = hub;
  } else if (def.kind === 'conservatory') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 0.85, 12), stoneMat);
    base.position.y = 0.42;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff7ff,
      roughness: 0.1,
      metalness: 0.05,
      transparent: true,
      opacity: 0.46,
      clearcoat: 1.0,
      depthWrite: false,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), glassMat);
    dome.position.y = 0.82;
    g.add(dome);

    // Structural ribs
    for (let i = 0; i < 6; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(2.12, 0.05, 8, 24, Math.PI), metalMat);
      rib.position.y = 0.82;
      rib.rotation.y = (i / 6) * Math.PI;
      g.add(rib);
    }

    // Lush inner crystal tree glow
    const innerLeaf = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.95, 1),
      new THREE.MeshStandardMaterial({ color: biome.treePrimary, roughness: 0.72 })
    );
    innerLeaf.position.y = 1.65;
    g.add(innerLeaf);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), winMat);
    core.position.y = 2.1;
    g.add(core);
  } else if (def.kind === 'observatory') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.15, 4.4, 14), wallMat);
    base.position.y = 2.2;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.98, 1.85, 0.42, 14), stoneMat);
    collar.position.y = 4.5;
    g.add(collar);

    const domeGroup = new THREE.Group();
    domeGroup.position.y = 4.65;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.76, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), roofMat);
    dome.castShadow = true;
    domeGroup.add(dome);

    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.3, 12), metalMat);
    scope.position.set(0, 1.15, 1.15);
    scope.rotation.x = Math.PI * 0.32;
    domeGroup.add(scope);
    g.add(domeGroup);
    observatoryDome = domeGroup;

    const win = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.14), winMat);
    win.position.set(0, 2.8, 1.9);
    g.add(win);
  } else if (def.kind === 'archway') {
    const vermilion = new THREE.MeshStandardMaterial({ color: 0xc94132, roughness: 0.46, metalness: 0.1 });
    for (const sx of [-1, 1]) {
      const pBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.5, 10), stoneMat);
      pBase.position.set(sx * 2.1, 0.25, 0);
      g.add(pBase);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.6, 10), vermilion);
      pillar.position.set(sx * 2.1, 2.55, 0);
      pillar.castShadow = true;
      g.add(pillar);
    }
    const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.34, 0.36), vermilion);
    lowerBeam.position.y = 3.85;
    lowerBeam.castShadow = true;
    g.add(lowerBeam);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.42, 0.62), vermilion);
    topBeam.position.y = 4.78;
    topBeam.castShadow = true;
    g.add(topBeam);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 0.72), roofMat);
    cap.position.y = 5.05;
    g.add(cap);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.18), metalMat);
    plaque.position.y = 4.3;
    g.add(plaque);
  } else {
    // lanternPlaza / Quantum Lighthouse
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.2, 1.4, 8), stoneMat);
    base.position.y = 0.7;
    base.castShadow = true;
    g.add(base);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.42, 6.2, 12), wallMat);
    shaft.position.y = 4.4;
    shaft.castShadow = true;
    g.add(shaft);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.28, 1.2, 12), roofMat);
    stripe.position.y = 3.6;
    g.add(stripe);
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.1, 0.35, 12), metalMat);
    gallery.position.y = 7.55;
    g.add(gallery);
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.15, 12), winMat);
    beacon.position.y = 8.25;
    g.add(beacon);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(1.18, 1.15, 12), roofMat);
    hat.position.y = 9.35;
    g.add(hat);
  }

  const recolor = (b: BiomePalette) => {
    wallMat.color.set(b.wallColor);
    roofMat.color.set(b.roofColor);
  };

  return { group: g, windmillBlades, observatoryDome, recolor };
}

function buildForestAndGrass(
  biome: BiomePalette,
  textures: ProceduralTextureSet
): {
  group: THREE.Group;
  grassMat: THREE.MeshStandardMaterial;
  recolor: (b: BiomePalette) => void;
} {
  const group = new THREE.Group();

  // Procedural deterministic scatter helper
  let seed = 777;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Collect valid tree spots avoiding sanctuary, roads, water lagoon, and building footprints
  const treeSpots: { x: number; y: number; z: number; s: number; rot: number }[] = [];
  for (let i = 0; i < 240 && treeSpots.length < 78; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 14 + rand() * 34;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = groundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.45) continue;
    // Keep main south arrival vista clear
    if (z > 4 && z < 20 && Math.abs(x) < 4.5) continue;
    // Keep clear of buildings
    let tooClose = false;
    for (const b of BUILDINGS) {
      if (Math.hypot(x - b.position[0], z - b.position[1]) < 4.8) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    treeSpots.push({ x, y, z, s: 0.78 + rand() * 0.58, rot: rand() * Math.PI * 2 });
  }

  // Instanced Trunks
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 2.8, 7);
  trunkGeo.translate(0, 1.35, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures.woodAlbedo,
    color: 0x7d5a3b,
    roughness: 0.9,
  });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
  trunks.castShadow = true;
  trunks.receiveShadow = true;

  // Multi-tiered Stylized Canopy (2 instanced layers for rich silhouette volume!)
  const canopyGeo1 = new THREE.DodecahedronGeometry(1.45, 1);
  canopyGeo1.scale(1.05, 0.88, 1.05);
  canopyGeo1.translate(0, 3.05, 0);
  const canopyMat1 = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.02 });
  const canopies1 = new THREE.InstancedMesh(canopyGeo1, canopyMat1, treeSpots.length);
  canopies1.castShadow = true;
  canopies1.receiveShadow = true;

  const canopyGeo2 = new THREE.DodecahedronGeometry(1.05, 1);
  canopyGeo2.translate(0.45, 3.85, 0.25);
  const canopyMat2 = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.74, metalness: 0.02 });
  const canopies2 = new THREE.InstancedMesh(canopyGeo2, canopyMat2, treeSpots.length);
  canopies2.castShadow = true;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  treeSpots.forEach((sp, idx) => {
    dummy.position.set(sp.x, sp.y - 0.12, sp.z);
    dummy.rotation.set((rand() - 0.5) * 0.08, sp.rot, (rand() - 0.5) * 0.08);
    dummy.scale.set(sp.s, sp.s * (0.9 + rand() * 0.24), sp.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    canopies1.setMatrixAt(idx, dummy.matrix);
    canopies2.setMatrixAt(idx, dummy.matrix);
  });
  trunks.computeBoundingSphere();
  canopies1.computeBoundingSphere();
  canopies2.computeBoundingSphere();
  group.add(trunks, canopies1, canopies2);

  // Instanced Mossy Boulders around ridges and shoreline
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(biome.cliffColor), roughness: 0.92, metalness: 0.05 });
  const rockCount = 44;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  for (let i = 0; i < rockCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 10 + rand() * 36;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = groundHeightAt(x, z);
    const sx = 0.65 + rand() * 1.45;
    const sy = 0.45 + rand() * 0.95;
    const sz = 0.65 + rand() * 1.35;
    dummy.position.set(x, y + sy * 0.25, z);
    dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(0xffffff).multiplyScalar(0.84 + rand() * 0.28);
    rocks.setColorAt(i, cTmp);
  }
  rocks.computeBoundingSphere();
  group.add(rocks);

  // 720 Instanced Wind-Swaying Grass Blades with onBeforeCompile vertex animation!
  const bladeGeo = new THREE.ConeGeometry(0.085, 0.62, 3);
  bladeGeo.translate(0, 0.31, 0);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  grassMat.userData.uTime = { value: 0 };
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassMat.userData.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float bladeTip = smoothstep(0.05, 0.6, position.y);
      #ifdef USE_INSTANCING
        vec4 iPos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sway = sin(uTime * 2.1 + iPos.x * 0.42 + iPos.z * 0.38) * 0.19;
        float gust = cos(uTime * 0.9 + iPos.x * 0.12) * 0.08;
        transformed.x += (sway + gust) * bladeTip;
        transformed.z += sway * 0.45 * bladeTip;
      #endif
      `
    );
  };

  const grassCount = 720;
  const grass = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  grass.receiveShadow = true;
  let placed = 0;
  for (let i = 0; i < 1600 && placed < grassCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 4.6 + Math.pow(rand(), 0.72) * 26;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = groundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.15) continue;
    // Clear stone path
    if (z > -2 && z < 15 && Math.abs(x - Math.sin(z * 0.28) * 1.15) < 1.8) continue;
    const sc = 0.68 + rand() * 0.95;
    dummy.position.set(x, y - 0.03, z);
    dummy.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI * 2, (rand() - 0.5) * 0.22);
    dummy.scale.set(sc, sc * (0.85 + rand() * 0.45), sc);
    dummy.updateMatrix();
    grass.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  grass.count = placed;
  grass.computeBoundingSphere();
  group.add(grass);

  const recolor = (b: BiomePalette) => {
    const c1 = new THREE.Color(b.treePrimary);
    const c2 = new THREE.Color(b.treeSecondary);
    const cG1 = new THREE.Color(b.groundPrimary).offsetHSL(0, 0.05, 0.05);
    const cG2 = new THREE.Color(b.groundSecondary).offsetHSL(0, 0.04, 0.06);
    for (let i = 0; i < treeSpots.length; i++) {
      cTmp.copy(c1).lerp(c2, (i * 0.37) % 1);
      canopies1.setColorAt(i, cTmp);
      cTmp.copy(c2).lerp(c1, (i * 0.53) % 1);
      canopies2.setColorAt(i, cTmp);
    }
    if (canopies1.instanceColor) canopies1.instanceColor.needsUpdate = true;
    if (canopies2.instanceColor) canopies2.instanceColor.needsUpdate = true;
    rockMat.color.set(b.cliffColor);

    for (let i = 0; i < placed; i++) {
      cTmp.copy(cG1).lerp(cG2, (i * 0.29) % 1);
      grass.setColorAt(i, cTmp);
    }
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  };

  recolor(biome);
  return { group, grassMat, recolor };
}

function buildDrone(colorHex: string): THREE.Group {
  const d = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.26, metalness: 0.65 });
  const glowMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex), emissive: new THREE.Color(colorHex), emissiveIntensity: 1.4, roughness: 0.2 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), hullMat);
  body.scale.set(1.2, 0.72, 1.0);
  d.add(body);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 8, 24), glowMat);
  ring.rotation.x = Math.PI / 2;
  d.add(ring);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), glowMat);
  eye.position.set(0, 0.04, 0.34);
  d.add(eye);
  return d;
}

export function buildWorld(biome: BiomePalette, textures: ProceduralTextureSet, fog: THREE.FogExp2): WorldRefs {
  const group = new THREE.Group();
  const lanternMats: THREE.MeshStandardMaterial[] = [];

  // 1. Atmospheric sky dome
  const skyMat = makeSkyMaterial(biome);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 20), skyMat);
  group.add(sky);

  // 2. Expansive vertex-colored terrain
  const terrain = buildTerrainMesh(biome, textures);
  group.add(terrain.mesh);

  // 3. Reflective Fresnel Water Lagoon
  const waterMat = makeWaterMaterial(biome);
  const water = new THREE.Mesh(new THREE.CircleGeometry(14.2, 48), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(16, WATER_LEVEL, 14);
  group.add(water);

  // 4. Stepped stone path pavers leading to sanctuary
  const paverMat = new THREE.MeshStandardMaterial({ map: textures.stoneAlbedo, color: 0xe3dac9, roughness: 0.86 });
  for (let i = 0; i < 12; i++) {
    const z = 5.4 + i * 0.92;
    const x = Math.sin(z * 0.28) * 1.15;
    const paver = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.14, 7), paverMat);
    paver.position.set(x, groundHeightAt(x, z) - 0.01, z);
    paver.rotation.y = i * 0.7;
    paver.receiveShadow = true;
    group.add(paver);
  }

  // 5. Hero Central Sanctuary Pavilion
  const sanctuary = buildSanctuary(biome, textures, lanternMats);
  group.add(sanctuary.group);

  // 6. Unlockable Village Buildings
  const buildingGroups = new Map<string, THREE.Group>();
  const buildingRecolors: ((b: BiomePalette) => void)[] = [];
  let windmillBlades: THREE.Object3D | null = null;
  let observatoryDome: THREE.Object3D | null = null;
  const contactShadows = new THREE.Group();
  group.add(contactShadows);

  for (const def of BUILDINGS) {
    const built = buildCompositeBuilding(def, biome, textures, lanternMats);
    built.group.scale.setScalar(0.001);
    built.group.visible = false;
    group.add(built.group);
    buildingGroups.set(def.id, built.group);
    buildingRecolors.push(built.recolor);
    if (built.windmillBlades) windmillBlades = built.windmillBlades;
    if (built.observatoryDome) observatoryDome = built.observatoryDome;
  }

  // 7. Instanced Forest Groves, Boulders, and Wind-Grass
  const nature = buildForestAndGrass(biome, textures);
  group.add(nature.group);

  // 8. Patrolling Helper Drones (up to 6 visible)
  const droneGroups: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const d = buildDrone(biome.crystalColor);
    d.visible = false;
    group.add(d);
    droneGroups.push(d);
  }

  // 9. Ambient Floating Petals / Fireflies / Sunlight Motes
  const pCount = 130;
  const particlePositions = new Float32Array(pCount * 3);
  const particleSpeeds = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    particlePositions[i * 3] = (Math.random() - 0.5) * 52;
    particlePositions[i * 3 + 1] = 1.2 + Math.random() * 14;
    particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 52;
    particleSpeeds[i] = 0.4 + Math.random() * 0.9;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const pMat = new THREE.PointsMaterial({
    map: textures.glowSprite,
    color: new THREE.Color(biome.particleColor),
    size: 0.55,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);

  const sunVec = skyMat.uniforms.uSunDir.value as THREE.Vector3;

  const applyBiome = (next: BiomePalette, sceneFog: THREE.FogExp2) => {
    const elev = THREE.MathUtils.degToRad(next.sunElevationDeg);
    const azim = THREE.MathUtils.degToRad(next.sunAzimuthDeg);
    sunVec.set(Math.cos(elev) * Math.cos(azim), Math.sin(elev), Math.cos(elev) * Math.sin(azim)).normalize();

    skyMat.uniforms.uTopColor.value.set(next.skyTop);
    skyMat.uniforms.uMidColor.value.set(next.skyMid);
    skyMat.uniforms.uHorizonColor.value.set(next.skyHorizon);
    skyMat.uniforms.uSunColor.value.set(next.sunColor);
    skyMat.uniforms.uRidgeColor.value.set(next.fog).multiplyScalar(0.76);

    waterMat.uniforms.uWaterColor.value.set(next.waterColor);
    waterMat.uniforms.uDeepColor.value.set(next.waterColor).multiplyScalar(0.5);
    waterMat.uniforms.uFoamColor.value.set(next.waterFoam);
    waterMat.uniforms.uSkyColor.value.set(next.skyMid);
    waterMat.uniforms.uSunColor.value.set(next.sunColor);
    waterMat.uniforms.uSunDir.value.copy(sunVec);

    sceneFog.color.set(next.fog);
    terrain.recolor(next);
    sanctuary.recolor(next);
    nature.recolor(next);
    buildingRecolors.forEach((fn) => fn(next));
    pMat.color.set(next.particleColor);
  };

  const update = (t: number, dt: number, builtIds: Set<string>, droneCount: number) => {
    skyMat.uniforms.uTime.value = t;
    waterMat.uniforms.uTime.value = t;
    nature.grassMat.userData.uTime.value = t;

    // Sanctuary crystal gentle bob & astrolabe spin
    sanctuary.crystalGroup.position.y = 2.7 + Math.sin(t * 1.45) * 0.22;
    sanctuary.crystalGroup.children[0].rotation.y = t * 0.65;
    sanctuary.rings[0].rotation.x = t * 0.42;
    sanctuary.rings[0].rotation.y = t * 0.28;
    sanctuary.rings[1].rotation.z = -t * 0.36;
    sanctuary.rings[1].rotation.y = t * 0.22;

    // Smooth pop-in scale spring for constructed buildings
    buildingGroups.forEach((bg, id) => {
      const shouldShow = builtIds.has(id);
      if (shouldShow && !bg.visible) {
        bg.visible = true;
      }
      const target = shouldShow ? 1 : 0.001;
      const next = THREE.MathUtils.damp(bg.scale.x, target, 8.5, dt);
      bg.scale.setScalar(next);
      if (!shouldShow && next < 0.01) bg.visible = false;
    });

    if (windmillBlades) windmillBlades.rotation.z = -t * 0.82;
    if (observatoryDome) observatoryDome.rotation.y = Math.sin(t * 0.22) * 0.65;

    // Hovering drones orbit the sanctuary meadow
    const activeDrones = Math.min(droneCount, droneGroups.length);
    for (let i = 0; i < droneGroups.length; i++) {
      const d = droneGroups[i];
      d.visible = i < activeDrones;
      if (!d.visible) continue;
      const a = t * (0.48 + (i % 3) * 0.14) + (i * Math.PI * 2) / Math.max(1, activeDrones);
      const rad = 6.2 + (i % 2) * 3.1;
      const dx = Math.cos(a) * rad;
      const dz = Math.sin(a) * rad;
      const dy = groundHeightAt(dx, dz) + 2.15 + Math.sin(t * 2.4 + i) * 0.28;
      d.position.set(dx, dy, dz);
      d.rotation.y = -a;
    }

    // Floating sunlight motes / sakura petals curl drift
    const posAttr = pGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pCount; i++) {
      const sp = particleSpeeds[i];
      let x = posAttr.getX(i) + Math.sin(t * 0.4 + i) * 0.35 * dt;
      let y = posAttr.getY(i) - 0.18 * sp * dt;
      let z = posAttr.getZ(i) + Math.cos(t * 0.35 + i * 0.7) * 0.28 * dt;
      if (y < 0.5) {
        y = 14.5;
        x = (Math.random() - 0.5) * 48;
        z = (Math.random() - 0.5) * 48;
      }
      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;
  };

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
  };

  return {
    group,
    skyMat,
    waterMat,
    grassMat: nature.grassMat,
    crystalGroup: sanctuary.crystalGroup,
    crystalRings: sanctuary.rings,
    lanternMats,
    buildingGroups,
    windmillBlades,
    observatoryDome,
    droneGroups,
    particles,
    particlePositions,
    particleSpeeds,
    contactShadows,
    sunMesh: sunVec,
    update,
    applyBiome,
    dispose,
  };
}
