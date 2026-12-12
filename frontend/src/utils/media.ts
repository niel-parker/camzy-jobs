/**
 * Resolves an uploaded media/asset path (logo, avatar, resume) to a reachable absolute URL.
 * Supports:
 * - Local optimistic preview URLs (blob: / data:)
 * - Relative paths (/uploads/logos/..., /uploads/avatars/..., etc.)
 * - Production domain https://jobs.camzytech.com -> https://api.jobs.camzytech.com
 * - Rewriting accidental localhost:4000 links on production
 */
export function getApiHost(): string {
  let apiHost = 'http://localhost:4000';
  if (typeof window !== 'undefined') {
    if (window.location.hostname === 'jobs.camzytech.com' || window.location.hostname.endsWith('.camzytech.com')) {
      apiHost = 'https://api.jobs.camzytech.com';
    } else if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      apiHost = `${window.location.protocol}//api.${window.location.host.replace(/^jobs\./, '')}`;
    }
  } else if (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL) {
    try {
      const parsed = new URL(process.env.NEXT_PUBLIC_API_URL);
      apiHost = parsed.origin;
    } catch {
      // fallback
    }
  }
  return apiHost;
}

export function resolveMediaUrl(url?: string | null): string {
  if (!url || typeof url !== 'string' || !url.trim()) {
    return '';
  }

  const trimmed = url.trim();

  // Instant local previews (blob: or data:)
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return trimmed;
  }

  const apiHost = getApiHost();

  // If already absolute URL:
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    // If it mistakenly has localhost:4000 in a production environment, rewrite to apiHost
    if (apiHost !== 'http://localhost:4000' && trimmed.includes('localhost:4000')) {
      return trimmed.replace('http://localhost:4000', apiHost);
    }
    return trimmed;
  }

  // Relative path (e.g. /uploads/logos/...)
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${apiHost}${cleanPath}`;
}

export function resolveResumeDownloadUrl(url?: string | null, preferredFilename?: string): string {
  const resolved = resolveMediaUrl(url);
  if (!resolved) return '';
  if (resolved.startsWith('blob:') || resolved.startsWith('data:')) {
    return resolved;
  }

  const apiHost = getApiHost();
  const s3OrUploadsMatch = resolved.match(/\/(?:api\/v1\/candidates\/)?(resumes|uploads\/(?:resumes|avatars|logos|gst))\/([^?#]+)/i);
  if (s3OrUploadsMatch) {
    const [, folderPath, file] = s3OrUploadsMatch;
    const isResume = folderPath.toLowerCase().endsWith('resumes');
    const base = isResume
      ? `${apiHost}/api/v1/candidates/resumes/${file}`
      : `${apiHost}/${folderPath.replace(/^\/+/, '')}/${file}`;
    const params = new URLSearchParams({ download: '1' });
    if (preferredFilename) {
      params.set('filename', preferredFilename);
    }
    return `${base}?${params.toString()}`;
  }

  return resolved;
}

function deriveDownloadFilename(rawUrl: string, preferredFilename?: string): string {
  let pathPart = '';
  try {
    pathPart = new URL(rawUrl, 'http://localhost').pathname;
  } catch {
    pathPart = rawUrl.split('?')[0] || '';
  }
  const baseFromUrl = decodeURIComponent(pathPart.split('/').pop() || '') || 'resume.pdf';
  const extMatch = baseFromUrl.match(/(\.[a-z0-9]{1,8})$/i);
  const ext = extMatch ? extMatch[1] : '.pdf';

  if (preferredFilename && preferredFilename.trim()) {
    const cleaned = preferredFilename.trim().replace(/[^a-zA-Z0-9._-]+/g, '_');
    return /\.[a-z0-9]{1,8}$/i.test(cleaned) ? cleaned : `${cleaned}${ext}`;
  }
  return baseFromUrl;
}

function getStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem('jp_access_token');
  } catch {
    return null;
  }
}

function isProtectedApiResumeUrl(url: string): boolean {
  const apiHost = getApiHost();
  return (
    url.startsWith(apiHost) ||
    url.includes('/api/v1/candidates/resumes/') ||
    url.includes('/uploads/resumes/')
  );
}

/**
 * Triggers a direct authenticated browser file download without opening a new tab.
 */
export async function downloadResumeDirect(
  rawUrl?: string | null,
  preferredFilename?: string,
): Promise<boolean> {
  if (typeof window === 'undefined' || !rawUrl || rawUrl.includes('example.com')) {
    return false;
  }

  const downloadUrl = resolveResumeDownloadUrl(rawUrl, preferredFilename);
  if (!downloadUrl) return false;

  const filename = deriveDownloadFilename(downloadUrl, preferredFilename);

  const clickHiddenAnchor = (href: string) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (downloadUrl.startsWith('blob:') || downloadUrl.startsWith('data:')) {
    clickHiddenAnchor(downloadUrl);
    return true;
  }

  const isOwnProtectedUrl = isProtectedApiResumeUrl(downloadUrl);
  const headers: Record<string, string> = {};
  if (isOwnProtectedUrl) {
    const token = getStoredAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  try {
    const response = await fetch(downloadUrl, { mode: 'cors', headers });
    if (!response.ok) {
      let msg = `Unable to download resume (HTTP ${response.status})`;
      try {
        const errJson = await response.json();
        if (errJson?.message) msg = errJson.message;
      } catch {
        // ignore JSON parse failure
      }
      if (response.status === 401 || response.status === 403 || isOwnProtectedUrl) {
        alert(msg);
        return false;
      }
      throw new Error(msg);
    }
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    clickHiddenAnchor(blobUrl);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
    return true;
  } catch {
    if (isOwnProtectedUrl) {
      alert('Authentication or permission required to download this resume.');
      return false;
    }
    // Fallback only for external third-party URLs without CORS headers (no target="_blank")
    clickHiddenAnchor(downloadUrl);
    return true;
  }
}

/**
 * Opens an authenticated resume PDF/document preview via temporary Blob URL without exposing unauthenticated links.
 */
export async function viewResumeDirect(rawUrl?: string | null): Promise<boolean> {
  if (typeof window === 'undefined' || !rawUrl || rawUrl.includes('example.com')) {
    return false;
  }

  const resolved = resolveMediaUrl(rawUrl);
  if (!resolved) return false;

  const apiHost = getApiHost();
  const s3OrUploadsMatch = resolved.match(/\/(?:api\/v1\/candidates\/)?(resumes|uploads\/resumes)\/([^?#]+)/i);
  const inlineUrl = s3OrUploadsMatch
    ? `${apiHost}/api/v1/candidates/resumes/${s3OrUploadsMatch[2]}`
    : resolved;

  if (!isProtectedApiResumeUrl(inlineUrl)) {
    window.open(inlineUrl, '_blank', 'noopener,noreferrer');
    return true;
  }

  const token = getStoredAccessToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(inlineUrl, { mode: 'cors', headers });
    if (!response.ok) {
      let msg = 'You are not authorized to view this resume.';
      try {
        const errJson = await response.json();
        if (errJson?.message) msg = errJson.message;
      } catch {
        // ignore
      }
      alert(msg);
      return false;
    }
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    return true;
  } catch {
    alert('Unable to preview this resume.');
    return false;
  }
}

export interface ProtectedResumePreviewResult {
  blobUrl: string;
  mimeType: string;
  isPdf: boolean;
  isImage: boolean;
  filename: string;
}

/**
 * Fetches an authenticated resume for inline iframe/image preview without opening a new tab.
 * Caller is responsible for revoking the returned blobUrl via URL.revokeObjectURL().
 */
export async function fetchProtectedResumePreview(
  rawUrl?: string | null,
): Promise<ProtectedResumePreviewResult> {
  if (typeof window === 'undefined' || !rawUrl || rawUrl.includes('example.com') || rawUrl.includes('sample-resume')) {
    throw new Error('No uploaded resume file available.');
  }

  const resolved = resolveMediaUrl(rawUrl);
  if (!resolved) {
    throw new Error('Invalid resume URL.');
  }

  const apiHost = getApiHost();
  const s3OrUploadsMatch = resolved.match(/\/(?:api\/v1\/candidates\/)?(resumes|uploads\/resumes)\/([^?#]+)/i);
  const inlineUrl = s3OrUploadsMatch
    ? `${apiHost}/api/v1/candidates/resumes/${s3OrUploadsMatch[2]}`
    : resolved;

  const filename = deriveDownloadFilename(inlineUrl);
  const lowerName = filename.toLowerCase();

  const headers: Record<string, string> = {};
  if (isProtectedApiResumeUrl(inlineUrl)) {
    const token = getStoredAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  const response = await fetch(inlineUrl, { mode: 'cors', headers });
  if (!response.ok) {
    let msg = `Unable to load resume preview (HTTP ${response.status}).`;
    try {
      const errJson = await response.json();
      if (errJson?.message) msg = errJson.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  const headerType = (response.headers.get('content-type') || '').toLowerCase();
  const blob = await response.blob();
  const mimeType = (blob.type || headerType || '').toLowerCase();
  const isPdf = mimeType.includes('pdf') || lowerName.endsWith('.pdf');
  const isImage = mimeType.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(lowerName);

  const previewBlob = isPdf && !blob.type ? new Blob([blob], { type: 'application/pdf' }) : blob;
  const blobUrl = URL.createObjectURL(previewBlob);

  return { blobUrl, mimeType, isPdf, isImage, filename };
}

