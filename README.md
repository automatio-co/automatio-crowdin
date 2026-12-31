# Automatio Research for Crowdin

A panel for the [Crowdin](https://crowdin.com) editor. Ask an AI agent what a string means, or which term people use for it in your language. The agent reads the web and answers with its sources, next to the translation.

An example. The string is `Validate your ticket`, its context says that it is a button on a machine at a railway platform, and you translate into German. You press "Which term is usual?" and Ask. This real answer came after about a minute:

<img src="store/answer.png" width="405" alt="The panel with an answer: the established term is entwerten, with a table of sources">

## What it does

- You press Ask, and the question goes to [Automatio](https://automatio.ai), with the string, its context, the file name and the target language. A tick decides whether the string goes along.
- The agent works for a few minutes. You can go on with other strings: each string keeps its own answer until you close the editor.
- The panel never writes a translation. You read the answer and decide.

## Install

Until it is in the Crowdin Store, a project manager can install it by its address: in Crowdin open **Account Settings > Apps > Install Private App > From a manifest URL** and enter

```
https://automatio-co.github.io/automatio-crowdin/manifest.json
```

Then open a string in the editor, choose **Automatio Research** in the right panel, and add an API key from [automatio.ai/integrations](https://automatio.ai/integrations?tab=api-keys). Every translator uses a key of their own. Automatio is a paid service, a new account has free credits and needs no card.

## Privacy

- The app has no server and no access to your project: it asks for no permission, and Crowdin only tells it which string is open.
- The key is kept in your own browser. Crowdin and the project's manager do not see it.
- Nothing is sent before you press Ask. Then your question and what the tick allows go to automatio.ai. See the [privacy policy](https://automatio.ai/privacy).

## Work on it

`docs/` is the whole app, served by GitHub Pages. `npm install && npm test` opens the panel in your Google Chrome, with a stand-in for the editor and for automatio.ai.

Made by [Automatio](https://automatio.ai) with the help of AI. MIT licence.
