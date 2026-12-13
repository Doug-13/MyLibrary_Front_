// src/pages/Theme/index.js
// Padrão de design do MyLibrary (fonte única de cores, tipografia e medidas).
// Mockup de referência: "MyLibrary – Padrão de design e menu".
//
// Regras rápidas:
// - Amarelo (primary) só para a ação principal da tela, progresso e destaques pequenos.
// - Cabeçalhos de tela ficam no fundo da tela (bg), nunca em faixa amarela.
// - "ink" é o card escuro de destaque (livro atual, meta, desafio principal).
// - Texto sobre amarelo usa onPrimary; texto sobre ink usa onInk.
// - Nunca use hex direto nas telas: use theme.<token>.

const brand = {
  yellow: '#F3D00F',
  yellowPressed: '#E0BE00',
  onYellow: '#111827',
};

export const LightTheme = {
  dark: false,

  // Marca
  primary: brand.yellow,
  primaryPressed: brand.yellowPressed,
  onPrimary: brand.onYellow,
  primarySoft: '#FFF6C7',   // fundo de item ativo, tags "Lendo"
  primaryText: '#7A6200',   // texto/ícone amarelo legível sobre fundo claro

  // Superfícies
  bg: '#F8F9FA',
  card: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F3F4',    // trilhos, abas segmentadas, campos preenchidos
  ink: '#2D3436',           // card escuro de destaque
  inkBorder: '#2D3436',
  onInk: '#FFFFFF',
  scrim: 'rgba(17,24,39,0.45)',

  // Texto
  text: '#2D3436',
  textSecondary: '#636E72',
  label: '#8A959A',         // placeholders, ícones desativados (não use para texto importante)

  // Linhas
  border: '#E0E0E0',
  divider: '#EEEEEE',

  // Ações e status
  secondary: '#4E8CFF',     // fundo de botão social (seguir)
  link: '#2F6FE0',          // links e "Ver mais"
  info: '#1D4FB0',
  infoSoft: '#DCE8FF',
  success: '#1F8A3B',
  successText: '#1F6B33',
  successSoft: '#E5F4E9',
  warning: '#B45309',
  warningSoft: '#FFE9CC',
  error: '#C62F3F',
  danger: '#C62F3F',
  errorSoft: '#FDE7EA',

  // Filtros (chip selecionado)
  chipOn: '#2D3436',
  onChipOn: '#FFFFFF',

  // Legado: era o texto sobre a faixa amarela. Mantido para telas antigas.
  newText: '#2D3436',
};

export const DarkTheme = {
  dark: true,

  primary: brand.yellow,
  primaryPressed: brand.yellowPressed,
  onPrimary: brand.onYellow,
  primarySoft: '#3A3208',
  primaryText: '#F3D00F',

  bg: '#101214',
  card: '#1A1D20',
  surface: '#1A1D20',
  surfaceAlt: '#24282C',
  ink: '#262B30',
  inkBorder: '#363C42',
  onInk: '#FFFFFF',
  scrim: 'rgba(0,0,0,0.6)',

  text: '#F1F3F4',
  textSecondary: '#A9B2B7',
  label: '#7D878C',

  border: '#2E3337',
  divider: '#24282C',

  secondary: '#4E8CFF',
  link: '#7AA7FF',
  info: '#7AA7FF',
  infoSoft: '#1E2C42',
  success: '#4CC26D',
  successText: '#4CC26D',
  successSoft: '#16301F',
  warning: '#F5A524',
  warningSoft: '#3A2A10',
  error: '#FF6B78',
  danger: '#FF6B78',
  errorSoft: '#3A1A1E',

  chipOn: '#F1F3F4',
  onChipOn: '#101214',

  // Legado: texto sobre amarelo.
  newText: '#111827',
};

// Espaçamentos (múltiplos de 4). Margem lateral padrão das telas: spacing.lg.
export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

// Raios: capa de livro 8 · campo 12 · card 16 · card destaque 20 · botão/pílula 22+
export const radius = { cover: 8, sm: 8, md: 12, lg: 16, xl: 20, pill: 999 };

// Tamanho mínimo de área de toque.
export const touch = 44;

// Tipografia (Roboto/System). Use spread: [typography.title, { color: theme.text }]
export const typography = {
  display: { fontSize: 24, fontWeight: '900', lineHeight: 30 },
  title: { fontSize: 20, fontWeight: '900', lineHeight: 26 },
  headline: { fontSize: 22, fontWeight: '900', lineHeight: 28 }, // título do cabeçalho de tela
  subtitle: { fontSize: 16, fontWeight: '800', lineHeight: 22 },
  body: { fontSize: 14, fontWeight: '400', lineHeight: 20 },
  bodyStrong: { fontSize: 14, fontWeight: '700', lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '400', lineHeight: 16 },
  overline: { fontSize: 12, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
  button: { fontSize: 14, fontWeight: '900' },
};

// Sombras leves (cards usam borda; sombra só em elementos flutuantes e capas).
export const shadow = {
  none: {},
  cover: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.18, shadowRadius: 6, elevation: 3 },
  floating: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.18, shadowRadius: 10, elevation: 8 },
};

export default { LightTheme, DarkTheme, spacing, radius, typography, shadow, touch };
