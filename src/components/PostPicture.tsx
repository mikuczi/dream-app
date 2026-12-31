import { behindPicture, pictureIn } from '../lib/feedPicture'
import { DreamPictures } from './DreamPictures'
import { LazyPicture } from './LazyPicture'
import './PostPicture.css'

/** The picture of a shared dream, 4:5 from edge to edge. More than one: swipe through them. */
export function PostPicture({ visual, more = [] }: { visual: string; more?: string[] }) {
  const first = pictureIn(visual)
  if (!first) return null
  return (
    <div className="post-picture" style={{ background: behindPicture(visual) }}>
      {more.length > 0 ? <DreamPictures pictures={[first, ...more]} /> : <LazyPicture src={first} />}
    </div>
  )
}
