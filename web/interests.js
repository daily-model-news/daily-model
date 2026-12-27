/*
 * The companies and keywords the reader follows. They are kept in this phone's
 * database and never leave it.
 */

import { useStore } from './storage.js';

/** @typedef {import('./types').Interest} Interest */

const storeName = 'interests';
const shortestKeyword = 2;

/**
 * Companies to choose from. Each also finds the products and labs listed with it.
 * To add one, add a line. The id must never change, because phones remember it.
 * @type {Interest[]}
 */
export const companies = [
  { id: 'openai', name: 'OpenAI', alsoFinds: ['ChatGPT', 'GPT', 'Codex', 'Sora'] },
  { id: 'anthropic', name: 'Anthropic', alsoFinds: ['Claude'] },
  { id: 'google', name: 'Google', alsoFinds: ['DeepMind', 'Gemini', 'Gemma'] },
  { id: 'nvidia', name: 'Nvidia', alsoFinds: ['NVIDIA'] },
  { id: 'meta', name: 'Meta', alsoFinds: ['Llama'] },
  { id: 'microsoft', name: 'Microsoft', alsoFinds: ['Copilot'] },
  { id: 'apple', name: 'Apple', alsoFinds: ['Siri'] },
  { id: 'amazon', name: 'Amazon', alsoFinds: ['AWS', 'Alexa'] },
  { id: 'xai', name: 'xAI', alsoFinds: ['Grok', 'SpaceXAI', 'SpaceXSI'] },
  { id: 'mistral', name: 'Mistral', alsoFinds: ['Le Chat'] },
  { id: 'deepseek', name: 'DeepSeek', alsoFinds: ['deepseek-ai'] },
  { id: 'alibaba', name: 'Alibaba', alsoFinds: ['Qwen'] },
  { id: 'huggingface', name: 'Hugging Face', alsoFinds: ['HuggingFace'] },
  { id: 'moonshot', name: 'Moonshot', alsoFinds: ['Kimi'] },
  { id: 'zai', name: 'Z.ai', alsoFinds: ['Zhipu', 'GLM'] },
  { id: 'tencent', name: 'Tencent', alsoFinds: ['Hunyuan', 'Hy4'] },
  { id: 'thinkingmachines', name: 'Thinking Machines', alsoFinds: ['Inkling'] },
  { id: 'minimax', name: 'MiniMax', alsoFinds: [] },
  { id: 'cohere', name: 'Cohere', alsoFinds: ['Aleph Alpha'] },
];

// A copy in memory lets screens draw without waiting for the database.
/** @type {Map<string, Interest>} */
const followed = new Map();

export async function loadInterests() {
  const stored = await useStore(storeName, 'readonly', (store) => store.getAll());
  // Company names come from the list above, so improving it improves every phone.
  for (const item of stored) followed.set(item.id, companyWith(item.id) ?? item);
}

const companyWith = (/** @type {string} */ id) => companies.find((company) => company.id === id);

export const isFollowed = (/** @type {string} */ id) => followed.has(id);

/** Companies in their usual order, then keywords in alphabetical order. */
export const listInterests = () => [
  ...companies.filter(({ id }) => followed.has(id)),
  ...keywords(),
];

export const keywords = () =>
  [...followed.values()]
    .filter(({ id }) => !companyWith(id))
    .sort((a, b) => a.name.localeCompare(b.name));

/** Follows, or stops following. Memory changes only after the database has. @param {string} id @param {string} name */
export async function toggleInterest(id, name) {
  if (followed.has(id)) {
    await useStore(storeName, 'readwrite', (store) => store.delete(id));
    followed.delete(id);
    return;
  }
  const interest = companyWith(id) ?? { id, name, alsoFinds: [] };
  await useStore(storeName, 'readwrite', (store) => store.put(interest));
  followed.set(id, interest);
  navigator.storage?.persist?.().catch(() => {});
}

/**
 * Follows what was typed. A company's name follows the company.
 * @param {string} typed
 * @returns {Promise<string>} what went wrong, or nothing
 */
export async function addKeyword(typed) {
  const name = typed.normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (name.length < shortestKeyword) return `Use at least ${shortestKeyword} characters.`;
  const id = name.toLowerCase();
  const company = companies.find((item) => item.name.toLowerCase() === id);
  if (followed.has(company?.id ?? id)) return `You already follow ${company?.name ?? name}.`;
  await toggleInterest(company?.id ?? id, name);
  return '';
}
