/** The same words are asked about again and again, with every key somebody presses. */
export const remembered = <T>(ask: (text: string) => T): ((text: string) => T) => {
  const answers = new Map<string, T>();
  return (text) => {
    if (!answers.has(text)) {
      if (answers.size > 5000) answers.clear();
      answers.set(text, ask(text));
    }
    return answers.get(text)!;
  };
};
