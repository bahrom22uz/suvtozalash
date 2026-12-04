export type Stage = { id: string; title: string; text: string; dur: number };

export const STAGES: Stage[] = [
  { id: "biochar", title: "Bioko‘mir olish", text: "Paxta poyasi pechga yuklanadi va inert muhitda 400–800 °C da piroliz qilinadi. Natijada qora, g‘ovak bioko‘mir hosil bo‘ladi.", dur: 7 },
  { id: "basin", title: "Sho‘r suv idishi", text: "Qurilma asosi — sho‘r yer osti suvi quyiladigan ochiq idish o‘rnatiladi.", dur: 4 },
  { id: "water", title: "Sho‘r suv quyiladi", text: "Quduqdan olingan minerallashgan suv idishga to‘ldiriladi.", dur: 4 },
  { id: "foam", title: "Issiqlik izolyatsiyasi", text: "Suzuvchi ko‘pik asos issiqlikning pastdagi suvga tarqalishini to‘sadi.", dur: 4 },
  { id: "wick", title: "Gidrofil qatlam", text: "Kapillyar mato asosni o‘raydi va uchlari suvga tushib, sho‘r suvni yuzaga uzluksiz yetkazadi.", dur: 4.5 },
  { id: "char", title: "Fototermik qatlam", text: "Bioko‘mir qatlami gidrofil mato ustiga yotqiziladi — u quyosh nurini yutib issiqlikka aylantiradi.", dur: 4.5 },
  { id: "glass", title: "Shaffof qoplama", text: "Ikki qiyalikli shisha qopqoq o‘rnatiladi: bug‘ uning ichki yuzasida kondensatsiyalanadi.", dur: 4.5 },
  { id: "gutter", title: "Kondensat tarnovlari", text: "Qopqoq chetlariga tarnovlar va chuchuk suv yig‘ish idishi ulanadi.", dur: 4 },
  { id: "run", title: "Qurilma ishlamoqda", text: "Quyosh nuri bioko‘mirni qizdiradi, bug‘ ko‘tariladi, shishada tomchilar hosil bo‘lib, chuchuk suv idishga oqadi. Tuzlar qoldiqda qoladi (>99 %).", dur: 10 },
];

export const STARTS = STAGES.reduce<number[]>((a, s, i) => (a.push(i === 0 ? 0 : a[i - 1]! + STAGES[i - 1]!.dur), a), []);
export const TOTAL = STARTS[STARTS.length - 1]! + STAGES[STAGES.length - 1]!.dur;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (x: number) => { const t = clamp01(x); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOutBack = (x: number) => { const t = clamp01(x); const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

/** progress 0..1 of stage `id` at time t, using a sub-window [a,b] of the stage */
export function stageP(id: string, t: number, a = 0, b = 1) {
  const i = STAGES.findIndex((s) => s.id === id);
  const s = STARTS[i]! + STAGES[i]!.dur * a;
  const e = STARTS[i]! + STAGES[i]!.dur * b;
  return clamp01((t - s) / (e - s));
}

export function stageAt(t: number) {
  let i = 0;
  for (let k = 0; k < STARTS.length; k++) if (t >= STARTS[k]!) i = k;
  return i;
}
