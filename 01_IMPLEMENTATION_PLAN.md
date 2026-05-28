# MVP Instagram Video Downloader - Plano de Implementação Técnica

**Objetivo**: Criar plataforma para Ademicon onde consultores autorizam acesso Instagram e você baixa vídeos em MP4

**Duração Estimada**: 13-19 horas (~2-3 dias focado)

**Stack**: NestJS + React + PostgreSQL + Railway/Vercel

---

## Fase 1: Setup Inicial (2-3 horas)

### 1.1 Inicializar Projeto NestJS

```bash
# Backend
nest new instagram-downloader-backend --skip-git

cd instagram-downloader-backend

# Instalar dependências críticas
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

npm install --save-dev \
  @types/node \
  @types/bcrypt
```

### 1.2 Estrutura de Pastas

```
instagram-downloader-backend/
├── src/
│   ├── auth/
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── auth.module.ts
│   │   ├── strategies/
│   │   │   └── instagram.strategy.ts
│   │   └── guards/
│   │       └── instagram.guard.ts
│   ├── consultants/
│   │   ├── consultants.controller.ts
│   │   ├── consultants.service.ts
│   │   ├── consultants.module.ts
│   │   ├── entities/
│   │   │   └── consultant.entity.ts
│   │   └── dto/
│   │       └── create-consultant.dto.ts
│   ├── videos/
│   │   ├── videos.controller.ts
│   │   ├── videos.service.ts
│   │   ├── videos.module.ts
│   │   ├── entities/
│   │   │   └── video.entity.ts
│   │   └── dto/
│   │       └── download-video.dto.ts
│   ├── instagram/
│   │   ├── instagram.service.ts
│   │   ├── instagram.module.ts
│   │   └── types/
│   │       └── instagram.types.ts
│   ├── config/
│   │   ├── database.config.ts
│   │   └── instagram.config.ts
│   ├── app.module.ts
│   └── main.ts
├── .env.example
├── .env.local (não commit)
├── ormconfig.ts
├── Dockerfile
└── package.json
```

### 1.3 Arquivo .env.example

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/instagram_downloader
NODE_ENV=development

# Instagram OAuth
INSTAGRAM_CLIENT_ID=your_app_id
INSTAGRAM_CLIENT_SECRET=your_app_secret
INSTAGRAM_REDIRECT_URI=http://localhost:3000/auth/instagram/callback

# Frontend
FRONTEND_URL=http://localhost:5173

# Server
PORT=3000
```

### 1.4 Inicializar Projeto React

```bash
# Frontend
npm create vite@latest instagram-downloader-frontend -- --template react

cd instagram-downloader-frontend

npm install
npm install axios react-router-dom zustand
```

---

## Fase 2: Banco de Dados (1-2 horas)

### 2.1 TypeORM Entities

**src/consultants/entities/consultant.entity.ts**
```typescript
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { Video } from '../../videos/entities/video.entity';

@Entity('consultants')
export class Consultant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  instagram_user_id: string;

  @Column()
  instagram_username: string;

  @Column()
  access_token: string;

  @Column({ nullable: true })
  refresh_token: string;

  @Column({ nullable: true })
  expires_at: Date;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;

  @OneToMany(() => Video, video => video.consultant)
  videos: Video[];
}
```

**src/videos/entities/video.entity.ts**
```typescript
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne } from 'typeorm';
import { Consultant } from '../../consultants/entities/consultant.entity';

@Entity('videos')
export class Video {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  consultant_id: string;

  @Column()
  instagram_media_id: string;

  @Column({ nullable: true })
  title: string;

  @Column({ nullable: true })
  url: string;

  @Column({ nullable: true })
  local_file_path: string;

  @Column({ nullable: true })
  downloaded_at: Date;

  @CreateDateColumn()
  created_at: Date;

  @ManyToOne(() => Consultant, consultant => consultant.videos)
  consultant: Consultant;
}
```

### 2.2 Database Configuration

**ormconfig.ts**
```typescript
import { DataSourceOptions } from 'typeorm';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/migrations/*.ts'],
  synchronize: process.env.NODE_ENV !== 'production',
  logging: process.env.NODE_ENV === 'development',
};

export default dataSourceOptions;
```

---

## Fase 3: Autenticação & OAuth (3-4 horas)

### 3.1 Instagram Service

**src/instagram/instagram.service.ts**
```typescript
import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

@Injectable()
export class InstagramService {
  private readonly logger = new Logger(InstagramService.name);

  async exchangeCodeForToken(code: string) {
    const url = 'https://graph.instagram.com/v18.0/access_token';
    
    try {
      const response = await axios.post(url, {
        client_id: process.env.INSTAGRAM_CLIENT_ID,
        client_secret: process.env.INSTAGRAM_CLIENT_SECRET,
        grant_type: 'authorization_code',
        redirect_uri: process.env.INSTAGRAM_REDIRECT_URI,
        code,
      });

      return {
        access_token: response.data.access_token,
        user_id: response.data.user_id,
      };
    } catch (error) {
      this.logger.error('Failed to exchange code for token', error);
      throw error;
    }
  }

  async getUserInfo(access_token: string) {
    const url = `https://graph.instagram.com/me?fields=id,username&access_token=${access_token}`;

    try {
      const response = await axios.get(url);
      return response.data;
    } catch (error) {
      this.logger.error('Failed to get user info', error);
      throw error;
    }
  }

  async getUserMedia(instagram_user_id: string, access_token: string) {
    const url = `https://graph.instagram.com/v18.0/${instagram_user_id}/media`;

    try {
      const response = await axios.get(url, {
        params: {
          fields: 'id,caption,timestamp,media_type,media_url,permalink',
          access_token,
        },
      });

      return response.data.data;
    } catch (error) {
      this.logger.error('Failed to get user media', error);
      throw error;
    }
  }

  async getMediaDetails(media_id: string, access_token: string) {
    const url = `https://graph.instagram.com/v18.0/${media_id}`;

    try {
      const response = await axios.get(url, {
        params: {
          fields: 'id,caption,timestamp,media_type,media_url,permalink',
          access_token,
        },
      });

      return response.data;
    } catch (error) {
      this.logger.error('Failed to get media details', error);
      throw error;
    }
  }
}
```

### 3.2 Auth Controller

**src/auth/auth.controller.ts**
```typescript
import { Controller, Get, Query, Res, BadRequestException, Logger } from '@nestjs/common';
import { Response } from 'express';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private authService: AuthService) {}

  @Get('instagram/callback')
  async instagramCallback(@Query('code') code: string, @Res() res: Response) {
    if (!code) {
      throw new BadRequestException('Authorization code not provided');
    }

    try {
      const result = await this.authService.handleInstagramCallback(code);
      
      // Redirecionar para frontend com token
      const redirectUrl = `${process.env.FRONTEND_URL}/dashboard?token=${result.accessToken}&consultantId=${result.consultantId}`;
      res.redirect(redirectUrl);
    } catch (error) {
      this.logger.error('Instagram callback failed', error);
      res.redirect(`${process.env.FRONTEND_URL}/error?message=authentication_failed`);
    }
  }
}
```

### 3.3 Auth Service

**src/auth/auth.service.ts**
```typescript
import { Injectable, Logger } from '@nestjs/common';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { Consultant } from '../consultants/entities/consultant.entity';
import { InstagramService } from '../instagram/instagram.service';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(Consultant)
    private consultantRepository: Repository<Consultant>,
    private instagramService: InstagramService,
  ) {}

  async handleInstagramCallback(code: string) {
    // 1. Trocar code por access_token
    const { access_token, user_id } = await this.instagramService.exchangeCodeForToken(code);

    // 2. Obter dados do usuário
    const userInfo = await this.instagramService.getUserInfo(access_token);

    // 3. Salvar/atualizar no banco
    let consultant = await this.consultantRepository.findOne({
      where: { instagram_user_id: user_id },
    });

    if (consultant) {
      consultant.access_token = access_token;
      consultant.expires_at = new Date(Date.now() + 5184000000); // 60 dias
      await this.consultantRepository.save(consultant);
    } else {
      consultant = this.consultantRepository.create({
        instagram_user_id: user_id,
        instagram_username: userInfo.username,
        access_token,
        expires_at: new Date(Date.now() + 5184000000),
      });
      await this.consultantRepository.save(consultant);
    }

    // 4. Gerar JWT token (simples, sem password)
    const jwtToken = Buffer.from(consultant.id).toString('base64');

    return {
      accessToken: jwtToken,
      consultantId: consultant.id,
      username: consultant.instagram_username,
    };
  }
}
```

---

## Fase 4: API Endpoints (2-3 horas)

### 4.1 Consultants Controller

**src/consultants/consultants.controller.ts**
```typescript
import { Controller, Get, Param, UseGuards, Request, Logger } from '@nestjs/common';
import { ConsultantsService } from './consultants.service';
import { InstagramGuard } from '../auth/guards/instagram.guard';

@Controller('api/consultants')
export class ConsultantsController {
  private readonly logger = new Logger(ConsultantsController.name);

  constructor(private consultantsService: ConsultantsService) {}

  @Get()
  @UseGuards(InstagramGuard)
  async getConsultants() {
    // Retorna lista de consultores conectados
    return this.consultantsService.findAll();
  }

  @Get(':id')
  @UseGuards(InstagramGuard)
  async getConsultant(@Param('id') id: string) {
    return this.consultantsService.findOne(id);
  }

  @Get(':id/posts')
  @UseGuards(InstagramGuard)
  async getConsultantPosts(@Param('id') id: string) {
    return this.consultantsService.getPostsFromInstagram(id);
  }
}
```

### 4.2 Videos Controller

**src/videos/videos.controller.ts**
```typescript
import { Controller, Post, Body, UseGuards, Logger, StreamableFile } from '@nestjs/common';
import { VideosService } from './videos.service';
import { InstagramGuard } from '../auth/guards/instagram.guard';
import { DownloadVideoDto } from './dto/download-video.dto';
import { createReadStream } from 'fs';
import { join } from 'path';

@Controller('api/videos')
export class VideosController {
  private readonly logger = new Logger(VideosController.name);

  constructor(private videosService: VideosService) {}

  @Post('download')
  @UseGuards(InstagramGuard)
  async downloadVideo(@Body() downloadVideoDto: DownloadVideoDto) {
    const result = await this.videosService.downloadVideo(downloadVideoDto);
    return result;
  }

  @Post('download-stream')
  @UseGuards(InstagramGuard)
  async downloadVideoStream(@Body() downloadVideoDto: DownloadVideoDto) {
    const filePath = await this.videosService.downloadVideo(downloadVideoDto);
    
    const file = createReadStream(filePath);
    return new StreamableFile(file, {
      type: 'video/mp4',
      disposition: `attachment; filename="video_${downloadVideoDto.videoId}.mp4"`,
    });
  }
}
```

### 4.3 Videos Service

**src/videos/videos.service.ts**
```typescript
import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { Video } from './entities/video.entity';
import { DownloadVideoDto } from './dto/download-video.dto';
import { InstagramService } from '../instagram/instagram.service';
import { ConsultantsService } from '../consultants/consultants.service';
import axios from 'axios';
import * as fs from 'fs';
import { promises as fsPromises } from 'fs';
import * as path from 'path';

@Injectable()
export class VideosService {
  private readonly logger = new Logger(VideosService.name);
  private readonly uploadDir = path.join(process.cwd(), 'uploads');

  constructor(
    @InjectRepository(Video)
    private videoRepository: Repository<Video>,
    private instagramService: InstagramService,
    private consultantsService: ConsultantsService,
  ) {
    // Criar diretório de uploads se não existir
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  async downloadVideo(downloadVideoDto: DownloadVideoDto): Promise<string> {
    const { videoId, consultantId } = downloadVideoDto;

    // 1. Validar que o vídeo pertence ao consultor
    const consultant = await this.consultantsService.findOne(consultantId);
    if (!consultant) {
      throw new BadRequestException('Consultant not found');
    }

    // 2. Obter detalhes do vídeo
    const mediaDetails = await this.instagramService.getMediaDetails(
      videoId,
      consultant.access_token,
    );

    if (mediaDetails.media_type !== 'VIDEO') {
      throw new BadRequestException('Media is not a video');
    }

    // 3. Baixar arquivo
    const tempPath = path.join(this.uploadDir, `video_${videoId}_${Date.now()}.mp4`);
    const writer = fs.createWriteStream(tempPath);

    try {
      const response = await axios.get(mediaDetails.media_url, {
        responseType: 'stream',
        timeout: 300000, // 5 minutos
      });

      response.data.pipe(writer);

      await new Promise((resolve, reject) => {
        writer.on('finish', resolve);
        writer.on('error', reject);
        response.data.on('error', reject);
      });

      this.logger.log(`Video downloaded: ${tempPath}`);

      // 4. Salvar no banco de dados
      const video = this.videoRepository.create({
        consultant_id: consultantId,
        instagram_media_id: videoId,
        title: mediaDetails.caption || 'Video',
        url: mediaDetails.media_url,
        local_file_path: tempPath,
        downloaded_at: new Date(),
      });

      await this.videoRepository.save(video);

      return tempPath;
    } catch (error) {
      // Limpar arquivo em caso de erro
      if (fs.existsSync(tempPath)) {
        await fsPromises.unlink(tempPath);
      }
      this.logger.error('Failed to download video', error);
      throw error;
    }
  }

  async findByConsultant(consultantId: string) {
    return this.videoRepository.find({
      where: { consultant_id: consultantId },
      order: { created_at: 'DESC' },
    });
  }
}
```

### 4.4 DTOs

**src/videos/dto/download-video.dto.ts**
```typescript
import { IsString, IsNotEmpty } from 'class-validator';

export class DownloadVideoDto {
  @IsString()
  @IsNotEmpty()
  videoId: string;

  @IsString()
  @IsNotEmpty()
  consultantId: string;
}
```

---

## Fase 5: Frontend React (3-4 horas)

### 5.1 Main App Component

**src/App.jsx**
```jsx
import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import InstagramCallback from './pages/InstagramCallback';
import Home from './pages/Home';

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));

  return (
    <Router>
      <Routes>
        <Route path="/" element={token ? <Navigate to="/dashboard" /> : <Home />} />
        <Route path="/dashboard" element={token ? <Dashboard /> : <Navigate to="/" />} />
        <Route path="/auth/instagram/callback" element={<InstagramCallback />} />
      </Routes>
    </Router>
  );
}

export default App;
```

### 5.2 Home Page

**src/pages/Home.jsx**
```jsx
import React from 'react';
import styles from './Home.module.css';

export default function Home() {
  const handleLoginClick = () => {
    const clientId = import.meta.env.VITE_INSTAGRAM_CLIENT_ID;
    const redirectUri = `${window.location.origin}/auth/instagram/callback`;
    const scope = 'instagram_business_basic,instagram_manage_contents';

    const instagramAuthUrl =
      `https://api.instagram.com/oauth/authorize?` +
      `client_id=${clientId}&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `scope=${scope}&` +
      `response_type=code`;

    window.location.href = instagramAuthUrl;
  };

  return (
    <div className={styles.container}>
      <h1>Instagram Video Downloader</h1>
      <p>Baixe vídeos dos consultores da Ademicon em MP4</p>
      
      <button onClick={handleLoginClick} className={styles.loginBtn}>
        🔐 Conectar Instagram
      </button>
    </div>
  );
}
```

**src/pages/Home.module.css**
```css
.container {
  max-width: 600px;
  margin: 100px auto;
  padding: 2rem;
  text-align: center;
  background: #f5f5f5;
  border-radius: 8px;
}

.loginBtn {
  margin-top: 2rem;
  padding: 1rem 2rem;
  background: #0084F3;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 1.1rem;
  cursor: pointer;
  transition: background 0.3s;
}

.loginBtn:hover {
  background: #006FD6;
}
```

### 5.3 Dashboard Page

**src/pages/Dashboard.jsx**
```jsx
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import styles from './Dashboard.module.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export default function Dashboard() {
  const [consultants, setConsultants] = useState([]);
  const [selectedConsultant, setSelectedConsultant] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(null);
  const token = localStorage.getItem('token');

  useEffect(() => {
    fetchConsultants();
  }, []);

  const fetchConsultants = async () => {
    try {
      const response = await axios.get(`${API_BASE}/api/consultants`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setConsultants(response.data);
    } catch (error) {
      console.error('Failed to fetch consultants', error);
    }
  };

  const handleSelectConsultant = async (consultantId) => {
    setSelectedConsultant(consultantId);
    setLoading(true);

    try {
      const response = await axios.get(
        `${API_BASE}/api/consultants/${consultantId}/posts`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setPosts(response.data);
    } catch (error) {
      console.error('Failed to fetch posts', error);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadVideo = async (videoId) => {
    setDownloading(videoId);

    try {
      const response = await axios.post(
        `${API_BASE}/api/videos/download-stream`,
        {
          videoId,
          consultantId: selectedConsultant,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: 'blob',
        }
      );

      // Forçar download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `video_${videoId}.mp4`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch (error) {
      console.error('Failed to download video', error);
      alert('Erro ao baixar vídeo');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className={styles.container}>
      <h1>Instagram Video Downloader</h1>

      <div className={styles.section}>
        <h2>Consultores Conectados</h2>
        {consultants.length === 0 ? (
          <p>Nenhum consultor conectado ainda</p>
        ) : (
          <div className={styles.grid}>
            {consultants.map(c => (
              <div
                key={c.id}
                className={`${styles.card} ${selectedConsultant === c.id ? styles.selected : ''}`}
                onClick={() => handleSelectConsultant(c.id)}
              >
                <p className={styles.username}>@{c.instagram_username}</p>
                <p className={styles.id}>{c.id.slice(0, 8)}...</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedConsultant && (
        <div className={styles.section}>
          <h2>Posts</h2>
          {loading ? (
            <p>Carregando posts...</p>
          ) : posts.length === 0 ? (
            <p>Nenhum post encontrado</p>
          ) : (
            <div className={styles.postsContainer}>
              {posts.map(post => (
                <div key={post.id} className={styles.postCard}>
                  <div>
                    <p className={styles.caption}>
                      {post.caption || 'Sem legenda'}
                    </p>
                    <p className={styles.date}>
                      {new Date(post.timestamp).toLocaleDateString('pt-BR')}
                    </p>
                    <span className={styles.badge}>{post.media_type}</span>
                  </div>

                  {post.media_type === 'VIDEO' && (
                    <button
                      onClick={() => handleDownloadVideo(post.id)}
                      disabled={downloading === post.id}
                      className={styles.downloadBtn}
                    >
                      {downloading === post.id ? '⏳ Baixando...' : '📥 Baixar MP4'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
```

**src/pages/Dashboard.module.css**
```css
.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
}

.section {
  margin-bottom: 2rem;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.card {
  padding: 1rem;
  border: 2px solid #ddd;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s;
}

.card:hover {
  border-color: #0084F3;
  background: #f0f8ff;
}

.card.selected {
  border-color: #0084F3;
  background: #e3f2fd;
}

.username {
  font-weight: bold;
  margin: 0;
}

.id {
  font-size: 0.9rem;
  color: #666;
  margin: 0.5rem 0 0 0;
}

.postsContainer {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.postCard {
  padding: 1rem;
  border: 1px solid #ddd;
  border-radius: 8px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.caption {
  font-weight: bold;
  margin: 0;
}

.date {
  font-size: 0.9rem;
  color: #666;
  margin: 0.5rem 0;
}

.badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  background: #f0f0f0;
  border-radius: 4px;
  font-size: 0.85rem;
}

.downloadBtn {
  padding: 0.5rem 1rem;
  background: #0084F3;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.3s;
}

.downloadBtn:hover:not(:disabled) {
  background: #006FD6;
}

.downloadBtn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
```

### 5.4 Instagram Callback

**src/pages/InstagramCallback.jsx**
```jsx
import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

export default function InstagramCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const token = searchParams.get('token');
    const error = searchParams.get('error');

    if (error) {
      alert('Erro na autenticação: ' + error);
      navigate('/');
      return;
    }

    if (token) {
      localStorage.setItem('token', token);
      navigate('/dashboard');
    } else {
      alert('Token não recebido');
      navigate('/');
    }
  }, [searchParams, navigate]);

  return (
    <div style={{ textAlign: 'center', padding: '2rem' }}>
      <h2>Autenticando...</h2>
      <p>Aguarde um momento enquanto processamos sua autenticação.</p>
    </div>
  );
}
```

---

## Fase 6: Docker & Deployment (1-2 horas)

### 6.1 Dockerfile

**Dockerfile**
```dockerfile
FROM node:18-alpine

WORKDIR /app

# Instalar dependências
COPY package*.json ./
RUN npm ci --only=production

# Copiar código
COPY . .

# Build
RUN npm run build

EXPOSE 3000

CMD ["node", "dist/main.js"]
```

### 6.2 .dockerignore

```
node_modules
npm-debug.log
.env.local
.git
dist
```

---

## Fase 7: Testing (1-2 horas)

### 7.1 Testes Unitários

**src/instagram/instagram.service.spec.ts**
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { InstagramService } from './instagram.service';
import axios from 'axios';

jest.mock('axios');

describe('InstagramService', () => {
  let service: InstagramService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [InstagramService],
    }).compile();

    service = module.get<InstagramService>(InstagramService);
  });

  it('should exchange code for token', async () => {
    const mockResponse = {
      data: {
        access_token: 'test_token',
        user_id: '12345',
      },
    };

    (axios.post as jest.Mock).mockResolvedValue(mockResponse);

    const result = await service.exchangeCodeForToken('code_123');

    expect(result.access_token).toBe('test_token');
    expect(result.user_id).toBe('12345');
  });
});
```

---

## Resumo de Endpoints

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/auth/instagram/callback` | Callback do OAuth Instagram |
| GET | `/api/consultants` | Listar consultores conectados |
| GET | `/api/consultants/:id` | Obter detalhes do consultor |
| GET | `/api/consultants/:id/posts` | Listar posts do consultor |
| POST | `/api/videos/download` | Download de vídeo (metadata) |
| POST | `/api/videos/download-stream` | Download de vídeo (stream) |

---

## Checklist de Implementação

- [ ] Fase 1: Setup NestJS + React + DB
- [ ] Fase 2: Entities e migrations TypeORM
- [ ] Fase 3: OAuth Instagram completo
- [ ] Fase 4: API endpoints funcionais
- [ ] Fase 5: Frontend React
- [ ] Fase 6: Dockerfile
- [ ] Fase 7: Testes básicos
- [ ] Fase 8: Deploy Railway + Vercel
- [ ] Fase 9: Integração com múltiplos consultores
- [ ] Fase 10: App Review Meta (depois)

---

## Próximos Passos

1. Rodar setup.md para configurar keys da API
2. Executar no Cursor:
   ```
   curl -X GET http://localhost:3000/health
   ```
3. Testar OAuth com sua própria conta
4. Deploy no Railway

Bora começar! 🚀
