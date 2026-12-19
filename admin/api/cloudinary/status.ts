import {
  applyCors,
  type ApiRequest,
  type ApiResponse,
  getCloudinaryConfig,
  sendJson,
} from '../_cloudinary.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res, 'GET, OPTIONS')) return;
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  const configured = Boolean(getCloudinaryConfig());
  sendJson(res, 200, { configured, provider: configured ? 'cloudinary' : 'local' });
}
