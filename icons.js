const ink = '#10274b'
const art = {
  duel: `<g stroke-linejoin="round"><path d="M45 34L59 51Q63 57 56 61L38 42Z" fill="#ffc067"/><path d="M46 45Q58 45 61 30C65 8 42 0 32 12Q21 25 32 37Z" fill="#418bff"/><path d="M19 35L4 52Q1 58 9 61L27 41Z" fill="#ffc067"/><path d="M18 45Q5 44 3 30C0 10 20 3 32 13Q46 26 32 38Z" fill="#ff5061"/><path d="M10 26Q11 17 20 16" stroke="white" stroke-linecap="round"/><circle cx="34" cy="49" r="9" fill="#fff6c2"/><path d="M33 43Q39 44 39 49" stroke="white" stroke-linecap="round"/></g>`,
  wifi: `<path d="M6 22Q32 1 58 22M15 33Q32 18 49 33M24 44Q32 36 40 44" stroke-width="6"/><circle fill="currentColor" cx="32" cy="54" r="3"/>`,
  whistle: `<path d="M25 29Q4 28 7 17Q10 6 19 14L24 20" fill="none" stroke-width="4"/><path d="M13 30Q21 21 32 22L52 10L61 23L40 36C43 58 19 64 9 49Q3 39 13 30Z" fill="#009f91"/><path d="M12 26Q21 18 30 20L51 8L58 19L37 32C43 49 22 59 10 45Q3 35 12 26Z" fill="#43e3c0"/><circle cx="22" cy="36" r="9" fill="#ffffce"/><path d="M34 18L39 24L45 21L40 15" fill="#16345b" stroke-width="2"/><path d="M15 26L20 24M25 10L27 3M34 11L38 6" stroke="#ffe935" stroke-width="4"/>`,
  cup: `<g fill="#ffab1b"><path d="M16 13H5Q5 35 24 34L40 34Q59 35 59 13H48v6h5q-1 9-12 9H23q-11 0-12-9h5Z"/><path d="M29 35L26 48H20L17 56H47L44 48H38L35 35"/></g><path fill="#ffda34" d="M14 8H50Q49 40 32 40Q15 40 14 8Z"/><path d="M17 10H46M20 16L22 25" stroke="#fff8bb"/><path fill="white" stroke="#ef8817" stroke-width="2" d="M32 13L35 19L42 20L37 25L38 32L32 29L26 32L27 25L22 20L29 19Z"/><rect x="15" y="51" width="34" height="8" rx="2" fill="#b56a30"/><path d="M24 55H38" stroke="#ffeb65"/>`,
  bat: `<path d="M36 46Q29 42 22 46L12 58Q8 61 4 54L17 40Q20 36 17 28" fill="#ffb561"/><path fill="#ffb349" d="M18 18C31-3 67 15 53 38Q40 56 22 40Q10 30 18 18Z"/><path fill="#ff4048" d="M18 14C32-6 64 12 52 33Q41 52 22 36Q9 25 18 14Z"/><path stroke="#ffabb0" d="M21 20Q24 13 31 13"/><circle cx="50" cy="49" r="10" fill="#dce9ff"/><circle cx="48" cy="46" r="6" fill="white" stroke="none"/>`,
  target: `<circle cx="29" cy="35" r="25" fill="#ff5055"/><circle cx="29" cy="35" r="18" fill="white"/><circle cx="29" cy="35" r="10" fill="#fa4848"/><path stroke-width="5" d="M29 35L52 12"/><path d="M43 21V12L53 3V12H62L52 21Z" fill="#42c4ff"/>`,
  lab: `<path d="M23 7H41V13H39V26L56 50Q60 58 49 58H15Q4 58 8 50L25 26V13H23Z" fill="#dcfcff"/><path d="M20 37Q25 33 32 37T45 37L55 52Q56 57 48 57H15Q6 57 10 51Z" fill="#20dbbb" stroke-width="2"/><path d="M24 13H39"/><g fill="white" stroke="none"><circle cx="24" cy="47" r="4"/><circle cx="35" cy="51" r="2"/><circle cx="31" cy="41" r="2"/></g><circle cx="48" cy="24" r="5" fill="#76edff"/><circle cx="13" cy="15" r="4" fill="#75eaff"/>`,
  skill: `<path d="M32 3L58 14L55 40Q52 52 32 61Q10 51 9 40L6 14Z" fill="#ffb920"/><path fill="#2075dd" d="M32 10L51 18L49 38Q46 47 32 54Q17 46 15 38L13 18Z"/><path fill="#ffde34" d="M33 13L20 35H31L26 49L45 26H34L41 13Z" stroke="white" stroke-width="2"/>`,
  bag: `<path d="M18 22Q18 3 32 3T46 22H40Q39 9 32 9T24 22Z" fill="#ffb647"/><rect x="4" y="16" width="56" height="42" rx="9" fill="#3062b3"/><rect x="5" y="16" width="54" height="34" rx="7" fill="#ff8832"/><path d="M6 25H58M15 38H49"/><path d="M17 27V32" stroke="white"/><path fill="#f04339" d="M25 35L35 28L41 36L32 44Z"/>`,
  book: `<path fill="#468cef" d="M9 11L52 5L56 53L12 59Q6 59 6 53V16Z"/><path fill="#fff" d="M10 48L53 42V52L11 57Q4 56 10 48Z"/><path fill="#39a5fa" d="M7 51V15Q7 10 13 9L53 4V43L13 48Z"/><path d="M16 10V46"/><path fill="#ffe54e" d="M34 13L38 20L46 20L40 26L42 34L34 31L27 36L28 28L22 23L30 21Z"/><path fill="#ff514f" d="M40 46V60L45 55L50 59V45"/>`,
  coin: `<circle fill="#ff9920" cx="32" cy="33" r="28"/><circle fill="#ffde38" cx="32" cy="30" r="26" stroke="#fff4ad"/><circle fill="#ffb114" cx="32" cy="30" r="19" stroke="#f58a0d"/><path fill="#fff080" stroke="none" d="M32 12L38 23L50 25L41 34L43 46L32 40L21 46L23 34L14 25L26 23Z"/>`,
  sound: `<path fill="currentColor" d="M8 24H19L34 11V53L19 40H8Z"/><path d="M43 23Q51 32 43 41M50 14Q65 32 50 50" stroke-width="5"/>`,
  muted: `<path fill="currentColor" d="M8 24H19L34 11V53L19 40H8Z"/><path d="M43 24L58 40M43 40L58 24" stroke-width="5"/>`,
  gear: `<path fill="currentColor" fill-rule="evenodd" stroke="none" d="M26 4H38L40 11L45 13L52 10L59 21L54 27V36L59 42L52 54L44 51L40 53L38 60H26L24 53L19 51L12 54L5 43L10 36V28L5 21L12 10L19 13L24 11ZM32 21a11 11 0 1 0 .01 0Z"/>`,
  help: '<path d="M19 23C19 6 47 6 45 23C44 32 32 31 32 41M32 51V52" stroke-width="8"/>',
  close: '<path d="M15 15L49 49M15 49L49 15" stroke-width="8"/>',
  pause: '<path d="M22 14V50M42 14V50" stroke-width="11"/>',
  arrow: '<path d="M23 14L41 32L23 50" stroke-width="9"/>',
}
function icon(id) {
  return `<svg aria-hidden="true" class="icon ${id}" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">${art[id]}</svg>`
}
function logo() {
  const word = '<text x="40" y="113" textLength="666" lengthAdjust="spacingAndGlyphs">TheChopper</text>'
  return `<svg class="logo" viewBox="0 0 750 230" role="img" aria-label="TheChopper 削球手">
<defs><linearGradient id="gold" x2="0" y2="1"><stop stop-color="#ffff9b"/><stop offset=".47" stop-color="#ffda23"/><stop offset=".48" stop-color="#ffc511"/><stop offset="1" stop-color="#ff8216"/></linearGradient><linearGradient id="ice" x2="0" y2="1"><stop stop-color="white"/><stop offset=".57" stop-color="white"/><stop offset=".58" stop-color="#daeaff"/><stop offset="1" stop-color="#94caff"/></linearGradient></defs>
<g transform="rotate(-5 380 110) skewX(-11) translate(22 0)" stroke-linejoin="round">
<path d="M4 116L660 73L729 85L618 129L740 116L534 156L154 154L257 138L26 140L135 118Z" fill="#ff4434" stroke="#fff" stroke-width="8" paint-order="stroke"/>
<g style="font:119px Title,Arial;letter-spacing:-7px" stroke="${ink}">
<g stroke="white" stroke-width="35" transform="translate(0 5)">${word}</g>
<g stroke-width="25" transform="translate(0 8)">${word}</g>
<g stroke-width="20">${word}</g>
<text x="40" y="113" stroke="none" textLength="666" lengthAdjust="spacingAndGlyphs" fill="url(#gold)"><tspan fill="url(#ice)">The</tspan>Chopper</text>
</g>
<path d="M180 153L565 153L528 204H144Z" fill="${ink}" stroke="#fff" stroke-width="5" paint-order="stroke"/>
<text fill="#fff" x="356" y="193" font-size="41" font-weight="1000" text-anchor="middle">削　球　手</text>
<g fill="#ffdc24" font-size="31"><text x="197" y="190">★</text><text x="478" y="190">★</text></g>
</g></svg>`
}
