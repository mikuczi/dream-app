/** A dream's picture in a list. Fetched when it comes near the screen, so a long list doesn't load every picture at once. */
export function LazyPicture({ src }: { src: string }) {
  return <img src={src} alt="" loading="lazy" decoding="async" onError={e => { e.currentTarget.hidden = true }} />
}
