import type { Question } from "./questions";

export function QuestionList({ items }: { items: readonly Question[] }) {
  return (
    <ul className="border-b border-dashed border-control">
      {items.map(({ question, answer }) => (
        <li key={question} className="border-t border-dashed border-control">
          <details>
            <summary className="min-h-12 cursor-pointer py-4 text-lg font-semibold hover:text-primary">{question}</summary>
            <p className="max-w-prose pb-5">{answer}</p>
          </details>
        </li>
      ))}
    </ul>
  );
}
