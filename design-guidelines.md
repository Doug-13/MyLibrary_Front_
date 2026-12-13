# 🎨 Padrão de Design – MyLibrary App

Fonte única: `src/pages/Theme/index.js` (cores claro/escuro, espaçamentos, raios, tipografia, sombras).
Componentes prontos: `src/components/ui` (`ScreenHeader`, `AppButton`, `AppCard`, `Chip`, `StatusTag`, `SectionHeader`, `useAppTheme`).
Mockup de referência: "MyLibrary – Padrão de design e menu" (Home Vitrine + Menu A).

## Regras
- **Nunca use hex direto nas telas.** Use `theme.<token>` (via `useContext(ThemeContext)` ou `useAppTheme()`).
- **Cabeçalho de tela**: sempre `<ScreenHeader title=... />` no fundo da tela. Nada de faixa amarela.
- **Amarelo (`primary`)** só para a ação principal, progresso, FAB e pequenos destaques. Texto sobre amarelo: `onPrimary`.
- **Card de destaque escuro (`ink`)** para o item mais importante da tela (livro atual, meta, desafio principal). Texto sobre ele: `onInk`.
- **Cards comuns**: `surface` + borda `border`, raio 16, sem sombra pesada.
- **Item ativo / selecionado**: fundo `primarySoft` com ícone/texto `primaryText`.
- **Filtros**: `Chip` (selecionado = `chipOn`). **Status**: `StatusTag` (Lendo, Lido, Emprestado…).
- **Links e "Ver mais"**: `link`.
- **Tema escuro**: tudo vem do tema; `useDarkMode()` ou `isDark` do contexto já resolvem o modo "sistema".

## Tokens principais
| Token | Claro | Escuro |
|---|---|---|
| primary | #F3D00F | #F3D00F |
| onPrimary | #111827 | #111827 |
| primarySoft / primaryText | #FFF6C7 / #7A6200 | #3A3208 / #F3D00F |
| bg | #F8F9FA | #101214 |
| surface (card) | #FFFFFF | #1A1D20 |
| surfaceAlt | #F1F3F4 | #24282C |
| ink (destaque) | #2D3436 | #262B30 |
| text / textSecondary | #2D3436 / #636E72 | #F1F3F4 / #A9B2B7 |
| border | #E0E0E0 | #2E3337 |
| link | #2F6FE0 | #7AA7FF |
| success / error | #1F8A3B / #C62F3F | #4CC26D / #FF6B78 |

## Tipografia (Roboto/System)
Display 24/900 · Cabeçalho 22/900 · Título de seção 20/900 · Subtítulo 16/800 · Corpo 14 · Legenda 12 · Rótulo 12/800 caixa alta.

## Medidas
Espaços 4 · 8 · 12 · 16 · 24 · 32 (margem da tela 16) · Raios: capa 8, campo 12, card 16, destaque 20, botão/pílula 22+ · Área de toque mínima 44.

## Navegação
- **Menu lateral (Modelo A, gaveta limpa)**: avatar + nome, grupos Biblioteca / Social, rodapé Configurações, Ajuda, Sair. Item ativo em pílula `primarySoft`.
- **Barra inferior**: fundo `surface`, ícone ativo dentro de pílula `primarySoft`, botão central "+" amarelo.
