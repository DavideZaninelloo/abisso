import * as THREE from "three";

/** Size of one tile of the photo textures, in scene units. */
const SEDIMENT_TILE = 4;
const ROCK_TILE = 7;

/**
 * Photo-scanned materials from ambientCG (CC0): Ground054, a pitted fine sediment
 * that reads like burrowed abyssal ooze, and Rock058 for the trench walls.
 * `*-color` has the ambient occlusion baked in; `*-data` packs height (R),
 * occlusion (G) and roughness (B). Prepared with ffmpeg, see docs/asset-pipeline.md.
 */
export const TEXTURES = {
  sedimentColor: "/media/seafloor/sediment-color.webp",
  sedimentData: "/media/seafloor/sediment-data.webp",
  rockColor: "/media/seafloor/rock-color.webp",
  rockData: "/media/seafloor/rock-data.webp",
} as const;

export type SeafloorTextures = Record<keyof typeof TEXTURES, THREE.Texture>;

/**
 * Triplanar texturing: each texture is projected along the three axes and blended
 * by the surface normal, so the steep trench walls get undistorted rock instead
 * of the plane's UVs stretched into streaks. Sediment covers the flats, rock the
 * slopes; a coarse layer breaks up the repetition; the height channel drives a
 * screen-space bump, with a finer second layer up close.
 */
export function applyTriplanar(
  shader: THREE.WebGLProgramParametersWithUniforms,
  textures: SeafloorTextures,
  lowPower: boolean,
) {
  shader.uniforms.tSedimentColor = { value: textures.sedimentColor };
  shader.uniforms.tSedimentData = { value: textures.sedimentData };
  shader.uniforms.tRockColor = { value: textures.rockColor };
  shader.uniforms.tRockData = { value: textures.rockData };
  shader.uniforms.uBump = { value: 0.8 };

  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vObjNormal;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObjPos = position;\nvObjNormal = normal;");

  const helpers = /* glsl */ `
uniform sampler2D tSedimentColor;
uniform sampler2D tSedimentData;
uniform sampler2D tRockColor;
uniform sampler2D tRockData;
uniform float uBump;
varying vec3 vObjPos;
varying vec3 vObjNormal;
// Set once per fragment before any sampling: projection weights and screen-space
// derivatives of the position, so samples can be skipped inside branches
// without breaking mipmap selection.
vec3 sfW;
vec3 sfDx;
vec3 sfDy;
void sfSetup() {
  vec3 w = pow(abs(normalize(vObjNormal)), vec3(4.0));
  sfW = w / (w.x + w.y + w.z);
  sfDx = dFdx(vObjPos);
  sfDy = dFdy(vObjPos);
}
vec4 triSample(sampler2D tex, float tile) {
  vec3 p = vObjPos / tile;
  vec3 dx = sfDx / tile;
  vec3 dy = sfDy / tile;
  vec4 c = vec4(0.0);
  float s = 0.0;
  // Most of the ground faces up: the side projections are often negligible.
  if (sfW.x > 0.02) { c += textureGrad(tex, p.zy, dx.zy, dy.zy) * sfW.x; s += sfW.x; }
  if (sfW.y > 0.02) { c += textureGrad(tex, p.xz, dx.xz, dy.xz) * sfW.y; s += sfW.y; }
  if (sfW.z > 0.02) { c += textureGrad(tex, p.xy + 0.37, dx.xy, dy.xy) * sfW.z; s += sfW.z; }
  return c / max(s, 1e-4);
}
vec3 sfPerturb(vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir) {
  vec3 sx = normalize(dFdx(surfPos));
  vec3 sy = normalize(dFdy(surfPos));
  vec3 r1 = cross(sy, surfNorm);
  vec3 r2 = cross(surfNorm, sx);
  float det = dot(sx, r1) * faceDir;
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
  return normalize(abs(det) * surfNorm - grad);
}
`;
  const sediment = SEDIMENT_TILE.toFixed(2);
  const rock = ROCK_TILE.toFixed(2);
  const detail = lowPower
    ? ""
    : `float sfDetail = triSample(tSedimentData, ${sediment} * 0.29).r;
  if (sfRock > 0.001) sfDetail = mix(sfDetail, triSample(tRockData, ${rock} * 0.31).r, sfRock);
  sfHeight += 0.35 * sfDetail;`;

  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${helpers}`)
    .replace(
      "#include <map_fragment>",
      /* glsl */ `
  sfSetup();
  // Rock where the ground is steep, sediment on the flats, with a ragged edge.
  float sfSlope = abs(normalize(vObjNormal).y);
  vec4 sfSedData = triSample(tSedimentData, ${sediment});
  float sfRock = 1.0 - smoothstep(0.5, 0.8, sfSlope + (sfSedData.r - 0.5) * 0.25);
  vec4 sfColor = triSample(tSedimentColor, ${sediment});
  float sfHeight = sfSedData.r;
  float sfRoughness = sfSedData.b;
  // The rock textures are read only where there is rock.
  if (sfRock > 0.001) {
    vec4 sfRockData = triSample(tRockData, ${rock});
    sfColor = mix(sfColor, triSample(tRockColor, ${rock}), sfRock);
    sfHeight = mix(sfHeight, sfRockData.r, sfRock);
    sfRoughness = mix(sfRoughness, sfRockData.b, sfRock);
  }
  // Coarse layer: broad light and dark patches that hide the tiling. Seen from
  // above only, so a single flat projection is enough.
  vec2 sfMacroUv = vObjPos.xz / (${sediment} * 6.1);
  float sfMacro = dot(textureGrad(tSedimentColor, sfMacroUv, sfDx.xz / (${sediment} * 6.1), sfDy.xz / (${sediment} * 6.1)).rgb, vec3(0.333));
  sfColor.rgb *= 0.65 + sfMacro * 0.9;
  diffuseColor *= sfColor;
`,
    )
    .replace(
      "#include <roughnessmap_fragment>",
      "float roughnessFactor = roughness * mix(0.8, 1.0, sfRoughness);",
    )
    .replace(
      "#include <normal_fragment_maps>",
      /* glsl */ `
  ${detail}
  // The relief fades with distance: far away the texels are smaller than a pixel
  // and the bump would only add shimmering stripes.
  float sfNear = 1.0 - smoothstep(2.5, 8.0, length(vViewPosition));
  normal = sfPerturb(-vViewPosition, normal, vec2(dFdx(sfHeight), dFdy(sfHeight)) * uBump * sfNear, faceDirection);
`,
    );
}

export function loadTextures(): SeafloorTextures {
  const loader = new THREE.TextureLoader();
  const load = (url: string, srgb: boolean) => {
    const t = loader.load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    sedimentColor: load(TEXTURES.sedimentColor, true),
    sedimentData: load(TEXTURES.sedimentData, false),
    rockColor: load(TEXTURES.rockColor, true),
    rockData: load(TEXTURES.rockData, false),
  };
}
