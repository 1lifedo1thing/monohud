import type { Vec3, WireModel } from '@monohud/hologram';

export interface GalleryEntry {
  id: string;
  name: string;
  role?: string;
  feature?: string;
  landmarks?: ReadonlyArray<readonly [label: string, point: Vec3]>;
  model: WireModel | string;
  study?: {
    title: string;
    control: string;
    description?: string;
    initial?: number;
    stops: ReadonlyArray<readonly [progress: number, label: string]>;
    views: ReadonlyArray<{
      label: string;
      angle: number;
      elevation?: number;
      projection?: 'top';
      trace?: readonly [label: string, vertex: number];
      lights?: ReadonlyArray<{ vertex: number; arcTo?: number; tail?: Vec3 | { from: number; length: number }; aperture?: readonly [number, number]; keys: ReadonlyArray<readonly [progress: number, intensity: number]> }>;
      id?: string;
      model?: WireModel | string;
    }>;
  };
}

/** Return an offline HTML gallery. Relative model paths resolve from baseDir. */
export function renderGallery(entries: readonly GalleryEntry[], options?: { baseDir?: string; overviewFirst?: boolean; initialStudy?: string }): Promise<string>;
