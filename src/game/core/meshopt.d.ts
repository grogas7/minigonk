/** The part of the library that is used here. It comes with three.js, but without types. */
declare module 'three/examples/jsm/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: {
    /** Rejects if the browser cannot run the library. */
    readonly ready: Promise<void>;
    /** Returns the new index and the error, which is relative to the size of the mesh. */
    simplify(
      index: Uint32Array,
      positions: Float32Array,
      positionStride: number,
      targetIndexCount: number,
      targetError: number,
      flags?: readonly 'Permissive'[],
    ): [Uint32Array, number];
    /**
     * Renumbers the index in place, without the vertices that it leaves out. Returns the new
     * number of every vertex, or 0xffffffff, and how many are left.
     */
    compactMesh(index: Uint32Array): [Uint32Array, number];
  };
}
