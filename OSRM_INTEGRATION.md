# OSRM Integration Guide

## Overview
The application now uses **OSRM (Open Source Routing Machine)** to generate routes that follow **real streets and highways**. This provides 100% accurate road-based navigation.

## Architecture

### **Frontend: OSRM Service**
`src/app/services/osrm.service.ts`

**Purpose:** Fetch real street routes from OSRM API

**Methods:**
- `getRoute(start, end)` - Get route between two points
- `getMultiSegmentRoute(waypoints[])` - Get route through multiple waypoints

**Example:**
```typescript
const route = await osrmService.getRoute(
  { lat: 30.0444, lng: 31.2357 }, // Tahrir Square
  { lat: 30.0200, lng: 31.4350 }  // New Cairo
);

// Returns:
{
  coordinates: [[lng, lat], [lng, lat], ...], // Real street coordinates
  distance: 28500, // meters
  duration: 1800   // seconds
}
```

### **Frontend: Map Component**
`src/app/components/live-tracking-map/live-tracking-map.component.ts`

**Workflow:**
1. **Fetch OSRM route** on component initialization
2. **Draw red polyline** using OSRM coordinates (real streets!)
3. **Subscribe to SSE** for live position updates
4. **Move car marker** as SSE sends coordinates

**Key Code:**
```typescript
// 1. Fetch real route from OSRM
const osrmRoute = await this.osrmService.getRoute(startPoint, endPoint);

// 2. Draw red line following real streets
const routePath = osrmRoute.coordinates.map(c => 
  new google.maps.LatLng(c.lat, c.lng)
);
this.routePolyline = new google.maps.Polyline({
  path: routePath,
  geodesic: false // OSRM already provides real road path
});

// 3. Subscribe to SSE for car position updates
this.technicianService.getTechnicianLiveLocation(techId)
  .subscribe(loc => {
    this.marker.setPosition(new google.maps.LatLng(loc.latitude, loc.longitude));
  });
```

### **Backend: Mock SSE Server**
`mock-sse-server.js`

**Workflow:**
1. **Fetch OSRM route** when client connects
2. **Interpolate points** for smoother movement
3. **Stream via SSE** one coordinate per second

**Key Code:**
```javascript
// 1. Fetch OSRM route
const osrmRoute = await fetchOSRMRoute(startLat, startLng, endLat, endLng);

// 2. Interpolate for smooth movement
const detailedRoute = [];
for (let i = 0; i < osrmRoute.length - 1; i++) {
  detailedRoute.push(...interpolatePoints(osrmRoute[i], osrmRoute[i + 1], 3));
}

// 3. Stream via SSE
setInterval(() => {
  writeEvent(res, {
    latitude: detailedRoute[currentIndex].lat,
    longitude: detailedRoute[currentIndex].lng,
    timestamp: new Date().toISOString()
  });
}, 1000);
```

## How It Works

### **Step-by-Step Flow:**

1. **User Clicks "Live Track"**
   - Opens map in new tab
   
2. **Frontend: Fetch OSRM Route**
   - Component calls `osrmService.getRoute()`
   - OSRM API returns ~500+ coordinates following real streets
   - Red polyline drawn using these coordinates
   
3. **Frontend: Connect to SSE**
   - Component subscribes to `getTechnicianLiveLocation()`
   - Opens SSE connection to mock server
   
4. **Backend: Generate Route**
   - Server fetches same route from OSRM
   - Interpolates 3 extra points between each OSRM point
   - Total ~2000+ coordinates for ultra-smooth movement
   
5. **Backend: Stream Coordinates**
   - Sends one coordinate per second via SSE
   - Coordinates follow exact OSRM route
   
6. **Frontend: Move Car**
   - Receives SSE coordinate
   - Moves car marker to new position
   - Car stays ON the red line (both use same OSRM route!)

### **Why Car Stays ON the Line:**

✅ **Frontend:** Draws line using OSRM route  
✅ **Backend:** Streams coordinates from same OSRM route  
✅ **Result:** Perfect alignment!

## OSRM API Details

### **Public OSRM Server**
```
https://router.project-osrm.org/route/v1/driving/{coordinates}
```

**Example Request:**
```
GET https://router.project-osrm.org/route/v1/driving/31.2357,30.0444;31.4350,30.0200?geometries=geojson&overview=full&steps=true
```

**Response:**
```json
{
  "routes": [{
    "geometry": {
      "coordinates": [
        [31.2357, 30.0444],  // [lng, lat]
        [31.2365, 30.0448],
        [31.2373, 30.0452],
        // ... hundreds more points following real streets
      ]
    },
    "distance": 28457.3,  // meters
    "duration": 1823.5    // seconds
  }]
}
```

### **Parameters:**
- `geometries=geojson` - Return coordinates in GeoJSON format
- `overview=full` - Return all route points (not simplified)
- `steps=true` - Include turn-by-turn instructions

### **Coordinate Format:**
- **OSRM:** `[lng, lat]` (longitude first!)
- **Google Maps:** `{lat, lng}` (latitude first!)
- **Conversion required!**

## Backend Integration (When Real Backend Ready)

### **Option 1: Backend Calls OSRM**
Your backend team should:

1. **Fetch route from OSRM:**
```javascript
const response = await fetch(
  `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?geometries=geojson&overview=full`
);
const data = await response.json();
const route = data.routes[0].geometry.coordinates;
```

2. **Interpolate points:**
```javascript
const detailedRoute = [];
for (let i = 0; i < route.length - 1; i++) {
  detailedRoute.push(...interpolate(route[i], route[i+1], 3));
}
```

3. **Stream via SSE:**
```javascript
setInterval(() => {
  res.write(`data: ${JSON.stringify({
    latitude: detailedRoute[index].lat,
    longitude: detailedRoute[index].lng,
    timestamp: new Date().toISOString()
  })}\n\n`);
}, 1000);
```

### **Option 2: Frontend Handles OSRM**
Frontend already fetches OSRM route. Backend just needs to:

1. **Send start/end points via API:**
```typescript
GET /api/technicians/:id/route
Response: { start: {...}, end: {...} }
```

2. **Stream position updates:**
```typescript
GET /api/technicians/:id/location/stream
Response: SSE stream with lat/lng
```

Frontend will fetch OSRM route and draw line.

## Self-Hosted OSRM (Production)

For production, use your own OSRM server:

### **Setup:**
```bash
# Download Egypt map
wget http://download.geofabrik.de/africa/egypt-latest.osm.pbf

# Process map
docker run -t -v "${PWD}:/data" osrm/osrm-backend osrm-extract -p /opt/car.lua /data/egypt-latest.osm.pbf
docker run -t -v "${PWD}:/data" osrm/osrm-backend osrm-partition /data/egypt-latest.osrm
docker run -t -v "${PWD}:/data" osrm/osrm-backend osrm-customize /data/egypt-latest.osrm

# Run server
docker run -t -p 5000:5000 -v "${PWD}:/data" osrm/osrm-backend osrm-routed --algorithm mld /data/egypt-latest.osrm
```

### **Update Configuration:**
```typescript
// src/app/services/osrm.service.ts
private readonly osrmUrl = 'http://your-osrm-server.com:5000/route/v1/driving';
```

```javascript
// mock-sse-server.js
const url = `http://your-osrm-server.com:5000/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?geometries=geojson&overview=full`;
```

## Benefits of OSRM Integration

### **✅ Real Street Accuracy**
- Routes follow actual highways, streets, intersections
- Turns at real intersections (not arbitrary points)
- Accurate distance and ETA calculations

### **✅ Professional Look**
- Car follows real roads (like Uber/Google Maps)
- Realistic for client presentations
- Production-ready appearance

### **✅ Backend-Ready**
- Frontend already integrated
- Backend just needs to call same OSRM API
- Easy to switch from mock to real backend

### **✅ Free & Open Source**
- Public API available for development
- Self-host for production (no API costs)
- No vendor lock-in

## Testing

### **Verify OSRM Integration:**

1. **Start servers:**
   ```bash
   npm run start:dev
   ```

2. **Check console logs:**
   ```
   [SSE] Fetching route from OSRM...
   [SSE] OSRM route fetched: { points: 523, distance: '28.5 km', duration: '30 min' }
   [LiveTrackingMap] OSRM route loaded: { points: 523, distance: '28.5 km', duration: '30 min' }
   ```

3. **Visual verification:**
   - Red line should follow real streets (not straight)
   - Compare to Google Maps directions (should match!)
   - Car should stay ON the red line

4. **Network tab:**
   - Should see request to `router.project-osrm.org`
   - Should see SSE connection to `localhost:4300`

## Fallback Mechanism

If OSRM API fails (network issue, server down):

**Frontend:** Falls back to simple straight line
```typescript
if (!osrmRoute) {
  this.routeCoordinates = [this.startPoint, this.endPoint];
}
```

**Backend:** Falls back to manual waypoints
```javascript
catch (error) {
  console.log('Using fallback route');
  return manualWaypoints;
}
```

This ensures the app always works, even without OSRM!

## Summary

**Before:** Red line used geodesic interpolation (not real streets)  
**After:** Red line uses OSRM (100% real streets!)  

**Result:** Professional, accurate, production-ready live tracking! 🚗✨
