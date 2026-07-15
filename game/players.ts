import type { Keeper, Striker } from './types'

/**
 * The playable roster — takers and keepers modeled on famous penalty specialists,
 * with ratings hand-tuned for gameplay (not official figures). Every number here
 * feeds the simulation directly:
 *   power     → launch-speed ceiling (ai.ts)
 *   accuracy  → execution error sigma (how far shots stray from the aim point)
 *   curve     → sidespin gain (banana bend)
 *   composure → error inflation on decisive / sudden-death kicks
 *   reflexes  → dive speed + reaction delay
 *   reach     → dive envelope
 *   positioning → how often the AI keeper reads the shot correctly
 */

export const STRIKERS: Striker[] = [
  {
    id: 'messi',
    name: 'Leo Messi',
    short: 'Messi',
    country: 'Argentina',
    foot: 'left',
    flag: '🇦🇷',
    kit: { jersey: '#7ec8f0', shorts: '#10193a', socks: '#e8ecf2' },
    skin: '#e8b58f',
    appearance: { hair: 'short', hairColor: '#3a2a1c', beard: 'full', number: 10, boots: '#3aa0ff' },
    stats: { power: 78, accuracy: 95, curve: 96, composure: 92 },
  },
  {
    id: 'ronaldo',
    name: 'Cristiano Ronaldo',
    short: 'Ronaldo',
    country: 'Portugal',
    foot: 'right',
    flag: '🇵🇹',
    kit: { jersey: '#a41e22', shorts: '#0f5133', socks: '#a41e22' },
    skin: '#d9a077',
    appearance: { hair: 'crop', hairColor: '#17120e', beard: 'none', number: 7, boots: '#e8e8e8' },
    stats: { power: 94, accuracy: 88, curve: 80, composure: 95 },
  },
  {
    id: 'mbappe',
    name: 'Kylian Mbappé',
    short: 'Mbappé',
    country: 'France',
    foot: 'right',
    flag: '🇫🇷',
    kit: { jersey: '#1a2f6e', shorts: '#f4f7f2', socks: '#d22b2b' },
    skin: '#8d5a3b',
    appearance: { hair: 'buzz', hairColor: '#17120e', beard: 'none', number: 10, boots: '#ffd23a' },
    stats: { power: 90, accuracy: 86, curve: 76, composure: 84 },
  },
  {
    id: 'haaland',
    name: 'Erling Haaland',
    short: 'Haaland',
    country: 'Norway',
    foot: 'left',
    flag: '🇳🇴',
    kit: { jersey: '#d22b2b', shorts: '#12204d', socks: '#12204d' },
    skin: '#f0c8a0',
    appearance: { hair: 'bun', hairColor: '#e6c86e', beard: 'none', number: 9, boots: '#b7ff3a' },
    stats: { power: 97, accuracy: 79, curve: 58, composure: 82 },
  },
  {
    id: 'kane',
    name: 'Harry Kane',
    short: 'Kane',
    country: 'England',
    foot: 'right',
    flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
    kit: { jersey: '#f4f7f2', shorts: '#1a2350', socks: '#f4f7f2' },
    skin: '#e8b58f',
    appearance: { hair: 'short', hairColor: '#6b4a2b', beard: 'stubble', number: 9, boots: '#15161a' },
    stats: { power: 88, accuracy: 93, curve: 68, composure: 94 },
  },
  {
    id: 'neymar',
    name: 'Neymar Jr',
    short: 'Neymar',
    country: 'Brazil',
    foot: 'right',
    flag: '🇧🇷',
    kit: { jersey: '#f7d117', shorts: '#1740a0', socks: '#f4f7f2' },
    skin: '#c98b62',
    appearance: { hair: 'curly', hairColor: '#241a12', beard: 'stubble', number: 10, boots: '#ff5a3a' },
    stats: { power: 76, accuracy: 88, curve: 93, composure: 76 },
  },
  {
    id: 'salah',
    name: 'Mohamed Salah',
    short: 'Salah',
    country: 'Egypt',
    foot: 'left',
    flag: '🇪🇬',
    kit: { jersey: '#c8102e', shorts: '#15161a', socks: '#c8102e' },
    skin: '#b57547',
    appearance: { hair: 'curly', hairColor: '#17120e', beard: 'full', number: 11, boots: '#f4f7f2' },
    stats: { power: 82, accuracy: 87, curve: 85, composure: 81 },
  },
  {
    id: 'lewandowski',
    name: 'Robert Lewandowski',
    short: 'Lewandowski',
    country: 'Poland',
    foot: 'right',
    flag: '🇵🇱',
    kit: { jersey: '#f4f7f2', shorts: '#d81e3f', socks: '#f4f7f2' },
    skin: '#e8b58f',
    appearance: { hair: 'short', hairColor: '#7a5a33', beard: 'stubble', number: 9, boots: '#15161a' },
    stats: { power: 86, accuracy: 91, curve: 70, composure: 90 },
  },
]

export const KEEPERS: Keeper[] = [
  {
    id: 'alisson',
    name: 'Alisson Becker',
    short: 'Alisson',
    country: 'Brazil',
    flag: '🇧🇷',
    kit: { jersey: '#ffd60a', shorts: '#15161a', socks: '#15161a' },
    skin: '#d9a077',
    appearance: { hair: 'long', hairColor: '#5a3a20', beard: 'full', number: 1, boots: '#15161a' },
    stats: { reflexes: 91, reach: 88, positioning: 93 },
  },
  {
    id: 'courtois',
    name: 'Thibaut Courtois',
    short: 'Courtois',
    country: 'Belgium',
    flag: '🇧🇪',
    kit: { jersey: '#26c281', shorts: '#111418', socks: '#111418' },
    skin: '#e8b58f',
    appearance: { hair: 'buzz', hairColor: '#2a1e12', beard: 'stubble', number: 1, boots: '#15161a' },
    stats: { reflexes: 86, reach: 97, positioning: 90 },
  },
  {
    id: 'martinez',
    name: 'Emiliano Martínez',
    short: 'Dibu',
    country: 'Argentina',
    flag: '🇦🇷',
    kit: { jersey: '#9b59b6', shorts: '#15161a', socks: '#15161a' },
    skin: '#d9a077',
    appearance: { hair: 'short', hairColor: '#241a12', beard: 'stubble', number: 23, boots: '#ffd23a' },
    stats: { reflexes: 90, reach: 86, positioning: 95 },
  },
  {
    id: 'neuer',
    name: 'Manuel Neuer',
    short: 'Neuer',
    country: 'Germany',
    flag: '🇩🇪',
    kit: { jersey: '#ff7f2a', shorts: '#15161a', socks: '#15161a' },
    skin: '#f0c8a0',
    appearance: { hair: 'short', hairColor: '#c9a86a', beard: 'none', number: 1, boots: '#15161a' },
    stats: { reflexes: 84, reach: 90, positioning: 92 },
  },
  {
    id: 'donnarumma',
    name: 'Gianluigi Donnarumma',
    short: 'Donnarumma',
    country: 'Italy',
    flag: '🇮🇹',
    kit: { jersey: '#3498db', shorts: '#15161a', socks: '#15161a' },
    skin: '#e8b58f',
    appearance: { hair: 'short', hairColor: '#17120e', beard: 'stubble', number: 1, boots: '#e8e8e8' },
    stats: { reflexes: 94, reach: 93, positioning: 84 },
  },
  {
    id: 'terstegen',
    name: 'Marc ter Stegen',
    short: 'ter Stegen',
    country: 'Germany',
    flag: '🇩🇪',
    kit: { jersey: '#e84393', shorts: '#15161a', socks: '#15161a' },
    skin: '#e8b58f',
    appearance: { hair: 'crop', hairColor: '#6b4a2b', beard: 'stubble', number: 1, boots: '#15161a' },
    stats: { reflexes: 89, reach: 85, positioning: 89 },
  },
]

export const strikerById = (id: string): Striker =>
  STRIKERS.find((s) => s.id === id) ?? STRIKERS[0]

export const keeperById = (id: string): Keeper =>
  KEEPERS.find((k) => k.id === id) ?? KEEPERS[0]

/** Simple overall for the select cards. */
export const strikerOverall = (s: Striker) =>
  Math.round(
    (s.stats.power + s.stats.accuracy + s.stats.curve + s.stats.composure) / 4,
  )

export const keeperOverall = (k: Keeper) =>
  Math.round((k.stats.reflexes + k.stats.reach + k.stats.positioning) / 3)

/** Pick an AI striker + keeper, avoiding the player's picks when possible. */
export function pickAiPair(playerStrikerId: string, playerKeeperId: string) {
  const strikers = STRIKERS.filter((s) => s.id !== playerStrikerId)
  const keepers = KEEPERS.filter((k) => k.id !== playerKeeperId)
  const striker = strikers[(Math.random() * strikers.length) | 0] ?? STRIKERS[0]
  const keeper = keepers[(Math.random() * keepers.length) | 0] ?? KEEPERS[0]
  return { strikerId: striker.id, keeperId: keeper.id }
}
