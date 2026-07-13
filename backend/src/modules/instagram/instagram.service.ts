import {
  BadGatewayException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import {
  InstagramLongLivedTokenResponse,
  InstagramMedia,
  InstagramTokenApiResponse,
  InstagramTokenResponse,
  InstagramUserInfo,
} from './types/instagram.types';

@Injectable()
export class InstagramService {
  private readonly logger = new Logger(InstagramService.name);

  constructor(private readonly configService: ConfigService) {}

  async exchangeCodeForToken(code: string): Promise<InstagramTokenResponse> {
    try {
      const response = await axios.post<InstagramTokenApiResponse>(
        'https://api.instagram.com/oauth/access_token',
        new URLSearchParams({
          client_id: this.configService.getOrThrow<string>('INSTAGRAM_CLIENT_ID'),
          client_secret: this.configService.getOrThrow<string>(
            'INSTAGRAM_CLIENT_SECRET',
          ),
          grant_type: 'authorization_code',
          redirect_uri: this.configService.getOrThrow<string>(
            'INSTAGRAM_REDIRECT_URI',
          ),
          code,
        }),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        },
      );

      const data = response.data;
      return {
        access_token: data.access_token,
        user_id: String(data.user_id),
      };
    } catch (error) {
      this.logger.error('Failed to exchange code for token', error);
      throw new BadGatewayException(
        'Instagram authentication service is currently unavailable',
      );
    }
  }

  async exchangeLongLivedToken(shortLivedToken: string): Promise<InstagramLongLivedTokenResponse> {
    try {
      const response = await axios.get<InstagramLongLivedTokenResponse>(
        'https://graph.instagram.com/access_token',
        {
          params: {
            grant_type: 'ig_exchange_token',
            client_secret: this.configService.getOrThrow<string>('INSTAGRAM_CLIENT_SECRET'),
            access_token: shortLivedToken,
          },
        },
      );
      return response.data;
    } catch (error) {
      this.logger.error('Failed to exchange for long-lived Instagram token', error);
      throw new BadGatewayException('Failed to finalize Instagram authentication');
    }
  }

  async refreshLongLivedToken(longLivedToken: string): Promise<InstagramLongLivedTokenResponse> {
    try {
      const response = await axios.get<InstagramLongLivedTokenResponse>(
        'https://graph.instagram.com/refresh_access_token',
        {
          params: {
            grant_type: 'ig_refresh_token',
            access_token: longLivedToken,
          },
        },
      );
      return response.data;
    } catch (error) {
      this.logger.error('Failed to refresh long-lived Instagram token', error);
      throw new BadGatewayException('Failed to refresh Instagram access token');
    }
  }

  async getUserInfo(accessToken: string): Promise<InstagramUserInfo> {
    try {
      const response = await axios.get<InstagramUserInfo>(
        'https://graph.instagram.com/me',
        {
          params: {
            fields: 'id,username',
            access_token: accessToken,
          },
        },
      );
      const data = response.data;
      return {
        id: String(data.id),
        username: data.username,
      };
    } catch (error) {
      this.logger.error('Failed to fetch Instagram user profile', error);
      throw new BadGatewayException('Failed to fetch Instagram profile data');
    }
  }

  async getUserMedia(
    _userId: string,
    accessToken: string,
  ): Promise<InstagramMedia[]> {
    try {
      const response = await axios.get<{ data: InstagramMedia[] }>(
        'https://graph.instagram.com/v18.0/me/media',
        {
          params: {
            fields: 'id,caption,timestamp,media_type,media_url,permalink',
            access_token: accessToken,
          },
        },
      );
      return response.data.data ?? [];
    } catch (error) {
      this.logger.error('Failed to fetch Instagram media list', error);
      throw new BadGatewayException('Failed to fetch Instagram media list');
    }
  }

  async getMediaDetails(mediaId: string, accessToken: string): Promise<InstagramMedia> {
    try {
      const response = await axios.get<InstagramMedia>(
        `https://graph.instagram.com/v18.0/${mediaId}`,
        {
          params: {
            fields: 'id,caption,timestamp,media_type,media_url,permalink',
            access_token: accessToken,
          },
        },
      );
      return response.data;
    } catch (error) {
      this.logger.error('Failed to fetch Instagram media details', error);
      throw new InternalServerErrorException('Failed to fetch media details');
    }
  }

  async subscribeToWebhooks(
    instagramUserId: string,
    accessToken: string,
    fields: string[],
  ): Promise<{ success: boolean }> {
    if (!fields.length) {
      return { success: false };
    }

    try {
      const response = await axios.post<{ success: boolean }>(
        `https://graph.instagram.com/v18.0/${instagramUserId}/subscribed_apps`,
        null,
        {
          params: {
            subscribed_fields: fields.join(','),
            access_token: accessToken,
          },
        },
      );
      return { success: response.data.success === true };
    } catch (error) {
      this.logger.warn(
        `Failed to subscribe Instagram webhooks for user ${instagramUserId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return { success: false };
    }
  }
}
