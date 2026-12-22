export function googleEarthUrl(lat: number, lng: number): string {
  const latitude = Number(lat).toFixed(8);
  const longitude = Number(lng).toFixed(8);
  return `https://earth.google.com/web/@${latitude},${longitude},35a,430d,35y,0h,45t,0r`;
}

export function google3dTilesConfigured(apiKey: string | undefined | null): boolean {
  return Boolean(apiKey && apiKey.trim().length > 8);
}
