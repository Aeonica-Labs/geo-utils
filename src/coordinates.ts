/**
 * WGS-84 Coordinate Transformations
 *
 * Conversions between coordinate systems:
 * - LLA: Latitude, Longitude, Altitude (degrees, degrees, meters)
 * - ECEF: Earth-Centered Earth-Fixed (meters)
 */

// WGS-84 ellipsoid parameters
const WGS84_A = 6378137.0;           // Semi-major axis (meters)
const WGS84_B = 6356752.314245;      // Semi-minor axis (meters)
const WGS84_E2 = 0.00669437999014;   // First eccentricity squared: e² = (a²-b²)/a²

export interface LLA {
  lat: number;  // Latitude in degrees (-90 to 90)
  lon: number;  // Longitude in degrees (-180 to 180)
  alt: number;  // Altitude in meters above WGS-84 ellipsoid
}

export interface ECEF {
  x: number;  // meters
  y: number;  // meters
  z: number;  // meters
}

/**
 * Convert LLA (Lat/Lon/Alt) to ECEF (x,y,z)
 *
 * @param lat - Latitude in degrees
 * @param lon - Longitude in degrees
 * @param alt - Altitude in meters above WGS-84 ellipsoid (default 0)
 * @returns ECEF coordinates in meters
 *
 * @example
 * ```typescript
 * const ecef = llaToEcef(28.5, -81.5, 0);
 * // { x: 918987.2, y: -5534721.8, z: 3023417.5 }
 * ```
 */
export function llaToEcef(lat: number, lon: number, alt: number = 0): ECEF {
  const latRad = lat * Math.PI / 180.0;
  const lonRad = lon * Math.PI / 180.0;

  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const sinLon = Math.sin(lonRad);
  const cosLon = Math.cos(lonRad);

  // Radius of curvature in prime vertical
  const N = WGS84_A / Math.sqrt(1.0 - WGS84_E2 * sinLat * sinLat);

  const x = (N + alt) * cosLat * cosLon;
  const y = (N + alt) * cosLat * sinLon;
  const z = (N * (1.0 - WGS84_E2) + alt) * sinLat;

  return { x, y, z };
}

/**
 * Convert ECEF (x,y,z) to LLA (Lat/Lon/Alt)
 * Uses Bowring's method (iterative, typically converges in 2-3 iterations)
 *
 * @param x - ECEF x in meters
 * @param y - ECEF y in meters
 * @param z - ECEF z in meters
 * @returns LLA coordinates (lat/lon in degrees, alt in meters)
 *
 * @example
 * ```typescript
 * const lla = ecefToLla(918987.2, -5534721.8, 3023417.5);
 * // { lat: 28.5, lon: -81.5, alt: ~0 }
 * ```
 */
export function ecefToLla(x: number, y: number, z: number): LLA {
  const p = Math.sqrt(x * x + y * y);

  // Longitude is straightforward
  const lon = Math.atan2(y, x) * 180.0 / Math.PI;

  // Bowring's formula for latitude (iterative)
  const e2 = WGS84_E2;
  const a = WGS84_A;

  // Initial estimate
  let lat = Math.atan2(z, p * (1.0 - e2));

  // Iterate to convergence
  for (let i = 0; i < 5; i++) {
    const sinLat = Math.sin(lat);
    const N = a / Math.sqrt(1.0 - e2 * sinLat * sinLat);
    const latNew = Math.atan2(z + e2 * N * sinLat, p);

    if (Math.abs(latNew - lat) < 1e-12) {
      lat = latNew;
      break;
    }
    lat = latNew;
  }

  // Compute altitude
  const sinLat = Math.sin(lat);
  const N = a / Math.sqrt(1.0 - e2 * sinLat * sinLat);
  const alt = p / Math.cos(lat) - N;

  return {
    lat: lat * 180.0 / Math.PI,
    lon,
    alt
  };
}

/**
 * Compute 3D Euclidean distance between ECEF coordinates
 *
 * @param p1 - First point in ECEF
 * @param p2 - Second point in ECEF
 * @returns Distance in meters
 */
export function ecefDistance(p1: ECEF, p2: ECEF): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dz = p2.z - p1.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * WGS-84 ellipsoid constants (exported for advanced use)
 */
export const WGS84 = {
  /** Semi-major axis in meters */
  A: WGS84_A,
  /** Semi-minor axis in meters */
  B: WGS84_B,
  /** First eccentricity squared */
  E2: WGS84_E2,
  /** Flattening */
  F: 1.0 / 298.257223563,
} as const;
