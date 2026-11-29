import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import {
  ArrowLeft,
  Navigation,
  MapPin,
  Route,
  RefreshCw,
  Compass,
  Clock,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RotateCcw,
  RotateCw,
  ArrowUp,
  Plus,
  Minus
} from 'lucide-react';
import { IndonesianCity } from '../types/islamic';
import { INDONESIAN_CITIES } from '../data/cities';

export type WorshipPlaceFilter = 'masjid' | 'mushola' | 'semua';

export interface NearbyWorshipPlace {
  id: string;
  name: string;
  category: 'masjid' | 'mushola';
  address: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  facilities: string[];
}

interface NearbyMosqueMapModalProps {
  isOpen: boolean;
  initialFilter?: WorshipPlaceFilter;
  selectedCity: IndonesianCity;
  onSelectCity?: (city: IndonesianCity) => void;
  onUpdateUserCoords?: (lat: number, lng: number) => void;
  onClose: () => void;
  asPage?: boolean;
}

const GPS_TIMEOUT_MS = 10000;
const GPS_MAXIMUM_AGE_MS = 60000;
const GPS_WATCHDOG_BUFFER_MS = 1500;

interface GpsErrorState {
  kind: 'denied' | 'timeout' | 'unavailable' | 'unsupported';
  title: string;
  message: string;
}

function getCurrentPositionSafe(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject({ code: 0, message: 'Geolocation tidak didukung' });
      return;
    }

    let settled = false;
    const watchdogMs = (options.timeout ?? GPS_TIMEOUT_MS) + GPS_WATCHDOG_BUFFER_MS;
    const watchdogTimer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject({ code: 3, message: 'Batas waktu deteksi lokasi habis' });
    }, watchdogMs);

    try {
      navigator.geolocation.getCurrentPosition(
        pos => {
          if (settled) return;
          settled = true;
          window.clearTimeout(watchdogTimer);
          resolve(pos);
        },
        err => {
          if (settled) return;
          settled = true;
          window.clearTimeout(watchdogTimer);
          reject(err);
        },
        options
      );
    } catch (err) {
      if (settled) return;
      settled = true;
      window.clearTimeout(watchdogTimer);
      reject(err);
    }
  });
}

const EMERGENCY_FALLBACK_COORDS = {
  lat: -6.7320,
  lng: 108.5523
};

const OVERPASS_GET_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

const SEARCH_RADIUS_STEPS = [300, 1000, 3000] as const;

const NON_MUSLIM_NAME_REGEX =
  /\b(gereja|church|kapel|chapel|katedral|cathedral|paroki|gki|gpib|hkbp|gbi|gkj|gkp|gpd[i]?|advent|pentakosta|katolik|kristen|pura|vihara|wihara|klenteng|kelenteng|temple|pagoda|synagogue|sinagoga|biara|seminari)\b/i;

export function calculateHaversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Menghitung sudut bearing kompas (0° - 360°) dari titik awal (lat1, lng1) menuju titik tujuan (lat2, lng2)
 * agar peta dapat diputar Heading-Up (garis rute menghadap lurus ke atas layar).
 */
export function calculateBearingDegrees(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const deltaLambda = toRad(lng2 - lng1);

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);

  const theta = Math.atan2(y, x);
  return Math.round((toDeg(theta) + 360) % 360);
}

function normalizeBearing360(deg: number): number {
  const normalized = Math.round(((deg % 360) + 360) % 360);
  return normalized === 360 ? 0 : normalized;
}

function formatDistanceLabel(meters: number): string {
  const rounded = Math.max(0, Math.round(meters));
  if (rounded < 1000) {
    return `${rounded} m`;
  }
  return `${(rounded / 1000).toFixed(2)} km`;
}

function formatRadiusLabel(meters: number): string {
  if (meters < 1000) {
    return `${meters} meter`;
  }
  return `${meters.toLocaleString('id-ID')} meter`;
}

function isNonMuslimWorshipPlace(tags: Record<string, string> = {}, rawName: string = ''): boolean {
  const religion = (tags.religion || '').trim().toLowerCase();
  if (religion) {
    return religion !== 'muslim' && religion !== 'islam';
  }

  const building = (tags.building || '').trim().toLowerCase();
  if (building === 'mosque') {
    return false;
  }
  if (
    building === 'church' ||
    building === 'cathedral' ||
    building === 'chapel' ||
    building === 'temple' ||
    building === 'synagogue' ||
    building === 'shrine'
  ) {
    return true;
  }

  const nameOnly = [
    rawName,
    tags.name,
    tags['name:id'],
    tags.official_name,
    tags.alt_name,
    tags.denomination
  ]
    .filter(Boolean)
    .join(' ');

  return NON_MUSLIM_NAME_REGEX.test(nameOnly);
}

function classifyWorshipCategory(tags: Record<string, string> = {}, rawName: string = ''): 'masjid' | 'mushola' {
  const combined = [
    rawName,
    tags.name,
    tags['name:id'],
    tags.official_name,
    tags.alt_name,
    tags.short_name,
    tags.loc_name,
    tags.designation,
    tags.building,
    tags.description,
    tags['place_of_worship:type'],
    tags.sub_category
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (
    combined.includes('mushola') ||
    combined.includes('musholla') ||
    combined.includes('musala') ||
    combined.includes('musalla') ||
    combined.includes('mushala') ||
    combined.includes('langgar') ||
    combined.includes('surau') ||
    combined.includes('tajug') ||
    combined.includes('tajuk') ||
    combined.includes('meunasah') ||
    combined.includes('prayer_room') ||
    combined.includes('prayer room') ||
    combined.includes('ruang sholat') ||
    combined.includes('ruang salat')
  ) {
    return 'mushola';
  }

  if (
    combined.includes('masjid') ||
    combined.includes('mesjid') ||
    combined.includes('mosque') ||
    combined.includes('jami')
  ) {
    return 'masjid';
  }

  if (!rawName.trim() && !tags.name && !tags['name:id']) {
    return 'mushola';
  }

  return 'masjid';
}

function buildAddressFromOsmTags(tags: Record<string, string> = {}, lat: number, lng: number): string {
  const parts = [
    tags['addr:street'],
    tags['addr:housenumber'],
    tags['addr:suburb'] || tags['addr:village'] || tags['addr:neighbourhood'],
    tags['addr:district'] || tags['addr:city'] || tags['addr:municipality']
  ].filter(Boolean);

  if (parts.length > 0) {
    return parts.join(', ');
  }

  if (tags['addr:full']) {
    return tags['addr:full'];
  }

  return `Koordinat ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

function buildFacilitiesFromOsmTags(
  tags: Record<string, string> = {},
  category: 'masjid' | 'mushola'
): string[] {
  const list: string[] = [];
  if (category === 'masjid') {
    list.push('Salat Berjamaah', 'Salat Jumat');
  } else {
    list.push('Salat 5 Waktu', 'Mushola / Surau Lingkungan');
  }

  if (tags.wheelchair === 'yes') {
    list.push('Ramah Kursi Roda');
  }
  if (tags.air_conditioning === 'yes') {
    list.push('Ber-AC');
  }
  if (tags.toilets === 'yes' || tags['toilets:wheelchair'] === 'yes') {
    list.push('Toilet & Wudhu');
  } else {
    list.push('Tempat Wudhu');
  }

  return list;
}

// Simple HTTP GET without custom headers to prevent CORS preflight blocking
async function queryOverpassGetEndpoint(
  endpointUrl: string,
  query: string,
  timeoutMs: number = 7500
): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `${endpointUrl}?data=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

function parseOverpassElements(
  elements: any[],
  centerLat: number,
  centerLng: number
): NearbyWorshipPlace[] {
  const byCoordKey = new Map<string, { place: NearbyWorshipPlace; hasExplicitName: boolean }>();

  elements.forEach((el, idx) => {
    const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
    const lng = typeof el.lon === 'number' ? el.lon : el.center?.lon;
    if (typeof lat !== 'number' || typeof lng !== 'number') return;

    const tags: Record<string, string> = el.tags || {};
    const rawTitle: string =
      tags.name ||
      tags['name:id'] ||
      tags.official_name ||
      tags.alt_name ||
      tags.short_name ||
      tags.loc_name ||
      tags.description ||
      '';

    if (isNonMuslimWorshipPlace(tags, rawTitle)) {
      return;
    }

    const coordKey = `${lat.toFixed(4)}:${lng.toFixed(4)}`;
    const hasExplicitName = Boolean(rawTitle.trim());
    const existing = byCoordKey.get(coordKey);
    if (existing && (existing.hasExplicitName || !hasExplicitName)) {
      return;
    }

    const category = classifyWorshipCategory(tags, rawTitle);
    const displayName =
      rawTitle.trim() ||
      (category === 'mushola'
        ? `Mushola / Langgar Sekitar (${lat.toFixed(4)}, ${lng.toFixed(4)})`
        : `Masjid / Tempat Ibadah (${lat.toFixed(4)}, ${lng.toFixed(4)})`);

    const address = buildAddressFromOsmTags(tags, lat, lng);
    const distanceMeters = calculateHaversineMeters(centerLat, centerLng, lat, lng);
    const facilities = buildFacilitiesFromOsmTags(tags, category);

    byCoordKey.set(coordKey, {
      hasExplicitName,
      place: {
        id: `osm-${el.type || 'node'}-${el.id || idx}`,
        name: displayName,
        category,
        address,
        lat,
        lng,
        distanceMeters,
        facilities
      }
    });
  });

  const parsed = Array.from(byCoordKey.values()).map(entry => entry.place);
  parsed.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return parsed;
}

// Fallback Geocoding: Mencari Masjid, Mushola, Musholla, Langgar, Surau & tempat ibadah via Nominatim sesuai radius bertahap
async function queryNominatimFallbackGeocoding(
  centerLat: number,
  centerLng: number,
  radiusMeters: number,
  timeoutMs: number = 7000
): Promise<NearbyWorshipPlace[]> {
  const buildViewboxParam = (deltaKm: number, bounded: boolean) => {
    const dLat = deltaKm / 111.0;
    const cosLat = Math.max(0.2, Math.cos((centerLat * Math.PI) / 180));
    const dLng = dLat / cosLat;
    const left = (centerLng - dLng).toFixed(6);
    const top = (centerLat + dLat).toFixed(6);
    const right = (centerLng + dLng).toFixed(6);
    const bottom = (centerLat - dLat).toFixed(6);
    return `viewbox=${left},${top},${right},${bottom}${bounded ? '&bounded=1' : ''}`;
  };

  const fetchNominatimUrl = async (url: string): Promise<any[]> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'GET',
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  };

  const radiusKm = Math.max(0.35, radiusMeters / 1000);
  const viewboxBounded = buildViewboxParam(radiusKm, true);

  const searchTerms = ['mushola', 'musholla', 'langgar', 'surau', 'masjid', 'place of worship'];
  const candidateUrls = searchTerms.map(
    term =>
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        term
      )}&limit=25&${viewboxBounded}`
  );

  const settled = await Promise.allSettled(candidateUrls.map(u => fetchNominatimUrl(u)));
  let rawItems: any[] = [];
  let anySucceeded = false;

  settled.forEach(result => {
    if (result.status === 'fulfilled') {
      anySucceeded = true;
      rawItems = rawItems.concat(result.value);
    }
  });

  if (!anySucceeded && rawItems.length === 0) {
    throw new Error('Nominatim fallback unreachable');
  }

  const seenCoords = new Set<string>();
  const parsed: NearbyWorshipPlace[] = [];

  rawItems.forEach((item, idx) => {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const distanceMeters = calculateHaversineMeters(centerLat, centerLng, lat, lng);
    if (distanceMeters > radiusMeters) return;

    const coordKey = `${lat.toFixed(4)}:${lng.toFixed(4)}`;
    if (seenCoords.has(coordKey)) return;

    const displayNameFull: string = String(item.display_name || '');
    const parts = displayNameFull
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    const rawName = String(item.name || parts[0] || 'Tempat Ibadah Sekitar');
    if (isNonMuslimWorshipPlace({}, rawName)) {
      return;
    }

    seenCoords.add(coordKey);
    const category = classifyWorshipCategory({}, `${rawName} ${displayNameFull}`);
    const address =
      parts.slice(1, 4).join(', ') || `Koordinat ${lat.toFixed(5)}, ${lng.toFixed(5)}`;

    parsed.push({
      id: `nominatim-${item.place_id || idx}`,
      name: rawName,
      category,
      address,
      lat,
      lng,
      distanceMeters,
      facilities:
        category === 'masjid'
          ? ['Salat Berjamaah', 'Salat Jumat', 'Tempat Wudhu']
          : ['Salat 5 Waktu', 'Mushola / Surau Lingkungan', 'Tempat Wudhu']
    });
  });

  parsed.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return parsed;
}

function buildOverpassMuslimWorshipQuery(
  centerLat: number,
  centerLng: number,
  radiusMeters: number
): string {
  // Ambil seluruh objek amenity=place_of_worship + religion=muslim (termasuk Mushola, Musholla, Langgar, Surau, Masjid)
  // tanpa memfilter kata kunci hanya "Masjid", serta tangkap entitas place_of_worship tanpa tag religion & building=mosque.
  return `[out:json][timeout:8];(node["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusMeters},${centerLat},${centerLng});way["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusMeters},${centerLat},${centerLng});relation["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusMeters},${centerLat},${centerLng});node["amenity"="place_of_worship"][!"religion"](around:${radiusMeters},${centerLat},${centerLng});way["amenity"="place_of_worship"][!"religion"](around:${radiusMeters},${centerLat},${centerLng});relation["amenity"="place_of_worship"][!"religion"](around:${radiusMeters},${centerLat},${centerLng});node["building"="mosque"](around:${radiusMeters},${centerLat},${centerLng});way["building"="mosque"](around:${radiusMeters},${centerLat},${centerLng});relation["building"="mosque"](around:${radiusMeters},${centerLat},${centerLng}););out center 100;`;
}

async function fetchRealOverpassWorshipPlaces(
  centerLat: number,
  centerLng: number,
  options?: {
    startRadiusMeters?: number;
    onRadiusStep?: (radiusMeters: number) => void;
  }
): Promise<{ places: NearbyWorshipPlace[]; radiusUsed: number; error: string | null }> {
  const startRadius = options?.startRadiusMeters ?? SEARCH_RADIUS_STEPS[0];
  const radiusSequence = SEARCH_RADIUS_STEPS.filter(r => r >= startRadius);
  const stepsToTry = radiusSequence.length > 0 ? radiusSequence : [...SEARCH_RADIUS_STEPS];

  let overpassReachable = false;
  let lastRadiusTried = stepsToTry[stepsToTry.length - 1];

  for (const radiusMeters of stepsToTry) {
    lastRadiusTried = radiusMeters;
    options?.onRadiusStep?.(radiusMeters);
    const query = buildOverpassMuslimWorshipQuery(centerLat, centerLng, radiusMeters);

    let stepSucceeded = false;
    for (const endpoint of OVERPASS_GET_ENDPOINTS) {
      try {
        const json = await queryOverpassGetEndpoint(endpoint, query, 7500);
        if (json && Array.isArray(json.elements)) {
          overpassReachable = true;
          stepSucceeded = true;
          const places = parseOverpassElements(json.elements, centerLat, centerLng);
          if (places.length > 0) {
            return { places, radiusUsed: radiusMeters, error: null };
          }
          break;
        }
      } catch {
        // Lanjut ke mirror Overpass berikutnya
      }
    }

    // Jika seluruh mirror Overpass tidak merespons pada tahap ini, langsung beralih ke Nominatim
    if (!stepSucceeded) {
      break;
    }
  }

  // Fallback Nominatim dengan pencarian radius bertahap yang sama (300m -> 1000m -> 3000m)
  let nominatimReachable = false;
  for (const radiusMeters of stepsToTry) {
    lastRadiusTried = radiusMeters;
    options?.onRadiusStep?.(radiusMeters);
    try {
      const nominatimPlaces = await queryNominatimFallbackGeocoding(
        centerLat,
        centerLng,
        radiusMeters,
        7000
      );
      nominatimReachable = true;
      if (nominatimPlaces.length > 0) {
        return {
          places: nominatimPlaces,
          radiusUsed: radiusMeters,
          error: null
        };
      }
    } catch {
      break;
    }
  }

  if (overpassReachable || nominatimReachable) {
    return {
      places: [],
      radiusUsed: lastRadiusTried,
      error: null
    };
  }

  return {
    places: [],
    radiusUsed: lastRadiusTried,
    error:
      'Layanan direktori peta OpenStreetMap sedang sibuk atau dibatasi oleh jaringan perangkat Anda. Anda tetap dapat melihat seluruh masjid dan mushola terdekat secara langsung melalui Google Maps.'
  };
}

export const NearbyMosqueMapModal: React.FC<NearbyMosqueMapModalProps> = ({
  isOpen,
  initialFilter = 'semua',
  selectedCity,
  onSelectCity,
  onUpdateUserCoords,
  onClose,
  asPage = false
}) => {
  const [activeFilter, setActiveFilter] = useState<WorshipPlaceFilter>(initialFilter);
  const [activeCity, setActiveCity] = useState<IndonesianCity>(selectedCity);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number }>(() => ({
    lat: selectedCity.latitude || EMERGENCY_FALLBACK_COORDS.lat,
    lng: selectedCity.longitude || EMERGENCY_FALLBACK_COORDS.lng
  }));
  const [coordsSource, setCoordsSource] = useState<'gps' | 'network' | 'manual' | 'fallback'>('gps');
  const [isDetectingGps, setIsDetectingGps] = useState<boolean>(false);
  const [gpsDetectStageLabel, setGpsDetectStageLabel] = useState<string>(
    'Mendeteksi Titik GPS Perangkat...'
  );
  const [gpsStatusNote, setGpsStatusNote] = useState<string | null>(null);
  const [gpsErrorState, setGpsErrorState] = useState<GpsErrorState | null>(null);

  const [places, setPlaces] = useState<NearbyWorshipPlace[]>([]);
  const [searchRadiusMeters, setSearchRadiusMeters] = useState<number>(SEARCH_RADIUS_STEPS[0]);
  const [searchStageLabel, setSearchStageLabel] = useState<string>('Mencari dalam radius 300 m...');
  const [isLoadingPlaces, setIsLoadingPlaces] = useState<boolean>(false);
  const [overpassError, setOverpassError] = useState<string | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<NearbyWorshipPlace | null>(null);
  const [activeRoutePlace, setActiveRoutePlace] = useState<NearbyWorshipPlace | null>(null);
  const [isRouting, setIsRouting] = useState<boolean>(false);

  // State Rotasi Peta 360 Derajat (Map Bearing / Heading-Up)
  const [mapBearing, setMapBearing] = useState<number>(0);
  const [orientationMode, setOrientationMode] = useState<'north-up' | 'heading-up' | 'free'>('north-up');
  const [isTouchRotating, setIsTouchRotating] = useState<boolean>(false);

  const mapViewportRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const mapBearingRef = useRef<number>(0);
  const onUpdateUserCoordsRef = useRef(onUpdateUserCoords);
  const onSelectCityRef = useRef(onSelectCity);
  const selectedCityRef = useRef(selectedCity);
  const gpsAttemptIdRef = useRef<number>(0);
  const searchAttemptIdRef = useRef<number>(0);
  const routeAttemptIdRef = useRef<number>(0);

  useEffect(() => {
    mapBearingRef.current = mapBearing;
  }, [mapBearing]);

  useEffect(() => {
    onUpdateUserCoordsRef.current = onUpdateUserCoords;
  }, [onUpdateUserCoords]);

  useEffect(() => {
    onSelectCityRef.current = onSelectCity;
  }, [onSelectCity]);

  useEffect(() => {
    selectedCityRef.current = selectedCity;
    setActiveCity(selectedCity);
  }, [selectedCity]);

  useEffect(() => {
    if (isOpen) {
      setActiveFilter(initialFilter);
      setActiveRoutePlace(null);
      setGpsStatusNote(null);
      setGpsErrorState(null);
      setSearchRadiusMeters(SEARCH_RADIUS_STEPS[0]);
      setMapBearing(0);
      mapBearingRef.current = 0;
      setOrientationMode('north-up');
    } else {
      gpsAttemptIdRef.current += 1;
      searchAttemptIdRef.current += 1;
      routeAttemptIdRef.current += 1;
      setIsDetectingGps(false);
    }
  }, [isOpen, initialFilter]);

  const drawRouteOnMap = useCallback(
    async (
      place: NearbyWorshipPlace,
      origin: { lat: number; lng: number },
      options?: { orientHeadingUp?: boolean }
    ) => {
      const routeAttemptId = ++routeAttemptIdRef.current;
      const updatedPlace: NearbyWorshipPlace = {
        ...place,
        distanceMeters: calculateHaversineMeters(origin.lat, origin.lng, place.lat, place.lng)
      };

      setSelectedPlace(updatedPlace);
      setActiveRoutePlace(updatedPlace);

      const map = mapInstanceRef.current;
      const routeLayer = routeLayerRef.current;
      if (!map || !routeLayer) return;

      routeLayer.clearLayers();
      setIsRouting(true);

      let routeLatLngs: [number, number][] = [
        [origin.lat, origin.lng],
        [updatedPlace.lat, updatedPlace.lng]
      ];

      try {
        const osrmUrl = `https://router.project-osrm.org/route/v1/foot/${origin.lng},${origin.lat};${updatedPlace.lng},${updatedPlace.lat}?overview=full&geometries=geojson`;
        const res = await fetch(osrmUrl);
        if (res.ok) {
          const data = await res.json();
          const coords = data?.routes?.[0]?.geometry?.coordinates;
          if (Array.isArray(coords) && coords.length > 1) {
            routeLatLngs = coords.map((c: [number, number]) => [c[1], c[0]]);
          }
        }
      } catch {
        routeLatLngs = [
          [origin.lat, origin.lng],
          [updatedPlace.lat, updatedPlace.lng]
        ];
      } finally {
        if (routeAttemptIdRef.current === routeAttemptId) {
          setIsRouting(false);
        }
      }

      if (routeAttemptIdRef.current !== routeAttemptId) return;
      if (!mapInstanceRef.current || !routeLayerRef.current) return;

      routeLayerRef.current.clearLayers();

      // Outer dark casing line
      L.polyline(routeLatLngs, {
        color: '#061A14',
        weight: 8.5,
        opacity: 0.82
      }).addTo(routeLayerRef.current);

      // Inner Soft Gold route polyline
      const polyline = L.polyline(routeLatLngs, {
        color: '#D4AF37',
        weight: 4.8,
        opacity: 1
      }).addTo(routeLayerRef.current);

      if (options?.orientHeadingUp) {
        const bearingToDestination = calculateBearingDegrees(
          origin.lat,
          origin.lng,
          updatedPlace.lat,
          updatedPlace.lng
        );

        setOrientationMode('heading-up');
        setMapBearing(bearingToDestination);
        mapBearingRef.current = bearingToDestination;
      }

      mapInstanceRef.current.invalidateSize();
      mapInstanceRef.current.fitBounds(polyline.getBounds(), {
        padding: [70, 70],
        maxZoom: 19
      });
    },
    []
  );

  const loadPlacesAroundCoordinates = useCallback(
    async (
      lat: number,
      lng: number,
      source: 'gps' | 'network' | 'manual' | 'fallback',
      preferredFilter: WorshipPlaceFilter,
      startRadiusMeters: number = SEARCH_RADIUS_STEPS[0]
    ) => {
      const searchAttemptId = ++searchAttemptIdRef.current;
      routeAttemptIdRef.current += 1;

      setUserCoords({ lat, lng });
      setCoordsSource(source);
      setActiveRoutePlace(null);
      setOverpassError(null);
      setSearchRadiusMeters(startRadiusMeters);
      setSearchStageLabel(
        startRadiusMeters === SEARCH_RADIUS_STEPS[0]
          ? 'Mencari dalam radius 300 m...'
          : `Memperluas radius ke ${startRadiusMeters.toLocaleString('id-ID')} m...`
      );
      setIsLoadingPlaces(true);

      if (routeLayerRef.current) {
        routeLayerRef.current.clearLayers();
      }

      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
        const initialZoom = startRadiusMeters <= 300 ? 17 : startRadiusMeters <= 1000 ? 16 : 15;
        mapInstanceRef.current.setView([lat, lng], initialZoom, { animate: true });
      }

      const res = await fetchRealOverpassWorshipPlaces(lat, lng, {
        startRadiusMeters,
        onRadiusStep: stepRadius => {
          if (searchAttemptIdRef.current !== searchAttemptId) return;
          setSearchRadiusMeters(stepRadius);
          setSearchStageLabel(
            stepRadius === SEARCH_RADIUS_STEPS[0]
              ? 'Mencari dalam radius 300 m...'
              : `Memperluas radius ke ${stepRadius.toLocaleString('id-ID')} m...`
          );
        }
      });

      if (searchAttemptIdRef.current !== searchAttemptId) return;
      setIsLoadingPlaces(false);

      const sorted = res.places
        .map(p => ({
          ...p,
          distanceMeters: calculateHaversineMeters(lat, lng, p.lat, p.lng)
        }))
        .sort((a, b) => a.distanceMeters - b.distanceMeters);

      setPlaces(sorted);
      setSearchRadiusMeters(res.radiusUsed);
      setOverpassError(res.error);

      const matchingPreferred = sorted.filter(p =>
        preferredFilter === 'semua' ? true : p.category === preferredFilter
      );

      let nearestTarget: NearbyWorshipPlace | null = null;
      if (matchingPreferred.length === 0 && sorted.length > 0 && preferredFilter !== 'semua') {
        setActiveFilter('semua');
        nearestTarget = sorted[0];
      } else {
        nearestTarget = matchingPreferred[0] || sorted[0] || null;
      }

      if (nearestTarget) {
        // Otomatis pilih titik urutan pertama (paling dekat) sebagai target rute awal
        void drawRouteOnMap(nearestTarget, { lat, lng }, { orientHeadingUp: false });
      } else {
        setSelectedPlace(null);
        setActiveRoutePlace(null);
      }
    },
    [drawRouteOnMap]
  );

  const applyDetectedPosition = useCallback(
    (
      pos: GeolocationPosition,
      source: 'gps' | 'network',
      preferredFilter: WorshipPlaceFilter
    ) => {
      setIsDetectingGps(false);
      setGpsErrorState(null);
      setGpsStatusNote(
        source === 'network'
          ? 'Sinyal GPS satelit lemah; lokasi berhasil dideteksi melalui jaringan / Wi-Fi.'
          : null
      );

      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));

      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
        mapInstanceRef.current.setView([lat, lng], 17, { animate: true });
      }

      if (onUpdateUserCoordsRef.current) {
        onUpdateUserCoordsRef.current(lat, lng);
      }

      void loadPlacesAroundCoordinates(lat, lng, source, preferredFilter);
    },
    [loadPlacesAroundCoordinates]
  );

  const requestRealTimeGpsLocation = useCallback(
    async (preferredFilter: WorshipPlaceFilter) => {
      const attemptId = ++gpsAttemptIdRef.current;
      const cityForFallback = selectedCityRef.current;
      const fallbackLat = cityForFallback.latitude || EMERGENCY_FALLBACK_COORDS.lat;
      const fallbackLng = cityForFallback.longitude || EMERGENCY_FALLBACK_COORDS.lng;

      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setIsDetectingGps(false);
        setGpsStatusNote(null);
        setGpsErrorState({
          kind: 'unsupported',
          title: 'Layanan Lokasi Tidak Didukung',
          message:
            'Perangkat ini tidak mendukung deteksi lokasi otomatis. Silakan pilih kota secara manual untuk menampilkan masjid dan mushola terdekat.'
        });
        void loadPlacesAroundCoordinates(fallbackLat, fallbackLng, 'fallback', preferredFilter);
        return;
      }

      setIsDetectingGps(true);
      setGpsErrorState(null);
      setGpsStatusNote(null);
      setGpsDetectStageLabel('Mencari sinyal GPS presisi...');

      // Percobaan 1: GPS akurasi tinggi dengan timeout 10 detik & maximumAge 60 detik
      try {
        const highAccuracyPos = await getCurrentPositionSafe({
          enableHighAccuracy: true,
          timeout: GPS_TIMEOUT_MS,
          maximumAge: GPS_MAXIMUM_AGE_MS
        });
        if (gpsAttemptIdRef.current !== attemptId) return;
        applyDetectedPosition(highAccuracyPos, 'gps', preferredFilter);
        return;
      } catch (firstErr) {
        if (gpsAttemptIdRef.current !== attemptId) return;
        const firstCode =
          typeof (firstErr as { code?: number })?.code === 'number'
            ? (firstErr as { code: number }).code
            : 0;

        // Jika izin lokasi ditolak eksplisit oleh sistem Android (code 1), hentikan segera & tampilkan aksi jelas
        if (firstCode === 1) {
          setIsDetectingGps(false);
          setGpsStatusNote(null);
          setGpsErrorState({
            kind: 'denied',
            title: 'Izin Lokasi Ditolak oleh Sistem',
            message: `Akses lokasi belum diizinkan pada perangkat Android Anda. Aktifkan izin Lokasi untuk aplikasi SERANU di Pengaturan perangkat, ketuk "Coba Lagi", atau pilih kota secara manual di bawah (saat ini menampilkan area ${cityForFallback.name}).`
          });
          void loadPlacesAroundCoordinates(fallbackLat, fallbackLng, 'fallback', preferredFilter);
          return;
        }
      }

      // Percobaan 2 (Fallback Otomatis): enableHighAccuracy: false agar dapat koordinat dari jaringan / Wi-Fi
      setGpsDetectStageLabel('Mencoba lokasi via jaringan / Wi-Fi...');
      try {
        const networkPos = await getCurrentPositionSafe({
          enableHighAccuracy: false,
          timeout: GPS_TIMEOUT_MS,
          maximumAge: GPS_MAXIMUM_AGE_MS
        });
        if (gpsAttemptIdRef.current !== attemptId) return;
        applyDetectedPosition(networkPos, 'network', preferredFilter);
        return;
      } catch (secondErr) {
        if (gpsAttemptIdRef.current !== attemptId) return;
        setIsDetectingGps(false);
        setGpsStatusNote(null);

        const secondCode =
          typeof (secondErr as { code?: number })?.code === 'number'
            ? (secondErr as { code: number }).code
            : 0;

        if (secondCode === 1) {
          setGpsErrorState({
            kind: 'denied',
            title: 'Izin Lokasi Ditolak oleh Sistem',
            message: `Akses lokasi belum diizinkan pada perangkat Android Anda. Aktifkan izin Lokasi untuk aplikasi SERANU di Pengaturan perangkat, ketuk "Coba Lagi", atau pilih kota secara manual (saat ini menampilkan area ${cityForFallback.name}).`
          });
        } else if (secondCode === 3) {
          setGpsErrorState({
            kind: 'timeout',
            title: 'Deteksi Lokasi Melebihi Batas Waktu',
            message: `Sinyal GPS maupun lokasi jaringan/Wi-Fi tidak merespons dalam 10 detik. Pastikan layanan Lokasi (GPS) aktif, lalu ketuk "Coba Lagi" atau pilih kota secara manual (saat ini menampilkan area ${cityForFallback.name}).`
          });
        } else {
          setGpsErrorState({
            kind: 'unavailable',
            title: 'Lokasi Perangkat Belum Terjangkau',
            message: `Koordinat GPS dan jaringan belum dapat dibaca saat ini. Ketuk "Coba Lagi" atau pilih kota secara manual di bawah (saat ini menampilkan area ${cityForFallback.name}).`
          });
        }

        void loadPlacesAroundCoordinates(fallbackLat, fallbackLng, 'fallback', preferredFilter);
      }
    },
    [applyDetectedPosition, loadPlacesAroundCoordinates]
  );

  const handleSelectManualCity = useCallback(
    (cityId: string) => {
      const found = INDONESIAN_CITIES.find(c => c.id === cityId);
      if (!found) return;
      gpsAttemptIdRef.current += 1;
      setIsDetectingGps(false);
      setGpsErrorState(null);
      setActiveCity(found);
      selectedCityRef.current = found;
      if (onSelectCityRef.current) {
        onSelectCityRef.current(found);
      }
      setGpsStatusNote(
        `Menampilkan masjid & mushola di wilayah ${found.name}, ${found.province} (pilihan manual).`
      );
      void loadPlacesAroundCoordinates(found.latitude, found.longitude, 'manual', activeFilter);
    },
    [activeFilter, loadPlacesAroundCoordinates]
  );

  useEffect(() => {
    if (!isOpen) return;
    void requestRealTimeGpsLocation(initialFilter);
    return () => {
      gpsAttemptIdRef.current += 1;
    };
  }, [isOpen, initialFilter, requestRealTimeGpsLocation]);

  // Initialize Leaflet Map instance (100% worker-free) with Super Zoom (maxNativeZoom: 19, maxZoom: 22) and rotation-aware panning
  useEffect(() => {
    if (!isOpen || !mapContainerRef.current || !mapViewportRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    // Disable default unrotated dragging so our rotation-aware drag & 2-finger rotate handler pans accurately at any 0°-360° angle
    const map = L.map(mapContainerRef.current, {
      center: [userCoords.lat, userCoords.lng],
      zoom: 17,
      maxZoom: 22,
      minZoom: 3,
      zoomControl: false,
      dragging: false,
      touchZoom: false,
      scrollWheelZoom: true,
      doubleClickZoom: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxNativeZoom: 19,
      maxZoom: 22,
      keepBuffer: 6
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    // Call map.invalidateSize() immediately and after layout settles so the tall 68vh portrait canvas is 100% filled
    map.invalidateSize();
    const resizeTimer1 = setTimeout(() => {
      map.invalidateSize();
      map.setView([userCoords.lat, userCoords.lng], 17, { animate: false });
    }, 100);
    const resizeTimer2 = setTimeout(() => {
      map.invalidateSize();
    }, 350);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
      });
      resizeObserver.observe(mapViewportRef.current);
      resizeObserver.observe(mapContainerRef.current);
    }

    // Rotation-aware mouse & touch interaction on the portrait viewport
    const viewportEl = mapViewportRef.current;
    let isMouseDragging = false;
    let isRightClickRotating = false;
    let lastMouseX = 0;
    let lastMouseY = 0;

    let isOneFingerPanning = false;
    let lastTouchX = 0;
    let lastTouchY = 0;
    let prevTwoFingerAngle: number | null = null;
    let prevTwoFingerDist: number | null = null;

    const panMapWithBearing = (screenDx: number, screenDy: number) => {
      const rad = (mapBearingRef.current * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const localDx = screenDx * cos - screenDy * sin;
      const localDy = screenDx * sin + screenDy * cos;
      map.panBy([-localDx, -localDy], { animate: false });
    };

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, a, .leaflet-popup')) return;

      if (e.button === 2 || e.ctrlKey || e.shiftKey) {
        isRightClickRotating = true;
        setIsTouchRotating(true);
      } else if (e.button === 0) {
        isMouseDragging = true;
      }
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isMouseDragging && !isRightClickRotating) return;
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;

      if (isRightClickRotating) {
        const nextBearing = normalizeBearing360(mapBearingRef.current - dx * 0.65);
        mapBearingRef.current = nextBearing;
        setMapBearing(nextBearing);
        setOrientationMode(nextBearing === 0 ? 'north-up' : 'free');
      } else if (isMouseDragging) {
        panMapWithBearing(dx, dy);
      }
    };

    const onMouseUp = () => {
      isMouseDragging = false;
      isRightClickRotating = false;
      setIsTouchRotating(false);
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const getTouchAngle = (t0: Touch, t1: Touch) =>
      (Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX) * 180) / Math.PI;

    const getTouchDistance = (t0: Touch, t1: Touch) =>
      Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);

    const onTouchStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, a, .leaflet-popup')) return;

      if (e.touches.length === 1) {
        isOneFingerPanning = true;
        prevTwoFingerAngle = null;
        prevTwoFingerDist = null;
        lastTouchX = e.touches[0].clientX;
        lastTouchY = e.touches[0].clientY;
      } else if (e.touches.length >= 2) {
        isOneFingerPanning = false;
        setIsTouchRotating(true);
        prevTwoFingerAngle = getTouchAngle(e.touches[0], e.touches[1]);
        prevTwoFingerDist = getTouchDistance(e.touches[0], e.touches[1]);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1 && isOneFingerPanning) {
        e.preventDefault();
        const dx = e.touches[0].clientX - lastTouchX;
        const dy = e.touches[0].clientY - lastTouchY;
        lastTouchX = e.touches[0].clientX;
        lastTouchY = e.touches[0].clientY;
        panMapWithBearing(dx, dy);
      } else if (e.touches.length >= 2) {
        e.preventDefault();
        const currentAngle = getTouchAngle(e.touches[0], e.touches[1]);
        const currentDist = getTouchDistance(e.touches[0], e.touches[1]);

        if (prevTwoFingerAngle !== null) {
          let deltaAngle = currentAngle - prevTwoFingerAngle;
          if (deltaAngle > 180) deltaAngle -= 360;
          if (deltaAngle < -180) deltaAngle += 360;
          const nextBearing = normalizeBearing360(mapBearingRef.current - deltaAngle);
          mapBearingRef.current = nextBearing;
          setMapBearing(nextBearing);
          setOrientationMode(nextBearing === 0 ? 'north-up' : 'free');
        }
        prevTwoFingerAngle = currentAngle;

        if (prevTwoFingerDist !== null && Math.abs(currentDist - prevTwoFingerDist) > 28) {
          if (currentDist > prevTwoFingerDist) {
            map.zoomIn(1);
          } else {
            map.zoomOut(1);
          }
          prevTwoFingerDist = currentDist;
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        isOneFingerPanning = false;
        prevTwoFingerAngle = null;
        prevTwoFingerDist = null;
        setIsTouchRotating(false);
      } else if (e.touches.length === 1) {
        isOneFingerPanning = true;
        prevTwoFingerAngle = null;
        prevTwoFingerDist = null;
        setIsTouchRotating(false);
        lastTouchX = e.touches[0].clientX;
        lastTouchY = e.touches[0].clientY;
      }
    };

    viewportEl.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    viewportEl.addEventListener('contextmenu', onContextMenu);
    viewportEl.addEventListener('touchstart', onTouchStart, { passive: false });
    viewportEl.addEventListener('touchmove', onTouchMove, { passive: false });
    viewportEl.addEventListener('touchend', onTouchEnd);

    return () => {
      clearTimeout(resizeTimer1);
      clearTimeout(resizeTimer2);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      viewportEl.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      viewportEl.removeEventListener('contextmenu', onContextMenu);
      viewportEl.removeEventListener('touchstart', onTouchStart);
      viewportEl.removeEventListener('touchmove', onTouchMove);
      viewportEl.removeEventListener('touchend', onTouchEnd);
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, [isOpen]);

  // Filter and sort places by distance from current userCoords
  const filteredPlaces = places
    .filter(p => (activeFilter === 'semua' ? true : p.category === activeFilter))
    .map(p => ({
      ...p,
      distanceMeters: calculateHaversineMeters(userCoords.lat, userCoords.lng, p.lat, p.lng)
    }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  // Target place used for "Arahkan ke Tujuan" (Heading-Up): prioritizes activeRoutePlace, then selectedPlace, then nearest place
  const headingTargetPlace = activeRoutePlace || selectedPlace || filteredPlaces[0] || null;

  // Render Upright Markers on the Leaflet map (counter-rotated via --seranu-map-bearing so pins NEVER flip upside down)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    if (!isOpen || !map || !markersLayer) return;

    markersLayer.clearLayers();

    // 1. Lingkaran radius pencarian aktif (300m / 1000m / 3000m) di sekitar titik pengguna
    L.circle([userCoords.lat, userCoords.lng], {
      radius: searchRadiusMeters,
      color: '#D4AF37',
      weight: 1.4,
      opacity: 0.45,
      fillColor: '#D4AF37',
      fillOpacity: 0.04
    }).addTo(markersLayer);

    // 2. Upright User Current Location Marker ("Lokasi Anda")
    const userIcon = L.divIcon({
      className: 'seranu-user-marker',
      html: `
        <div class="seranu-upright-pin" style="position:relative;display:flex;flex-direction:column;align-items:center;">
          <div style="
            background:#061A14;
            color:#FFE57F;
            border:1.5px solid #D4AF37;
            border-radius:9999px;
            padding:2px 8px;
            font-size:10px;
            font-weight:800;
            white-space:nowrap;
            box-shadow:0 3px 10px rgba(0,0,0,0.55);
            margin-bottom:3px;
          ">
            Lokasi Anda
          </div>
          <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
            <span style="position:absolute;width:28px;height:28px;border-radius:9999px;background:rgba(212,175,55,0.38);border:1.5px solid #D4AF37;"></span>
            <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:#D4AF37;border:2.5px solid #061A14;box-shadow:0 2px 6px rgba(0,0,0,0.6);"></span>
          </div>
        </div>
      `,
      iconSize: [86, 48],
      iconAnchor: [43, 34]
    });

    L.marker([userCoords.lat, userCoords.lng], { icon: userIcon, zIndexOffset: 1000 })
      .addTo(markersLayer)
      .bindPopup(
        `<div style="font-family:sans-serif;color:#061A14;padding:2px 0;">
          <strong style="font-size:12px;">Lokasi Anda</strong><br/>
          <span style="font-size:11px;color:#123D2F;">GPS: ${userCoords.lat.toFixed(5)}, ${userCoords.lng.toFixed(5)}</span>
        </div>`
      );

    // 3. Upright Worship Place Markers (Masjid / Mushola)
    filteredPlaces.forEach(place => {
      const isSelected = selectedPlace?.id === place.id || activeRoutePlace?.id === place.id;
      const isMasjid = place.category === 'masjid';

      const bgBadge = isSelected
        ? '#D4AF37'
        : isMasjid
        ? '#0B2920'
        : '#154636';
      const textBadge = isSelected ? '#061A14' : '#F7F4EB';
      const borderBadge = isSelected ? '#061A14' : '#D4AF37';

      const placeIcon = L.divIcon({
        className: 'seranu-worship-marker',
        html: `
          <div class="seranu-upright-pin" style="display:flex;flex-direction:column;align-items:center;">
            ${
              isSelected
                ? `<div style="
                    background:#061A14;
                    color:#F7F4EB;
                    border:1.5px solid #D4AF37;
                    border-radius:8px;
                    padding:2px 7px;
                    font-size:10px;
                    font-weight:700;
                    max-width:155px;
                    white-space:nowrap;
                    overflow:hidden;
                    text-overflow:ellipsis;
                    box-shadow:0 3px 10px rgba(0,0,0,0.55);
                    margin-bottom:3px;
                  ">${place.name}</div>`
                : ''
            }
            <div style="
              display:flex;
              align-items:center;
              justify-content:center;
              width:${isSelected ? '38px' : '32px'};
              height:${isSelected ? '38px' : '32px'};
              border-radius:12px;
              background:${bgBadge};
              color:${textBadge};
              border:2px solid ${borderBadge};
              box-shadow:0 4px 12px rgba(0,0,0,0.45);
              font-weight:700;
              font-size:13px;
              transition:all 150ms ease;
            ">
              ${isMasjid ? '🕌' : '🕋'}
            </div>
          </div>
        `,
        iconSize: isSelected ? [160, 62] : [36, 36],
        iconAnchor: isSelected ? [80, 44] : [18, 18]
      });

      const marker = L.marker([place.lat, place.lng], {
        icon: placeIcon,
        zIndexOffset: isSelected ? 600 : 100
      }).addTo(markersLayer);

      marker.bindPopup(
        `<div style="font-family:sans-serif;color:#061A14;min-width:170px;">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#123D2F;">
            ${place.category === 'masjid' ? 'Masjid' : 'Mushola'} · ${formatDistanceLabel(place.distanceMeters)}
          </div>
          <div style="font-size:13px;font-weight:700;margin-top:2px;">${place.name}</div>
          <div style="font-size:11px;color:#334155;margin-top:2px;">${place.address}</div>
        </div>`
      );

      marker.on('click', () => {
        setSelectedPlace(place);
      });
    });
  }, [isOpen, userCoords, searchRadiusMeters, filteredPlaces, selectedPlace, activeRoutePlace]);

  // Mode 1: "Arahkan ke Tujuan" (Heading-Up) - memutar peta agar garis rute dari pengguna ke masjid tujuan menghadap lurus ke atas layar
  const handleAlignHeadingToDestination = useCallback(
    (targetOverride?: NearbyWorshipPlace | null) => {
      const map = mapInstanceRef.current;
      const target = targetOverride || headingTargetPlace;
      if (!map || !target) return;

      const bearingToTarget = calculateBearingDegrees(
        userCoords.lat,
        userCoords.lng,
        target.lat,
        target.lng
      );

      setOrientationMode('heading-up');
      setMapBearing(bearingToTarget);
      mapBearingRef.current = bearingToTarget;

      const midLat = (userCoords.lat + target.lat) / 2;
      const midLng = (userCoords.lng + target.lng) / 2;
      map.invalidateSize();
      map.setView([midLat, midLng], Math.max(map.getZoom(), 17), { animate: true });
    },
    [headingTargetPlace, userCoords]
  );

  // Mode 2: "Reset ke Utara" (0°) - mengembalikan orientasi peta ke arah Utara standar
  const handleResetNorth = useCallback(() => {
    setOrientationMode('north-up');
    setMapBearing(0);
    mapBearingRef.current = 0;
    if (mapInstanceRef.current) {
      mapInstanceRef.current.invalidateSize();
    }
  }, []);

  // Tombol putar manual 360 derajat (kiri / kanan)
  const handleStepRotate = (deltaDegrees: number) => {
    const nextBearing = normalizeBearing360(mapBearingRef.current + deltaDegrees);
    setOrientationMode(nextBearing === 0 ? 'north-up' : 'free');
    setMapBearing(nextBearing);
    mapBearingRef.current = nextBearing;
  };

  // Draw route polyline inside Leaflet map from userCoords to the chosen place and orient Heading-Up
  const handleDrawRouteToPlace = async (place: NearbyWorshipPlace) => {
    await drawRouteOnMap(place, userCoords, { orientHeadingUp: true });
  };

  const handleRefreshGps = () => {
    void requestRealTimeGpsLocation(activeFilter);
  };

  const nextLargerRadius = SEARCH_RADIUS_STEPS.find(r => r > searchRadiusMeters) ?? null;

  const handleExpandSearchRadius = () => {
    if (!nextLargerRadius || isLoadingPlaces) return;
    void loadPlacesAroundCoordinates(
      userCoords.lat,
      userCoords.lng,
      coordsSource,
      activeFilter,
      nextLargerRadius
    );
  };

  if (!isOpen) return null;

  const estimatedWalkMinutes = activeRoutePlace
    ? Math.max(1, Math.round(activeRoutePlace.distanceMeters / 75))
    : null;

  const masjidCount = places.filter(p => p.category === 'masjid').length;
  const musholaCount = places.filter(p => p.category === 'mushola').length;

  const destinationBearing = headingTargetPlace
    ? calculateBearingDegrees(
        userCoords.lat,
        userCoords.lng,
        headingTargetPlace.lat,
        headingTargetPlace.lng
      )
    : 0;

  const isAlignedToHeading =
    headingTargetPlace !== null &&
    Math.abs(((mapBearing - destinationBearing + 540) % 360) - 180) <= 4;

  const mapPageBody = (
    <div className={asPage ? 'space-y-4 pb-10' : 'max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-20 space-y-4'}>
      {asPage && (
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="min-w-0 space-y-1">
            <div className="text-xs font-semibold text-[#D4AF37] font-mono-tabular">
              {isDetectingGps
                ? gpsDetectStageLabel
                : coordsSource === 'gps'
                ? `Titik GPS Anda: ${userCoords.lat.toFixed(5)}, ${userCoords.lng.toFixed(5)}`
                : coordsSource === 'network'
                ? `Lokasi Jaringan/Wi-Fi: ${userCoords.lat.toFixed(5)}, ${userCoords.lng.toFixed(5)}`
                : `Lokasi Wilayah: ${activeCity.name} (${userCoords.lat.toFixed(4)}, ${userCoords.lng.toFixed(4)})`}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#F7F4EB] leading-snug">
              Peta Masjid &amp; Mushola Terdekat
            </h2>
            <p className="text-xs sm:text-sm text-[#B7C4BC] leading-relaxed">
              Temukan tempat ibadah sekitar lokasi Anda lengkap dengan jarak, arah heading-up, dan panduan rute.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
            <select
              value={activeCity.id}
              onChange={e => handleSelectManualCity(e.target.value)}
              aria-label="Pilih Kota Manual untuk Pencarian Masjid"
              className="min-h-[42px] max-w-[190px] px-3 py-2 rounded-xl bg-[#0B2920] border border-[#1B4A39] focus:border-[#D4AF37] text-xs font-semibold text-[#F7F4EB] outline-none cursor-pointer truncate"
            >
              {INDONESIAN_CITIES.map(city => (
                <option key={city.id} value={city.id} className="bg-[#061A14] text-[#F7F4EB]">
                  {city.name}, {city.province}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleRefreshGps}
              disabled={isDetectingGps}
              title="Perbarui Titik GPS Perangkat"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] hover:brightness-105 disabled:opacity-75 text-[#061A14] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-md"
            >
              <Navigation
                className={`w-4 h-4 shrink-0 stroke-[2.2] ${
                  isDetectingGps ? 'animate-spin' : ''
                }`}
              />
              <span>{isDetectingGps ? 'Membaca GPS...' : 'Perbarui Titik GPS'}</span>
            </button>
          </div>
        </header>
      )}

      {gpsErrorState && (
        <div
          role="alert"
          className="rounded-2xl bg-[#10362A] border border-[#D4AF37]/55 p-4 space-y-3 shadow-md"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
            <div className="min-w-0 space-y-1">
              <p className="text-xs sm:text-sm font-bold text-[#FFE57F]">
                {gpsErrorState.title}
              </p>
              <p className="text-xs text-[#EAE3D2]/90 leading-relaxed">
                {gpsErrorState.message}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={handleRefreshGps}
              disabled={isDetectingGps}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C76B] disabled:opacity-65 text-[#061A14] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isDetectingGps ? 'animate-spin' : ''}`} />
              <span>Coba Lagi</span>
            </button>

            <div className="flex-1 min-w-[200px] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <select
                value={activeCity.id}
                onChange={e => handleSelectManualCity(e.target.value)}
                aria-label="Pilih Kota Manual"
                className="flex-1 min-w-0 min-h-[42px] px-3 py-2 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-xs font-semibold text-[#F7F4EB] outline-none cursor-pointer truncate"
              >
                {INDONESIAN_CITIES.map(city => (
                  <option key={city.id} value={city.id} className="bg-[#061A14] text-[#F7F4EB]">
                    Pilih Kota: {city.name}, {city.province}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {gpsStatusNote && !gpsErrorState && (
        <div className="px-4 py-3 rounded-2xl bg-[#10362A] border border-[#D4AF37]/45 text-xs text-[#E5C76B] flex items-center gap-2.5 shadow-sm">
          <AlertCircle className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <span>{gpsStatusNote}</span>
        </div>
      )}

      {/* Keterangan Fitur Peta tepat di atas kontrol rotasi peta */}
      <div className="flex items-center justify-end px-1">
        <span className="text-xs text-[#B7C4BC] flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
          <span>Rotasi Peta 360° &amp; Super Zoom Level 22</span>
        </span>
      </div>

        {/* Bar Kontrol Rotasi & Kompas DI LUAR Bingkai Peta (Satu Baris Sejajar Horizontal) */}
        <div
          aria-label="Kontrol Rotasi Peta dan Kompas"
          className="rounded-2xl bg-[#0B2920] border border-[#1B4A39] p-2 sm:p-3 flex flex-nowrap items-center gap-1.5 sm:gap-2 shadow-md overflow-x-auto scrollbar-hide"
        >
          {/* Indikator Sudut Kompas Ringkas */}
          <button
            type="button"
            onClick={() => {
              if (mapBearing === 0 && headingTargetPlace) {
                handleAlignHeadingToDestination(headingTargetPlace);
              } else {
                handleResetNorth();
              }
            }}
            title={
              mapBearing === 0
                ? 'Ketuk untuk Arahkan ke Tujuan'
                : 'Ketuk untuk Reset (0°)'
            }
            aria-label={`Sudut Peta ${mapBearing} derajat`}
            className="min-h-[38px] px-2 sm:px-2.5 py-1.5 rounded-xl bg-[#10362A] hover:bg-[#154636] border border-[#D4AF37]/45 text-[11px] sm:text-xs font-bold text-[#F7F4EB] flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <span
              className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-[#061A14] border border-[#D4AF37]/50 flex items-center justify-center shrink-0 transition-transform duration-200"
              style={{ transform: `rotate(${-mapBearing}deg)` }}
              aria-hidden="true"
            >
              <Compass className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#D4AF37]" />
            </span>
            <span className="font-mono-tabular text-[#FFE57F]">
              {mapBearing}°
            </span>
          </button>

          {/* Tombol Rotasi Kiri / Kanan */}
          <button
            type="button"
            onClick={() => handleStepRotate(-30)}
            title="Putar Peta ke Kiri (-30°)"
            aria-label="Putar Peta ke Kiri"
            className="w-8 h-[38px] sm:w-9 rounded-xl bg-[#10362A] hover:bg-[#154636] border border-[#1B4A39] hover:border-[#D4AF37]/60 text-[#EAE3D2] hover:text-[#FFE57F] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => handleStepRotate(30)}
            title="Putar Peta ke Kanan (+30°)"
            aria-label="Putar Peta ke Kanan"
            className="w-8 h-[38px] sm:w-9 rounded-xl bg-[#10362A] hover:bg-[#154636] border border-[#1B4A39] hover:border-[#D4AF37]/60 text-[#EAE3D2] hover:text-[#FFE57F] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>

          {/* Tombol Aksi "Arahkan" & "Reset" Sejajar dalam Satu Baris */}
          {headingTargetPlace && (
            <button
              type="button"
              onClick={() => handleAlignHeadingToDestination(headingTargetPlace)}
              title="Arahkan Peta ke Tujuan"
              className={`flex-1 min-w-0 min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                isAlignedToHeading && mapBearing !== 0
                  ? 'bg-[#D4AF37] text-[#061A14] border border-[#FFE57F]'
                  : 'bg-[#10362A] hover:bg-[#154636] text-[#FFE57F] border border-[#D4AF37]/50'
              }`}
            >
              <ArrowUp className="w-3.5 h-3.5 shrink-0" />
              <span>Arahkan</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleResetNorth}
            disabled={mapBearing === 0}
            title="Reset Orientasi Peta (0°)"
            aria-label="Reset Orientasi Peta (0°)"
            className={`flex-1 min-w-0 min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 transition-all whitespace-nowrap ${
              mapBearing === 0
                ? 'bg-[#061A14]/60 text-[#B7C4BC]/55 border border-[#1B4A39] cursor-default'
                : 'bg-[#10362A] hover:bg-[#154636] text-[#F7F4EB] border border-[#D4AF37]/50 cursor-pointer'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
            <span>Reset</span>
          </button>
        </div>

        {/* Kanvas Peta Potret Tinggi Memanjang (68vh, min 520px, lebar 100%) — 100% Bebas Overlay */}
        <section
          ref={mapViewportRef}
          aria-label="Peta Interaktif Masjid dan Mushola Potret 360 Derajat"
          style={
            {
              '--seranu-map-bearing': `${mapBearing}deg`
            } as React.CSSProperties
          }
          className="relative w-full h-[68vh] min-h-[520px] rounded-3xl overflow-hidden bg-[#0B2920] border border-[#D4AF37]/40 shadow-xl select-none"
        >
          {/* Tombol Zoom (+/-) Kecil di Sudut Kiri Atas Kanvas Peta */}
          <div className="absolute top-3 left-3 z-20 flex flex-col rounded-xl overflow-hidden border border-[#1B4A39] bg-[#061A14]/90 shadow-md">
            <button
              type="button"
              onClick={() => mapInstanceRef.current?.zoomIn(1)}
              aria-label="Perbesar Peta"
              title="Perbesar Peta (+)"
              className="w-8 h-8 flex items-center justify-center text-[#F7F4EB] hover:bg-[#10362A] hover:text-[#FFE57F] border-b border-[#1B4A39] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => mapInstanceRef.current?.zoomOut(1)}
              aria-label="Perkecil Peta"
              title="Perkecil Peta (-)"
              className="w-8 h-8 flex items-center justify-center text-[#F7F4EB] hover:bg-[#10362A] hover:text-[#FFE57F] transition-colors cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>

          {/* Bidang Peta Oversized (164% x 164%) agar saat diputar 360° seluruh area potret 68vh terisi penuh tanpa sudut kosong */}
          <div
            ref={mapContainerRef}
            style={{
              position: 'absolute',
              width: '164%',
              height: '164%',
              left: '-32%',
              top: '-32%',
              transform: `rotate(${-mapBearing}deg)`,
              transformOrigin: 'center center',
              transition: isTouchRotating ? 'none' : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)'
            }}
          />
        </section>

        {/* Kartu Informasi Rute Terpisah DI LUAR dan DI BAWAH Bingkai Peta */}
        {activeRoutePlace && (
          <div
            aria-label="Informasi Rute Aktif"
            className="rounded-2xl bg-[#0B2920] border border-[#D4AF37] p-4 shadow-lg flex flex-wrap items-center justify-between gap-3"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {orientationMode === 'heading-up'
                    ? `Rute Heading-Up (${mapBearing}°) ke `
                    : 'Target Rute Terdekat ke '}
                  {activeRoutePlace.category === 'masjid' ? 'Masjid' : 'Mushola'}
                </span>
              </div>
              <div className="text-sm sm:text-base font-bold text-[#F7F4EB] truncate mt-1">
                {activeRoutePlace.name}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#B7C4BC] mt-1">
                <span>
                  Jarak:{' '}
                  <strong className="text-[#D4AF37] font-mono-tabular">
                    {formatDistanceLabel(activeRoutePlace.distanceMeters)}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>~{estimatedWalkMinutes} mnt jalan kaki</span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleAlignHeadingToDestination(activeRoutePlace)}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C76B] text-[#061A14] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>Hadap Rute</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveRoutePlace(null);
                  setOrientationMode('north-up');
                  setMapBearing(0);
                  mapBearingRef.current = 0;
                  if (routeLayerRef.current) {
                    routeLayerRef.current.clearLayers();
                  }
                  if (mapInstanceRef.current) {
                    mapInstanceRef.current.invalidateSize();
                    mapInstanceRef.current.setView([userCoords.lat, userCoords.lng], 17, {
                      animate: true
                    });
                  }
                }}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-xs font-semibold text-[#EAE3D2] hover:text-white cursor-pointer"
              >
                Reset Rute
              </button>
            </div>
          </div>
        )}

        {/* Baris Filter Kategori (Semua, Masjid, Mushola) tepat di bawah peta & di atas Daftar Lokasi Terdekat */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pt-1">
          {(
            [
              { id: 'semua', label: `Semua (${places.length})` },
              { id: 'masjid', label: `Masjid (${masjidCount})` },
              { id: 'mushola', label: `Mushola (${musholaCount})` }
            ] as { id: WorshipPlaceFilter; label: string }[]
          ).map(tab => {
            const isSelected = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[#D4AF37] text-[#061A14] shadow-md'
                    : 'bg-[#0B2920] text-[#EAE3D2] border border-[#1B4A39] hover:border-[#D4AF37]/50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 3. Daftar Masjid & Mushola yang Lega (Memanjang Penuh Mengikuti Alur Halaman Utama Tanpa Kotak Scroll Kecil) */}
        <section
          aria-label="Daftar Masjid dan Mushola Terdekat"
          className="space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#F7F4EB]">
                Daftar Lokasi Terdekat ({filteredPlaces.length})
              </h2>
              <p className="text-xs text-[#B7C4BC]">
                Radius {formatRadiusLabel(searchRadiusMeters)} dari titik lokasi Anda · Diurutkan dari yang paling dekat
              </p>
            </div>

            <div className="flex items-center gap-2">
              {!isDetectingGps && !isLoadingPlaces && nextLargerRadius && (
                <button
                  type="button"
                  onClick={handleExpandSearchRadius}
                  className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#10362A] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-[11px] font-bold text-[#FFE57F] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Perluas ke {formatRadiusLabel(nextLargerRadius)}
                </button>
              )}

              {(isDetectingGps || isLoadingPlaces) && (
                <span className="text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                  <span>{isDetectingGps ? 'Membaca GPS...' : searchStageLabel}</span>
                </span>
              )}
            </div>
          </div>

          {overpassError && !isLoadingPlaces && (
            <div className="rounded-3xl bg-[#0B2920] border border-[#D4AF37]/45 p-5 text-xs sm:text-sm text-[#EAE3D2] space-y-3.5 shadow-lg">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
                <p className="leading-relaxed">{overpassError}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href={`https://www.google.com/maps/search/masjid+mushola+terdekat/@${userCoords.lat},${userCoords.lng},16z`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C76B] text-[#061A14] font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors shadow-sm"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Buka di Google Maps</span>
                </a>
                <button
                  type="button"
                  onClick={handleRefreshGps}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#10362A] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-[#D4AF37] font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Coba Muat Ulang</span>
                </button>
              </div>
            </div>
          )}

          {!isLoadingPlaces && !isDetectingGps && filteredPlaces.length === 0 && !overpassError && (
            <div className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-6 text-xs sm:text-sm text-[#B7C4BC] space-y-3.5 text-center shadow-lg">
              <p className="text-[#EAE3D2] font-semibold leading-relaxed">
                Belum ditemukan data{' '}
                {activeFilter === 'masjid'
                  ? 'Masjid'
                  : activeFilter === 'mushola'
                  ? 'Mushola / Langgar / Surau'
                  : 'Masjid atau Mushola'}{' '}
                terdaftar di OpenStreetMap dalam radius {formatRadiusLabel(searchRadiusMeters)} dari titik ini.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {nextLargerRadius && (
                  <button
                    type="button"
                    onClick={handleExpandSearchRadius}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#10362A] border border-[#D4AF37]/50 hover:border-[#D4AF37] text-[#FFE57F] font-bold text-xs cursor-pointer"
                  >
                    Perluas Radius ke {formatRadiusLabel(nextLargerRadius)}
                  </button>
                )}
                {places.length > 0 && activeFilter !== 'semua' && (
                  <button
                    type="button"
                    onClick={() => setActiveFilter('semua')}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#10362A] border border-[#D4AF37]/40 text-[#D4AF37] font-semibold text-xs cursor-pointer"
                  >
                    Tampilkan Semua Kategori ({places.length})
                  </button>
                )}
                <a
                  href={`https://www.google.com/maps/search/masjid+mushola+terdekat/@${userCoords.lat},${userCoords.lng},16z`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C76B] text-[#061A14] font-bold text-xs inline-flex items-center gap-2 transition-colors shadow-sm"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Buka di Google Maps</span>
                </a>
              </div>
            </div>
          )}

          {/* Daftar Kartu Masjid & Mushola Memanjang Penuh ke Bawah */}
          <div className="space-y-3">
            {filteredPlaces.map((place, index) => {
              const isSelected = selectedPlace?.id === place.id;
              const isRouted = activeRoutePlace?.id === place.id;
              const isNearest = index === 0;
              const placeBearing = calculateBearingDegrees(
                userCoords.lat,
                userCoords.lng,
                place.lat,
                place.lng
              );

              return (
                <article
                  key={place.id}
                  onClick={() => {
                    setSelectedPlace(place);
                    if (mapInstanceRef.current) {
                      mapInstanceRef.current.invalidateSize();
                      mapInstanceRef.current.flyTo([place.lat, place.lng], 18, {
                        duration: 0.6
                      });
                    }
                  }}
                  className={`rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer shadow-md ${
                    isRouted
                      ? 'bg-[#154636] border-[#D4AF37]'
                      : isSelected
                      ? 'bg-[#10362A] border-[#D4AF37]/65'
                      : 'bg-[#0B2920] border-[#1B4A39] hover:border-[#D4AF37]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#D4AF37]">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#061A14]/60 border border-[#D4AF37]/35 uppercase">
                          {place.category === 'masjid' ? 'Masjid' : 'Mushola'}
                        </span>
                        {isNearest && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#D4AF37] text-[#061A14] text-[10px] font-extrabold uppercase tracking-wide">
                            Terdekat
                          </span>
                        )}
                        <span className="font-mono-tabular text-sm">
                          {formatDistanceLabel(place.distanceMeters)}
                        </span>
                        <span className="text-[11px] font-normal text-[#B7C4BC]">
                          · Arah {placeBearing}°
                        </span>
                      </div>

                      <h3 className="text-sm sm:text-base font-bold text-[#F7F4EB] mt-2 leading-snug">
                        {place.name}
                      </h3>

                      <p className="text-xs sm:text-sm text-[#B7C4BC] mt-1 flex items-start gap-1.5 leading-relaxed">
                        <MapPin className="w-3.5 h-3.5 text-[#D4AF37] shrink-0 mt-0.5" />
                        <span>{place.address}</span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5 pt-3 border-t border-[#1B4A39] flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[#EAE3D2]/85">
                      {place.facilities.join(' · ')}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          setSelectedPlace(place);
                          handleAlignHeadingToDestination(place);
                        }}
                        title="Putar Peta Menghadap Lokasi Ini (Heading-Up)"
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-[#061A14]/80 border border-[#1B4A39] hover:border-[#D4AF37] text-xs font-semibold text-[#EAE3D2] hover:text-[#FFE57F] flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                      >
                        <ArrowUp className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Arahkan Peta</span>
                      </button>

                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          void handleDrawRouteToPlace(place);
                        }}
                        disabled={isRouting && isRouted}
                        className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                          isRouted
                            ? 'bg-[#D4AF37] text-[#061A14]'
                            : 'bg-[#10362A] border border-[#D4AF37]/50 hover:border-[#D4AF37] text-[#D4AF37]'
                        }`}
                      >
                        <Route className="w-4 h-4" />
                        <span>
                          {isRouted
                            ? orientationMode === 'heading-up'
                              ? 'Rute Heading-Up Aktif'
                              : 'Rute Terdekat Aktif'
                            : 'Tampilkan Rute'}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
  );

  if (asPage) {
    return mapPageBody;
  }

  return createPortal(
    <div
      role="region"
      aria-label="Halaman Masjid dan Mushola Terdekat"
      className="fixed inset-0 z-[100] bg-[#061A14] text-[#F7F4EB] overflow-y-auto overflow-x-hidden"
    >
      <header className="sticky top-0 z-30 bg-[#061A14]/95 backdrop-blur-md border-b border-[#1B4A39] px-4 sm:px-6 py-3.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Kembali ke Beranda"
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#10362A] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-[#D4AF37] hover:text-[#FFE57F] font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-sm"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Kembali</span>
            </button>

            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-[#F7F4EB] truncate leading-tight">
                Masjid &amp; Mushola Terdekat
              </h1>
              <p className="text-[11px] sm:text-xs text-[#D4AF37] font-mono-tabular truncate mt-0.5">
                {isDetectingGps
                  ? gpsDetectStageLabel
                  : coordsSource === 'gps'
                  ? `Titik GPS Anda: ${userCoords.lat.toFixed(5)}, ${userCoords.lng.toFixed(5)}`
                  : coordsSource === 'network'
                  ? `Lokasi Jaringan/Wi-Fi: ${userCoords.lat.toFixed(5)}, ${userCoords.lng.toFixed(5)}`
                  : `Lokasi Wilayah: ${activeCity.name} (${userCoords.lat.toFixed(4)}, ${userCoords.lng.toFixed(4)})`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefreshGps}
            disabled={isDetectingGps}
            title="Perbarui Titik GPS Perangkat"
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B2920] border border-[#D4AF37]/40 hover:border-[#D4AF37] disabled:opacity-70 text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <Navigation
              className={`w-3.5 h-3.5 shrink-0 ${
                isDetectingGps ? 'animate-spin' : ''
              }`}
            />
            <span className="hidden sm:inline">
              {isDetectingGps ? 'Membaca GPS...' : 'Perbarui Titik GPS'}
            </span>
            <span className="sm:hidden">GPS</span>
          </button>
        </div>
      </header>
      {mapPageBody}
    </div>,
    document.body
  );
};
