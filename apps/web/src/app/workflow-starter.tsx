"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, GitBranch } from "lucide-react";

const workflows = [
  { team: "Support", title: "Triage incoming tickets", steps: ["Read a new Zendesk ticket", "Draft a reply using team knowledge", "Ask the support owner to approve the reply"], prompt: "When a Zendesk ticket arrives, find relevant team knowledge, draft a reply, and request approval from the ticket owner before sending." },
  { team: "Sales", title: "Prepare a lead follow-up", steps: ["Read a new HubSpot contact", "Draft a personalized follow-up", "Send the draft to the account owner for review"], prompt: "For a new HubSpot contact, collect the account context and draft a follow-up email. Ask the account owner to approve it before sending." },
  { team: "IT", title: "Review access requests", steps: ["Collect the request from Slack", "Look up the access policy in Notion", "Route the request to the application owner"], prompt: "Collect an access request from Slack, find the relevant access policy in Notion, and ask the application owner to review the request. Record the decision." },
];

export function WorkflowStarter() {
  const [selected, setSelected] = useState(0);
  const workflow = workflows[selected];
  return <section aria-label="Workflow starter" className="rounded-[28px] border border-white/10 bg-[#0a0d14] p-6 text-white shadow-2xl shadow-blue-900/20 ring-1 ring-blue-500/10 sm:p-8">
    <div className="flex items-center gap-2 text-sm text-[#9cc3ff]"><GitBranch size={18} /> Workflow starter</div>
    <div role="group" aria-label="Choose a workflow" className="my-5 inline-flex gap-1 rounded-xl bg-white/5 ring-1 ring-white/10 p-1">
      {workflows.map((w, i) => <button key={w.team} type="button" aria-pressed={selected === i} onClick={() => setSelected(i)} className={"rounded-lg px-4 py-2 text-sm font-semibold " + (selected === i ? "bg-[#0066ff] text-white" : "text-slate-300 hover:bg-white/10")}>{w.team}</button>)}
    </div>
    <h2 className="text-2xl font-semibold tracking-tight">{workflow.title}</h2>
    <ol className="my-5 border-l border-white/15 pl-5">{workflow.steps.map(step => <li key={step} className="relative py-2 text-sm text-slate-200 before:absolute before:top-3.5 before:-left-[25px] before:size-2 before:rounded-full before:bg-[#5bc0f8]">{step}</li>)}</ol>
    <Link className="inline-flex items-center gap-2 font-semibold text-[#7dd3fc] underline underline-offset-4 hover:text-white" href={"/workers/new?mode=describe&prompt=" + encodeURIComponent(workflow.prompt)}>Customize this workflow <ArrowRight size={16} /></Link>
  </section>;
}
