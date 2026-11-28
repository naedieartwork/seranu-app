import { IndonesianCity } from '../types/islamic';

export const INDONESIAN_CITIES: IndonesianCity[] = [
  {
    id: 'cirebon',
    name: 'Cirebon',
    apiCityName: 'Cirebon',
    province: 'Jawa Barat',
    latitude: -6.7320,
    longitude: 108.5523,
    pesantrenNote: 'Buntet Pesantren · Babakan Ciwaringin · Kempek'
  },
  {
    id: 'kediri',
    name: 'Kediri',
    apiCityName: 'Kediri',
    province: 'Jawa Timur',
    latitude: -7.8166,
    longitude: 112.0114,
    pesantrenNote: 'PP. Lirboyo · PP. Ploso'
  },
  {
    id: 'jombang',
    name: 'Jombang',
    apiCityName: 'Jombang',
    province: 'Jawa Timur',
    latitude: -7.5460,
    longitude: 112.2331,
    pesantrenNote: 'Tebuireng · Tambakberas · Denanyar · Rejoso'
  },
  {
    id: 'rembang',
    name: 'Rembang',
    apiCityName: 'Rembang',
    province: 'Jawa Tengah',
    latitude: -6.7086,
    longitude: 111.3426,
    pesantrenNote: 'Lasem · Sarang (Al-Anwar)'
  },
  {
    id: 'yogyakarta',
    name: 'Yogyakarta',
    apiCityName: 'Yogyakarta',
    province: 'DI Yogyakarta',
    latitude: -7.7956,
    longitude: 110.3695,
    pesantrenNote: 'Krapyak (Al-Munawwir · Ali Maksum)'
  },
  {
    id: 'tasikmalaya',
    name: 'Tasikmalaya',
    apiCityName: 'Tasikmalaya',
    province: 'Jawa Barat',
    latitude: -7.3274,
    longitude: 108.2207,
    pesantrenNote: 'Cipasung · Miftahul Huda · Suryalaya'
  },
  {
    id: 'kudus',
    name: 'Kudus',
    apiCityName: 'Kudus',
    province: 'Jawa Tengah',
    latitude: -6.8048,
    longitude: 110.8405,
    pesantrenNote: 'TBS · Yanbu\'ul Qur\'an'
  },
  {
    id: 'bandung',
    name: 'Bandung',
    apiCityName: 'Bandung',
    province: 'Jawa Barat',
    latitude: -6.9175,
    longitude: 107.6191,
    pesantrenNote: 'Sukamiskin · Cilembu'
  },
  {
    id: 'jakarta',
    name: 'Jakarta',
    apiCityName: 'Jakarta',
    province: 'DKI Jakarta',
    latitude: -6.2088,
    longitude: 106.8456,
    pesantrenNote: 'Masjid Istiqlal · Asshiddiqiyah'
  },
  {
    id: 'semarang',
    name: 'Semarang',
    apiCityName: 'Semarang',
    province: 'Jawa Tengah',
    latitude: -6.9667,
    longitude: 110.4167,
    pesantrenNote: 'Futuhiyyah Mranggen · Girikusumo'
  },
  {
    id: 'surabaya',
    name: 'Surabaya',
    apiCityName: 'Surabaya',
    province: 'Jawa Timur',
    latitude: -7.2575,
    longitude: 112.7521,
    pesantrenNote: 'Sunan Ampel · Al-Fithrah Kedinding'
  },
  {
    id: 'malang',
    name: 'Malang',
    apiCityName: 'Malang',
    province: 'Jawa Timur',
    latitude: -7.9666,
    longitude: 112.6326,
    pesantrenNote: 'Gading · Bahrul Maghfiroh · Sidogiri (Pasuruan)'
  },
  {
    id: 'martapura',
    name: 'Martapura',
    apiCityName: 'Banjarmasin',
    province: 'Kalimantan Selatan',
    latitude: -3.4103,
    longitude: 114.8452,
    pesantrenNote: 'PP. Darussalam Martapura'
  },
  {
    id: 'banda-aceh',
    name: 'Banda Aceh',
    apiCityName: 'Banda Aceh',
    province: 'Aceh',
    latitude: 5.5483,
    longitude: 95.3238,
    pesantrenNote: 'Dayah MUDI Mesra Samalanga'
  },
  {
    id: 'makassar',
    name: 'Makassar',
    apiCityName: 'Makassar',
    province: 'Sulawesi Selatan',
    latitude: -5.1477,
    longitude: 119.4327,
    pesantrenNote: 'As\'adiyah Sengkang · DDI Mangkoso'
  },
  {
    id: 'mataram',
    name: 'Mataram',
    apiCityName: 'Mataram',
    province: 'Nusa Tenggara Barat',
    latitude: -8.5833,
    longitude: 116.1167,
    pesantrenNote: 'NWDI Pancor · Al-Aziziyah'
  }
];

export const DEFAULT_CITY: IndonesianCity = INDONESIAN_CITIES[0]; // Cirebon, Jawa Barat
