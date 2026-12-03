const N = 5;
const STEPS = 256;

function squirclePath() {
  const points = [];
  for (let i = 0; i < STEPS; i++) {
    const t = (i / STEPS) * Math.PI * 2;
    const cos = Math.cos(t);
    const sin = Math.sin(t);
    const x = 512 + 512 * Math.sign(cos) * Math.abs(cos) ** (2 / N);
    const y = 512 + 512 * Math.sign(sin) * Math.abs(sin) ** (2 / N);
    points.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `M${points.join('L')}Z`;
}

const SQUIRCLE = squirclePath();

const SHOP = {
  large: {
    band: { x: 236, y: 284, width: 552, height: 92, rx: 46 },
    scallops: 4,
    radius: 69,
    body: { x: 292, y: 480, width: 440, height: 272, rx: 40 },
    door: { x: 456, y: 580, width: 112, height: 220, rx: 56 },
    shift: -8,
  },
  small: {
    band: { x: 224, y: 276, width: 576, height: 136, rx: 56 },
    scallops: 3,
    radius: 96,
    body: { x: 288, y: 572, width: 448, height: 200, rx: 44 },
    door: { x: 448, y: 640, width: 128, height: 160, rx: 64 },
    shift: -12,
  },
};

const rect = ({ x, y, width, height, rx }, fill) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${fill}"/>`;

function iconSvg({ small = false } = {}) {
  const s = small ? SHOP.small : SHOP.large;
  const step = s.band.width / s.scallops;
  const scallopY = s.band.y + s.band.height;
  const scallops = Array.from({ length: s.scallops }, (_, i) => {
    const cx = s.band.x + step * (i + 0.5);
    return `<circle cx="${cx}" cy="${scallopY}" r="${s.radius}" fill="#fff"/>`;
  }).join('');
  const top = s.band.y;
  const bottom = s.body.y + s.body.height;
  const lift = small ? '' : ' filter="url(#ahtsy-lift)"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs>
<clipPath id="ahtsy-clip"><path d="${SQUIRCLE}"/></clipPath>
<linearGradient id="ahtsy-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#df8160"/><stop offset="1" stop-color="#ad4b29"/></linearGradient>
<radialGradient id="ahtsy-glow" cx=".28" cy=".06" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".24"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="ahtsy-ink" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${bottom}"><stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="#f1e6dc"/></linearGradient>
<filter id="ahtsy-lift" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#5c2914" flood-opacity=".35"/></filter>
<mask id="ahtsy-shop" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
<rect width="1024" height="1024" fill="#000"/>
${rect(s.band, '#fff')}
${scallops}
${rect(s.body, '#fff')}
${rect(s.door, '#000')}
</mask>
</defs>
<g clip-path="url(#ahtsy-clip)">
<rect width="1024" height="1024" fill="url(#ahtsy-bg)"/>
<rect width="1024" height="1024" fill="url(#ahtsy-glow)"/>
<g${lift} transform="translate(0 ${s.shift})"><rect width="1024" height="1024" fill="url(#ahtsy-ink)" mask="url(#ahtsy-shop)"/></g>
</g>
</svg>`;
}

module.exports = { iconSvg };
