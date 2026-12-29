const http = require('http');
const fs = require('fs');

// Eén taak per regel, tussen '...' met een komma erachter (minstens 25)
const GOALS = [
 'Haal 4 sterren en ontsnap levend',
 'Overleef 3 minuten met 3+ sterren',
 'Steel 3 verschillende boten',
 'Beroof 3 winkels',
 'Win 1 straatrace',
 'Maak een selfie met 3 verschillende diersoorten',
 'Vang 3 vissen',
 'Rijd van de ene kant van de kaart naar de andere',
 'Vaar een halve ronde om de kaart',
 'Ga lopend de halve stad door',
 'Steel een vliegtuig en land het heel',
 'Steel een helikopter en land op 3 daken',
 'Parachute 2 keer in een zwembad',
 'Verzamel 3 verschillende politie- of hulpvoertuigen',
 'Verzamel 3 sportwagens op één plek',
 'Voltooi 1 verhaalmissie',
 'Voltooi 2 zijmissies',
 'Rijd 3 minuten tegen het verkeer in zonder crash',
 'Koop een nieuwe outfit en een nieuw kapsel',
 'Verdien $5.000 in de game',
 'Vind 2 airboats in het moeras',
 'Beklim het hoogste punt dat je kunt vinden en parachute eraf',
 'Maak 3 backflips met een motor',
 'Speel 2 potjes van een minigame',
 'Vind 3 verschillende bijzondere NPC-momenten',
 'Rijd een mijl dronken en kom heel thuis',
 'Win 3 gevechten op rij',
 'Maak een foto op 3 bekende plekken',
 'Verzamel 3 voertuigen in verschillende kleuren',
 'Zoek en selfie met een orka',
];

const newState = (t) => ({
  board: [...GOALS].map(g => [Math.random(), g]).sort((a, b) => a[0] - b[0]).slice(0, 25).map(x => x[1]),
  owners: Array(25).fill(0), t
});
let state = newState(0);
const clients = new Set();
const send = res => res.write(`data: ${JSON.stringify(state)}\n\n`);
const broadcast = () => clients.forEach(send);
setInterval(() => clients.forEach(r => r.write(': ping\n\n')), 20000);

const valid = s => s && Number.isFinite(s.t) && Array.isArray(s.board) && s.board.length === 25 &&
  s.board.every(x => typeof x === 'string' && x.length < 80) &&
  Array.isArray(s.owners) && s.owners.length === 25 && s.owners.every(o => [0, 1, 2].includes(o));

http.createServer((req, res) => {
  if (req.url === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
    clients.add(res); send(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (req.method === 'POST') {
    let body = '';
    req.on('data', d => { body += d; if (body.length > 1e4) req.destroy(); });
    req.on('end', () => {
      let d = {};
      try { d = JSON.parse(body || '{}') || {}; } catch {}
      if (req.url === '/click' && d.t === state.t && Number.isInteger(d.i) && d.i >= 0 && d.i < 25 && [1, 2].includes(d.p)) {
        const o = state.owners[d.i];
        if (o === 0 || o === d.p) { state.owners[d.i] = o ? 0 : d.p; state.t = Date.now(); broadcast(); }
      } else if (req.url === '/new') { state = newState(Date.now()); broadcast(); }
      else if (req.url === '/restore' && valid(d) && d.t > state.t) {
        state = { board: d.board, owners: d.owners, t: d.t }; broadcast();
      }
      res.end('ok');
    });
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(fs.readFileSync(__dirname + '/index.html'));
}).listen(process.env.PORT || 3000, () => console.log('Bingo op http://localhost:' + (process.env.PORT || 3000)));
