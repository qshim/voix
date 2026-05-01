import type { CSSProperties } from 'react';
import type { BackgroundPresetKind } from '@shared/types';

export type BgPaletteItem = { name: string; color: string; params: Record<string, number> };

/** Collapsed accordion row — same dimensions for Background / Gen Text / Text Style */
export const PRESET_FOLD_HEADER_STYLE: CSSProperties = {
  padding: '8px 12px',
  minHeight: 44,
  width: '100%',
  boxSizing: 'border-box',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
};

export const PRESET_FOLD_TRIGGER_STYLE: CSSProperties = {
  ...PRESET_FOLD_HEADER_STYLE,
  border: 'none',
  background: 'transparent',
  color: 'inherit',
  cursor: 'pointer',
  textAlign: 'left',
};

export const SECTION_CONTAINER_STYLE = (isNight: boolean): CSSProperties => ({
  border: '1px solid var(--gen-border)',
  background: isNight ? 'rgba(255, 255, 255, 0.03)' : 'rgba(255, 255, 255, 0.65)',
  backdropFilter: 'blur(8px)',
  borderRadius: 4,
  overflow: 'hidden',
  transition: 'all var(--gen-fast)',
  width: '100%',
  boxSizing: 'border-box',
});

export const BACKGROUND_PRESETS: Array<{
  kind: BackgroundPresetKind;
  label: string;
  params: Array<{ key: string; label: string; min: number; max: number; step: number }>;
  defaults: Record<string, number | string>;
}> = [
  {
    kind: 'iridescence',
    label: 'Iridescence',
    params: [
      { key: 'speed', label: 'Speed', min: 0, max: 2, step: 0.05 },
      { key: 'amplitude', label: 'Amplitude', min: 0, max: 0.6, step: 0.01 },
      { key: 'colorR', label: 'Black', min: 0, max: 1, step: 0.01 },
      { key: 'colorB', label: 'Blue', min: 0, max: 1, step: 0.01 },
    ],
    defaults: { speed: 0.9, amplitude: 0.08, colorR: 0.92, colorG: 0.06, colorB: 0.92 },
  },
  {
    kind: 'particles',
    label: 'TOPOLOGY',
    params: [],
    defaults: { color: 5345968, backgroundColor: 462354, scaleMobile: 1 },
  },
  {
    kind: 'grainient',
    label: 'CLOUDS',
    params: [
      { key: 'speed', label: 'Speed', min: 0.05, max: 1.2, step: 0.05 },
      { key: 'scaleMobile', label: 'Mobile Scale', min: 1, max: 8, step: 1 },
    ],
    defaults: {
      backgroundAlpha: 1,
      backgroundColor: 0x03060c,
      cloudColor: 0x4e6690,
      cloudShadowColor: 0x060a12,
      skyColor: 0x0f1b31,
      sunColor: 0x6d86b3,
      sunGlareColor: 0x314e7d,
      sunlightColor: 0x486392,
      speed: 0.32,
      scale: 3,
      scaleMobile: 5,
    },
  },
  {
    kind: 'darkVeil',
    label: 'WAVES',
    params: [
      { key: 'waveSpeed', label: 'Wave Speed', min: 0.05, max: 1.2, step: 0.05 },
      { key: 'waveHeight', label: 'Wave Height', min: 4, max: 40, step: 1 },
      { key: 'zoom', label: 'Zoom', min: 0.58, max: 1.2, step: 0.01 },
      { key: 'shininess', label: 'Shininess', min: 0, max: 60, step: 1 },
    ],
    defaults: { backgroundAlpha: 1, backgroundColor: 0, color: 2041641, waveHeight: 26, waveSpeed: 0.4, zoom: 0.6718990284317816, shininess: 30, scaleMobile: 1 },
  },
];

export const BG_PALETTES: Partial<Record<BackgroundPresetKind, BgPaletteItem[]>> = {
  darkVeil: [
    { name: 'Dark Veil', color: '#1f2629', params: { color: 2041641 } },
    { name: 'Steel Blue', color: '#36547d', params: { color: 3552381 } },
    { name: 'Night Cyan', color: '#174d67', params: { color: 1525095 } },
    { name: 'Slate Black', color: '#2a3138', params: { color: 2761016 } },
  ],
  grainient: [
    { name: 'Midnight Front', color: '#314566', params: { skyColor: 0x0f1b31, cloudColor: 0x4e6690, cloudShadowColor: 0x060a12, sunColor: 0x6d86b3, sunGlareColor: 0x314e7d, sunlightColor: 0x486392 } },
    { name: 'Deep Storm', color: '#263954', params: { skyColor: 0x0b1527, cloudColor: 0x41597f, cloudShadowColor: 0x04070f, sunColor: 0x5874a2, sunGlareColor: 0x263f6b, sunlightColor: 0x3e5882 } },
    { name: 'Blue Eclipse', color: '#3a5481', params: { skyColor: 0x12213d, cloudColor: 0x5c79ab, cloudShadowColor: 0x070c16, sunColor: 0x7b98c9, sunGlareColor: 0x365789, sunlightColor: 0x5572a4 } },
    { name: 'Night Overcast', color: '#203048', params: { skyColor: 0x09111f, cloudColor: 0x39506f, cloudShadowColor: 0x03060c, sunColor: 0x4e678f, sunGlareColor: 0x1f3558, sunlightColor: 0x30496d } },
  ],
  particles: [
    { name: 'Night Grid', color: '#517fb0', params: { color: 5345968, backgroundColor: 462354 } },
    { name: 'Cold Steel', color: '#688fb4', params: { color: 6858676, backgroundColor: 593686 } },
    { name: 'Ice Indigo', color: '#6f8cd7', params: { color: 7312599, backgroundColor: 396574 } },
    { name: 'Deep Cyan', color: '#4b97b8', params: { color: 4954040, backgroundColor: 199957 } },
  ],
  iridescence: [
    { name: 'Black Blue', color: '#0f4fd8', params: { colorR: 0.92, colorG: 0.06, colorB: 0.92 } },
    { name: 'Deep Cobalt', color: '#1564ff', params: { colorR: 0.88, colorG: 0.08, colorB: 1.0 } },
    { name: 'Night Current', color: '#2157b8', params: { colorR: 0.96, colorG: 0.08, colorB: 0.82 } },
    { name: 'Blue Void', color: '#2e75de', params: { colorR: 0.9, colorG: 0.1, colorB: 0.96 } },
  ],
};

export const MOTION_PRESETS: Array<{ id: string; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'shinyText', label: 'Shiny Text' },
  { id: 'blurText', label: 'Blur Text' },
  { id: 'gradientText', label: 'Gradient Text' },
  { id: 'scrollFloat', label: 'Scroll Float' },
  { id: 'splitText', label: 'Split Text' },
  { id: 'textType', label: 'Text Type' },
  { id: 'variableProximity', label: 'Variable Proximity' },
];

export const sizeOptions = [
  { label: '14px', scale: 0.72 },
  { label: '16px', scale: 0.82 },
  { label: '18px', scale: 0.92 },
  { label: '20px', scale: 1.0 },
];

export const fontOptions = ['Pretendard', 'Inter', 'Noto Sans KR', 'SUIT', 'IBM Plex Sans KR'];

export const fontWeightOptions: Array<{ label: 'Light' | 'Medium' | 'Bold'; value: 300 | 500 | 700 }> = [
  { label: 'Light', value: 300 },
  { label: 'Medium', value: 500 },
  { label: 'Bold', value: 700 },
];

export const hyundaiPalette = ['#FFFFFF', '#002C5F', '#005BAC', '#4A90E2', '#00AAD2', '#0B1F3A', '#111111', '#2D2D2D', '#6B7280', '#D9DDE3'];

export const ALL_BUNDLED_ASSET_FILES = [
  'hyundai-logo-primary.svg',
  'hyundai-logo-white.svg',
  'icon-home-outline.svg',
  'icon-home-filled.svg',
  'icon-arrow-left.svg',
  'icon-arrow-right.svg',
  'icon-voice-wave.svg',
  'icon-export.svg',
  'icon-edit-pencil.svg',
  'brand-symbol-h.svg',
];
