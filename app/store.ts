import { create } from "zustand";
import { set, del, values } from "idb-keyval";
import { Doc } from "./model";
export const drafts = async () =>
  (await values<Doc>())
    .filter((d) => d?.version === 1)
    .sort((a, b) => b.updated - a.updated);
export const erase = del;
export const persist = (doc: Doc) => set(doc.id, doc);
type State = {
  doc: Doc | null;
  past: Doc[];
  future: Doc[];
  load: (d: Doc) => void;
  change: (d: Doc) => void;
  undo: () => void;
  redo: () => void;
};
export const useBook = create<State>((set) => ({
  doc: null,
  past: [],
  future: [],
  load: (doc) => set({ doc, past: [], future: [] }),
  change: (doc) =>
    set((s) => ({
      doc: { ...doc, updated: Date.now() },
      past: [...s.past.slice(-49), s.doc!],
      future: [],
    })),
  undo: () =>
    set((s) =>
      s.past.length
        ? {
            doc: { ...s.past.at(-1)!, updated: Date.now() },
            past: s.past.slice(0, -1),
            future: [s.doc!, ...s.future],
          }
        : {},
    ),
  redo: () =>
    set((s) =>
      s.future.length
        ? {
            doc: { ...s.future[0], updated: Date.now() },
            past: [...s.past, s.doc!],
            future: s.future.slice(1),
          }
        : {},
    ),
}));
