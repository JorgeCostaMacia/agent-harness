---
name: simplified-technical-english
description: >-
  How to write English prose that is short, plain and hard to misread, following
  the principles of ASD-STE100 Simplified Technical English: one word per
  meaning, short sentences in the active voice, the condition before the
  instruction, and warnings before the step they apply to. Use whenever you
  write, rewrite or review English text that stays in a repository or on its
  forge ("review my README wording", "make this clearer"): a pull request or
  commit body, a README, AGENTS.md, docs, the body of a skill, an issue or a
  changelog entry.
---

# Simplified technical English

Text in a repository is read by people whose first language is not English and by agents that act on every word. Short sentences in the active voice, with one word for each meaning, are faster to read and harder to misread. These rules follow the principles of ASD-STE100 Simplified Technical English. They do not include its controlled dictionary.

They apply to prose only. Code, commands, paths, identifiers, outputs and quoted messages stay exactly as they are. The layout of a Markdown file (one paragraph per line, code blocks, links) comes from the repository's Markdown conventions.

## Words

- **One word for one meaning.** Choose a term for each thing and use it every time. Do not switch to a synonym for variety, and do not use one word for two meanings.
- Keep a word in one part of speech. If `log` is a noun in the text, do not also write "log the event".
- No idioms, slang or figures of speech. Write "start", not "kick off"; "check", not "sanity-check"; "fails", not "blows up".
- Prefer a single verb to a phrasal verb when one exists. Write "remove", not "get rid of"; "find", not "find out about".
- Verbs over nouns. Write "validate the input", not "perform the validation of the input".
- No more than three nouns in a row. Write "the timeout of the retry policy", not "the retry policy timeout setting".
- Keep the small words. Do not drop "the", "a" or "that" to make a sentence shorter.

## Sentences

- **At most 20 words in an instruction and 25 in a description.**
- One instruction per sentence.
- Active voice with a named subject. Write "The workflow creates the tag", not "The tag is created".
- Simple tenses: simple present, simple past and simple future.
- **The condition comes first.** Write "If the build fails, read the log", not "Read the log if the build fails".
- No `-ing` forms as nouns or to join clauses. Write "To deploy the service, run…", not "Deploying the service requires running…". An `-ing` word that is part of a technical name stays.

## Text

- At most six sentences in a paragraph.
- Steps in order go in a numbered list, one step per item.
- **A warning goes before the step it applies to,** never after it.
- Complex information goes in a vertical list or a small table, not in a long sentence.

## Before you finish

Read the text once against these rules: split the long sentences, replace the synonyms and the passive voice, and move any condition or warning to the front.
