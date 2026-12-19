import {
  applyCors,
  type ApiRequest,
  type ApiResponse,
  getCloudinaryConfig,
  readJsonBody,
  requireSignedInUser,
  sendJson,
  uploadImageDataUrlToCloudinary,
} from '../_cloudinary.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res, 'POST, OPTIONS')) return;
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  if (!(await requireSignedInUser(req, res))) return;
  const cfg = getCloudinaryConfig();
  if (!cfg) {
    sendJson(res, 503, {
      error:
        'Cloudinary is not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Vercel Environment Variables.',
    });
    return;
  }
  try {
    const body = await readJsonBody(req);
    const dataUrl = String(body.dataUrl || '');
    if (!dataUrl) {
      sendJson(res, 400, { error: 'Image data is required.' });
      return;
    }
    const saved = await uploadImageDataUrlToCloudinary(dataUrl, 'sellers', cfg);
    sendJson(res, 201, saved);
  } catch (err) {
    sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Failed to upload seller image to Cloudinary.',
    });
  }
}
