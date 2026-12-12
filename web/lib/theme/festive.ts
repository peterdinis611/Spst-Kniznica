/** Advent through Three Kings (1 Dec – 6 Jan). */
export function isFestiveSeason(date = new Date()): boolean {
  const month = date.getMonth();
  const day = date.getDate();
  return month === 11 || (month === 0 && day <= 6);
}
