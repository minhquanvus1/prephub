/** Tiny event bus so any page (or a passage highlight) can open the dictionary panel or the assistant. */
export const LOOKUP_EVENT = 'goielts:lookup';
export const ASK_EVENT = 'goielts:ask';

export function lookUp(word: string) {
  window.dispatchEvent(new CustomEvent(LOOKUP_EVENT, { detail: word.trim() }));
}

export function askAssistant(question: string) {
  window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: question }));
}
