import * as THREE from "three";
import { SHARED } from "./materials";

/** Gives a whole scene back to the graphics card. Pictures can hide in uniforms and in the shadows of lights. */
export function release(scene: THREE.Scene): void {
  const free = (value: unknown) => { if (value instanceof THREE.Texture && value !== SHARED.uGrain.value && !value.userData["shared"]) value.dispose(); };
  scene.traverse((part) => {
    const mesh = part as THREE.Mesh;
    mesh.geometry?.dispose();
    for (const material of [mesh.material ?? []].flat()) {
      const uniforms = { ...(material as THREE.ShaderMaterial).uniforms, ...(material.userData["uniforms"] as Record<string, THREE.IUniform> | undefined) };
      Object.values(material).forEach(free);
      for (const uniform of Object.values(uniforms)) free(uniform.value);
      material.dispose();
    }
    if (part instanceof THREE.InstancedMesh || part instanceof THREE.Light) part.dispose();
  });
}
