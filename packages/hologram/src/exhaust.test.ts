import { afterEach, expect, it, vi } from 'vitest';
import { paintExhausts, type ExhaustPlume } from './exhaust';
import type { Vec3 } from './projection';

afterEach(() => vi.unstubAllGlobals());

it('clips emission per ray while preserving the exposed part of a plume', () => {
  class Tile {
    constructor(public width: number, public height: number) {}
    getContext() {
      return {
        createImageData: (width: number, height: number) => ({width,height,data:new Uint8ClampedArray(width*height*4)}),
        putImageData: (image: ImageData) => { this.image=image; },
      };
    }
    image!: ImageData;
  }
  vi.stubGlobal('OffscreenCanvas',Tile);
  const alpha = new Uint8Array(100*100);
  const target = {
    save() {}, restore() {}, getTransform: () => ({a:1}),
    drawImage: (tile: Tile, _sx: number, _sy: number, w: number, h: number, x: number, y: number) => {
      for(let j=0;j<h;j++) for(let i=0;i<w;i++) alpha[(y+j)*100+x+i]=tile.image.data[4*(j*tile.image.width+i)+3]!;
    },
  } as unknown as CanvasRenderingContext2D;
  const draw = (origin: Vec3, tail: Vec3, depth: (x: number, y: number) => number, intensity=1) => {
    alpha.fill(0);
    const jet: ExhaustPlume = {vertex:0,tail,aperture:[.12,.11],intensity};
    paintExhausts(target,100,100,[origin],1,{yaw:0,pitch:0,distance:4,focal:240},50,50,[jet],.5,depth);
  };
  draw([-.6,0,.2],[1.2,0,0],x => x>=42 && x<57 ? 3.7 : Infinity);
  expect(alpha[50*100+30]).toBeGreaterThan(40);
  expect(alpha[50*100+68]).toBeGreaterThan(10);
  for(let y=0;y<100;y++) expect(alpha.slice(y*100+42,y*100+57).every(v=>v===0)).toBe(true);

  draw([-.4,0,-.3],[.8,0,.6],()=>4);
  expect(alpha[50*100+36]).toBeGreaterThan(40);
  expect(alpha[50*100+64]).toBe(0);

  draw([0,0,.3],[0,0,1],()=>4);
  expect(alpha.some(Boolean)).toBe(false);
  draw([0,0,-.3],[0,0,1],()=>4);
  expect(alpha[50*100+50]).toBeGreaterThan(100);
  draw([0,0,-.3],[0,0,1],()=>4,0);
  expect(alpha.some(Boolean)).toBe(false);
});
