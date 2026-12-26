import { useState } from "react";
import { Link } from "react-router";

import { Button } from "../../components/Button";
import { TextField } from "../../components/fields";
import { Page, Section } from "../../components/layout";
import { Empty } from "../../components/states";
import { Document } from "./parts";
import { QuestionList } from "./QuestionList";
import { QUESTIONS, type Question } from "./questions";

const GROUPS: [Question["about"], string][] = [
  ["customer", "Customers"],
  ["student", "Students"],
  ["business", "Businesses"],
  ["account", "Your account"],
];

export function matching(words: string): Question[] {
  const wanted = words.toLowerCase().split(/\s+/).filter(Boolean);
  return QUESTIONS.filter(({ question, answer }) => {
    const text = `${question} ${answer}`.toLowerCase();
    return wanted.every((word) => text.includes(word));
  });
}

export function HelpPage() {
  const [words, setWords] = useState("");
  const found = matching(words);
  return (
    <Document>
      <Page title="Help">
        <TextField
          label="Search the questions"
          type="search"
          aria-required={false}
          value={words}
          onChange={(event) => setWords(event.target.value)}
        />
        <p role="status" className="sr-only">
          {found.length} {found.length === 1 ? "question" : "questions"}
        </p>
        {found.length === 0 && (
          <Empty title="No question matches those words.">
            <Button variant="quiet" onClick={() => setWords("")}>
              Clear the search
            </Button>
          </Empty>
        )}
        {GROUPS.map(([about, title]) => {
          const items = found.filter((item) => item.about === about);
          return items.length === 0 ? null : (
            <Section key={about} title={title}>
              <QuestionList items={items} />
            </Section>
          );
        })}
        <p>
          Not answered here?{" "}
          <Link to="/contact" className="underline underline-offset-4">
            Contact us
          </Link>
          .
        </p>
      </Page>
    </Document>
  );
}
