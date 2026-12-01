import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';
import { textureAt } from '../../table/battle-layout.js';
const require = createRequire(new URL('../../battle/package.json', import.meta.url));
const { build } = require('esbuild');
let bundle;

// Exercise the production scene directly; no debug globals or fictional actions enter the live bundle.
export async function mountSpellScene(page) {
  bundle ??= build({ stdin: { contents: `
    import { BattleScene } from './src/scene';
    import { bootScene } from './src/boot';
    const scene = new BattleScene('/table/battle-art/');
    window.artScene = scene;
    scene.onReady = () => { window.artReady = true; };
    scene.onResizeDuringPlayback = () => scene.present({ ...window.artFrame, stage: 'decision' }, false, 1);
    bootScene(scene, document.body, { onContextLost() {}, onNeverReady() {}, isReady: () => window.artReady });
  `, resolveDir: fileURLToPath(new URL('../../battle/', import.meta.url)), loader: 'ts' }, bundle: true, write: false, format: 'iife', minify: true });
  await page.clock.install();
  await page.route('**/art4-scene.html', route => route.fulfill({ contentType: 'text/html', body:
    '<!doctype html><html><head><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}</style></head><body></body></html>' }));
  await page.goto('/art4-scene.html');
  await page.addScriptTag({ content: (await bundle).outputFiles[0].text });
  await expect.poll(() => page.evaluate(() => Boolean(window.artReady))).toBe(true);
  // The browser's simulated clock can lead the runner's wall clock under load.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 10000));
}

export const spellFrame = cue => ({ stage: 'decision', actor: '1', target: cue.contact[0] ?? null, targets: [], cue,
  creatures: ['brute', 'predator', 'warped', 'brute', 'predator', 'warped'].map((form, index) =>
    ({ id: String(index + 1), form, isAlive: true, enemy: index > 2 })) });
export async function presentSpell(page, frame, stage, reduced = false, rate = 1) {
  await page.evaluate(({ frame, stage, reduced, rate }) => {
    window.artFrame = { ...frame, stage };
    window.artScene.present(window.artFrame, reduced, rate);
  }, { frame, stage, reduced, rate });
}
export const renderedEffects = page => page.evaluate(() => window.artScene.children.list
  .filter(child => child.name === 'spell-vfx').map(child => ({ ...child.data.getAll(), alpha: child.alpha })));
export const actorPosition = page => page.evaluate(() => {
  const actor = window.artScene.figures.get('1');
  return { x: actor.image.x, y: actor.image.y, homeX: actor.home.x, homeY: actor.home.y };
});
// The caster's `Crit!` as the scene draws it: its plate, its depth and its caster's, whether that caster is away from
// home, the column its search was given, and how many points of the plate (on a 2 px grid) lie on each figure's outer rim at rest: the figure's own
// image grown 1.13 about its feet (battle/src/acting-halo.ts), read in its texture's alpha.
// The texel a point falls on is `textureAt`'s, checked in node against Phaser's own drawing (table/battle-layout.test.js),
// handed to the page as its source, so the probe reads the pictures at full size with the tested mapping, not a copy.
export const critWord = page => page.evaluate(source => {
  const textureAt = (0, eval)(`(${source})`);
  const scene = window.artScene, shown = scene.critMark.shown;
  if (!shown) return null;
  const plate = shown.label.getBounds(), caster = scene.figures.get(shown.crit.id);
  const covered = [...scene.figures.values()].filter(figure => figure.alive).map(figure => {
    const image = figure.image, grow = 1.13, scale = figure.scale * grow;
    let points = 0;
    for (let x = plate.x; x <= plate.right; x += 2) for (let y = plate.y; y <= plate.bottom; y += 2) {
      const { u: across, v: down } = textureAt(x - figure.home.x, y - figure.home.y - 4, scale,
        { originX: image.originX, originY: image.originY, width: image.width, height: image.height, flipped: image.flipX });
      if (across < 0 || down < 0 || across >= image.width || down >= image.height) continue;
      if (scene.textures.getPixelAlpha(Math.floor(across), Math.floor(down), image.texture.key, image.frame.name) > 40) points++;
    }
    return [figure.id, points];
  }).filter(([, points]) => points > 0);
  // The column the scene gave the word's search, and what to compute it from apart (`rimColumn`), and the acting rims'
  // depths as drawn.
  return { placed: shown.place?.column ?? null, figure: { x: caster.home.x, art: { bounds: caster.art.bounds, ground: caster.art.ground }, scale: caster.scale, flipped: caster.image.flipX },
    rims: scene.halo.rims.filter(rim => rim.visible).map(rim => rim.depth), centre: plate.centerX, left: plate.x, right: plate.right, top: plate.y, bottom: plate.bottom, depth: shown.label.depth, casterDepth: caster.image.depth,
    away: Math.hypot(caster.image.x - caster.home.x, caster.image.y - caster.home.y) > .5, covered, field: [scene.scale.width, scene.scale.height] };
}, textureAt.toString());
