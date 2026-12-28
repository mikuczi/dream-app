// Places to pick a birth place from, for the rising sign. Built in, so nothing is looked up online.
// For a smaller town, the nearest city in the list is close enough: the rising sign moves about a
// degree for every 100 km east or west, so it only changes for births right at a sign's edge.
import type { BirthPlace } from '../lib/sky'

const P = (name: string, lat: number, lon: number, tz: string): BirthPlace => ({ name, lat, lon, tz })

export const BIRTH_PLACES: BirthPlace[] = [
  // Poland
  P('Warsaw, Poland', 52.23, 21.01, 'Europe/Warsaw'), P('Kraków, Poland', 50.06, 19.94, 'Europe/Warsaw'),
  P('Łódź, Poland', 51.76, 19.46, 'Europe/Warsaw'), P('Wrocław, Poland', 51.11, 17.03, 'Europe/Warsaw'),
  P('Poznań, Poland', 52.41, 16.93, 'Europe/Warsaw'), P('Gdańsk, Poland', 54.35, 18.65, 'Europe/Warsaw'),
  P('Szczecin, Poland', 53.43, 14.55, 'Europe/Warsaw'), P('Bydgoszcz, Poland', 53.12, 18.01, 'Europe/Warsaw'),
  P('Lublin, Poland', 51.25, 22.57, 'Europe/Warsaw'), P('Białystok, Poland', 53.13, 23.16, 'Europe/Warsaw'),
  P('Katowice, Poland', 50.26, 19.02, 'Europe/Warsaw'), P('Rzeszów, Poland', 50.04, 22.0, 'Europe/Warsaw'),
  P('Olsztyn, Poland', 53.78, 20.49, 'Europe/Warsaw'), P('Kielce, Poland', 50.87, 20.63, 'Europe/Warsaw'),
  P('Opole, Poland', 50.67, 17.93, 'Europe/Warsaw'), P('Zielona Góra, Poland', 51.94, 15.51, 'Europe/Warsaw'),
  // Germany, Austria, Switzerland
  P('Berlin, Germany', 52.52, 13.4, 'Europe/Berlin'), P('Hamburg, Germany', 53.55, 9.99, 'Europe/Berlin'),
  P('Munich, Germany', 48.14, 11.58, 'Europe/Berlin'), P('Cologne, Germany', 50.94, 6.96, 'Europe/Berlin'),
  P('Frankfurt, Germany', 50.11, 8.68, 'Europe/Berlin'), P('Stuttgart, Germany', 48.78, 9.18, 'Europe/Berlin'),
  P('Düsseldorf, Germany', 51.23, 6.78, 'Europe/Berlin'), P('Leipzig, Germany', 51.34, 12.37, 'Europe/Berlin'),
  P('Dresden, Germany', 51.05, 13.74, 'Europe/Berlin'), P('Hanover, Germany', 52.38, 9.73, 'Europe/Berlin'),
  P('Nuremberg, Germany', 49.45, 11.08, 'Europe/Berlin'), P('Bremen, Germany', 53.08, 8.8, 'Europe/Berlin'),
  P('Vienna, Austria', 48.21, 16.37, 'Europe/Vienna'), P('Zurich, Switzerland', 47.38, 8.54, 'Europe/Zurich'),
  // Italy
  P('Rome, Italy', 41.9, 12.5, 'Europe/Rome'), P('Milan, Italy', 45.46, 9.19, 'Europe/Rome'),
  P('Naples, Italy', 40.85, 14.27, 'Europe/Rome'), P('Turin, Italy', 45.07, 7.69, 'Europe/Rome'),
  P('Palermo, Italy', 38.12, 13.36, 'Europe/Rome'), P('Bologna, Italy', 44.49, 11.34, 'Europe/Rome'),
  P('Florence, Italy', 43.77, 11.26, 'Europe/Rome'), P('Venice, Italy', 45.44, 12.33, 'Europe/Rome'),
  P('Bari, Italy', 41.12, 16.87, 'Europe/Rome'), P('Catania, Italy', 37.5, 15.09, 'Europe/Rome'),
  // Rest of Europe
  P('London, United Kingdom', 51.51, -0.13, 'Europe/London'), P('Manchester, United Kingdom', 53.48, -2.24, 'Europe/London'),
  P('Edinburgh, United Kingdom', 55.95, -3.19, 'Europe/London'), P('Dublin, Ireland', 53.35, -6.26, 'Europe/Dublin'),
  P('Paris, France', 48.86, 2.35, 'Europe/Paris'), P('Lyon, France', 45.76, 4.84, 'Europe/Paris'),
  P('Marseille, France', 43.3, 5.37, 'Europe/Paris'), P('Madrid, Spain', 40.42, -3.7, 'Europe/Madrid'),
  P('Barcelona, Spain', 41.39, 2.17, 'Europe/Madrid'), P('Lisbon, Portugal', 38.72, -9.14, 'Europe/Lisbon'),
  P('Amsterdam, Netherlands', 52.37, 4.9, 'Europe/Amsterdam'), P('Brussels, Belgium', 50.85, 4.35, 'Europe/Brussels'),
  P('Copenhagen, Denmark', 55.68, 12.57, 'Europe/Copenhagen'), P('Stockholm, Sweden', 59.33, 18.07, 'Europe/Stockholm'),
  P('Oslo, Norway', 59.91, 10.75, 'Europe/Oslo'), P('Helsinki, Finland', 60.17, 24.94, 'Europe/Helsinki'),
  P('Prague, Czechia', 50.08, 14.44, 'Europe/Prague'), P('Bratislava, Slovakia', 48.15, 17.11, 'Europe/Bratislava'),
  P('Budapest, Hungary', 47.5, 19.04, 'Europe/Budapest'), P('Vilnius, Lithuania', 54.69, 25.28, 'Europe/Vilnius'),
  P('Riga, Latvia', 56.95, 24.11, 'Europe/Riga'), P('Tallinn, Estonia', 59.44, 24.75, 'Europe/Tallinn'),
  P('Kyiv, Ukraine', 50.45, 30.52, 'Europe/Kyiv'), P('Lviv, Ukraine', 49.84, 24.03, 'Europe/Kyiv'),
  P('Minsk, Belarus', 53.9, 27.56, 'Europe/Minsk'), P('Bucharest, Romania', 44.43, 26.1, 'Europe/Bucharest'),
  P('Sofia, Bulgaria', 42.7, 23.32, 'Europe/Sofia'), P('Athens, Greece', 37.98, 23.73, 'Europe/Athens'),
  P('Belgrade, Serbia', 44.79, 20.45, 'Europe/Belgrade'), P('Zagreb, Croatia', 45.81, 15.98, 'Europe/Zagreb'),
  P('Ljubljana, Slovenia', 46.06, 14.51, 'Europe/Ljubljana'), P('Istanbul, Türkiye', 41.01, 28.98, 'Europe/Istanbul'),
  P('Moscow, Russia', 55.76, 37.62, 'Europe/Moscow'),
  // Americas
  P('New York, USA', 40.71, -74.01, 'America/New_York'), P('Chicago, USA', 41.88, -87.63, 'America/Chicago'),
  P('Los Angeles, USA', 34.05, -118.24, 'America/Los_Angeles'), P('San Francisco, USA', 37.77, -122.42, 'America/Los_Angeles'),
  P('Miami, USA', 25.76, -80.19, 'America/New_York'), P('Houston, USA', 29.76, -95.37, 'America/Chicago'),
  P('Toronto, Canada', 43.65, -79.38, 'America/Toronto'), P('Vancouver, Canada', 49.28, -123.12, 'America/Vancouver'),
  P('Mexico City, Mexico', 19.43, -99.13, 'America/Mexico_City'), P('São Paulo, Brazil', -23.55, -46.63, 'America/Sao_Paulo'),
  P('Buenos Aires, Argentina', -34.6, -58.38, 'America/Argentina/Buenos_Aires'),
  // Elsewhere
  P('Tel Aviv, Israel', 32.09, 34.78, 'Asia/Jerusalem'), P('Dubai, UAE', 25.2, 55.27, 'Asia/Dubai'),
  P('Mumbai, India', 19.08, 72.88, 'Asia/Kolkata'), P('Delhi, India', 28.61, 77.21, 'Asia/Kolkata'),
  P('Bangkok, Thailand', 13.76, 100.5, 'Asia/Bangkok'), P('Singapore', 1.35, 103.82, 'Asia/Singapore'),
  P('Tokyo, Japan', 35.68, 139.69, 'Asia/Tokyo'), P('Seoul, South Korea', 37.57, 126.98, 'Asia/Seoul'),
  P('Beijing, China', 39.9, 116.4, 'Asia/Shanghai'), P('Sydney, Australia', -33.87, 151.21, 'Australia/Sydney'),
  P('Melbourne, Australia', -37.81, 144.96, 'Australia/Melbourne'), P('Auckland, New Zealand', -36.85, 174.76, 'Pacific/Auckland'),
  P('Cape Town, South Africa', -33.92, 18.42, 'Africa/Johannesburg'), P('Cairo, Egypt', 30.04, 31.24, 'Africa/Cairo'),
]

export const findPlace = (name?: string) => BIRTH_PLACES.find(p => p.name === name)
