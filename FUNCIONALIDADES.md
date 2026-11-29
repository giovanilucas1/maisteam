# O que este site faz (modelo para outra academia)

Resumo de tudo o que o sistema do Mais Team entrega, para servir de base a um site parecido para outra academia de artes marciais. No fim tem o checklist do que trocar.

O sistema tem três partes, todas servidas pelo mesmo servidor Node:

| Parte | Endereço | Para quem |
|---|---|---|
| Site público | `/` | Qualquer visitante |
| App do aluno e do professor (PWA, instalável no celular) | `/app` | Alunos e professores |
| Painel administrativo | `/admin` | Dono / administrador da academia |

---

## 1. Site público

Página única, escura, com identidade forte (preto + uma cor de destaque) e muita animação.

**Abertura e topo**
- Tela de carregamento com o logo.
- Menu fixo que some ao rolar para baixo e volta ao rolar para cima. No celular vira menu em tela cheia.
- Botões "Treine grátis" e "Área do aluno" no topo.
- Barra de progresso da leitura no alto da página.

**Hero (primeira tela)**
- Foto da academia de fundo com efeito de profundidade.
- Faíscas animadas subindo (canvas). Pausam fora da tela para não gastar bateria.
- Frase de impacto gigante e números animados (modalidades, treinos por semana, gratuito, idade mínima). Os treinos por semana são contados da grade.
- Emblema com o logo, anel de texto girando e inclinação 3D seguindo o mouse.

**Seções**
1. **Faixa animada** com as modalidades.
2. **Modalidades**: painéis que expandem ao passar o mouse, com foto, descrição, tags, dias e horários (calculados da grade) e link para a grade.
3. **Horários**: tabela montada a partir do banco.
   - Destaca o dia de hoje.
   - Indicador **"Ao vivo: Muay Thai até 20:30"** durante a aula, ou **"Próximo treino: Boxe · amanhã às 09:00"** fora dela.
   - Filtro por modalidade.
4. **App do aluno**: chamada para criar conta, com um celular animado mostrando o app.
5. **Galeria**: mosaico de fotos e vídeos do YouTube, filtro Fotos/Vídeos e visualização em tela cheia (lightbox).
6. **Benefícios**: blocos com destaque "R$ 0 · 100% gratuito".
7. **Sobre**: frase de impacto, missão e valores.
8. **Equipe ("Nossos mestres")**: professores cadastrados no painel, com foto, graduação, modalidades e bio. Só aparece se houver professor marcado para o site.
9. **Patrocinadores**: faixa de patrocinador oficial em destaque e, abaixo, carrossel dos patrocinadores cadastrados no painel.
10. **Depoimentos**.
11. **FAQ** em acordeão.
12. **Contato**: formulário que abre o WhatsApp com a mensagem pronta (nome, telefone, modalidade), mapa do Google e endereço.
13. **Rodapé** com redes sociais (só as cadastradas), links e nome gigante da academia.

**Detalhes**
- Botão flutuante de WhatsApp (só aparece se o número estiver cadastrado).
- Cursor personalizado e botões "magnéticos" no computador.
- Brilho que segue o mouse nos cards e textura de grão de filme.
- Respeita "reduzir movimento" do sistema e funciona bem no celular.

---

## 2. App do aluno (PWA em `/app`)

- **Conta**: o aluno cria sozinho, com nome, celular (que é o login), e-mail opcional, modalidades, senha e confirmação de "14 anos ou autorização dos responsáveis".
- **Instalação**: dá para instalar no celular. O app mostra o botão "Instalar" no Android e o passo a passo no iPhone.
- **Offline**: abre sem internet e mostra os últimos dados carregados.

**Aba Aulas**
- Saudação e cartão do próximo treino com contagem regressiva ("Começa em 2h15" / "Rolando agora").
- Números: treinos totais, treinos no mês e semanas seguidas 🔥.
- Aulas dos próximos 7 dias, agrupadas por dia, com filtro por modalidade.
- Cada aula mostra horário, professor e quantas pessoas vão, com o botão **"Vou!"**.
  - Confirmar solta confete e mostra uma mensagem.
  - Dá para desistir até a aula começar.
  - Com limite de vagas, aparece **"Lotada"** quando enche.

**Aba Evolução**
- Total, mês, sequência de semanas e frase motivacional conforme a sequência.
- Gráfico de treinos por modalidade.
- Histórico com presente / faltou / confirmado.

**Aba Perfil**
- Editar dados e modalidades, trocar senha, instalar o app e sair.

---

## 3. App do professor (mesmo `/app`, conta criada pelo admin)

**Aba Chamada**
- Faixa de dias (7 para trás e 7 para frente). Se hoje não tem aula, abre no próximo dia com treino.
- Cada aula do dia mostra confirmados, presentes e faltas, e destaca "Sua turma".
- Lista de quem confirmou, com botões **✓ presente** e **✗ faltou** (tocar de novo desfaz).
- **"Todos confirmados vieram"** marca todo mundo de uma vez.
- **"+ Adicionar aluno"** busca por nome ou celular e inclui quem apareceu sem confirmar.
- Em dias futuros, o professor pode tirar alguém da lista.

**Aba Alunos**
- Busca, modalidades, último treino, presenças nos últimos 30 dias (com cor por frequência) e botão de WhatsApp.

**Aba Perfil**
- Graduação, bio e foto (aparecem no site), mais os dados e a senha.

---

## 4. Painel administrativo (`/admin`)

| Aba | O que faz |
|---|---|
| **Horários** | Monta a grade semanal: modalidade, dia, início/fim, professor, limite de vagas, ativa/inativa. O site e o app atualizam na hora. |
| **Professores** | Cadastra professor (nome, celular/login, senha, graduação, modalidades, bio, foto, "mostrar no site", ativo). |
| **Alunos** | Lista com presenças e último treino, busca, redefinir senha, desativar/reativar, excluir. |
| **Galeria** | Fotos (upload) e vídeos do YouTube, com título, descrição, ordem e visível/oculto. |
| **Patrocinadores** | Nome, link, logo (upload), ordem e visível/oculto. |
| **Contato e redes** | WhatsApp, endereço, busca do mapa, Instagram, Facebook e YouTube. |
| **Minha conta** | Trocar a senha do admin. |

---

## 4.1 Presença por QR code

- **Aluno**: botão **"Cheguei! Escanear QR"** na aba Aulas (abre a câmera dentro do app) ou a câmera nativa do celular. Presença confirmada com confete e o nome da aula.
- **Professor**: na Chamada, aula de hoje → **Mostrar QR da aula**. QR em tela cheia que troca a cada 15 s, barra de tempo, contador e nomes de quem chegou ao vivo, tela sempre acesa.
- **Admin**: aba **QR Code** com o QR fixo da recepção, **Imprimir cartaz** (A4), **Baixar SVG** e **Gerar novo QR** (invalida o antigo).
- Janela: de 30 min antes até o fim da aula. QR da tela vale ~2 min. Códigos assinados (HMAC).
- Na chamada aparece "Presente · via QR 📷".

## 5. Regras de negócio

- **Papéis**: admin (painel), professor (chamada) e aluno (check-in). Professor e aluno entram pelo celular.
- **Check-in**: o aluno confirma aulas de hoje até 7 dias à frente. Pode desistir até o início da aula e enquanto o professor não tiver marcado presença.
- **Chamada**: presente/falta só no dia da aula ou depois, e o professor ajusta até 60 dias para trás.
- **Sequência**: semanas seguidas com pelo menos uma presença. A semana atual não quebra a sequência.
- **Horário**: tudo calculado no fuso da academia (`America/Sao_Paulo` por padrão).
- **Segurança**:
  - Senhas com hash (bcrypt) e login com token (JWT).
  - Limite de tentativas: login 10 a cada 15 minutos e cadastro 5 por hora, por IP.
  - Upload só de imagens, até 10 MB.
- **Senha esquecida**: o admin redefine pelo painel (não há recuperação por e-mail).

---

## 6. Dados guardados (SQLite)

| Tabela | Conteúdo |
|---|---|
| `users` | Admin, professores e alunos (papel, nome, celular, e-mail, modalidades, graduação, bio, foto, mostrar no site, ativo) |
| `classes` | Aulas da grade (modalidade, dia da semana, início, fim, professor, vagas, ativa) |
| `checkins` | Uma linha por aluno por aula por data (status: confirmado, presente, faltou) |
| `gallery` | Fotos e vídeos |
| `sponsors` | Patrocinadores |
| `settings` | WhatsApp, endereço, mapa e redes sociais |

---

## 7. Tecnologia

- Node.js 22.13+ com Express e SQLite embutido (`node:sqlite`), sem banco externo nem módulo nativo.
- Frontend em HTML, CSS e JavaScript puros, sem framework e sem etapa de build.
- PWA com manifest, service worker e ícones.
- Versão estática no GitHub Pages: o site usa a grade padrão e o app roda em **modo demonstração** com dados de exemplo.

---

## 8. Checklist para adaptar a outra academia

**Identidade**
- [ ] Nome da academia: textos, `<title>`, rodapé, manifest do app (`frontend/app/manifest.webmanifest`).
- [ ] Logo (`frontend/img/logo.png`) e ícones do app (`frontend/app/icons/`, gerados a partir do logo).
- [ ] Cor de destaque: variáveis `--primary` / `--fire` em `css/site.css`, `app/app.css` e `css/admin.css`.
- [ ] Fotos das modalidades e da academia (`frontend/img/*.webp`).

**Conteúdo**
- [ ] Modalidades: lista `MODALITIES` em `backend/src/core.js` e os painéis/cores no site e no app (`MOD` em `app/app.js` e `site.js`).
- [ ] Grade inicial (`GRID` em `backend/src/core.js`). Depois, a grade é ajustada pelo painel.
- [ ] Textos: hero, benefícios, missão/valores, FAQ, depoimentos (use depoimentos reais).
- [ ] Cidade, endereço e mapa (padrões em `backend/src/core.js`; depois pelo painel).
- [ ] Patrocinador oficial (bloco `.official` em `index.html`) ou remover a faixa.
- [ ] Regras: idade mínima, "gratuito" (se a academia cobra, trocar os textos de "R$ 0 / 100% gratuito").

**Depois de publicar**
- [ ] Cadastrar WhatsApp e redes em **Contato e redes**.
- [ ] Cadastrar professores e ligar cada aula ao professor.
- [ ] Hospedar com **HTTPS** (necessário para instalar o app no celular).
