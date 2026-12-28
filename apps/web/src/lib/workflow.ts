"use client";
import { useEffect, useState } from "react";
import { get, getSession, patch, post } from "./api";
import type { WorkerEdge, WorkerNode } from "./types";

/** Live-mode helpers for the Studio: action catalog, validation, test runs and traces. */

export interface CatalogAction {
  action: string;
  name: string;
  appId: string;
  kind: string;
  description: string;
  sideEffect: "none" | "write" | "external" | "destructive";
  inputSchema: { properties?: Record<string, { type?: string; description?: string; enum?: string[]; items?: unknown }>; required?: string[] };
}

export interface WorkflowCatalog {
  actions: CatalogAction[];
  functions: string[];
  channels: string[];
  sandbox: boolean;
}

export interface Issue {
  nodeId: string | null;
  level: "error" | "warning";
  message: string;
}

export type TraceStatus = "pending" | "running" | "waiting" | "done" | "skipped" | "failed";

export interface TraceNode {
  id: string;
  kind: string;
  title: string;
  status: TraceStatus;
  detail: string | null;
  error: string | null;
  output: unknown;
  waitingFor: "approval" | "auth" | "child" | null;
  startedAt: string | null;
  endedAt: string | null;
  items: { total: number; done: number } | null;
}

export interface Trace {
  runId: string;
  status: string;
  error: string | null;
  nodes: TraceNode[];
  edges: { id: string; taken: boolean }[];
  output: unknown;
}

export function useWorkflowCatalog() {
  const [catalog, setCatalog] = useState<WorkflowCatalog | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const workspaceId = getSession()?.workspaceId;
  useEffect(() => {
    let active = true;
    setCatalog(null);
    setFailed(false);
    get<WorkflowCatalog>("/workflow/catalog").then(
      result => { if (active) setCatalog(result); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [attempt, workspaceId]);
  return { catalog, failed, retry: () => setAttempt(n => n + 1) };
}

export const validateGraph = (workerId: string, nodes: WorkerNode[], edges: WorkerEdge[]) => post<{ ok: boolean; issues: Issue[] }>(`/workers/${workerId}/validate`, { nodes, edges });

/** Save the graph as it is on screen, then start a test run with these trigger inputs. */
export async function startTestRun(workerId: string, nodes: WorkerNode[], edges: WorkerEdge[], inputs: Record<string, unknown>) {
  await patch(`/workers/${workerId}`, { nodes, edges });
  return post<{ id: string; status: string }>(`/workers/${workerId}/runs`, { inputs, test: true });
}

export const fetchTrace = (runId: string) => get<Trace>(`/runs/${runId}/trace`);
export const fetchRun = (runId: string) => get<Record<string, any>>(`/runs/${runId}`);

export const TERMINAL = new Set(["succeeded", "failed", "cancelled"]);
