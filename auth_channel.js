/**
 * auth_channel.js - One-time YouTube OAuth Authorization for Tiny Whys
 * Modeled after Everstoke's add-yt-channel.mjs
 */

const fs = require('fs');
const http = require('http');
const path = require('path');
const { exec } = require('child_process');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const CLIENT_ID = process.env.YOUTUBE_CLIENT_ID;
const CLIENT_SECRET = process.env.YOUTUBE_CLIENT_SECRET;
const REDIRECT_URI = 'http://localhost:3000/oauth2callback';

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error('Error: YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET must be set in .env');
  process.exit(1);
}

const { google } = require('googleapis');

const oauth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);
const authUrl = oauth2Client.generateAuthUrl({
  access_type: 'offline',
  scope: [
    'https://www.googleapis.com/auth/youtube.upload',
    'https://www.googleapis.com/auth/youtube.readonly',
    'https://www.googleapis.com/auth/youtube.force-ssl',
    'https://www.googleapis.com/auth/yt-analytics.readonly'
  ],
  prompt: 'consent'
});

console.log('\n======================================================');
console.log('🔐 TINY WHYS YOUTUBE CHANNEL ONBOARDING');
console.log('======================================================');
console.log('\n1. Opening browser to authorize YouTube upload access...');
console.log('   IMPORTANT: If prompted, select your "Tiny Whys" Brand Account!\n');
console.log(`URL: ${authUrl}\n`);

// Open browser automatically
const startCmd = process.platform === 'win32' ? `start "" "${authUrl}"` : `open "${authUrl}"`;
exec(startCmd);

console.log('2. Waiting for OAuth callback on http://localhost:3000/oauth2callback ...\n');

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, REDIRECT_URI);
    if (url.pathname !== '/oauth2callback') {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const code = url.searchParams.get('code');
    if (!code) {
      res.writeHead(400);
      res.end('Error: No authorization code received.');
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`
      <html>
        <body style="font-family: system-ui, sans-serif; text-align: center; padding: 50px; background: #FFF4DC;">
          <h1 style="color: #1F2A44;">🎉 Tiny Whys Channel Connected!</h1>
          <p style="color: #333; font-size: 18px;">Authorization successful. You can close this tab and return to the terminal.</p>
        </body>
      </html>
    `);

    // Exchange code for tokens
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    // Verify channel
    const yt = google.youtube({ version: 'v3', auth: oauth2Client });
    const { data } = await yt.channels.list({ part: 'id,snippet', mine: true });
    const ch = data.items?.[0];

    if (!ch) {
      throw new Error('No channel authorized — make sure you selected a brand channel!');
    }

    // Save token file
    const tokenPath = path.join(__dirname, 'youtube_token.json');
    const tokenData = {
      channel_id: ch.id,
      channel_title: ch.snippet.title,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expiry_date: tokens.expiry_date
    };
    fs.writeFileSync(tokenPath, JSON.stringify(tokenData, null, 2), 'utf8');

    // Also append/update refresh token in .env
    let envContent = fs.readFileSync(path.join(__dirname, '.env'), 'utf8');
    if (tokens.refresh_token) {
      if (envContent.includes('YOUTUBE_REFRESH_TOKEN=')) {
        envContent = envContent.replace(/YOUTUBE_REFRESH_TOKEN=.*/, `YOUTUBE_REFRESH_TOKEN=${tokens.refresh_token}`);
      } else {
        envContent += `\nYOUTUBE_REFRESH_TOKEN=${tokens.refresh_token}\n`;
      }
      fs.writeFileSync(path.join(__dirname, '.env'), envContent, 'utf8');
    }

    console.log('\n======================================================');
    console.log('✅ AUTHORIZATION SUCCESSFUL!');
    console.log(`Connected Channel : ${ch.snippet.title} (${ch.id})`);
    console.log(`Saved Token File  : ${tokenPath}`);
    console.log('Updated .env with : YOUTUBE_REFRESH_TOKEN');
    console.log('======================================================\n');

    server.close();
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Authorization Error:', err.message);
    res.writeHead(500);
    res.end(`Error: ${err.message}`);
    server.close();
    process.exit(1);
  }
});

server.listen(3000);
