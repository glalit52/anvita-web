"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";

export function WorkloadPlanner() {
  const [volume, setVolume] = useState("");
  const [minutes, setMinutes] = useState("");
  const [share, setShare] = useState(50);
  const count = Number(volume);
  const duration = Number(minutes);
  const hours = count * duration * share / 6000;
  const valid = volume !== "" && minutes !== "" && Number.isSafeInteger(count) && count >= 0 && duration >= 0 && Number.isFinite(hours);
  const input = "mt-2 block w-full rounded-lg border border-[#c6c9db] bg-white px-3 py-2 text-base text-[#171937]";

  return (
    <section id="planner" aria-labelledby="planner-title" className="scroll-mt-6 rounded-3xl bg-[#f6f6fc] p-6 text-[#171937] shadow-2xl sm:p-8">
      <SlidersHorizontal aria-hidden className="mb-5 size-6 text-[#5a49bf]" />
      <h2 id="planner-title" className="text-2xl font-semibold tracking-tight">Workload planner</h2>
      <p className="mt-2 text-sm leading-relaxed text-[#555970]">Estimate the time your team could recover from one recurring task.</p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <label className="text-sm font-medium">Tasks per month<input className={input} type="number" min="0" step="1" placeholder="Enter volume" value={volume} onChange={e => setVolume(e.target.value)} /></label>
        <label className="text-sm font-medium">Minutes saved per task<input className={input} type="number" min="0" step="any" placeholder="Enter minutes" value={minutes} onChange={e => setMinutes(e.target.value)} /></label>
      </div>
      <label className="mt-5 block text-sm font-medium">Share eligible for automation <span className="float-right">{share}%</span>
        <input type="range" min="0" max="100" value={share} onChange={e => setShare(Number(e.target.value))} className="mt-3 block w-full accent-[#5844bd]" />
      </label>
      <div className="mt-6 border-t border-[#d4d5e3] pt-5" aria-live="polite">
        <p className="text-sm font-medium">Estimated hours recovered per month</p>
        <output className="block text-4xl font-semibold tracking-tight text-[#5142af]">{valid ? hours.toLocaleString("en-US", { maximumFractionDigits: 1 }) : "—"}</output>
        <p className="mt-2 text-xs text-[#555970]">{valid ? "Projection based on the values above." : "Enter a nonnegative whole task count and minutes saved."}</p>
      </div>
    </section>
  );
}
