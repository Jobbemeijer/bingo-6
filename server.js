const http = require('http');
const fs = require('fs');

// Pas deze lijst gerust aan (minstens 25 regels)
const GOALS = [
 'Parachute in een zwembad','Backflip door het donutbord','Selfie met een orka','Een mijl dronken rijden',
 'Spot een alligator','Steel een boot','Vlieg een helikopter','Haal 5 sterren','Ontsnap aan de politie',
 'Word gearresteerd','Spring van een brug','Rijd op een jetski','Beroof een winkel','Koop nieuwe kleren',
 'Neem een tattoo','Ga naar een stripclub','Zwem met een haai','Crash een vliegtuig','Wheelie van 5 seconden',
 'Word aangereden','NPC scheldt je uit','Ga vissen','Eet fastfood','Verander je kapsel','Spot een flamingo',
 'Rijd door een moeras','Win een straatrace','Luister een heel nummer op de radio','Land op een dak',
 'Steel een politieauto','Maak een salto met een auto','Ga sporten','Krijg klappen van een NPC',
 'Vind een airboat','Bekijk de zonsondergang','Post iets op de in-game social media'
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
