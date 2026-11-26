'use client';
import * as React from 'react';
import { drawHologram, wireModel, type HologramOptions, type ModelName, type WireModel } from '@monohud/hologram';

export type HologramProps = Omit<React.ComponentPropsWithoutRef<'canvas'>, 'width' | 'height'> & {
  model: ModelName | WireModel;
  label: string;
  integrity?: number;
  damageColor?: string;
  animate?: boolean;
  time?: number;
  fit?: HologramOptions['fit'];
  pitch?: number;
  progress?: number;
  projector?: boolean;
  exhausts?: HologramOptions['exhausts'];
};

/** A standalone turntable. Supply CSS dimensions through style. */
export function Hologram({
  model, label, color = '#ededed', damageColor = '#ff695b', integrity = 1, animate = true,
  time, fit, pitch, progress, projector, exhausts, style, ...props
}: HologramProps) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const wire = typeof model === 'string' ? wireModel(model) : model;
  const born = React.useRef(0);
  const options = React.useRef({ time, fit, pitch, progress, projector, exhausts });
  options.current = { time, fit, pitch, progress, projector, exhausts };
  const repaint = React.useRef<(() => void) | null>(null);
  const controlled = time !== undefined;
  React.useEffect(() => { born.current = performance.now(); }, [wire]);
  React.useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = true;
    let frame = 0;
    let width = 0;
    let height = 0;
    let ratio = 1;

    const paint = (time: number) => {
      frame = 0;
      if (!width || !height || !visible || document.hidden) return;
      const moving = animate && !reduced.matches && !controlled;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawHologram(context, width, height, options.current.time ?? (moving ? time : 0), {
        fit: options.current.fit, pitch:options.current.pitch, progress: options.current.progress, projector: options.current.projector,
        model: wire, color, damageColor, integrity, exhausts:options.current.exhausts, age: moving ? time - born.current : 1000,
      });
      if (moving) frame = requestAnimationFrame(paint);
    };
    const refresh = () => {
      cancelAnimationFrame(frame);
      paint(performance.now());
    };
    repaint.current = refresh;
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      refresh();
    };
    const size = new ResizeObserver(resize);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      refresh();
    });
    size.observe(canvas);
    visibility.observe(canvas);
    reduced.addEventListener('change', refresh);
    document.addEventListener('visibilitychange', refresh);
    resize();
    return () => {
      repaint.current = null;
      cancelAnimationFrame(frame);
      size.disconnect();
      visibility.disconnect();
      reduced.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [wire, animate, controlled, color, damageColor, integrity]);

  React.useEffect(() => { repaint.current?.(); }, [time, fit, pitch, progress, projector, exhausts]);

  return <canvas {...props} ref={ref} role="img" aria-label={label} style={{ display: 'block', width: '100%', height: 180, ...style }} />;
}
