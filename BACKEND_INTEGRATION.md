# Backend Integration Guide

## Current Setup (Mock with OSRM)

The application now uses **OSRM (Open Source Routing Machine)** to generate routes following **real streets**. The mock SSE server fetches routes from OSRM and streams coordinates via SSE.

**See `OSRM_INTEGRATION.md` for detailed OSRM documentation.**

## Configuration

### Frontend Configuration (`src/index.html`)

```javascript
window.USE_SSE = true;           // Keep true for SSE-based tracking
window.USE_REAL_BACKEND = false; // Change to true when backend is ready
window.MOCK_SSE_PORT = 4300;     // Remove when using real backend
```

### Backend Integration Steps

1. **When Backend is Ready:**
   - Set `window.USE_REAL_BACKEND = true` in `src/index.html`
   - Update the SSE URL in `src/app/services/technician.service.ts`
   - Remove or comment out the mock server (`mock-sse-server.js`)

2. **SSE Endpoint Expected Format:**
   ```
   GET /api/technicians/{techId}/location/stream
   
   Response: Server-Sent Events
   Content-Type: text/event-stream
   
   data: {"latitude": 30.0444, "longitude": 31.2357, "timestamp": "2024-01-01T12:00:00.000Z"}
   ```

3. **Alternative REST API (if SSE not available):**
   - Uncomment the HTTP GET implementation in `TechnicianService`
   - Add `HttpClient` import and injection
   - Implement polling mechanism for live updates

## Current Mock Data

The mock SSE server sends coordinates along a realistic route with turns:

### Route Details
- **Current Location (Start):** Tahrir Square, Downtown Cairo (30.0444, 31.2357)
- **Destination (End):** New Cairo - Fifth Settlement (30.0200, 31.4350)
- **Distance:** ~28.5 km (calculated by OSRM)
- **Route Source:** OSRM API (real streets, highways, intersections)
- **Total Points:** ~2000+ interpolated points for ultra-smooth movement
- **Update Frequency:** Every 1 second (fast movement)
- **Marker Icon:** Red car (Vodafone branded)

### How OSRM Route Works
- **Frontend:** Fetches route from OSRM → draws red polyline (real streets)
- **Backend:** Fetches same route from OSRM → interpolates points → streams via SSE
- **Result:** Car moves ON the red line following real streets! 🚗

## Testing

1. **With Mock SSE:**
   ```bash
   npm run start:dev  # Runs both mock server and Angular app
   ```

2. **Without SSE (Local Mock):**
   ```bash
   npm start  # Runs only Angular app with local random walk
   ```

3. **With Real Backend:**
   - Set `window.USE_REAL_BACKEND = true`
   - Update SSE URL to your backend endpoint
   - Run your backend server
   - Run `npm start`
