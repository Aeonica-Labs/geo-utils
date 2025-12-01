/**
 * GDOP (Geometric Dilution of Precision) Calculator
 *
 * GDOP measures how anchor/satellite geometry amplifies measurement errors.
 * Lower GDOP = better geometry = more reliable position estimate.
 *
 * GDOP Categories:
 * - Excellent: < 2
 * - Good: 2-3
 * - Acceptable: 3-5
 * - Poor: 5-10
 * - Unusable: > 10
 *
 * Common geometry problems:
 * - Collinear anchors (all in a line) → GDOP = ∞
 * - All anchors in same direction → High GDOP
 * - All anchors very far/very close → Suboptimal GDOP
 */

import { haversine, bearing, type Point } from './distance.js';

export type GDOPQuality = 'excellent' | 'good' | 'acceptable' | 'poor' | 'unusable';

export interface GDOPResult {
  /** GDOP value (lower is better) */
  gdop: number;
  /** Quality classification */
  quality: GDOPQuality;
  /** Recommendation for improvement (if any) */
  recommendation: string | null;
  /** Whether results should be rejected due to poor geometry */
  shouldReject: boolean;
  /** Number of anchors used */
  anchorCount: number;
}

export interface ErrorEllipse {
  /** 50% confidence radius in km */
  r50: number;
  /** 90% confidence radius in km */
  r90: number;
  /** 95% confidence radius in km */
  r95: number;
}

export interface AnchorDistribution {
  /** Overall distribution quality */
  distribution: 'excellent' | 'good' | 'acceptable' | 'poor' | 'insufficient';
  /** Angular spread of anchors in degrees (360 = perfect coverage) */
  bearingSpread: number;
  /** Maximum gap between adjacent anchor bearings */
  maxGap: number;
  /** Distance statistics */
  distanceRange: {
    min: number;
    max: number;
    mean: number;
  };
  /** Per-anchor bearing and distance */
  bearings: Array<{
    anchor: number;
    bearing: string;
    distance: string;
  }>;
}

/**
 * Calculate GDOP for a set of anchors relative to a position
 *
 * @param anchors - Array of anchor positions
 * @param position - Estimated user position
 * @returns GDOP value (lower is better, Infinity if geometry is degenerate)
 *
 * @example
 * ```typescript
 * const anchors = [
 *   { lat: 37.5, lon: -77.5 },   // Virginia
 *   { lat: 47.6, lon: -122.3 },  // Seattle
 *   { lat: 53.3, lon: -6.3 },    // Dublin
 *   { lat: -33.4, lon: -70.6 }   // Chile
 * ];
 * const position = { lat: 28.5, lon: -81.5 };
 *
 * const gdop = calculateGDOP(anchors, position);
 * // gdop < 3 = good geometry
 * ```
 */
export function calculateGDOP(anchors: Point[], position: Point): number {
  if (anchors.length < 3) {
    return Infinity;
  }

  // Build geometry matrix H (Jacobian)
  const H = anchors.map(anchor => {
    const distance = haversine(position.lat, position.lon, anchor.lat, anchor.lon);

    if (distance < 0.001) {
      return [0, 0];
    }

    // Local tangent plane conversion
    const kmPerDegLat = 111.32;
    const kmPerDegLon = 111.32 * Math.cos(position.lat * Math.PI / 180);

    const dLat = anchor.lat - position.lat;
    const dLon = anchor.lon - position.lon;

    const dx = dLon * kmPerDegLon;
    const dy = dLat * kmPerDegLat;

    // Unit vector from position to anchor
    return distance > 0 ? [dx / distance, dy / distance] : [0, 0];
  });

  // Compute H^T H
  const HtH = matrixMultiply(transpose(H), H);

  // Check for singular matrix
  const det = determinant2x2(HtH);
  if (Math.abs(det) < 1e-10) {
    return Infinity;
  }

  // Invert H^T H
  const HtH_inv = inverse2x2(HtH);

  // GDOP = sqrt(trace((H^T H)^-1))
  return Math.sqrt(HtH_inv[0][0] + HtH_inv[1][1]);
}

/**
 * Calculate HDOP (Horizontal Dilution of Precision)
 * For 2D positioning, this equals GDOP
 */
export function calculateHDOP(anchors: Point[], position: Point): number {
  return calculateGDOP(anchors, position);
}

/**
 * Evaluate geometry quality and provide recommendations
 *
 * @param anchors - Anchor positions
 * @param position - Estimated position
 * @returns Quality assessment with recommendations
 */
export function evaluateGeometry(anchors: Point[], position: Point): GDOPResult {
  const gdop = calculateGDOP(anchors, position);

  let quality: GDOPQuality;
  let recommendation: string | null;
  let shouldReject: boolean;

  if (gdop < 2) {
    quality = 'excellent';
    recommendation = null;
    shouldReject = false;
  } else if (gdop < 3) {
    quality = 'good';
    recommendation = null;
    shouldReject = false;
  } else if (gdop < 5) {
    quality = 'acceptable';
    recommendation = 'Consider adding anchors in different directions';
    shouldReject = false;
  } else if (gdop < 10) {
    quality = 'poor';
    recommendation = 'Need anchors in different bearings for reliable position';
    shouldReject = true;
  } else {
    quality = 'unusable';
    recommendation = 'Geometry too poor - add anchors or defer measurement';
    shouldReject = true;
  }

  return {
    gdop,
    quality,
    recommendation,
    shouldReject,
    anchorCount: anchors.length
  };
}

/**
 * Calculate position error ellipse from GDOP
 *
 * @param gdop - GDOP value
 * @param measurementError - Typical measurement error in km (default 10km)
 * @returns Error ellipse radii for different confidence levels
 */
export function calculateErrorEllipse(gdop: number, measurementError: number = 10): ErrorEllipse {
  const positionError = gdop * measurementError;

  return {
    r50: positionError * 0.59,   // 50% confidence
    r90: positionError * 1.64,   // 90% confidence
    r95: positionError * 2.45,   // 95% confidence
  };
}

/**
 * Analyze anchor distribution around a position
 *
 * @param anchors - Anchor positions
 * @param position - User position
 * @returns Distribution analysis with bearing spread and distance stats
 */
export function analyzeAnchorDistribution(anchors: Point[], position: Point): AnchorDistribution {
  if (anchors.length < 3) {
    return {
      distribution: 'insufficient',
      bearingSpread: 0,
      maxGap: 360,
      distanceRange: { min: 0, max: 0, mean: 0 },
      bearings: []
    };
  }

  // Calculate bearings from position to each anchor
  const bearingsAndDist = anchors.map((anchor, i) => ({
    anchor: i,
    bearing: bearing(position.lat, position.lon, anchor.lat, anchor.lon),
    distance: haversine(position.lat, position.lon, anchor.lat, anchor.lon)
  }));

  const sortedBearings = [...bearingsAndDist].sort((a, b) => a.bearing - b.bearing);

  // Calculate max gap
  let maxGap = 0;
  for (let i = 0; i < sortedBearings.length; i++) {
    const next = sortedBearings[(i + 1) % sortedBearings.length];
    let gap = next.bearing - sortedBearings[i].bearing;
    if (gap < 0) gap += 360;
    maxGap = Math.max(maxGap, gap);
  }

  const bearingSpread = 360 - maxGap;
  const distances = bearingsAndDist.map(b => b.distance);
  const meanDist = distances.reduce((a, b) => a + b, 0) / distances.length;

  let distribution: AnchorDistribution['distribution'];
  if (bearingSpread > 270) distribution = 'excellent';
  else if (bearingSpread > 180) distribution = 'good';
  else if (bearingSpread > 120) distribution = 'acceptable';
  else distribution = 'poor';

  return {
    distribution,
    bearingSpread,
    maxGap,
    distanceRange: {
      min: Math.min(...distances),
      max: Math.max(...distances),
      mean: meanDist
    },
    bearings: bearingsAndDist.map(b => ({
      anchor: b.anchor,
      bearing: b.bearing.toFixed(1),
      distance: b.distance.toFixed(1)
    }))
  };
}

/**
 * Recommend optimal anchor placement for a target position
 *
 * @param position - Target position to cover
 * @param existingAnchors - Already deployed anchors (optional)
 * @param targetGDOP - Desired GDOP (default 2.0)
 * @returns Recommended anchor positions
 */
export function recommendAnchorPlacement(
  position: Point,
  existingAnchors: Point[] = [],
  targetGDOP: number = 2.0
): Array<{
  bearing: string;
  distance: number;
  lat: string;
  lon: string;
  priority: 'high' | 'medium' | 'low';
}> {
  const optimalDistance = 500; // km
  const recommendations: Array<{
    bearing: string;
    distance: number;
    lat: string;
    lon: string;
    priority: 'high' | 'medium' | 'low';
  }> = [];

  // Determine which bearings need coverage
  const existingBearings = existingAnchors.map(a =>
    bearing(position.lat, position.lon, a.lat, a.lon)
  );

  // Target 4 anchors at 90° intervals
  const targetBearings = [0, 90, 180, 270];

  for (let i = 0; i < targetBearings.length; i++) {
    const targetBearing = targetBearings[i];

    // Check if this bearing is already covered
    const covered = existingBearings.some(b => {
      const diff = Math.abs(b - targetBearing);
      return diff < 45 || diff > 315;
    });

    if (!covered) {
      const bearingRad = targetBearing * Math.PI / 180;
      const lat = position.lat + (optimalDistance / 111) * Math.cos(bearingRad);
      const lon = position.lon + (optimalDistance / (111 * Math.cos(position.lat * Math.PI / 180))) * Math.sin(bearingRad);

      recommendations.push({
        bearing: targetBearing.toFixed(0) + '°',
        distance: optimalDistance,
        lat: lat.toFixed(4),
        lon: lon.toFixed(4),
        priority: recommendations.length === 0 ? 'high' : recommendations.length < 2 ? 'medium' : 'low'
      });
    }
  }

  return recommendations;
}

// Matrix helpers (internal)

function transpose(matrix: number[][]): number[][] {
  const rows = matrix.length;
  const cols = matrix[0].length;
  const result: number[][] = Array(cols).fill(0).map(() => Array(rows).fill(0));

  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      result[j][i] = matrix[i][j];
    }
  }

  return result;
}

function matrixMultiply(A: number[][], B: number[][]): number[][] {
  const rowsA = A.length;
  const colsA = A[0].length;
  const colsB = B[0].length;

  const result: number[][] = Array(rowsA).fill(0).map(() => Array(colsB).fill(0));

  for (let i = 0; i < rowsA; i++) {
    for (let j = 0; j < colsB; j++) {
      let sum = 0;
      for (let k = 0; k < colsA; k++) {
        sum += A[i][k] * B[k][j];
      }
      result[i][j] = sum;
    }
  }

  return result;
}

function determinant2x2(matrix: number[][]): number {
  return matrix[0][0] * matrix[1][1] - matrix[0][1] * matrix[1][0];
}

function inverse2x2(matrix: number[][]): number[][] {
  const det = determinant2x2(matrix);

  if (Math.abs(det) < 1e-10) {
    throw new Error('Matrix is singular, cannot invert');
  }

  return [
    [matrix[1][1] / det, -matrix[0][1] / det],
    [-matrix[1][0] / det, matrix[0][0] / det]
  ];
}
