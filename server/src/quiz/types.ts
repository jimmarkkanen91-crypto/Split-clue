export interface Question {
  id: string;
  /** Shown to everyone, for example "Which city is this?". */
  prompt: string;
  answer: string;
  /** Other answers that also count as correct, for example "phone" for "telephone". */
  alternatives: string[];
  /** Split between the players. No single fragment may contain the answer. */
  fragments: string[];
}

export interface QuizPack {
  id: string;
  title: string;
  description: string;
  questions: Question[];
}
