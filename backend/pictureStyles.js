/**
 * The looks people can choose for their dream pictures. The app's list is src/data/pictureStyles.ts; the ids must match.
 * Each look is the part of the prompt that says how the picture is made, never what is in it.
 * Dream pictures are abstract: a few large shapes in the look the dreamer chose, never something that could pass for a photograph.
 */

/** For somebody who hasn't chosen a look. The app has the same one (src/data/pictureStyles.ts). */
export const FALLBACK = 'grain'

/** @type {Record<string, string>} id → look */
export const LOOKS = {
  'blue-hour': [
    'Surreal staged photograph on medium-format colour slide film with visible grain: graphic, frontal and still, like a stage set built in the open at night.',
    'One clear subject near the centre, about half the height of the frame, alone in a wide setting stripped to a few simple shapes; the strange part of the dream is shown plainly, as if it were ordinary.',
    'Behind it a smooth deep ultramarine that falls to black at the top, sometimes with one soft cloud, drifting smoke or a band of vermilion dusk along the horizon.',
    'The subject is the brightest thing in the picture, almost all in one pure colour, chalk white, vermilion or soft pink, lit hard from the front by a single flash, with a crisp shadow.',
    'The ground is one rich texture you could touch, in moss green, deep blue or sand.',
    'A slow shutter smears whatever moves, so cloth, hair, grass and water draw long soft lines.',
    'Faces stay hidden: turned away, in shadow or blurred. Calm and a little uncanny.',
    'Not a 3D render, not an illustration, no neon, no lens flare, no clutter.',
  ].join(' '),
  ember: [
    'Abstract poster painted in gouache and dry brush on old paper: only three or four big flat shapes with clean curved edges and no depth, seen very close and cropped by the edges of the picture.',
    'One huge dark shape, taken from an object, a place or an animal in the dream and never from a person, fills about half of the frame, black in the middle and deep oxblood red towards its faintly glowing edges, against one plain warm ground, either cream paper or marigold yellow.',
    'The strange part of the dream becomes one calm impossible fit: the outline of one thing is also the outline of another, or one shape sits exactly inside another.',
    'One other shape carries a soft mottled fade from dusty teal to peach.',
    // People stay light on purpose: black figures with round pale eyes look like a racist caricature.
    'If the dream names people, at most one appears, and it is that fading shape: a single simple outline in a loose plain garment, seen from behind, light and never black, without a face. No eyes anywhere in the picture.',
    'One small accent of flame orange or warm red.',
    'Heavy printed grain, worn ink, specks and fine scratches all over.',
    'Uncanny but quiet, nothing that looks like blood. Not a cartoon, not smooth vector art, no outlines, no pattern.',
  ].join(' '),
  'paper-cut': [
    'Abstract composition in exactly two flat colours, near-black ink and warm cream: two or three very large shapes cut from paper with a knife, with smooth, heavy, simplified curves, running off the edges of the picture.',
    'The empty shape between them matters as much as the shapes themselves. About half of the picture is black.',
    'One shape is a thing from the dream cut down to its simplest outline; the others are only curves or straight fields, like light falling through an open door.',
    'At most three long hair-thin cream lines run through the black.',
    'One quiet impossible idea carries the picture: something is folded, missing a piece, or far too big, as if that were normal.',
    // Keep the clothes and the natural posture: without them the black figures came out bare and ape-like.
    'If the dream names people, at most one appears: elegant and dignified, with natural human proportions and posture, in a long coat or dress that falls as one large curve, collar and sleeve drawn in cream hairlines, the face turned away. If the dream names nobody, there is nobody.',
    'Perfectly flat: no shading, no gradient, no texture, no grey, no third colour. Not a storybook silhouette, no swirls, no ornament, no frame, and nothing in the picture is small.',
  ].join(' '),
  grain: [
    'Abstract black and white picture made only of fine grain, like sprayed ink, stippling or a worn photocopy, with very high contrast.',
    'One or two white shapes glow on an empty black ground, the main one about half the height of the picture.',
    'Every shape is a plain silhouette, solid blown-out white in the middle without any inner detail, out of focus, breaking up into loose dots at its edges as if it were fading while you look.',
    'The one thing that moves or matters most in the dream appears three to five times in a row, each copy fainter and more scattered, until the last is only drifting dust.',
    'Water, wind, ground or light may be a few flowing lines of dots.',
    'If the dream names people, at most one appears, as a soft silhouette in ordinary clothes, without a face or eyes; if it names nobody, there is nobody.',
    'Most of the picture is empty black. No clean outlines, no smooth grey, no colour, no frame.',
  ].join(' '),
}

/** The one look made as a staged photograph: the prompt around it talks about a camera. */
const STAGED = new Set(['blue-hour'])
export const isStaged = id => STAGED.has(id)

export const isStyle = (id, looks = LOOKS) => typeof id === 'string' && Object.hasOwn(looks, id)
export const lookFor = (id, looks = LOOKS) => looks[isStyle(id, looks) ? id : FALLBACK]
