// srcset d'une image et de ses variantes réduites (<nom>-<largeur>.webp, à côté de l'original,
// produites par scripts/variantes.py) : le navigateur prend la plus légère qui reste nette.
export function srcSet(src, fullWidth, widths) {
  const base = src.replace(/\.webp$/, '');
  return [...widths.map((width) => `${base}-${width}.webp ${width}w`), `${src} ${fullWidth}w`].join(', ');
}
