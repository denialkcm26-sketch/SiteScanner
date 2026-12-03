// Fixed data the rest of the app relies on.

const DEVICES = {
  desktop: { label: 'Desktop', width: 1440, height: 900, mobile: false, ua: null },
  ipad: {
    label: 'iPad', width: 820, height: 1180, mobile: true,
    ua: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
  },
  phone: {
    label: 'Phone', width: 390, height: 844, mobile: true,
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
  },
  // Images and PDF pages are checked as they are, at one size. Not offered as a screen size for websites.
  file: { label: 'File', width: 1400, height: 1600, mobile: false, ua: null, file: true }
};

// Media queries used when a fix only applies to some screen sizes.
const DEVICE_MEDIA = {
  desktop: '(min-width: 1200px)',
  ipad: '(min-width: 600px) and (max-width: 1199px)',
  phone: '(max-width: 599px)'
};

// Every kind of mistake the engine reports: its name, group and how much it costs the score.
const KINDS = {
  'page-overflow': { label: 'Page scrolls sideways', cat: 'layout', weight: 5 },
  'off-screen': { label: 'Text off the screen', cat: 'layout', weight: 4 },
  clipped: { label: 'Text cut off', cat: 'layout', weight: 4 },
  edge: { label: 'Text against the screen edge', cat: 'layout', weight: 1 },
  overlap: { label: 'Overlapping text', cat: 'layout', weight: 5 },
  faded: { label: 'Content stuck faded', cat: 'layout', weight: 4 },
  'empty-box': { label: 'Empty box', cat: 'layout', weight: 2 },
  contrast: { label: 'Low contrast', cat: 'text', weight: 3 },
  'tiny-text': { label: 'Tiny text', cat: 'text', weight: 2 },
  'long-lines': { label: 'Lines too long', cat: 'text', weight: 1 },
  'lone-word': { label: 'Lone word on a heading', cat: 'text', weight: 1 },
  'hero-lines': { label: 'Hero paragraph too long', cat: 'text', weight: 2 },
  'tap-target': { label: 'Tap target too small', cat: 'touch', weight: 2 },
  'broken-image': { label: 'Broken image', cat: 'media', weight: 4 },
  stretched: { label: 'Stretched image', cat: 'media', weight: 2 },
  'no-alt': { label: 'Missing alt text', cat: 'media', weight: 2 },
  'broken-link': { label: 'Broken link', cat: 'media', weight: 3 },
  'icon-off-centre': { label: 'Icon off-centre in its badge', cat: 'icons', weight: 1 },
  'icon-art-off-centre': { label: 'Icon artwork off-centre', cat: 'icons', weight: 1 },
  'icon-text-misaligned': { label: 'Icon not level with text', cat: 'icons', weight: 1 },
  'icon-size-mismatch': { label: 'Icon size differs in its set', cat: 'icons', weight: 1 },
  'icon-out-of-line': { label: 'Icon out of line in its set', cat: 'icons', weight: 1 },
  // images and PDFs
  'low-res': { label: 'Low resolution', cat: 'media', weight: 2 },
  'heavy-file': { label: 'Large file size', cat: 'media', weight: 1 },
  'page-size': { label: 'Page size differs', cat: 'layout', weight: 1 },
  // found by the AI visual check on images and PDFs
  'ai-alignment': { label: 'Elements out of alignment', cat: 'layout', weight: 2 },
  'ai-spacing': { label: 'Uneven spacing', cat: 'layout', weight: 1 },
  'ai-hierarchy': { label: 'Unclear visual hierarchy', cat: 'text', weight: 2 },
  'ai-typo': { label: 'Spelling or typo', cat: 'text', weight: 3 },
  'ai-consistency': { label: 'Inconsistent style', cat: 'layout', weight: 1 },
  'ai-image': { label: 'Image quality', cat: 'media', weight: 2 },
  'ai-brand': { label: 'Off-brand', cat: 'layout', weight: 2 },
  'ai-other': { label: 'Design issue', cat: 'layout', weight: 1 }
};

const CATEGORIES = {
  layout: 'Layout',
  text: 'Text',
  touch: 'Touch',
  media: 'Images and links',
  icons: 'Icons'
};

// Words used to pick the relevant passages from the knowledge sources for each kind of mistake.
const KIND_TERMS = {
  'page-overflow': ['reflow', 'horizontal scrolling', '320', 'zoom', '1.4.10'],
  'off-screen': ['reflow', 'horizontal scrolling', '1.4.10', 'truncated'],
  clipped: ['text spacing', 'clipped', 'truncated', '1.4.12', 'resize text', '1.4.4'],
  edge: ['spacing', 'margin', 'whitespace', 'layout'],
  overlap: ['overlap', 'obscured', 'text spacing', '1.4.12'],
  faded: ['animation', 'motion', 'visible', '2.3.3'],
  'empty-box': ['consistent', 'visual design', 'empty'],
  contrast: ['contrast', 'contrast ratio', '4.5:1', '1.4.3', '1.4.11', 'luminance'],
  'tiny-text': ['text size', 'resize text', '1.4.4', 'legibility', 'font size'],
  'long-lines': ['line length', 'readability', '80 characters', '1.4.8', 'reading'],
  'lone-word': ['typography', 'headings', 'readability'],
  'hero-lines': ['concise', 'clear', 'minimalist', 'cognitive load', 'user needs'],
  'tap-target': ['target size', 'touch target', '2.5.8', '2.5.5', 'pointer', '44'],
  'broken-image': ['non-text content', 'images', '1.1.1'],
  stretched: ['images', 'aspect ratio', 'visual'],
  'no-alt': ['text alternative', 'alt text', 'non-text content', '1.1.1'],
  'broken-link': ['link purpose', '2.4.4', 'navigation', 'error'],
  'icon-off-centre': ['icons', 'alignment', 'consistency'],
  'icon-art-off-centre': ['icons', 'alignment', 'consistency'],
  'icon-text-misaligned': ['icons', 'alignment', 'labels'],
  'icon-size-mismatch': ['icons', 'consistent identification', '3.2.4', 'consistency'],
  'icon-out-of-line': ['icons', 'alignment', 'grid'],
  'low-res': ['images', 'resolution', 'quality', 'visual'],
  'heavy-file': ['performance', 'images', 'load'],
  'page-size': ['consistency', 'layout', 'print'],
  'ai-alignment': ['alignment', 'grid', 'layout', 'visual design'],
  'ai-spacing': ['spacing', 'whitespace', 'proximity', 'layout'],
  'ai-hierarchy': ['hierarchy', 'headings', 'emphasis', 'visual design'],
  'ai-typo': ['language', 'readable', 'content', 'error'],
  'ai-consistency': ['consistent', 'consistency', 'visual design', 'style'],
  'ai-image': ['images', 'quality', 'non-text content'],
  'ai-brand': ['brand', 'logo', 'colour', 'color', 'typeface', 'font', 'tone of voice'],
  'ai-other': ['visual design', 'usability', 'aesthetic']
};

// Knowledge sources the app starts with. You can remove them or add your own in the app.
const DEFAULT_SOURCES = [
  { title: 'EN 301 549 v3.2.1', by: 'ETSI · European accessibility standard', url: 'https://www.etsi.org/deliver/etsi_en/301500_301599/301549/03.02.01_60/en_301549v030201p.pdf' },
  { title: 'EN 301 549 v4.1.1', by: 'ETSI · European accessibility standard', url: 'https://www.etsi.org/deliver/etsi_en/301500_301599/301549/04.01.01_60/en_301549v040101p.pdf' },
  { title: 'WCAG 2.2', by: 'W3C Recommendation', url: 'https://www.w3.org/TR/WCAG22/' },
  { title: 'WCAG 2.2 overview', by: 'AccessibleEU Centre', url: 'https://accessible-eu-centre.ec.europa.eu/content-corner/digital-library/web-content-accessibility-guidelines-wcag-22_en' },
  { title: 'WCAG 2.2 made easy', by: 'Revilla and Carreras, 2025', url: 'https://www.usableyaccesible.com/archivos/Accessibility_Web_WCAG2_2_easy_EN_2025_revilla_carreras.pdf' },
  { title: 'Section 508 Standards Guide', by: 'University of New Mexico IT', url: 'https://it.unm.edu/communications/section-508/Section-508-Standards-Guide.pdf' },
  { title: '508 Guidelines White Paper', by: 'Section 508 guidance', url: 'https://irp.cdn-website.com/ef7fad33/files/uploaded/508%20Guidelines%20White%20Paper.pdf' },
  { title: 'ISO 9241-210', by: 'Human-centred design for interactive systems', url: 'https://www.alekvs.com/wp-content/uploads/2025/06/iso-9241-210.pdf' },
  { title: 'ISO 9241-210 lecture notes', by: 'University of Bologna', url: 'https://dav.students.cs.unibo.it/usability-e-user-experience-design/lucidi/04-iso-9241-210.pdf' },
  { title: 'ISO 9241-210:2019 sample', by: 'iTeh Standards preview', url: 'https://cdn.standards.iteh.ai/samples/77520/8cac787a9e1549e1a7ffa0171dfa33e0/ISO-9241-210-2019.pdf' },
  { title: 'UI/UX design library', by: 'GitHub · justinhartman', url: 'https://github.com/justinhartman/ui-ux-design-library' },
  { title: '10 free UX/UI ebooks', by: 'Fabric Eleven', url: 'https://fabriceleven.com/design/10-free-ux-ui-ebook/' }
];

const PROVIDERS = {
  anthropic: { label: 'Anthropic API key', defaultModel: 'claude-sonnet-5-5', models: ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5'] },
  bedrock: { label: 'Amazon Bedrock', defaultModel: 'global.anthropic.claude-sonnet-5-5', models: ['global.anthropic.claude-sonnet-5-5', 'global.anthropic.claude-opus-5-5', 'global.anthropic.claude-haiku-5-5'] },
  vertex: { label: 'Google Cloud Vertex AI', defaultModel: 'claude-sonnet-5-5', models: ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5'] },
  foundry: { label: 'Microsoft Foundry', defaultModel: 'claude-sonnet-5-5', models: ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5'] },
  copy: { label: 'Copy report to Claude', defaultModel: '', models: [] }
};

const DEFAULT_SETTINGS = {
  provider: 'anthropic',
  models: Object.fromEntries(Object.entries(PROVIDERS).map(([k, v]) => [k, v.defaultModel])),
  bedrock: { region: 'us-east-1' },
  vertex: { projectId: '', region: 'global' },
  foundry: { resource: '' },
  crawlLimit: 20,
  devices: ['desktop', 'ipad', 'phone'],
  fullPage: true,
  signins: [],
  // Images and PDFs: let Claude look at each page for mistakes the automatic checks cannot see
  aiFileCheck: true,
  aiFilePages: 20,
  // General
  openAtLogin: false,
  notifyOnFinish: true,
  startScreen: 'home', // 'home' or 'last'
  // Appearance: 'light', 'dark' or 'system'
  theme: 'light',
  // Updates
  autoUpdate: true,
  lastUpdateCheck: null,
  // Help: the welcome screen on first run, tutorials, help buttons and "What's new" after updates
  tips: true,
  welcomeSeen: false,
  seenVersion: null
};

module.exports = { DEVICES, DEVICE_MEDIA, KINDS, CATEGORIES, KIND_TERMS, DEFAULT_SOURCES, PROVIDERS, DEFAULT_SETTINGS };
