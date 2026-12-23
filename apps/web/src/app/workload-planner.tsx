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
  const input = "mt-2 block w-full rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 text-base text-[#0b0f19]";

  return (
    <section id="planner" aria-labelledby="planner-title" className="scroll-mt-6 rounded-[22px] bg-white p-6 text-[#0b0f19] shadow-2xl sm:p-8">
      <SlidersHorizontal aria-hidden className="mb-5 size-6 text-[#0066ff]" />
      <h2 id="planner-title" className="text-2xl font-semibold tracking-tight">Workload planner</h2>
      <p className="mt-2 text-sm leading-relaxed text-[#475467]">Estimate the time your team could recover from one recurring task.</p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <label className="text-sm font-medium">Tasks per month<input className={input} type="number" min="0" step="1" placeholder="Enter volume" value={volume} onChange={e => setVolume(e.target.value)} /></label>
        <label className="text-sm font-medium">Minutes saved per task<input className={input} type="number" min="0" step="any" placeholder="Enter minutes" value={minutes} onChange={e => setMinutes(e.target.value)} /></label>
      </div>
      <label className="mt-5 block text-sm font-medium">Share eligible for automation <span className="float-right">{share}%</span>
        <input type="range" min="0" max="100" value={share} onChange={e => setShare(Number(e.target.value))} className="mt-3 block w-full accent-[#0052cc]" />
      </label>
      <div className="mt-6 border-t border-[#e2e8f0] pt-5" aria-live="polite">
        <p className="text-sm font-medium">Estimated hours recovered per month</p>
        <output className="block text-4xl font-semibold tracking-tight text-[#0066ff]">{valid ? hours.toLocaleString("en-US", { maximumFractionDigits: 1 }) : "—"}</output>
        <p className="mt-2 text-xs text-[#475467]">{valid ? "Projection based on the values above." : "Enter a nonnegative whole task count and minutes saved."}</p>
      </div>
    </section>
  );
}
