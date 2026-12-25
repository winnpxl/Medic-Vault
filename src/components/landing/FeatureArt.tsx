import { useId, type ReactNode } from 'react';
import { LinkSimple } from '@phosphor-icons/react';

// Keep the lighting and paper texture consistent across the three desk objects.
function Illustration({ children }: { children: (ref: (name: string) => string) => ReactNode }) {
  const id = useId();
  return <svg viewBox="0 0 600 460" fill="none" className="mv-object" aria-hidden="true">
    <defs>
      <pattern id={id+'-paper'} width="145" height="145" patternUnits="userSpaceOnUse">
        <image width="145" height="145" href="/landing/grain.webp" />
      </pattern>
      <linearGradient id={id+'-sheet'} x2=".4" y2="1">
        <stop stopColor="white"/><stop offset=".65" stopColor="#fffef9"/><stop offset="1" stopColor="#ede9de"/>
      </linearGradient>
      <linearGradient id={id+'-silver'} x2=".85" y2=".65">
        <stop stopColor="#827f7a"/><stop offset=".15" stopColor="white"/><stop offset=".36" stopColor="#aba8a4"/>
        <stop offset=".53" stopColor="#626059"/><stop offset=".76" stopColor="#f9f7f5"/><stop offset="1" stopColor="#83817c"/>
      </linearGradient>
      <linearGradient id={id+'-orange'} x2=".2" y2="1">
        <stop stopColor="#ffaf58"/><stop offset=".55" stopColor="#ff7824"/><stop offset="1" stopColor="#eb4c06"/>
      </linearGradient>
      <filter id={id+'-shadow'} x="-40%" y="-45%" width="190%" height="210%" colorInterpolationFilters="sRGB">
        <feDropShadow dx="6" dy="17" stdDeviation="13" floodColor="#3b2d1a" floodOpacity=".17"/>
        <feDropShadow dx="1" dy="3" stdDeviation="2" floodColor="#26201d" floodOpacity=".16"/>
      </filter>
      <filter id={id+'-edge'} x="-30%" y="-35%" width="175%" height="190%" colorInterpolationFilters="sRGB">
        <feDropShadow dx="1" dy="3" stdDeviation="3" floodColor="#272019" floodOpacity=".25"/>
      </filter>
    </defs>
    {children(name => `url(#${id}-${name})`)}
  </svg>;
}

function Cross({ x, y, size = 26 }: { x: number; y: number; size?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${size / 30})`} fill="currentColor"
    d="M10 0H20V10H30V20H20V30H10V20H0V10H10Z"/>;
}

function Barcode({ x, y }: { x: number; y: number }) {
  return <path transform={`translate(${x} ${y})`} d="M0 0H139" stroke="#222622" strokeWidth="24"
    strokeDasharray="1 2 3 1 1 1 2 3 1 2 4 1 2 1 1 2 2 1 1 4 3 2"/>;
}

export function ReferralEnvelope({ followUp }: { followUp: boolean }) {
  const id = useId();
  const face = 'M81 183L279 291Q300 302 321 291L519 183V387Q519 398 507 398H93Q81 398 81 387Z';
  return <Illustration>{paint => <>
    <defs>
      <linearGradient id={id} x2=".35" y2="1">
        <stop stopColor="#ecf4ff"/><stop offset="1" stopColor="#a2bde4"/>
      </linearGradient>
      <pattern id={id+'-trim'} width="64" height="12" patternUnits="userSpaceOnUse">
        <path d="M0 12L10 0H29L19 12Z" fill="#ed5d24"/><path d="M32 12L42 0H61L51 12Z" fill="#355582"/>
      </pattern>
    </defs>
    <g transform="rotate(-6 300 240)" filter={paint('shadow')}>
      <path d="M81 184Q81 176 91 170L283 45Q300 33 317 45L509 170Q519 176 519 184V382H81Z" fill={`url(#${id})`} stroke="#91a8c9" strokeWidth="2"/>
      <path d="M81 184L519 184V380H81Z" fill="#7c9dc7"/>
      <path d="M94 177L289 52Q300 45 311 52L506 177" stroke="#fff" strokeWidth="3" opacity=".68"/>
      <g className="mv-letter">
        <g transform="rotate(16 334 197)" filter={paint('edge')}>
          {followUp ? <>
            <rect x="275" y="50" width="201" height="246" rx="5" fill={paint('sheet')} stroke="#d9d4cb"/>
            <text x="323" y="91" fontSize="20" fontWeight="600" fill="#262620">Lab report</text>
            <path d="M301 114H448M301 149H448M301 184H448M301 219H448" stroke="#d0cfc7"/>
            <path d="M303 131H374M409 131H442M303 166H346M409 166H442M303 201H365M409 201H442" stroke="#b2b3ae" strokeWidth="6"/>
          </> : <>
            <rect x="275" y="50" width="201" height="246" rx="5" fill="#142432"/>
            <image href="/landing/film.webp" x="282" y="70" width="187" height="201"/>
            <text x="286" y="64" fill="#f8fafc" fontSize="9" fontFamily="monospace">XR / CHEST</text>
            <text x="452" y="64" fill="#f8fafc" fontSize="9" fontFamily="monospace">AP</text>
          </>}
        </g>
        <g transform="rotate(-4 240 180)" filter={paint('edge')}>
          <rect x="119" y="82" width="224" height="251" rx="4" fill={paint('sheet')} stroke="#d9d4cb"/>
          <Cross x={141} y={104} size={24}/>
          <text x="176" y="123" fontSize="20" fontWeight="600" fill="#262620">{followUp ? 'Visit summary' : 'Referral letter'}</text>
          <path d="M141 145H319" stroke="#cdc9c0"/>
          <path d="M141 164H225M141 178H199M141 200H317M141 214H302M141 228H318M141 242H243" stroke="#cdccc7" strokeWidth="5"/>
        </g>
      </g>
      <path d={face} fill="#b1caea" stroke="#90add4"/>
      <path d="M81 183L300 304L519 183" stroke="#f2f6ff" strokeWidth="3"/>
      <path d="M83 391L281 267Q300 255 319 267L517 391Q515 398 506 398H94Q84 398 83 391Z" fill={`url(#${id})`} stroke="#f3f7fc" strokeWidth="1.4" filter={paint('edge')}/>
      <path d={face} fill={paint('paper')} opacity=".105" />
      <rect x="95" y="373" width="410" height="11" fill={`url(#${id}-trim)`}/>
      <g transform="rotate(12 300 293)" filter={paint('edge')}>
        <circle cx="300" cy="291" r="50" fill={paint('orange')} stroke="#ffcd9d" strokeWidth="2"/>
        <circle cx="300" cy="291" r="43" stroke="#ffebcf" strokeWidth="1.5" strokeDasharray="2 3"/>
        <g transform="translate(269 260)"><LinkSimple size={62} weight="bold" color="white" /></g>
      </g>
    </g>
  </>}</Illustration>;
}

export function StaffPass() {
  const id = useId();
  return <Illustration>{paint => <>
    <defs>
      <pattern id={id} width="5" height="5" patternUnits="userSpaceOnUse">
        <path d="M0 1H5M0 3H5" stroke="#8f350c" strokeWidth=".65"/>
      </pattern>
    </defs>
    <g transform="rotate(9 300 224)" filter={paint('shadow')}>
      <g className="mv-pass">
        <path d="M239 -55L296 75L329 -54" stroke="#e95a14" strokeWidth="46" strokeLinejoin="round"/>
        <path d="M239 -55L296 75L329 -54" stroke={`url(#${id})`} strokeOpacity=".43" strokeWidth="43"/>
        <path d="M218 -47L280 88M306 -55L278 57M350 -55L317 85" stroke="#ff9958" strokeWidth="2"/>
        <rect x="273" y="54" width="53" height="49" rx="9" fill={paint('silver')} stroke="#7a756b" strokeWidth="2"/>
        <rect x="281" y="62" width="37" height="18" rx="4" fill="#ec6019"/>
        <rect x="111" y="105" width="378" height="265" rx="20" fill="#fcfaf1" stroke="#fff" strokeWidth="4"/>
        <rect x="111" y="105" width="378" height="265" rx="20" fill={paint('paper')} opacity=".04"/>
        <path d="M111 125Q111 105 131 105H469Q489 105 489 125V177H111Z" fill="#23544c"/>
        <g color="#fff9e9"><Cross x={134} y={131} size={26}/></g>
        <text x="171" y="152" fontSize="23" fontWeight="600" fill="white">Cedar Clinic</text>
        <text x="407" y="151" fontSize="14" fontFamily="monospace" letterSpacing="2" fill="white">STAFF</text>
        <rect x="265" y="113" width="70" height="11" rx="5.5" fill="#18312e" stroke="#7c9b8f"/>
        <g filter={paint('edge')}>
          <rect x="286" y="74" width="28" height="49" rx="5" fill={paint('silver')} stroke="#78746c"/>
          <circle cx="300" cy="87" r="6" fill="#e8e8e3" stroke="#777" strokeWidth="1.5"/>
        </g>
        <rect x="135" y="201" width="113" height="140" rx="6" fill="#d4e4dc"/>
        <circle cx="191" cy="247" r="29" fill="#709d8f"/>
        <path d="M143 341Q143 286 191 286T240 341" fill="#709d8f"/>
        <text x="270" y="226" fontSize="25" fill="#222c27" fontWeight="600">Maya Cole</text>
        <text x="270" y="252" fontSize="17" fill="#5b6962">Clinic member</text>
        <path d="M270 271H465" stroke="#d8d5cb"/>
        <Barcode x={270} y={301}/>
        <text x="270" y="338" fontSize="13" fill="#44463f" fontFamily="monospace" letterSpacing="2">MV – 00274</text>
      </g>
    </g>
    <g transform="rotate(-12 426 330)" filter={paint('edge')}>
      <rect x="365" y="302" width="150" height="54" rx="8" fill="#fefff9" stroke="#d3dacf"/>
      <circle cx="395" cy="329" r="15" fill="#237355"/>
      <path d="M388 329l5 5 9-11" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <text x="419" y="336" fontSize="20" fontWeight="600" fill="#23544c">Verified</text>
    </g>
  </>}</Illustration>;
}

export function ActivitySlip() {
  const id = useId();
  const edge = 'l7 6 7-6'.repeat(21);
  const paper = `M143 48${edge}V396${'l-7 6 -7-6'.repeat(21)}Z`;
  return <Illustration>{paint => <>
    <defs>
      <linearGradient id={id} x1="0" x2=".8" y2="1">
        <stop stopColor="white" stopOpacity=".62"/><stop offset=".46" stopColor="#ecfafa" stopOpacity=".08"/>
        <stop offset="1" stopColor="#71b1c8" stopOpacity=".22"/>
      </linearGradient>
      <clipPath id={id+'-lens'}><circle cx="368" cy="207" r="94"/></clipPath>
    </defs>
    <g filter={paint('shadow')}>
      <g id={id+'-slip'} transform="rotate(-9 290 225)">
        <path d={paper} fill={paint('sheet')}/>
        <path d={paper} fill={paint('paper')} opacity=".042"/>
        <Cross x={167} y={79} size={24}/>
        <text x="202" y="99" fontWeight="600" fontSize="23" fill="#222">Activity log</text>
        <g stroke="#aba89f" strokeDasharray="5 4" strokeWidth="1.5">
          <path d="M168 124H410M168 302H410"/>
        </g>
        <g fontFamily="monospace" fontSize="15" fill="#393732">
          {['File uploaded', 'Record edited', 'File downloaded', 'Invite created'].map((action,i) =>
            <g key={action} transform={`translate(168 ${159 + i * 39})`}>
              <text>{action}</text>
              <text x="192">{['10:42','10:16','09:38','09:05'][i]}</text>
            </g>)}
        </g>
        <Barcode x={168} y={345}/>
        <text x="169" y="381" fontFamily="monospace" letterSpacing="2" fontSize="11" fill="#4e4c47">14 MAY • CEDAR CLINIC</text>
      </g>
    </g>
    <g clipPath={`url(#${id}-lens)`}>
      <use href={'#'+id+'-slip'} transform="translate(368 207) scale(1.2) translate(-368 -207)" />
    </g>
    <g className="mv-lens">
      <g transform="rotate(-39 368 207)" filter={paint('shadow')}>
        <rect x="356" y="304" width="24" height="39" rx="6" fill={paint('silver')} stroke="#484846"/>
        <rect x="347" y="320" width="42" height="136" rx="18" fill={paint('orange')} stroke="#d4530b" strokeWidth="2"/>
        <path d="M356 338V430" stroke="#ffdaa3" strokeWidth="5" strokeLinecap="round" opacity=".65"/>
        <rect x="347" y="322" width="42" height="15" rx="4" fill={paint('silver')}/>
        <circle cx="368" cy="207" r="98" stroke="#393a36" strokeWidth="14"/>
        <circle cx="368" cy="207" r="98" stroke={paint('silver')} strokeWidth="11" fill={`url(#${id})`}/>
        <path d="M293 186Q299 145 353 131" stroke="white" strokeOpacity=".89" strokeLinecap="round" strokeWidth="9"/>
      </g>
    </g>
  </>}</Illustration>;
}
