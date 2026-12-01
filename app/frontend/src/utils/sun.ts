// Perkiraan waktu terbit/terbenam matahari dengan algoritma NOAA.
// ponytail: koordinat tetap Kota Lama Banyumas — tidak perlu GPS atau API.
const LAT = -7.52
const LON = 109.29
const TZ_OFFSET = 7 * 60 // WIB

export type SunTimes = { sunrise: number; sunset: number }

function partsInJakarta(date: Date, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', ...options }).formatToParts(date)
}

export function jakartaMinutes(date: Date): number {
  const parts = partsInJakarta(date, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0)
  return value('hour') * 60 + value('minute')
}

export function sunTimes(date: Date): SunTimes {
  const dayParts = partsInJakarta(date, { year: 'numeric', month: '2-digit', day: '2-digit' })
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(dayParts.find((part) => part.type === type)?.value ?? 1)
  const year = value('year')
  const month = value('month')
  const day = value('day')
  const dayOfYear = (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 0)) / 86_400_000

  const gamma = (2 * Math.PI * (dayOfYear - 1)) / 365
  const eqTime = 229.18 * (
    0.000075 +
    0.001868 * Math.cos(gamma) -
    0.032077 * Math.sin(gamma) -
    0.014615 * Math.cos(2 * gamma) -
    0.040849 * Math.sin(2 * gamma)
  )
  const declination =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma)

  const latRad = (LAT * Math.PI) / 180
  const cosHour = Math.cos((90.833 * Math.PI) / 180) /
    (Math.cos(latRad) * Math.cos(declination)) - Math.tan(latRad) * Math.tan(declination)
  const hourAngle = Math.acos(Math.max(-1, Math.min(1, cosHour)))
  const solarNoon = 720 - 4 * LON - eqTime
  const halfDay = 4 * ((hourAngle * 180) / Math.PI)

  return {
    sunrise: solarNoon - halfDay + TZ_OFFSET,
    sunset: solarNoon + halfDay + TZ_OFFSET,
  }
}

export function greetingFor(minutes: number, { sunrise, sunset }: SunTimes) {
  if (minutes >= 11 * 60 && minutes < 15 * 60) return 'afternoon'
  if (minutes >= 15 * 60 && minutes < sunset) return 'sore'
  if (minutes >= sunrise && minutes < 11 * 60) return 'morning'
  return 'night'
}
