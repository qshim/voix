export function MiniTabBtn({ label, active, onClick, isFirst = false }: { label: string; active: boolean; onClick: () => void; isFirst?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        flex: 1,
        height: 28,
        border: 'none',
        borderLeft: isFirst ? 'none' : '1px solid var(--gen-border)',
        borderBottom: active ? '2px solid #5f9dff' : '2px solid transparent',
        background: 'var(--gen-white)',
        color: active ? 'var(--gen-text)' : 'var(--gen-text-sub)',
        fontSize: label.length > 12 ? 9 : 10,
        fontWeight: active ? 600 : 500,
        cursor: 'pointer',
        transition: 'border-color 160ms ease, color 160ms ease',
      }}
    >
      {label}
    </button>
  );
}
