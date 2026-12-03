# Plano de Melhoria de UX/UI - Estilo "SaaS Tranquilo"

## Visão Geral
O objetivo é transformar a interface do "Marido de Aluguel" em um design moderno, limpo e com baixo contraste, que transmita paz e confiança no momento da contratação do profissional.

## Emoção & Identidade
- **Emoção:** Tranquilidade, Confiança, Profissionalismo.
- **Paleta de Cores (Proposta):** 
  - **Primary:** Verde Sálvia (Sage Green) ou Azul Ardósia (Slate Blue). Cores que transmitem calma e segurança, fugindo do laranja vibrante atual.
  - **Backgrounds:** Branco puro ou cinza/off-white extremamente sutil.
  - **Textos:** Cinza escuro (Slate/Zinc) ao invés de preto absoluto, para reduzir o contraste e a fadiga visual.
- **Geometria:** Bordas levemente arredondadas (radius de 0.5rem a 0.75rem). Clean e estruturado.

## Ações Práticas

### 1. Atualização do Sistema de Cores (`src/styles.css`)
- Alterar as variáveis `oklch` para tons mais suaves.
- Reduzir a intensidade de sombras e glows. Substituir `shadow-md` agressivos por bordas de 1px sutis ou `shadow-sm` muito difusas.
- Remover gradientes muito pesados, optando por superfícies mais sólidas e opacas.

### 2. Refinamento de Componentes (shadcn/ui)
- Atualizar botões para terem um visual mais "flat" ou com micro-interações suaves no hover (sem saltos bruscos).
- Inputs e formulários com bordas bem finas e foco sutil (sem rings muito grossos).

### 3. Layouts e Espaçamento (Whitespace)
- **Landing Page (`src/routes/index.tsx`):** Aumentar drasticamente o espaçamento entre as seções (usar `py-24` ou `py-32`). Deixar os elementos respirarem.
- **Páginas de Profissionais (`src/routes/profissional.$id.tsx`):** Criar um fluxo de leitura vertical claro. Informações importantes bem espaçadas.

### 4. Remoção de Clichês
- Evitar os típicos fundos "mesh gradient" coloridos se eles gerarem agitação visual.
- Reduzir o uso de "glassmorphism" pesado, preferindo fundos brancos/cinzas sólidos que são mais fáceis de ler.

## Ordem de Execução
1. Atualizar o `src/styles.css` com a nova paleta.
2. Revisar o layout da Landing Page (`src/routes/index.tsx`).
3. Revisar componentes chave (Cards, Botões).
4. Revisar as telas internas (Dashboard, Perfil do Profissional).
