import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { assetUrl } from "@/shared/assets";

export { createTemple } from "./temple";
export { createWaterPavilion } from "./water-pavilion";

// Place at lake level. The figure faces +Z, with the stone plinth crossing the waterline.
export async function createGuanyin(night: { value: number }, signal: AbortSignal) {
  const response = await fetch(assetUrl("/dongqian/xiayu-guanyin.glb"), { signal });
  if (!response.ok) throw new Error(`观音模型加载失败 (${response.status})`);
  const { scene } = await new GLTFLoader().parseAsync(await response.arrayBuffer(), "");
  signal.throwIfAborted();
  scene.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    node.castShadow = node.receiveShadow = true;
    const stone: T.MeshStandardMaterial = node.material;
    stone.side = T.DoubleSide;
    // The Blender mesh carries local occlusion in vertex colours. A low,
    // warm grazing light at night accentuates the fluted sleeves and lotus.
    stone.onBeforeCompile = (shader) => {
      shader.uniforms.night = night;
      shader.vertexShader =
        "varying float spill;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vec3 uplight = normalize(vec3(1.1, 1.5, 4.5) - position);
          spill = (.095 + max(0.,dot(uplight,normal))*.37) * smoothstep(-.2, 1.4, position.y);`,
        );
      shader.fragmentShader =
        "uniform float night; varying float spill;\n" +
        shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          // Diffuse sky bounced off the pool on the shaded face.
          totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(.102,.115,.12), spill * vec3(1.,.8,.54),night);`,
        );
    };
  });
  return scene;
}
