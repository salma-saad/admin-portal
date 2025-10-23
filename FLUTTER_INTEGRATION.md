# Flutter Mobile App Integration Guide

## 🎯 Objective

Create a **Flutter mobile app** for technicians that:
1. Captures real-time GPS location
2. Sends location to backend API
3. Backend streams location to Angular admin portal via SSE
4. Admin sees technician's real location on Google Maps

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Flutter Mobile App (Technician)                        │
│  ├─ GPS Location Service                                │
│  ├─ Background location tracking                        │
│  └─ HTTP POST to backend every 5-10 seconds             │
└─────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────┐
│  Backend Server (Node.js / Your Stack)                  │
│  ├─ Receives POST /api/technicians/:id/location         │
│  ├─ Stores in database or memory                        │
│  ├─ Broadcasts to SSE clients                           │
│  └─ GET /api/technicians/:id/location/stream (SSE)      │
└─────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────┐
│  Angular Admin Portal                                   │
│  ├─ Subscribes to SSE stream                            │
│  ├─ Draws route line (optional: use OSRM)               │
│  └─ Moves car marker as locations arrive                │
└─────────────────────────────────────────────────────────┘
```

---

## 📱 Flutter App Requirements

### **Dependencies (pubspec.yaml)**
```yaml
dependencies:
  flutter:
    sdk: flutter
  geolocator: ^11.0.0          # GPS location
  permission_handler: ^11.0.0  # Location permissions
  http: ^1.2.0                 # API calls
  shared_preferences: ^2.2.2   # Store technician ID
```

### **Key Features**
1. **Login Screen** - Technician enters ID
2. **Tracking Screen** - Shows current location, start/stop tracking
3. **Background Service** - Continues tracking when app is minimized
4. **API Integration** - Sends location to backend

---

## 📤 Flutter → Backend API

### **What Flutter Sends:**

```dart
// POST /api/technicians/:id/location
{
  "technicianId": 1,
  "latitude": 30.0444,
  "longitude": 31.2357,
  "timestamp": "2024-10-08T12:34:56.789Z",
  "accuracy": 10.5,      // GPS accuracy in meters
  "speed": 15.2,         // Speed in m/s (optional)
  "heading": 45.0        // Direction in degrees (optional)
}
```

### **Backend Stores & Broadcasts:**

```javascript
// Backend receives location from Flutter
app.post('/api/technicians/:id/location', (req, res) => {
  const { technicianId, latitude, longitude, timestamp } = req.body;
  
  // Store in memory or database
  technicianLocations[technicianId] = { latitude, longitude, timestamp };
  
  // Broadcast to all SSE clients watching this technician
  broadcastToSSEClients(technicianId, { latitude, longitude, timestamp });
  
  res.json({ success: true });
});
```

### **Angular Receives via SSE:**

```typescript
// Angular already implemented - no changes needed!
eventSource.onmessage = (event) => {
  const data = JSON.parse(event.data);
  // data = { latitude: 30.0444, longitude: 31.2357, timestamp: "..." }
  marker.setPosition(new google.maps.LatLng(data.latitude, data.longitude));
};
```

---

## 🔄 Complete Data Flow

### **1. Flutter App Starts Tracking**
```dart
// Get GPS location every 5 seconds
Timer.periodic(Duration(seconds: 5), (timer) async {
  Position position = await Geolocator.getCurrentPosition();
  await sendLocationToBackend(position);
});
```

### **2. Flutter Sends to Backend**
```dart
Future<void> sendLocationToBackend(Position position) async {
  final response = await http.post(
    Uri.parse('https://your-backend.com/api/technicians/1/location'),
    headers: {'Content-Type': 'application/json'},
    body: jsonEncode({
      'technicianId': 1,
      'latitude': position.latitude,
      'longitude': position.longitude,
      'timestamp': DateTime.now().toIso8601String(),
      'accuracy': position.accuracy,
      'speed': position.speed,
      'heading': position.heading,
    }),
  );
}
```

### **3. Backend Broadcasts via SSE**
```javascript
// Backend maintains SSE connections
const sseClients = {}; // { techId: [client1, client2, ...] }

// When location arrives from Flutter
function broadcastToSSEClients(techId, location) {
  const clients = sseClients[techId] || [];
  clients.forEach(client => {
    client.write(`data: ${JSON.stringify(location)}\n\n`);
  });
}
```

### **4. Angular Displays on Map**
```typescript
// Already implemented - subscribes to SSE
this.technicianService.getTechnicianLiveLocation(techId)
  .subscribe(loc => {
    // Move car marker to real GPS position from Flutter app
    this.marker.setPosition(new google.maps.LatLng(loc.latitude, loc.longitude));
  });
```

---

## 🎨 Flutter App UI Mockup

### **Login Screen**
```
┌─────────────────────────────────┐
│         Vodafone Logo           │
│                                 │
│    Technician Login             │
│                                 │
│  ┌─────────────────────────┐   │
│  │ Technician ID           │   │
│  └─────────────────────────┘   │
│                                 │
│  ┌─────────────────────────┐   │
│  │   Start Tracking        │   │ ← Red button
│  └─────────────────────────┘   │
└─────────────────────────────────┘
```

### **Tracking Screen**
```
┌─────────────────────────────────┐
│  Status: 🟢 Tracking Active     │
│                                 │
│  Current Location:              │
│  📍 30.0444, 31.2357            │
│                                 │
│  Speed: 15.2 km/h               │
│  Accuracy: ±10m                 │
│                                 │
│  Last Update: 12:34:56          │
│                                 │
│  ┌─────────────────────────┐   │
│  │   Stop Tracking         │   │ ← Red button
│  └─────────────────────────┘   │
└─────────────────────────────────┘
```

---

## 🔐 Permissions & Setup

### **Android (AndroidManifest.xml)**
```xml
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_BACKGROUND_LOCATION" />
```

### **iOS (Info.plist)**
```xml
<key>NSLocationWhenInUseUsageDescription</key>
<string>We need your location to track your route</string>
<key>NSLocationAlwaysUsageDescription</key>
<string>We need your location to track your route even when app is closed</string>
```

---

## 🚀 Flutter App Features

### **Must Have:**
1. ✅ Login with Technician ID
2. ✅ GPS location tracking
3. ✅ Send location to backend every 5-10 seconds
4. ✅ Show tracking status (active/stopped)
5. ✅ Background tracking (even when app closed)

### **Nice to Have:**
1. ⭐ Show technician's own location on map
2. ⭐ Display current route/destination
3. ⭐ Battery optimization (adjust frequency based on movement)
4. ⭐ Offline queue (store locations when offline, send when online)

---

## 🔗 Integration Points

### **What Flutter Needs from Backend:**

**1. Authentication Endpoint:**
```
POST /api/auth/login
Body: { "technicianId": 1, "password": "..." }
Response: { "token": "...", "technicianId": 1, "name": "Ahmed Ali" }
```

**2. Location Upload Endpoint:**
```
POST /api/technicians/:id/location
Headers: { "Authorization": "Bearer {token}" }
Body: { "latitude": 30.0444, "longitude": 31.2357, "timestamp": "..." }
Response: { "success": true }
```

### **What Angular Needs from Backend:**

**1. Technician List:**
```
GET /api/technicians
Response: [
  { "id": 1, "name": "Ahmed Ali", "status": "Online" },
  ...
]
```

**2. Route Endpoint:**
```
GET /api/technicians/:id/route
Response: { "coordinates": [...], "start": {...}, "end": {...} }
```

**3. SSE Stream:**
```
GET /api/technicians/:id/location/stream
Response: SSE stream with latest locations from Flutter
```

---

## 🎯 Complete System Flow

```
1. Technician opens Flutter app
2. Logs in with ID
3. Starts tracking
4. Flutter sends GPS every 5-10 seconds to backend
5. Backend stores location
6. Admin opens Angular portal
7. Clicks "Live Track" on technician
8. Angular fetches route (if available) from backend
9. Angular subscribes to SSE stream
10. Backend streams Flutter GPS data to Angular
11. Angular moves car marker in real-time
12. Admin sees technician's real location! 🎯
```

---

## 📊 Testing Strategy

### **Phase 1: Mock (Current)**
- Flutter: Not yet implemented
- Backend: Mock SSE server with OSRM simulation
- Angular: ✅ Complete and working

### **Phase 2: Flutter + Mock Backend**
- Flutter: Sends GPS to mock backend
- Backend: Stores and streams via SSE
- Angular: Displays real GPS from Flutter

### **Phase 3: Production**
- Flutter: Production app
- Backend: Real backend with database
- Angular: Production admin portal

---

## 🛠️ Backend Implementation Guide

### **Recommended Stack:**
- **Node.js + Express** (like mock server)
- **Redis** (for fast location storage)
- **PostgreSQL** (for technician data, routes, history)

### **Code Structure:**
```javascript
const express = require('express');
const app = express();

// In-memory storage (use Redis in production)
const technicianLocations = new Map();
const sseClients = new Map();

// 1. Receive location from Flutter
app.post('/api/technicians/:id/location', (req, res) => {
  const { id } = req.params;
  const location = req.body;
  
  // Store latest location
  technicianLocations.set(id, location);
  
  // Broadcast to SSE clients
  const clients = sseClients.get(id) || [];
  clients.forEach(client => {
    client.write(`data: ${JSON.stringify(location)}\n\n`);
  });
  
  res.json({ success: true });
});

// 2. Stream location to Angular
app.get('/api/technicians/:id/location/stream', (req, res) => {
  const { id } = req.params;
  
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  
  // Add client to list
  if (!sseClients.has(id)) sseClients.set(id, []);
  sseClients.get(id).push(res);
  
  // Send current location immediately
  const currentLoc = technicianLocations.get(id);
  if (currentLoc) {
    res.write(`data: ${JSON.stringify(currentLoc)}\n\n`);
  }
  
  req.on('close', () => {
    // Remove client from list
    const clients = sseClients.get(id) || [];
    const index = clients.indexOf(res);
    if (index > -1) clients.splice(index, 1);
  });
});

// 3. Get route (using OSRM)
app.get('/api/technicians/:id/route', async (req, res) => {
  const { id } = req.params;
  
  // Get technician's current location and destination
  const currentLoc = technicianLocations.get(id);
  const destination = await getDestination(id); // From database
  
  if (!currentLoc || !destination) {
    return res.status(404).json({ error: 'Location or destination not found' });
  }
  
  // Fetch route from OSRM
  const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${currentLoc.longitude},${currentLoc.latitude};${destination.longitude},${destination.latitude}?geometries=geojson&overview=full`;
  const osrmData = await fetch(osrmUrl).then(r => r.json());
  
  const coordinates = osrmData.routes[0].geometry.coordinates.map(c => ({
    lat: c[1],
    lng: c[0]
  }));
  
  res.json({
    coordinates,
    start: { lat: currentLoc.latitude, lng: currentLoc.longitude },
    end: destination
  });
});
```

---

## 📝 Flutter App Code Template

### **Main App Structure**
```
flutter_technician_app/
├── lib/
│   ├── main.dart
│   ├── screens/
│   │   ├── login_screen.dart
│   │   └── tracking_screen.dart
│   ├── services/
│   │   ├── location_service.dart
│   │   └── api_service.dart
│   └── models/
│       └── technician.dart
└── pubspec.yaml
```

### **Key Code Snippets**

**1. Location Service:**
```dart
class LocationService {
  Future<Position> getCurrentLocation() async {
    bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) {
      throw Exception('Location services are disabled');
    }
    
    LocationPermission permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    
    return await Geolocator.getCurrentPosition(
      desiredAccuracy: LocationAccuracy.high,
    );
  }
  
  Stream<Position> getLocationStream() {
    return Geolocator.getPositionStream(
      locationSettings: LocationSettings(
        accuracy: LocationAccuracy.high,
        distanceFilter: 10, // Update every 10 meters
      ),
    );
  }
}
```

**2. API Service:**
```dart
class ApiService {
  final String baseUrl = 'https://your-backend.com/api';
  
  Future<void> sendLocation({
    required int technicianId,
    required double latitude,
    required double longitude,
    required DateTime timestamp,
    double? accuracy,
    double? speed,
    double? heading,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/technicians/$technicianId/location'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'technicianId': technicianId,
        'latitude': latitude,
        'longitude': longitude,
        'timestamp': timestamp.toIso8601String(),
        'accuracy': accuracy,
        'speed': speed,
        'heading': heading,
      }),
    );
    
    if (response.statusCode != 200) {
      throw Exception('Failed to send location');
    }
  }
}
```

**3. Tracking Screen:**
```dart
class TrackingScreen extends StatefulWidget {
  final int technicianId;
  
  @override
  _TrackingScreenState createState() => _TrackingScreenState();
}

class _TrackingScreenState extends State<TrackingScreen> {
  final LocationService _locationService = LocationService();
  final ApiService _apiService = ApiService();
  StreamSubscription<Position>? _positionSubscription;
  bool _isTracking = false;
  Position? _currentPosition;
  
  void startTracking() {
    setState(() => _isTracking = true);
    
    _positionSubscription = _locationService.getLocationStream().listen(
      (Position position) {
        setState(() => _currentPosition = position);
        
        // Send to backend
        _apiService.sendLocation(
          technicianId: widget.technicianId,
          latitude: position.latitude,
          longitude: position.longitude,
          timestamp: DateTime.now(),
          accuracy: position.accuracy,
          speed: position.speed,
          heading: position.heading,
        );
      },
    );
  }
  
  void stopTracking() {
    _positionSubscription?.cancel();
    setState(() => _isTracking = false);
  }
  
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Technician Tracking')),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(_isTracking ? '🟢 Tracking Active' : '🔴 Tracking Stopped'),
            SizedBox(height: 20),
            if (_currentPosition != null) ...[
              Text('Lat: ${_currentPosition!.latitude.toStringAsFixed(6)}'),
              Text('Lng: ${_currentPosition!.longitude.toStringAsFixed(6)}'),
              Text('Speed: ${_currentPosition!.speed.toStringAsFixed(1)} m/s'),
            ],
            SizedBox(height: 40),
            ElevatedButton(
              onPressed: _isTracking ? stopTracking : startTracking,
              style: ElevatedButton.styleFrom(
                backgroundColor: Color(0xFFE60000), // Vodafone red
              ),
              child: Text(_isTracking ? 'Stop Tracking' : 'Start Tracking'),
            ),
          ],
        ),
      ),
    );
  }
}
```

---

## 🔑 Key Considerations

### **1. Update Frequency**
- **Too Fast (1s):** Battery drain, network overhead
- **Too Slow (60s):** Delayed updates, inaccurate tracking
- **Recommended:** 5-10 seconds or distance-based (10-50m)

### **2. Battery Optimization**
```dart
// Adjust accuracy based on movement
LocationSettings(
  accuracy: isMovingFast ? LocationAccuracy.medium : LocationAccuracy.high,
  distanceFilter: isMovingFast ? 50 : 10,
);
```

### **3. Offline Handling**
```dart
// Queue locations if offline
if (!await hasInternetConnection()) {
  await queueLocationLocally(position);
} else {
  await sendLocationToBackend(position);
  await sendQueuedLocations(); // Send any queued locations
}
```

### **4. Background Tracking**
Use: `flutter_background_service` or `workmanager` package

---

## 🎯 MVP Flutter App Features

### **Phase 1: Basic**
1. Login screen (enter technician ID)
2. Start/Stop tracking button
3. Send GPS to backend every 10 seconds
4. Show current location on screen

### **Phase 2: Enhanced**
1. Background tracking
2. Battery optimization
3. Offline queue
4. Show route on Flutter map

### **Phase 3: Advanced**
1. Navigation instructions
2. Task management
3. Photo upload
4. Signature capture

---

## 📦 Next Steps

1. **Create Flutter Project:**
   ```bash
   flutter create technician_mobile_app
   cd technician_mobile_app
   ```

2. **Add Dependencies:**
   - geolocator
   - http
   - permission_handler

3. **Implement Login Screen**
4. **Implement Tracking Screen**
5. **Test with Mock Backend**
6. **Integrate with Real Backend**

---

## 📖 Documentation to Share with Backend Team

Send them:
1. `BACKEND_INTEGRATION.md` - Backend requirements
2. This file (`FLUTTER_INTEGRATION.md`) - Flutter → Backend flow
3. API contract (endpoints, request/response format)

---

## ✨ Final Result

**Flutter App (Technician):**
- Opens app → Logs in → Starts tracking
- GPS updates every 5-10 seconds
- Sends to backend automatically

**Backend:**
- Receives GPS from Flutter
- Stores latest location
- Broadcasts via SSE to Angular

**Angular Portal (Admin):**
- Sees technician in dashboard
- Clicks "Live Track"
- Car moves on map with **real GPS from Flutter app**
- Routes follow real streets (OSRM)

**Result:** Complete real-time tracking system! 🚗📱💻

