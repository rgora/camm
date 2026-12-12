const heightControl = document.querySelector('#plane-height');
const lockScale = document.querySelector('#lock-scale');
const message = document.querySelector('#plane-message');
const grid = document.querySelector('#error-grid');
const cache = new Map();
const panels = [];
let fixedBound;
let activePlane;
let timer;

for (const method of ['One centre', 'CAMM', 'Stone DMA']) {
  for (const rank of ['Charges', '+ dipoles', '+ quadrupoles']) {
    const panel = document.createElement('div');
    panel.innerHTML = '<strong>' + method + '</strong><br>' + rank +
      '<canvas width="303" height="303"></canvas><small></small>';
    grid.append(panel);
    panels.push(panel);
  }
}

function drawPlane(k) {
  const values = cache.get(k);
  const [maximum, rms] = planeStats[k];
  const bound = lockScale.checked ? fixedBound : maximum;
  const label = bound.toPrecision(3);
  document.querySelector('#negative').textContent = '−' + label;
  document.querySelector('#positive').textContent = '+' + label;
  panels.forEach((panel, index) => {
    const ctx = panel.querySelector('canvas').getContext('2d');
    const pixels = ctx.createImageData(101, 101);
    for (let y = 0; y < 101; y++) {
      for (let x = 0; x < 101; x++) {
        // The water geometry is symmetric about x = 0.
        const offset = (index*101 + 100-y)*51 + Math.abs(x-50);
        const value = values[offset]*maximum/(32767*bound);
        const strength = Math.min(1, Math.abs(value));
        const rgb = value < 0 ? [20,75,140] : [175,24,40];
        const pixel = 4*(101*y+x);
        for (let channel = 0; channel < 3; channel++) {
          pixels.data[pixel+channel] = 255 + strength*(rgb[channel]-255);
        }
        pixels.data[pixel+3] = 255;
      }
    }
    const source = document.createElement('canvas');
    source.width = source.height = 101;
    source.getContext('2d').putImageData(pixels, 0, 0);
    ctx.drawImage(source, 0, 0, 303, 303);
    ctx.lineWidth = 1.6;
    for (const [x,y] of [[0,0],[1.431,1.108],[-1.431,1.108]]) {
      ctx.beginPath();
      ctx.arc(151.5+30*x, 151.5-30*y, 4, 0, 2*Math.PI);
      ctx.stroke();
    }
    panel.querySelector('small').textContent = 'RMS ' + rms[index].toPrecision(3);
  });
  activePlane = k;
  message.textContent = 'Maps at ' + (k/10).toFixed(1) + ' bohr' +
    (maximum > bound ? ' · Colours saturate beyond the locked limits.' : '');
  document.querySelector('#static-water').hidden = true;
  grid.hidden = false;
}

async function loadPlane() {
  const k = Number(heightControl.value);
  try {
    if (!cache.has(k)) {
      const response = await fetch('planes/' + k + '.bin');
      if (!response.ok) throw Error();
      const values = new Int16Array(await response.arrayBuffer());
      if (values.length !== 9*101*51) throw Error();
      cache.set(k, values);
    }
    if (Number(heightControl.value) === k) drawPlane(k);
  } catch {
    if (Number(heightControl.value) !== k) return;
    message.textContent = 'Could not load this plane. Move the slider to retry. Static maps at 2 bohr are shown below.';
    grid.hidden = true;
    document.querySelector('#static-water').hidden = false;
  }
}
heightControl.oninput = () => {
  document.querySelector('#plane-value').textContent = (heightControl.value/10).toFixed(1);
  message.textContent = 'Loading maps…';
  clearTimeout(timer);
  timer = setTimeout(loadPlane, 55);
};
lockScale.onchange = () => {
  fixedBound = planeStats[activePlane || 20][0];
  if (activePlane) drawPlane(activePlane);
};
loadPlane();
