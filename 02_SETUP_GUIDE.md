# Setup Guide - Ferramentas e Keys de API

**Objetivo**: Guia completo para obter todas as chaves e configurar ambiente local

---

## Parte 1: Meta Developer Console

### 1.1 Criar Conta Meta for Developers

1. Ir em https://developers.facebook.com/
2. Clique em "Get Started"
3. Crie uma conta Meta (ou use conta Facebook existente)
4. Confirme email

### 1.2 Criar App

1. No Dashboard, clique "Create App"
2. Escolha tipo: **"Consumer"** (não Business)
3. Nome: "Instagram Video Downloader" (ou seu nome)
4. Email de contato: seu email
5. Preencha o tipo de app
6. Clique "Create App"

### 1.3 Obter App ID e App Secret

Após criar a app:
1. Vá em **Settings > Basic**
2. Copie:
   ```
   App ID:     [seu app id aqui]
   App Secret: [seu app secret aqui] ⚠️ NUNCA compartilhe!
   ```

3. Salve em um arquivo seguro ou gerenciador de senhas

### 1.4 Adicionar Instagram Graph API Product

1. No Dashboard da app, clique **"+ Add Product"**
2. Busque "Instagram Graph API"
3. Clique "Set Up"
4. Selecione o tipo: **Instagram Graph API**

### 1.5 Configurar OAuth Redirect URI

1. Vá em **Settings > Basic**
2. Procure por "App Domains"
3. Adicione:
   ```
   localhost
   localhost:3000
   localhost:5173
   ```

4. Vá em **Products > Instagram Graph API > Settings**
5. Procure por "OAuth Redirect URIs" ou "Valid OAuth Redirect URIs"
6. Adicione:
   ```
   http://localhost:3000/auth/instagram/callback
   http://localhost:5173/auth/instagram/callback
   ```

7. Para produção, adicione depois:
   ```
   https://seu-dominio.com/auth/instagram/callback
   ```

### 1.6 Configurar Scopes Necessários

Na mesma página de Settings do Instagram Graph API:
1. Procure por "App Roles" ou "Permissions"
2. Solicite permissões:
   - [ ] `instagram_business_basic`
   - [ ] `instagram_manage_contents`
   - [ ] `instagram_manage_insights`
   - [ ] `instagram_manage_comments`

(Você pode adicionar mais depois se necessário)

---

## Parte 2: Criar Conta Instagram Professional

Você precisa de uma conta Instagram Professional para testar:

### 2.1 Converter Conta para Professional

1. Abra Instagram mobile app
2. Vá em Settings → Account Type and Tools
3. Clique "Switch to professional account"
4. Escolha "Creator" ou "Business"
5. Selecione uma categoria
6. Confirme

### 2.2 Conectar Facebook Page

1. Vá em Settings → Linked Accounts
2. Clique "Conectar Facebook Page"
3. Crie/selecione uma Facebook Page
4. Autorize a conexão

**Importante**: Você precisa dessa página para testar OAuth!

---

## Parte 3: PostgreSQL Local

### 3.1 Instalar PostgreSQL

**macOS (Homebrew):**
```bash
brew install postgresql@15
brew services start postgresql@15
```

**Ubuntu/Debian:**
```bash
sudo apt-get update
sudo apt-get install postgresql postgresql-contrib
sudo systemctl start postgresql
```

**Windows:**
- Download: https://www.postgresql.org/download/windows/
- Instale e lembre da senha do usuário `postgres`

### 3.2 Criar Banco de Dados Local

```bash
# Conectar ao PostgreSQL
psql -U postgres

# Dentro do psql:
CREATE DATABASE instagram_downloader;
CREATE USER instagram_user WITH PASSWORD 'sua_senha_segura';
ALTER ROLE instagram_user SET client_encoding TO 'utf8';
ALTER ROLE instagram_user SET default_transaction_isolation TO 'read committed';
ALTER ROLE instagram_user SET default_transaction_deferrable TO on;
ALTER ROLE instagram_user SET timezone TO 'UTC';
GRANT ALL PRIVILEGES ON DATABASE instagram_downloader TO instagram_user;

# Sair
\q
```

### 3.3 Testar Conexão

```bash
psql -U instagram_user -d instagram_downloader -h localhost

# Você deve estar conectado. Digite \q para sair
```

---

## Parte 4: Arquivo .env.local

Crie arquivo `.env.local` na raiz do projeto backend:

```env
# ========== BANCO DE DADOS ==========
DATABASE_URL=postgresql://instagram_user:sua_senha_segura@localhost:5432/instagram_downloader

# ========== AMBIENTE ==========
NODE_ENV=development
PORT=3000

# ========== INSTAGRAM OAUTH ==========
INSTAGRAM_CLIENT_ID=seu_app_id_aqui
INSTAGRAM_CLIENT_SECRET=seu_app_secret_aqui
INSTAGRAM_REDIRECT_URI=http://localhost:3000/auth/instagram/callback

# ========== FRONTEND ==========
FRONTEND_URL=http://localhost:5173

# ========== LOGGING ==========
LOG_LEVEL=debug
```

**⚠️ Importante:**
- Nunca commit `.env.local` (adicione ao `.gitignore`)
- Nunca compartilhe `INSTAGRAM_CLIENT_SECRET`
- Para produção, use variáveis de ambiente da plataforma (Railway, Vercel)

---

## Parte 5: Arquivo .env Frontend (Vite)

Crie arquivo `.env` na pasta do frontend:

```env
VITE_INSTAGRAM_CLIENT_ID=seu_app_id_aqui
VITE_API_URL=http://localhost:3000
```

Ou para produção:
```env
VITE_INSTAGRAM_CLIENT_ID=seu_app_id_aqui
VITE_API_URL=https://seu-api-railway.up.railway.app
```

---

## Parte 6: Instalação de Ferramentas de Desenvolvimento

### 6.1 Node.js e npm

**Verificar versão:**
```bash
node --version  # Deve ser 18+
npm --version   # Deve ser 9+
```

**Instalar (se necessário):**
- https://nodejs.org/

### 6.2 Curl (para testar APIs)

**macOS:**
```bash
brew install curl
```

**Ubuntu:**
```bash
sudo apt-get install curl
```

**Windows:**
- Já vem com Windows 10+ via PowerShell
- Ou instale: https://curl.se/download.html

### 6.3 Postman (opcional, para testar endpoints)

- Download: https://www.postman.com/downloads/
- Importe a coleção de endpoints depois

### 6.4 Cursor IDE (recomendado)

- https://cursor.com/
- Melhor para esse projeto (AI-powered, bom para NestJS)

---

## Parte 7: Configuração inicial do Projeto

### 7.1 Clonar / Inicializar

```bash
# Se clonando um repo existente
git clone seu-repo
cd seu-repo

# Se começando do zero
mkdir instagram-downloader
cd instagram-downloader

# Criar estrutura
mkdir instagram-downloader-backend
mkdir instagram-downloader-frontend
```

### 7.2 Setup Backend

```bash
cd instagram-downloader-backend

# Criar projeto NestJS
nest new . --skip-git

# Instalar dependências
npm install --save \
  @nestjs/typeorm \
  @nestjs/config \
  typeorm \
  pg \
  axios \
  dotenv \
  bcrypt \
  class-validator \
  class-transformer \
  @nestjs/jwt \
  @nestjs/passport \
  passport-jwt \
  passport-local

npm install --save-dev @types/bcrypt

# Criar arquivo .env.local
cp .env.example .env.local

# Editar .env.local com suas chaves
nano .env.local  # ou use seu editor favorito
```

### 7.3 Setup Frontend

```bash
cd ../instagram-downloader-frontend

# Criar projeto React com Vite
npm create vite@latest . -- --template react

npm install

# Instalar dependências
npm install axios react-router-dom zustand

# Criar arquivo .env
cat > .env << EOF
VITE_INSTAGRAM_CLIENT_ID=seu_app_id_aqui
VITE_API_URL=http://localhost:3000
EOF
```

### 7.4 Testar Setup Localmente

**Terminal 1 - Backend:**
```bash
cd instagram-downloader-backend
npm run start:dev
# Deve estar rodando em http://localhost:3000
```

**Terminal 2 - Frontend:**
```bash
cd instagram-downloader-frontend
npm run dev
# Deve estar rodando em http://localhost:5173
```

**Terminal 3 - Testar:**
```bash
# Testar health check do backend
curl http://localhost:3000/health

# Ou abra no navegador:
# http://localhost:5173
```

---

## Parte 8: Testar OAuth Localmente

### 8.1 Pré-requisitos

- Backend rodando em http://localhost:3000
- Frontend rodando em http://localhost:5173
- Conta Instagram Professional criada
- Instagram Client ID configurado

### 8.2 Fluxo de Teste

1. Abra http://localhost:5173 no navegador
2. Clique em "Conectar Instagram"
3. Você será redirecionado para Instagram Login
4. Autorize a app (sua própria app testando)
5. Será redirecionado de volta com token
6. Deve aparecer no Dashboard

### 8.3 Debugar Problemas

Se der erro, cheque:

```bash
# 1. Backend rodando?
curl http://localhost:3000/health

# 2. Variáveis de ambiente corretas?
echo $INSTAGRAM_CLIENT_ID
echo $INSTAGRAM_CLIENT_SECRET

# 3. URL de callback configurada na Meta?
# Ir em: https://developers.facebook.com/apps/seu_app_id/settings/basic/

# 4. Logs do backend
# Deve estar no terminal onde rodou "npm run start:dev"
```

---

## Parte 9: Ambiente de Produção (Railway)

### 9.1 Criar Conta Railway

1. Ir em https://railway.app/
2. Clique "Start New Project"
3. Conecte seu GitHub
4. Autorize Railway

### 9.2 Criar Projeto Railway

```bash
# Instalar CLI Railway
npm install -g @railway/cli

# Fazer login
railway login

# Inicializar projeto
cd instagram-downloader-backend
railway init

# Seguir as instruções
```

### 9.3 Configurar Variáveis de Ambiente

Via Dashboard Railway:

```
INSTAGRAM_CLIENT_ID = seu_app_id
INSTAGRAM_CLIENT_SECRET = seu_app_secret
INSTAGRAM_REDIRECT_URI = https://seu-app-railway.up.railway.app/auth/instagram/callback
FRONTEND_URL = https://seu-app-vercel.vercel.app
NODE_ENV = production
```

### 9.4 Configurar PostgreSQL no Railway

1. No Dashboard do Railway
2. Clique "+ New"
3. Selecione "Database"
4. Escolha "PostgreSQL"
5. A DATABASE_URL será criada automaticamente
6. Copie: `RAILWAY_DATABASE_URL`

### 9.5 Deploy

```bash
# Fazer push para github
git add .
git commit -m "Initial commit"
git push origin main

# Railway detecta mudanças e faz deploy automaticamente
# Ou faça manual:
railway up
```

---

## Parte 10: Vercel para Frontend

### 10.1 Criar Conta Vercel

1. Ir em https://vercel.com/
2. Clique "Sign Up"
3. Conecte seu GitHub

### 10.2 Deploy Frontend

```bash
cd instagram-downloader-frontend

# Instalar Vercel CLI
npm install -g vercel

# Deploy
vercel

# Configurar variáveis de ambiente
# VITE_INSTAGRAM_CLIENT_ID = seu_app_id
# VITE_API_URL = https://seu-app-railway.up.railway.app
```

### 10.3 Atualizar URLs na Meta Console

Após deploy:

1. Ir em https://developers.facebook.com/apps/seu_app_id/settings/basic/
2. Atualizar "App Domains":
   ```
   seu-app-vercel.vercel.app
   ```

3. Ir em Instagram Graph API Settings
4. Atualizar "Valid OAuth Redirect URIs":
   ```
   https://seu-app-vercel.vercel.app/auth/instagram/callback
   ```

---

## Parte 11: Checklist Final de Setup

- [ ] Conta Meta for Developers criada
- [ ] App criada no Meta Console
- [ ] App ID e App Secret obtidos e salvos com segurança
- [ ] Instagram Graph API produto adicionado
- [ ] OAuth Redirect URI configurado (local + produção)
- [ ] Conta Instagram Professional criada
- [ ] Facebook Page conectada à conta Instagram
- [ ] PostgreSQL instalado e banco criado
- [ ] `.env.local` preenchido com todas as variáveis
- [ ] Frontend `.env` preenchido
- [ ] Node.js 18+ instalado
- [ ] Backend rodando em `http://localhost:3000`
- [ ] Frontend rodando em `http://localhost:5173`
- [ ] OAuth testado localmente com sua conta
- [ ] Railway configurado (opcional para MVP)
- [ ] Vercel configurado (opcional para MVP)

---

## Parte 12: Próximas Etapas

1. **Abrir `01_IMPLEMENTATION_PLAN.md`**
2. **Jogar no Cursor** a parte de setup
3. **Executar**:
   ```bash
   npm run start:dev  # Backend
   npm run dev        # Frontend
   ```
4. **Testar OAuth** conforme descrito em 8.2
5. **Implementar endpoints** seguindo `01_IMPLEMENTATION_PLAN.md`

---

## Troubleshooting Rápido

### "PostgreSQL connection refused"
```bash
# Verificar se PostgreSQL está rodando
psql -U postgres

# Se não, reiniciar
brew services start postgresql@15  # macOS
sudo systemctl start postgresql     # Linux
```

### "INSTAGRAM_CLIENT_ID undefined"
```bash
# Verificar .env.local
cat .env.local

# Recarregar variáveis
source .env.local  # Linux/macOS
# Ou reiniciar o terminal
```

### "OAuth redirect URI mismatch"
```
Checar que a URL em:
- .env.local INSTAGRAM_REDIRECT_URI
- Meta Console > Instagram Graph API Settings > Valid OAuth Redirect URIs
São EXATAMENTE iguais (incluindo http vs https)
```

### "Frontend not connecting to backend"
```
Checar:
1. Backend rodando em :3000
2. Frontend .env tem VITE_API_URL=http://localhost:3000
3. CORS habilitado no backend (NestJS default é OK)
4. Abrir DevTools (F12) > Network tab > verificar requests
```

---

## Contato & Suporte

Se travar em algum passo:
1. Checar os logs (terminal onde rodou o comando)
2. Googlar o erro completo
3. Ir em documentação oficial:
   - Meta: https://developers.facebook.com/docs/instagram-api
   - NestJS: https://docs.nestjs.com/
   - Vite: https://vitejs.dev/

Boa sorte! 🚀
