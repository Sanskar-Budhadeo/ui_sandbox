export interface PendingBodyMark { body_region: string; x_coordinate: number; y_coordinate: number }
/** Toggle by region while retaining the exact position and view of each mark. */
export function toggleBodyMark(marks: PendingBodyMark[], mark: PendingBodyMark): PendingBodyMark[] {
  return marks.some(m => m.body_region === mark.body_region)
    ? marks.filter(m => m.body_region !== mark.body_region)
    : [...marks, mark];
}