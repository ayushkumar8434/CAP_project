import './Skeleton.css'

// Grey placeholder cards shown while phones load, shaped like the real cards.
export function CardSkeletons({ count = 4, className = '' }) {
  return (
    <div className={`skel-grid ${className}`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skel-card">
          <div className="skel skel-photo" />
          <div className="skel-body">
            <div className="skel skel-line skel-line--short" />
            <div className="skel skel-line" />
            <div className="skel skel-line skel-line--price" />
          </div>
        </div>
      ))}
    </div>
  )
}
