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
  return <section aria-label="Workflow starter" className="rounded-3xl border border-white/20 bg-[#302e50] p-6 shadow-xl sm:p-8">
    <div className="flex items-center gap-2 text-sm text-[#e3dcff]"><GitBranch size={18} /> Workflow starter</div>
    <div role="group" aria-label="Choose a workflow" className="my-5 inline-flex gap-1 rounded-xl bg-[#24233d] p-1">
      {workflows.map((w, i) => <button key={w.team} type="button" aria-pressed={selected === i} onClick={() => setSelected(i)} className={"rounded-lg px-4 py-2 text-sm font-semibold " + (selected === i ? "bg-[#d6cffc] text-[#252044]" : "text-white hover:bg-white/10")}>{w.team}</button>)}
    </div>
    <h2 className="text-2xl font-semibold tracking-tight">{workflow.title}</h2>
    <ol className="my-5 border-l border-[#aaa0cf] pl-5">{workflow.steps.map(step => <li key={step} className="relative py-2 text-sm text-[#eeedf7] before:absolute before:top-3.5 before:-left-[25px] before:size-2 before:rounded-full before:bg-[#ffdf9d]">{step}</li>)}</ol>
    <Link className="inline-flex items-center gap-2 font-semibold text-[#ffe2a1] underline underline-offset-4" href={"/workers/new?mode=describe&prompt=" + encodeURIComponent(workflow.prompt)}>Customize this workflow <ArrowRight size={16} /></Link>
  </section>;
}
