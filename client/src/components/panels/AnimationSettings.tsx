import { useState } from 'react';
import { usePresentationStore } from '../../stores/presentationStore';
import { IconChevronRight, IconChevronDown } from '../icons';
import { MOTION_PRESETS, PRESET_FOLD_TRIGGER_STYLE, SECTION_CONTAINER_STYLE } from './constants';

export function AnimationSettings({ isNight }: { isNight: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const { presentation, currentSlideIndex, selectedTemplateBlockId, updateSlide } = usePresentationStore();
  const currentSlide = presentation?.slides[currentSlideIndex];
  const selectedBlock = (currentSlide?.templateTextBlocks ?? []).find((block) => block.id === selectedTemplateBlockId);

  const applySelectedBlockMotion = (patch: {
    motionPreset?: string;
    motionIntensity?: number;
    motionSpeed?: number;
  }) => {
    if (!currentSlide || !selectedTemplateBlockId) return;
    updateSlide(currentSlideIndex, {
      templateTextBlocks: (currentSlide.templateTextBlocks ?? []).map((block) => (
        block.id === selectedTemplateBlockId
          ? { ...block, ...patch, motionNonce: (block.motionNonce ?? 0) + 1 }
          : block
      )),
    });
  };

  const currentMotionPreset = selectedBlock?.motionPreset ?? 'none';
  const currentMotionIntensity = Number(selectedBlock?.motionIntensity ?? 1);
  const currentMotionSpeed = Number(selectedBlock?.motionSpeed ?? 1);

  return (
    <div style={SECTION_CONTAINER_STYLE(isNight)}>
      <button
        type="button"
        className="gen-subtle-hover"
        onClick={() => setIsOpen((v) => !v)}
        style={PRESET_FOLD_TRIGGER_STYLE}
        title={isOpen ? 'Collapse' : 'Expand'}
        aria-expanded={isOpen}
      >
        <div className="gen-label" style={{ marginBottom: 0, opacity: 0.8 }}>Animation</div>
        <span style={{ color: 'var(--gen-text-sub)', display: 'flex', alignItems: 'center' }} aria-hidden="true">
          {isOpen ? <IconChevronDown size={12} /> : <IconChevronRight size={12} />}
        </span>
      </button>
      {isOpen && (
        <div style={{ borderTop: '1px solid var(--gen-border)', padding: 8, display: 'grid', gap: 8 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
            {MOTION_PRESETS.map((motion) => (
              <button
                key={motion.id}
                type="button"
                onClick={() => applySelectedBlockMotion({ motionPreset: motion.id })}
                style={{
                  height: 26,
                  border: currentMotionPreset === motion.id ? '1px solid #5f9dff' : '1px solid var(--gen-border)',
                  background: 'var(--gen-btn-muted-bg)',
                  color: 'var(--gen-btn-muted-text)',
                  fontSize: 10,
                  cursor: selectedTemplateBlockId ? 'pointer' : 'default',
                  opacity: selectedTemplateBlockId ? 1 : 0.66,
                }}
              >
                {motion.label}
              </button>
            ))}
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            <div>
              <div className="gen-label" style={{ marginBottom: 3 }}>
                Motion Intensity · {currentMotionIntensity.toFixed(2)}
              </div>
              <input
                className="bg-param-slider"
                type="range"
                min={0.4}
                max={2}
                step={0.05}
                value={currentMotionIntensity}
                disabled={!selectedTemplateBlockId}
                onChange={(e) => applySelectedBlockMotion({ motionIntensity: Number(e.target.value) })}
                style={{
                  width: '100%',
                  accentColor: '#5f9dff',
                  opacity: selectedTemplateBlockId ? 1 : 0.5,
                  ['--slider-fill' as string]: `${((currentMotionIntensity - 0.4) / 1.6) * 100}%`,
                }}
              />
            </div>
            <div>
              <div className="gen-label" style={{ marginBottom: 3 }}>
                Motion Speed · {currentMotionSpeed.toFixed(2)}
              </div>
              <input
                className="bg-param-slider"
                type="range"
                min={0.5}
                max={2}
                step={0.05}
                value={currentMotionSpeed}
                disabled={!selectedTemplateBlockId}
                onChange={(e) => applySelectedBlockMotion({ motionSpeed: Number(e.target.value) })}
                style={{
                  width: '100%',
                  accentColor: '#5f9dff',
                  opacity: selectedTemplateBlockId ? 1 : 0.5,
                  ['--slider-fill' as string]: `${((currentMotionSpeed - 0.5) / 1.5) * 100}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
