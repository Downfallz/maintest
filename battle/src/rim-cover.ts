import type Phaser from 'phaser';
import { RIM_DROP, RIM_GROWTH } from './acting-halo';
import { textureAt } from '../../table/battle-layout.js';

// What a figure lends the measure: its image (texture, origin, flip), its place and its own scale at rest.
type Standing = { image: Phaser.GameObjects.Image; home: { x: number; y: number }; scale: number; alive: boolean };
type Mask = { alpha: Uint8ClampedArray; width: number; height: number };
type Plate = { left: number; top: number; right: number; bottom: number };

// A picture's alpha is read at an eighth of its size: a figure's texture pixel is a tenth of a screen pixel or less, so
// the mask still sees a screen pixel, and three creature pictures cost a few hundred kilobytes, not thirty megabytes.
const SHRINK = 8, OPAQUE = 40;
// The plate is read on a grid this many pixels apart: a word of 40 by 20 px is 200 reads a figure. The grid reaches one
// step past each edge of the plate, so a place between two points, the mask's coarser reads and the breath's few
// pixels leave the plate clear of a rim rather than touching it.
const GRID = 2;

// How much of a plate lies on the figures' outer rims at rest (docs/art/storyboards/movement.md, "A critical's word"):
// the points of the plate, on a grid, where a rim's picture is opaque. The rim is the figure's own image grown about its
// feet, so the measure reads each picture's alpha, once a picture.
export class RimCover {
  private readonly masks = new Map<string, Mask | null>();

  constructor(private readonly scene: Phaser.Scene) {}

  covers(figures: Iterable<Standing>, plate: Plate) {
    let points = 0;
    for (const figure of figures) if (figure.alive) points += this.figureCover(figure, plate);
    return points;
  }

  // The grid's points on one figure's outer rim at rest.
  private figureCover(figure: Standing, plate: Plate) {
    const { image } = figure, mask = this.mask(image);
    if (!mask) return 0;
    const scale = figure.scale * RIM_GROWTH;
    const drawn = { originX: image.originX, originY: image.originY, width: image.width, height: image.height, flipped: image.flipX };
    let points = 0;
    for (let x = plate.left - GRID; x <= plate.right + GRID; x += GRID) for (let y = plate.top - GRID; y <= plate.bottom + GRID; y += GRID) {
      const { u, v } = textureAt(x - figure.home.x, y - figure.home.y - RIM_DROP, scale, drawn);
      if (u >= 0 && v >= 0 && u < image.width && v < image.height
        && mask.alpha[Math.floor(v * mask.height / image.height) * mask.width + Math.floor(u * mask.width / image.width)] > OPAQUE) points++;
    }
    return points;
  }

  private mask(image: Phaser.GameObjects.Image): Mask | null {
    const key = `${image.texture.key}/${image.frame.name}`;
    if (this.masks.has(key)) return this.masks.get(key)!;
    let mask: Mask | null = null;
    try {
      const frame = image.frame, width = Math.max(1, Math.round(frame.cutWidth / SHRINK)), height = Math.max(1, Math.round(frame.cutHeight / SHRINK));
      const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, 0, 0, width, height);
      const data = context.getImageData(0, 0, width, height).data, alpha = new Uint8ClampedArray(width * height);
      for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
      mask = { alpha, width, height };
    } catch { /* A picture the page cannot read leaves the word where it would stand without the measure. */ }
    this.masks.set(key, mask);
    return mask;
  }
}
