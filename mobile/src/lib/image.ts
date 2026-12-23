// Las tiendas VTEX achican la foto si se les pide: de 120 KB a 10 KB
export function thumbnail(url: string, size: number): string {
  return url.replace(
    /(vteximg\.com\.br\/arquivos\/ids\/\d+)\//,
    `$1-${size}-${size}/`,
  );
}
