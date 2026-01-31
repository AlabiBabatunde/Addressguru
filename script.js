let map;
let markersLayer;
let routeLayer;

let myLocation = null;      // { lat, lon }
let selectedPlace = null;   // { lat, lon, display_name }

const ui = {
  form: null,
  query: null,
  results: null,
  status: null,
  btnUseMyLocation: null,
  btnClearRoute: null,
  routeInfo: null,
  routeSteps: null,
  langSelect: null,
};

const i18n = {
  en: {
    title: "Address Search",
    subtitle: "Search any address or zip code worldwide",
    results: "Results",
    directions: "Directions",
    hint: "Tip: search, select a result, then “Get Directions”.",
    searchPlaceholder: "Enter address or zip code…",
    search: "Search",
    useMyLocation: "Use My Location",
    clear: "Clear",
    noRoute: "No route yet.",
    findMeError: "Could not get your location.",
    searching: "Searching…",
    noResults: "No results found.",
    showOnMap: "Show on Map",
    getDirections: "Get Directions",
    openInOSM: "Open in OSM",
    selectFirst: "Select a place and enable your location to get directions.",
  },
  fr: {
    title: "Recherche d’adresse",
    subtitle: "Recherchez une adresse ou un code postal dans le monde",
    results: "Résultats",
    directions: "Itinéraire",
    hint: "Astuce : recherchez, sélectionnez un résultat, puis “Itinéraire”.",
    searchPlaceholder: "Saisir une adresse ou un code postal…",
    search: "Rechercher",
    useMyLocation: "Utiliser ma position",
    clear: "Effacer",
    noRoute: "Aucun itinéraire.",
    findMeError: "Impossible d’obtenir votre position.",
    searching: "Recherche…",
    noResults: "Aucun résultat.",
    showOnMap: "Voir sur la carte",
    getDirections: "Itinéraire",
    openInOSM: "Ouvrir dans OSM",
    selectFirst: "Sélectionnez un lieu et activez votre position pour l’itinéraire.",
  },
  es: {
    title: "Búsqueda de direcciones",
    subtitle: "Busca direcciones o códigos postales en todo el mundo",
    results: "Resultados",
    directions: "Ruta",
    hint: "Tip: busca, selecciona un resultado y luego “Obtener ruta”.",
    searchPlaceholder: "Ingresa dirección o código postal…",
    search: "Buscar",
    useMyLocation: "Usar mi ubicación",
    clear: "Limpiar",
    noRoute: "Aún no hay ruta.",
    findMeError: "No se pudo obtener tu ubicación.",
    searching: "Buscando…",
    noResults: "No se encontraron resultados.",
    showOnMap: "Ver en el mapa",
    getDirections: "Obtener ruta",
    openInOSM: "Abrir en OSM",
    selectFirst: "Selecciona un lugar y habilita tu ubicación para rutas.",
  }
};

function t(key) {
  const lang = ui.langSelect?.value || "en";
  return (i18n[lang] && i18n[lang][key]) ? i18n[lang][key] : i18n.en[key];
}

function setStatus(msg) {
  ui.status.textContent = msg || "";
}

function formatDistance(m) {
  if (m == null) return "";
  if (m >= 1000) return `${(m/1000).toFixed(1)} km`;
  return `${Math.round(m)} m`;
}

function formatDuration(s) {
  if (s == null) return "";
  const mins = Math.round(s / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h} h ${m} min`;
}

function initMap() {
  map = L.map("map", { zoomControl: true }).setView([7.9465, -1.0232], 6); // default Ghana-ish

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "© OpenStreetMap contributors"
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);
  routeLayer = L.geoJSON(null, { weight: 5 }).addTo(map);
}

function clearMarkers() {
  markersLayer.clearLayers();
}

function clearRoute() {
  routeLayer.clearLayers();
  ui.routeInfo.textContent = t("noRoute");
  ui.routeSteps.innerHTML = "";
}

function addMarker(lat, lon, label, openPopup = false) {
  const marker = L.marker([lat, lon]).addTo(markersLayer);
  marker.bindPopup(label || "");
  if (openPopup) marker.openPopup();
  return marker;
}

async function searchPlaces(query) {
  setStatus(t("searching"));
  clearRoute();

  const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
  const data = await res.json();

  if (!res.ok) {
    setStatus(data.error || "Error");
    return [];
  }

  setStatus("");
  return data.results || [];
}

function renderResults(results) {
  ui.results.innerHTML = "";

  if (!results.length) {
    ui.results.innerHTML = `<div class="resultItem"><div class="title">${t("noResults")}</div></div>`;
    return;
  }

  results.forEach((r) => {
    const el = document.createElement("div");
    el.className = "resultItem";

    const typeLabel = `${r.class || ""}${r.type ? ":" + r.type : ""}`.trim();

    el.innerHTML = `
      <div class="title">${escapeHtml(r.display_name || "")}</div>
      <div class="sub">
        <span class="pill">${escapeHtml(typeLabel || "place")}</span>
        <span>${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}</span>
      </div>
      <div class="actions">
        <button class="primary btnShow">${t("showOnMap")}</button>
        <button class="btnDirections">${t("getDirections")}</button>
        <button class="btnOSM">${t("openInOSM")}</button>
      </div>
    `;

    el.querySelector(".btnShow").addEventListener("click", () => {
      selectedPlace = r;
      clearMarkers();
      addMarker(r.lat, r.lon, r.display_name, true);
      map.setView([r.lat, r.lon], 14);
      setStatus("");
    });

    el.querySelector(".btnDirections").addEventListener("click", async () => {
      selectedPlace = r;
      if (!myLocation) {
        setStatus(t("selectFirst"));
        return;
      }
      await getDirections(myLocation, { lat: r.lat, lon: r.lon }, r.display_name);
    });

    el.querySelector(".btnOSM").addEventListener("click", () => {
      const url = `https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lon}#map=16/${r.lat}/${r.lon}`;
      window.open(url, "_blank", "noopener,noreferrer");
    });

    ui.results.appendChild(el);
  });
}

async function getDirections(from, to, label) {
  setStatus(t("searching"));
  clearRoute();
  clearMarkers();

  // Mark start & end
  addMarker(from.lat, from.lon, "You are here", true);
  addMarker(to.lat, to.lon, label || "Destination", false);

  const res = await fetch(`/api/route?fromLat=${from.lat}&fromLon=${from.lon}&toLat=${to.lat}&toLon=${to.lon}`);
  const data = await res.json();

  if (!res.ok) {
    setStatus(data.error || "Routing error");
    return;
  }

  setStatus("");

  // Draw route
  routeLayer.addData({
    type: "Feature",
    geometry: data.geometry,
    properties: {}
  });

  // Fit bounds
  const bounds = routeLayer.getBounds();
  if (bounds.isValid()) map.fitBounds(bounds.pad(0.2));

  ui.routeInfo.textContent = `${formatDistance(data.distance_m)} • ${formatDuration(data.duration_s)}`;

  // Steps (best-effort)
  ui.routeSteps.innerHTML = "";
  const steps = data.legs?.[0]?.steps || [];
  for (const s of steps) {
    const li = document.createElement("li");
    const name = s.name ? ` (${s.name})` : "";
    li.textContent = `${s.maneuver?.instruction || "Continue"}${name}`;
    ui.routeSteps.appendChild(li);
  }
}

function requestMyLocation() {
  if (!navigator.geolocation) {
    setStatus(t("findMeError"));
    return;
  }

  setStatus(t("searching"));
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      myLocation = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      setStatus("");
      // Center map on user
      clearMarkers();
      addMarker(myLocation.lat, myLocation.lon, "You are here", true);
      map.setView([myLocation.lat, myLocation.lon], 14);
    },
    () => setStatus(t("findMeError")),
    { enableHighAccuracy: true, timeout: 12000 }
  );
}

function applyLanguage() {
  document.getElementById("t_title").textContent = t("title");
  document.getElementById("t_subtitle").textContent = t("subtitle");
  document.getElementById("t_results").textContent = t("results");
  document.getElementById("t_directions").textContent = t("directions");
  document.getElementById("t_hint").textContent = t("hint");

  ui.query.placeholder = t("searchPlaceholder");
  document.getElementById("btnSearch").textContent = t("search");
  ui.btnUseMyLocation.textContent = t("useMyLocation");
  ui.btnClearRoute.textContent = t("clear");

  if (!routeLayer || routeLayer.getLayers().length === 0) {
    ui.routeInfo.textContent = t("noRoute");
  }
}

function escapeHtml(s) {
  return (s || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[c]));
}

window.addEventListener("DOMContentLoaded", () => {
  ui.form = document.getElementById("searchForm");
  ui.query = document.getElementById("query");
  ui.results = document.getElementById("results");
  ui.status = document.getElementById("status");
  ui.btnUseMyLocation = document.getElementById("btnUseMyLocation");
  ui.btnClearRoute = document.getElementById("btnClearRoute");
  ui.routeInfo = document.getElementById("routeInfo");
  ui.routeSteps = document.getElementById("routeSteps");
  ui.langSelect = document.getElementById("langSelect");

  initMap();
  applyLanguage();

  ui.form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const q = ui.query.value.trim();
    if (!q) return;

    const results = await searchPlaces(q);
    renderResults(results);

    // Add markers for all results & fit bounds
    clearMarkers();
    results.forEach((r, idx) => addMarker(r.lat, r.lon, r.display_name, idx === 0));
    if (results.length > 0) {
      const groupBounds = markersLayer.getBounds();
      if (groupBounds.isValid()) map.fitBounds(groupBounds.pad(0.2));
    }
  });

  ui.btnUseMyLocation.addEventListener("click", requestMyLocation);

  ui.btnClearRoute.addEventListener("click", () => {
    clearRoute();
    setStatus("");
  });

  ui.langSelect.addEventListener("change", () => {
    applyLanguage();
    // re-render results to update button text if results exist
    // (simple approach: trigger a fake redraw)
    const existing = ui.results.querySelectorAll(".resultItem").length;
    if (existing) {
      // no stored dataset; leave as-is or you can re-search.
    }
  });
});
