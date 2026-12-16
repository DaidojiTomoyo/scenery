import * as T from "three";

// Collect a section's static transforms before allocating exact-size GPU buffers.
export function bankBatch() {
  const matrices: number[] = [];
  const colors: number[] = [];
  return {
    push(matrix: T.Matrix4, color: T.Color) {
      matrix.toArray(matrices, matrices.length);
      color.toArray(colors, colors.length);
    },
    mesh(geometry: T.BufferGeometry, material: T.Material) {
      const mesh = new T.InstancedMesh(geometry, material, matrices.length / 16);
      mesh.instanceMatrix.array.set(matrices);
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(colors), 3);
      mesh.receiveShadow = true;
      return mesh;
    },
  };
}
