# Product

<!-- impeccable:product-schema 1 -->

Written 2026-12-21 for the site redesign. No interview was possible (unattended worker run); every fact below comes from the repository, the owner's brief of 2026-12-21, or Vercel Analytics, and inferred facts are marked _(inferred)_.

## Platform

web

## Users

- People in Japan with one small job to finish now: write a Japanese business email, reply to one, write a Slack or Teams message, fill the Korean visa application PDF, find the cheapest Mercari shipping method, or get business cards ready for a print shop.
- Most arrive straight on a tool page from a search engine (Google, Bing, Yahoo Japan, DuckDuckGo). The home page is rarely the entry.
- The mail generator gets by far the most use, then the reply mode, the Korea visa filler and the shipping calculator; the chat mode and the home page get the least.
- Many mail-generator visitors write Japanese as a second language _(inferred: the tool offers four output languages and runs a native-language survey)_.

## Product Purpose

Free, no-sign-up web tools for life and work in Japan. Success: a first-time visitor understands what the tool does and what to do first within a few seconds, finishes the job on the first screen, and leaves with the output (copied text, a downloaded PDF, a chosen shipping method).

## Positioning

Single-purpose tools that work without an account: the AI mail writer turns a one-line request into a finished, polite Japanese business email (or English and Chinese); the Korea visa filler writes onto the official PDF entirely inside the browser; the shipping calculator compares every Rakuraku and Yuyu Mercari option from three measurements; the business card maker turns a pasted e-mail signature into a two-sided PDF for a print shop, entirely inside the browser.

## Operating Context

- Phone and desktop, often straight from a search result, often mid-task at work.
- Mail generator: type a request, optionally a recipient and signature, choose the output language, generate, edit, copy. Refine with "add emoji" and "more polite". Reply mode takes the received mail plus what to answer. Chat mode writes Slack/Teams messages, with an emoji option.
- Korea visa: a long official form in Korean with English and Japanese labels; live PDF preview; auto-saved draft in the browser; download wipes the draft.
- Shipping calculator: three dimensions in cm, results update automatically, cheapest option per service flagged.
- Business cards: paste a signature, look at the card, tap a line to correct it, choose a shape and a colour, download the PDF. The text stays in the tab and is gone when it is closed; only groups of letter shapes and lists of romanised place names are loaded, from the site itself.

## Capabilities and Constraints

- Fixed URLs: /, /mail-generator, /mail-generator/reply, /mail-generator/chat, /mail-generator/privacy, /korea-visa, /shipping-calculator, /business-card, plus the 404 page.
- Tool behaviour and API contracts do not change. Page titles and meta descriptions stay; wording changes only when clearly better for search, never dropping keywords.
- Site language: Japanese, with existing bilingual Japanese/English microcopy; the visa form carries Korean, English and Japanese labels.
- The mail-generator privacy policy text is legal text and stays word for word.
- Vercel Analytics, Speed Insights and GA4 stay.
- Stack: Next.js 16 App Router, React 18, Tailwind CSS 3, lucide-react icons.

## Brand Commitments

- Name "Made for X". Mark: a 3x3 grid of coloured rounded squares (`public/logo.svg`, `public/favicon.svg`).
- The owner asked to "totally change the page UI" and make it "super cool and super easy to understand"; the previous look is not binding.

## Evidence on Hand

- No testimonials, customer counts, ratings or press. Do not invent any.
- AI model shown to visitors: "OpenAI GPT-6.1 Terra" (`src/config/models.ts`).

## Product Principles

1. One job per page, startable in the first screen.
2. Show the output, not a description of it.
3. Say where data goes, plainly, at the point of entry.
4. Free and no sign-up: said once, never repeated as decoration.

## Accessibility & Inclusion

- WCAG AA contrast in light and dark, visible keyboard focus, every control labelled.
- Plain, short Japanese for readers who write Japanese as a second language _(inferred)_.
