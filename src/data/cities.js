// City labels the map draws itself. The basemap's own labels are cut by the
// land mask at country zoom, so the overview uses this short list instead.
// Tier 1 shows from the widest view, the rest once there is room for them.
// The quake details also measure "nearest cities" against the whole list.
export const CITIES = [
  { name: "Manila", lat: 14.6, lon: 120.98, tier: 1 },
  { name: "Baguio", lat: 16.41, lon: 120.6, tier: 1 },
  { name: "Tuguegarao", lat: 17.61, lon: 121.73, tier: 1 },
  { name: "Legazpi", lat: 13.14, lon: 123.73, tier: 1 },
  { name: "Puerto Princesa", lat: 9.74, lon: 118.74, tier: 1 },
  { name: "Cebu", lat: 10.32, lon: 123.89, tier: 1 },
  { name: "Tacloban", lat: 11.24, lon: 125.0, tier: 1 },
  { name: "Cagayan de Oro", lat: 8.48, lon: 124.65, tier: 1 },
  { name: "Zamboanga", lat: 6.92, lon: 122.08, tier: 1 },
  { name: "Davao", lat: 7.07, lon: 125.61, tier: 1 },
  { name: "Laoag", lat: 18.2, lon: 120.59, tier: 2 },
  { name: "Vigan", lat: 17.57, lon: 120.39, tier: 2 },
  { name: "Dagupan", lat: 16.04, lon: 120.33, tier: 2 },
  { name: "Batangas", lat: 13.76, lon: 121.06, tier: 2 },
  { name: "Naga", lat: 13.62, lon: 123.19, tier: 2 },
  { name: "Calapan", lat: 13.41, lon: 121.18, tier: 2 },
  { name: "Roxas", lat: 11.59, lon: 122.75, tier: 2 },
  { name: "Iloilo", lat: 10.72, lon: 122.56, tier: 2 },
  { name: "Bacolod", lat: 10.68, lon: 122.95, tier: 2 },
  { name: "Dumaguete", lat: 9.31, lon: 123.3, tier: 2 },
  { name: "Surigao", lat: 9.78, lon: 125.49, tier: 2 },
  { name: "Butuan", lat: 8.95, lon: 125.54, tier: 2 },
  { name: "Cotabato", lat: 7.22, lon: 124.25, tier: 2 },
  { name: "General Santos", lat: 6.11, lon: 125.17, tier: 2 },
  { name: "Olongapo", lat: 14.83, lon: 120.28, tier: 3 },
  { name: "Cabanatuan", lat: 15.49, lon: 120.97, tier: 3 },
  { name: "Lucena", lat: 13.93, lon: 121.62, tier: 3 },
  { name: "Santiago", lat: 16.69, lon: 121.55, tier: 3 },
  { name: "Ilagan", lat: 17.15, lon: 121.89, tier: 3 },
  { name: "Basco", lat: 20.45, lon: 121.97, tier: 3 },
  { name: "Coron", lat: 12, lon: 120.2, tier: 3 },
  { name: "Masbate", lat: 12.37, lon: 123.62, tier: 3 },
  { name: "Sorsogon", lat: 12.97, lon: 123.99, tier: 3 },
  { name: "Virac", lat: 13.58, lon: 124.24, tier: 3 },
  { name: "Kalibo", lat: 11.71, lon: 122.36, tier: 3 },
  { name: "Calbayog", lat: 12.07, lon: 124.6, tier: 3 },
  { name: "Catbalogan", lat: 11.78, lon: 124.89, tier: 3 },
  { name: "Borongan", lat: 11.61, lon: 125.43, tier: 3 },
  { name: "Ormoc", lat: 11.01, lon: 124.61, tier: 3 },
  { name: "Tagbilaran", lat: 9.66, lon: 123.85, tier: 3 },
  { name: "Tandag", lat: 9.08, lon: 126.2, tier: 3 },
  { name: "Bislig", lat: 8.22, lon: 126.32, tier: 3 },
  { name: "Iligan", lat: 8.23, lon: 124.24, tier: 3 },
  { name: "Dipolog", lat: 8.57, lon: 123.33, tier: 3 },
  { name: "Pagadian", lat: 7.83, lon: 123.44, tier: 3 },
  { name: "Tagum", lat: 7.45, lon: 125.8, tier: 3 },
  { name: "Mati", lat: 6.96, lon: 126.22, tier: 3 },
  { name: "Kidapawan", lat: 7.01, lon: 125.09, tier: 3 },
  { name: "Jolo", lat: 6.05, lon: 121, tier: 3 },
];

/** Lowest zoom at which each tier is labelled. */
const TIER_ZOOM = { 1: 0, 2: 7, 3: 8.5 };

/** From this zoom the basemap's detailed labels take over. */
export const BASEMAP_LABEL_ZOOM = 10;

/** Cities to label at a zoom level; none once the basemap labels are on. */
export function visibleCities(zoom) {
  if (zoom >= BASEMAP_LABEL_ZOOM) return [];
  return CITIES.filter((city) => zoom >= TIER_ZOOM[city.tier]);
}
