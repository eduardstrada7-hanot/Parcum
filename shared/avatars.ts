export type AvatarCategory = 'human' | 'alien' | 'robot' | 'animal';

export interface AvatarDef {
  id: string;
  name: string;
  category: AvatarCategory;
}

interface Look {
  bg: string;
  skin: string;
  accent: string;
  hair?: string;
  cloth: string;
  kind: AvatarCategory;
  feature: string;
}

export const AVATARS: AvatarDef[] = [
  { id: 'human-trail', name: 'Trailblazer', category: 'human' },
  { id: 'human-meadow', name: 'Meadow Guide', category: 'human' },
  { id: 'human-river', name: 'River Ranger', category: 'human' },
  { id: 'human-dawn', name: 'Dawn Walker', category: 'human' },
  { id: 'human-city', name: 'City Naturalist', category: 'human' },
  { id: 'human-summit', name: 'Summit Scout', category: 'human' },
  { id: 'human-garden', name: 'Garden Keeper', category: 'human' },
  { id: 'alien-starlight', name: 'Starlight', category: 'alien' },
  { id: 'alien-nebula', name: 'Nebula', category: 'alien' },
  { id: 'alien-verdant', name: 'Verdant Martian', category: 'alien' },
  { id: 'alien-crystal', name: 'Crystal', category: 'alien' },
  { id: 'alien-solar', name: 'Solar', category: 'alien' },
  { id: 'alien-void', name: 'Voidwalker', category: 'alien' },
  { id: 'alien-bio', name: 'Bioluminescent', category: 'alien' },
  { id: 'robot-companion', name: 'Park Companion', category: 'robot' },
  { id: 'animal-fox', name: 'Fox', category: 'animal' },
  { id: 'animal-wolf', name: 'Wolf', category: 'animal' },
  { id: 'animal-owl', name: 'Owl', category: 'animal' },
  { id: 'animal-bear', name: 'Bear', category: 'animal' },
  { id: 'animal-redpanda', name: 'Red Panda', category: 'animal' },
  { id: 'animal-cat', name: 'Cat', category: 'animal' },
  { id: 'animal-shiba', name: 'Shiba Dog', category: 'animal' },
  { id: 'animal-rabbit', name: 'Rabbit', category: 'animal' },
  { id: 'animal-deer', name: 'Deer', category: 'animal' },
  { id: 'animal-otter', name: 'Otter', category: 'animal' },
  { id: 'animal-eagle', name: 'Eagle', category: 'animal' },
  { id: 'animal-frog', name: 'Frog', category: 'animal' },
  { id: 'animal-koala', name: 'Koala', category: 'animal' },
  { id: 'animal-penguin', name: 'Penguin', category: 'animal' },
  { id: 'animal-tiger', name: 'Tiger', category: 'animal' },
  { id: 'animal-raccoon', name: 'Raccoon', category: 'animal' },
  { id: 'animal-squirrel', name: 'Squirrel', category: 'animal' },
  { id: 'animal-turtle', name: 'Turtle', category: 'animal' },
  { id: 'animal-lion', name: 'Lion', category: 'animal' },
  { id: 'animal-panda', name: 'Panda', category: 'animal' },
];

const LOOKS: Record<string, Look> = {
  'human-trail': { bg: '#1d4a38', skin: '#8d5a3c', accent: '#f3d48a', hair: '#1a120c', cloth: '#2f6b45', kind: 'human', feature: 'curls' },
  'human-meadow': { bg: '#3d5a2a', skin: '#f0c7a4', accent: '#f6e7c1', hair: '#a34b2a', cloth: '#d9c48a', kind: 'human', feature: 'braid' },
  'human-river': { bg: '#16384a', skin: '#5c3a28', accent: '#7ec8e8', hair: '#0d0d0d', cloth: '#1f7a78', kind: 'human', feature: 'crop' },
  'human-dawn': { bg: '#4a3420', skin: '#c48a62', accent: '#f3d48a', hair: '#d9d3c5', cloth: '#8a6230', kind: 'human', feature: 'wave' },
  'human-city': { bg: '#2a3348', skin: '#b5764a', accent: '#e0b85a', hair: '#2a1a12', cloth: '#a34b32', kind: 'human', feature: 'locs' },
  'human-summit': { bg: '#243044', skin: '#f3d2bc', accent: '#e07a6a', hair: '#6b3a22', cloth: '#c44536', kind: 'human', feature: 'beanie' },
  'human-garden': { bg: '#2d4a32', skin: '#d7a07a', accent: '#f2a0c0', hair: '#1c1410', cloth: '#6b8f4e', kind: 'human', feature: 'long' },
  'alien-starlight': { bg: '#10243a', skin: '#b9d7ff', accent: '#f3d48a', cloth: '#3a5f9a', kind: 'alien', feature: 'antenna' },
  'alien-nebula': { bg: '#2a1840', skin: '#c9a0ff', accent: '#f2a0c0', cloth: '#5a2d82', kind: 'alien', feature: 'three' },
  'alien-verdant': { bg: '#143322', skin: '#6dcc6a', accent: '#d6ff8a', cloth: '#2f6b3a', kind: 'alien', feature: 'wide' },
  'alien-crystal': { bg: '#1a2c3a', skin: '#d7f4ff', accent: '#9ad7ff', cloth: '#4d7c99', kind: 'alien', feature: 'facet' },
  'alien-solar': { bg: '#3a2a10', skin: '#f0c14a', accent: '#fff1b0', cloth: '#c9842a', kind: 'alien', feature: 'halo' },
  'alien-void': { bg: '#0c0c14', skin: '#2a2438', accent: '#9be7be', cloth: '#1a1624', kind: 'alien', feature: 'glow' },
  'alien-bio': { bg: '#0e2a2c', skin: '#3ad0c4', accent: '#b8fff4', cloth: '#1d6b68', kind: 'alien', feature: 'spots' },
  'robot-companion': { bg: '#1c2430', skin: '#c5d0dc', accent: '#f3d48a', cloth: '#6d7c8c', kind: 'robot', feature: 'visor' },
  'animal-fox': { bg: '#3a2414', skin: '#e07a32', accent: '#f6f0e4', cloth: '#a34b1a', kind: 'animal', feature: 'fox' },
  'animal-wolf': { bg: '#243044', skin: '#8b95a3', accent: '#f6f0e4', cloth: '#4a5564', kind: 'animal', feature: 'wolf' },
  'animal-owl': { bg: '#2a2418', skin: '#c4a46a', accent: '#f3d48a', cloth: '#6b5430', kind: 'animal', feature: 'owl' },
  'animal-bear': { bg: '#2a1c14', skin: '#8a5a32', accent: '#f0d2a8', cloth: '#5a3a22', kind: 'animal', feature: 'bear' },
  'animal-redpanda': { bg: '#3a2014', skin: '#d4652a', accent: '#f6f0e4', cloth: '#8a3a18', kind: 'animal', feature: 'redpanda' },
  'animal-cat': { bg: '#2a2430', skin: '#d8c4a8', accent: '#f3d48a', cloth: '#6a5a48', kind: 'animal', feature: 'cat' },
  'animal-shiba': { bg: '#3a2a18', skin: '#e0a15a', accent: '#f6f0e4', cloth: '#a86a32', kind: 'animal', feature: 'shiba' },
  'animal-rabbit': { bg: '#2a3038', skin: '#efe6dc', accent: '#f2a0c0', cloth: '#c8b8aa', kind: 'animal', feature: 'rabbit' },
  'animal-deer': { bg: '#2a3320', skin: '#c4925a', accent: '#f6f0e4', cloth: '#8a6230', kind: 'animal', feature: 'deer' },
  'animal-otter': { bg: '#1c3030', skin: '#8a6240', accent: '#f0d2a8', cloth: '#5a4030', kind: 'animal', feature: 'otter' },
  'animal-eagle': { bg: '#243044', skin: '#f6f0e4', accent: '#f3d48a', cloth: '#6b4a22', kind: 'animal', feature: 'eagle' },
  'animal-frog': { bg: '#1c3a22', skin: '#5cb85c', accent: '#f3d48a', cloth: '#2f6b32', kind: 'animal', feature: 'frog' },
  'animal-koala': { bg: '#2a3034', skin: '#b7c0c8', accent: '#f6f0e4', cloth: '#6d7880', kind: 'animal', feature: 'koala' },
  'animal-penguin': { bg: '#1a2430', skin: '#f6f0e4', accent: '#f3d48a', cloth: '#1a1a1a', kind: 'animal', feature: 'penguin' },
  'animal-tiger': { bg: '#3a2410', skin: '#e08a2a', accent: '#1a120c', cloth: '#a85a18', kind: 'animal', feature: 'tiger' },
  'animal-raccoon': { bg: '#242830', skin: '#9aa3ad', accent: '#1a1a1a', cloth: '#4a5560', kind: 'animal', feature: 'raccoon' },
  'animal-squirrel': { bg: '#3a2a18', skin: '#c47a3a', accent: '#f6f0e4', cloth: '#8a5224', kind: 'animal', feature: 'squirrel' },
  'animal-turtle': { bg: '#1c3a28', skin: '#7aaa4a', accent: '#f3d48a', cloth: '#3d6b32', kind: 'animal', feature: 'turtle' },
  'animal-lion': { bg: '#3a2a10', skin: '#e0b05a', accent: '#8a5a18', cloth: '#c4842a', kind: 'animal', feature: 'lion' },
  'animal-panda': { bg: '#243028', skin: '#f6f0e4', accent: '#1a1a1a', cloth: '#2a2a2a', kind: 'animal', feature: 'panda' },
};

export const DEFAULT_AVATAR = 'human-trail';

export function avatarById(id: string | null | undefined): AvatarDef {
  return AVATARS.find((avatar) => avatar.id === id) ?? AVATARS[0];
}

export function avatarsIn(category: AvatarCategory): AvatarDef[] {
  return AVATARS.filter((avatar) => avatar.category === category);
}

function humanBits(look: Look): string {
  const hair = look.hair ?? '#1a120c';
  if (look.feature === 'curls') {
    return `<circle cx="40" cy="34" r="8" fill="${hair}"/><circle cx="64" cy="30" r="9" fill="${hair}"/><circle cx="86" cy="36" r="8" fill="${hair}"/><path d="M34 48c4-16 52-16 56 0" fill="${hair}"/>`;
  }
  if (look.feature === 'braid') {
    return `<path d="M38 40c6-18 46-18 52 2v18c-8-10-44-10-52 0z" fill="${hair}"/><path d="M84 58c8 10 6 28-2 36" stroke="${hair}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  }
  if (look.feature === 'locs') {
    return `<path d="M36 42c8-16 48-16 56 0" fill="${hair}"/><path d="M40 50v28M52 48v32M64 46v34M76 48v32M88 50v28" stroke="${hair}" stroke-width="5" stroke-linecap="round"/>`;
  }
  if (look.feature === 'beanie') {
    return `<path d="M36 46c6-20 50-20 56 0v8H36z" fill="${look.cloth}"/><circle cx="64" cy="24" r="5" fill="${look.accent}"/>`;
  }
  if (look.feature === 'long') {
    return `<path d="M34 44c4-18 56-18 60 2v40c-6-8-14-6-18 2-8-12-28-12-36 0-4-8-10-8-16-2z" fill="${hair}"/>`;
  }
  if (look.feature === 'wave') {
    return `<path d="M34 46c8-18 52-20 60 0-10-6-18 2-28-2-10 6-20-2-32 2z" fill="${hair}"/>`;
  }
  return `<path d="M38 44c6-14 46-14 52 0v6H38z" fill="${hair}"/>`;
}

function alienBits(look: Look): string {
  if (look.feature === 'antenna') {
    return `<path d="M50 28c0-12 4-16 4-16M78 28c0-12-4-16-4-16" stroke="${look.accent}" stroke-width="3"/><circle cx="54" cy="10" r="3" fill="${look.accent}"/><circle cx="74" cy="10" r="3" fill="${look.accent}"/><circle cx="52" cy="58" r="5" fill="#1a2430"/><circle cx="76" cy="58" r="5" fill="#1a2430"/>`;
  }
  if (look.feature === 'three') {
    return `<circle cx="48" cy="56" r="5" fill="#1a1020"/><circle cx="64" cy="50" r="6" fill="#1a1020"/><circle cx="80" cy="56" r="5" fill="#1a1020"/>`;
  }
  if (look.feature === 'wide') {
    return `<ellipse cx="50" cy="58" rx="9" ry="12" fill="#102010"/><ellipse cx="78" cy="58" rx="9" ry="12" fill="#102010"/><circle cx="52" cy="56" r="3" fill="${look.accent}"/><circle cx="80" cy="56" r="3" fill="${look.accent}"/>`;
  }
  if (look.feature === 'facet') {
    return `<polygon points="64,28 92,52 80,86 48,86 36,52" fill="none" stroke="${look.accent}" stroke-width="2"/><circle cx="54" cy="58" r="4" fill="#1a3040"/><circle cx="74" cy="58" r="4" fill="#1a3040"/>`;
  }
  if (look.feature === 'halo') {
    return `<circle cx="64" cy="40" r="28" fill="none" stroke="${look.accent}" stroke-width="3"/><circle cx="54" cy="58" r="4" fill="#3a2a10"/><circle cx="74" cy="58" r="4" fill="#3a2a10"/>`;
  }
  if (look.feature === 'glow') {
    return `<circle cx="52" cy="58" r="6" fill="${look.accent}"/><circle cx="76" cy="58" r="6" fill="${look.accent}"/>`;
  }
  return `<circle cx="46" cy="50" r="3" fill="${look.accent}"/><circle cx="82" cy="62" r="3" fill="${look.accent}"/><circle cx="64" cy="72" r="2.5" fill="${look.accent}"/><circle cx="52" cy="58" r="4" fill="#083032"/><circle cx="76" cy="58" r="4" fill="#083032"/>`;
}

function animalBits(look: Look): string {
  const eye = `<circle cx="52" cy="60" r="3.2" fill="#1a120c"/><circle cx="76" cy="60" r="3.2" fill="#1a120c"/>`;
  if (look.feature === 'fox' || look.feature === 'wolf' || look.feature === 'cat' || look.feature === 'shiba') {
    return `<path d="M36 48 L28 22 L52 40Z" fill="${look.skin}"/><path d="M92 48 L100 22 L76 40Z" fill="${look.skin}"/><ellipse cx="64" cy="74" rx="10" ry="7" fill="${look.accent}"/>${eye}`;
  }
  if (look.feature === 'owl' || look.feature === 'eagle') {
    return `<circle cx="50" cy="58" r="10" fill="${look.accent}"/><circle cx="78" cy="58" r="10" fill="${look.accent}"/><circle cx="50" cy="58" r="4" fill="#1a120c"/><circle cx="78" cy="58" r="4" fill="#1a120c"/><path d="M64 66 L58 76 L70 76Z" fill="#c9842a"/>`;
  }
  if (look.feature === 'rabbit') {
    return `<ellipse cx="48" cy="24" rx="7" ry="18" fill="${look.skin}"/><ellipse cx="80" cy="24" rx="7" ry="18" fill="${look.skin}"/><ellipse cx="48" cy="26" rx="3" ry="12" fill="${look.accent}"/><ellipse cx="80" cy="26" rx="3" ry="12" fill="${look.accent}"/>${eye}`;
  }
  if (look.feature === 'deer') {
    return `<path d="M44 36 L36 12 M44 28 L30 24 M84 36 L92 12 M84 28 L98 24" stroke="${look.cloth}" stroke-width="3" fill="none"/>${eye}<ellipse cx="64" cy="74" rx="8" ry="6" fill="${look.accent}"/>`;
  }
  if (look.feature === 'frog') {
    return `<circle cx="48" cy="42" r="10" fill="${look.skin}"/><circle cx="80" cy="42" r="10" fill="${look.skin}"/><circle cx="48" cy="42" r="4" fill="#1a120c"/><circle cx="80" cy="42" r="4" fill="#1a120c"/>`;
  }
  if (look.feature === 'penguin') {
    return `<ellipse cx="64" cy="70" rx="16" ry="18" fill="${look.skin}"/><circle cx="54" cy="56" r="3" fill="#1a120c"/><circle cx="74" cy="56" r="3" fill="#1a120c"/><path d="M64 62 L58 70 L70 70Z" fill="${look.accent}"/>`;
  }
  if (look.feature === 'turtle') {
    return `<ellipse cx="64" cy="78" rx="28" ry="16" fill="${look.cloth}"/>${eye}`;
  }
  if (look.feature === 'lion') {
    return `<circle cx="64" cy="62" r="34" fill="${look.accent}"/>${eye}<ellipse cx="64" cy="74" rx="8" ry="6" fill="#f6f0e4"/>`;
  }
  if (look.feature === 'panda' || look.feature === 'raccoon') {
    return `<ellipse cx="50" cy="58" rx="10" ry="8" fill="${look.accent}"/><ellipse cx="78" cy="58" rx="10" ry="8" fill="${look.accent}"/><circle cx="52" cy="58" r="3" fill="#f6f0e4"/><circle cx="76" cy="58" r="3" fill="#f6f0e4"/>`;
  }
  if (look.feature === 'bear' || look.feature === 'koala' || look.feature === 'redpanda') {
    return `<circle cx="40" cy="40" r="10" fill="${look.skin}"/><circle cx="88" cy="40" r="10" fill="${look.skin}"/>${eye}<ellipse cx="64" cy="74" rx="9" ry="6" fill="${look.accent}"/>`;
  }
  return `${eye}<ellipse cx="64" cy="74" rx="8" ry="6" fill="${look.accent}"/>`;
}

export function avatarSvg(id: string | null | undefined): string {
  const avatar = avatarById(id);
  const look = LOOKS[avatar.id] ?? LOOKS[DEFAULT_AVATAR];
  const face =
    look.kind === 'robot'
      ? `<rect x="34" y="34" width="60" height="52" rx="14" fill="${look.skin}"/><rect x="42" y="50" width="44" height="14" rx="7" fill="#102018"/><circle cx="54" cy="57" r="4" fill="${look.accent}"/><circle cx="74" cy="57" r="4" fill="${look.accent}"/><rect x="60" y="18" width="8" height="16" rx="3" fill="${look.cloth}"/><circle cx="64" cy="16" r="4" fill="${look.accent}"/>`
      : look.kind === 'animal'
        ? `<ellipse cx="64" cy="64" rx="30" ry="28" fill="${look.skin}"/>${animalBits(look)}`
        : look.kind === 'alien'
          ? `<ellipse cx="64" cy="62" rx="28" ry="32" fill="${look.skin}"/>${alienBits(look)}`
          : `${humanBits(look)}<ellipse cx="64" cy="62" rx="24" ry="26" fill="${look.skin}"/><circle cx="54" cy="60" r="3" fill="#1a120c"/><circle cx="74" cy="60" r="3" fill="#1a120c"/><path d="M56 74c6 6 12 6 18 0" stroke="#8a4a32" stroke-width="2" fill="none"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="100%" height="100%" role="img" aria-label="${avatar.name}"><circle cx="64" cy="64" r="62" fill="${look.bg}"/><path d="M28 118c8-22 64-22 72 0" fill="${look.cloth}"/>${face}</svg>`;
}
