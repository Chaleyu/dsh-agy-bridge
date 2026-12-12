import azure from '@lobehub/icons-static-svg/icons/azure.svg';
import claude from '@lobehub/icons-static-svg/icons/claude.svg';
import copilot from '@lobehub/icons-static-svg/icons/githubcopilot.svg';
import doubao from '@lobehub/icons-static-svg/icons/doubao.svg';
import gemini from '@lobehub/icons-static-svg/icons/gemini.svg';
import google from '@lobehub/icons-static-svg/icons/google.svg';
import grok from '@lobehub/icons-static-svg/icons/grok.svg';
import hunyuan from '@lobehub/icons-static-svg/icons/hunyuan.svg';
import kimi from '@lobehub/icons-static-svg/icons/kimi.svg';
import lmstudio from '@lobehub/icons-static-svg/icons/lmstudio.svg';
import meta from '@lobehub/icons-static-svg/icons/meta.svg';
import minimax from '@lobehub/icons-static-svg/icons/minimax.svg';
import mistral from '@lobehub/icons-static-svg/icons/mistral.svg';
import moonshot from '@lobehub/icons-static-svg/icons/moonshot.svg';
import ollama from '@lobehub/icons-static-svg/icons/ollama.svg';
import openai from '@lobehub/icons-static-svg/icons/openai.svg';
import opencode from '@lobehub/icons-static-svg/icons/opencode.svg';
import openrouter from '@lobehub/icons-static-svg/icons/openrouter.svg';
import qwen from '@lobehub/icons-static-svg/icons/qwen.svg';
import siliconflow from '@lobehub/icons-static-svg/icons/siliconcloud.svg';
import splash from './splash.svg';
import volcengine from '@lobehub/icons-static-svg/icons/volcengine.svg';
import xiaomi from '../vendor/simple-icons/xiaomi.svg';
import zai from '@lobehub/icons-static-svg/icons/zai.svg';

const brands = [
  { kind: 'splash', match: /\bsplash\b/, src: splash },
  { kind: 'opencode', match: /\bopen[ -]?code\b/, src: opencode },
  { kind: 'openrouter', match: /\bopen[ -]?router?\b/, src: openrouter },
  { kind: 'azure', match: /\bazure\b/, src: azure },
  { kind: 'copilot', match: /\b(?:github[ -]?)?copilot\b/, src: copilot },
  { kind: 'siliconflow', match: /silicon(flow|cloud)|硅基流动/, src: siliconflow },
  { kind: 'deepseek', match: /deep[ -]?seek|深度求索/ },
  { kind: 'gemini', match: /antigravity|\bagy\b|gemini/, src: gemini },
  { kind: 'google', match: /google|vertex|谷歌/, src: google },
  { kind: 'claude', match: /anthropic|claude/, src: claude },
  { kind: 'qwen', match: /qwen|tongyi|dashscope|aliyun|alibaba|bailian|通义|千问|百炼/, src: qwen },
  { kind: 'kimi', match: /\bkimi\b/, src: kimi },
  { kind: 'moonshot', match: /moonshot|月之暗面/, src: moonshot },
  { kind: 'zai', match: /\bz[. -]?ai\b|zhipu|\bglm|bigmodel|智谱/, src: zai },
  { kind: 'xiaomi', match: /xiaomi|\bmimo|小米/, src: xiaomi },
  { kind: 'minimax', match: /minimax|海螺/, src: minimax },
  { kind: 'grok', match: /\bx[. -]?ai\b|\bgrok|\bgork\b/, src: grok },
  { kind: 'ollama', match: /ollama/, src: ollama },
  { kind: 'lmstudio', match: /lm[ -]?studio/, src: lmstudio },
  { kind: 'meta', match: /\bllama|\bmeta\b/, src: meta },
  { kind: 'mistral', match: /mistral/, src: mistral },
  { kind: 'doubao', match: /doubao|豆包/, src: doubao },
  { kind: 'volcengine', match: /volcengine|火山引擎|火山方舟/, src: volcengine },
  { kind: 'hunyuan', match: /hun[ -]?yuan|混元/, src: hunyuan },
  { kind: 'openai', match: /\bcodex\b|\bopenai\b(?![ -]compat)|\bgpt/, src: openai },
];

function matchBrand(text: string) {
  const normalized = String(text || '')
    .toLowerCase()
    .replaceAll('_', '-');
  return brands.find((brand) => brand.match.test(normalized));
}

export function resolve(id: string, name: string) {
  return matchBrand(name) || matchBrand(id);
}

export function initials(name: string) {
  const [word, next] = String(name || '')
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (!word) return '?';
  const [first, second = ''] = Array.from(word);
  return (first ?? '').toUpperCase() + (next ? (Array.from(next)[0] ?? '').toUpperCase() : second);
}
