// Enhanced Google Apps Script Integration dengan better error handling
import { db } from './db';
import { scannerSettings } from '@shared/schema';

async function getWebhookUrl(): Promise<string | null> {
  try {
    const [settings] = await db.select({ sheetsWebhookUrl: scannerSettings.sheetsWebhookUrl }).from(scannerSettings).limit(1);
    return settings?.sheetsWebhookUrl || null;
  } catch (error) {
    console.error('Failed to get webhook URL:', error);
    return null;
  }
}

async function postToWebhook(payload: object, retryCount = 3): Promise<{ success: boolean; error?: string }> {
  const url = await getWebhookUrl();
  if (!url) {
    console.warn('Google Sheets webhook URL not configured');
    return { success: false, error: 'Webhook URL not configured' };
  }

  for (let attempt = 1; attempt <= retryCount; attempt++) {
    try {
      console.log(`Sending to Google Sheets (attempt ${attempt}/${retryCount}):`, payload);
      
      const response = await fetch(url, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'User-Agent': 'Absensi-App/1.0'
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000), // 10 second timeout
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const result = await response.text();
      console.log('Google Sheets response:', result);
      
      // Try to parse response to check for success
      try {
        const parsed = JSON.parse(result);
        if (parsed.success === false) {
          throw new Error(parsed.error || 'Unknown error from Apps Script');
        }
      } catch {
        // If not JSON, assume success if HTTP status was OK
      }

      return { success: true };
    } catch (error) {
      console.error(`Google Sheets webhook attempt ${attempt} failed:`, error);
      
      if (attempt === retryCount) {
        return { 
          success: false, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        };
      }
      
      // Wait before retry (exponential backoff)
      await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempt - 1)));
    }
  }

  return { success: false, error: 'All retry attempts failed' };
}

export async function sheetAppendAttendance(data: {
  date: string;
  name: string;
  identifier: string;
  className: string;
  checkInTime: string;
  checkOutTime: string;
  status: string;
  role: string;
}): Promise<void> {
  const result = await postToWebhook({
    action: 'append',
    tanggal: data.date,
    nama: data.name,
    nisnNip: data.identifier,
    kelas: data.className || '-',
    jamDatang: data.checkInTime || '-',
    jamPulang: data.checkOutTime || '-',
    status: data.status,
    role: data.role,
  });

  if (!result.success) {
    console.error('Failed to append attendance to Google Sheets:', result.error);
    // Don't throw error to avoid breaking main flow
  }
}

export async function sheetUpdateAttendance(date: string, identifier: string, checkOutTime: string, status: string, extra?: { nama?: string; kelas?: string; role?: string }): Promise<void> {
  const result = await postToWebhook({
    action: 'update',
    tanggal: date,
    nisnNip: identifier,
    jamPulang: checkOutTime,
    status,
    nama: extra?.nama || '-',
    kelas: extra?.kelas || '-',
    role: extra?.role || '-',
  });

  if (!result.success) {
    console.error('Failed to update attendance in Google Sheets:', result.error);
    // Don't throw error to avoid breaking main flow
  }
}

export async function sheetInitHeaders(): Promise<void> {
  const result = await postToWebhook({ action: 'init_headers' });
  
  if (!result.success) {
    console.error('Failed to initialize Google Sheets headers:', result.error);
  }
}

export async function sheetClearAttendance(): Promise<void> {
  const result = await postToWebhook({ action: 'clear' });
  
  if (!result.success) {
    console.error('Failed to clear Google Sheets attendance:', result.error);
  }
}

export async function testWebhook(): Promise<{ ok: boolean; message: string }> {
  const url = await getWebhookUrl();
  if (!url) return { ok: false, message: 'URL webhook belum dikonfigurasi' };
  
  try {
    const result = await postToWebhook({ action: 'ping' });
    if (result.success) {
      return { ok: true, message: 'Webhook berfungsi dengan baik' };
    } else {
      return { ok: false, message: result.error || 'Webhook test failed' };
    }
  } catch (err: any) {
    return { ok: false, message: err.message };
  }
}

// Enhanced Apps Script code with better error handling
export const APPS_SCRIPT_CODE = `// Enhanced Google Apps Script for Absensi System
// Paste script ini di Google Sheets: Extensions → Apps Script → Code.gs
// Lalu klik Deploy → New deployment → Web App → Anyone can access → Deploy
// Salin URL deployment dan paste di pengaturan aplikasi

function doPost(e) {
  try {
    // Log incoming requests for debugging
    console.log('Received request:', JSON.stringify(e));
    
    if (!e || !e.postData || !e.postData.contents) {
      return error('Invalid request: missing postData');
    }

    const data = JSON.parse(e.postData.contents);
    console.log('Parsed data:', JSON.stringify(data));

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) {
      return error('Could not access spreadsheet');
    }

    const sheet = ss.getSheetByName("Sheet1") || ss.getSheets()[0];
    if (!sheet) {
      return error('No sheet found');
    }

    if (data.action === "ping") {
      return ok("pong");
    }

    if (data.action === "init_headers") {
      try {
        if (sheet.getLastRow() === 0) {
          sheet.appendRow(["Tanggal","Nama","NISN/NIP","Kelas","Jam Datang","Jam Pulang","Status","Role"]);
          sheet.getRange("A1:H1").setFontWeight("bold").setBackground("#f3f4f6");
        }
        return ok("headers initialized");
      } catch (err) {
        return error('Failed to initialize headers: ' + err.message);
      }
    }

    if (data.action === "append") {
      try {
        sheet.appendRow([
          data.tanggal || '-', 
          data.nama || '-', 
          data.nisnNip || '-', 
          data.kelas || '-',
          data.jamDatang || '-', 
          data.jamPulang || '-', 
          data.status || '-', 
          data.role || '-'
        ]);
        
        // Auto-format new row
        const lastRow = sheet.getLastRow();
        if (lastRow > 1) {
          const range = sheet.getRange(lastRow, 1, 1, 8);
          range.setBorder(true, true, true, true, true, true);
        }
        
        return ok("appended row " + lastRow);
      } catch (err) {
        return error('Failed to append row: ' + err.message);
      }
    }

    if (data.action === "update") {
      try {
        const values = sheet.getDataRange().getValues();
        const tz = Session.getScriptTimeZone();
        let updatedRow = -1;
        
        // Search for matching row (date + identifier)
        for (let i = values.length - 1; i >= 1; i--) {
          const cellDate = values[i][0];
          const rowDate = cellDate instanceof Date
            ? Utilities.formatDate(cellDate, tz, "yyyy-MM-dd")
            : String(cellDate).trim();
          const rowId = String(values[i][2]).trim().replace(/\\.0+$/, "");
          const targetId = String(data.nisnNip).trim().replace(/\\.0+$/, "");
          
          if (rowDate === String(data.tanggal).trim() && rowId === targetId) {
            // Update checkout time
            sheet.getRange(i + 1, 6).setValue(data.jamPulang || '-');
            
            // Update status if provided
            if (data.status) {
              sheet.getRange(i + 1, 7).setValue(data.status);
            }
            
            // Update other fields if provided
            if (data.nama) sheet.getRange(i + 1, 2).setValue(data.nama);
            if (data.kelas) sheet.getRange(i + 1, 4).setValue(data.kelas);
            if (data.role) sheet.getRange(i + 1, 8).setValue(data.role);
            
            updatedRow = i + 1;
            break;
          }
        }
        
        if (updatedRow > 0) {
          return ok("updated row " + updatedRow);
        } else {
          // Fallback: append new row if not found
          sheet.appendRow([
            data.tanggal || "-", 
            data.nama || "-", 
            data.nisnNip, 
            data.kelas || "-",
            data.jamDatang || "-", 
            data.jamPulang, 
            data.status || "-", 
            data.role || "-"
          ]);
          
          const lastRow = sheet.getLastRow();
          const range = sheet.getRange(lastRow, 1, 1, 8);
          range.setBorder(true, true, true, true, true, true)
               .setBackground("#fef3c7"); // Highlight fallback rows
          
          return ok("row not found, appended new row " + lastRow);
        }
      } catch (err) {
        return error('Failed to update row: ' + err.message);
      }
    }

    if (data.action === "clear") {
      try {
        const lastRow = sheet.getLastRow();
        if (lastRow > 1) {
          sheet.deleteRows(2, lastRow - 1);
        }
        return ok("cleared " + (lastRow - 1) + " rows");
      } catch (err) {
        return error('Failed to clear sheet: ' + err.message);
      }
    }

    return error("unknown action: " + data.action);
    
  } catch (err) {
    console.error('Apps Script error:', err);
    return error('Script error: ' + err.message);
  }
}

function ok(msg) {
  return ContentService
    .createTextOutput(JSON.stringify({ success: true, message: msg, timestamp: new Date().toISOString() }))
    .setMimeType(ContentService.MimeType.JSON);
}

function error(msg) {
  console.error('Apps Script error:', msg);
  return ContentService
    .createTextOutput(JSON.stringify({ success: false, error: msg, timestamp: new Date().toISOString() }))
    .setMimeType(ContentService.MimeType.JSON);
}`;
