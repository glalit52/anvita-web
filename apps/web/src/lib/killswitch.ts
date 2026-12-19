"use client";
import { post, isLive } from "./api";
import { useApp, useSetting } from "./store";

/**
 * Integration kill switch: one action that stops Medha and every Worker from using any connected app.
 * Meant for incidents (a leaked token, a breached integration provider). Live mode requires the backend
 * to confirm (POST /connections/pause-all); the UI never shows it engaged unless the server enforces it.
 */
export function useKillSwitch() {
  const [since, setSince] = useSetting("integrations.killSwitch", "");
  const [reason, setReason] = useSetting("integrations.killSwitchReason", "");
  const [by, setBy] = useSetting("integrations.killSwitchBy", "");
  const engaged = Boolean(since);

  const engage = async (why: string) => {
    if (isLive()) await post("/connections/pause-all", { reason: why });
    const who = useApp.getState().profile.name;
    setSince(new Date().toISOString());
    setReason(why);
    setBy(who);
    useApp.getState().log("integrations.kill_switch.engaged", why);
  };

  const release = async () => {
    if (isLive()) await post("/connections/resume-all", {});
    setSince("");
    setReason("");
    setBy("");
    useApp.getState().log("integrations.kill_switch.released", "all integrations");
  };

  return { engaged, since, reason, by, engage, release };
}

/** Non-hook read for the run simulator. */
export function killSwitchEngaged() {
  return Boolean(useApp.getState().settings["integrations.killSwitch"]);
}

/** Days since a credential was last connected or rotated (demo: stable per app until rotated). */
export function credentialAgeDays(appId: string, rotatedAt?: string) {
  if (rotatedAt) return Math.max(0, Math.floor((Date.now() - new Date(rotatedAt).getTime()) / 86400000));
  let h = 0;
  for (const c of appId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 8 + (h % 190);
}
