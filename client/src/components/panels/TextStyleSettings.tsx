import { useEffect, useState } from 'react';
import { IconChevronRight, IconChevronDown } from '../icons';
import { usePresentationStore } from '../../stores/presentationStore';
import { PRESET_FOLD_TRIGGER_STYLE, SECTION_CONTAINER_STYLE } from './constants';

function getHierarchyStyles(isNight: boolean) {
  const textColor = isNight ? '#f5f7ff' : '#111111';
  const subColor = isNight ? '#c1c3c9' : '#4a4a4a';
  const detailColor = isNight ? 'rgba(245, 247, 255, 0.9)' : 'rgba(15, 23, 42, 0.78)';
  return [
    { level: 'H1', label: 'Title', fontSize: 'clamp(42px, 6vw, 82px)', applyFontSize: 68, fontWeight: 200, letterSpacing: '-0.03em', lineHeight: 1.02, color: textColor },
    { level: 'H2', label: 'Section Heading', fontSize: 'clamp(28px, 3.6vw, 48px)', applyFontSize: 40, fontWeight: 300, letterSpacing: '-0.02em', lineHeight: 1.1, color: textColor },
    { level: 'H3', label: 'Lead Statement', fontSize: '20px', applyFontSize: 20, fontWeight: 300, letterSpacing: '0.02em', lineHeight: 1.3, color: subColor },
    { level: 'H4', label: 'Subsection', fontSize: '18px', applyFontSize: 18, fontWeight: 500, letterSpacing: '0.01em', lineHeight: 1.4, color: textColor },
    { level: 'H5', label: 'Support Line', fontSize: '16px', applyFontSize: 16, fontWeight: 500, letterSpacing: '0.02em', lineHeight: 1.45, color: subColor },
    { level: 'H6', label: 'Body Strong', fontSize: '14px', applyFontSize: 14, fontWeight: 500, letterSpacing: '0.03em', lineHeight: 1.5, color: subColor },
    { level: 'H7', label: 'Caption', fontSize: '12px', applyFontSize: 12, fontWeight: 500, letterSpacing: '0.08em', lineHeight: 1.45, color: detailColor },
    { level: 'H8', label: 'Micro Label', fontSize: '10px', applyFontSize: 10, fontWeight: 600, letterSpacing: '0.14em', lineHeight: 1.4, color: detailColor },
  ] as const;
}

export function TextStyleSettings({ isNight }: { isNight: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState<string>('H1');
  const hierarchyStyles = getHierarchyStyles(isNight);
  const { presentation, currentSlideIndex, selectedTemplateBlockId, updateSlide } = usePresentationStore();
  const currentSlide = presentation?.slides[currentSlideIndex];
  const selectedBlock = (currentSlide?.templateTextBlocks ?? []).find((block) => block.id === selectedTemplateBlockId);

  useEffect(() => {
    if (selectedBlock?.hierarchyLevel) {
      setSelectedLevel(selectedBlock.hierarchyLevel);
    }
  }, [selectedBlock?.hierarchyLevel]);

  const applyHierarchyStyle = (level: typeof hierarchyStyles[number]['level']) => {
    if (!currentSlide || !selectedTemplateBlockId) return;
    const stylePreset = hierarchyStyles.find((item) => item.level === level);
    if (!stylePreset) return;
    setSelectedLevel(level);
    updateSlide(currentSlideIndex, {
      templateTextBlocks: (currentSlide.templateTextBlocks ?? []).map((block) => (
        block.id === selectedTemplateBlockId
          ? {
            ...block,
            hierarchyLevel: stylePreset.level,
            fontSize: stylePreset.applyFontSize,
            fontWeight: stylePreset.fontWeight,
            lineHeight: stylePreset.lineHeight,
            letterSpacing: stylePreset.letterSpacing,
          }
          : block
      )),
    });
  };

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
        <div className="gen-label" style={{ marginBottom: 0, opacity: 0.8 }}>Typography</div>
        <span style={{ color: 'var(--gen-text-sub)', display: 'flex', alignItems: 'center' }} aria-hidden="true">
          {isOpen ? <IconChevronDown size={12} /> : <IconChevronRight size={12} />}
        </span>
      </button>
      {isOpen && (
        <div style={{ borderTop: '1px solid var(--gen-border)', padding: 8, display: 'grid', gap: 8 }}>
          <div style={{ display: 'grid', gap: 6 }}>
            {hierarchyStyles.map((item) => (
              <button
                type="button"
                key={item.level}
                onClick={() => applyHierarchyStyle(item.level)}
                className="gen-subtle-hover"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '58px minmax(0, 1fr)',
                  gap: 10,
                  alignItems: 'center',
                  width: '100%',
                  padding: '10px 12px',
                  border: selectedLevel === item.level ? '1px solid #5f9dff' : '1px solid var(--gen-border)',
                  background: selectedLevel === item.level ? 'var(--gen-btn-active-bg)' : 'var(--gen-btn-muted-bg)',
                  cursor: selectedTemplateBlockId ? 'pointer' : 'default',
                  textAlign: 'left',
                  opacity: selectedTemplateBlockId ? 1 : 0.66,
                }}
              >
                <span className="gen-label" style={{ marginBottom: 0, color: 'var(--gen-text-sub)' }}>{item.level}</span>
                <span>
                  <div
                    style={{
                      fontSize: item.fontSize,
                      fontWeight: item.fontWeight,
                      letterSpacing: item.letterSpacing,
                      lineHeight: item.lineHeight,
                      color: item.color,
                    }}
                  >
                    {item.label}
                  </div>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
