import { useCallback, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Scene, type Clock } from "./Scene";
import { STAGES, STARTS, TOTAL } from "./timeline";

export function Viewer() {
  const clock = useRef<Clock>({ t: Number(new URLSearchParams(window.location.search).get("t") ?? 0) || 0, playing: true, speed: 1 });
  const [stage, setStage] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);

  const jump = (i: number) => { clock.current.t = STARTS[i]! + 0.001; clock.current.playing = true; setPlaying(true); setStage(i); };
  const toggle = () => { if (clock.current.t >= TOTAL) clock.current.t = 0; clock.current.playing = !clock.current.playing; setPlaying(clock.current.playing); };
  const s = STAGES[stage]!;

  return (
    <div className="relative h-screen w-full overflow-hidden bg-[#efe6d6] text-[#2a211b]" {...(ready ? { "data-scene-ready": "" } : {})}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [6.5, 4.6, 7.5], fov: 38 }}>
        <Scene clock={clock} onStage={setStage} onReady={onReady} />
      </Canvas>

      <header className="pointer-events-none absolute inset-x-0 top-0 p-5 sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#b0532b]">Navoiy viloyati · Yashil texnologiya</p>
        <h1 className="mt-2 max-w-xl font-display text-2xl leading-tight sm:text-4xl">Bioko‘mir asosidagi quyosh bug‘latgichi qanday yig‘iladi</h1>
      </header>

      <aside className="absolute bottom-0 left-0 right-0 p-4 sm:bottom-6 sm:left-8 sm:right-auto sm:w-[420px] sm:p-0">
        <div className="rounded-2xl border border-white/60 bg-white/70 p-5 shadow-xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-5xl leading-none text-[#b0532b]">{String(stage + 1).padStart(2, "0")}</span>
            <button onClick={toggle} className="rounded-full bg-[#2a211b] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#b0532b]">
              {playing ? "Pauza" : "Davom etish"}
            </button>
          </div>
          <h2 className="mt-3 text-lg font-semibold">{s.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-[#5a4a3e]">{s.text}</p>
          <div className="mt-4 flex gap-1.5">
            {STAGES.map((st, i) => (
              <button key={st.id} onClick={() => jump(i)} title={st.title} aria-label={st.title}
                className={`h-2 flex-1 rounded-full transition ${i < stage ? "bg-[#b0532b]/60" : i === stage ? "bg-[#b0532b]" : "bg-[#2a211b]/15 hover:bg-[#2a211b]/30"}`} />
            ))}
          </div>
          <button onClick={() => jump(0)} className="mt-3 text-xs font-medium text-[#5a4a3e] underline-offset-4 hover:underline">Boshidan ko‘rish</button>
        </div>
      </aside>

      <div className="pointer-events-none absolute right-8 top-8 hidden text-right text-xs text-[#5a4a3e] lg:block">
        <p className="font-display text-3xl text-[#2a211b]">4,2–9,4 l/m²</p>
        <p>kuniga chuchuk suv</p>
        <p className="mt-3 font-display text-3xl text-[#2a211b]">&gt;99 %</p>
        <p>tuzlarni ushlab qolish</p>
        <p className="mt-6">Aylantirish uchun sichqoncha bilan torting</p>
      </div>
    </div>
  );
}
