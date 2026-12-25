import {
  applyCors,
  type ApiRequest,
  type ApiResponse,
  getCloudinaryConfig,
  getCloudinaryDiagnostics,
  isAuthorizedAdmin,
  sendJson,
  verifyCloudinaryConnection,
} from '../_cloudinary.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res, 'GET, OPTIONS')) return;
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const diagnostics = getCloudinaryDiagnostics();
  const rawVerify = req.query?.verify;
  const wantsVerify =
    (Array.isArray(rawVerify) ? rawVerify[0] : String(rawVerify || '')).trim() === '1';

  if (wantsVerify) {
    const cfg = getCloudinaryConfig();
    if (!cfg) {
      sendJson(res, 200, { ...diagnostics, verified: false });
      return;
    }
    if (!(await isAuthorizedAdmin(req))) {
      sendJson(res, 200, diagnostics);
      return;
    }
    const ping = await verifyCloudinaryConnection(cfg);
    sendJson(res, 200, {
      ...diagnostics,
      verified: ping.verified,
      authStatus: ping.authStatus,
      ...(ping.error ? { error: ping.error } : {}),
    });
    return;
  }

  sendJson(res, 200, diagnostics);
}
