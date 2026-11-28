import * as THREE from "three";

/**
 * Gemeinsame Uniforms für alle Diorama-Materialien:
 *  - uFocus/uFocusAmt: Bereiche außerhalb der gewählten Zone treten zurück (leicht entsättigt + aufgehellt)
 *  - uTime: Wasseroberfläche
 */
export type FocusUniforms = {
  uFocus: { value: THREE.Vector4 };
  uFocusAmt: { value: number };
  uTime: { value: number };
  uBg: { value: THREE.Color };
};

export function makeFocusUniforms(bg: string): FocusUniforms {
  return {
    uFocus: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFocusAmt: { value: 0 },
    uTime: { value: 0 },
    uBg: { value: new THREE.Color(bg) },
  };
}

const VERT_HEAD = /* glsl */ `
varying vec3 vFWorld;
uniform float uTime;
`;
const VERT_BODY = /* glsl */ `
{
  vec4 fwp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  fwp = instanceMatrix * fwp;
  #endif
  fwp = modelMatrix * fwp;
  vFWorld = fwp.xyz;
}
`;
const FRAG_HEAD = /* glsl */ `
varying vec3 vFWorld;
uniform vec4 uFocus;
uniform float uFocusAmt;
uniform float uTime;
uniform vec3 uBg;
`;
const FOCUS = /* glsl */ `
{
  vec2 q = max(vec2(uFocus.x - vFWorld.x, vFWorld.x - uFocus.z), vec2(0.0));
  vec2 r = max(vec2(uFocus.y - vFWorld.z, vFWorld.z - uFocus.w), vec2(0.0));
  float d = length(vec2(max(q.x, q.y), max(r.x, r.y)));
  float outside = smoothstep(0.0, 7.0, d) * uFocusAmt;
  float lum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
  vec3 muted = mix(vec3(lum), uBg * 0.92, 0.38);
  outgoingLight = mix(outgoingLight, muted, outside * 0.5);
}
`;
/** Bewegte Wasseroberfläche: zwei langsame Wellenzüge stören die Normale (günstig, keine Textur). */
const WATER_NORMAL = /* glsl */ `
{
  float t = uTime;
  vec2 p = vFWorld.xz;
  float a = sin(p.x * 0.85 + t * 0.55 + sin(p.y * 0.31 + t * 0.21) * 1.6);
  float b = sin(p.y * 1.25 - t * 0.8 + p.x * 0.37);
  float c = sin((p.x + p.y) * 2.3 + t * 1.1) * 0.35;
  vec3 wn = vec3(a * 0.09 + c * 0.04, 0.0, b * 0.09 - c * 0.03);
  normal = normalize(normal + (viewMatrix * vec4(wn, 0.0)).xyz);
}
`;

/** Patcht ein MeshStandardMaterial (onBeforeCompile) mit Fokus-Abblendung, optional Wasserwellen. */
export function patchMaterial(mat: THREE.MeshStandardMaterial, u: FocusUniforms, opts: { water?: boolean } = {}) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = VERT_HEAD + shader.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n" + VERT_BODY);
    if (opts.water)
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n transformed.y += sin(position.x * 0.6 + uTime * 0.7) * cos(position.z * 0.45 - uTime * 0.5) * 0.05 * step(0.5, normal.y);",
      );
    let fs = FRAG_HEAD + shader.fragmentShader;
    if (opts.water) fs = fs.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + WATER_NORMAL);
    fs = fs.replace("#include <opaque_fragment>", FOCUS + "\n#include <opaque_fragment>");
    shader.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => (opts.water ? "dio-water" : "dio-focus");
  mat.needsUpdate = true;
  return mat;
}
