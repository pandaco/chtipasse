// Answers of `chti --json` read by the glasses app: a typed subset of the contract
// libs/contract/schema/response.schema.json (only the fields shown are described)

export type TransitMode = 'bus' | 'tram' | 'metro'

export interface Line {
  id: string
  name: string
  mode: TransitMode
  label: string
}

export interface Departure {
  time: string
  minutes: number
  realtime: boolean
}

export interface Direction {
  headsign: string
  departures: Departure[]
}

export interface Warning {
  code: 'realtime_unavailable' | 'gtfs_stale'
  message: string
}

export interface DeparturesResponse {
  type: 'departures'
  line: Line
  now: string
  stops: { id: string; name: string; directions: Direction[] }[]
  warnings: Warning[]
}

export interface StopDeparturesResponse {
  type: 'stop_departures'
  now: string
  stop: { id: string; name: string }
  destination: { name: string; direct: boolean } | null
  lines: { line: Line; directions: Direction[] }[]
  warnings: Warning[]
}

export interface StopsResponse {
  type: 'stops'
  line: Line
  directions: { headsign: string; stops: string[] }[]
}

export type BikeMode = 'all' | 'take' | 'return'

export interface BikeStation {
  id: string
  name: string
  capacity: number
  status: 'ok' | 'out_of_service' | 'unknown'
  bikes: number | null
  docks: number | null
  age_minutes: number | null
  distance_m?: number
}

export interface BikeStationsResponse {
  type: 'bike_stations'
  query: string
  mode: BikeMode
  stations: BikeStation[]
}

export interface NearbyStop {
  id: string
  name: string
  distance_m: number
  lines: Line[]
}

export interface NearbyResponse {
  type: 'nearby'
  mode: 'all' | 'bus' | 'tram' | 'metro' | 'bike'
  stops: NearbyStop[]
  bike_stations: BikeStation[]
  warnings: Warning[]
}

export interface ErrorResponse {
  type: 'error'
  code: string
  message: string
  details: { directions?: string[]; suggestions?: string[] }
}

export type ChtiResponse =
  | DeparturesResponse
  | StopDeparturesResponse
  | StopsResponse
  | BikeStationsResponse
  | NearbyResponse
  | ErrorResponse

/** Reads `chti --json` output; unreadable output becomes an error to show */
export function parseResponse(out: string): ChtiResponse {
  try {
    return JSON.parse(out) as ChtiResponse
  } catch {
    return { type: 'error', code: 'unreadable_output', message: out.trim(), details: {} }
  }
}
