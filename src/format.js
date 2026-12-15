// 指標の表示名と表示形式
export const LABELS = {
  tempoRatio: 'テンポ比（バック:ダウン）',
  headSway: '頭のブレ',
  spineChange: '前傾角の変化',
  xFactor: '肩と腰の捻転差',
};

export function formatMetric(key, v) {
  switch (key) {
    case 'tempoRatio': return `${v.toFixed(1)} : 1`;
    case 'headSway': return `肩幅の${v.toFixed(2)}倍`;
    case 'spineChange': return `${v >= 0 ? '+' : ''}${v.toFixed(1)}°`;
    case 'xFactor': return `${Math.round(v)}°`;
    default: return String(v);
  }
}
