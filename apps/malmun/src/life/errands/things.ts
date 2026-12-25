import type { ItemType, Registry } from '../../core';
/** Objects that only exist because something happened. Goods belong to src/life/work. */
export function things(reg: Registry): void {
  const ko = reg.sim.city === 'yunpo', item = (id: string, text: string, fr: string, en: string, size: [number, number, number], tags = '', price = 0): ItemType => ({ id, concept: `item.${id}`, name: { text: ko ? text : fr, en }, price, unit: 'piece', size, tags: ['errand', ...tags.split(' ').filter(Boolean)] });
  const list = [
    item('wallet', '지갑', 'portefeuille', 'wallet', [0.11, 0.02, 0.09]), item('glove', '장갑 한 짝', 'gant rouge', 'red glove', [0.1, 0.03, 0.16]), item('parcel', '택배 상자', 'colis', 'parcel', [0.36, 0.24, 0.28]),
    item('id_photo', '증명사진', 'photo d’identité', 'passport photo', [0.04, 0.01, 0.05], 'paper', ko ? 10000 : 800), item('home_proof', '거주 확인서', 'attestation de domicile', 'proof of address', [0.21, 0.01, 0.3], 'paper'), item('letter', '편지', 'courrier', 'letter', [0.22, 0.01, 0.11], 'paper'),
    item('residence_card', '외국인등록증', 'titre de séjour', 'residence card', [0.09, 0.01, 0.05], 'paper'), item('kimjang_kimchi', '갓 담근 김장 김치', 'kimchi', 'fresh winter kimchi', [0.24, 0.2, 0.24], 'gift'), item('new_wine', '새 포도주', 'bouteille de vin nouveau', 'bottle of new wine', [0.08, 0.32, 0.08], 'gift alcohol'),
  ];
  reg.items(list); reg.concepts(list.map(i => ({ id: i.concept, en: i.name.en })));
}
