// Avatar pixel art original, dessiné en SVG (grille 32 × 40).
// Le rang change la tenue ; l'équipement s'ajoute selon les compétences.

const C = {
  ink: '#2b1d10', skin: '#e8b98a', skinS: '#cf9a6c', hair: '#5a3a1e', eye: '#2b1d10', mouth: '#a0624a',
  wood: '#7a5530', woodL: '#9c7040', leather: '#6e4a2a', leatherD: '#4a3220', gold: '#d9a93a', goldD: '#a87822',
  steel: '#b7bcc4', steelD: '#8d9299', blue: '#2f6f96', blueL: '#4f94bd', red: '#8a2b1f', redL: '#b0402f',
  green: '#4f6b3a', greenD: '#2f4a2e', light: '#ffe08a',
};

// Tenue de base par rang
const OUTFITS = [
  /* villageois */ { tunic: '#b08a52', tunicS: '#93703f', pants: '#6b5a45', shoes: '#4a3523', belt: '#c9a96a' },
  /* voyageur   */ { tunic: '#7d6a3c', tunicS: '#665530', pants: '#5c4f3c', shoes: '#4a3523', belt: '#6e4a2a', collar: '#5d6b3a' },
  /* éclaireur  */ { tunic: '#7d8a4a', tunicS: '#66723c', pants: '#4f4536', shoes: '#3e2c1c', belt: '#4a3220', vest: '#6e4a2a', hood: '#4f6b3a' },
  /* rôdeur     */ { tunic: '#3f5a36', tunicS: '#33492c', pants: '#3e3a30', shoes: '#33261a', belt: '#4a3220', vest: '#5a3c22', hood: '#2f4a2e', cloak: '#2f4a2e' },
  /* chevalier  */ { tunic: '#8d9299', tunicS: '#767b82', pants: '#4a4a52', shoes: '#3a3a40', belt: '#4a3220', mail: true, tabard: '#8a2b1f', plates: '#b7bcc4' },
  /* héros      */ { tunic: '#8d9299', tunicS: '#767b82', pants: '#4a4a52', shoes: '#3a3a40', belt: '#d9a93a', mail: true, tabard: '#7a1f1a', plates: '#c8ccd3', trim: '#d9a93a', cloak: '#7a1f1a', circlet: true, aura: true },
];

export function avatarSvg(D, { big = false } = {}) {
  const rank = Math.max(0, Math.min(OUTFITS.length - 1, D?.rankIdx ?? 0));
  const o = OUTFITS[rank];
  const gear = new Set(D?.gear || []);
  const outl = [], back = [], body = [], front = [];
  const R = (arr, x, y, w, h, fill, outline = true) => {
    arr.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`);
    if (outline) outl.push(`<rect x="${x - 1}" y="${y - 1}" width="${w + 2}" height="${h + 2}" fill="${C.ink}"/>`);
  };
  const disc = (arr, cx, cy, r, fill, outline) => {
    for (let dy = -r; dy <= r; dy++) {
      const h = Math.round(Math.sqrt(r * r - dy * dy));
      if (h > 0) R(arr, cx - h, cy + dy, h * 2, 1, fill, outline);
    }
  };

  // ---------- Arrière-plan : cape, épée dans le dos, sac
  const capeColor = gear.has('cape') ? C.blue : o.cloak;
  if (capeColor) {
    R(back, 9, 13, 14, 7, capeColor);
    R(back, 8, 20, 16, 7, capeColor);
    R(back, 7, 27, 18, 5, capeColor);
    R(back, 8, 28, 1, 4, 'rgba(0,0,0,.18)', false); R(back, 23, 28, 1, 4, 'rgba(0,0,0,.18)', false);
    if (o.trim) R(back, 7, 31, 18, 1, o.trim, false);
  }
  if (gear.has('epee')) {
    R(back, 7, 4, 1, 8, C.steel);          // lame qui dépasse de l'épaule
    R(back, 6, 11, 3, 1, C.gold);          // garde
    R(back, 7, 12, 1, 2, C.leatherD);
  }
  if (gear.has('sac')) {
    R(back, 5, 18, 5, 6, '#8a6a3a');
    R(back, 5, 18, 5, 1, '#6e5228', false);
    R(back, 7, 20, 1, 1, C.gold, false);
  }

  // ---------- Corps
  // jambes
  R(body, 12, 24, 3, 7, o.pants);
  R(body, 17, 24, 3, 7, o.pants);
  // chaussures / bottes
  if (gear.has('bottes')) {
    R(body, 11, 28, 4, 5, '#5a3a1e'); R(body, 17, 28, 4, 5, '#5a3a1e');
    R(body, 11, 28, 4, 1, '#8a5f33', false); R(body, 17, 28, 4, 1, '#8a5f33', false);
  } else {
    R(body, 11, 31, 4, 2, o.shoes); R(body, 17, 31, 4, 2, o.shoes);
  }
  if (o.plates) { R(body, 12, 26, 3, 2, o.plates, false); R(body, 17, 26, 3, 2, o.plates, false); }
  // bras
  R(body, 9, 14, 2, 9, o.tunicS);
  R(body, 21, 14, 2, 9, o.tunicS);
  R(body, 9, 23, 2, 2, C.skin);
  R(body, 21, 23, 2, 2, C.skin);
  // torse + pan de tunique
  R(body, 11, 14, 10, 10, o.tunic);
  R(body, 11, 24, 10, 2, o.tunicS);
  if (o.mail) { // cotte de mailles : petit motif
    for (let y = 15; y < 24; y += 2) for (let x = 11 + (y % 4 === 1 ? 0 : 1); x < 21; x += 2) body.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${o.tunicS}"/>`);
  }
  if (o.vest) { R(body, 11, 14, 3, 8, o.vest, false); R(body, 18, 14, 3, 8, o.vest, false); }
  if (o.tabard) {
    R(body, 14, 15, 4, 10, o.tabard, false);
    if (o.trim) { R(body, 14, 15, 1, 10, o.trim, false); R(body, 17, 15, 1, 10, o.trim, false); }
    R(body, 15, 17, 2, 2, o.trim || C.gold, false); // emblème
  }
  if (o.plates) { R(body, 8, 13, 4, 3, o.plates); R(body, 20, 13, 4, 3, o.plates); if (o.trim) { R(body, 8, 15, 4, 1, o.trim, false); R(body, 20, 15, 4, 1, o.trim, false); } }
  // ceinture
  R(body, 11, 21, 10, 1, o.belt, false);
  if (rank >= 2) R(body, 15, 21, 2, 1, C.gold, false);
  if (o.collar) R(body, 12, 13, 8, 2, o.collar);
  // cou & tête
  R(body, 15, 13, 2, 1, C.skinS, false);
  R(body, 12, 5, 8, 8, C.skin);
  // cheveux ou capuche
  if (o.hood && !o.circlet) {
    R(body, 11, 3, 10, 3, o.hood);
    R(body, 11, 5, 1, 8, o.hood);
    R(body, 20, 5, 1, 8, o.hood);
    R(body, 12, 6, 8, 1, C.hair, false);
  } else {
    R(body, 12, 4, 8, 2, C.hair);
    R(body, 12, 6, 2, 1, C.hair, false); R(body, 18, 6, 2, 2, C.hair, false);
    R(body, 12, 6, 1, 3, C.hair, false); R(body, 19, 6, 1, 3, C.hair, false);
  }
  if (o.circlet) { R(body, 12, 6, 8, 1, C.gold, false); R(body, 15, 6, 2, 1, '#5fc2e8', false); }
  // visage
  body.push(`<rect x="14" y="9" width="1" height="1" fill="${C.eye}"/><rect x="17" y="9" width="1" height="1" fill="${C.eye}"/>`);
  body.push(`<rect x="13" y="10" width="1" height="1" fill="#e79a8a" opacity=".6"/><rect x="18" y="10" width="1" height="1" fill="#e79a8a" opacity=".6"/>`);
  body.push(`<rect x="15" y="11" width="2" height="1" fill="${C.mouth}"/>`);

  // ---------- Équipement en façade
  if (gear.has('bonnet')) { // écharpe des eaux vives
    R(front, 12, 13, 8, 2, C.blueL);
    R(front, 17, 15, 2, 4, C.blueL);
    R(front, 12, 14, 8, 1, C.blue, false);
  }
  if (gear.has('sac')) { // bretelle
    for (let i = 0; i < 8; i++) front.push(`<rect x="${12 + i}" y="${14 + i}" width="1" height="1" fill="${C.leatherD}"/>`);
  }
  if (gear.has('brassards')) { R(front, 9, 19, 2, 3, C.leather, false); R(front, 21, 19, 2, 3, C.leather, false); }
  if (gear.has('broche')) {
    front.push(`<rect x="13" y="15" width="1" height="1" fill="${C.gold}"/><rect x="12" y="15" width="3" height="1" fill="${C.gold}" opacity=".5"/><rect x="13" y="14" width="1" height="3" fill="${C.gold}" opacity=".5"/>`);
  }
  if (gear.has('bourse')) { R(front, 12, 22, 2, 2, '#9c6b1e'); front.push(`<rect x="12" y="22" width="2" height="1" fill="${C.goldD}"/>`); }
  if (gear.has('lanterne')) {
    front.push(`<circle cx="19.5" cy="24" r="3" fill="${C.light}" opacity=".35" class="aura"/>`);
    R(front, 19, 22, 1, 1, C.goldD, false);
    R(front, 18, 23, 3, 3, C.light);
    R(front, 18, 23, 3, 1, C.goldD, false);
  }
  if (gear.has('baton')) {
    R(front, 23, 4, 1, 30, C.wood);
    R(front, 22, 3, 3, 2, C.woodL);
    R(front, 21, 23, 3, 2, C.skin, false); // la main tient le bâton
  }
  if (gear.has('bouclier')) {
    disc(front, 8, 21, 5, C.leatherD, true);
    disc(front, 8, 21, 4, '#8a5a2b', false);
    front.push(`<rect x="4" y="21" width="8" height="1" fill="${C.steelD}"/><rect x="8" y="17" width="1" height="8" fill="${C.steelD}"/>`);
    disc(front, 8, 21, 1, C.gold, false);
  }

  const aura = o.aura ? `<ellipse class="aura" cx="16" cy="20" rx="15" ry="19" fill="url(#glow)"/>` : '';
  return `<svg class="avatar-svg" viewBox="0 0 32 40" ${big ? 'width="190" height="238"' : ''} shape-rendering="crispEdges" role="img" aria-label="Avatar : ${['villageois', 'voyageur', 'éclaireur', 'rôdeur', 'chevalier', 'héros'][rank]}">
    <defs><radialGradient id="glow"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".9"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient></defs>
    ${aura}
    <ellipse cx="16" cy="34" rx="9" ry="2" fill="rgba(60,40,15,.25)" shape-rendering="auto"/>
    <g class="bob">${outl.join('')}${back.join('')}${body.join('')}${front.join('')}</g>
  </svg>`;
}
