# Panduan Troubleshooting - Jam Pulang & Upload Foto

## 🔧 Masalah & Solusi

### **1. Jam Pulang Tidak Tercatat di Google Sheets**

#### **Symptoms:**
- Check-in berhasil tercatat
- Check-out berhasil di database tapi tidak muncul di Google Sheets
- Tidak ada error logs

#### **Root Causes:**
1. **Webhook URL tidak terkonfigurasi**
2. **Google Apps Script deployment expired**
3. **Network timeout atau rate limiting**
4. **Apps Script error tidak ter-handle**

#### **Solutions:**

##### **A. Check Webhook Configuration**
```bash
# Test webhook via API
curl -X POST https://your-app.com/api/test-webhook

# Atau via browser
https://your-app.com/api/test-webhook
```

##### **B. Re-deploy Google Apps Script**
1. Buka Google Sheet: Extensions → Apps Script
2. Copy script dari `appsScriptFixed.ts` (APPS_SCRIPT_CODE)
3. Paste di Code.gs
4. Deploy → New deployment:
   - Type: Web app
   - Execute as: Me
   - Who has access: Anyone
5. Copy deployment URL
6. Paste di Admin Dashboard → Settings → Google Sheets Webhook URL

##### **C. Enhanced Logging**
```typescript
// Di server/routes.ts, tambah logging
console.log('Sending checkout update:', {
  date: currentDate,
  identifier: user.identifier,
  checkOutTime: currentTime,
  status: existing.status
});
```

### **2. Foto Izin Tidak Terupload ke Google Drive**

#### **Symptoms:**
- Submit izin berhasil
- Foto tidak muncul di Google Drive
- Error logs tentang ReplitConnectors

#### **Root Causes:**
1. **ReplitConnectors hanya works di Replit environment**
2. **Google Drive API credentials tidak valid**
3. **Folder permissions tidak benar**
4. **File size terlalu besar**

#### **Solutions:**

##### **A. Setup Google Service Account (Production)**
1. **Create Service Account:**
   - Go to: https://console.cloud.google.com/iam-admin/serviceaccounts
   - Create new service account
   - Download JSON key file

2. **Enable Google Drive API:**
   - Go to: https://console.cloud.google.com/apis/library/drive.googleapis.com
   - Enable API for your project

3. **Share Google Drive Folder:**
   - Create folder in Google Drive
   - Share with service account email
   - Copy folder ID from URL

4. **Configure Environment:**
```bash
# .env file
GOOGLE_SERVICE_ACCOUNT_EMAIL=your-service-account@project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

##### **B. Fallback to Base64 Storage**
Jika Google Drive gagal, otomatis fallback ke base64 storage:
- Foto tersimpan sebagai data URL di database
- Tetap bisa ditampilkan di frontend
- Tidak tergantung external services

### **3. Debugging Steps**

#### **Check Environment Variables:**
```bash
# Check current env
echo $DATABASE_URL
echo $GOOGLE_SERVICE_ACCOUNT_EMAIL
echo $SESSION_SECRET
```

#### **Test Google Drive Upload:**
```bash
# Test upload via curl
curl -X POST https://your-app.com/api/test-drive-upload \
  -F "photo=@test.jpg" \
  -H "Authorization: Bearer your-token"
```

#### **Check Database Records:**
```sql
-- Check excuses with photos
SELECT id, user_id, date, photo_url, drive_file_id 
FROM excuses 
WHERE photo_url IS NOT NULL OR drive_file_id IS NOT NULL;

-- Check attendance records
SELECT id, user_id, date, check_in_time, check_out_time, status
FROM attendance 
WHERE date = CURRENT_DATE;
```

### **4. Common Error Messages**

#### **"Webhook URL not configured"**
- Solution: Setup Google Apps Script deployment
- Link: Admin Dashboard → Settings → Google Sheets Webhook URL

#### **"Google Drive service account credentials not configured"**
- Solution: Add GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY to .env

#### **"HTTP 403 from Google Apps Script"**
- Solution: Re-deploy Apps Script with "Anyone can access" permission

#### **"File upload failed"**
- Solution: Check file size (<10MB), format (image/*), and folder permissions

### **5. Monitoring & Logs**

#### **Enable Debug Logging:**
```typescript
// Di server/index.ts
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  }
  next();
});
```

#### **Check Logs:**
```bash
# Railway logs
railway logs

# Koyeb logs
koyeb logs <app-name>

# Local logs
npm run dev 2>&1 | tee app.log
```

### **6. Performance Optimization**

#### **Batch Processing:**
```typescript
// Process multiple updates in batch
const updates = attendanceRecords.map(record => 
  sheetUpdateAttendance(record.date, record.identifier, record.checkOutTime, record.status)
);
await Promise.allSettled(updates);
```

#### **Retry Logic:**
```typescript
// Already implemented in appsScriptFixed.ts
// Automatic retry with exponential backoff
// 3 attempts with 1s, 2s, 4s delays
```

### **7. Testing Checklist**

#### **Before Production:**
- [ ] Google Apps Script deployed and tested
- [ ] Google Drive service account configured
- [ ] Webhook URL working (test endpoint)
- [ ] File upload working (test with small image)
- [ ] Check-in/out flow complete
- [ ] Error handling tested
- [ ] Logs monitored

#### **Test Scenarios:**
1. **Normal flow:** Check-in → Check-out → Verify in Sheets
2. **Error flow:** Invalid webhook → Fallback handling
3. **Large file:** >5MB image upload
4. **Network error:** Timeout handling
5. **Concurrent:** Multiple users check-out simultaneously

### **8. Emergency Recovery**

#### **If Google Sheets Sync Fails:**
1. Data tetap tersimpan di database
2. Export manual dari Admin Dashboard
3. Import ke Google Sheets manual
4. Fix webhook configuration
5. Re-sync data

#### **If Google Drive Upload Fails:**
1. Foto otomatis tersimpan sebagai base64
2. Functionality tetap berjalan
3. Fix service account configuration
4. Migrate base64 to Drive jika needed

---

## 📞 Support Resources

### **Documentation:**
- Google Drive API: https://developers.google.com/drive/api
- Google Apps Script: https://developers.google.com/apps-script
- Google Cloud IAM: https://cloud.google.com/iam

### **Tools:**
- OAuth 2.0 Playground: https://developers.google.com/oauthplayground
- Google APIs Explorer: https://developers.google.com/apis-explorer
- JWT Decoder: https://jwt.io

### **Community:**
- Stack Overflow: google-apps-script + google-drive-api tags
- GitHub Issues: Repository issues page
- Discord/Slack: Development community

---

**Last Updated:** 2026-03-28
**Version:** 1.0
