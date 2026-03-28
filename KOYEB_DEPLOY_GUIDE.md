# Panduan Deploy ke Koyeb

## 🚀 Langkah-langkah Deploy

### 1. Persiapan Repository
Pastikan kode sudah di-push ke GitHub:
```
https://github.com/orynjus/absensi-alfatahtalun
```

### 2. Setup Database
Koyeb tidak menyediakan PostgreSQL gratis, gunakan alternatif:
- **Neon.tech** (PostgreSQL cloud gratis)
- **Supabase** (PostgreSQL + Auth)
- **Railway** (PostgreSQL dengan free tier)

#### Setup Neon.tech:
1. Sign up di https://neon.tech
2. Create new project
3. Copy connection string
4. Format: `postgresql://user:password@host:port/dbname?sslmode=require`

### 3. Deploy ke Koyeb

#### Method 1: Via Web Dashboard
1. Login ke https://app.koyeb.com
2. Click **Create App**
3. Pilih **GitHub** sebagai source
4. Select repository: `orynjus/absensi-alfatahtalun`
5. Configuration:
   - **Runtime**: Node.js
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Port**: 8080

#### Method 2: Via Koyeb CLI
```bash
# Install Koyeb CLI
npm install -g koyeb-cli

# Login
koyeb login

# Deploy
koyeb app create absensi-alfatahtalun \
  --git-url=https://github.com/orynjus/absensi-alfatahtalun \
  --git-branch=master \
  --runtime=node \
  --build-cmd="npm install && npm run build" \
  --start-cmd="npm start" \
  --port=8080
```

### 4. Environment Variables
Set di Koyeb dashboard:

**Required:**
```
DATABASE_URL=postgresql://user:password@host:port/dbname?sslmode=require
NODE_ENV=production
PORT=8080
SESSION_SECRET=generate_random_string_min_32_chars
```

**Optional:**
```
FONNTE_TOKEN=your_fonnte_token
```

**Generate SESSION_SECRET:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 5. Konfigurasi Tambahan

#### Update package.json untuk production:
```json
{
  "scripts": {
    "start": "NODE_ENV=production node dist/index.cjs"
  }
}
```

#### Health Check Setup:
- Path: `/`
- Port: `8080`
- Interval: `30s`
- Timeout: `10s`

### 6. Domain & SSL
- Koyeb otomatis provide SSL certificate
- Domain format: `https://app-name.koyeb.app`
- Bisa custom domain di settings

### 7. Monitoring
- Check logs di Koyeb dashboard
- Monitor metrics di Overview tab
- Set up alerts jika needed

## 🔧 Troubleshooting

### Build Issues:
```bash
# Check build logs
koyeb logs <app-name>

# Common issues:
- Node.js version compatibility
- Missing dependencies
- Build timeout
```

### Database Connection:
```bash
# Test connection string
psql "postgresql://user:password@host:port/dbname?sslmode=require"
```

### Runtime Issues:
- Check PORT environment variable
- Verify DATABASE_URL format
- Check session secret length

## 📋 Checklist Deploy

- [ ] Repository di GitHub
- [ ] Database setup (Neon/Supabase)
- [ ] Environment variables configured
- [ ] Build command works locally
- [ ] Health check endpoint accessible
- [ ] SSL certificate active
- [ ] Custom domain (optional)
- [ ] Monitoring setup

## 🎉 Setelah Deploy

1. **Access App**: `https://your-app-name.koyeb.app`
2. **Setup Admin**: Create first admin user
3. **Configure Google Integration**: Setup Google Sheets & Drive
4. **Test Features**: QR code, absensi, notifications
5. **Monitor**: Check logs dan metrics regularly

## 💡 Tips

- Gunakan **Standard Plan** untuk production
- Setup **auto-deploy** dari GitHub
- Monitor **resource usage** untuk optimasi
- Backup database regularly
- Test semua features sebelum production

---

**Support**: 
- Koyeb Docs: https://docs.koyeb.com
- Neon Docs: https://neon.tech/docs
- Repository: https://github.com/orynjus/absensi-alfatahtalun
