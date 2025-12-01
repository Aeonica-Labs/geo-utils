# @aeonica/geo-utils

Geodesy utilities for positioning systems — WGS-84 conversions, GDOP calculations, error ellipses, and geometry analysis.

[![npm version](https://img.shields.io/npm/v/@aeonica/geo-utils)](https://www.npmjs.com/package/@aeonica/geo-utils)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Why This Exists

Building a geolocation system? You need to answer questions like:

- "Is my anchor geometry good enough for accurate positioning?"
- "What's the expected position error given my GDOP?"
- "Which direction should I add the next anchor?"

This library provides the foundational geodesy math for answering these questions.

## Installation

```bash
npm install @aeonica/geo-utils
```

## Quick Start

```typescript
import {
  haversine,
  bearing,
  calculateGDOP,
  evaluateGeometry,
  llaToEcef
} from '@aeonica/geo-utils';

// Distance between two points
const distance = haversine(40.7128, -74.0060, 51.5074, -0.1278);
console.log(`NYC to London: ${distance.toFixed(0)} km`); // ~5570 km

// Evaluate anchor geometry quality
const anchors = [
  { lat: 37.5, lon: -77.5 },   // Virginia
  { lat: 47.6, lon: -122.3 },  // Seattle
  { lat: 53.3, lon: -6.3 },    // Dublin
];
const position = { lat: 28.5, lon: -81.5 };

const result = evaluateGeometry(anchors, position);
console.log(`GDOP: ${result.gdop.toFixed(2)}`);
console.log(`Quality: ${result.quality}`);
// GDOP: 2.34, Quality: good
```

## API Reference

### Distance & Bearing

#### `haversine(lat1, lon1, lat2, lon2)`

Great-circle distance using the Haversine formula.

```typescript
haversine(40.7128, -74.0060, 51.5074, -0.1278); // 5570.22 km
```

#### `bearing(lat1, lon1, lat2, lon2)`

Initial bearing (forward azimuth) in degrees (0-360).

```typescript
bearing(0, 0, 0, 90);  // 90 (due East)
bearing(0, 0, 90, 0);  // 0 (due North)
```

#### `destinationPoint(lat, lon, bearingDeg, distanceKm)`

Calculate destination given start, bearing, and distance.

```typescript
destinationPoint(0, 0, 0, 100);
// { lat: 0.899, lon: 0 } — 100km north of equator
```

#### `isWithinRadius(centerLat, centerLon, pointLat, pointLon, radiusKm)`

Check if a point is within a radius.

```typescript
isWithinRadius(40.7, -74.0, 40.8, -74.1, 50); // true
```

### Coordinate Conversions

#### `llaToEcef(lat, lon, alt)`

Convert geodetic (WGS-84) to Earth-Centered Earth-Fixed coordinates.

```typescript
const ecef = llaToEcef(28.5, -81.5, 0);
// { x: 918987.2, y: -5534721.8, z: 3023417.5 } meters
```

#### `ecefToLla(x, y, z)`

Convert ECEF back to geodetic coordinates.

```typescript
const lla = ecefToLla(918987.2, -5534721.8, 3023417.5);
// { lat: 28.5, lon: -81.5, alt: ~0 }
```

### GDOP (Geometric Dilution of Precision)

GDOP quantifies how anchor/satellite geometry amplifies measurement errors.

| GDOP | Quality | Meaning |
|------|---------|---------|
| < 2 | Excellent | Ideal geometry |
| 2-3 | Good | Reliable positioning |
| 3-5 | Acceptable | Usable with caution |
| 5-10 | Poor | Consider rejecting |
| > 10 | Unusable | Geometry is degenerate |

#### `calculateGDOP(anchors, position)`

Raw GDOP calculation.

```typescript
const gdop = calculateGDOP(
  [{ lat: 37.5, lon: -77.5 }, { lat: 47.6, lon: -122.3 }, { lat: 53.3, lon: -6.3 }],
  { lat: 28.5, lon: -81.5 }
);
// 2.34
```

#### `evaluateGeometry(anchors, position)`

Full geometry assessment with recommendations.

```typescript
const result = evaluateGeometry(anchors, position);
// {
//   gdop: 2.34,
//   quality: 'good',
//   recommendation: null,
//   shouldReject: false,
//   anchorCount: 3
// }
```

#### `calculateErrorEllipse(gdop, measurementError)`

Estimate position error from GDOP.

```typescript
const ellipse = calculateErrorEllipse(2.5, 10); // 10km measurement error
// { r50: 14.75, r90: 41.0, r95: 61.25 } km
```

#### `analyzeAnchorDistribution(anchors, position)`

Analyze how well anchors are distributed.

```typescript
const dist = analyzeAnchorDistribution(anchors, position);
// {
//   distribution: 'good',
//   bearingSpread: 245,      // degrees of coverage
//   maxGap: 115,             // largest gap between anchors
//   distanceRange: { min: 1200, max: 7500, mean: 4100 },
//   bearings: [...]
// }
```

#### `recommendAnchorPlacement(position, existingAnchors?)`

Get recommendations for where to place new anchors.

```typescript
const recs = recommendAnchorPlacement({ lat: 28.5, lon: -81.5 });
// [
//   { bearing: '0°', distance: 500, lat: '33.0012', lon: '-81.5000', priority: 'high' },
//   { bearing: '90°', ... },
//   ...
// ]
```

## Constants

```typescript
import { EARTH_RADIUS_KM, EARTH_RADIUS_M, WGS84 } from '@aeonica/geo-utils';

EARTH_RADIUS_KM  // 6371
EARTH_RADIUS_M   // 6371000
WGS84.A          // 6378137.0 (semi-major axis)
WGS84.B          // 6356752.314245 (semi-minor axis)
WGS84.E2         // 0.00669437999014 (first eccentricity squared)
```

## Types

```typescript
import type {
  Point,           // { lat: number, lon: number }
  LLA,             // { lat, lon, alt }
  ECEF,            // { x, y, z }
  GDOPResult,      // Full GDOP evaluation
  GDOPQuality,     // 'excellent' | 'good' | 'acceptable' | 'poor' | 'unusable'
  ErrorEllipse,    // { r50, r90, r95 }
  AnchorDistribution
} from '@aeonica/geo-utils';
```

## Use Cases

- **Trilateration/Multilateration**: Evaluate anchor geometry before solving
- **Network Geolocation**: Calculate expected accuracy from anchor positions
- **GPS/GNSS**: Compute DOP values for satellite visibility
- **Asset Tracking**: Determine if anchor coverage is sufficient
- **Location Verification**: Estimate error bounds for position claims

## Part of the Aeonica Platform

This library powers the geodesy calculations in [Meridian_IQ](https://github.com/Aeonica-Labs/Meridian_IQ-js), our physics-based geolocation system.

## License

MIT © [Aeonica Labs](https://github.com/Aeonica-Labs)
