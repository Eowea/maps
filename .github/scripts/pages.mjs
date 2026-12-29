// Écrit la page de chaque carte, en français (<id>/index.html) et en anglais (en/<nom anglais>/index.html),
// l'accueil anglais (en/index.html) et sitemap.xml, à partir d'index.html, data.js et cartes.js.
// C'est ce que lisent Google et l'aperçu des liens partagés (Discord, X) : ils n'exécutent pas le site.
// À lancer depuis la racine du dépôt : node .github/scripts/pages.mjs
// L'image d'une carte est assets/partage/<id>.jpg (en/<id>.jpg en anglais) ; sans elle, celle de l'accueil sert.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const SITE = 'https://eowea.github.io/maps/';
const MARQUE = '<!-- Page écrite par .github/scripts/pages.mjs : ne pas modifier. -->';

const lire = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const { BATTLEGROUNDS, bgEsc: esc, bgHabillage, bgImage, bgSlugDe, bgTeteDe } = vm.runInNewContext(['data.js', 'cartes.js'].map(lire).join('\n')
  + '\n;({ BATTLEGROUNDS, bgEsc, bgHabillage, bgImage, bgSlugDe, bgTeteDe })');

// Les titres sont ceux que maps.js pose ensuite (pageTitle et homeTitle).
const LANGUES = {
  fr: {
    dossier: '', locale: 'fr_FR', ranked: 'En ranked', resume: 'Résumé de la carte', temps: 'Les temps à connaître', retour: 'réapparition :', conseils: 'Conseils',
    titre: nom => `${nom} : carte HotS, objectif et conseils - Eowea`,
    titreCourt: nom => `${nom} : objectif, minimap et conseils`,
    description: nom => `${nom} dans Heroes of the Storm : l'objectif expliqué, la minimap avec ses points d'intérêt et des conseils.`
  },
  en: {
    dossier: 'en/', locale: 'en_US', ranked: 'In ranked', resume: 'Map Summary', temps: 'Timings to know', retour: 'respawn:', conseils: 'Tips',
    titre: nom => `${nom}: HotS map, objective and tips - Eowea`,
    titreCourt: nom => `${nom}: objective, minimap and tips`,
    description: nom => `${nom} in Heroes of the Storm: the objective explained, the minimap with its points of interest and tips.`,
    accueil: { titre: 'Eowea Maps - HotS Battlegrounds', description: "Eowea's Heroes of the Storm maps: for every battleground, the objective, the points of interest on the minimap and tips to play it well." }
  }
};
const dans = (v, l) => (v && typeof v === 'object' ? v[l] || v.fr : v) || '';

// La bannière est celle de la vraie fiche (renderBgDetail, maps.js) : elle ne bouge pas quand
// maps.js prend la suite. Le reste n'apparaît que si la page tarde vraiment (site.css).
function contenu(b, l) {
  const L = LANGUES[l];
  const temps = [
    ...(b.temps?.debut || []).filter(r => r.time).map(r => [r.time, [dans(r.name, l), dans(r.note, l).replace(/\n/g, ', '), dans(r.respawn, l) && `${L.retour} ${dans(r.respawn, l).replace(/\n/g, ', ')}`].filter(Boolean).join(' - ')]),
    ...(b.temps?.objectif || []).filter(e => dans(e.value, l)).map(e => [dans(e.value, l), dans(e.text, l)])
  ].map(([t, texte]) => `<li><b>${esc(t)}</b> ${esc(texte)}</li>`).join('');
  const { teinte = 250, y = 22 } = bgHabillage(b);
  return `<div class="fiche est-statique" style="--teinte:${teinte};--y:${y}%"><div class="fiche-art" aria-hidden="true">${bgImage(b, 'art')}</div>`
    + `<div class="bloc"><section class="banniere">${bgTeteDe(b, dans(b.name, l), dans(b.headline, l), L.ranked)}</section>`
    + `<div class="carte attente"><h3>${L.resume}</h3><p>${esc(dans(b.objectives, l))}</p>`
    + (temps ? `<h3>${L.temps}</h3><ul>${temps}</ul>` : '')
    + `<h3>${L.conseils}</h3><ul>${(b.tips || []).map(c => `<li>${esc(dans(c, l))}</li>`).join('')}</ul></div></div></div>`;
}

// Le modèle : index.html sans ses commentaires ni les balises propres à l'accueil.
const modele = lire('index.html')
  .replace(/<!--(?!\[)[\s\S]*?-->/g, '')
  .replace(/^\s*<(?:title>.*<\/title>|meta (?:name="(?:description|robots|twitter:[^"]*)"|property="og:[^"]*")[^>]*>|link rel="canonical"[^>]*>)\s*$/gm, '')
  .replace(/\n(?:[ \t]*\n)+/g, '\n');

function remplacer(texte, cherche, par) {
  if (texte.split(cherche).length !== 2) throw new Error(`index.html : « ${cherche} » devrait s'y trouver une fois`);
  return texte.replace(cherche, () => par);
}

// La page d'une carte, ou l'accueil sans carte (en anglais seulement : l'accueil français est index.html).
function page(b, l) {
  const L = LANGUES[l], adresse = `${SITE}${L.dossier}${b ? bgSlugDe(b, l) + '/' : ''}`;
  const nom = b ? dans(b.name, l) : 'Eowea Maps';
  const titre = b ? L.titreCourt(nom) : L.accueil.titre;
  const description = b ? `${L.description(nom)} ${dans(b.headline, l)}`.trim() : L.accueil.description;
  const partage = [b?.id, 'accueil'].map(n => `assets/partage/${L.dossier}${n}.jpg`).find(f => fs.existsSync(f));
  const tete = [
    `<title>${esc(b ? L.titre(nom) : L.accueil.titre)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${adresse}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Eowea Maps" />`,
    `<meta property="og:locale" content="${L.locale}" />`,
    `<meta property="og:url" content="${adresse}" />`,
    `<meta property="og:title" content="${esc(titre)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    ...(partage ? [
      `<meta property="og:image" content="${SITE}${partage}" />`,
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`,
      `<meta property="og:image:alt" content="${esc(nom)}" />`
    ] : []),
    `<meta name="twitter:card" content="summary_large_image" />`,
    // Un visiteur qui a choisi l'autre langue ne voit pas d'abord le texte de celle-ci.
    `<script>try { var l = localStorage.getItem('eowea_lang'); if (l && l !== '${l}') document.documentElement.classList.add('autre-langue'); } catch (e) { /* navigation privée */ }</script>`
  ].map(x => '  ' + x).join('\n');
  let p = remplacer(modele, '<base href="./" />', `<base href="${'../'.repeat((L.dossier ? 1 : 0) + (b ? 1 : 0))}" />\n` + tete);
  p = remplacer(p, '<!DOCTYPE html>', '<!DOCTYPE html>\n' + MARQUE);
  if (l === 'en') {
    p = remplacer(p, '<html lang="fr">', '<html lang="en">');
    p = remplacer(p, 'placeholder="Rechercher une carte..."', 'placeholder="Search for a map..."');
  }
  return b ? remplacer(p, '<div id="detailView"></div>', `<div id="detailView">${contenu(b, l)}</div>`) : p;
}

function ecrire(fichier, texte) {
  if (fs.existsSync(fichier) && lire(fichier) === texte) return 0;
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  fs.writeFileSync(fichier, texte);
  return 1;
}

const cartes = BATTLEGROUNDS.filter(b => b.enabled !== false);
const estPage = d => fs.existsSync(`${d}/index.html`) && lire(`${d}/index.html`).includes(MARQUE);
const gardes = new Set(['en']);
let ecrites = 0, retirees = 0;
for (const b of cartes) for (const l in LANGUES) {
  // Le nom devient un dossier : ni caractère spécial, ni dossier déjà pris par autre chose.
  const nom = bgSlugDe(b, l), dossier = LANGUES[l].dossier + nom;
  if (!/^[a-z0-9_-]+$/i.test(nom) || gardes.has(dossier) || (fs.existsSync(dossier) && !estPage(dossier))) throw new Error(`Nom inutilisable comme adresse : ${dossier}`);
  gardes.add(dossier);
  ecrites += ecrire(`${dossier}/index.html`, page(b, l));
}
ecrites += ecrire('en/index.html', page(null, 'en'));

// Une carte retirée, masquée ou renommée n'a plus son ancienne page.
for (const { dossier } of Object.values(LANGUES)) {
  for (const d of fs.readdirSync(dossier || '.', { withFileTypes: true })) {
    const chemin = dossier + d.name;
    if (!d.isDirectory() || gardes.has(chemin) || !estPage(chemin)) continue;
    fs.unlinkSync(`${chemin}/index.html`);
    if (!fs.readdirSync(chemin).length) fs.rmdirSync(chemin);
    retirees++;
  }
}

// Le plan du site dit aussi à Google quelles pages sont la même dans l'autre langue.
const url = b => {
  const adresses = Object.entries(LANGUES).map(([l, L]) => [l, `${SITE}${L.dossier}${b ? bgSlugDe(b, l) + '/' : ''}`]);
  const autres = adresses.map(([l, a]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${a}"/>`).join('');
  return adresses.map(([, a]) => `  <url><loc>${a}</loc>${autres}</url>`).join('\n');
};
ecrites += ecrire('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n`
  + [null, ...cartes].map(url).join('\n') + '\n</urlset>\n');

console.log(`${cartes.length} cartes, ${ecrites} fichier(s) écrit(s), ${retirees} page(s) retirée(s)`);
