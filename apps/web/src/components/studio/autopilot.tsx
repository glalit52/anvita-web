"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { post } from "@/lib/api";
import type { Worker, NodeKind } from "@/lib/types";

export function Autopilot({ worker, graph, onAddNode }: { worker: Worker; graph: () => Pick<Worker, "nodes" | "edges">; onAddNode: (kind: NodeKind, title: string, subtitle: string) => void }) {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  async function ask() {
    if (!question.trim() || busy) return;
    setBusy(true);
    try {
      const { nodes, edges } = graph();
      const steps = nodes.map(({ id, kind, title }) => ({ id, kind, title }));
      const result = await post<{ id: string }>("/threads", { text: `Help me review the workflow "${worker.name}". Steps: ${JSON.stringify(steps)}. Connections: ${JSON.stringify(edges.map(({ source, target, label }) => ({ source, target, label })))}. Question: ${question.trim()}` });
      if (mounted.current) router.push(`/chat/${result.id}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setBusy(false); }
  }
  return <div className="grid gap-3 p-4">
    <h3 className="font-medium">Review this workflow with Sakha</h3>
    <Textarea rows={4} value={question} maxLength={2000} onChange={(e) => setQuestion(e.target.value)} placeholder="What would you like to understand or change?" />
    <Button disabled={busy || !question.trim()} onClick={ask}>{busy ? "Opening chat…" : "Ask in chat"}</Button>
    <Button variant="outline" onClick={() => onAddNode("approval", "Review action", "Configure the approver in step settings")}>Add approval step</Button>
  </div>;
}
