export interface Peak {
  id: number;
  name: string;
  elevation: number | null;
  lat: number;
  lon: number;
  hasRoutes: boolean;
}

export type GradeSystem = 'nz-alpine' | 'walk' | 'unknown';

export interface Route {
  id: string;
  name: string;
  /** Technical grade as published, e.g. "3+". Null when the source gives none. */
  grade: string | null;
  system: GradeSystem;
  /** Published summit-day or trip time, in the source's words. */
  time: string | null;
  /** Upper end of the published summit-day hours, used by the planner. */
  hours: number | null;
  /** Months (1-12) the source gives as the season. Empty when not stated. */
  months: number[];
  hut: string | null;
  approach: string | null;
  hazards: string[];
  /** Pages the facts came from; the first is the main one. */
  sources: string[];
  /** True only when the source page itself was read, not a search summary. */
  verified: boolean;
  glacier: boolean;
}

export interface CuratedPeak {
  /** OpenStreetMap node id. */
  id: number;
  name: string;
  /** Access or cultural guidance shown above the routes. */
  note?: string;
  routes: Route[];
}
