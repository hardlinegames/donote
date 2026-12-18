import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { resolveAssetUrl } from '../lib/storage';
import { useT } from '../i18n/useT';

interface AssetImageProps {
  assetKey: string;
  alt: string;
  className?: string;
  draggable?: boolean;
  onLoaded?: (width: number, height: number) => void;
}

export function AssetImage({ assetKey, alt, className, draggable = false, onLoaded }: AssetImageProps) {
  const t = useT();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setUrl(null);
    setFailed(false);
    resolveAssetUrl(assetKey)
      .then((resolved) => {
        if (active) setUrl(resolved);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [assetKey]);

  if (failed) {
    return (
      <div className={`asset-missing ${className ?? ''}`} role="img" aria-label={alt}>
        <ImageOff size={20} strokeWidth={1.7} aria-hidden="true" />
        <span>{t('items.imageMissing')}</span>
      </div>
    );
  }

  if (!url) {
    return <div className={`asset-placeholder ${className ?? ''}`} aria-hidden="true" />;
  }

  return (
    <img
      src={url}
      alt={alt}
      className={className}
      draggable={draggable}
      onError={() => setFailed(true)}
      onLoad={(event) => onLoaded?.(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
    />
  );
}
