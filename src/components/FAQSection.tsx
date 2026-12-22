import { ChevronDown } from 'lucide-react';

interface FAQItem {
  question: string;
  answer: string;
}

interface FAQSectionProps {
  items: FAQItem[];
}

// Visible FAQ that mirrors FAQStructuredData: Google requires FAQ structured data
// to reflect content that is actually on the page, and AI search engines can only
// cite content present in the rendered HTML. Answers sit in <details>, so they
// stay in the HTML while the page leads with the tool.
export default function FAQSection({ items }: FAQSectionProps) {
  return (
    <section
      aria-labelledby="faq-heading"
      className="mx-auto w-full max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16"
    >
      <h2 id="faq-heading" className="text-xl font-bold text-ink sm:text-2xl">
        よくある質問
      </h2>
      <div className="mt-4 max-w-3xl divide-y divide-rule border-y border-rule">
        {items.map((item) => (
          <details key={item.question} className="group">
            <summary className="step-ghost -mx-3 flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 rounded-control px-3 py-3.5 [&::-webkit-details-marker]:hidden">
              <h3 className="text-base font-semibold leading-snug text-ink">{item.question}</h3>
              <ChevronDown
                className="h-5 w-5 shrink-0 text-ink-3 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="pb-5 pr-2 text-[0.9375rem] leading-[1.85] text-ink-2 sm:pr-10">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
