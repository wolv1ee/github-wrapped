// The DevWrapped mark: four contribution squares, the same as the favicon and link preview image.
// Decorative everywhere it appears, so screen readers skip it.
export function Mark() {
  return <span className="mark" aria-hidden><i /><i /><i /><i /></span>;
}
