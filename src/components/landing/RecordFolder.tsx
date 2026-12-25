import { useId } from 'react';

// All layers share one coordinate system so the paper edges stay aligned at any size.
export function RecordFolder() {
  const id = useId();
  const paint = (name: string) => `url(#${id}-${name})`;
  const pocket = 'M74 242 Q74 227 90 227 H245 C268 227 273 259 296 259 H548 Q564 259 564 275 L548 516 Q547 531 530 531 H108 Q91 531 90 516Z';
  const clip = 'M486 281 V217 C486 196 515 196 515 217 V334 C515 364 476 364 476 334 V223 C476 205 503 205 503 223 V319 C503 333 486 333 486 319 V260';
  return <svg className="mv-folder" viewBox="0 0 640 590" fill="none" aria-hidden="true">
    <defs>
      <pattern id={id+'-grain'} width="160" height="160" patternUnits="userSpaceOnUse">
        <image width="160" height="160" href="/landing/grain.webp" />
      </pattern>
      <pattern id={id+'-grid'} width="20" height="20" patternUnits="userSpaceOnUse">
        <path d="M0 0H20V20H0Z" stroke="#df796a" strokeWidth=".9" />
        <path d="M4 0V20M8 0V20M12 0V20M16 0V20M0 4H20M0 8H20M0 12H20M0 16H20" stroke="#e5a596" strokeWidth=".4"/>
      </pattern>
      <linearGradient id={id+'-orange'} x2=".12" y2="1">
        <stop stopColor="#ffaa47"/><stop offset=".36" stopColor="#ff8124"/><stop offset=".95" stopColor="#ff6211"/><stop offset="1" stopColor="#f45307"/>
      </linearGradient>
      <linearGradient id={id+'-light'} x2="1" y2=".25">
        <stop stopColor="#fff4c1" stopOpacity=".35"/><stop offset=".62" stopColor="#ff9500" stopOpacity="0"/><stop offset="1" stopColor="#ea4800" stopOpacity=".28"/>
      </linearGradient>
      <linearGradient id={id+'-metal'}>
        <stop stopColor="#666"/><stop offset=".18" stopColor="#fff"/><stop offset=".4" stopColor="#aaa"/><stop offset=".57" stopColor="#585858"/><stop offset=".8" stopColor="white"/><stop offset="1" stopColor="#777"/>
      </linearGradient>
      <linearGradient id={id+'-sheet'} x2=".35" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#dedad0"/></linearGradient>
      <filter id={id+'-shadow'} x="-35%" y="-40%" width="180%" height="210%" colorInterpolationFilters="sRGB">
        <feDropShadow dx="8" dy="22" stdDeviation="16" floodColor="#4a2d11" floodOpacity=".19"/>
        <feDropShadow dx="1" dy="4" stdDeviation="3" floodColor="#632506" floodOpacity=".16"/>
      </filter>
      <filter id={id+'-edge'} x="-20%" y="-20%" width="150%" height="160%" colorInterpolationFilters="sRGB">
        <feDropShadow dx="1" dy="3" stdDeviation="3" floodColor="#352313" floodOpacity=".24"/>
      </filter>
      <path id={id+'-cross'} d="M18 0H38V18H56V38H38V56H18V38H0V18H18Z"/>
      <path id={id+'-pulse'} d="m0 0h12 q6-12 12 0h9l4 7 6-46 6 60 5-21h13q8-19 17 0h16"/>
    </defs>
    <g transform="rotate(-7 320 312)">
      <g filter={paint('shadow')}>
        <path d="M90 515L79 171Q79 155 95 155H540Q556 155 556 171L547 517Q546 531 530 531H108Q91 531 90 515" fill="#e6680b" stroke="#c94e03" strokeWidth="2"/>
        <g className="mv-lab">
          <g transform="rotate(-6 252 249)" filter={paint('edge')}>
            <rect x="123" y="64" width="259" height="375" rx="5" fill={paint('sheet')} stroke="#d5d1c8"/>
            <rect x="118" y="58" width="259" height="375" rx="5" fill={paint('sheet')} stroke="#d5d1c8"/>
            <use href={'#'+id+'-cross'} transform="translate(139 81) scale(.42)" fill="#ef5b25"/>
            <text x="173" y="100" fontSize="19" fontWeight="600" fill="#222">Lab Report</text>
            <path d="M139 120H351" stroke="#aaa69e"/>
            <path d="M139 139H179M139 151H217M139 163H198M247 139H295M247 151H310M247 163H284" stroke="#b8b8b5" strokeWidth="5"/>
            <path d="M139 182H340V201H139Z" fill="#cacac8"/>
            <path d="M139 214H336M139 229H336M139 245H336" stroke="#aba8a7"/>
          </g>
        </g>
        <g className="mv-film">
          <g transform="rotate(18 423 199)" filter={paint('edge')}>
            <rect x="299" y="52" width="247" height="298" rx="7" fill="#101b25" stroke="#666c70"/>
            <image href="/landing/film.webp" x="308" y="75" width="229" height="246"/>
            <g fill="#edeff0" fontFamily="monospace" fontSize="8">
              <text x="311" y="68" letterSpacing="1">XR  /  CHEST</text><text x="517" y="68">AP</text>
              <text x="316" y="95" fontSize="12">R</text>
            </g>
          </g>
        </g>
        <g transform="rotate(10 290 286)" filter={paint('edge')}>
          <rect x="173" y="193" width="320" height="180" fill="#fff9f3" rx="3"/>
          <rect x="181" y="201" width="304" height="164" fill={paint('grid')}/>
          <g stroke="#383336" strokeWidth="1.6" strokeLinejoin="round">
            {[182,282,382].map(x => <use href={'#'+id+'-pulse'} x={x} y="246" key={x}/>)}
          </g>
        </g>
        <path d={pocket} fill={paint('orange')} stroke="#f27308" strokeWidth="1.6" filter={paint('edge')}/>
        <path d={pocket} fill={paint('light')}/>
        <path d={pocket} fill={paint('grain')} opacity=".17" style={{mixBlendMode:'soft-light'}}/>
        <path d="M76 243 Q76 229 90 229 H245 C268 229 273 261 296 261 H548 Q562 261 562 275" stroke="#ffe6a7" strokeWidth="2" opacity=".8"/>
        <use href={'#'+id+'-cross'} transform="translate(115 277) scale(1.05)" fill="#fff6e6"/>
        <g transform="translate(119 418)">
          <rect width="166" height="65" y="1" rx="3" fill="#af3a00" opacity=".4"/>
          <rect width="166" height="65" rx="3" fill="#fffbef"/>
          <text x="13" y="22" fontSize="13" fill="#2a2926" fontFamily="monospace" letterSpacing="1.45">MEDICAL RECORDS</text>
          <path d="M13 41H153" stroke="#252420" strokeWidth="21" strokeDasharray="1 2 3 1 1 1 2 3 1 2 4 1 2 1 1 2 2 1 1 4 3 2"/>
        </g>
        {[503,509,515].map(y=><g key={y}>
          <path d={`M104 ${y}H534`} stroke="#ba3500" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round"/>
          <path d={`M104 ${y+1.6}H534`} stroke="#ffb277" strokeOpacity=".62" strokeWidth="1.5"/>
        </g>)}
      </g>
      <g transform="rotate(9 492 265)" strokeLinecap="round" filter={paint('edge')}>
        <path d={clip} stroke="#5b4d41" strokeWidth="5"/>
        <path d={clip} stroke={paint('metal')} strokeWidth="4"/>
        <path d={clip} transform="translate(-.85 -.65)" stroke="white" strokeWidth="1.15"/>
      </g>
    </g>
  </svg>;
}
