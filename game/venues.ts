/**
 * Venue definitions — three stadiums with their own bowl geometry, lighting
 * rig, atmosphere, and pitch character. Everything the scene needs to restyle
 * itself lives here; components read the active venue from the store.
 */

export interface Venue {
  id: string
  name: string
  vibe: string // one-liner for the select card

  // atmosphere
  sky: string
  fog: { color: string; near: number; far: number }
  exposure: number

  // lighting rig
  hemi: { sky: string; ground: string; intensity: number }
  ambient: number
  key: { color: string; position: [number, number, number]; intensity: number }
  fill: { color: string; position: [number, number, number]; intensity: number }
  lightsOn: boolean // floodlights lit + halos (night/dusk)

  // pitch
  grass: string
  grassStripe: string
  vignette: string

  // bowl
  rows: number
  roof: boolean
  towers: 2 | 4
  standStructure: string
  standFront: string
  roofColor: string
  concrete: string
  adEmissive: number
  adColors: string[]
  crowdDensity: number // 0..1 seat fill

  swatch: [string, string] // gradient for the select card
}

export const VENUES: Venue[] = [
  {
    id: 'night',
    name: 'Grand Arena',
    vibe: 'Cup-final night under the floodlights',
    sky: '#0a1526',
    fog: { color: '#0c1728', near: 24, far: 70 },
    exposure: 1.15,
    hemi: { sky: '#33456b', ground: '#0e1a14', intensity: 0.55 },
    ambient: 0.14,
    key: { color: '#ffeed6', position: [7, 15, 8], intensity: 2.6 },
    fill: { color: '#cfe0ff', position: [-8, 13, -10], intensity: 1.1 },
    lightsOn: true,
    grass: '#2f8a3c',
    grassStripe: '#287933',
    vignette: 'rgba(4,12,8,0.42)',
    rows: 20,
    roof: true,
    towers: 4,
    standStructure: '#2e3340',
    standFront: '#232732',
    roofColor: '#191d26',
    concrete: '#565b66',
    adEmissive: 0.85,
    adColors: ['#59d4ff', '#ffd23a', '#7dff9b', '#ff7a9b'],
    crowdDensity: 0.94,
    swatch: ['#0a1526', '#2c4a8a'],
  },
  {
    id: 'sunset',
    name: 'Costa Dorada',
    vibe: 'Golden-hour league match by the coast',
    sky: '#d97a3f',
    fog: { color: '#c96f42', near: 26, far: 80 },
    exposure: 1.08,
    hemi: { sky: '#ffb070', ground: '#4a2f1e', intensity: 0.75 },
    ambient: 0.2,
    key: { color: '#ffc37a', position: [-14, 6, 10], intensity: 2.3 }, // low sun, long shadows
    fill: { color: '#ff9e66', position: [10, 9, -8], intensity: 0.7 },
    lightsOn: true,
    grass: '#4d8a38',
    grassStripe: '#437a30',
    vignette: 'rgba(60,30,10,0.35)',
    rows: 13,
    roof: false,
    towers: 2,
    standStructure: '#8a6f56',
    standFront: '#75604c',
    roofColor: '#4d4038',
    concrete: '#9c8368',
    adEmissive: 0.55,
    adColors: ['#ffe9b0', '#ffd23a', '#ffffff', '#ffb27a'],
    crowdDensity: 0.8,
    swatch: ['#d97a3f', '#f4b04a'],
  },
  {
    id: 'day',
    name: 'Estadio Nacional',
    vibe: 'Sun-drenched afternoon classic',
    sky: '#8ec9f2',
    fog: { color: '#b6d8ee', near: 30, far: 95 },
    exposure: 1.02,
    hemi: { sky: '#cfe8ff', ground: '#3a6b2f', intensity: 0.9 },
    ambient: 0.25,
    key: { color: '#fff6e6', position: [9, 18, 6], intensity: 2.2 },
    fill: { color: '#dbeaff', position: [-9, 12, -8], intensity: 0.65 },
    lightsOn: false,
    grass: '#379a45',
    grassStripe: '#2f8a3b',
    vignette: 'rgba(10,40,16,0.22)',
    rows: 24,
    roof: true,
    towers: 4,
    standStructure: '#c8ccd4',
    standFront: '#aab0ba',
    roofColor: '#e8ebf0',
    concrete: '#9aa0aa',
    adEmissive: 0.15,
    adColors: ['#1b3f8a', '#c8102e', '#0f6b38', '#3a3f4b'],
    crowdDensity: 1,
    swatch: ['#8ec9f2', '#3f9a4e'],
  },
]

export const venueById = (id: string): Venue => VENUES.find((v) => v.id === id) ?? VENUES[0]
