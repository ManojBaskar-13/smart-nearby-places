import { useState } from "react";

function App() {
  const [mood, setMood] = useState("");
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [locationInput, setLocationInput] = useState("");

  // -----------------------------
  // Mood → OSM amenity mapping
  // -----------------------------
  const moodToAmenity = {
    work: "cafe",
    date: "restaurant",
    quick_bite: "fast_food",
    budget: "restaurant",
  };

  // -----------------------------
  // Distance calculation (km)
  // -----------------------------
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const toRad = (v) => (v * Math.PI) / 180;
    const R = 6371;

    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) ** 2;

    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  };

  // -----------------------------
  // Geocode custom location
  // -----------------------------
  const geocodeLocation = async (placeName) => {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        placeName
      )}`
    );
    const data = await res.json();
    if (!data.length) throw new Error("Location not found");
    return { lat: +data[0].lat, lon: +data[0].lon };
  };

  // -----------------------------
  // Fetch nearby places (SAFE)
  // -----------------------------
  const fetchNearbyPlaces = async () => {
    setHasSearched(true);
    setLoading(true);
    setPlaces([]);

    if (!mood) {
      alert("Please select a mood");
      setLoading(false);
      return;
    }

    try {
      let lat, lon;

      if (locationInput.trim()) {
        ({ lat, lon } = await geocodeLocation(locationInput));
      } else {
        const pos = await new Promise((res, rej) =>
          navigator.geolocation.getCurrentPosition(res, rej)
        );
        lat = pos.coords.latitude;
        lon = pos.coords.longitude;
      }

      const query = `
        [out:json];
        node["amenity"="${moodToAmenity[mood]}"](around:1200,${lat},${lon});
        out;
      `;

      const res = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: query,
      });

      // 🔐 SAFE PARSING (IMPORTANT FIX)
      const text = await res.text();

      if (!text.startsWith("{")) {
        throw new Error(
          "Map service is busy. Please try again or change location."
        );
      }

      const data = JSON.parse(text);

      const enriched = data.elements
        .map((p) => ({
          ...p,
          distance: calculateDistance(lat, lon, p.lat, p.lon),
        }))
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 10);

      setPlaces(enriched);
    } catch (e) {
      alert(e.message || "Failed to fetch places");
    } finally {
      setLoading(false);
    }
  };

  // -----------------------------
  // Shared input/button style
  // -----------------------------
  const inputStyle = {
    width: "100%",
    height: "42px",
    padding: "0 12px",
    borderRadius: "6px",
    border: "1px solid #cbd5e1",
    marginTop: "12px",
    fontSize: "14px",
    lineHeight: "42px",
    boxSizing: "border-box",
    appearance: "none",
    WebkitAppearance: "none",
  };

  // -----------------------------
  // UI
  // -----------------------------
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #e0f2fe, #f8fafc)",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: "20px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "460px",
          margin: "0 auto",
          background: "#ffffff",
          padding: "28px",
          borderRadius: "14px",
          boxShadow: "0 10px 25px rgba(0,0,0,0.1)",
        }}
      >
        <h1
          style={{
            textAlign: "center",
            marginBottom: "6px",
            color: "#0f172a",
          }}
        >
          Smart Nearby Places
        </h1>

        <p
          style={{
            textAlign: "center",
            color: "#334155",
            fontSize: "14px",
          }}
        >
          Find places based on mood and location
        </p>

        <input
          type="text"
          placeholder="Enter location (optional)"
          value={locationInput}
          onChange={(e) => setLocationInput(e.target.value)}
          style={inputStyle}
        />

        <select
          value={mood}
          onChange={(e) => setMood(e.target.value)}
          style={inputStyle}
        >
          <option value="">Select Mood</option>
          <option value="work">Work</option>
          <option value="date">Date</option>
          <option value="quick_bite">Quick Bite</option>
          <option value="budget">Budget</option>
        </select>

        <button
          onClick={fetchNearbyPlaces}
          style={{
            ...inputStyle,
            background: "#2563eb",
            color: "#ffffff",
            border: "none",
            cursor: "pointer",
            marginTop: "16px",
            fontWeight: "500",
            padding: "0",
          }}
        >
          Find Places
        </button>

        <hr style={{ margin: "18px 0", borderColor: "#e2e8f0" }} />

        {loading && (
          <p
            style={{
              textAlign: "center",
              color: "#475569",
              fontSize: "14px",
            }}
          >
            Finding places...
          </p>
        )}

        {hasSearched && !loading && places.length === 0 && (
          <p
            style={{
              textAlign: "center",
              color: "#64748b",
              fontSize: "14px",
            }}
          >
            No well-mapped places found.
            <br />
            Try a busier location.
          </p>
        )}

        <div style={{ display: "grid", gap: "10px" }}>
          {places.map((p) => (
            <div
              key={p.id}
              style={{
                padding: "12px",
                borderRadius: "8px",
                background: "#f1f5f9",
                color: "#0f172a",
              }}
            >
              <strong>{p.tags?.name || "Unnamed place"}</strong>
              <div style={{ fontSize: "13px", color: "#334155" }}>
                {p.tags?.amenity} • {p.distance.toFixed(2)} km
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default App;
