export function getJohtoEligibility(save) {
  let registered = 0;
  for (let id = 1; id <= 151; id++) {
    if (save?.dex?.[id]?.caught === true) registered++;
  }
  const mewtwoCaught = Array.isArray(save?.bosses) && save.bosses.includes(150);
  return {eligible: registered === 151 && mewtwoCaught, registered, total: 151, mewtwoCaught};
}
