/**
 * Distance and Bearing Calculations
 *
 * Great-circle distance (Haversine) and bearing calculations
 * for geographic coordinates.
 */

/** Earth's mean radius in kilometers */
export const EARTH_RADIUS_KM = 6371;

/** Earth's mean radius in meters */
export const EARTH_RADIUS_M = 6371000;

export interface Point {
  lat: number;
  lon: number;
}

/**
 * Compute great-circle distance using Haversine formula
 *
 * @param lat1 - Latitude of first point (degrees)
 * @param lon1 - Longitude of first point (degrees)
 * @param lat2 - Latitude of second point (degrees)
 * @param lon2 - Longitude of second point (degrees)
 * @returns Distance in kilometers
 *
 * @example
 * ```typescript
 * // New York to London
 * haversine(40.7128, -74.0060, 51.5074, -0.1278);
 * // ~5570 km
 * ```
 */
export function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const lat1Rad = lat1 * Math.PI / 180;
  const lat2Rad = lat2 * Math.PI / 180;

  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1Rad) * Math.cos(lat2Rad) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_KM * c;
}

/**
 * Compute great-circle distance in meters
 *
 * @param lat1 - Latitude of first point (degrees)
 * @param lon1 - Longitude of first point (degrees)
 * @param lat2 - Latitude of second point (degrees)
 * @param lon2 - Longitude of second point (degrees)
 * @returns Distance in meters
 */
export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  return haversine(lat1, lon1, lat2, lon2) * 1000;
}

/**
 * Compute great-circle distance between Point objects
 *
 * @param p1 - First point
 * @param p2 - Second point
 * @returns Distance in kilometers
 */
export function distanceBetween(p1: Point, p2: Point): number {
  return haversine(p1.lat, p1.lon, p2.lat, p2.lon);
}

/**
 * Calculate initial bearing (forward azimuth) between two points
 *
 * @param lat1 - Starting latitude (degrees)
 * @param lon1 - Starting longitude (degrees)
 * @param lat2 - Ending latitude (degrees)
 * @param lon2 - Ending longitude (degrees)
 * @returns Bearing in degrees (0-360) where 0=North, 90=East, 180=South, 270=West
 *
 * @example
 * ```typescript
 * bearing(0, 0, 0, 90);  // 90 (due East)
 * bearing(0, 0, 90, 0);  // 0 (due North)
 * ```
 */
export function bearing(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const lat1Rad = lat1 * Math.PI / 180;
  const lat2Rad = lat2 * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;

  const y = Math.sin(dLon) * Math.cos(lat2Rad);
  const x = Math.cos(lat1Rad) * Math.sin(lat2Rad) -
            Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon);

  let brng = Math.atan2(y, x) * 180 / Math.PI;

  // Normalize to 0-360
  return (brng + 360) % 360;
}

/**
 * Calculate destination point given start, bearing, and distance
 *
 * @param lat - Starting latitude (degrees)
 * @param lon - Starting longitude (degrees)
 * @param bearingDeg - Bearing in degrees
 * @param distanceKm - Distance in kilometers
 * @returns Destination point
 *
 * @example
 * ```typescript
 * // 100km due north from equator
 * destinationPoint(0, 0, 0, 100);
 * // { lat: ~0.9, lon: 0 }
 * ```
 */
export function destinationPoint(
  lat: number,
  lon: number,
  bearingDeg: number,
  distanceKm: number
): Point {
  const latRad = lat * Math.PI / 180;
  const lonRad = lon * Math.PI / 180;
  const bearingRad = bearingDeg * Math.PI / 180;
  const angularDist = distanceKm / EARTH_RADIUS_KM;

  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const sinDist = Math.sin(angularDist);
  const cosDist = Math.cos(angularDist);

  const lat2 = Math.asin(
    sinLat * cosDist + cosLat * sinDist * Math.cos(bearingRad)
  );

  const lon2 = lonRad + Math.atan2(
    Math.sin(bearingRad) * sinDist * cosLat,
    cosDist - sinLat * Math.sin(lat2)
  );

  return {
    lat: lat2 * 180 / Math.PI,
    lon: ((lon2 * 180 / Math.PI) + 540) % 360 - 180  // Normalize to -180..180
  };
}

/**
 * Calculate midpoint between two coordinates
 *
 * @param lat1 - Latitude of first point (degrees)
 * @param lon1 - Longitude of first point (degrees)
 * @param lat2 - Latitude of second point (degrees)
 * @param lon2 - Longitude of second point (degrees)
 * @returns Midpoint coordinates
 */
export function midpoint(lat1: number, lon1: number, lat2: number, lon2: number): Point {
  const lat1Rad = lat1 * Math.PI / 180;
  const lon1Rad = lon1 * Math.PI / 180;
  const lat2Rad = lat2 * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;

  const Bx = Math.cos(lat2Rad) * Math.cos(dLon);
  const By = Math.cos(lat2Rad) * Math.sin(dLon);

  const lat3 = Math.atan2(
    Math.sin(lat1Rad) + Math.sin(lat2Rad),
    Math.sqrt((Math.cos(lat1Rad) + Bx) * (Math.cos(lat1Rad) + Bx) + By * By)
  );

  const lon3 = lon1Rad + Math.atan2(By, Math.cos(lat1Rad) + Bx);

  return {
    lat: lat3 * 180 / Math.PI,
    lon: lon3 * 180 / Math.PI
  };
}

/**
 * Check if a point is within a given radius of another point
 *
 * @param centerLat - Center latitude (degrees)
 * @param centerLon - Center longitude (degrees)
 * @param pointLat - Point latitude (degrees)
 * @param pointLon - Point longitude (degrees)
 * @param radiusKm - Radius in kilometers
 * @returns true if point is within radius
 */
export function isWithinRadius(
  centerLat: number,
  centerLon: number,
  pointLat: number,
  pointLon: number,
  radiusKm: number
): boolean {
  return haversine(centerLat, centerLon, pointLat, pointLon) <= radiusKm;
}
