const EARTH_KM = 6371;
const rad = (degrees) => (degrees * Math.PI) / 180;

/** Great-circle distance in km between two { lat, lon } points. */
export function distanceKm(a, b) {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

/** The box the map and the earthquake feed cover. */
export const inCoverage = ({ lat, lon }) => lat >= 4 && lat <= 22 && lon >= 116 && lon <= 128;

const nearest = (point, places, count) =>
  places
    .map((place) => ({ place, km: distanceKm(point, place) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, count)
    .map(({ place, km }) => ({ place, km: Math.round(km) }));

/** The closest cities to a point, nearest first, as { name, km }. */
export function nearestCities(point, cities, count = 3) {
  return nearest(point, cities, count).map(({ place, km }) => ({ name: place.name, km }));
}

/** The closest quakes to a point, nearest first, as { quake, km }. */
export function nearestQuakes(point, quakes, count = 3) {
  return nearest(point, quakes, count).map(({ place, km }) => ({ quake: place, km }));
}

const NEAR_KM = 25;

/** "Weather near Cebu" when a city is close enough to say so. */
export function weatherTitle(point, cities) {
  const [city] = nearestCities(point, cities, 1);
  return city && city.km <= NEAR_KM ? `Weather near ${city.name}` : "Weather here";
}
