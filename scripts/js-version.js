// Dopisuje do linków skryptów js/*.js w index.html skrót zawartości (?v=...), żeby przeglądarki
// nie używały starej wersji kodu z pamięci po zmianach na stronie.
const fs = require('fs');
const crypto = require('crypto');
let html = fs.readFileSync('index.html', 'utf8');
html = html.replace(/src="js\/([\w-]+\.js)(\?v=[^"]*)?"/g, (_, name) => {
  const hash = crypto.createHash('sha1').update(fs.readFileSync('js/' + name)).digest('hex').slice(0, 10);
  return `src="js/${name}?v=${hash}"`;
});
fs.writeFileSync('index.html', html);
console.log('js/*.js?v= zaktualizowane');
