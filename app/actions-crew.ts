"use server";
import { approvePlan, isRole, noteAgent, redoRunning, repeatMeeting, resumeVideo, stopVideo } from "@/src/core/crew";
import { applyChanges, forget, writeToTeam } from "@/src/core/chat";
import { CRITICS, type Role, WORKERS } from "@/src/core/types";
import { act, fail, formId as id, str } from "./act";

export const stopWork = async (f: FormData) => act(() => stopVideo(id(f)));
export const resumeWork = async (f: FormData) => act(() => resumeVideo(id(f)));
export const sendNote = async (f: FormData) => act(() => {
  const agent = str(f, "agent"), redo = f.get("redo") === "1", text = str(f, "text");
  if (!isRole(agent)) return fail("Bilinmeyen agent.");
  if (!text && !redo) fail("Notunuzu yazın.");
  return noteAgent(id(f), agent, Number(str(f, "scene")) || 0, text, redo);
});
export const redoWork = async (f: FormData) => act(() => redoRunning(Number(str(f, "run")), str(f, "text")));
export const sendMessage = async (f: FormData) => act(() => writeToTeam(id(f), str(f, "text") || fail("Mesajınızı yazın."), str(f, "to")));
export const applyProposal = async (f: FormData) => act(() => applyChanges(Number(str(f, "message"))));
export const forgetLesson = async (f: FormData) => act(() => forget(Number(str(f, "lesson"))));
export const decidePlan = async (f: FormData) => act(() => {
  const summary = str(f, "summary"), tasks = Object.fromEntries([...WORKERS, ...CRITICS].map((r) => [r, str(f, r)])) as Record<Role, string>;
  if (!summary) fail("Planın özeti boş olamaz.");
  if (Object.values(tasks).some((t) => !t)) fail("Her agent'ın bir görevi olmalı.");
  return approvePlan(id(f), summary, tasks);
});
export const meetAgain = async (f: FormData) => act(() => repeatMeeting(id(f), str(f, "text") || fail("Planda neyin değişmesini istediğinizi yazın.")));
