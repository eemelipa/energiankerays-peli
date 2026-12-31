// Prefer the board under the finger. Repeated strikes continue along the row.
export function fasten(nailed, tapped, strikes = 1) {
  const result = [...nailed];
  for (let step = 0; step < result.length && strikes > 0; step++) {
    const index = (tapped + step) % result.length;
    if (result[index]) continue;
    result[index] = true;
    strikes--;
  }
  return { nailed: result, complete: result.length === 4 && result.every(Boolean) };
}
