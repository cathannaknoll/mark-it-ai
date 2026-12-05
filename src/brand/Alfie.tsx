/**
 * The approved Alfie illustration (public/brand/alfie.svg).
 * The avatar always shows the whole illustration (ears to collar tag), as on
 * catherineknoll.com. Never crop, redraw or restyle him.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function AlfieAvatar({ size = 32 }: { size?: number; ring?: boolean }) {
  return (
    <span className="mk-avatar" style={{ width: size, height: size }}>
      <img src={size <= 48 ? '/brand/alfie-128.png' : '/brand/alfie-256.png'} srcSet="/brand/alfie-128.png 128w, /brand/alfie-256.png 256w, /brand/alfie-512.png 512w" sizes={`${size}px`} alt="Alfie" width={size} height={size} decoding="async" />
    </span>
  );
}

export function AlfieFigure({ width = 160 }: { width?: number }) {
  // PNG renders preserve the approved artwork at each display size.
  return <img className="mk-alfie" src="/brand/alfie-512.png" srcSet="/brand/alfie-256.png 256w, /brand/alfie-512.png 512w" sizes={`${width}px`} alt="Alfie, the mark-it ai strategic marketing agent" width={width} height={width} loading="lazy" decoding="async" />;
}
