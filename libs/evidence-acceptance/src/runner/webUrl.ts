export function webUrl(href: string, base?: string): URL {
  const url = new URL(href, base);
  if (
    /[{}\\\s]/.test(href) ||
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.hash ||
    href.includes('#')
  )
    throw new Error('Expected an HTTP(S) URI without credentials or fragment');
  return url;
}
