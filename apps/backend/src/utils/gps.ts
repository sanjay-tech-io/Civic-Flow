export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = 6371000, toRad = (v: number) => (v * Math.PI) / 180
  const dLat = toRad(bLat - aLat), dLng = toRad(bLng - aLng)
  const x = Math.sin(dLat/2)**2 + Math.cos(toRad(aLat))*Math.cos(toRad(bLat))*Math.sin(dLng/2)**2
  return 2 * r * Math.atan2(Math.sqrt(x), Math.sqrt(1-x))
}
