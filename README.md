# Automatio Research for Crowdin

A panel for the [Crowdin](https://crowdin.com) editor. Ask an AI agent what a string means, or which term people use for it in your language. The agent reads the web and answers with its sources, next to the translation.

An example. The string is `Validate your ticket`, the context says "Button on a platform machine", and you translate into German. You ask "Which term is usual?", and a few minutes later the panel shows what railways write on their machines, with links.

## What it does

- You press Ask, and the question goes to [Automatio](https://automatio.ai), with the string, its context, the file name and the target language. A tick decides whether the string goes along.
- The agent works for a few minutes. You can go on with other strings: each string keeps its own answer until you close the editor.
- The panel never writes a translation. You read the answer and decide.

## Install

Until it is in the Crowdin Store, a project manager can install it by its address: in Crowdin open **Account Settings > Crowdin Applications > Install Private App > From URL** and enter

```
https://automatio-co.github.io/automatio-crowdin/manifest.json
```

Then open a string in the editor, choose **Automatio Research** in the right panel, and add an API key from [automatio.ai/integrations](https://automatio.ai/integrations?tab=api-keys). Every translator uses a key of their own. Automatio is a paid service, a new account has free credits and needs no card.

## Privacy

- The app has no server and no access to your project: it asks for no permission, and Crowdin only tells it which string is open.
- The key is kept in your own browser. Crowdin and the project's manager do not see it.
- Nothing is sent before you press Ask. Then your question and what the tick allows go to automatio.ai. See the [privacy policy](https://automatio.ai/privacy).

## Work on it

`docs/` is the whole app, served by GitHub Pages. `npm install && npx playwright install chromium && npm test` opens the panel in a real browser, with a stand-in for the editor and for automatio.ai.

Made by [Automatio](https://automatio.ai) with the help of AI. MIT licence.
