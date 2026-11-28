import * as THREE from "three";
import { C } from "./palette";
import { BLD_A, BRIDGE, CRANE, COMPANIES, PLATE, SITE } from "./layout";
import { clipOf, createUniforms, depthFor, edgeMaterial, modelMaterial, patchMaterial, planLineMaterial } from "./materials";
import { buildStatic } from "./world";
import { buildFormwork, buildNewRoad, buildRail, buildRebar, buildScaffold, buildScaffoldDecks, buildTowerA } from "./progressive";
import { createCrane } from "./crane";
import { createMachines } from "./machines";
import { createWorkers } from "./workers";
import { buildPlanLines } from "./planLines";
import { createConnect, createSurveyPoint } from "./connect";
import { createCameraRig } from "./camera";
import { range, sstep, lerp } from "./math";
/** Legacy-Scrollstory: neutrale Platzhalter-Labels (keine erfundenen Ausschreibungsdaten). */
const TENDER = {
  ref: "Beispiel",
  title: "Brückenneubau",
  buyer: "Öffentlicher Auftraggeber",
  place: "Musterstadt",
  deadline: "Frist laut Bekanntmachung",
  cpv: "45221111",
  cpvLabel: "Bauarbeiten für Straßenbrücken",
} as const;

export type Quality = "high" | "low";

export type LabelDef = {
  id: string;
  pos: THREE.Vector3;
  win: [number, number];
  lines: string[];
  tone?: "mark" | "chalk" | "deadline";
  type?: boolean;
};

export type LabelState = { o: number; chars: number };

/** Räumliche Labels je Kapitel (Werte aus dem Demo-Seed t-001). */
export const LABELS: LabelDef[] = [
  { id: "ted", pos: new THREE.Vector3(0, 0.4, 0), win: [0.035, 0.31], lines: [`TED ${TENDER.ref} · Beispiel`, TENDER.title, TENDER.buyer], tone: "mark", type: true },
  { id: "cpv", pos: new THREE.Vector3(CRANE.x, CRANE.mast + 9, CRANE.z), win: [0.37, 0.58], lines: [`CPV ${TENDER.cpv}`, TENDER.cpvLabel] },
  { id: "frist", pos: new THREE.Vector3((BLD_A.x0 + BLD_A.x1) / 2, 20, BLD_A.z0), win: [0.41, 0.6], lines: ["Angebotsfrist", TENDER.deadline], tone: "deadline" },
  { id: "bridge", pos: new THREE.Vector3((BRIDGE.x0 + BRIDGE.x1) / 2, 3.2, BRIDGE.z), win: [0.43, 0.6], lines: ["Los 1 · Brückenneubau", "zweifeldrig · Spannbeton"] },
  ...COMPANIES.map(
    (c, i): LabelDef => ({
      id: `co${i}`,
      pos: new THREE.Vector3(c.x, 12, c.z),
      win: [0.6 + i * 0.012, 0.815],
      lines: [c.label],
      tone: c.score >= 60 ? "mark" : "chalk",
    }),
  ),
  { id: "coord", pos: new THREE.Vector3(0, 0.4, 0), win: [0.83, 0.9], lines: ["N 49.0134 · E 12.1016", `${TENDER.place}, Bayern`], tone: "mark" },
];

/**
 * Imperativer Kern der Szene (reines three.js). React hängt nur root an und ruft update() in useFrame.
 * Alles hier ist allokationsfrei pro Frame.
 */
export function createSiteEngine(initialQuality: Quality) {
  const U = createUniforms();
  const root = new THREE.Group();
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

  const mat = track(modelMaterial(U));
  const depth = track(depthFor(U));
  const edgeMat = track(edgeMaterial(U, 0.3));
  const fineEdgeMat = track(edgeMaterial(U, 0.18));

  const addMesh = (geo: THREE.BufferGeometry, m: THREE.Material, opts: { cast?: boolean; receive?: boolean; depth?: THREE.Material } = {}) => {
    const mesh = new THREE.Mesh(track(geo), m);
    mesh.castShadow = opts.cast ?? true;
    mesh.receiveShadow = opts.receive ?? true;
    mesh.customDepthMaterial = opts.depth ?? depth;
    root.add(mesh);
    return mesh;
  };

  // ── statische Welt ──
  const st = buildStatic(initialQuality);
  addMesh(st.geometry, mat);
  if (st.edges) {
    const e = new THREE.LineSegments(track(st.edges), fineEdgeMat);
    root.add(e);
  }
  const treeMat = track(patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), U, { band: true }));
  st.trees.material = treeMat;
  st.trees.castShadow = true;
  st.trees.receiveShadow = true;
  st.trees.customDepthMaterial = depth;
  root.add(st.trees);

  // ── Gebäude A (wächst) ──
  const matA = track(modelMaterial(U));
  const depthA = track(depthFor(U, matA));
  const tower = buildTowerA();
  addMesh(tower.geometry, matA, { depth: depthA });
  const edgeA = track(edgeMaterial(U, 0.3));
  // Kanten teilen die Clip-Ebene mit dem Volumen
  const edgeAClip = clipOf(edgeA);
  root.add(new THREE.LineSegments(track(tower.edges), edgeA));
  const formwork = addMesh(buildFormwork(), mat);
  const scafMat = track(
    patchMaterial(new THREE.LineBasicMaterial({ color: C.steel, transparent: true, opacity: 0.85 }), U, { lead: 2, band: true, plan: "chalk" }),
  );
  const scaffold = new THREE.LineSegments(track(buildScaffold()), scafMat);
  root.add(scaffold);
  const deckMat = track(modelMaterial(U));
  addMesh(buildScaffoldDecks(), deckMat, { depth: track(depthFor(U, deckMat)) });

  // ── Baugrube B: Bewehrung ──
  const rebarMat = track(patchMaterial(new THREE.LineBasicMaterial({ color: C.ink2, transparent: true, opacity: 0.8 }), U, { band: true, plan: "chalk" }));
  root.add(new THREE.LineSegments(track(buildRebar()), rebarMat));

  // ── Straße + Brücke (wachsen Richtung Fluss) ──
  const matRoad = track(modelMaterial(U));
  const road = buildNewRoad();
  addMesh(road.geometry, matRoad, { depth: track(depthFor(U, matRoad)) });
  const edgeRoad = track(edgeMaterial(U, 0.3));
  if (road.edges) root.add(new THREE.LineSegments(track(road.edges), edgeRoad));

  // ── Gleis (wächst von Ost nach West) ──
  const matRail = track(modelMaterial(U));
  const rail = buildRail();
  addMesh(rail.rails, matRail, { depth: track(depthFor(U, matRail)) });
  rail.sleepers.material = matRail;
  rail.sleepers.receiveShadow = true;
  root.add(rail.sleepers);

  // ── Kran, Maschinen, Arbeiter ──
  const crane = createCrane(mat, edgeMat, depth);
  root.add(crane.root);
  const machines = createMachines(mat, edgeMat, depth);
  root.add(machines.root);
  const workerMat = track(patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), U, { band: true, workers: true }));
  const workers = createWorkers(workerMat, 200);
  workers.mesh.customDepthMaterial = depth;
  root.add(workers.mesh);

  // ── Absteckplan ──
  const planMat = track(planLineMaterial(C.chalk));
  const plan = new THREE.LineSegments(track(buildPlanLines(st.blocks)), planMat);
  plan.frustumCulled = false;
  plan.renderOrder = 2;
  root.add(plan);
  const survey = createSurveyPoint();
  root.add(survey.root);

  // ── Verbinden ──
  const connect = createConnect();
  root.add(connect.root);

  // ── Licht ──
  const hemi = new THREE.HemisphereLight(C.chalk, C.ink2, 1.35);
  const sun = new THREE.DirectionalLight("#FFF4E2", 2.3);
  sun.position.set(-70, 95, 60);
  sun.target.position.set(0, 0, 0);
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -64;
  sc.right = 64;
  sc.top = 52;
  sc.bottom = -52;
  sc.near = 40;
  sc.far = 260;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  sun.castShadow = true;
  root.add(hemi, sun, sun.target);

  // Blob-Schatten für „low" (keine Shadow-Map)
  const blobTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    grd.addColorStop(0, "rgba(0,0,0,0.55)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return track(new THREE.CanvasTexture(c));
  })();
  const blobMat = track(new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, color: "#3a3530" }));
  const blobs = new THREE.Group();
  const blob = (x: number, z: number, w: number, d: number, parent: THREE.Object3D = blobs) => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(track(g), blobMat);
    m.position.set(x, 0.09, z);
    parent.add(m);
    return m;
  };
  blob(CRANE.x, CRANE.z, 10, 10);
  blob((BLD_A.x0 + BLD_A.x1) / 2 + 1.5, (BLD_A.z0 + BLD_A.z1) / 2 + 1.5, 28, 19);
  blob(-26, 18, 24, 20);
  blob(0, 0, 9, 7, machines.excavator);
  blob(0, -0.2, 4, 10, machines.dump.group);
  blob(0, -0.2, 4, 10, machines.mixer.group);
  root.add(blobs);

  const labelPos = LABELS.map((l) => l.pos.clone());
  const labelState: LabelState[] = LABELS.map(() => ({ o: 0, chars: 0 }));

  const rig = createCameraRig();
  let quality: Quality = initialQuality;

  function setQuality(q: Quality) {
    quality = q;
    workers.setCount(q === "low" ? 30 : 200);
    blobs.visible = q === "low";
    for (const o of [machines.excavator, machines.dump.group, machines.mixer.group])
      o.children.forEach((c) => {
        if ((c as THREE.Mesh).material === blobMat) c.visible = q === "low";
      });
  }
  setQuality(initialQuality);

  function update(p: number, t: number, dt: number, camera: THREE.PerspectiveCamera, aspect: number, fog: THREE.Fog, debugCam?: number[], frameShift = 0) {
    U.uTime.value = t;

    // Kapitel 1: Plan zeichnen
    const draw = range(p, 0.0, 0.23) * 1.18;
    planMat.uniforms.uDraw.value = draw;
    const planBack = sstep(p, 0.81, 0.88);
    planMat.uniforms.uOpacity.value = Math.max(1 - sstep(p, 0.34, 0.5), planBack * 0.95);
    planMat.uniforms.uDraw.value = Math.max(draw, planBack * 1.2);
    survey.update(t, Math.max(1 - sstep(p, 0.33, 0.42), sstep(p, 0.82, 0.87)));

    // Kapitel 2: Materialisieren
    const k = range(p, 0.24, 0.53);
    U.uRevealR.value = k >= 1 ? 1e4 : -6 + Math.pow(k, 1.45) * 268;
    const grow = range(p, 0.28, 0.62);
    const floorsF = 1.2 + grow * (BLD_A.floors - 2.2);
    const floorBase = 0.35 + Math.floor(floorsF) * BLD_A.floorH;
    const top = 0.35 + floorsF * BLD_A.floorH;
    clipOf(matA).w = top;
    edgeAClip.w = top;
    const deckY = floorBase; // Arbeitsebene = oberste fertige Decke
    formwork.position.y = deckY;
    clipOf(scafMat).w = deckY + BLD_A.floorH + 1.2;
    clipOf(deckMat).w = deckY + BLD_A.floorH + 0.1;
    const roadFront = lerp(SITE.x0 + 1, -PLATE.w / 2 - 2, sstep(p, 0.33, 0.64));
    clipOf(matRoad).set(-1, 0, 0, -roadFront);
    clipOf(edgeRoad).set(-1, 0, 0, -roadFront);
    const railFront = lerp(PLATE.w / 2, -PLATE.w / 2, sstep(p, 0.3, 0.66));
    clipOf(matRail).set(-1, 0, 0, -railFront);

    // Kapitel 3: Verbinden
    const ck = range(p, 0.56, 0.8);
    const cf = sstep(p, 0.55, 0.6) * (1 - sstep(p, 0.79, 0.84));
    connect.update(ck, cf, t);

    // Kapitel 4: Plan
    const pl = sstep(p, 0.79, 0.87);
    // Kapitel 3: Baustelle leicht abdunkeln, damit das Netz liest; Kapitel 4: Plan
    U.uPlan.value = Math.max(pl * 0.92, cf * 0.42);
    edgeMat.opacity = lerp(0.3, 0.95, pl);
    fineEdgeMat.opacity = lerp(0.18, 0.85, pl);
    edgeA.opacity = edgeMat.opacity;
    edgeRoad.opacity = edgeMat.opacity;

    // Schatten erst, wenn Welt steht
    sun.shadow.intensity = sstep(p, 0.3, 0.45) * (1 - pl * 0.85);

    // Ambient-Leben
    const alive = k > 0.05;
    if (alive) {
      crane.update(t, dt, deckY);
      machines.update(t, dt);
      workers.update(t, dt, deckY);
    }

    let dist: number;
    if (debugCam && debugCam.length === 6) {
      camera.position.set(debugCam[0], debugCam[1], debugCam[2]);
      camera.lookAt(debugCam[3], debugCam[4], debugCam[5]);
      dist = Math.hypot(debugCam[0] - debugCam[3], debugCam[1] - debugCam[4], debugCam[2] - debugCam[5]);
    } else dist = rig.update(camera, p, dt, t, aspect);
    // Objektivverschiebung: Fokus in die rechte Bildhälfte (Textspalte links bleibt frei)
    camera.updateProjectionMatrix();
    if (frameShift > 0 && aspect > 1.2) {
      camera.projectionMatrix.elements[8] = -2 * frameShift;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    fog.near = dist * 1.15;
    fog.far = dist * 3.6 + 160;

    // Labels
    for (let i = 0; i < LABELS.length; i++) {
      const L = LABELS[i];
      const [a, b] = L.win;
      const o = sstep(p, a, a + 0.025) * (1 - sstep(p, b - 0.025, b));
      labelState[i].o = o;
      if (L.type) labelState[i].chars = Math.floor(range(p, a, a + 0.1) * 999);
      else labelState[i].chars = 999;
    }
    labelPos[2].y = top + 3;
    // CPV-Label hängt am Kranhaken (folgt dem Hubzyklus)
    labelPos[1].copy(crane.hookWorld);
    labelPos[1].y = Math.min(labelPos[1].y + 1.5, 24);
  }

  /** Hängt Hintergrund und Nebel an die Szene; Rückgabe = Cleanup. */
  function mount(scene: THREE.Scene, fog: THREE.Fog) {
    scene.background = new THREE.Color(C.night);
    scene.fog = fog;
    return () => {
      scene.fog = null;
      dispose();
    };
  }

  /** Qualität umschalten: Schatten an/aus (Materialien neu kompilieren), Arbeiterzahl, Blob-Schatten. */
  function applyQuality(q: Quality, gl: THREE.WebGLRenderer, scene: THREE.Scene) {
    setQuality(q);
    gl.shadowMap.enabled = q === "high";
    gl.shadowMap.type = THREE.PCFShadowMap;
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(m)) m.forEach((x) => (x.needsUpdate = true));
      else if (m) m.needsUpdate = true;
    });
  }

  function dispose() {
    for (const d of disposables) d.dispose();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
  }

  return { root, update, dispose, mount, applyQuality, setQuality, labelPos, labelState, get quality() { return quality; } };
}

export type SiteEngine = ReturnType<typeof createSiteEngine>;
