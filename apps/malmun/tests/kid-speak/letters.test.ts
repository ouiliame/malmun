import { expect, test } from 'vitest';
import { Letters, spell } from '../../src/ui/speak/letters';
const thumb = (keys: string) => { const l = new Letters(); let t = 0; for (const k of keys) { if (k === '|') { t += 5000; continue; } l.key(k === '_' ? ' ' : k, (t += 100)); } return l.text; };
test('천지인 under a thumb', () => { expect(thumb('ㅂㅂㅂㅣㆍㅇ')).toBe('빵'); expect(thumb('ㅂㅂㅂㅣㆍㅇ_ㅈㅡㆍㆍ')).toBe('빵 쥬'); expect(thumb('ㅇㆍㅡㅇㆍㅣ')).toBe('오어'); expect(thumb('ㅅㅣㄴㄴㅅㅅㅇㆍㅣ')).toBe('싫어'); expect(thumb('ㅇㆍㅣㅇㅇㅇㅇㅣㆍ')).toBe('어마'); expect(thumb('ㅇㆍㅣㅇㅇ|ㅇㅇㅣㆍ')).toBe('엄마'); expect(thumb('ㅁ')).toBe('ㅁ'); expect(thumb('ㅈㅡㆍㆍㅣ')).toBe('줘'); expect(thumb('ㄱㆍㅡㅣㆍㅣ')).toBe('괘'); expect(thumb('ㅇㆍㆍㅣ')).toBe('여'); });
test('two sticks', () => { const l = new Letters(); l.key('ㅈ', 0); l.vowel('ㅜ'); l.vowel('ㅓ'); expect(l.text).toBe('줘'); l.key(' ', 1); l.key('ㅇ', 2); l.vowel('ㅓ'); l.key('ㅂ', 3); l.key('ㅅ', 4); expect(l.text).toBe('줘 없'); l.key('ㅇ', 5); l.vowel('ㅓ'); expect(l.text).toBe('줘 없어'); l.back(); l.back(); l.back(); expect(l.text).toBe('줘 업'); });
test('taking up a word and going on', () => { const l = new Letters(); l.set('싫'); l.key('ㅇ', 0); l.vowel('ㅓ'); expect(l.text).toBe('싫어'); l.set('각'); l.vowel('ㅏ'); expect(l.text).toBe('가가'); });
test('spelling', () => { expect(spell('빵').startsWith(spell('빠'))).toBe(true); expect(spell('많')).toBe('ㅁㅏㄴㅎ'); });
