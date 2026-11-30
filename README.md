# 🥊 Mais Team

Site da Mais Team (Muay Thai), com:

- **Site público** com grade de horários vinda do banco, professores, galeria e contato pelo WhatsApp.
- **App do aluno e do professor (PWA)** em `/app`: o aluno confirma presença nas aulas, **marca presença escaneando um QR code** e acompanha a própria evolução, e o professor faz a chamada pelo celular.
- **Painel administrativo** em `/admin`: horários, professores, alunos, QR code da recepção, galeria, patrocinadores e contato.

Stack: Node.js + Express, banco SQLite embutido no Node (`node:sqlite`), frontend em HTML/CSS/JS puros servido pelo próprio backend.

## Requisitos

- Node.js **22.13 ou mais novo**

## Rodando

```bash
cd backend
npm install
npm start          # ou: npm run dev (reinicia ao salvar)
```

| Endereço | O que é |
|---|---|
| http://localhost:5000 | Site |
| http://localhost:5000/app | App do aluno / professor (instalável no celular) |
| http://localhost:5000/admin | Painel administrativo |

> O PWA só pode ser instalado em `localhost` ou em **HTTPS**. Em produção, use um domínio com certificado.

### Primeiro acesso

Se o banco não tiver nenhum admin, o servidor cria o usuário `Admin`:

- Com `ADMIN_PASSWORD` definido no `backend/.env`, ela vira a senha.
- Sem `ADMIN_PASSWORD`, uma senha aleatória é gerada e **mostrada uma única vez no console**.

Troque a senha no painel, na aba **Minha conta**. Esqueceu? Rode no servidor:

```bash
cd backend
npm run reset-senha -- Admin MinhaNovaSenha123
```

## Contas e papéis

| Papel | Como é criado | Entra em | O que faz |
|---|---|---|---|
| **Admin** | Automático no primeiro start | `/admin` (usuário) | Tudo: horários, professores, alunos, conteúdo do site |
| **Professor** | Pelo admin, aba **Professores** | `/app` (celular + senha) | Faz a chamada, vê a lista de alunos e a frequência, edita o próprio perfil e foto (aparece no site) |
| **Aluno** | Ele mesmo, em `/app` → **Criar conta** | `/app` (celular + senha) | Confirma presença ("Vou!") nas aulas dos próximos 7 dias e vê treinos, sequência e histórico |

Esqueceu a senha? O aluno pede ao admin, que usa **Alunos → Nova senha**.

### Como funciona a presença

1. O aluno toca em **Vou!** numa aula (até 7 dias antes). Pode desistir até a aula começar.
2. Na aba **Chamada**, o professor vê quem confirmou e marca ✓ presente ou ✗ falta. Também pode adicionar quem apareceu sem confirmar.
3. As presenças alimentam a aba **Evolução** do aluno (total, mês e semanas seguidas) e a frequência na lista de alunos.

Se a aula tiver limite de **vagas**, o app mostra "Lotada" quando enche.

### Presença por QR code

O aluno chega na academia, escaneia um QR e a presença entra na hora (sem o professor precisar marcar).

| QR | Onde fica | Como funciona |
|---|---|---|
| **QR da aula** | Tela do professor: app → **Chamada** → aula de hoje → **Mostrar QR da aula** | Troca a cada 15 s e cada código vale ~2 min (foto mandada no grupo não adianta). Mostra ao vivo quem chegou e mantém a tela acesa. |
| **QR fixo** | Painel → aba **QR Code** → **Imprimir cartaz** | Vale para a aula que estiver acontecendo. **Gerar novo QR** invalida o cartaz antigo. |

- O QR funciona de **30 min antes** do início até o **fim** da aula.
- O aluno lê pelo botão **Escanear QR** do app (câmera dentro do app) ou pela câmera do celular: o QR é um link `/app/?qr=...` que abre o app e registra. Sem login, ele entra (ou cria a conta) e a presença é registrada em seguida.
- Os códigos são assinados com HMAC (chave derivada do `JWT_SECRET`): não dá para inventar um. Trocar o `JWT_SECRET` invalida todos os QR, inclusive o impresso.
- Se houver duas turmas no mesmo horário com o QR fixo, o app pergunta qual (ou usa a que o aluno confirmou com "Vou!").
- Na Chamada, quem marcou pelo QR aparece como **Presente · via QR 📷**. O professor continua podendo corrigir.
- Leitores: `BarcodeDetector` nativo quando existe (Android/Chrome) e `frontend/vendor/jsQR.js` como reserva (iPhone). O QR é desenhado por `frontend/vendor/qrcode.js`.

### Estúdio do professor (aba **Site** do app)

Professores e admin, pelo celular:

- **Postar foto no site**: câmera ou galeria + legenda. A foto é reduzida no celular (máx. 1600 px) e aparece na galeria do site na hora, com o nome do professor e o selo **Novo** por 3 dias. Dá para ocultar ou apagar (só quem postou ou o admin).
- **Fotos do site**: troca a capa e as fotos das turmas Muay Thai, Kids e Feminino; ↺ volta para a foto padrão.
- **Grade de treinos**: cria, edita (turma, dia, horário, professor, vagas, ativa) e apaga aulas. A agenda do site e o app mudam na hora.

| Método | Rota | Acesso |
|---|---|---|
| POST · PUT · DELETE | `/api/posts` · `/api/posts/:id` | professor/admin (`image` + `caption`) |
| GET | `/api/staff/gallery` · `/api/staff/professors` | professor/admin |
| POST · DELETE | `/api/site/images/:slot` (hero, muay, kids, fem) | professor/admin |
| CRUD | `/api/admin/classes` | professor/admin |

## Configuração (`backend/.env`)

Copie `backend/.env.example` para `backend/.env`. Tudo é opcional:

| Variável | Para quê |
|---|---|
| `PORT` | Porta do servidor (padrão 5000) |
| `JWT_SECRET` | Chave dos logins. Vazia = gerada e salva em `backend/data/jwt_secret` |
| `ADMIN_USER` / `ADMIN_PASSWORD` | Admin inicial, usados só quando não existe nenhum admin |
| `TZ_ACADEMIA` | Fuso usado para "hoje" e horários das aulas (padrão `America/Sao_Paulo`) |
| `TRUST_PROXY` | `1` se rodar atrás de Nginx/Cloudflare, para o limite de tentativas usar o IP real |

## Onde ficam os dados

| Caminho | Conteúdo |
|---|---|
| `backend/data/maisteam.db` | Banco SQLite (usuários, aulas, presenças, conteúdo) |
| `backend/data/jwt_secret` | Chave dos logins (se `JWT_SECRET` não estiver no `.env`) |
| `backend/uploads/` | Fotos, logos e fotos de professores |

Essas pastas ficam fora do git. **Faça backup de `backend/data/` e `backend/uploads/`.**

Bancos de versões antigas são migrados sozinhos no start: colunas novas são criadas, e a grade padrão é cadastrada se ainda não houver aulas.

## Estrutura

```
backend/
  server.js              monta o Express, arquivos estáticos e erros
  src/core.js            config, banco + migrações, upload, autenticação
  src/routes/auth.js     login, cadastro de aluno, perfil, senha
  src/routes/content.js  configurações, patrocinadores, galeria
  src/routes/academy.js  grade de aulas, equipe, cadastro de pessoas (admin)
  src/routes/attendance.js  check-in do aluno, chamada do professor e QR de presença
frontend/
  index.html, css/mais.css, js/mais.js   site (visual próprio: cartaz de luta tailandês)
  app/                                   PWA (index, app.js, app.css, sw.js, manifest)
  admin.html, login.html, js/admin.js    painel
  vendor/qrcode.js, vendor/jsQR.js       gerar e ler QR (sem build, MIT / Apache-2.0)
```

## API

| Método | Rota | Acesso |
|---|---|---|
| POST | `/api/auth/login` | público (celular ou usuário; 10 tentativas / 15 min) |
| POST | `/api/auth/register` | público (cadastro de aluno; 5 / hora por IP) |
| GET · PUT | `/api/auth/me` · `/api/me` · `/api/auth/password` | logado |
| POST | `/api/me/photo` | professor/admin |
| GET | `/api/classes` · `/api/team` · `/api/settings` · `/api/sponsors` · `/api/gallery` | público |
| GET | `/api/app/sessions` · `/api/app/history` | logado (aulas dos próximos 7 dias, histórico) |
| POST · DELETE | `/api/app/checkins` | logado (`{class_id, date}`) |
| GET | `/api/prof/sessions?date=` · `/api/prof/students?q=` | professor/admin |
| PUT | `/api/prof/attendance` | professor/admin (`{class_id, date, user_id, status}`) |
| GET | `/api/prof/qr?class_id=&date=` | professor/admin (QR da aula + presentes; só hoje, 30 min antes até o fim) |
| POST | `/api/app/qr-checkin` | aluno (`{code}` ou `{code, class_id}`; responde `choose` se houver 2 turmas) |
| GET · POST | `/api/admin/qr-fixed` · `/api/admin/qr-fixed/regenerate` | admin (QR da recepção) |
| CRUD | `/api/admin/classes` · `/api/admin/users?role=` | admin |
| CRUD | `/api/sponsors` · `/api/gallery` · `PUT /api/settings` | admin |

## Fotos provisórias

As fotos em `frontend/img` (hero, turma-*, galeria-*) são do Unsplash (licença Unsplash, uso livre): Anastase Maragos, Ahmad Thomas, engin akyurt, Pablo Rebolledo e Allan Ferreira. Troque pelas fotos reais da academia assim que possível.

## GitHub Pages

A branch `gh-pages` recebe só a pasta `frontend` (`git subtree split --prefix frontend`). Sem servidor, o site usa a grade padrão e o app abre em modo demonstração.
