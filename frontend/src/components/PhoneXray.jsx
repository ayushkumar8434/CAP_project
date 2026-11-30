import './PhoneXray.css'

// A drawing of a phone that changes with the seller's answers.
// Every part is tied to one zone: the same zone names the server sends with each price line,
// so hovering a line in the price breakdown lights up that part of the phone.

const BATTERY = { excellent: { fill: 1, color: '#22c55e', label: 'Battery above 90%' }, good: { fill: 0.7, color: '#f59e0b', label: 'Battery 80% to 90%' }, weak: { fill: 0.32, color: '#ef4444', label: 'Battery below 80%' } }
const AGE = { '0-1': 'Under 1 year', '1-2': '1 to 2 years', '2-3': '2 to 3 years', '3+': 'Over 3 years' }

function PhoneXray({ answers, hot, onHot, name }) {
  const { screen, body, battery, warranty, age, faults = [], accessories = [], powersOn = true } = answers
  const has = (f) => faults.includes(f)
  const bat = BATTERY[battery]
  const z = (zone) => `xr-zone${hot === zone ? ' is-hot' : ''}`
  const hover = (zone) => ({ onMouseEnter: () => onHot?.(zone), onMouseLeave: () => onHot?.(null), onFocus: () => onHot?.(zone), onBlur: () => onHot?.(null) })

  return (
    <figure className={`xray${hot ? ' has-hot' : ''}`} aria-label={`Drawing of your ${name || 'phone'} showing the condition you described`}>
      <svg viewBox="0 0 260 520" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="xr-screen" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#bbf7d0" /><stop offset="0.55" stopColor="#4ade80" /><stop offset="1" stopColor="#15803d" />
          </linearGradient>
          <linearGradient id="xr-frame" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#334155" /><stop offset="1" stopColor="#0f172a" />
          </linearGradient>
          <clipPath id="xr-clip"><rect x="46" y="50" width="168" height="420" rx="22" /></clipPath>
        </defs>

        {/* body / frame */}
        <g className={z('body')} {...hover('body')}>
          <rect x="34" y="30" width="192" height="460" rx="34" fill="url(#xr-frame)" />
          {/* dents on the edge */}
          {(body === 'dents' || body === 'major') && (
            <g className="xr-pop" fill="#020617">
              <circle cx="34" cy="150" r="5" /><circle cx="226" cy="320" r="4" /><circle cx="90" cy="490" r="4.5" />
            </g>
          )}
          {body === 'major' && (
            <g className="xr-pop" fill="#020617">
              <path d="M34 62 q-2 -26 26 -32 l-4 10 l-14 8 z" />
              <path d="M226 458 q2 26 -26 32 l4 -10 l14 -8 z" />
              <circle cx="34" cy="260" r="8" />
            </g>
          )}
          {body === 'back_cracked' && (
            <g className="xr-crack" fill="none" stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round">
              <path d="M226 410 L204 440 L214 452 L192 478" /><path d="M204 440 L228 446" /><path d="M214 452 L200 470" />
            </g>
          )}
        </g>

        {/* screen */}
        <g className={z('screen')} {...hover('screen')}>
          <rect x="46" y="50" width="168" height="420" rx="22" fill={powersOn ? 'url(#xr-screen)' : '#020617'} />
          <g clipPath="url(#xr-clip)">
            {powersOn && (
              <>
                {/* lock screen: clock and widgets so it looks like a real phone */}
                <text x="130" y="150" textAnchor="middle" fill="#fff" fontSize="46" fontWeight="700" opacity="0.95">9:41</text>
                <text x="130" y="176" textAnchor="middle" fill="#fff" fontSize="12" opacity="0.8">{name || 'Your phone'}</text>
                <rect x="66" y="330" width="128" height="46" rx="14" fill="#fff" opacity="0.2" />
                <rect x="66" y="388" width="60" height="46" rx="14" fill="#fff" opacity="0.16" />
                <rect x="134" y="388" width="60" height="46" rx="14" fill="#fff" opacity="0.16" />
                <path d="M46 50 L130 50 L46 170 Z" fill="#fff" opacity="0.1" />
              </>
            )}
            {!powersOn && (
              <g stroke="#475569" strokeWidth="5" strokeLinecap="round" fill="none">
                <path d="M130 230 v36" /><path d="M104 244 a34 34 0 1 0 52 0" />
              </g>
            )}
            {powersOn && screen === 'scratches' && (
              <g className="xr-pop" stroke="#fff" strokeWidth="1.1" opacity="0.7" strokeLinecap="round">
                <path d="M70 120 L150 90" /><path d="M96 230 L190 190" /><path d="M60 330 L120 300" /><path d="M150 400 L204 372" /><path d="M120 260 L160 246" />
              </g>
            )}
            {powersOn && screen === 'cracked' && (
              <g className="xr-crack" fill="none" stroke="#f8fafc" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M150 210 L120 160 L128 120 L108 70" /><path d="M150 210 L190 180 L206 130" /><path d="M150 210 L202 240 L214 290" />
                <path d="M150 210 L128 266 L96 300 L84 360" /><path d="M150 210 L160 280 L178 340 L170 420" /><path d="M120 160 L82 150" />
                <path d="M190 180 L204 206" /><path d="M128 266 L170 292" />
                <circle cx="150" cy="210" r="5" fill="#0f172a" stroke="#f8fafc" />
              </g>
            )}
            {powersOn && screen === 'faulty' && (
              <g className="xr-pop">
                <rect x="78" y="50" width="6" height="420" fill="#ef4444" opacity="0.85" /><rect x="90" y="50" width="3" height="420" fill="#22d3ee" opacity="0.8" />
                <rect x="150" y="260" width="64" height="120" fill="#020617" opacity="0.85" />
                <rect x="46" y="400" width="168" height="4" fill="#f0abfc" opacity="0.8" />
              </g>
            )}
          </g>
        </g>

        {/* status bar: signal, wifi, battery */}
        {powersOn && (
          <g>
            <g className={z('network')} {...hover('network')} transform="translate(60 62)">
              {[0, 1, 2, 3].map((i) => <rect key={i} x={i * 6} y={10 - i * 3} width="4" height={4 + i * 3} rx="1" fill={has('network') ? '#fecaca' : '#fff'} opacity={has('network') && i > 0 ? 0.25 : 0.95} />)}
              {has('network') && <path d="M1 13 L21 -1" stroke="#ef4444" strokeWidth="2.2" strokeLinecap="round" />}
            </g>
            <g className={z('wifi_bluetooth')} {...hover('wifi_bluetooth')} transform="translate(98 62)">
              <path d="M0 6 a10 10 0 0 1 16 0 M3 9 a6 6 0 0 1 10 0" fill="none" stroke={has('wifi_bluetooth') ? '#fecaca' : '#fff'} strokeWidth="2" strokeLinecap="round" opacity={has('wifi_bluetooth') ? 0.45 : 0.95} />
              <circle cx="8" cy="12" r="1.8" fill={has('wifi_bluetooth') ? '#fecaca' : '#fff'} />
              {has('wifi_bluetooth') && <path d="M1 13 L15 0" stroke="#ef4444" strokeWidth="2.2" strokeLinecap="round" />}
            </g>
            <g className={z('battery')} {...hover('battery')} transform="translate(166 62)">
              <rect x="0" y="0" width="34" height="15" rx="4" fill="none" stroke="#fff" strokeWidth="1.8" />
              <rect x="35" y="4" width="3" height="7" rx="1" fill="#fff" />
              <rect className="xr-battery" x="2.2" y="2.2" width={29.6 * (bat ? bat.fill : 1)} height="10.6" rx="2.5" fill={bat ? bat.color : '#fff'} />
            </g>
          </g>
        )}

        {/* front camera */}
        <g className={z('camera')} {...hover('camera')}>
          <circle cx="130" cy="64" r="7.5" fill="#020617" />
          <circle cx="130" cy="64" r="3.2" fill={has('camera') ? '#ef4444' : '#1e3a8a'} className={has('camera') ? 'xr-alert' : ''} />
          {has('camera') && <path d="M122 56 L138 72 M138 56 L122 72" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />}
        </g>

        {/* earpiece speaker and mic */}
        <g className={z('speaker_mic')} {...hover('speaker_mic')}>
          <rect x="98" y="40" width="64" height="5" rx="2.5" fill={has('speaker_mic') ? '#ef4444' : '#475569'} className={has('speaker_mic') ? 'xr-alert' : ''} />
          <g fill={has('speaker_mic') ? '#ef4444' : '#64748b'} className={has('speaker_mic') ? 'xr-alert' : ''}>
            {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={96 + i * 9} cy="484" r="2" />)}
          </g>
        </g>

        {/* fingerprint / face unlock */}
        {powersOn && (
          <g className={z('biometrics')} {...hover('biometrics')} transform="translate(130 438)">
            <circle r="17" fill="none" stroke={has('biometrics') ? '#ef4444' : '#fff'} strokeWidth="1.8" opacity={has('biometrics') ? 1 : 0.7} className={has('biometrics') ? 'xr-alert' : ''} />
            <path d="M-8 4 a8 8 0 0 1 16 0 M-5 8 a5 5 0 0 1 10 0 M0 12 v-8" fill="none" stroke={has('biometrics') ? '#ef4444' : '#fff'} strokeWidth="1.6" strokeLinecap="round" opacity={has('biometrics') ? 1 : 0.7} />
            {has('biometrics') && <path d="M-14 -14 L14 14" stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" />}
          </g>
        )}

        {/* charging port */}
        <g className={z('charging_port')} {...hover('charging_port')}>
          <rect x="116" y="492" width="28" height="7" rx="3.5" fill={has('charging_port') ? '#ef4444' : '#0b1220'} className={has('charging_port') ? 'xr-alert' : ''} />
        </g>

        {/* side buttons */}
        <g className={z('buttons')} {...hover('buttons')}>
          <rect x="226" y="140" width="5" height="46" rx="2.5" fill={has('buttons') ? '#ef4444' : '#475569'} className={has('buttons') ? 'xr-alert' : ''} />
          <rect x="226" y="200" width="5" height="46" rx="2.5" fill="#475569" />
          <rect x="29" y="150" width="5" height="30" rx="2.5" fill="#475569" />
        </g>
      </svg>

      {/* badges around the phone for things that are not parts of the screen */}
      <figcaption className="xr-tags">
        {bat && <span className={z('battery')} {...hover('battery')} tabIndex={0}>🔋 {bat.label}</span>}
        {warranty === 'active' && <span className={z('warranty')} {...hover('warranty')} tabIndex={0}>🛡 In warranty</span>}
        {age && <span className={z('age')} {...hover('age')} tabIndex={0}>🗓 {AGE[age]}</span>}
        {['box', 'bill', 'charger'].map((a) => accessories.includes(a) && (
          <span key={a} className={z(`acc_${a}`)} {...hover(`acc_${a}`)} tabIndex={0}>{{ box: '📦 Box', bill: '🧾 Bill', charger: '🔌 Charger' }[a]}</span>
        ))}
      </figcaption>
    </figure>
  )
}

export default PhoneXray
