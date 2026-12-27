export type Command =
  | { type: "random" }
  | { type: "copy" }
  | { type: "save" }
  | { type: "restore"; query: string };

export interface SavedSentence {
  text: string;
  query: string;
}
