import * as T from "three";

type Night = { value: number };
type Lamp = [number, number, number];
type Surface = T.MeshStandardMaterial | T.MeshLambertMaterial;

// Bake the falloff from nearby stationary lanterns once. No extra light or
// shadow pass is needed per lamp, and the reflection uses the same lighting.
export function lamplight(
  mesh: T.Mesh<T.BufferGeometry, Surface>,
  lamps: Lamp[],
  night: Night,
  strength: number,
) {
  const geo = mesh.geometry;
  const p = geo.attributes.position;
  const weights = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    for (const [x, y, z] of lamps) {
      const d = (p.getX(i) - x) ** 2 + (p.getY(i) - y) ** 2 + (p.getZ(i) - z) ** 2;
      weights[i] += (strength * Math.exp(-0.073 * d)) / (0.72 + d);
    }
  }
  geo.setAttribute("lamp", new T.BufferAttribute(weights, 1));
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.vertexShader =
      "attribute float lamp; varying float glow;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nglow=lamp;");
    shader.fragmentShader =
      "uniform float night; varying float glow;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += night * glow * diffuseColor.rgb * vec3(1.,.405,.11);",
      );
  };
}
