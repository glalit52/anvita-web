"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { post } from "@/lib/api";
import { load } from "@/lib/backend";

export function SaveWorkerDialog({
  open,
  onOpenChange,
  threadId,
  defaultName,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  threadId: string;
  defaultName: string;
  onSaved: (workerId: string, name: string) => void;
}) {
  const router = useRouter();
  const [day, setDay] = useState("Monday");
  const [time, setTime] = useState("09:00");
  const [name, setName] = useState(defaultName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const worker = await post<{ id: string; name: string }>("/workers", { from: "thread", threadId, name: name.trim(), scheduleLabel: `Every ${day} ${time} IST` });
      onSaved(worker.id, worker.name);
      onOpenChange(false);
      await load.workers();
      router.push(`/workers/${worker.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save Worker");
    } finally {
      setBusy(false);
    }
  }
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent>
      <DialogTitle>Save as AI Worker</DialogTitle>
      <DialogDescription>Review the draft in Studio, set its schedule and run a test before publishing.</DialogDescription>
      <Label htmlFor="worker-name">Worker name</Label>
      <Input id="worker-name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
      <Label htmlFor="repeat-day">Repeat</Label>
      <Select id="repeat-day" value={day} onChange={event => setDay(event.target.value)}>
        {["day", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map(d => <option key={d} value={d}>Every {d}</option>)}
      </Select>
      <Label htmlFor="repeat-time">Time in India</Label>
      <Input id="repeat-time" type="time" value={time} onChange={event => setTime(event.target.value)} />
      {error && <p role="alert">{error}</p>}
      <Button onClick={save} disabled={busy || !name.trim() || !time}>{busy ? "Saving…" : "Save draft and open Studio"}</Button>
    </DialogContent>
  </Dialog>;
}
