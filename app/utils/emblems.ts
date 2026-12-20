import type { Emblem, EmblemColor } from '~~/shared/webring/icon'
import { EMBLEM_COLORS } from '~~/shared/webring/icon'
import { paletteIndex } from './palette'
import type { SpriteName } from './sprites'

export const EMBLEM_CATEGORIES = ['web', 'create', 'play', 'tech', 'nature', 'life', 'people', 'symbols'] as const

const SPRITE_EMBLEMS: readonly SpriteEntry[] = [
  sprite('ring', 'logo', 'cyan', 'webring circle loop indie web'),
  sprite('controller', 'controller', 'yellow', 'games gaming console retro play'),
  sprite('coin', 'coin', 'violet', 'coins money arcade score'),
  sprite('heart', 'heart', 'cyan', 'love wholesome kindness support friends'),
  sprite('star', 'star', 'violet', 'stars favorite best night'),
  sprite('cloud', 'smileCloud', 'cyan', 'clouds sky dreamy cute weather'),
  sprite('tune', 'note', 'yellow', 'music songs tunes chiptune'),
  sprite('buddy', 'buddy', 'pink', 'friends cute mascot creature blob'),
  sprite('flower', 'flower', 'cyan', 'flowers garden spring plants bloom'),
  sprite('butterfly', 'butterfly', 'green', 'butterflies insects nature spring'),
  sprite('ufo', 'ufo', 'green', 'aliens scifi space mystery paranormal'),
  sprite('rainbow', 'rainbow', 'cyan', 'pride queer lgbt lgbtq colors'),
  sprite('tree', 'tree', 'yellow', 'trees forest nature woods'),
  sprite('sun', 'sun', 'cyan', 'summer sunny solarpunk warm'),
  sprite('cat', 'cat', 'pink', 'cats kittens pets'),
  sprite('floppy', 'floppy', 'yellow', 'retro computing old computers save software'),
  sprite('cassette', 'cassette', 'violet', 'mixtapes tapes music retro'),
  sprite('rocket', 'rocket', 'violet', 'space rockets launch startups'),
  sprite('planet', 'planet', 'cyan', 'space planets astronomy saturn'),
  sprite('moon', 'moon', 'violet', 'night moon dreams sleep'),
  sprite('ghost', 'ghost', 'violet', 'ghosts spooky halloween horror cute'),
  sprite('book', 'book', 'yellow', 'books reading library stories'),
  sprite('gem', 'gem', 'pink', 'gems crystals treasure hidden gems'),
  sprite('mug', 'mug', 'orange', 'coffee tea cozy cafe'),
  sprite('computer', 'computer', 'cyan', 'computers retro computing terminal old web'),
  sprite('potion', 'potion', 'green', 'magic witches alchemy fantasy'),
  sprite('crown', 'crown', 'violet', 'royalty best winners kings queens'),
]

const PIXEL_EMBLEMS: readonly PixelEntry[] = [
  pixel('globe', 'i-pixelarticons-globe', 'web', 'web world internet international'),
  pixel('link', 'i-pixelarticons-link', 'web', 'links hyperlinks link sharing'),
  pixel('rss', 'i-pixelarticons-rss', 'web', 'rss feeds atom subscribe'),
  pixel('homepage', 'i-pixelarticons-home', 'web', 'home personal sites homepage'),
  pixel('code', 'i-pixelarticons-code', 'web', 'html css code web dev developers'),
  pixel('blog', 'i-pixelarticons-article', 'web', 'blogs posts articles'),
  pixel('newsletter', 'i-pixelarticons-mail', 'web', 'email newsletters letters'),
  pixel('bookmarks', 'i-pixelarticons-bookmarks', 'web', 'bookmarks directories collections'),
  pixel('atmosphere', 'i-pixelarticons-at-sign', 'web', 'atproto bluesky atmosphere social'),
  pixel('cursor', 'i-pixelarticons-pointer', 'web', 'cursors clicking surfing browsing'),
  pixel('guestbook', 'i-pixelarticons-notebook', 'web', 'guestbooks visitors sign'),
  pixel('gifs', 'i-pixelarticons-gif', 'web', 'gifs animated old web'),
  pixel('art', 'i-pixelarticons-brush', 'create', 'art artists painting drawing illustration'),
  pixel('writing', 'i-pixelarticons-pencil', 'create', 'writing writers stories fiction'),
  pixel('poetry', 'i-pixelarticons-feather', 'create', 'poetry poems poets verse'),
  pixel('photography', 'i-pixelarticons-camera', 'create', 'photos photography photographers pictures'),
  pixel('music', 'i-pixelarticons-music', 'create', 'music musicians songs bands'),
  pixel('podcasts', 'i-pixelarticons-mic', 'create', 'podcasts audio talk shows'),
  pixel('film', 'i-pixelarticons-movie', 'create', 'film movies cinema video'),
  pixel('design', 'i-pixelarticons-colors-swatch', 'create', 'design designers colors ui'),
  pixel('crafts', 'i-pixelarticons-scissors', 'create', 'crafts diy zines sewing knitting'),
  pixel('reading', 'i-pixelarticons-book-open', 'create', 'reading readers literature reviews'),
  pixel('journal', 'i-pixelarticons-notes', 'create', 'journals diaries notes logs'),
  pixel('quotes', 'i-pixelarticons-quote-text-inline', 'create', 'quotes words sayings'),
  pixel('synth', 'i-pixelarticons-keyboard-music', 'create', 'synths piano electronic music'),
  pixel('drums', 'i-pixelarticons-drum', 'create', 'drums drummers percussion beats'),
  pixel('graffiti', 'i-pixelarticons-spray-can', 'create', 'graffiti street art murals'),
  pixel('stickers', 'i-pixelarticons-sticker', 'create', 'stickers collage scrapbook'),
  pixel('fonts', 'i-pixelarticons-art-text', 'create', 'fonts typography lettering type'),
  pixel('animation', 'i-pixelarticons-animation', 'create', 'animation animators motion cartoons'),
  pixel('gaming', 'i-pixelarticons-gamepad', 'play', 'games gaming gamers video games consoles'),
  pixel('arcade', 'i-pixelarticons-joystick', 'play', 'arcade retro games joysticks'),
  pixel('tabletop', 'i-pixelarticons-dice', 'play', 'tabletop board games dnd ttrpg dice'),
  pixel('chess', 'i-pixelarticons-chess', 'play', 'chess strategy puzzles'),
  pixel('fantasy', 'i-pixelarticons-sword', 'play', 'fantasy rpg adventure quests'),
  pixel('horror', 'i-pixelarticons-skull', 'play', 'horror spooky goth halloween'),
  pixel('trophy', 'i-pixelarticons-trophy', 'play', 'trophies speedrun competition esports'),
  pixel('dinosaurs', 'i-pixelarticons-t-rex', 'play', 'dinosaurs fossils prehistoric'),
  pixel('robots', 'i-pixelarticons-robot', 'play', 'robots bots automation'),
  pixel('aliens', 'i-pixelarticons-alien', 'play', 'aliens scifi science fiction'),
  pixel('magic', 'i-pixelarticons-wand', 'play', 'magic wizards witchcraft spells'),
  pixel('party', 'i-pixelarticons-party-popper', 'play', 'parties celebration birthdays fun'),
  pixel('terminal', 'i-pixelarticons-terminal', 'tech', 'terminal cli command line shell'),
  pixel('hardware', 'i-pixelarticons-cpu', 'tech', 'hardware computers pc builds'),
  pixel('selfhosting', 'i-pixelarticons-server', 'tech', 'self-hosting selfhosted servers homelab'),
  pixel('linux', 'i-pixelarticons-linux', 'tech', 'linux unix bsd foss'),
  pixel('opensource', 'i-pixelarticons-git-branch', 'tech', 'open source git code programming'),
  pixel('bugs', 'i-pixelarticons-bug', 'tech', 'bugs debugging insects'),
  pixel('data', 'i-pixelarticons-database', 'tech', 'data databases archives'),
  pixel('privacy', 'i-pixelarticons-shield', 'tech', 'privacy security encryption'),
  pixel('keyboards', 'i-pixelarticons-keyboard', 'tech', 'mechanical keyboards typing'),
  pixel('electronics', 'i-pixelarticons-circuit-board', 'tech', 'electronics makers arduino soldering'),
  pixel('radio', 'i-pixelarticons-radio-tower', 'tech', 'ham radio amateur radio broadcasting'),
  pixel('ai', 'i-pixelarticons-robot-face', 'tech', 'ai machine learning llm'),
  pixel('science', 'i-pixelarticons-test-tube', 'tech', 'science chemistry labs research'),
  pixel('ideas', 'i-pixelarticons-lightbulb', 'tech', 'ideas inventions tips'),
  pixel('binary', 'i-pixelarticons-binary', 'tech', 'binary computing computer science'),
  pixel('phones', 'i-pixelarticons-device-phone', 'tech', 'phones mobile apps'),
  pixel('plants', 'i-pixelarticons-leaf', 'nature', 'plants gardening gardens houseplants green'),
  pixel('forest', 'i-pixelarticons-tree-pine', 'nature', 'forests woods hiking outdoors'),
  pixel('ocean', 'i-pixelarticons-waves', 'nature', 'ocean sea beach surfing'),
  pixel('winter', 'i-pixelarticons-snowflake', 'nature', 'winter snow cold'),
  pixel('weather', 'i-pixelarticons-cloud-sun', 'nature', 'weather clouds sky'),
  pixel('stargazing', 'i-pixelarticons-moon-stars', 'nature', 'astronomy stargazing night sky stars space'),
  pixel('earth', 'i-pixelarticons-earth', 'nature', 'earth climate environment planet'),
  pixel('fish', 'i-pixelarticons-fish', 'nature', 'fish aquariums fishing'),
  pixel('dogs', 'i-pixelarticons-dog', 'nature', 'dogs puppies pets'),
  pixel('snails', 'i-pixelarticons-snail', 'nature', 'snails slow web slow living'),
  pixel('reptiles', 'i-pixelarticons-snake', 'nature', 'snakes reptiles lizards'),
  pixel('fire', 'i-pixelarticons-fire', 'nature', 'fire campfire hot spicy'),
  pixel('camping', 'i-pixelarticons-tent', 'nature', 'camping outdoors tents'),
  pixel('water', 'i-pixelarticons-drop', 'nature', 'water rain drops'),
  pixel('coffee', 'i-pixelarticons-coffee', 'life', 'coffee cafes espresso'),
  pixel('tea', 'i-pixelarticons-tea', 'life', 'tea teahouse'),
  pixel('baking', 'i-pixelarticons-cake', 'life', 'baking cakes food cooking recipes desserts'),
  pixel('drinks', 'i-pixelarticons-cocktail', 'life', 'drinks cocktails bars'),
  pixel('cozy', 'i-pixelarticons-sofa', 'life', 'cozy comfy home living'),
  pixel('travel', 'i-pixelarticons-luggage', 'life', 'travel trips holidays'),
  pixel('maps', 'i-pixelarticons-map', 'life', 'maps places geography'),
  pixel('cars', 'i-pixelarticons-car', 'life', 'cars driving motors'),
  pixel('transit', 'i-pixelarticons-bus', 'life', 'transit trains buses public transport'),
  pixel('sailing', 'i-pixelarticons-ship', 'life', 'sailing boats ships'),
  pixel('fashion', 'i-pixelarticons-shirt', 'life', 'fashion clothes style'),
  pixel('school', 'i-pixelarticons-university', 'life', 'school university students study'),
  pixel('teaching', 'i-pixelarticons-teach', 'life', 'teaching teachers education'),
  pixel('work', 'i-pixelarticons-briefcase', 'life', 'work jobs careers'),
  pixel('gifts', 'i-pixelarticons-gift', 'life', 'gifts presents'),
  pixel('events', 'i-pixelarticons-calendar', 'life', 'events calendars meetups'),
  pixel('time', 'i-pixelarticons-clock', 'life', 'time clocks history'),
  pixel('running', 'i-pixelarticons-human-run', 'life', 'running sports fitness'),
  pixel('sleep', 'i-pixelarticons-bed', 'life', 'sleep dreams rest'),
  pixel('shops', 'i-pixelarticons-store', 'life', 'shops small business makers markets'),
  pixel('community', 'i-pixelarticons-users', 'people', 'community members people friends'),
  pixel('chat', 'i-pixelarticons-chat', 'people', 'chat forums irc discussion'),
  pixel('languages', 'i-pixelarticons-languages', 'people', 'languages translation learning'),
  pixel('smiles', 'i-pixelarticons-mood-happy', 'people', 'happy wholesome positivity smiles'),
  pixel('hello', 'i-pixelarticons-hand', 'people', 'hello waving welcome'),
  pixel('activism', 'i-pixelarticons-megaphone', 'people', 'activism protest campaigns'),
  pixel('justice', 'i-pixelarticons-scale', 'people', 'justice law rights'),
  pixel('sustainability', 'i-pixelarticons-recycle', 'people', 'sustainability recycling zero waste solarpunk'),
  pixel('local', 'i-pixelarticons-building-community', 'people', 'local cities neighborhoods towns'),
  pixel('flags', 'i-pixelarticons-flag', 'people', 'flags countries pride'),
  pixel('kindness', 'i-pixelarticons-thumbs-up', 'people', 'kindness support encouragement'),
  pixel('sparkles', 'i-pixelarticons-sparkles', 'symbols', 'sparkles cute kawaii aesthetic'),
  pixel('lightning', 'i-pixelarticons-zap', 'symbols', 'lightning energy fast electric'),
  pixel('infinity', 'i-pixelarticons-infinity', 'symbols', 'infinity loops forever'),
  pixel('anchor', 'i-pixelarticons-anchor', 'symbols', 'anchors nautical sea'),
  pixel('target', 'i-pixelarticons-target', 'symbols', 'targets goals focus'),
  pixel('compass', 'i-pixelarticons-compass', 'symbols', 'compass exploring discovery adventure'),
  pixel('bell', 'i-pixelarticons-bell', 'symbols', 'bells notifications news'),
  pixel('hash', 'i-pixelarticons-hash', 'symbols', 'hashtags tags topics'),
  pixel('math', 'i-pixelarticons-pi', 'symbols', 'math mathematics numbers'),
  pixel('shapes', 'i-pixelarticons-shapes', 'symbols', 'shapes geometry abstract'),
  pixel('key', 'i-pixelarticons-key', 'symbols', 'keys secrets access'),
  pixel('eye', 'i-pixelarticons-eye', 'symbols', 'eyes watching seeing visual'),
]

export const EMBLEMS: readonly EmblemEntry[] = [...SPRITE_EMBLEMS, ...PIXEL_EMBLEMS]

const BY_NAME = new Map(EMBLEMS.map((entry) => [entry.name, entry]))
const WORD_RE = /[\p{L}\p{N}]+/gu

export function findEmblem(name: string | undefined): EmblemEntry | undefined {
  return name ? BY_NAME.get(name) : undefined
}

export function emblemColor(emblem: Emblem | undefined, seed: string): EmblemColor {
  if (emblem?.color) return emblem.color
  const entry = findEmblem(emblem?.name)
  if (entry?.kind === 'sprite') return entry.color
  return EMBLEM_COLORS[paletteIndex(seed)]!
}

export function searchEmblems(query: string, label: (entry: EmblemEntry) => string): EmblemEntry[] {
  const words = wordsOf(query)
  if (!words.length) return [...EMBLEMS]
  return EMBLEMS.filter((entry) => {
    const haystack = wordsOf(`${entry.id} ${entry.keywords.join(' ')} ${label(entry)}`)
    return words.every((word) => haystack.some((candidate) => candidate.startsWith(word)))
  })
}

export function suggestEmblems(text: string, label: (entry: EmblemEntry) => string, limit = 6): EmblemEntry[] {
  const words = wordsOf(text).filter((word) => word.length > 2)
  if (!words.length) return []
  const scored = EMBLEMS.map((entry, index) => {
    const own = wordsOf(`${entry.id} ${entry.keywords.join(' ')} ${label(entry)}`)
    const score = words.reduce((sum, word) => sum + (own.some((c) => matchesWord(c, word)) ? 1 : 0), 0)
    return { entry, index, score }
  })
  return scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((item) => item.entry)
}

export function randomEmblem(random: () => number = Math.random): Emblem {
  const entry = EMBLEMS[Math.floor(random() * EMBLEMS.length)]!
  const color = EMBLEM_COLORS[Math.floor(random() * EMBLEM_COLORS.length)]!
  return { name: entry.name, color }
}

export function emblemLabelKey(entry: EmblemEntry): string {
  return `emblems.${entry.id}`
}

function sprite(id: string, art: SpriteName, color: EmblemColor, keywords: string): SpriteEntry {
  return {
    category: 'arcade',
    color,
    id,
    keywords: keywords.split(' '),
    kind: 'sprite',
    name: `sprite:${id}`,
    sprite: art,
  }
}

function pixel(id: string, icon: string, category: EmblemCategory, keywords: string): PixelEntry {
  return { category, icon, id, keywords: keywords.split(' '), kind: 'pixel', name: `pixel:${id}` }
}

function wordsOf(text: string): string[] {
  return (text.toLocaleLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(WORD_RE) ?? []).map(String)
}

function matchesWord(candidate: string, word: string): boolean {
  if (candidate === word) return true
  const [short, long] = candidate.length < word.length ? [candidate, word] : [word, candidate]
  return short.length > 3 && long.startsWith(short)
}

export type EmblemCategory = (typeof EMBLEM_CATEGORIES)[number]

interface BaseEntry {
  id: string
  keywords: string[]
  name: string
}

export interface SpriteEntry extends BaseEntry {
  category: 'arcade'
  color: EmblemColor
  kind: 'sprite'
  sprite: SpriteName
}

export interface PixelEntry extends BaseEntry {
  category: EmblemCategory
  icon: string
  kind: 'pixel'
}

export type EmblemEntry = PixelEntry | SpriteEntry
