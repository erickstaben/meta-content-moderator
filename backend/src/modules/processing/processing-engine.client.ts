import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { randomUUID } from 'crypto';
import type {
  EngineJobResponse,
  QueueStatsResponse,
  SubmitJobPayload,
} from './processing.types';

@Injectable()
export class ProcessingEngineClient {
  private readonly logger = new Logger(ProcessingEngineClient.name);
  private readonly client: AxiosInstance | null;

  constructor(private readonly configService: ConfigService) {
    const baseURL = configService.get<string>('PROCESSING_ENGINE_BASE_URL');
    const apiKey = configService.get<string>('PROCESSING_ENGINE_API_KEY');

    if (baseURL && apiKey) {
      this.client = axios.create({
        baseURL,
        timeout: 10_000,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
      });
    } else {
      this.client = null;
    }
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  async createJob(payload: SubmitJobPayload): Promise<{ engineJobId: string; priority: number }> {
    const { data } = await this.request<{
      engineJobId: string;
      priority?: number;
    }>('POST', '/v1/jobs', payload);
    return {
      engineJobId: data.engineJobId,
      priority: data.priority ?? payload.priority ?? 50,
    };
  }

  async getJob(engineJobId: string): Promise<EngineJobResponse> {
    const { data } = await this.request<EngineJobResponse>('GET', `/v1/jobs/${engineJobId}`);
    return this.normalizeJob(data);
  }

  async listJobs(params: Record<string, string | number | undefined>): Promise<EngineJobResponse[]> {
    const { data } = await this.request<{ data: EngineJobResponse[] }>('GET', '/v1/jobs', undefined, params);
    return (data.data ?? []).map((j) => this.normalizeJob(j));
  }

  async updateJob(engineJobId: string, body: { priority?: number; deadline?: string | null }): Promise<EngineJobResponse> {
    const { data } = await this.request<EngineJobResponse>('PATCH', `/v1/jobs/${engineJobId}`, body);
    return this.normalizeJob(data);
  }

  async cancelJob(engineJobId: string): Promise<EngineJobResponse> {
    const { data } = await this.request<EngineJobResponse>('POST', `/v1/jobs/${engineJobId}/cancel`);
    return this.normalizeJob(data);
  }

  async getStats(tenantId?: string): Promise<QueueStatsResponse> {
    const { data } = await this.request<QueueStatsResponse>(
      'GET',
      '/v1/queue/stats',
      undefined,
      tenantId ? { tenantId } : undefined,
    );
    return data;
  }

  async health(): Promise<{ status: string }> {
    const baseURL = this.configService.get<string>('PROCESSING_ENGINE_BASE_URL');
    if (!baseURL) return { status: 'not_configured' };
    const { data } = await axios.get(`${baseURL}/v1/health`, { timeout: 5_000 });
    return data;
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH',
    path: string,
    body?: unknown,
    params?: Record<string, string | number | undefined>,
  ): Promise<{ data: T }> {
    if (!this.client) {
      throw new Error('PROCESSING_ENGINE_NOT_CONFIGURED');
    }
    const requestId = randomUUID();
    const response = await this.client.request<T>({
      method,
      url: path,
      data: body,
      params,
      headers: { 'X-Request-Id': requestId },
    });
    return { data: response.data };
  }

  private normalizeJob(job: EngineJobResponse & { engineJobId?: string }): EngineJobResponse {
    return {
      engineJobId: job.engineJobId,
      queueJobId: job.queueJobId,
      tenantId: job.tenantId,
      status: job.status,
      priority: job.priority ?? 50,
      deadline: job.deadline ?? null,
      enqueuedAt: job.enqueuedAt,
      startedAt: job.startedAt ?? null,
      finishedAt: job.finishedAt ?? null,
      canceledAt: job.canceledAt ?? null,
      attempts: job.attempts ?? 0,
      queuePosition: job.queuePosition ?? null,
      error: job.error ?? null,
    };
  }
}
