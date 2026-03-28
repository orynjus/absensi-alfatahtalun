// Google Drive Integration untuk non-Replit environment
import { db } from './db';
import { scannerSettings } from '@shared/schema';

const DEFAULT_FOLDER_ID = '11vJgEVtglUa50h9P1hZcVf0ceqeVq5tJ';

async function getDriveFolderId(): Promise<string> {
  try {
    const [settings] = await db.select({ googleDriveFolderId: scannerSettings.googleDriveFolderId }).from(scannerSettings).limit(1);
    if (settings?.googleDriveFolderId) return settings.googleDriveFolderId;
  } catch {}
  return DEFAULT_FOLDER_ID;
}

// Method 1: Service Account (Recommended for production)
export async function uploadExcusePhotoServiceAccount(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<{ fileId: string; webViewLink: string } | null> {
  try {
    // Requires GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY env vars
    if (!process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || !process.env.GOOGLE_PRIVATE_KEY) {
      console.warn('Google Drive service account credentials not configured');
      return null;
    }

    const { GoogleAuth } = await import('google-auth-library');
    const { google } = await import('googleapis');

    const auth = new GoogleAuth({
      credentials: {
        client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
        private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      },
      scopes: ['https://www.googleapis.com/auth/drive.file'],
    });

    const drive = google.drive({ version: 'v3', auth });
    const FOLDER_ID = await getDriveFolderId();

    const response = await drive.files.create({
      requestBody: {
        name: fileName,
        parents: [FOLDER_ID],
      },
      media: {
        mimeType,
        body: Buffer.from(fileBuffer),
      },
      fields: 'id,webViewLink',
    });

    const fileId = response.data.id;
    const webViewLink = response.data.webViewLink;

    // Set public permission
    await drive.permissions.create({
      fileId,
      requestBody: {
        role: 'reader',
        type: 'anyone',
      },
    });

    console.log('File uploaded to Google Drive:', fileId);
    return { fileId: fileId!, webViewLink: webViewLink! };

  } catch (error) {
    console.error('Failed to upload to Google Drive (Service Account):', error);
    return null;
  }
}

// Method 2: Fallback to Base64 Storage
export async function uploadExcusePhotoBase64(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<{ fileId: string; webViewLink: string } | null> {
  try {
    // Store as base64 in database instead of Google Drive
    const base64 = fileBuffer.toString('base64');
    const dataUrl = `data:${mimeType};base64,${base64}`;
    
    // Generate fake file ID for consistency
    const fileId = `base64_${Date.now()}_${fileName.replace(/[^a-zA-Z0-9]/g, '_')}`;
    
    console.log('File stored as base64:', fileName);
    return { fileId, webViewLink: dataUrl };
  } catch (error) {
    console.error('Failed to store file as base64:', error);
    return null;
  }
}

// Method 3: Original Replit Connectors (for Replit environment only)
export async function uploadExcusePhotoReplit(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<{ fileId: string; webViewLink: string } | null> {
  try {
    const { ReplitConnectors } = await import("@replit/connectors-sdk");
    const connectors = new ReplitConnectors();
    const FOLDER_ID = await getDriveFolderId();

    const boundary = '-------314159265358979323846';
    const metadata = JSON.stringify({
      name: fileName,
      parents: [FOLDER_ID],
    });

    const multipartBody = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\nContent-Transfer-Encoding: base64\r\n\r\n`
      ),
      Buffer.from(fileBuffer.toString('base64')),
      Buffer.from(`\r\n--${boundary}--`),
    ]);

    const response = await connectors.proxy("google-drive", "/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink", {
      method: "POST",
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody.toString(),
    });

    if (response.status !== 200) {
      console.error('Google Drive upload failed with status', response.status);
      return null;
    }

    const data = JSON.parse(await response.text());
    if (!data.id) {
      console.error('Drive response missing file id:', data);
      return null;
    }

    // Set public permission
    await connectors.proxy("google-drive", `/drive/v3/files/${data.id}/permissions`, {
      method: "POST",
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'reader', type: 'anyone' }),
    });

    const webViewLink = data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`;
    return { fileId: data.id, webViewLink };
  } catch (error) {
    console.error('Failed to upload to Google Drive (Replit):', error);
    return null;
  }
}

// Smart upload function that tries different methods
export async function uploadExcusePhoto(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<{ fileId: string; webViewLink: string } | null> {
  // Try Service Account first (best for production)
  const result1 = await uploadExcusePhotoServiceAccount(fileBuffer, fileName, mimeType);
  if (result1) return result1;

  // Try Replit Connectors if in Replit environment
  if (process.env.REPL_ID) {
    const result2 = await uploadExcusePhotoReplit(fileBuffer, fileName, mimeType);
    if (result2) return result2;
  }

  // Fallback to base64 storage
  console.warn('Falling back to base64 storage for photo upload');
  return uploadExcusePhotoBase64(fileBuffer, fileName, mimeType);
}
