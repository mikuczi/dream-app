// Invented people and their shared dreams, only bundled when the app is built with VITE_PEOPLE_PREVIEW=1
// (to look at people search and profiles without a database). Real builds read profiles/ and feed/.
import { publicCard, type FoundPerson } from '../lib/people'
import type { Dream, FeedPost } from '../types/dream'

const ago = (days: number) => new Date(Date.now() - days * 864e5).toISOString()

interface Seed { uid: string; name: string; username: string; photoURL?: string; sign?: string; dreams: Omit<FeedPost, 'authorId' | 'authorName' | 'dreamId' | 'visibility' | 'inStory'>[] }

const SEEDS: Seed[] = [
  { uid: 'pp-alicja', name: 'Alicja Nowak', username: 'alicja.sni', photoURL: '/photos/Alicja.png', sign: 'Pisces', dreams: [
    { id: 'pp-a1', title: 'The kitchen was a lake', transcript: 'I was back in the house I grew up in, but the kitchen was full of water up to my knees. The lamp over the table was still on and I kept carrying plates up the stairs.', tags: ['water', 'house'], mood: 'anxious', imageUrl: '/photos/night/water.jpg', createdAt: ago(1) },
    { id: 'pp-a2', title: 'Swimming to the attic', transcript: 'The sea came into an old house by the coast and I swam from room to room looking for the attic door. Everything was quiet under the water.', tags: ['sea', 'house'], mood: 'strange', imageUrl: '/photos/night/blue-hour/house.jpg', createdAt: ago(4) },
    { id: 'pp-a3', title: 'Above the rooftops', transcript: 'I lifted off the balcony and flew over the roofs of my street. The neighbours waved like it was normal.', tags: ['flying'], mood: 'joyful', imageUrl: '/photos/night/flying.jpg', createdAt: ago(9) },
    { id: 'pp-a4', title: 'Rain on the staircase', transcript: 'It was raining inside a staircase that never ended. I wanted to get to the top before it flooded.', tags: ['rain', 'stairs'], mood: 'anxious', imageUrl: '/photos/night/grain/water.jpg', createdAt: ago(15) },
  ] },
  { uid: 'pp-alek', name: 'Aleksander Wójcik', username: 'alek_w', sign: 'Leo', dreams: [
    { id: 'pp-k1', title: 'Late for a train that was a whale', transcript: 'I was running to the station, late again, and the train turned out to be a whale waiting at the platform.', tags: ['late', 'animal'], mood: 'strange', imageUrl: '/photos/night/city.jpg', createdAt: ago(2) },
  ] },
  { uid: 'pp-sofia', name: 'Sofia Marino', username: 'sofia.dreams', photoURL: '/photos/Sofia.png', sign: 'Scorpio', dreams: [
    { id: 'pp-s1', title: 'The glass ocean', transcript: 'I stood at the edge of an ocean made of glass. When I stepped in it broke into mirrors, each one showing a different me.', tags: ['water', 'mirror'], mood: 'strange', imageUrl: '/photos/night/paper-cut/water.jpg', createdAt: ago(1) },
    { id: 'pp-s2', title: 'Night swim with my sister', transcript: 'We swam out under the night sky and the stars were close enough to touch. The water was warm.', tags: ['water', 'stars'], mood: 'peaceful', imageUrl: '/photos/night/ember/water.jpg', createdAt: ago(6) },
    { id: 'pp-s3', title: 'A house with no doors', transcript: 'I walked around a white house looking for a way in. There were windows everywhere but not one door.', tags: ['house'], mood: 'anxious', imageUrl: '/photos/night/house.jpg', createdAt: ago(12) },
  ] },
  { uid: 'pp-justyna', name: 'Justyna Kamińska', username: 'justyna_k', photoURL: '/photos/Justyna.png', sign: 'Gemini', dreams: [
    { id: 'pp-j1', title: 'Storm made of music', transcript: 'Every lightning bolt was a note and the thunder was the bass. I stood in the storm with my arms open.', tags: ['storm', 'music'], mood: 'joyful', imageUrl: '/photos/night/grain/city.jpg', createdAt: ago(3) },
    { id: 'pp-j2', title: 'Horses in the car park', transcript: 'A herd of horses ran through the car park at work and nobody looked up from their phones.', tags: ['horses', 'work'], mood: 'strange', imageUrl: '/photos/night/horses.jpg', createdAt: ago(8) },
  ] },
  { uid: 'pp-karolina', name: 'Karolina Zając', username: 'karo.lucid', photoURL: '/photos/Karolina.png', sign: 'Leo', dreams: [
    { id: 'pp-c1', title: 'Flying over the city', transcript: 'I was flying above a city I did not know. The streets glowed amber and I could feel the cold wind.', tags: ['flying', 'city'], mood: 'joyful', imageUrl: '/photos/night/paper-cut/flying.jpg', createdAt: ago(2) },
    { id: 'pp-c2', title: 'The forest kept moving', transcript: 'Every time I looked back the forest had moved closer to the house. I was not scared, just curious.', tags: ['forest', 'house'], mood: 'strange', imageUrl: '/photos/night/forest.jpg', createdAt: ago(5) },
    { id: 'pp-c3', title: 'Lucid on the pier', transcript: 'I noticed my hands had seven fingers and knew I was dreaming. I walked off the end of the pier and floated over the water.', tags: ['lucid', 'water'], mood: 'peaceful', imageUrl: '/photos/night/blue-hour/water.jpg', createdAt: ago(10) },
    { id: 'pp-c4', title: 'Exam in the greenhouse', transcript: 'I had an exam in a greenhouse full of plants that whispered the answers, but in a language I did not know.', tags: ['exam'], mood: 'anxious', imageUrl: '/photos/night/grass.jpg', createdAt: ago(20) },
  ] },
  { uid: 'pp-marta', name: 'Marta Kowalska', username: 'marta_k', sign: 'Virgo', dreams: [
    { id: 'pp-m1', title: 'Chased through the library', transcript: 'Someone without a face chased me between the shelves. Every book I pulled out was blank.', tags: ['chased', 'books'], mood: 'scary', imageUrl: '/photos/night/papers.jpg', createdAt: ago(1) },
    { id: 'pp-m2', title: 'My teeth were pearls', transcript: 'My teeth fell out one by one but they were pearls, and I put them in my pocket to keep.', tags: ['teeth'], mood: 'strange', imageUrl: '/photos/night/mist.jpg', createdAt: ago(7) },
  ] },
  { uid: 'pp-manu', name: 'Manu Libongo', username: 'manulibongo', sign: 'Aries', dreams: [
    { id: 'pp-u1', title: 'The tide came into my flat', transcript: 'I opened the door of my flat and the sea was inside, calm and green. I swam to the window and saw the city from the water.', tags: ['water', 'house', 'city'], mood: 'peaceful', imageUrl: '/photos/night/ember/house.jpg', createdAt: ago(2) },
    { id: 'pp-u2', title: 'Falling up', transcript: 'I tripped on the street and fell upwards into the clouds, past planes and birds, and landed on a roof.', tags: ['falling', 'flying'], mood: 'joyful', imageUrl: '/photos/night/blue-hour/flying.jpg', createdAt: ago(11) },
  ] },
  { uid: 'pp-jan', name: 'Jan Mazur', username: 'janek', sign: 'Capricorn', dreams: [] },
  { uid: 'pp-maja', name: 'Maja Lewandowska', username: 'maja.moon', sign: 'Cancer', dreams: [
    { id: 'pp-y1', title: 'Moon in the bathtub', transcript: 'The moon was floating in my bathtub and the water was cold and silver. I was afraid to pull the plug.', tags: ['moon', 'water'], mood: 'strange', imageUrl: '/photos/night/bed.jpg', createdAt: ago(3) },
  ] },
  { uid: 'pp-mateo', name: 'Mateo Rossi', username: 'mateo.r', sign: 'Sagittarius', dreams: [
    { id: 'pp-t1', title: 'Lost in the airport', transcript: 'I was lost in an airport that kept getting bigger. Every gate led to another hall and my flight was leaving.', tags: ['airport', 'late'], mood: 'anxious', imageUrl: '/photos/night/grain/city.jpg', createdAt: ago(4) },
  ] },
]

export const POSTS: FeedPost[] = SEEDS.flatMap(s => s.dreams.map(d => ({
  ...d, dreamId: d.id, authorId: s.uid, authorName: s.name, authorPhoto: s.photoURL, visibility: 'public' as const, inStory: false,
})))

const asDreams = (posts: FeedPost[]) => posts.map(p => ({ ...p, visibility: 'public' }) as unknown as Dream)

/** Each person's card, built the same way the app builds real ones */
export const PEOPLE: (FoundPerson & { sign?: string })[] = SEEDS.map(s => {
  const card = publicCard(s, asDreams(POSTS.filter(p => p.authorId === s.uid)))
  return { uid: s.uid, name: s.name, username: s.username, photoURL: s.photoURL, sign: s.sign, dreams: card.dreams, themes: card.themes }
})
