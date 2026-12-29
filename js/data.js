// Names that the voice teaches, and small helpers. The tools read the ids and the three names from this file: keep the form of the lines.
export const NAMES = [
  { id: 'squirrel', en: 'Squirrel', ko: '다람쥐', zh: '松鼠' },
  { id: 'bird', en: 'Bluebird', ko: '파랑새', zh: '蓝鸟' },
  { id: 'hedgehog', en: 'Hedgehog', ko: '고슴도치', zh: '刺猬' },
  { id: 'bee', en: 'Bee', ko: '꿀벌', zh: '蜜蜂' },
  { id: 'butterfly', en: 'Butterfly', ko: '나비', zh: '蝴蝶' },
  { id: 'acorn', en: 'Acorn', ko: '도토리', zh: '橡果' },
  { id: 'basket', en: 'Basket', ko: '바구니', zh: '篮子' },
  { id: 'leaves', en: 'Leaves', ko: '나뭇잎', zh: '树叶' },
  { id: 'pot', en: 'Pot', ko: '항아리', zh: '罐子' },
  { id: 'flower', en: 'Flower', ko: '꽃', zh: '花' },
  { id: 'mushroom', en: 'Mushroom', ko: '버섯', zh: '蘑菇' },
  { id: 'happy', en: 'Happy', ko: '기뻐', zh: '开心' },
  { id: 'sad', en: 'Sad', ko: '슬퍼', zh: '难过' },
  { id: 'scared', en: 'Scared', ko: '무서워', zh: '害怕' },
  { id: 'surprised', en: 'Surprised', ko: '놀랐어', zh: '吃惊' },
];
export const BY = Object.fromEntries(NAMES.map((n) => [n.id, n]));
export const pick = (l) => l[(Math.random() * l.length) | 0];
export const shuffle = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
