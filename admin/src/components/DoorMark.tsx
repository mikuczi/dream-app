/** The logo: a lit door and its light on the floor. The same drawing as in the app (src/components/DoorMark.tsx). */
export const DoorMark = ({ size = 40 }: { size?: number }) => (
  <svg width={size / 2} height={size} viewBox="0 0 20 40" fill="currentColor" aria-hidden="true">
    <path d="M5 0h10v25H5z" />
    <path d="M5 27h10v2H5zM6 31h8v1.6H6zM7.2 34.6h5.6v1.2H7.2zM8.4 38h3.2v1H8.4z" opacity=".7" />
  </svg>
)
