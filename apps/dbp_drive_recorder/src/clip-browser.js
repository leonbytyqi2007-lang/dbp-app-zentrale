'use strict';
/**
 * Local clip-list navigation over verified recorder metadata.
 * No playback, export, deletion, camera or vehicle commands.
 */
function createClipBrowser() {
  let selectedId = null;
  function list(view) {
    if (!view || view.status === 'unavailable' || !Array.isArray(view.clips)) return [];
    return [...view.clips].sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
  }
  function snapshot(view) {
    const clips = list(view);
    const index = clips.findIndex(clip => clip.id === selectedId);
    const current = index >= 0 ? clips[index] : (clips[0] || null);
    if (current) selectedId = current.id;
    else selectedId = null;
    return Object.freeze({
      count: clips.length,
      index: current ? clips.findIndex(clip => clip.id === current.id) : -1,
      selected: current ? Object.freeze({...current}) : null,
      canPrevious: !!current && clips.length > 1,
      canNext: !!current && clips.length > 1
    });
  }
  function move(view, direction) {
    if (!Number.isInteger(direction) || ![-1, 1].includes(direction)) throw new RangeError('Invalid direction');
    const current = snapshot(view);
    if (!current.selected) return current;
    const clips = list(view);
    selectedId = clips[(current.index + direction + clips.length) % clips.length].id;
    return snapshot(view);
  }
  return Object.freeze({
    snapshot,
    next: view => move(view, 1),
    previous: view => move(view, -1),
    reset() { selectedId = null; }
  });
}
module.exports = {createClipBrowser};
