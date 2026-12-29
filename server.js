const http = require('http');
const fs = require('fs');

// Eén taak per regel, tussen '...' met een komma erachter (minstens 25)
const GOALS = [
    'Haal 4 sterren en ontsnap levend',
    'Overleef 5 minuten met 3+ sterren',
    'Steel 3 verschillende boten',
    'Beroof 3 winkels',
    'Win 1 straatrace',
    'Maak een selfie met 3 verschillende diersoorten',
    'Vang 3 verschillende vissen',
    'Rijd van de ene kant van de kaart naar de andere',
    'Vang een dier van $500',
    'Spring met een fiets over een auto',
    'Steel een vliegtuig en land op een ander vliegveld',
    'Steel een helikopter en land op 3 daken',
    'Parachute 2 keer in een zwembad',
    'Rij 3 haltes met een bus',
    'Rij 1 halte met de trein',
    'Verzamel 3 sportwagens op één plek',
    'Rijd 2 mijl tegen het verkeer in zonder crash',
    'Koop een nieuwe outfit en een nieuw kapsel',
    'Verdien $25.000 in de game',
    'Vind een airboat in het moeras',
    'Beklim het hoogste punt dat je kunt vinden en parachute er levend af',
    'Maak 3 backflips met een motor',
    'Haal 3 keer par op verschillende holes',
    'Maak een hole in one',
    'Versla een poule opponent',
    'Rij een ronde over de gellhorn speedway',
    'Speel een potje Street trash 3',
    'Haal goud op een master gunrange',
    'Rijd 2 mijl dronken met een groene engine',
    'Klaar 3 operations levend op rij',
    'Haal goud met een top fun drone',
    'Verzamel 3 npc voertuigen in verschillende kleuren',
    'Maak een 360 spin midair met een auto',
    'Maak een wheelie van 8 seconden',
    'Rij een mijl met lekke banden',
    'Gooi poep op een npc',
    'Scoor 3 3 punters',
    'Scoor op 3 verschillende baskets',
    'Mediteer',
    'Krijg een striptease',
    'Wordt dronken in een bar',
    'Zwem 1 mijl',
    'Adtje kratje',
    'Verkoop een supercar',
    'Verlies politie te voet',
    'Laat een npc iets uit zijn handen vallen',
    'Haal 6 sterren',
    'Pak een ferry',
    'Kom een bug/glitch tegen',
    'Verkoop 3 autos',
    'Steel een straaljager en overleef 3 min',
    'Haal je strength workout in een gym',
    'Haal je cardio workout in een gym',
    'Eet 5 verschillende dingen',
    'Upgrade de engine van een auto volledig',
    'Maak een foto van een rijdende politie auto',
    'Ontspoor een trein',
    'Blaas 3 voertuigen op met 1 explosie',
    'Verstop onopgemerkt 3 npcs in een toilet',
    'Land met je motor op een dak',
];

// Chaos 2.0: pas de modifiers hier aan
const MODS = ['Je mag niet rennen','Geen wapens gebruiken','Alleen in trucks rijden','Wissel van character','Geen healing'];
const roll = (old) => { const o = MODS.filter(m => m !== old); return o[Math.floor(Math.random() * o.length)]; };
// nieuwe modifier willekeurig na 8 tot 15 minuten (8 + max 7 extra)
const DUUR = 6; // zoveel minuten telt de modifier
const timing = () => ({ next: Date.now() + (8 + Math.random() * 7) * 60000, until: Date.now() + DUUR * 60000 });
const newChaos = (on) => on ? { mod: roll(), ...timing() } : null;

const okPlayer = x => !!x && typeof x.name === 'string' && x.name.length <= 12 && /^#[0-9a-f]{6}$/i.test(x.color);
const DEFAULTS = [{ name: 'Speler 1', color: '#ff4fa3' }, { name: 'Speler 2', color: '#27d9d0' }];
const newState = (t, on, players = DEFAULTS) => ({ players, chaos: newChaos(on),
  board: [...GOALS].map(g => [Math.random(), g]).sort((a, b) => a[0] - b[0]).slice(0, 25).map(x => x[1]),
  owners: Array(25).fill(0), t
});
let state = newState(0);
const clients = new Set();
const send = res => res.write(`data: ${JSON.stringify(state)}\n\n`);
const broadcast = () => clients.forEach(send);
setInterval(() => clients.forEach(r => r.write(': ping\n\n')), 20000);
setInterval(() => {
  const c = state.chaos;
  if (c && Date.now() >= c.next) { c.mod = roll(c.mod); c.next = wait(); broadcast(); }
}, 1000);

const valid = s => s && Number.isFinite(s.t) && Array.isArray(s.board) && s.board.length === 25 &&
  s.board.every(x => typeof x === 'string' && x.length < 80) &&
  Array.isArray(s.owners) && s.owners.length === 25 && s.owners.every(o => [0, 1, 2].includes(o)) &&
  (s.chaos === null || (!!s.chaos && MODS.includes(s.chaos.mod) && Number.isFinite(s.chaos.next)));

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
      } else if (req.url === '/join' && [1, 2].includes(d.p) && okPlayer(d)) {
        state.players = state.players.map((x, i) => i === d.p - 1 ? { name: d.name, color: d.color } : x);
        state.t = Date.now(); broadcast();
      } else if (req.url === '/new') { state = newState(Date.now(), d.chaos === true, state.players); broadcast(); }
      else if (req.url === '/restore' && valid(d) && d.t > state.t) {
        state = { board: d.board, owners: d.owners, t: d.t, chaos: d.chaos,
          players: Array.isArray(d.players) && d.players.length === 2 && d.players.every(okPlayer) ? d.players : DEFAULTS }; broadcast();
      }
      res.end('ok');
    });
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(fs.readFileSync(__dirname + '/index.html'));
}).listen(process.env.PORT || 3000, () => console.log('Bingo op http://localhost:' + (process.env.PORT || 3000)));
