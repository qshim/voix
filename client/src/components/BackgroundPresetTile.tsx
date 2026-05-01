import type { CSSProperties } from 'react';
import type { BackgroundPresetKind } from '@shared/types';

function swatchStyle(kind: BackgroundPresetKind): CSSProperties {
  switch (kind) {
    case 'iridescence':
      return {
        backgroundColor: '#03050b',
        backgroundImage: [
          'radial-gradient(circle at 22% 28%, rgba(13, 78, 255, 0.78) 0%, rgba(13, 78, 255, 0.18) 18%, transparent 32%)',
          'radial-gradient(circle at 78% 22%, rgba(66, 126, 255, 0.7) 0%, rgba(66, 126, 255, 0.14) 16%, transparent 30%)',
          'radial-gradient(circle at 66% 74%, rgba(8, 52, 202, 0.64) 0%, rgba(8, 52, 202, 0.12) 18%, transparent 34%)',
          'conic-gradient(from 220deg at 42% 44%, #01030a 0deg, #07142f 84deg, #0f4ed8 156deg, #07162d 238deg, #01030a 360deg)',
        ].join(', '),
      };
    case 'particles': {
      return {
        backgroundColor: '#07111a',
        backgroundImage: [
          'radial-gradient(120% 90% at 14% 22%, transparent 0 39%, rgba(111, 149, 198, 0.38) 40% 41%, transparent 42% 48%, rgba(111, 149, 198, 0.26) 49% 50%, transparent 51%)',
          'radial-gradient(100% 80% at 72% 30%, transparent 0 32%, rgba(122, 164, 214, 0.34) 33% 34%, transparent 35% 42%, rgba(122, 164, 214, 0.22) 43% 44%, transparent 45%)',
          'radial-gradient(120% 90% at 34% 78%, transparent 0 37%, rgba(92, 133, 182, 0.32) 38% 39%, transparent 40% 48%, rgba(92, 133, 182, 0.2) 49% 50%, transparent 51%)',
          'linear-gradient(118deg, transparent 46%, rgba(168, 198, 232, 0.18) 47%, rgba(168, 198, 232, 0.18) 48%, transparent 49%)',
          'linear-gradient(26deg, transparent 50%, rgba(168, 198, 232, 0.14) 51%, rgba(168, 198, 232, 0.14) 52%, transparent 53%)',
          'radial-gradient(circle at 18% 28%, rgba(196, 220, 242, 0.86) 0 1.5px, transparent 2.5px)',
          'radial-gradient(circle at 74% 34%, rgba(196, 220, 242, 0.8) 0 1.5px, transparent 2.5px)',
          'radial-gradient(circle at 30% 74%, rgba(196, 220, 242, 0.76) 0 1.5px, transparent 2.5px)',
        ].join(', '),
      };
    }
    case 'grainient':
      return {
        backgroundColor: '#04070d',
        backgroundImage: [
          'radial-gradient(ellipse at 26% 34%, rgba(95, 122, 170, 0.78) 0%, rgba(95, 122, 170, 0.22) 24%, transparent 52%)',
          'radial-gradient(ellipse at 72% 38%, rgba(56, 82, 122, 0.8) 0%, rgba(56, 82, 122, 0.2) 20%, transparent 48%)',
          'radial-gradient(ellipse at 56% 72%, rgba(110, 138, 186, 0.46) 0%, rgba(110, 138, 186, 0.08) 18%, transparent 42%)',
          'linear-gradient(136deg, #04070d 0%, #0f1b31 40%, #2d4263 72%, #05070d 100%)',
        ].join(', '),
      };
    case 'darkVeil':
      return {
        backgroundColor: '#02060c',
        backgroundImage: [
          'radial-gradient(160% 90% at 18% 84%, transparent 0 52%, rgba(33, 67, 87, 0.88) 53% 57%, transparent 58%)',
          'radial-gradient(160% 90% at 78% 10%, transparent 0 48%, rgba(19, 49, 67, 0.82) 49% 54%, transparent 55%)',
          'radial-gradient(160% 90% at 52% 52%, transparent 0 46%, rgba(44, 88, 114, 0.56) 47% 50%, transparent 51%)',
          'linear-gradient(166deg, #02060c 0%, #09131d 38%, #173245 70%, #08101a 100%)',
        ].join(', '),
      };
    case 'solidBlack':
      return { background: '#0a0a0a' };
    case 'solidWhite':
      return { background: '#ffffff' };
    case 'customImage':
    case 'customVideo':
      return {
        background: 'linear-gradient(145deg, #1e1e2f 0%, #2a2a40 55%, #3d3d5c 100%)',
      };
    default:
      return { background: '#2a2a2a' };
  }
}

function isLightLabel(kind: BackgroundPresetKind): boolean {
  return kind === 'solidWhite' || kind === 'customImage' || kind === 'customVideo';
}

function labelStyleFor(kind: BackgroundPresetKind, lightUi: boolean): CSSProperties {
  const lightLabel = isLightLabel(kind);
  if (lightUi) {
    return {
      color: '#0f172a',
      background: 'rgba(255, 255, 255, 0.45)',
    };
  }
  return {
    color: lightLabel ? 'var(--gen-text)' : '#f8fafc',
    background: lightLabel ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.25)',
  };
}

export function BackgroundPresetTile({
  kind,
  label,
  selected,
  onClick,
  lightUi = false,
}: {
  kind: BackgroundPresetKind;
  label: string;
  selected: boolean;
  onClick: () => void;
  /** Morning / light panel: dark labels + no brightness hover washout */
  lightUi?: boolean;
}) {
  const tileClass = [
    'gen-bg-preset-tile',
    lightUi ? 'gen-bg-preset-tile--light' : '',
    selected ? 'gen-bg-preset-tile--selected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type="button" onClick={onClick} title={label} className={tileClass}>
      <span className="gen-bg-preset-tile__swatch" style={swatchStyle(kind)} aria-hidden />
      {kind === 'customImage' && (
        <span className="gen-bg-preset-tile__frame" aria-hidden />
      )}
      <span className="gen-bg-preset-tile__label" style={labelStyleFor(kind, lightUi)}>
        {label}
      </span>
    </button>
  );
}
