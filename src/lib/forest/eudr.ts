import type { Change } from './change';

/** Products must come from land that was not deforested after 31 December of this year. */
export const CUT_OFF_YEAR = 2020;
/** Above this share of hidden trees, or this pixel size, "no loss" would say too much. */
const MAX_HIDDEN_SHARE = 0.05;
const MAX_PIXEL_METRES = 40;

export type Finding = { kind: 'clear' | 'look' | 'unclear'; title: string; text: string };

/** What a comparison can say about the EUDR cut-off date. It never says that a plot complies. */
export function eudrFinding(
  { treeHa, hiddenHa }: Change,
  lossHa: number,
  beforeYear: number,
  resolution: number,
  threshold: number
): Finding {
  if (beforeYear !== CUT_OFF_YEAR) {
    return {
      kind: 'unclear',
      title: 'Not checked against the EUDR',
      text: `Set the first year to ${CUT_OFF_YEAR}, the year of the cut-off date, and compare again.`
    };
  }
  if (lossHa > 0) {
    return {
      kind: 'look',
      title: 'Needs a closer look',
      text: 'Trees were possibly lost after the 2020 images. Find out when, why and what the land is used for now.'
    };
  }
  if (!treeHa && !hiddenHa) {
    return {
      kind: 'unclear',
      title: 'No trees on the 2020 map',
      text: 'The tree-cover map shows no trees here, so there was nothing to compare. Maps can miss small or open forest.'
    };
  }
  if (hiddenHa / (treeHa + hiddenHa) > MAX_HIDDEN_SHARE || resolution > MAX_PIXEL_METRES) {
    return {
      kind: 'unclear',
      title: 'Not clear enough to say',
      text:
        resolution > MAX_PIXEL_METRES
          ? 'No loss was found, but the pixels are too large to show small clearings. Check a smaller area.'
          : 'No loss was found, but cloud hid part of the trees. Try another season.'
    };
  }
  return {
    kind: 'clear',
    title: 'No tree loss found',
    text: `No patch of 0.5 ha or more shows an NBR drop of at least ${threshold.toFixed(2)} since 2020.`
  };
}
