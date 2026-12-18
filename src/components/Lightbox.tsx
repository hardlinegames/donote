import { useCallback, useEffect, useRef, useState } from 'react';
import { ImageOff, Maximize, Minus, Plus, X } from 'lucide-react';
import type { ImageItem } from '../lib/types';
import { clamp, formatBytes, formatDimensions } from '../lib/format';
import { resolveAssetUrl } from '../lib/storage';
import { useT } from '../i18n/useT';

interface LightboxProps {
  item: ImageItem;
  onClose: () => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

export function Lightbox({ item, onClose }: LightboxProps) {
  const t = useT();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dims, setDims] = useState({ width: item.naturalWidth, height: item.naturalHeight });
  const stageRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  const reset = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const zoomTo = useCallback((next: number) => {
    const clamped = clamp(next, MIN_ZOOM, MAX_ZOOM);
    setZoom(clamped);
    if (clamped <= 1) setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    let active = true;
    setUrl(null);
    setFailed(false);
    setDims({ width: item.naturalWidth, height: item.naturalHeight });
    reset();
    resolveAssetUrl(item.assetKey)
      .then((resolved) => {
        if (active) setUrl(resolved);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [item.assetKey, item.naturalWidth, item.naturalHeight, reset]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        setZoom((current) => clamp(current * 1.25, MIN_ZOOM, MAX_ZOOM));
      } else if (event.key === '-') {
        event.preventDefault();
        setZoom((current) => {
          const next = clamp(current / 1.25, MIN_ZOOM, MAX_ZOOM);
          if (next <= 1) setPan({ x: 0, y: 0 });
          return next;
        });
      } else if (event.key === '0') {
        event.preventDefault();
        reset();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, reset]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * 0.0016);
      setZoom((current) => {
        const next = clamp(current * factor, MIN_ZOOM, MAX_ZOOM);
        if (next <= 1) setPan({ x: 0, y: 0 });
        return next;
      });
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, []);

  const showActualSize = () => {
    const image = imageRef.current;
    if (!image || !image.clientWidth || !dims.width) return;
    zoomTo(dims.width / image.clientWidth);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || zoom <= 1) return;
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = { ...pan };
    setDragging(true);
    const onMove = (moveEvent: PointerEvent) => {
      setPan({ x: origin.x + (moveEvent.clientX - startX), y: origin.y + (moveEvent.clientY - startY) });
    };
    const onUp = () => {
      setDragging(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const percent = Math.round(zoom * 100);
  const width = dims.width || item.naturalWidth;
  const height = dims.height || item.naturalHeight;

  return (
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={t('misc.lightboxAria', { name: item.name })}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <header className="lightbox-head">
        <div className="lightbox-title">
          <span className="lightbox-name">{item.name}</span>
          <span className="lightbox-meta">
            {t('misc.lightboxMeta', { dims: formatDimensions(width, height), size: formatBytes(item.bytes) })}
          </span>
        </div>
        <button type="button" className="lightbox-icon-btn" onClick={onClose} aria-label={t('misc.lightboxClose')} title={t('misc.closeTitle')}>
          <X size={20} strokeWidth={2} />
        </button>
      </header>

      <div
        ref={stageRef}
        className={`lightbox-stage ${zoom > 1 ? 'can-pan' : ''} ${dragging ? 'is-dragging' : ''}`}
        onPointerDown={onPointerDown}
        onDoubleClick={() => {
          if (zoom === 1) zoomTo(2);
          else reset();
        }}
      >
        {failed && (
          <div className="lightbox-failed">
            <ImageOff size={28} strokeWidth={1.6} aria-hidden="true" />
            <span>{t('misc.lightboxMissing')}</span>
          </div>
        )}
        {!failed && url && (
          <img
            ref={imageRef}
            className="lightbox-image"
            src={url}
            alt={item.caption || item.name}
            draggable={false}
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
            onLoad={(event) => {
              const element = event.currentTarget;
              if (!width || !height) {
                setDims({ width: element.naturalWidth, height: element.naturalHeight });
              }
            }}
            onError={() => setFailed(true)}
          />
        )}
        {!failed && !url && <div className="lightbox-loading">{t('misc.lightboxLoading')}</div>}
      </div>

      <footer className="lightbox-foot">
        <div className="lightbox-zoom">
          <button
            type="button"
            className="lightbox-icon-btn"
            onClick={() => zoomTo(zoom / 1.25)}
            disabled={zoom <= MIN_ZOOM}
            aria-label={t('misc.lightboxZoomOut')}
            title={t('misc.lightboxZoomOutTitle')}
          >
            <Minus size={17} strokeWidth={2} />
          </button>
          <span className="lightbox-percent" aria-live="polite">
            {percent} %
          </span>
          <button
            type="button"
            className="lightbox-icon-btn"
            onClick={() => zoomTo(zoom * 1.25)}
            disabled={zoom >= MAX_ZOOM}
            aria-label={t('misc.lightboxZoomIn')}
            title={t('misc.lightboxZoomInTitle')}
          >
            <Plus size={17} strokeWidth={2} />
          </button>
          <span className="lightbox-divider" aria-hidden="true" />
          <button type="button" className="lightbox-text-btn" onClick={showActualSize} title={t('misc.lightboxActualTitle')}>
            <Maximize size={14} strokeWidth={2} aria-hidden="true" />
            1:1
          </button>
          <button type="button" className="lightbox-text-btn" onClick={reset} disabled={zoom === 1}>
            {t('misc.lightboxFit')}
          </button>
        </div>
        <span className="lightbox-hint">{t('misc.lightboxHint')}</span>
      </footer>
    </div>
  );
}
