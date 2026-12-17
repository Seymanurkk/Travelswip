const fs = require('fs')
const p = __dirname + '/data/cities.json'
const cities = JSON.parse(fs.readFileSync(p, 'utf8'))

const FIXES = {
  istanbul:  'https://i.pinimg.com/736x/14/67/fe/1467fece301fe1421081486828dc6f77.jpg',
  ankara:    'https://i.pinimg.com/1200x/be/75/9a/be759a0a3531326831425b35e35be906.jpg',
  izmir:     'https://i.pinimg.com/736x/41/f8/11/41f81145d6eb284919ee1fdfa2d57371.jpg',
  kapadokya: 'https://i.pinimg.com/736x/15/3a/5d/153a5d8bb7e3b55519d06ecf13cb4968.jpg',
  antalya:   'https://i.pinimg.com/1200x/7f/31/db/7f31dbf951985db754e9fb398458ab20.jpg',
  denizli:   'https://i.pinimg.com/736x/30/e3/ed/30e3edb06bd240d0b3db36a4da39b675.jpg',
  trabzon:   'https://i.pinimg.com/1200x/ca/ed/7b/caed7bbdc48ab7227cb02df2e6eaf1e1.jpg',
  ordu:      'https://i.pinimg.com/736x/1f/60/16/1f601691597d365b60579dea187e1f78.jpg',
  rize:      'https://i.pinimg.com/1200x/be/75/9a/be759a0a3531326831425b35e35be906.jpg',
}

let n = 0
for (const c of cities) {
  if (FIXES[c.id]) { c.image = FIXES[c.id]; n++; console.log('✅', c.id) }
}
fs.writeFileSync(p, JSON.stringify(cities, null, 2), 'utf8')
console.log('\nupdated', n, 'cities')
