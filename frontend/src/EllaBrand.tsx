type EllaBrandProps = {
  /** Page hero uses h1; embed in another page section with a div. */
  heading?: 'h1' | 'div'
  size?: 'hero' | 'card'
  /** Tagline is for home / marketing; omit on denser Ella app pages. */
  showTagline?: boolean
}

function EllaBrand({
  heading = 'h1',
  size = 'hero',
  showTagline = true,
}: EllaBrandProps) {
  const Title = heading
  const isCard = size === 'card'

  return (
    <div className="ella-brand-block" data-size={size}>
      <Title className="ella-brand">
        <svg
          className="ella-mark"
          viewBox={isCard ? '0 0 200 64' : '0 0 280 88'}
          role="img"
          aria-label="Ella"
        >
          <text
            className="ella-mark-text"
            x={isCard ? 100 : 140}
            y={isCard ? 36 : 48}
            textAnchor="middle"
            dominantBaseline="central"
            fontFamily="system-ui, Segoe UI, sans-serif"
            fontSize={isCard ? 40 : 52}
            fontWeight={700}
            letterSpacing="0.04em"
            strokeWidth={isCard ? 1.2 : 1.4}
            paintOrder="stroke fill"
          >
            Ella
          </text>
        </svg>
      </Title>
      {showTagline ? (
        <p className="ella-tagline">The Efficient Language Learning App</p>
      ) : null}
    </div>
  )
}

export default EllaBrand
