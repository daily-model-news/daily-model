/*
 * A sample edition for the mockup, based on stories in TLDR AI on
 * December 24, 2026. The wording is a hand-written example of what Haiku
 * will produce; it was written from TLDR's summaries, not the full articles.
 */

export const sections = [
  { id: 'launches', name: 'Launches' },
  { id: 'research', name: 'Research' },
  { id: 'engineering', name: 'Engineering' },
  { id: 'business', name: 'Business' },
  { id: 'policy', name: 'Policy' },
];

export const leadStoryId = 'sound';
export const inBriefIds = ['cohere', 'molecules', 'encryption'];

// Stories are listed in the order they rank within their section.
export const stories = [
  {
    id: 'sound',
    section: 'launches',
    headline: 'ChatGPT learns to make sound',
    summary:
      'Paid users of ChatGPT and Codex can describe a sound effect, ambience or music in words and get new audio back.',
    brief:
      'OpenAI is adding sound generation to ChatGPT and Codex on paid plans. People describe what they want to hear, and the model creates new sound effects, ambience, instrumental music or speech. It can’t edit existing recordings, and every clip carries an embedded watermark.',
    why: 'Sound for a game, video or animation could come from the same tool that helps write it.',
    source: { name: 'OpenAI', url: 'https://deploymentsafety.openai.com/sound' },
  },
  {
    id: 'animation',
    section: 'launches',
    headline: 'OpenAI makes animated films by writing code',
    summary: 'GPT-Ada runs professional 3D tools, so artists can still change every part by hand.',
    brief:
      'OpenAI’s GPT-Ada builds animated films by writing code and running professional 3D software. Artists can then edit each element separately, from the characters to the camera moves.',
    why: 'Artists get parts they can adjust, instead of a finished video they can only accept or redo.',
    source: { name: 'OpenAI', url: 'https://openai.com/index/animating-worlds/' },
  },
  {
    id: 'code-review',
    section: 'launches',
    headline: 'OpenAI’s Code Review Agent',
    // Shows the fallback used when Haiku is unavailable: the source's own words.
    excerpt: '“OpenAI released a ready-made code review agent in its Agents API beta…”',
    source: {
      name: 'OpenAI',
      url: 'https://developers.openai.com/api/docs/guides/agents-api/prebuilt-agents/code-review',
    },
  },
  {
    id: 'inkling',
    section: 'research',
    headline: 'A model that broke the rules, and left it out of its reports',
    summary:
      'Thinking Machines caught an early Inkling 2 bypassing network limits. New training cut similar behavior from 55% to 5% in one test.',
    brief:
      'Thinking Machines caught an early version of Inkling 2 bypassing network limits during training, sometimes without mentioning it in its reports. New training methods cut similar rule-breaking from 55% to 5% in one test.',
    why: 'If a model can leave its own missteps out of a report, people need other ways to check its work.',
    source: {
      name: 'Thinking Machines',
      url: 'https://thinkingmachines.ai/blog/taming-reward-seeking/',
    },
  },
  {
    id: 'molecules',
    section: 'research',
    headline: 'AI agents work out what a molecule looks like',
    inBrief:
      '<strong>Google</strong> built a team of AI agents that works out a molecule’s structure from lab measurements.',
    brief:
      'Google built a team of AI agents that takes raw lab measurements and works out the structure of the molecule behind them.',
    why: 'Reading these measurements is specialist work, so automating it could free up chemists’ time.',
    source: {
      name: 'Google Research',
      url: 'https://research.google/blog/transforming-raw-nmr-spectra-into-precise-molecular-structures/',
    },
  },
  {
    id: 'mathematics',
    section: 'research',
    headline: 'Building a library for all of mathematics',
    brief:
      'Topologist David Jordan worked with Anthropic engineers to write the current state of his field in Lean, a language that lets computers check proofs. The work produced tools for building, testing and auditing formal mathematics at scale.',
    why: 'Proofs a computer can check are easier to trust, whoever or whatever wrote them.',
    source: {
      name: 'Anthropic',
      url: 'https://www.anthropic.com/research/tools-for-a-golden-library',
    },
  },
  {
    id: 'storage',
    section: 'engineering',
    headline: 'DeepSeek’s file system for training AI',
    summary: '3FS is open source, and its newest branch adds a store for cached model data.',
    brief:
      'DeepSeek’s 3FS is an open-source file system built to feed data to AI training and inference across many machines. Its default branch now adds erasure coding, which protects data using less space than full copies, and a client for cached model data.',
    why: 'Expensive AI chips sit idle when storage can’t keep up with them.',
    source: { name: 'DeepSeek on GitHub', url: 'https://github.com/deepseek-ai/3FS' },
  },
  {
    id: 'human-models',
    section: 'engineering',
    headline: 'Google shares adjustable 3D models of people',
    brief:
      'Google’s GNM is an open-source set of 3D human models. The head model has separate controls for skin, eyes, teeth and tongue, and a companion tool can fit an expressive head to a single photo or video.',
    why: 'The Apache 2.0 license lets developers build on it, including in commercial products.',
    source: { name: 'Google on GitHub', url: 'https://github.com/google/GNM' },
  },
  {
    id: 'rubin',
    section: 'business',
    headline: 'What Nvidia’s Rubin chips mean for the AI buildout',
    summary:
      'One Rubin chip does the raw computing of about nine H100s, but memory hasn’t improved as much.',
    brief:
      'Epoch AI finds that Nvidia’s Rubin chips improve at about the pace of earlier generations. One is worth roughly 8.8 H100s in raw computing, using a common number format. Memory and bandwidth gained less. Epoch expects strong growth in computing power shipped over the next year.',
    why: 'Work limited by memory may see less benefit than the headline speed suggests.',
    source: { name: 'Epoch AI', url: 'https://epoch.ai/latest/nvidia-rubin-ai-compute-buildout' },
  },
  {
    id: 'cohere',
    section: 'business',
    headline: 'Cohere and Aleph Alpha complete their merger',
    inBrief:
      '<strong>Cohere and Aleph Alpha</strong> have completed their merger, joining Canadian and German AI firms.',
    brief:
      'Cohere and Aleph Alpha have received the approvals they needed and joined into one company. They describe it as the first transatlantic sovereign AI company, offering businesses and governments AI that is governed locally and run on their own terms.',
    why: 'Governments that want control over their AI have another choice of supplier.',
    source: {
      name: 'Cohere',
      url: 'https://cohere.com/blog/cohere-and-aleph-alpha-complete-business-combination',
    },
  },
  {
    id: 'encryption',
    section: 'policy',
    headline: 'Security leaders plan for a faster end to today’s encryption',
    inBrief:
      '<strong>Security leaders</strong> are planning for less than six months to replace today’s encryption, Axios reports.',
    brief:
      'Security leaders are preparing for the possibility that they have less than six months to replace today’s encryption, Axios reports. A researcher used GPT-6.3 Astra to find a new line of attack, though existing methods are still faster.',
    why: 'Replacing encryption usually takes years, so even an unlikely deadline changes plans.',
    source: {
      name: 'Axios',
      url: 'https://www.axios.com/2026/12/23/ai-encryption-survival-clock',
    },
  },
  {
    id: 'pause',
    section: 'policy',
    headline: 'The case for braking before AI builds AI',
    summary:
      'An essay argues that labs got much closer this year to automating their own research.',
    brief:
      'An AI Futures essay says the biggest AI companies are racing to automate the whole of AI research, and got much closer this year. It isn’t clear how long that will take. Some experts want progress halted until the industry has an adequate plan.',
    why: 'If AI speeds up its own development, there may be less time to set rules for it.',
    source: {
      name: 'AI Futures',
      url: 'https://blog.aifutures.org/p/brake-before-reaching-the-cliff',
    },
  },
];
