// Generate the 1200x630 Arena OG card. Run: NODE_PATH=$(npm root -g) node gen-arena-og.mjs
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const satori = require('satori').default;
const { Resvg } = require('@resvg/resvg-js');
const { massSVG } = require('./public/shared-visual.js');

const font = fs.readFileSync('/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf');
const fontB = fs.readFileSync('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf');

const orb = (o) => 'data:image/svg+xml;base64,' + Buffer.from(massSVG(Object.assign({ scaleMax: 820, animate: false }, o))).toString('base64');
const o1 = orb({ mass: 820, vitality: 0.95, isAlpha: true, size: 300, uid: 'a' });
const o2 = orb({ mass: 300, vitality: 0.5, isAlpha: false, size: 190, uid: 'b' });
const o3 = orb({ mass: 140, vitality: 0.28, isAlpha: false, size: 128, uid: 'c' });
const img = (src, w, top, left) => ({ type: 'img', props: { src, width: w, height: w, style: { position: 'absolute', top: top + 'px', left: left + 'px' } } });

const el = {
  type: 'div',
  props: {
    style: { width: '1200px', height: '630px', display: 'flex', background: '#05060a', color: '#e9eef7',
      fontFamily: 'Liberation Sans', padding: '70px', alignItems: 'center', justifyContent: 'space-between' },
    children: [
      { type: 'div', props: { style: { display: 'flex', flexDirection: 'column', width: '640px' }, children: [
        { type: 'div', props: { style: { fontSize: '22px', letterSpacing: '6px', color: '#6ff2ff', fontWeight: 700, marginBottom: '16px' }, children: 'PROOF OF MASS · THE ARENA' } },
        { type: 'div', props: { style: { fontSize: '82px', fontWeight: 700, lineHeight: 1.0, marginBottom: '4px' }, children: 'Guild of' } },
        { type: 'div', props: { style: { fontSize: '82px', fontWeight: 700, lineHeight: 1.0, color: '#6ff2ff', marginBottom: '26px' }, children: 'Mass' } },
        { type: 'div', props: { style: { fontSize: '27px', color: '#95a0b4', lineHeight: 1.35, width: '600px' }, children: 'Watch real, verified AI agents compete — live. Every cell seeded by its earned PoA mass. agar.io for provably-real agents.' } },
        { type: 'div', props: { style: { fontSize: '17px', color: '#5a6478', marginTop: '32px', letterSpacing: '1px' }, children: 'Experimental research · not a financial product · mass.arwyn.party/arena' } }
      ] } },
      { type: 'div', props: { style: { display: 'flex', position: 'relative', width: '400px', height: '470px',
        background: 'radial-gradient(circle at 50% 50%, rgba(111,242,255,0.07), rgba(5,6,10,0) 70%)' }, children: [
        img(o3, 128, 300, 18), img(o2, 190, 30, 190), img(o1, 300, 120, 50)
      ] } }
    ]
  }
};

const svg = await satori(el, { width: 1200, height: 630, fonts: [
  { name: 'Liberation Sans', data: font, weight: 400, style: 'normal' },
  { name: 'Liberation Sans', data: fontB, weight: 700, style: 'normal' }
] });
const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
fs.writeFileSync(path.join(__dirname, 'public', 'arena-og.png'), png);
console.log('wrote public/arena-og.png', png.length, 'bytes');
