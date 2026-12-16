import * as T from "three";
import { Joinery, lift } from "@/models/joinery";

// Share a spun paper shell between all the shop lanterns. Folds and ribs are
// evaluated in its UV coordinates, so they follow the lantern in reflections.
export class Lanterns {
  readonly centers: T.Vector3[] = [];
  private colors: T.Color[] = [];

  hang(m: Joinery, center: T.Vector3, red: boolean) {
    this.centers.push(center);
    this.colors.push(new T.Color(red ? 0xe5421f : 0xfeca75));
    for (const h of [-0.336, 0.288]) m.turn(center, 10, 0x5a301f, [h, 0.144], [h + 0.046, 0.144]);
    m.pole(lift(center, -0.33), lift(center, -0.56), 0.018, 0xc09755, 6, 0.046);
    m.pole(lift(center, 0.29), lift(center, 0.56), 0.014, 0x593220, 5);
  }

  mesh(night: { value: number }) {
    const rings = [
      [0.135, -0.29],
      [0.208, -0.22],
      [0.242, -0.12],
      [0.257, 0],
      [0.242, 0.12],
      [0.208, 0.22],
      [0.135, 0.29],
    ];
    const geo = new T.LatheGeometry(
      rings.map(([r, y]) => new T.Vector2(r, y)),
      20,
    );
    const mat = new T.MeshLambertMaterial();
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.night = night;
      shader.vertexShader =
        "varying vec2 silk;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n silk = uv;");
      shader.fragmentShader =
        "uniform float night; varying vec2 silk;\n" +
        shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `
          #include <emissivemap_fragment>
          float shade = 1. - .58 * pow(abs(2. * silk.y - 1.), 2.);
          float ribs = pow(.5+.5*cos(silk.x*125.6637),12.);
          float folds = pow(.5+.5*cos(silk.y*163.3628),5.);
          vec3 light = diffuseColor.rgb * shade * (1.-.31*ribs-.17*folds);
          totalEmissiveRadiance += light * (.19 + night * 2.7);
        `,
        );
    };
    const lamps = new T.InstancedMesh(geo, mat, this.centers.length);
    this.centers.forEach((p, i) => {
      lamps.setMatrixAt(i, new T.Matrix4().makeTranslation(p.x, p.y, p.z));
      lamps.setColorAt(i, this.colors[i]);
    });
    lamps.receiveShadow = true;
    return lamps;
  }
}
