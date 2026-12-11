import assert from "node:assert/strict";
import type {Scene, SceneGroup, SceneItem, View} from "vega";

// Vega's JS API wraps the root mark in a Scenegraph; its declaration types
// the wrapper as the mark itself. Child items also vary with the mark type.
export function sceneRoot(view: View): Scene {
  return (view.scenegraph() as unknown as {root: Scene}).root;
}

export function sceneItems<T extends SceneItem>(mark: Scene): T[] {
  return mark.items as unknown as T[];
}

export function namedItems<T extends SceneItem>(group: SceneGroup, name: string): T[] {
  const mark = group.items.find(item => item.name === name);
  assert.ok(mark, `missing scene mark ${name}`);
  return sceneItems<T>(mark);
}
