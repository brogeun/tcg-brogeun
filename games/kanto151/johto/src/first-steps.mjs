// Session-only welcome guidance. This object never belongs to the expedition save.
export function createFirstSteps() {
  return {guide: false, rest: false, travel: false};
}

export function recordFirstStep(progress, {type, region, destination, succeeded = true} = {}) {
  if (!succeeded || region !== 'dawn') return progress;
  const key = type === 'guide-talk' ? 'guide' : type === 'harbor-rest' ? 'rest' : type === 'portal-travel' && destination === 'wakaba' ? 'travel' : null;
  return key && !progress[key] ? {...progress, [key]: true} : progress;
}

export function firstStepsGuidance(progress, region) {
  if (region !== 'dawn' && !(region === 'wakaba' && progress.travel)) return null;
  const current = progress.travel ? null : !progress.guide ? 'guide' : !progress.rest ? 'rest' : 'travel';
  const steps = [
    {id: 'guide', label: '안내인', done: progress.guide},
    {id: 'rest', label: '쉼터', optional: true, done: progress.rest},
    {id: 'travel', label: '연두 포털', done: progress.travel},
  ].map(step => ({...step, current: step.id === current}));
  if (progress.travel) return {
    steps, title: region === 'wakaba' ? '연두마을에 도착했어요' : '익숙해진 첫 선착장',
    body: region === 'wakaba' ? '부두에서 북쪽 길을 따라 작은 연두마을과 공박사 연구소로 가 보세요. 마을 서쪽으로 넓은 초원이 펼쳐집니다.' : '안내인과 쉼터를 다시 둘러봐도 좋아요. 푸른 포털은 연두마을로 이어집니다.',
    hint: '쉼터는 선택 활동이에요. 원할 때 쉬어 가세요.',
  };
  if (current === 'guide') return {
    steps, title: '안내인에게 인사해요',
    body: '나무 부두를 따라 마당으로 올라와 항구 안내인과 대화해 보세요.',
    hint: '안내는 초록 표식 · 마을 이동은 푸른 포털',
  };
  if (current === 'rest') return {
    steps, title: '잠깐 쉬어 가도 좋아요',
    body: '마당 왼쪽의 쉬어 가는 집에서 친구들과 쉬고 볼을 보충할 수 있어요.',
    hint: '쉼터는 선택이에요. 북쪽 푸른 포털로 바로 가도 돼요.',
  };
  return {
    steps, title: '푸른 포털로 연두마을에 가요',
    body: '북쪽 숲길의 연두마을 포털 가까이에서 E 또는 마을 이동을 눌러 주세요.',
    hint: '포털에 서기만 해서는 이동하지 않아요.',
  };
}
