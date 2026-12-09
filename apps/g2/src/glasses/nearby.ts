// Nearby: the stops and V'Lille stations around the phone's position, for every mode or one of
// them, swiped through like a favorite's searches

/** The core's words for the modes, in the order of the strings' nearbyModes: everything first */
export const NEARBY_MODES = ['', 'bus', 'tram', 'metro', 'velo'] as const

export interface Position {
  latitude: number
  longitude: number
}

/** The core command around [position] for the mode at [index]; 5 decimals is about a metre */
export function nearbyArgs(index: number, position: Position): string[] {
  const mode = NEARBY_MODES[index] ?? ''
  return ['--json', 'autour', ...(mode ? [mode] : []), position.latitude.toFixed(5), position.longitude.toFixed(5)]
}
