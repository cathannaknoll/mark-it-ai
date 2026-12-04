/**
 * The approved original Alfie illustration (public/brand/alfie.svg).
 * Avatar crops to his face; never redraw or restyle him.
 */
export function AlfieAvatar({ size = 32, ring = true }: { size?: number; ring?: boolean }) {
  return (
    <span className={`mk-avatar${ring ? ' mk-avatar--ring' : ''}`} style={{ width: size, height: size }}>
      <img src="/brand/alfie.svg" alt="Alfie" width={size} height={size} loading="lazy" decoding="async" />
    </span>
  );
}

export function AlfieFigure({ width = 160 }: { width?: number }) {
  return <img className="mk-alfie" src="/brand/alfie.svg" alt="Alfie, the mark-it ai strategic marketing agent" width={width} height={Math.round((width * 710) / 580)} loading="lazy" decoding="async" />;
}
