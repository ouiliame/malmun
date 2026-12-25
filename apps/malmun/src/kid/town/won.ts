const DIGIT = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
/** 1800 as it is said: 천팔백 원. */
export function won(n: number): string { let s = ''; for (const [v, w] of [[10000, '만'], [1000, '천'], [100, '백'], [10, '십']] as const) { const d = Math.floor(n / v) % 10; if (d) s += (d > 1 ? DIGIT[d] : '') + w; } return `${s || '영'} 원`; }
