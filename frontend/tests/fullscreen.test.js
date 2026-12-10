import test from 'node:test';
import assert from 'node:assert/strict';
import { watchFullscreenChanges } from '../src/utils/fullscreen.js';
import { createDepartureTracker, watchReducedViewport } from '../src/utils/examActivity.js';

test('Esc and vendor events count one exit until fullscreen is restored', () => {
  const doc = new EventTarget();
  const previous = globalThis.document;
  globalThis.document = doc;
  doc.fullscreenElement = {};
  const departures = createDepartureTracker();
  const changes = [];
  const stop = watchFullscreenChanges((active) => {
    changes.push(active);
    if (active) departures.returned(true);
    else assert.equal(departures.leave(), true);
  });
  try {
    doc.fullscreenElement = null;
    doc.dispatchEvent(new Event('fullscreenchange'));
    doc.dispatchEvent(new Event('webkitfullscreenchange'));
    departures.returned(false);
    assert.equal(departures.leave(), false);
    doc.fullscreenElement = {};
    doc.dispatchEvent(new Event('fullscreenchange'));
    doc.fullscreenElement = null;
    doc.dispatchEvent(new Event('fullscreenchange'));
    assert.deepEqual(changes, [false, true, false]);
  } finally {
    stop();
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

test('sustained viewport reduction reports once and ignores keyboard, rotation and pinch zoom', () => {
  const win = new EventTarget();
  const doc = new EventTarget();
  const root = { clientWidth: 400, clientHeight: 800 };
  doc.documentElement = root;
  win.visualViewport = Object.assign(new EventTarget(), { scale: 1 });
  win.screen = { orientation: { type: 'portrait-primary' } };
  let pending;
  let reports = 0;
  win.setTimeout = (fn, ms) => { assert.equal(ms, 4000); pending = fn; return 1; };
  win.clearTimeout = () => { pending = null; };
  const resize = () => win.dispatchEvent(new Event('resize'));
  const stop = watchReducedViewport(() => reports++, win, doc);
  root.clientHeight = 400;
  doc.activeElement = { closest: () => true };
  resize();
  assert.equal(pending, null);
  doc.activeElement = null;
  win.visualViewport.scale = 1.5;
  resize();
  assert.equal(pending, null);
  win.visualViewport.scale = 1;
  resize();
  pending();
  resize();
  assert.equal(pending, null);
  assert.equal(reports, 1);
  win.screen.orientation.type = 'landscape-primary';
  root.clientWidth = 800;
  resize();
  assert.equal(pending, null);
  stop();
});
