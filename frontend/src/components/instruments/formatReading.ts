// Keep the same rounding and digit grouping on the axes and instruments.
export function formatReading(value: number, precision: number) {
  return value.toFixed(precision).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
