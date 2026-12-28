/**
 * The looks a dream picture can have. People choose one in onboarding and can change it in Settings.
 * The words that make each look are on the server (backend/pictureStyles.js); the ids must match.
 * The choice only shows when there are at least two.
 */
export interface PictureStyle {
  id: string
  /** One or two words, sentence case */
  name: string
  /** An example picture, 4:5 */
  picture: string
}

export const PICTURE_STYLES: PictureStyle[] = [
  { id: 'blue-hour', name: 'Blue hour', picture: '/photos/styles/blue-hour.jpg' },
  { id: 'ember', name: 'Ember', picture: '/photos/styles/ember.jpg' },
  { id: 'paper-cut', name: 'Paper cut', picture: '/photos/styles/paper-cut.jpg' },
  { id: 'grain', name: 'Grain', picture: '/photos/styles/grain.jpg' },
]

export const canChooseStyle = PICTURE_STYLES.length > 1
