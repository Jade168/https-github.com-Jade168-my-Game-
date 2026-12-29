import * as THREE from 'three';
import { AssistantData } from './data';
import { ProceduralTextureSet } from './textures';

export interface CompanionRig {
  root: THREE.Group;
  body: THREE.Group;
  head?: THREE.Object3D;
  tail?: THREE.Object3D;
  eyes?: THREE.Object3D;
  wingL?: THREE.Object3D;
  wingR?: THREE.Object3D;
  armL?: THREE.Object3D;
  armR?: THREE.Object3D;
  earL?: THREE.Object3D;
  earR?: THREE.Object3D;
  halo: THREE.Group;
  hopVel: number;
  hopY: number;
  squash: number;
  setMutationLevel: (lvl: number) => void;
  triggerHop: () => void;
  update: (t: number, dt: number) => void;
}

function makeSoftMat(color: string, roughness = 0.62, metalness = 0.05): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    roughness,
    metalness,
    sheen: 0.45,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35),
  });
}

function makeEyes(spread: number, y: number, z: number, r: number): THREE.Group {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshPhysicalMaterial({ color: 0x161b26, roughness: 0.08, clearcoat: 1.0 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 16), darkMat);
    eye.scale.set(0.95, 1.06, 0.72);
    eye.position.set(sx * spread, 0, 0);
    g.add(eye);
    const h1 = new THREE.Mesh(new THREE.SphereGeometry(r * 0.34, 8, 8), glintMat);
    h1.position.set(sx * spread + r * 0.25, r * 0.28, r * 0.56);
    g.add(h1);
    const h2 = new THREE.Mesh(new THREE.SphereGeometry(r * 0.16, 8, 8), glintMat);
    h2.position.set(sx * spread - r * 0.2, -r * 0.22, r * 0.58);
    g.add(h2);
  }
  g.position.set(0, y, z);
  return g;
}

function makeBlush(spread: number, y: number, z: number, r: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xff8ea6, transparent: true, opacity: 0.48 });
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 10), mat);
    b.scale.set(1.25, 0.72, 0.32);
    b.position.set(sx * spread, 0, 0);
    g.add(b);
  }
  g.position.set(0, y, z);
  return g;
}

export function createCompanion(assistant: AssistantData, textures: ProceduralTextureSet): CompanionRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Soft contact shadow directly underneath so companion never looks floating
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 2.35),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  const mat1 = makeSoftMat(assistant.color, 0.64, 0.04);
  const mat2 = makeSoftMat(assistant.color2, 0.72, 0.02);
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(assistant.accent),
    emissive: new THREE.Color(assistant.accent),
    emissiveIntensity: 0.35,
    roughness: 0.24,
    metalness: 0.45,
    clearcoat: 0.8,
  });

  const rig: CompanionRig = {
    root,
    body,
    halo: new THREE.Group(),
    hopVel: 0,
    hopY: 0,
    squash: 1,
    setMutationLevel(lvl: number) {
      rig.halo.visible = lvl > 0;
      rig.halo.scale.setScalar(0.82 + Math.min(lvl, 6) * 0.09);
    },
    triggerHop() {
      rig.hopVel = 5.4;
      rig.squash = 0.76;
    },
    update() {},
  };

  const addEars = (parent: THREE.Object3D, yBase: number, zBase: number) => {
    if (assistant.ears === 'none') return;
    for (const sx of [-1, 1]) {
      let ear: THREE.Mesh;
      if (assistant.ears === 'long') {
        ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.44, 6, 10), mat1);
        ear.position.set(sx * 0.16, yBase + 0.36, zBase);
        ear.rotation.z = sx * -0.18;
      } else if (assistant.ears === 'round' || assistant.ears === 'small') {
        ear = new THREE.Mesh(new THREE.SphereGeometry(assistant.ears === 'round' ? 0.15 : 0.11, 12, 12), mat1);
        ear.position.set(sx * 0.31, yBase + 0.26, zBase);
      } else if (assistant.ears === 'horn') {
        ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 10), mat2);
        ear.position.set(sx * 0.22, yBase + 0.36, zBase);
        ear.rotation.z = sx * -0.25;
      } else {
        ear = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.34, 10), mat1);
        ear.position.set(sx * 0.24, yBase + 0.31, zBase);
        ear.rotation.z = sx * -0.22;
      }
      ear.castShadow = true;
      parent.add(ear);
      if (sx < 0) rig.earL = ear;
      else rig.earR = ear;
    }
  };

  const addTail = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    if (assistant.tail === 'none') return;
    const tGroup = new THREE.Group();
    tGroup.position.set(x, y, z);
    if (assistant.tail === 'bushy') {
      const puff = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.28, 6, 12), mat2);
      puff.rotation.x = Math.PI * 0.3;
      puff.position.set(0, 0.18, -0.12);
      puff.castShadow = true;
      tGroup.add(puff);
    } else if (assistant.tail === 'fin' || assistant.tail === 'fan') {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.48, 5), accentMat);
      fin.rotation.x = -Math.PI * 0.45;
      fin.scale.set(1.2, 1, 0.28);
      fin.castShadow = true;
      tGroup.add(fin);
    } else {
      const tMesh = new THREE.Mesh(new THREE.SphereGeometry(assistant.tail === 'puff' ? 0.19 : 0.12, 12, 12), mat2);
      tMesh.castShadow = true;
      tGroup.add(tMesh);
    }
    parent.add(tGroup);
    rig.tail = tGroup;
  };

  if (assistant.kind === 'bird') {
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.45, 22, 18), mat1);
    torso.scale.set(1, 1.18, 0.96);
    torso.position.y = 0.88;
    torso.castShadow = true;
    body.add(torso);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), mat2);
    belly.position.set(0, 0.82, 0.22);
    body.add(belly);

    const head = new THREE.Group();
    head.position.set(0, 1.5, 0.06);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.35, 22, 18), mat1);
    skull.castShadow = true;
    head.add(skull);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 10), accentMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.02, 0.34);
    head.add(beak);
    const eyes = makeEyes(0.13, 0.05, 0.29, 0.072);
    head.add(eyes);
    head.add(makeBlush(0.2, -0.06, 0.25, 0.05));
    body.add(head);
    rig.head = head;
    rig.eyes = eyes;

    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), mat2);
      wing.scale.set(0.38, 1.05, 1.25);
      wing.position.set(sx * 0.45, 0.92, 0);
      wing.rotation.z = sx * -0.25;
      wing.castShadow = true;
      body.add(wing);
      if (sx < 0) rig.wingL = wing;
      else rig.wingR = wing;

      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.24, 5, 8), accentMat);
      leg.position.set(sx * 0.14, 0.24, 0);
      body.add(leg);
    }
    addTail(body, 0, 0.72, -0.45);
  } else if (assistant.kind === 'aquatic') {
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.78, 8, 18), mat1);
    torso.rotation.x = Math.PI / 2;
    torso.position.y = 1.05;
    torso.castShadow = true;
    body.add(torso);

    const head = new THREE.Group();
    head.position.set(0, 1.15, 0.56);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.38, 22, 18), mat1);
    skull.castShadow = true;
    head.add(skull);
    const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.28, 6, 10), mat2);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.07, 0.36);
    head.add(snout);
    const eyes = makeEyes(0.16, 0.08, 0.3, 0.076);
    head.add(eyes);
    head.add(makeBlush(0.24, -0.06, 0.24, 0.05));
    body.add(head);
    rig.head = head;
    rig.eyes = eyes;

    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 4), accentMat);
    dorsal.position.set(0, 1.54, -0.1);
    dorsal.scale.set(0.35, 1, 1);
    body.add(dorsal);

    for (const sx of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), mat2);
      fin.scale.set(1.25, 0.22, 0.65);
      fin.position.set(sx * 0.42, 0.88, 0.14);
      fin.rotation.y = sx * -0.4;
      body.add(fin);
    }
    addTail(body, 0, 1.0, -0.78);
  } else {
    // Stylized quadruped / biped / dragon blueprint facing +Z
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.56, 8, 18), mat1);
    torso.rotation.x = assistant.kind === 'biped' ? 0 : Math.PI / 2;
    torso.position.y = assistant.kind === 'biped' ? 0.96 : 0.78;
    torso.castShadow = true;
    body.add(torso);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), mat2);
    chest.position.set(0, assistant.kind === 'biped' ? 0.95 : 0.75, assistant.kind === 'biped' ? 0.24 : 0.36);
    body.add(chest);

    const head = new THREE.Group();
    head.position.set(0, assistant.kind === 'biped' ? 1.58 : 1.15, assistant.kind === 'biped' ? 0.08 : 0.56);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 18), mat1);
    skull.scale.set(1.06, 0.96, 0.96);
    skull.castShadow = true;
    head.add(skull);

    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), mat2);
    muzzle.scale.set(1.2, 0.8, 0.88);
    muzzle.position.set(0, -0.09, 0.33);
    head.add(muzzle);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), new THREE.MeshStandardMaterial({ color: 0x222633, roughness: 0.25 }));
    nose.position.set(0, -0.04, 0.49);
    head.add(nose);

    addEars(head, 0.14, 0.0);
    const eyes = makeEyes(0.17, 0.09, 0.35, 0.082);
    head.add(eyes);
    head.add(makeBlush(0.26, -0.08, 0.29, 0.056));

    // Tiny scarf collar with glowing brooch for unmistakable hero charm
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.065, 8, 22), accentMat);
    scarf.rotation.x = Math.PI / 2 - 0.15;
    scarf.position.set(0, -0.28, 0.02);
    head.add(scarf);

    body.add(head);
    rig.head = head;
    rig.eyes = eyes;

    // Articulated rounded paws/legs
    if (assistant.kind === 'biped') {
      for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.28, 6, 10), mat2);
        leg.position.set(sx * 0.2, 0.28, 0);
        leg.castShadow = true;
        body.add(leg);
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.34, 6, 10), mat1);
        arm.position.set(sx * 0.48, 1.0, 0.05);
        arm.rotation.z = sx * -0.45;
        arm.castShadow = true;
        body.add(arm);
        if (sx < 0) rig.armL = arm;
        else rig.armR = arm;
      }
    } else {
      for (const z of [0.28, -0.28]) {
        for (const sx of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.28, 6, 10), mat1);
          leg.position.set(sx * 0.26, 0.34, z);
          leg.castShadow = true;
          body.add(leg);
          const paw = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), mat2);
          paw.scale.set(1, 0.65, 1.2);
          paw.position.set(sx * 0.26, 0.1, z + 0.04);
          body.add(paw);
        }
      }
    }

    if (assistant.kind === 'dragon') {
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.78, 4), accentMat);
        wing.position.set(sx * 0.44, 1.18, -0.08);
        wing.rotation.z = sx * -1.05;
        wing.scale.set(1, 1, 0.2);
        wing.castShadow = true;
        body.add(wing);
        if (sx < 0) rig.wingL = wing;
        else rig.wingR = wing;
      }
    }

    addTail(body, 0, 0.74, -0.58);
  }

  // Orbiting DNA Evolution Halo
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.025, 8, 42), accentMat);
  haloRing.rotation.x = Math.PI / 2;
  haloRing.position.y = 2.05;
  rig.halo.add(haloRing);
  for (let i = 0; i < 4; i++) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), accentMat);
    const a = (i / 4) * Math.PI * 2;
    gem.position.set(Math.cos(a) * 0.95, 2.05, Math.sin(a) * 0.95);
    rig.halo.add(gem);
  }
  rig.halo.visible = false;
  root.add(rig.halo);

  rig.update = (t: number, dt: number) => {
    // Hop physics & squash-stretch spring
    if (rig.hopY > 0 || rig.hopVel > 0) {
      rig.hopVel -= 18.0 * dt;
      rig.hopY += rig.hopVel * dt;
      if (rig.hopY <= 0) {
        rig.hopY = 0;
        rig.hopVel = 0;
        rig.squash = 0.78;
      }
    }
    rig.squash = THREE.MathUtils.damp(rig.squash, 1.0, 12, dt);
    const inv = 1 / Math.sqrt(Math.max(0.5, rig.squash));
    body.scale.set(inv, rig.squash, inv);
    body.position.y = rig.hopY + Math.sin(t * 2.3) * 0.045;

    if (rig.head) {
      rig.head.rotation.y = Math.sin(t * 0.9) * 0.16;
      rig.head.rotation.z = Math.sin(t * 1.6) * 0.06;
    }
    if (rig.tail) rig.tail.rotation.y = Math.sin(t * 3.8) * 0.45;
    if (rig.earL) rig.earL.rotation.z = -0.22 + Math.sin(t * 4.5) * 0.08;
    if (rig.earR) rig.earR.rotation.z = 0.22 - Math.sin(t * 4.5) * 0.08;
    if (rig.wingL && rig.wingR) {
      const f = Math.sin(t * 3.2) * 0.26;
      rig.wingL.rotation.x = f;
      rig.wingR.rotation.x = f;
    }
    if (rig.armL && rig.armR) {
      rig.armL.rotation.x = Math.sin(t * 2.4) * 0.22;
      rig.armR.rotation.x = -Math.sin(t * 2.4) * 0.22;
    }
    if (rig.eyes) {
      const blink = t % 4.1;
      rig.eyes.scale.y = blink > 3.96 ? 0.12 : 1.0;
    }
    if (rig.halo.visible) {
      rig.halo.rotation.y = t * 1.1;
      rig.halo.position.y = Math.sin(t * 2.0) * 0.08;
    }
    const shScale = Math.max(0.55, 1.0 - rig.hopY * 0.14);
    shadowPlane.scale.setScalar(shScale);
  };

  return rig;
}

// Stylish Explorer Hunter Avatar for the 3D Wild Hunt / Sunset Rush mini-game
export interface HunterRig {
  root: THREE.Group;
  body: THREE.Group;
  scarf: THREE.Mesh;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  staffTip: THREE.Mesh;
  update: (t: number, dt: number, speed: number, dashActive: boolean) => void;
}

export function createHunterAvatar(accentHex: string, textures: ProceduralTextureSet): HunterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.9),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const cloakMat = new THREE.MeshPhysicalMaterial({ color: 0xc23c42, roughness: 0.62, sheen: 0.55 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: 0x26324d, roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf7dcc4, roughness: 0.58 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b55d, roughness: 0.28, metalness: 0.85 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 1.5,
    roughness: 0.15,
  });

  // Boots / articulated legs
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.42, 6, 10), tunicMat);
  legL.position.set(-0.2, 0.42, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.42, 6, 10), tunicMat);
  legR.position.set(0.2, 0.42, 0);
  legR.castShadow = true;
  body.add(legL, legR);

  // Flowing crimson traveler coat
  const coat = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.18, 12), cloakMat);
  coat.position.y = 1.05;
  coat.castShadow = true;
  body.add(coat);

  // Gold belt trim
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 8, 20), goldMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 1.06;
  body.add(belt);

  // Head + crisp silver-hair silhouette (inspired by high-contrast anime adventure heroes)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 16), skinMat);
  head.position.set(0, 1.82, 0);
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.33, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), hairMat);
  hair.position.set(0, 1.86, -0.02);
  hair.castShadow = true;
  body.add(hair);

  const backHair = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.58, 8), hairMat);
  backHair.position.set(0, 1.62, -0.24);
  backHair.rotation.x = -0.35;
  body.add(backHair);

  // Wind-trailing scarf
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.92), cloakMat);
  scarf.position.set(0, 1.56, -0.45);
  body.add(scarf);

  // Energy Lantern Staff aimed forward along +Z
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.5, 8), goldMat);
  staff.rotation.x = Math.PI * 0.42;
  staff.position.set(0.54, 1.24, 0.36);
  body.add(staff);

  const staffTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glowMat);
  staffTip.position.set(0.54, 1.42, 1.1);
  body.add(staffTip);

  const update = (t: number, _dt: number, speed: number, dashActive: boolean) => {
    const moveFactor = Math.min(1, speed / 9);
    const stride = Math.sin(t * 14) * 0.62 * moveFactor;
    legL.rotation.x = stride;
    legR.rotation.x = -stride;
    body.position.y = Math.abs(Math.sin(t * 14)) * 0.14 * moveFactor;
    body.rotation.x = moveFactor * (dashActive ? 0.38 : 0.14);
    scarf.rotation.x = 0.22 + moveFactor * 0.35 + Math.sin(t * 16) * 0.12;
    scarf.rotation.y = Math.sin(t * 11) * 0.16;
    staffTip.rotation.y = t * 3.5;
  };

  return { root, body, scarf, legL, legR, staffTip, update };
}

export type EnemyKind = 'wisp' | 'charger' | 'golden';

export interface EnemyMesh {
  group: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  telegraphRing: THREE.Mesh;
  spinPart: THREE.Object3D;
}

export function createEnemyMesh(kind: EnemyKind): EnemyMesh {
  const group = new THREE.Group();
  let coreColor = 0x38bdf8;
  let coreScale = 1;
  if (kind === 'charger') {
    coreColor = 0xf43f5e;
    coreScale = 1.25;
  } else if (kind === 'golden') {
    coreColor = 0xfbbf24;
    coreScale = 1.05;
  }

  const coreMat = new THREE.MeshStandardMaterial({
    color: coreColor,
    emissive: coreColor,
    emissiveIntensity: kind === 'golden' ? 0.9 : 0.45,
    roughness: 0.24,
    metalness: kind === 'golden' ? 0.85 : 0.35,
  });

  const spinPart = new THREE.Group();
  if (kind === 'charger') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.92, 1.45), coreMat);
    body.position.y = 0.65;
    body.castShadow = true;
    spinPart.add(body);
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 });
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 7), hornMat);
      horn.rotation.x = Math.PI / 2;
      horn.position.set(sx * 0.36, 0.72, 0.92);
      spinPart.add(horn);
    }
    const eyes = makeEyes(0.26, 0.82, 0.72, 0.1);
    spinPart.add(eyes);
  } else if (kind === 'golden') {
    const oct = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), coreMat);
    oct.position.y = 1.35;
    oct.castShadow = true;
    spinPart.add(oct);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.055, 8, 28),
      new THREE.MeshStandardMaterial({ color: 0xfff5c0, emissive: 0xf59e0b, emissiveIntensity: 0.8 })
    );
    ring.position.y = 1.35;
    spinPart.add(ring);
  } else {
    const orb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), coreMat);
    orb.position.y = 1.25;
    orb.castShadow = true;
    spinPart.add(orb);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.86, 0.04, 8, 22),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.7 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.25;
    spinPart.add(halo);
  }
  spinPart.scale.setScalar(coreScale);
  group.add(spinPart);

  // Clear visible ground telegraph ring (flashes bright coral before charger rush!)
  const ringMat = new THREE.MeshBasicMaterial({
    color: kind === 'charger' ? 0xfb7185 : kind === 'golden' ? 0xfde047 : 0x7dd3fc,
    transparent: true,
    opacity: kind === 'charger' ? 0.35 : 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const telegraphRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.38, 28), ringMat);
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.06;
  group.add(telegraphRing);

  return { group, coreMat, telegraphRing, spinPart };
}
