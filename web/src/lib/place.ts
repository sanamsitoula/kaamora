/** The API holds back the street address until work is confirmed; the area is always known. */
export function formatPlace({ address, zone_name }: { address: string | null; zone_name: string }): string {
  return address ? `${address}, ${zone_name}` : zone_name;
}
