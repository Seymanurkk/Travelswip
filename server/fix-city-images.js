const fs = require('fs')
const p = __dirname + '/data/cities.json'
const cities = JSON.parse(fs.readFileSync(p, 'utf8'))

const FIXES = {
  bilecik:  'Bilecik Orhan Gazi Cami 1759b.jpg',
  bingol:   'Yüzen adalar ve bulut.jpg',
  antalya:  "Hadrian's Gate, Antalya 01.jpg",
  canakkale:'Çanakkale, Turkey - Trojan Horse, March 2022.jpg',
  tokat:    'Ballıca Mağarası1.jpg',
}

const url = (f) =>
  'https://commons.wikimedia.org/wiki/Special:FilePath/' +
  encodeURIComponent(f.replace(/ /g, '_')) +
  '?width=1600'

let n = 0
for (const c of cities) {
  if (FIXES[c.id]) {
    c.image = url(FIXES[c.id])
    console.log('patched', c.id, '→', c.image.substring(58, 110), '…')
    n++
  }
}
fs.writeFileSync(p, JSON.stringify(cities, null, 2), 'utf8')
console.log('\nfixed', n, 'cities')
