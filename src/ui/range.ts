/** For `.range`: how much of a slider's track is lit, up to the middle of its handle, which is 1.5rem wide. */
export const fillTo = (value: number, min: number, max: number): string =>
  `calc(0.75rem + ${(value - min) / (max - min)} * (100% - 1.5rem))`
