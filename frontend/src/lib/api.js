export { createApiClient, buildAuthHeaders, clearStoredAuth, fetchSession, login } from '../auth/session';

import { createApiClient } from '../auth/session';

export const api = createApiClient();
