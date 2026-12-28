/**
 * The looks people can choose for their dream pictures. The app's list is src/data/pictureStyles.ts; the ids must match.
 * Each look is the part of the prompt that says how the picture is made, never what is in it.
 */
export const DEFAULT_LOOK = [
  'Photograph on 35mm colour film, fine organic grain, soft night light from one source inside the scene (a lamp, a window, the moon),',
  'deep blue-black shadows, warm cream highlights, muted colour, real textures, slightly unreal proportions as in a dream.',
  'Not a 3D render, not a cartoon, no neon, no haze.',
].join(' ')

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
    'Surreal poster illustration painted in gouache and dry brush on old paper: big flat shapes with clean curved edges and almost no depth, seen close up and cropped by the edges of the picture.',
    'One huge dark shape, an object, a place or an animal from the dream and never a person, fills about half of the frame, black in the middle and deep oxblood red towards its faintly glowing edges, against one plain warm ground, either cream paper or marigold yellow.',
    'The strange part of the dream becomes one impossible image that takes a second look: the outline of one thing is also the outline of another, or one thing sits exactly inside another, shown calmly.',
    'Still, everything is recognisable at a glance, and one single detail is painted carefully, with real volume.',
    // People stay light on purpose: black figures with round pale eyes look like a racist caricature.
    'People are large simple shapes in plain clothes, filled with a soft mottled fade from dusty teal to peach, never black, the face turned away or left blank. Only an animal or creature named in the dream may have an eye, round and wide open with a pale ring.',
    'One small accent of flame orange or warm red.',
    'Heavy printed grain, worn ink, specks and fine scratches all over.',
    'Uncanny but quiet, nothing that looks like blood. Not a photograph, not a 3D render, not a cartoon, not smooth vector art, no outlines, no pattern, no clutter.',
  ].join(' '),
  'paper-cut': [
    'Bold modern graphic picture in exactly two flat colours, near-black ink and warm cream, like large shapes cut from paper with a knife.',
    'Seen close: one huge solid black shape with smooth, heavy, simplified curves fills about two thirds of the picture and runs off its edge. The ground behind it is either empty cream, or flat black crossed by one large straight-edged field of cream, like light falling through an open door.',
    'Show only two or three things from the dream, very large, and leave the scenery out.',
    'Inside the black, form is drawn only with a few long hair-thin cream lines, almost one unbroken line: a fold, a cuff, a handle, an edge.',
    'One quiet impossible idea carries the picture: something from the dream is limp, folded, peeled back, missing a piece or far too big, as if that were normal.',
    // Keep the clothes and the natural posture: without them the black figures came out bare and ape-like.
    'If the dream names people, they are elegant and dignified, with natural human proportions and posture, wearing a coat, a dress or a shirt and trousers whose collar, sleeves and hem are drawn in cream hairlines; the face is turned away or only a thin line for the nose and a closed eye. If the dream names nobody, there is nobody.',
    'Everything is recognisable at a glance: even cropped, each thing keeps the parts that tell what it is.',
    'Perfectly flat: no shading, no gradient, no texture, no grey, no third colour. Not a storybook silhouette, no swirls, no ornament, no frame, no poster layout, no small marks.',
  ].join(' '),
  grain: [
    'Black and white picture made only of fine grain, like sprayed ink, stippling or a worn photocopy, with very high contrast.',
    'White shapes glow on an empty black ground. Show only two or three things from the dream, large, the main one about half the height of the picture.',
    'Every shape is a plain silhouette, solid blown-out white in the middle without any inner detail, slightly out of focus, breaking up into loose dots at its edges as if it were fading while you look.',
    'The one thing that moves or matters most in the dream appears three to five times in a row, each copy fainter and more scattered, until the last is only drifting dust.',
    'Water, wind, ground or light may be drawn as a few flowing lines of dots.',
    'If the dream names people, they are soft silhouettes in ordinary clothes, without faces or eyes; if it names nobody, there is nobody.',
    'Everything is still recognisable at a glance. Lots of empty black. No clean outlines, no smooth grey, no colour, no frame.',
  ].join(' '),
}

/** Drawn or painted looks. The rest are photographs, and the prompt around them talks about a camera. */
const DRAWN = new Set(['ember', 'paper-cut', 'grain'])
export const isDrawn = id => DRAWN.has(id)

export const isStyle = (id, looks = LOOKS) => typeof id === 'string' && Object.hasOwn(looks, id)
export const lookFor = (id, looks = LOOKS) => (isStyle(id, looks) ? looks[id] : DEFAULT_LOOK)
