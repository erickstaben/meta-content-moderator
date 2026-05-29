export type InstagramTokenApiResponse = {
  access_token: string;
  user_id: string | number;
};

export type InstagramTokenResponse = {
  access_token: string;
  user_id: string;
};

export type InstagramLongLivedTokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
};

export type InstagramUserInfo = {
  id: string;
  username: string;
};

export type InstagramMedia = {
  id: string;
  caption?: string;
  timestamp: string;
  media_type: string;
  media_url?: string;
  permalink?: string;
};
