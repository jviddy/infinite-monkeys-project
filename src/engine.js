// The larger colour edition keeps the original launch and counter semantics.
export const WIDTH = 600, HEIGHT = 400, FPS = 30n, PIXELS = WIDTH * HEIGHT;
export const LAUNCH = '2026-12-02T00:00:00.000Z';
export const LAUNCH_MS = 1796169600000n;
export const TOTAL = 1n << BigInt(PIXELS * 4);
export const FULL_SAMPLE = TOTAL / 3n;
export const MAX_DECIMAL_DIGITS = Math.ceil(PIXELS * 4 * Math.LOG10E * Math.LN2);
export const PALETTE = ['#000000','#ffffff','#f24b55','#ff914d','#f6d55c','#98ca69','#21b89a','#38bdf8','#4169e1','#9867d9','#ee75b5','#803e51','#b88b69','#6c8278','#798da3','#c8c5b9'];
export const RGB = PALETTE.map(hex => hex.match(/[0-9a-f]{2}/g).map(v => parseInt(v,16)));
export function spiral(width = WIDTH, height = HEIGHT) {
  const points = [];
  let x = Math.floor((width - 1) / 2), y = Math.floor((height - 1) / 2), length = 1;
  const add = () => { if (x >= 0 && y >= 0 && x < width && y < height) points.push([x,y]); };
  add();
  const directions = [[1,0],[0,1],[-1,0],[0,-1]];
  let direction = 0;
  while (points.length < width * height) {
    for (let twice = 0; twice < 2; twice++) {
      const [dx,dy] = directions[direction++ % 4];
      for (let i = 0; i < length; i++) { x += dx; y += dy; add(); }
    }
    length++;
  }
  return points;
}
export const SPIRAL = spiral();
// Zero stays black. Fisher–Yates permutes the other 15 colours using a hash
// of all higher-order counter digits. Every prefix has a bijective digit map.
const identity = Uint8Array.from({length:16},(_,i)=>i);
const permutationBuffer = new Uint8Array(16);
function permutation(seed) {
  const p = permutationBuffer; p.set(identity);
  let state = (seed ^ 0x9e3779b9) >>> 0;
  for (let i = 15; i > 1; i--) {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    const j = 1 + (state >>> 0) % i;
    const value=p[i];p[i]=p[j];p[j]=value;
  }
  return p;
}
const hashDigit = (hash, digit) => (Math.imul(hash ^ digit, 16777619) >>> 0);
// Cache prefix hashes and recompute only digits whose higher prefix changed.
// Hex strings avoid repeatedly shifting a 960,000-bit BigInt for every pixel.
export function createDecoder(count = PIXELS) {
  const colours = new Uint8Array(count), hashes = new Uint32Array(count+1);
  const zeros = new Uint32Array(count+1); zeros[0] = 2166136261;
  for (let i=1;i<=count;i++) zeros[i]=hashDigit(zeros[i-1],0);
  let previous = '';
  return number => {
    const hex = number.toString(16);
    if (hex.length > count || number < 0n) throw new Error('Image outside canvas range');
    let common = 0;
    if (hex.length === previous.length) {
      while (common < hex.length && hex[common] === previous[common]) common++;
      if (common === hex.length) return colours;
    } else colours.fill(0);
    const first = hex.length-common-1;
    let hash = common ? hashes[first+1] : zeros[count-hex.length];
    for (let i=first;i>=0;i--) {
      const digit = parseInt(hex[hex.length-i-1],16);
      colours[i] = digit ? permutation(hash)[digit] : 0;
      hash = hashDigit(hash,digit); hashes[i] = hash;
    }
    previous=hex;
    return colours;
  };
}
const decoders = new Map();
export function decode(number, count = PIXELS) {
  if (!decoders.has(count)) decoders.set(count,createDecoder(count));
  return decoders.get(count)(number).slice();
}
export function encode(colours) {
  let length=colours.length;
  while(length && colours[length-1]===0) length--;
  if (!length) return 0n;
  let hash=2166136261;
  for(let i=colours.length;i>length;i--) hash=hashDigit(hash,0);
  const digits = new Array(length);
  for (let i=length-1;i>=0;i--) {
    const digit = colours[i]===0 ? 0 : permutation(hash).indexOf(colours[i]);
    if (digit<0 || colours[i]>15) throw new Error('Colour outside palette');
    digits[length-i-1]=digit.toString(16);hash=hashDigit(hash,digit);
  }
  return BigInt('0x'+digits.join(''));
}
export const clamp = n => n < 0n ? 0n : n >= TOTAL ? TOTAL - 1n : n;
export const frameAt = ms => clamp((ms > LAUNCH_MS ? ms - LAUNCH_MS : 0n) * FPS / 1000n);
export const millisecondsAt = n => LAUNCH_MS + (n * 1000n + FPS - 1n) / FPS;
export const activated = n => n === 0n ? 0 : Math.min(PIXELS, n.toString(16).length);
// Precompute the reached-area rectangle for constant-time zoom at any moment.
const rectangles = new Uint16Array(PIXELS*4);
let left=WIDTH, top=HEIGHT, right=0, bottom=0;
SPIRAL.forEach(([x,y],i)=>{
  left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
  rectangles.set([left,top,right-left+1,bottom-top+1],i*4);
});
export function bounds(n, full = false) {
  if (full) return {x:0,y:0,width:WIDTH,height:HEIGHT};
  const index=(Math.max(1,activated(n))-1)*4;
  return {x:rectangles[index],y:rectangles[index+1],width:rectangles[index+2],height:rectangles[index+3]};
}
export function scientificParts(n) {
  if (!n) return {mantissa:0,exponent:0};
  const hex=n.toString(16), prefix=hex.slice(0,13);
  const log=Math.log10(parseInt(prefix,16))+(hex.length-prefix.length)*Math.log10(16);
  const exponent=Math.floor(log);
  return {mantissa:10**(log-exponent),exponent};
}
export function scientific(n, significant = 5) {
  if (n<10n**BigInt(significant)) return n.toString();
  const {mantissa,exponent}=scientificParts(n);
  let rounded=Number(mantissa.toPrecision(significant)), power=exponent;
  if(rounded>=10){rounded/=10;power++;}
  return `${rounded.toFixed(significant-1)} × 10^${power}`;
}
export function duration(ms) {
  if (ms < 0n) ms = 0n;
  if (ms < 1000n) return `${ms} ms`;
  const seconds = ms / 1000n;
  if (seconds >= 315569520n) return `${scientific(seconds / 31556952n)} years`;
  return `${seconds / 86400n}d ${seconds / 3600n % 24n}h ${seconds / 60n % 60n}m ${seconds % 60n}s`;
}
const leap = y => y % 4n === 0n && (y % 100n !== 0n || y % 400n === 0n);
const yearDays = y => { const a=y-1n; return 365n*a+a/4n-a/100n+a/400n; };
const months = y => [31,leap(y)?29:28,31,30,31,30,31,31,30,31,30,31];
const EPOCH_DAYS = yearDays(1970n);
export function parseUTC(value) {
  const match = new RegExp(`^(\\d{4,${MAX_DECIMAL_DIGITS}})-(\\d{2})-(\\d{2})T(\\d{2}):(\\d{2})(?::(\\d{2}))?$`).exec(value);
  if (!match) throw new Error('Use a positive year and YYYY-MM-DDTHH:MM:SS (UTC).');
  const [,year,month,day,hour,minute,second='0'] = match;
  const y=BigInt(year), m=Number(month), d=Number(day), h=Number(hour), min=Number(minute), s=Number(second);
  if (y < 1n || m<1 || m>12 || d<1 || d>months(y)[m-1] || h>23 || min>59 || s>59) throw new Error('Enter a valid Gregorian date and time.');
  const days = yearDays(y) + BigInt(months(y).slice(0,m-1).reduce((a,b)=>a+b,0)+d-1) - EPOCH_DAYS;
  return ((days*24n+BigInt(h))*3600n+BigInt(min*60+s))*1000n;
}
export function formatUTC(ms, compact = false) {
  let days = ms / 86400000n + EPOCH_DAYS;
  let year = days*400n/146097n+1n;
  while (yearDays(year)>days) year--;
  while (yearDays(year+1n)<=days) year++;
  let remainder = Number(days-yearDays(year)), month=1;
  for (const length of months(year)) { if (remainder<length) break; remainder-=length; month++; }
  const pad = n => String(n).padStart(2,'0');
  const seconds = ms/1000n % 86400n;
  const yearText=compact && year>999999999999n ? `Year ${scientific(year,7)} · ` : `${year.toString().padStart(4,'0')}-`;
  return `${yearText}${pad(month)}-${pad(remainder+1)}T${pad(seconds/3600n)}:${pad(seconds/60n%60n)}:${pad(seconds%60n)}`;
}
export function sliderFrame(value) {
  if (!Number.isFinite(value) || value <= 0) return 0n;
  if (value >= 10000) return TOTAL-1n;
  const exponent = value / 10000 * (PIXELS*4);
  const whole=Math.floor(exponent);
  const topBits=Math.min(48,whole);
  const prefix=BigInt(Math.floor(2**(exponent-whole)*2**topBits));
  const remaining=whole-topBits;
  if(!remaining) return prefix;
  // Fill the low-order digits rather than leaving them zero. The leading 49
  // bits retain logarithmic ordering; a reproducible sample fills the interior.
  let state=((Math.imul(Math.round(value*1000000),2654435761)^whole)>>>0)||0x9e3779b9;
  const length=Math.ceil(remaining/4), digits=new Array(length);
  for(let i=0;i<length;i++) {
    state^=state<<13;state^=state>>>17;state^=state<<5;
    digits[i]=(state&15).toString(16);
  }
  const mask=(1n<<BigInt(remaining))-1n;
  return clamp((prefix<<BigInt(remaining)) | (BigInt('0x'+digits.join(''))&mask));
}
export function sliderValue(n) {
  if (!n) return 0;
  const bits = n.toString(2).length;
  const shift = Math.max(0,bits-40);
  return Math.round((Math.log2(Number(n >> BigInt(shift)))+shift)/(PIXELS*4)*10000);
}
export function nearestColour(r,g,b) {
  let best=0, distance=Infinity;
  RGB.forEach((rgb,i) => { const d=(r-rgb[0])**2+(g-rgb[1])**2+(b-rgb[2])**2; if(d<distance){best=i;distance=d;} });
  return best;
}
