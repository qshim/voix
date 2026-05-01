import { Reorder } from 'motion/react';
import type { Presentation, Slide } from '@shared/types';
import { slideRailPreviewSubtitle } from './utils/templateHelpers';

interface SlideRailProps {
  presentation: Presentation;
  currentSlideIndex: number;
  isNight: boolean;
  uiSurface: string;
  uiBorder: string;
  uiSurfaceStrong: string;
  uiPanelShadow: string;
  handleReorder: (newSlides: Slide[]) => void;
  goToSlide: (index: number) => void;
  deleteSlide: (index: number) => void;
  addSlide: (options?: Partial<Slide>) => void;
}

export function SlideRail({
  presentation,
  currentSlideIndex,
  isNight,
  uiSurface,
  uiBorder,
  uiSurfaceStrong,
  uiPanelShadow,
  handleReorder,
  goToSlide,
  deleteSlide,
  addSlide,
}: SlideRailProps) {
  const slide = presentation.slides[currentSlideIndex];

  return (
    <div
      className="w-[136px] shrink-0 min-h-0 flex flex-col overflow-hidden"
      style={{
        height: 'calc(100vh - 52px)',
        maxHeight: 'calc(100vh - 52px)',
        position: 'relative',
        background: uiSurface,
        borderRight: uiBorder,
        backdropFilter: isNight ? 'blur(10px)' : 'none',
        boxShadow: uiPanelShadow,
      }}
    >
      <div
        className="min-h-0 flex-1 overflow-y-auto no-scrollbar"
        style={{ overscrollBehavior: 'contain', padding: '8px 6px 78px', WebkitOverflowScrolling: 'touch' }}
      >
        <Reorder.Group axis="y" values={presentation.slides} onReorder={handleReorder}>
          {presentation.slides.map((s, i) => (
            <Reorder.Item
              key={s.id}
              value={s}
              onClick={() => goToSlide(i)}
              style={{
                padding: 0,
                border: 'none',
                borderRadius: 0,
                marginBottom: 4,
                background: 'transparent',
                cursor: 'grab',
                listStyle: 'none',
              }}
            >
              <div
                style={{
                  width: '100%',
                  aspectRatio: '16 / 9',
                  border: i === currentSlideIndex
                    ? '1px solid #5f9dff'
                    : isNight
                      ? '1px solid #303646'
                      : '1px solid #c5cad4',
                  borderRadius: 6,
                  background: isNight
                    ? 'linear-gradient(180deg, rgba(17,18,22,0.92) 0%, rgba(12,13,16,0.95) 100%)'
                    : '#ffffff',
                  padding: 6,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-start',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: 5,
                    left: 5,
                    minWidth: 18,
                    height: 18,
                    padding: '0 5px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: isNight ? 'rgba(8,12,20,0.82)' : 'rgba(245,247,250,0.92)',
                    border: isNight ? '1px solid rgba(255,255,255,0.12)' : '1px solid rgba(17,24,39,0.12)',
                    color: isNight ? '#d7def3' : '#334155',
                    fontSize: 9,
                    fontWeight: 600,
                    lineHeight: 1,
                    letterSpacing: '0.02em',
                    zIndex: 1,
                  }}
                >
                  {i + 1}
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (presentation.slides.length > 1) deleteSlide(i);
                  }}
                  title="Delete slide"
                  style={{
                    position: 'absolute',
                    top: 4,
                    right: 4,
                    width: 18,
                    height: 18,
                    border: 'none',
                    background: 'transparent',
                    fontSize: 14,
                    lineHeight: 1,
                    color: isNight ? '#cfd6e8' : '#444',
                    cursor: 'pointer',
                    padding: 0,
                    zIndex: 1,
                  }}
                >
                  -
                </button>
                <div className="gen-label" style={{ color: isNight ? '#c2c4ca' : '#666' }}>
                  {s.sceneMode === 'scene' ? 'SCENE' : 'SLIDE'}
                </div>
                <div
                  style={{
                    fontSize: 10,
                    marginTop: 16,
                    fontWeight: 600,
                    color: isNight ? '#f5f7ff' : '#171717',
                    lineHeight: 1.1,
                    letterSpacing: '-0.01em',
                  }}
                >
                  {s.title}
                </div>
                <div
                  style={{
                    fontSize: 8,
                    lineHeight: 1.15,
                    color: isNight ? '#b8c4d8' : '#4b5563',
                    marginTop: 1,
                    display: '-webkit-box',
                    WebkitLineClamp: 1,
                    WebkitBoxOrient: 'vertical' as const,
                    overflow: 'hidden',
                    wordBreak: 'break-word',
                  }}
                >
                  {slideRailPreviewSubtitle(s)}
                </div>
              </div>
            </Reorder.Item>
          ))}
        </Reorder.Group>
        <button
          onClick={() => {
            addSlide({
              background: slide?.background,
              textStyle: slide?.textStyle,
              sceneMode: slide?.sceneMode ?? 'slide',
            });
          }}
          style={{
            width: '100%',
            height: 34,
            border: uiBorder,
            background: uiSurfaceStrong,
            fontSize: 22,
            lineHeight: 1,
            cursor: 'pointer',
            color: isNight ? '#f5f7ff' : '#222',
            marginTop: 2,
            backdropFilter: isNight ? 'blur(6px)' : 'none',
          }}
          aria-label="Add slide"
          title="Add slide"
        >
          +
        </button>
      </div>
      <div style={{ height: 10, borderTop: uiBorder, flexShrink: 0 }} />
    </div>
  );
}
