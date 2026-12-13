/**
 * The classic MapleStory maple leaf, drawn wherever the theme shows its mark.
 *
 * This is the six-lobed leaf from the 2005 MapleStory wordmark — the shape
 * players recognise as the game's mark, unlike a generic emoji leaf. The
 * geometry comes from the public-domain `MapleStory.svg` on Wikimedia Commons
 * (PD-simple: the wordmark sits below the threshold of originality). MapleStory
 * itself is a Nexon trademark, so the mark only labels this fan theme and the
 * artwork notice in the README still applies.
 *
 * `LEAF_PATH` keeps the wordmark's own coordinates. `LEAF_VIEWBOX` crops a
 * square around the leaf alone, and `LEAF_TRANSFORM` carries the two nested
 * transforms the path was authored under, so the path stays verbatim instead of
 * being hand-rescaled.
 */
export const LEAF_PATH =
  'M452.65,34.9c2.17,4.767,2.02,10.017-0.45,15.75l4.7-3.80c3.97-3.90,7.97-9.333,12-16.30l2.05-2.55c1.67-1.200,3.25-0.417,4.75,2.35-4.83,9.633-12.1,17.50-21.8,23.60l5.45,0.35c4.17,1.033,7.78,3.65,10.85,7.85-5.07-1.767-8.93-1.40-11.6,1.10l6.5,6.15c4.43,5.6,6.87,12.3,7.3,20.1,0.7,13.27,1.48,23.07,2.35,29.4-0.07-0.73-4.88-5.45-14.45-14.15-4.63-4.33-8.12-10.183-10.45-17.55l1.40,5.1c0.70,4.467,0.52,9.40-0.55,14.8-2,9.7-7.7,19.63-17.1,29.8-7.03,7.70-11.77,12.48-14.2,14.35,1.43-4.63,2.4-8.28,2.9-10.95,0.90-4.63,1.08-10.13,0.55-16.5-0.67-8.4-0.88-14.25-0.65-17.55,0.4-6.967,2.17-13.117,5.3-18.45-2.33,3.7-6.42,7.183-12.25,10.45-11.63,6.67-26.10,9.08-43.40,7.25l-21.05-1,8.6-3.6c6.93-4.133,13.57-10.417,19.9-18.85,1.73-2.294,4.40-4.243,7.70-6.600,7.90-5.167,18.25-8.917,28.15-8.350-3.20-0.3-6.95-1.233-11.25-2.8-9.23-3.333-17-8.650-23.3-15.95-7.47-8.10-16.23-13.717-26.3-16.85l31.8,0.45c15.77-0.400,27.88,3.033,36.35,10.30-4.30-4.733-7.33-12.317-9.10-22.75-0.77-4.200-3.07-8.917-6.90-14.15l10.40,5.75c7.87,3.967,13.40,7.367,16.60,10.2,6.23,5.533,9.93,12.6,11.10,21.2,3.23-2.067,4.58-6.367,4.05-12.9l4.05,5.3z'
/** A square crop around the leaf alone, in wordmark coordinates. */
export const LEAF_VIEWBOX = '103.8973 -0.2557 49.5903 49.5903'
/** The nested transforms the wordmark authored the path under. */
export const LEAF_TRANSFORM =
  'matrix(0.313972 0 0 0.313972 -29.0592 -8.17945) translate(89.2536 26.0263)'
/** MapleStory's classic leaf red. */
export const LEAF_COLOR = '#C1170C'
/** The classic red only reaches ~2.9:1 on a dark panel, so the dark scheme uses
 * a lightened red that keeps the same hue at ~4.8:1. */
export const LEAF_COLOR_NIGHT = '#E8513A'
