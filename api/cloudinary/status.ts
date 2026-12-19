import {
  applyCors,
  ApiRequest,
  ApiResponse,
  getCloudinaryConfig,
  sendJson,
} from '../_cloudinary';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res, 'GET, OPTIONS')) return;
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  const configured = Boolean(getCloudinaryConfig());
  sendJson(res, 200, { configured, provider: configured ? 'cloudinary' : 'local' });
}
