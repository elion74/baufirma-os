import * as THREE from "three";
import { C } from "./palette";

/**
 * Gemeinsame Uniforms aller Szenen-Materialien. Werte werden pro Frame in-place gesetzt,
 * es entstehen keine Allokationen.
 */
export function createUniforms() {
  return {
    uRevealR: { value: -10 }, // Radius der Materialisierungsfront in Metern
    uPlan: { value: 0 }, // 0 = Modell, 1 = Plan (entsättigt)
    uTime: { value: 0 },
  };
}
export type SceneUniforms = ReturnType<typeof createUniforms>;

export type PatchOpts = {
  /** Vorlauf der Front in Metern (Kanten laufen den Volumen voraus). */
  lead?: number;
  /** Leuchtende Kreidekante an der Materialisierungsfront. */
  band?: boolean;
  /** Verhalten im Plan-Kapitel. */
  plan?: "dark" | "chalk" | "none";
  /** Arbeiter-Gliedmaßen im Vertex-Shader animieren. */
  workers?: boolean;
  /** Geteiltes Clip-Uniform (z. B. mit dem Tiefenmaterial). */
  clip?: { value: THREE.Vector4 };
};

type Patchable = THREE.Material & { userData: { uClip?: { value: THREE.Vector4 } } };

const HEAD = /* glsl */ `
varying vec3 vRvW;
uniform float uRevealR;
uniform float uPlan;
uniform float uLead;
uniform vec4 uClip;
`;

const WORKER_HEAD = /* glsl */ `
attribute float aPart;
attribute float aTint;
attribute vec3 aAnim; // x = Phase, y = Modus, z = Amplitude
uniform float uTime;
float wkAngle(float part) {
  float ph = aAnim.x; float mode = aAnim.y; float amp = aAnim.z;
  float s = sin(ph);
  if (mode < 0.5) { // gehen
    if (part < 1.5) return s * amp;
    if (part < 2.5) return -s * amp;
    if (part < 3.5) return -s * amp * 0.85;
    return s * amp * 0.85;
  } else if (mode < 1.5) { // hämmern: langsam heben, schnell schlagen
    float f = fract(ph / 6.2831853);
    float lift = f < 0.72 ? smoothstep(0.0, 0.72, f) : 1.0 - smoothstep(0.72, 0.82, f);
    if (part > 3.5) return -0.35 - 2.1 * lift;
    if (part > 2.5) return -0.55;
    return part < 1.5 ? 0.12 : -0.12;
  } else if (mode < 2.5) { // stehen, leichte Gewichtsverlagerung
    if (part > 2.5) return 0.06 * sin(ph * 0.5 + part);
    return 0.0;
  } else { // tragen
    if (part > 2.5) return -1.05;
    if (part < 1.5) return s * amp;
    return -s * amp;
  }
}
vec3 wkRot(vec3 p, float part, float a) {
  float py = part > 2.5 ? 1.42 : 0.86;
  if (part < 0.5 || part > 4.5) return p;
  p.y -= py;
  float c = cos(a); float sn = sin(a);
  p = vec3(p.x, p.y * c - p.z * sn, p.y * sn + p.z * c);
  p.y += py;
  return p;
}
`;

function inject(src: string, find: string, add: string, after = true) {
  if (!src.includes(find)) return src;
  return src.replace(find, after ? `${find}\n${add}` : `${add}\n${find}`);
}

export function patchMaterial<T extends THREE.Material>(mat: T, U: SceneUniforms, opts: PatchOpts = {}): T {
  const m = mat as unknown as Patchable;
  const uClip = opts.clip ?? { value: new THREE.Vector4(0, 1, 0, 1e5) };
  const uLead = { value: opts.lead ?? 0 };
  m.userData.uClip = uClip;
  const isDepth = (mat as unknown as THREE.MeshDepthMaterial).isMeshDepthMaterial === true;
  const key = `rv:${opts.band ? 1 : 0}:${opts.plan ?? "dark"}:${opts.workers ? 1 : 0}:${isDepth ? 1 : 0}`;
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRevealR = U.uRevealR;
    shader.uniforms.uPlan = U.uPlan;
    shader.uniforms.uTime = U.uTime;
    shader.uniforms.uClip = uClip;
    shader.uniforms.uLead = uLead;
    let vs = HEAD + (opts.workers ? WORKER_HEAD : "") + shader.vertexShader;
    if (opts.workers) {
      vs = inject(
        vs,
        "#include <beginnormal_vertex>",
        "float wkA = wkAngle(aPart); objectNormal = wkRot(objectNormal + vec3(0.0, aPart > 2.5 ? 1.42 : 0.86, 0.0), aPart, wkA) - vec3(0.0, aPart > 2.5 ? 1.42 : 0.86, 0.0);",
      );
      vs = inject(
        vs,
        "#include <begin_vertex>",
        `transformed = wkRot(transformed, aPart, wkAngle(aPart));
         if (aPart > 4.5 && aAnim.y < 2.5) transformed = vec3(0.0);
         if (aAnim.y < 0.5 || aAnim.y > 2.5) transformed.y += abs(cos(aAnim.x)) * 0.05 * aAnim.z;
         if (aAnim.y > 0.5 && aAnim.y < 1.5 && aPart < 0.5) transformed.y -= 0.0;`,
      );
      vs = vs.replace(
        "#include <color_vertex>",
        `vColor = vec4(1.0);
         #ifdef USE_COLOR
           vColor.rgb *= color;
         #endif
         #ifdef USE_INSTANCING_COLOR
           vColor.rgb = mix(vColor.rgb, instanceColor.rgb, aTint);
         #endif`,
      );
    }
    vs = inject(
      vs,
      "#include <project_vertex>",
      `vec4 rvW = vec4(transformed, 1.0);
       #ifdef USE_INSTANCING
         rvW = instanceMatrix * rvW;
       #endif
       vRvW = (modelMatrix * rvW).xyz;`,
    );
    let fs = HEAD + shader.fragmentShader;
    fs = inject(
      fs,
      "void main() {",
      `float rvF = uRevealR + uLead - length(vRvW.xz);
       float rvV = rvF * 1.15 - vRvW.y;
       if (rvF < 0.0 || rvV < 0.0) discard;
       if (dot(uClip.xyz, vRvW) > uClip.w) discard;`,
    );
    const tail: string[] = [];
    if (opts.band) {
      tail.push(`{ float rvB = 1.0 - smoothstep(0.0, 1.6, min(rvF, rvV));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.95, 0.94, 0.90), rvB * 0.92); }`);
    }
    if ((opts.plan ?? "dark") === "dark") {
      tail.push(`{ float rvL = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11));
        vec3 rvP = mix(vec3(0.068, 0.075, 0.082), vec3(0.14, 0.15, 0.16), rvL);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, rvP, uPlan); }`);
    } else if (opts.plan === "chalk") {
      tail.push(`gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.86, 0.85, 0.81), uPlan);`);
    }
    if (tail.length) fs = inject(fs, "#include <fog_fragment>", tail.join("\n"));
    shader.vertexShader = vs;
    shader.fragmentShader = fs;
  };
  return mat;
}

export function clipOf(mat: THREE.Material) {
  return (mat as unknown as Patchable).userData.uClip!.value;
}

/** Tiefenmaterial mit derselben Front/Clip-Logik, damit Schatten nicht vorauseilen. */
export function depthFor(U: SceneUniforms, shareClipWith?: THREE.Material) {
  const clip = shareClipWith ? (shareClipWith as unknown as Patchable).userData.uClip : undefined;
  return patchMaterial(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), U, { plan: "none", clip });
}

export function modelMaterial(U: SceneUniforms, opts: PatchOpts = {}) {
  return patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), U, { band: true, ...opts });
}

export function edgeMaterial(U: SceneUniforms, opacity = 0.32) {
  const m = new THREE.LineBasicMaterial({ color: C.ink2, transparent: true, opacity, depthWrite: false });
  return patchMaterial(m, U, { lead: 3, band: true, plan: "chalk" });
}

/**
 * Kreidelinien des Absteckplans: Zeichenfortschritt (aT), Strichelung (aD/aDash), Distanzausblendung.
 */
export function planLineMaterial(color: THREE.ColorRepresentation = C.chalk) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uDraw: { value: 0 },
      uOpacity: { value: 1 },
      uColor: { value: new THREE.Color(color) },
      uFade: { value: new THREE.Vector2(120, 520) },
    },
    vertexShader: /* glsl */ `
      attribute float aT; attribute float aD; attribute float aDash; attribute float aW;
      varying float vT; varying float vD; varying float vDash; varying float vW; varying float vDist;
      void main() {
        vT = aT; vD = aD; vDash = aDash; vW = aW;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uDraw; uniform float uOpacity; uniform vec3 uColor; uniform vec2 uFade;
      varying float vT; varying float vD; varying float vDash; varying float vW; varying float vDist;
      void main() {
        if (vT > uDraw) discard;
        if (vDash > 0.0 && fract(vD / vDash) > 0.55) discard;
        if (vDash < 0.0) { float f = fract(vD / -vDash); if (f > 0.07 && f < 0.93) discard; }
        float head = 1.0 - smoothstep(0.0, 0.012, uDraw - vT);
        float a = uOpacity * vW * (1.0 - smoothstep(uFade.x, uFade.y, vDist));
        gl_FragColor = vec4(mix(uColor, vec3(1.0), head * 0.6), a * (1.0 + head));
      }`,
  });
}

/** Verbindungsbögen Projekt → Firma: werden entlang uv.x gezogen, versetzt pro Bogen. */
export function arcMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uDraw: { value: 0 },
      uOpacity: { value: 1 },
      uColor: { value: new THREE.Color(C.mark) },
    },
    vertexShader: /* glsl */ `
      attribute float aDelay;
      varying float vT; varying float vDelay; varying vec3 vN;
      void main() {
        vT = uv.x; vDelay = aDelay;
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uDraw; uniform float uOpacity; uniform vec3 uColor;
      varying float vT; varying float vDelay; varying vec3 vN;
      void main() {
        float d = clamp((uDraw - vDelay) / 0.55, 0.0, 1.0);
        if (vT > d) discard;
        float shade = 0.78 + 0.22 * vN.y;
        float head = 1.0 - smoothstep(0.0, 0.05, d - vT);
        vec3 col = mix(uColor * shade, vec3(1.0, 0.75, 0.88), head * step(d, 0.999));
        gl_FragColor = vec4(col, uOpacity);
      }`,
  });
}
