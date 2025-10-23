# SSE Live Tracking Architecture

## Overview
This document explains how the SSE-based live tracking works with realistic routes and smooth marker movement.

## Architecture Components

### 1. Mock SSE Server (`mock-sse-server.js`)

**Purpose:** Simulates backend SSE stream for POC/development

**Key Features:**
- Defines 12 major waypoints (Tahrir Square → Giza Pyramids, ~15km)
- Interpolates 15 points between each waypoint (total ~180+ points)
- Sends coordinates every 2 seconds via SSE
- Loops back to start when destination reached

**Code Structure:**
```javascript
// Major waypoints with realistic turns
const majorWaypoints = [
  { lat: 30.0444, lng: 31.2357 }, // Start: Tahrir Square
  // ... 10 waypoints with turns
  { lat: 30.0100, lng: 31.1680 }  // End: Giza Pyramids
];

// Interpolate 15 points between each pair
const detailedRoute = interpolatePoints(majorWaypoints, 15);

// Stream coordinates via SSE
setInterval(() => {
  sendNextPoint(detailedRoute[currentIndex]);
}, 2000);
```

### 2. Frontend Component (`live-tracking-map.component.ts`)

**Purpose:** Displays map with route line and moves marker via SSE

**Key Features:**
- Draws red polyline using major waypoints (shows route shape with turns)
- Subscribes to SSE stream for live coordinates
- Updates marker position as coordinates arrive
- Rotates arrow to show direction

**Code Structure:**
```typescript
// Same major waypoints as backend (for drawing route line)
private readonly majorWaypoints = [
  { lat: 30.0444, lng: 31.2357 }, // Start
  // ... 10 waypoints
  { lat: 30.0100, lng: 31.1680 }  // End
];

ngOnInit() {
  // 1. Draw complete route line using major waypoints
  const routePath = this.majorWaypoints.map(p => new google.maps.LatLng(p.lat, p.lng));
  this.routePolyline = new google.maps.Polyline({ path: routePath });
  
  // 2. Subscribe to SSE for marker position updates
  this.technicianService.getTechnicianLiveLocation(techId)
    .subscribe(loc => {
      // Update marker position with SSE coordinates
      this.marker.setPosition(new google.maps.LatLng(loc.latitude, loc.longitude));
    });
}
```

### 3. Technician Service (`technician.service.ts`)

**Purpose:** Handles SSE connection and data streaming

**Key Features:**
- Configurable SSE endpoint (mock or real backend)
- EventSource for SSE connection
- Observable pattern for Angular integration
- Fallback to local mock if SSE unavailable

**Code Structure:**
```typescript
getTechnicianLiveLocation(techId: number): Observable<TechnicianLocation> {
  const useSse = window.USE_SSE;
  if (useSse) {
    return new Observable(observer => {
      const eventSource = new EventSource(`${SSE_URL}?techId=${techId}`);
      eventSource.onmessage = (event) => {
        observer.next(JSON.parse(event.data));
      };
      return () => eventSource.close();
    });
  }
  // Fallback to local mock
}
```

## Why This Architecture Works

### ✅ Marker Stays ON the Line
- **Backend:** Interpolates many points between waypoints
- **Frontend:** Draws line through same waypoints
- **Result:** SSE coordinates are mathematically ON the line

### ✅ Realistic Route with Turns
- **Major waypoints** define the route shape (not straight line)
- **Interpolation** creates smooth movement between waypoints
- **Geodesic polyline** follows Earth's curvature

### ✅ Smooth Movement
- 15 interpolated points per segment = very smooth
- 2-second update interval = natural speed
- ~180+ total points for 15km route

### ✅ Backend-Ready
- Frontend and backend share same waypoints
- Easy to switch from mock to real SSE endpoint
- No code changes needed, just URL configuration

## Backend Integration (When Real Backend is Ready)

### Step 1: Backend Team Implements
1. Define major waypoints for each technician route
2. Interpolate points between waypoints (same algorithm)
3. Stream coordinates via SSE endpoint
4. Format: `data: {"latitude": 30.0444, "longitude": 31.2357, "timestamp": "..."}`

### Step 2: Frontend Team Switches
1. Update waypoints in `live-tracking-map.component.ts` (if route changes)
2. Set `window.USE_SSE = true` and update SSE URL in `technician.service.ts`
3. Test and deploy

### Example Backend SSE Endpoint
```
GET /api/technicians/:id/location/stream

Response:
Content-Type: text/event-stream

data: {"latitude": 30.0444, "longitude": 31.2357, "timestamp": "2024-01-01T12:00:00Z"}

data: {"latitude": 30.0441, "longitude": 31.2350, "timestamp": "2024-01-01T12:00:02Z"}

...
```

## Configuration

### Development (Mock SSE)
```javascript
// src/index.html
window.USE_SSE = true;
window.MOCK_SSE_PORT = 4300;
```

```bash
npm run start:dev  # Runs mock SSE server + Angular
```

### Production (Real Backend)
```javascript
// src/index.html
window.USE_SSE = true;
window.USE_REAL_BACKEND = true;
```

```typescript
// src/app/services/technician.service.ts
const url = `https://api.yourbackend.com/technicians/${techId}/location/stream`;
```

## Key Benefits

1. **POC-Ready:** Works immediately with mock server
2. **Backend-Compatible:** Easy to switch to real backend
3. **Realistic:** Route follows actual streets with turns
4. **Smooth:** Interpolation ensures fluid marker movement
5. **Maintainable:** Clear separation between route definition and streaming logic

## Testing

### Verify Marker Stays on Line
1. Run `npm run start:dev`
2. Click "Live Track"
3. Watch marker move along red line
4. Check console: SSE messages should log coordinates

### Verify Realistic Route
1. Open Google Maps
2. Compare red line to actual Cairo streets
3. Confirm route has visible turns (not straight)

### Verify SSE Connection
1. Open DevTools → Network → EventSource
2. Should see connection to `localhost:4300/sse`
3. Should receive messages every 2 seconds
