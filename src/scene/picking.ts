import { Raycaster, Vector2, type Camera, type InstancedMesh, type Object3D } from 'three';

export function pickId(mesh: Pick<InstancedMesh, 'userData'>, instanceId: number | undefined): string | null {
  if (instanceId === undefined) return null;
  return ((mesh.userData.ids as string[] | undefined)?.[instanceId]) ?? null;
}

/** The node id under a pointer position given in normalized device coordinates. */
export function pickAt(ndc: { x: number; y: number }, camera: Camera, meshes: Object3D[]): string | null {
  const rc = new Raycaster();
  rc.setFromCamera(new Vector2(ndc.x, ndc.y), camera);
  const hit = rc.intersectObjects(meshes, false)[0];
  return hit ? pickId(hit.object as InstancedMesh, hit.instanceId) : null;
}
