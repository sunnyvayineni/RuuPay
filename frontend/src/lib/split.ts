/**
 * Shares a bill fairly, to the paisa. What cannot be divided goes to me if I pay a share too, and otherwise to
 * the first people. Returns what each of the others pays, in rupees.
 */
export function split(total: number, others: number, withMe: boolean) {
  const paise = Math.round(total * 100);
  const share = Math.floor(paise / (others + (withMe ? 1 : 0)));
  const rest = withMe ? 0 : paise - share * others;
  return Array.from({ length: others }, (_, index) => (share + (index < rest ? 1 : 0)) / 100);
}
