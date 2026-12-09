// Renderer-only pool. Active creatures (including corpses) are never reused.
function capture(actor) {
  const states = [];
  for (const root of [actor.root, actor.warning?.root]) {
    if (!root) continue;
    root.traverse(node => states.push({node, position:node.position.clone(),
      quaternion:node.quaternion.clone(), scale:node.scale.clone(),
      visible:node.visible, material:node.material}));
  }
  return states;
}
function restore(actor, states) {
  for (const s of states) {
    s.node.position.copy(s.position);
    s.node.quaternion.copy(s.quaternion);
    s.node.scale.copy(s.scale);
    s.node.visible = s.visible;
    if (s.material !== undefined) s.node.material = s.material;
  }
  actor.gait = null;
  actor.feet = null;
}
export function createCreaturePool({scene, create, maxIdlePerKind=8, maxIdleTotal=24}) {
  for (const limit of [maxIdlePerKind,maxIdleTotal]) {
    if (!Number.isSafeInteger(limit) || limit < 0) throw new RangeError('Invalid idle limit');
  }
  const idle = new Map(), active = new WeakMap();
  let idleCount=0, created=0, reused=0, discarded=0;
  return {
    acquire(kind) {
      const bucket = idle.get(kind);
      let entry = bucket?.pop();
      if (entry) {
        idleCount--; reused++;
        if (!bucket.length) idle.delete(kind);
        restore(entry.actor, entry.states);
      } else {
        const actor = create(kind);
        entry = {actor, kind, states:capture(actor)};
        created++;
      }
      const {actor} = entry;
      active.set(actor, entry);
      scene.add(actor.root);
      if (actor.warning) scene.add(actor.warning.root);
      return actor;
    },
    release(actor) {
      const entry = active.get(actor);
      if (!entry) return false;
      scene.remove(actor.root);
      if (actor.warning) scene.remove(actor.warning.root);
      active.delete(actor);
      const bucket = idle.get(entry.kind) || [];
      if (bucket.length < maxIdlePerKind && idleCount < maxIdleTotal) {
        bucket.push(entry); idle.set(entry.kind,bucket); idleCount++;
      } else discarded++;
      // Geometry/material belong to the renderer, never dispose them here.
      return true;
    },
    snapshot() { return {created,reused,discarded,idle:idleCount}; }
  };
}
