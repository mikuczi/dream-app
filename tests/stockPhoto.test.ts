import test from 'node:test'
import assert from 'node:assert/strict'
import { ownPicture } from '../src/lib/stockPhoto.ts'

test('old stock photos are not a dream\'s own picture', () => {
  for (const url of ['/photos/Dream1.jpg', '/photos/dream11.jpg', 'https://speakwithdreams.vercel.app/photos/Dream4.jpg']) {
    assert.equal(ownPicture(url), undefined, url)
  }
  assert.equal(ownPicture(undefined), undefined)
})

test('real pictures stay, also the ones WhatsApp dreams keep in thumbnailUrl', () => {
  for (const url of ['https://x.public.blob.vercel-storage.com/dream-images/u1/d1-Xy12.png', '/photos/night/grain/water.jpg']) {
    assert.equal(ownPicture(url), url)
  }
})
