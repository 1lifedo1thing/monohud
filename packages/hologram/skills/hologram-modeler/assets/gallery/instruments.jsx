import React, { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@monohud/react';

export function Drawing({ paint, ...props }) {
  const canvas = useRef(null);
  const latest = useRef(paint);
  latest.current = paint;
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => latest.current(canvas.current));
    observer.observe(canvas.current);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => { paint(canvas.current); }, [paint]);
  return <canvas ref={canvas} aria-hidden="true" {...props} />;
}

export function ModelDownload({ model, filename, label, compact = false }) {
  const [url, setUrl] = useState('');
  useLayoutEffect(() => {
    const file = URL.createObjectURL(new Blob([JSON.stringify(model)], { type:'application/json' }));
    setUrl(file);
    return () => URL.revokeObjectURL(file);
  }, [model]);
  return <Button id={compact ? undefined : 'download'} size={compact ? 'sm' : 'md'} variant={compact ? 'ghost' : 'primary'}
    nativeButton={false} render={<a href={url} download={filename + '.json'} />}
    aria-label={'Download ' + label + ' model as JSON'}>{compact ? '↓ JSON' : 'Download JSON'}</Button>;
}
