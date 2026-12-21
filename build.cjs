// Produce a single-file edition that works directly from file:// without a server.
const fs = require('node:fs')
const read = (path) => fs.readFileSync(path, 'utf8')
function embed(path, type) {
  return 'data:' + type + ';base64,' + fs.readFileSync(path).toString('base64')
}
const html = read('index.html')
  // The cover is already embedded in the stylesheet in the offline edition.
  .replace(/<link rel="preload" as="image" [^>]+>\n/, '')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + read('style.css') + '</style>')
  // The hosted edition fetches PeerJS from this repository only when pairing.
  // Keep that same version inside the portable single-file edition.
  .replace('<script src="lanlink.js"></script>', '<script src="assets/peer.js"></script>\n$&')
  .replace(
    /<script src="((?:assets\/)?[a-z]+\.js)"><\/script>/g,
    (_, path) => '<script>\n' + read(path) + '\n</script>',
  )
  .replaceAll('assets/title.woff2', () => embed('assets/title.woff2', 'font/woff2'))
  .replace(/assets\/(cover|court|gym|arena|paris|crown)\.webp/g, (file) => embed(file, 'image/webp'))
  .replace(
    '</body>',
    () => '<template id="archivo-license">' + read('assets/font-license.txt') + '</template>\n</body>',
  )
fs.writeFileSync('TheChopper.html', html)
console.log('TheChopper.html · ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB')
