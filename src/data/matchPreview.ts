// Invented shared dreams, only bundled when the app is built with VITE_MATCH_PREVIEW=1 (to look at the design).
// Real builds read the public wall instead.
import type { FeedPost } from '../types/dream'

const ago = (days: number) => new Date(Date.now() - days * 864e5).toISOString()
const post = (p: Partial<FeedPost> & Pick<FeedPost, 'id' | 'authorId' | 'authorName' | 'title' | 'transcript'>): FeedPost => ({
  dreamId: p.id, tags: [], visibility: 'public', inStory: false, createdAt: ago(1), ...p,
})

export const PREVIEW_POSTS: FeedPost[] = [
  post({ id: 'mp-1', authorId: 'preview-ada', authorName: 'Ada (example)', title: 'The kitchen was a lake',
    transcript: 'I was back in the house I grew up in, but the kitchen was full of water up to my knees. The lamp over the table was still on. I kept carrying plates up the stairs so they wouldn’t get wet.',
    tags: ['water', 'house', 'stairs', 'lamp'], mood: 'anxious', imageUrl: '/photos/night/water.jpg', createdAt: ago(1) }),
  post({ id: 'mp-2', authorId: 'preview-tomek', authorName: 'Tomek (example)', title: 'Swimming to the attic',
    transcript: 'The sea came into an old house by the coast and I swam from room to room looking for the attic door. Everything was quiet under the water.',
    tags: ['sea', 'house', 'attic'], mood: 'strange', imageUrl: '/photos/night/house.jpg', createdAt: ago(3) }),
  post({ id: 'mp-3', authorId: 'preview-ines', authorName: 'Ines (example)', title: 'Rain on the staircase',
    transcript: 'It was raining inside a staircase that never ended. I wasn’t scared, I just wanted to get to the top before it flooded.',
    tags: ['stairs', 'rain'], mood: 'anxious', imageUrl: '/photos/night/city.jpg', createdAt: ago(6) }),
  post({ id: 'mp-4', authorId: 'preview-jan', authorName: 'Jan (example)', title: 'Horses in the car park',
    transcript: 'A herd of horses ran through the car park at work and nobody looked up from their phones.',
    tags: ['horses', 'work'], mood: 'strange', imageUrl: '/photos/night/horses.jpg', createdAt: ago(2) }),
]
