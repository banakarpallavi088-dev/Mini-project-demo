import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';
import { db } from './db.js';
import {
  BIOMEDICAL_ROLES,
  USER_ROLES,
  containsRestrictedHazardousMaterial,
  createNotification,
  hashPassword,
  optionalAuth,
  requireAuth,
  requireRole,
  signToken,
  verifyPassword,
  writeAuditLog,
  type UserRole,
} from './auth.js';
import { askMitraAssistant, identifyWasteImage, isGeminiConfigured, translateBatchTexts } from './ai.js';
import { resetDemoData } from './seed.js';

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const VALID_LANGUAGES = ['en', 'kn', 'hi', 'te', 'ta', 'ml', 'mr', 'bn', 'gu', 'pa', 'or', 'as'];

function computeBadges(points: number, agriKg: number, reusedCount: number, recycledKg: number): string[] {
  const badges: string[] = [];
  if (points >= 10 || recycledKg > 0 || reusedCount > 0) badges.push('Green Beginner');
  if (recycledKg >= 20 || points >= 150) badges.push('Recycling Champion');
  if (points >= 300 || reusedCount >= 3) badges.push('Eco Warrior');
  if (agriKg >= 50) badges.push('Agricultural Hero');
  if (points >= 500 && recycledKg >= 50 && reusedCount >= 4) badges.push('Zero Waste Hero');
  return badges;
}

export function registerApiRoutes(app: Express): void {
  app.use('/api', optionalAuth);

  // Health & Config Status (never leaks keys)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      database: 'connected',
      geminiConfigured: isGeminiConfigured(),
      supportedLanguages: VALID_LANGUAGES,
      biomedicalRulesStandard: 'India BMWM Rules 2016 (as amended)',
    });
  });

  // Public stats (clearly separates genuine user records vs demo records)
  app.get('/api/stats/public', (_req: Request, res: Response) => {
    const usersTotal = (db.prepare('SELECT COUNT(*) as c FROM users WHERE is_demo = 0').get() as { c: number }).c;
    const usersDemo = (db.prepare('SELECT COUNT(*) as c FROM users WHERE is_demo = 1').get() as { c: number }).c;

    const wasteReal = (db.prepare('SELECT COALESCE(SUM(weight_kg), 0) as w FROM environmental_contributions WHERE is_demo = 0 AND verified = 1').get() as { w: number }).w;
    const wasteDemo = (db.prepare('SELECT COALESCE(SUM(weight_kg), 0) as w FROM environmental_contributions WHERE is_demo = 1').get() as { w: number }).w;

    const itemsReal = (db.prepare('SELECT COALESCE(SUM(items_count), 0) as c FROM environmental_contributions WHERE is_demo = 0 AND verified = 1').get() as { c: number }).c;
    const itemsDemo = (db.prepare('SELECT COALESCE(SUM(items_count), 0) as c FROM environmental_contributions WHERE is_demo = 1').get() as { c: number }).c;

    const farmersReal = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'farmer' AND is_demo = 0").get() as { c: number }).c;
    const farmersDemo = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'farmer' AND is_demo = 1").get() as { c: number }).c;

    const activitiesReal = (db.prepare('SELECT COUNT(*) as c FROM environmental_contributions WHERE is_demo = 0 AND verified = 1').get() as { c: number }).c;
    const activitiesDemo = (db.prepare('SELECT COUNT(*) as c FROM environmental_contributions WHERE is_demo = 1').get() as { c: number }).c;

    res.json({
      verified: {
        registeredUsers: usersTotal,
        wasteCollectedKg: Math.round(wasteReal * 10) / 10,
        itemsReused: itemsReal,
        farmersConnected: farmersReal,
        completedActivities: activitiesReal,
      },
      demo: {
        registeredUsers: usersDemo,
        wasteCollectedKg: Math.round(wasteDemo * 10) / 10,
        itemsReused: itemsDemo,
        farmersConnected: farmersDemo,
        completedActivities: activitiesDemo,
      },
    });
  });

  // Safe image upload endpoint (compressed base64 from client, stored in confined uploads dir)
  app.post('/api/upload', requireAuth, (req: Request, res: Response) => {
    const { dataUrl } = req.body as { dataUrl?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Image data is required.' });
      return;
    }
    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 2 * 1024 * 1024) {
      res.status(413).json({ error: 'Compressed image must be under 2 MB.' });
      return;
    }
    const ext = match[1] === 'image/png' ? 'png' : match[1] === 'image/webp' ? 'webp' : 'jpg';
    const filename = `${crypto.randomUUID()}.${ext}`;
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }
    fs.writeFileSync(resolved, buffer);
    res.json({ url: `/uploads/${filename}` });
  });

  // ======================== AUTHENTICATION ========================

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const { email, password, name, phone, role, state, district, taluk, village, pincode, address, organizationName, language, interfaceMode } = req.body as Record<string, string>;
    if (!email || !password || !name) {
      res.status(400).json({ error: 'Name, email, and password are required.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    // Prevent self-registration as admin unless there is no non-demo admin yet (first-run bootstrap)
    let chosenRole: UserRole = USER_ROLES.includes(role as UserRole) ? (role as UserRole) : 'citizen';
    if (chosenRole === 'admin') {
      const realAdminCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin' AND is_demo = 0").get() as { c: number }).c;
      if (realAdminCount > 0) {
        res.status(403).json({ error: 'Administrator accounts can only be provisioned by an existing administrator.' });
        return;
      }
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const passHash = hashPassword(password);
    const chosenLang = VALID_LANGUAGES.includes(language) ? language : 'en';
    const chosenMode = interfaceMode === 'simple' ? 'simple' : 'advanced';

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO users (id, email, password_hash, role, name, phone, verified, is_demo, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      ).run(id, cleanEmail, passHash, chosenRole, name.trim(), (phone || '').trim(), chosenRole === 'admin' ? 1 : 0, now, now);

      db.prepare(
        `INSERT INTO user_profiles (user_id, state, district, taluk, village, pincode, address, organization_name, bio, license_number, authorization_status, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?)`
      ).run(
        id,
        (state || 'Karnataka').trim(),
        (district || 'Bengaluru Urban').trim(),
        (taluk || '').trim(),
        (village || '').trim(),
        (pincode || '').trim(),
        (address || '').trim(),
        (organizationName || '').trim(),
        BIOMEDICAL_ROLES.includes(chosenRole) ? 'Pending Verification' : 'Standard',
        now
      );

      db.prepare(
        `INSERT INTO user_preferences (user_id, language, interface_mode, high_contrast, low_bandwidth_mode, updated_at)
         VALUES (?, ?, ?, 0, 0, ?)`
      ).run(id, chosenLang, chosenMode, now);

      if (chosenRole === 'waste_collector' || chosenRole === 'agricultural_collector' || chosenRole === 'biomedical_collector') {
        const cType = chosenRole === 'agricultural_collector' ? 'agricultural' : chosenRole === 'biomedical_collector' ? 'biomedical' : 'household';
        db.prepare(
          `INSERT INTO collector_profiles (user_id, collector_type, vehicle_type, vehicle_number, service_districts, license_id, is_authorized, rating_avg, completed_count)
           VALUES (?, ?, 'Pickup Van', '', ?, '', ?, 5.0, 0)`
        ).run(id, cType, (district || '').trim(), chosenRole === 'biomedical_collector' ? 0 : 1);
      }

      if (chosenRole === 'healthcare_facility') {
        db.prepare(
          `INSERT INTO healthcare_facilities (id, user_id, facility_name, facility_type, registration_number, state, district, taluk, pincode, address, responsible_officer, contact_phone, email, authorization_details, authorization_status, is_demo, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Verification', 0, ?)`
        ).run(
          crypto.randomUUID(),
          id,
          (organizationName || `${name.trim()} Clinic`).trim(),
          (req.body.facilityType || 'Clinic').trim(),
          (req.body.registrationNumber || `REG-${Date.now().toString().slice(-6)}`).trim(),
          (state || 'Karnataka').trim(),
          (district || 'Bengaluru Urban').trim(),
          (taluk || '').trim(),
          (pincode || '').trim(),
          (address || `${village || ''} ${district || ''}`).trim(),
          name.trim(),
          (phone || 'Not provided').trim(),
          cleanEmail,
          (req.body.authorizationDetails || '').trim(),
          now
        );
      }
    });
    tx();

    createNotification(id, 'welcome_title', `Welcome to Waste to Worth, ${name.trim()}! Your account is active.`, 'dashboard');
    writeAuditLog(id, chosenRole, 'USER_REGISTER', 'users', id, `Registered role=${chosenRole}`);

    const token = signToken(id, chosenRole);
    res.status(201).json({ token, user: getFullUserPayload(id) });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const row = db
      .prepare('SELECT id, email, password_hash, role, name, verified, is_demo FROM users WHERE email = ?')
      .get(email.trim().toLowerCase()) as
      | { id: string; email: string; password_hash: string; role: UserRole; name: string; verified: number; is_demo: number }
      | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken(row.id, row.role);
    writeAuditLog(row.id, row.role, 'USER_LOGIN', 'users', row.id, 'Authenticated login');
    res.json({ token, user: getFullUserPayload(row.id) });
  });

  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    const { email } = req.body as { email?: string };
    if (!email) {
      res.status(400).json({ error: 'Email is required.' });
      return;
    }
    const user = db.prepare('SELECT id, is_demo FROM users WHERE email = ?').get(email.trim().toLowerCase()) as { id: string; is_demo: number } | undefined;
    if (!user) {
      res.json({ message: 'If an account matches this email, reset instructions have been prepared.' });
      return;
    }
    const token = crypto.randomBytes(16).toString('hex');
    const expires = new Date(Date.now() + 1000 * 60 * 30).toISOString();
    db.prepare('INSERT INTO password_resets (token, user_id, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)').run(
      token,
      user.id,
      expires,
      new Date().toISOString()
    );
    // Because external email SMTP is optional/unconfigured in preview, return reset token only when SMTP is not configured with clear notice
    res.json({
      message: 'Password reset token generated (Email service not configured; use the verification code below to reset now).',
      resetCode: token,
      emailServiceConfigured: false,
    });
  });

  app.post('/api/auth/reset-password', (req: Request, res: Response) => {
    const { token, newPassword } = req.body as { token?: string; newPassword?: string };
    if (!token || !newPassword || newPassword.length < 6) {
      res.status(400).json({ error: 'Valid reset code and password (6+ characters) are required.' });
      return;
    }
    const row = db
      .prepare('SELECT token, user_id, expires_at, used FROM password_resets WHERE token = ?')
      .get(token.trim()) as { token: string; user_id: string; expires_at: string; used: number } | undefined;
    if (!row || row.used || new Date(row.expires_at).getTime() < Date.now()) {
      res.status(400).json({ error: 'Reset code is invalid or expired.' });
      return;
    }
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      hashPassword(newPassword),
      new Date().toISOString(),
      row.user_id
    );
    db.prepare('UPDATE password_resets SET used = 1 WHERE token = ?').run(row.token);
    res.json({ message: 'Password updated successfully. You may now sign in.' });
  });

  app.get('/api/auth/me', requireAuth, (req: Request, res: Response) => {
    res.json({ user: getFullUserPayload(req.user!.id) });
  });

  app.put('/api/auth/profile', requireAuth, (req: Request, res: Response) => {
    const { name, phone, state, district, taluk, village, pincode, address, organizationName, bio } = req.body as Record<string, string>;
    const now = new Date().toISOString();
    if (name && name.trim().length > 1) {
      db.prepare('UPDATE users SET name = ?, phone = ?, updated_at = ? WHERE id = ?').run(
        name.trim(),
        (phone || '').trim(),
        now,
        req.user!.id
      );
    }
    db.prepare(
      `UPDATE user_profiles
       SET state = COALESCE(?, state), district = COALESCE(?, district), taluk = COALESCE(?, taluk),
           village = COALESCE(?, village), pincode = COALESCE(?, pincode), address = COALESCE(?, address),
           organization_name = COALESCE(?, organization_name), bio = COALESCE(?, bio), updated_at = ?
       WHERE user_id = ?`
    ).run(
      state ?? null,
      district ?? null,
      taluk ?? null,
      village ?? null,
      pincode ?? null,
      address ?? null,
      organizationName ?? null,
      bio ?? null,
      now,
      req.user!.id
    );
    res.json({ user: getFullUserPayload(req.user!.id) });
  });

  app.put('/api/auth/preferences', requireAuth, (req: Request, res: Response) => {
    const { language, interfaceMode, highContrast, lowBandwidthMode } = req.body as {
      language?: string;
      interfaceMode?: string;
      highContrast?: boolean;
      lowBandwidthMode?: boolean;
    };
    const now = new Date().toISOString();
    const lang = language && VALID_LANGUAGES.includes(language) ? language : undefined;
    const mode = interfaceMode === 'simple' || interfaceMode === 'advanced' ? interfaceMode : undefined;

    db.prepare(
      `UPDATE user_preferences
       SET language = COALESCE(?, language),
           interface_mode = COALESCE(?, interface_mode),
           high_contrast = COALESCE(?, high_contrast),
           low_bandwidth_mode = COALESCE(?, low_bandwidth_mode),
           updated_at = ?
       WHERE user_id = ?`
    ).run(
      lang ?? null,
      mode ?? null,
      typeof highContrast === 'boolean' ? (highContrast ? 1 : 0) : null,
      typeof lowBandwidthMode === 'boolean' ? (lowBandwidthMode ? 1 : 0) : null,
      now,
      req.user!.id
    );
    res.json({ user: getFullUserPayload(req.user!.id) });
  });

  // ======================== HOUSEHOLD MARKETPLACE ========================

  app.get('/api/marketplace', (req: Request, res: Response) => {
    const { q, category, state, district, freeOnly, minQty } = req.query as Record<string, string>;
    let sql = `
      SELECT m.*, u.name as seller_name, ${req.user ? 'u.phone' : "''"} as seller_phone, u.is_demo as seller_is_demo
      FROM marketplace_listings m
      JOIN users u ON m.user_id = u.id
      WHERE m.status != 'Deleted' AND m.status != 'Removed'
    `;
    const params: unknown[] = [];
    if (category && category !== 'All') {
      sql += ' AND m.category = ?';
      params.push(category);
    }
    if (state && state !== 'All') {
      sql += ' AND m.state = ?';
      params.push(state);
    }
    if (district && district.trim()) {
      sql += ' AND LOWER(m.district) LIKE ?';
      params.push(`%${district.trim().toLowerCase()}%`);
    }
    if (minQty && Number(minQty) > 0) {
      sql += ' AND m.quantity >= ?';
      params.push(Number(minQty));
    }
    if (freeOnly === 'true') {
      sql += ' AND m.is_free = 1';
    }
    if (q && q.trim()) {
      sql += ' AND (LOWER(m.title) LIKE ? OR LOWER(m.description) LIKE ? OR LOWER(m.district) LIKE ?)';
      const like = `%${q.trim().toLowerCase()}%`;
      params.push(like, like, like);
    }
    sql += ' ORDER BY m.created_at DESC';
    const items = db.prepare(sql).all(...params);
    res.json({ items });
  });

  app.get('/api/marketplace/my/listings', requireAuth, (req: Request, res: Response) => {
    const items = db
      .prepare('SELECT * FROM marketplace_listings WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id);
    res.json({ items });
  });

  app.get('/api/transactions', requireAuth, (req: Request, res: Response) => {
    const transactions = db
      .prepare(
        `SELECT t.*, s.name as seller_name, b.name as buyer_name
         FROM transactions t
         JOIN users s ON t.seller_id = s.id
         JOIN users b ON t.buyer_id = b.id
         WHERE t.seller_id = ? OR t.buyer_id = ?
         ORDER BY t.created_at DESC
         LIMIT 50`
      )
      .all(req.user!.id, req.user!.id);
    res.json({ transactions });
  });

  app.post('/api/marketplace', requireAuth, (req: Request, res: Response) => {
    const { title, category, description, quantity, unit, condition, priceInr, isFree, state, district, village, pincode, imageUrl } = req.body;
    if (!title || !category || !description || !state || !district) {
      res.status(400).json({ error: 'Title, category, description, state, and district are required.' });
      return;
    }
    if (containsRestrictedHazardousMaterial(`${title} ${category} ${description}`)) {
      res.status(400).json({
        error: 'Safety Policy: Hazardous or biomedical waste cannot be listed on the public marketplace.',
      });
      return;
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO marketplace_listings
       (id, user_id, title, category, description, quantity, unit, condition, price_inr, is_free, state, district, village, pincode, image_url, status, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Available', 0, ?, ?)`
    ).run(
      id,
      req.user!.id,
      String(title).trim(),
      String(category).trim(),
      String(description).trim(),
      Number(quantity) > 0 ? Number(quantity) : 1,
      String(unit || 'items').trim(),
      String(condition || 'Good').trim(),
      isFree ? 0 : Math.max(0, Number(priceInr) || 0),
      isFree ? 1 : 0,
      String(state).trim(),
      String(district).trim(),
      String(village || '').trim(),
      String(pincode || '').trim(),
      String(imageUrl || '').trim(),
      now,
      now
    );
    writeAuditLog(req.user!.id, req.user!.role, 'CREATE_MARKETPLACE_LISTING', 'marketplace_listings', id, String(title));
    const created = db.prepare('SELECT m.*, u.name as seller_name FROM marketplace_listings m JOIN users u ON m.user_id = u.id WHERE m.id = ?').get(id);
    res.status(201).json({ item: created });
  });

  app.put('/api/marketplace/:id', requireAuth, (req: Request, res: Response) => {
    const existing = db.prepare('SELECT * FROM marketplace_listings WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    if (existing.user_id !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'You can only edit your own listings.' });
      return;
    }
    const { title, description, quantity, priceInr, isFree, status } = req.body;
    if (containsRestrictedHazardousMaterial(`${title || ''} ${description || ''}`)) {
      res.status(400).json({ error: 'Hazardous or biomedical items are prohibited in the public marketplace.' });
      return;
    }
    db.prepare(
      `UPDATE marketplace_listings
       SET title = COALESCE(?, title), description = COALESCE(?, description), quantity = COALESCE(?, quantity),
           price_inr = COALESCE(?, price_inr), is_free = COALESCE(?, is_free), status = COALESCE(?, status), updated_at = ?
       WHERE id = ?`
    ).run(
      title ?? null,
      description ?? null,
      quantity ? Number(quantity) : null,
      typeof priceInr === 'number' ? priceInr : null,
      typeof isFree === 'boolean' ? (isFree ? 1 : 0) : null,
      status ?? null,
      new Date().toISOString(),
      req.params.id
    );
    res.json({ ok: true });
  });

  app.delete('/api/marketplace/:id', requireAuth, (req: Request, res: Response) => {
    const existing = db.prepare('SELECT user_id FROM marketplace_listings WHERE id = ?').get(req.params.id) as { user_id: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    if (existing.user_id !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'You can only delete your own listings.' });
      return;
    }
    db.prepare('DELETE FROM marketplace_listings WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  app.post('/api/marketplace/:id/request', requireAuth, (req: Request, res: Response) => {
    const listing = db.prepare('SELECT * FROM marketplace_listings WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!listing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    if (listing.user_id === req.user!.id) {
      res.status(400).json({ error: 'You cannot request your own listing.' });
      return;
    }
    const { message, proposedQuantity } = req.body as { message?: string; proposedQuantity?: number };
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const isDemoTx = Number(listing.is_demo) === 1 || req.user!.is_demo ? 1 : 0;

    db.prepare(
      `INSERT INTO marketplace_requests (id, listing_id, buyer_id, message, proposed_quantity, status, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'Pending', ?, ?, ?)`
    ).run(id, listing.id, req.user!.id, String(message || 'Interested in this item'), Number(proposedQuantity) || 1, isDemoTx, now, now);

    createNotification(
      String(listing.user_id),
      'marketplace_request_title',
      `${req.user!.name} requested "${listing.title}".`,
      'marketplace'
    );
    res.status(201).json({ requestId: id });
  });

  app.get('/api/marketplace/my/requests', requireAuth, (req: Request, res: Response) => {
    const outgoing = db
      .prepare(
        `SELECT r.*, m.title as listing_title, m.category, m.price_inr, m.is_free, m.unit, u.name as seller_name
         FROM marketplace_requests r
         JOIN marketplace_listings m ON r.listing_id = m.id
         JOIN users u ON m.user_id = u.id
         WHERE r.buyer_id = ?
         ORDER BY r.created_at DESC`
      )
      .all(req.user!.id);

    const incoming = db
      .prepare(
        `SELECT r.*, m.title as listing_title, m.category, m.price_inr, m.is_free, m.unit, u.name as buyer_name, u.phone as buyer_phone
         FROM marketplace_requests r
         JOIN marketplace_listings m ON r.listing_id = m.id
         JOIN users u ON r.buyer_id = u.id
         WHERE m.user_id = ?
         ORDER BY r.created_at DESC`
      )
      .all(req.user!.id);

    res.json({ outgoing, incoming });
  });

  app.put('/api/marketplace/requests/:reqId', requireAuth, (req: Request, res: Response) => {
    const { status } = req.body as { status: 'Accepted' | 'Rejected' | 'Completed' };
    if (!['Accepted', 'Rejected', 'Completed'].includes(status)) {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const row = db
      .prepare(
        `SELECT r.*, m.user_id as seller_id, m.title, m.price_inr, m.unit, m.category, m.is_demo as listing_demo
         FROM marketplace_requests r
         JOIN marketplace_listings m ON r.listing_id = m.id
         WHERE r.id = ?`
      )
      .get(req.params.reqId) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    if (row.seller_id !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Only the listing owner can update this request.' });
      return;
    }
    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare('UPDATE marketplace_requests SET status = ?, updated_at = ? WHERE id = ?').run(status, now, req.params.reqId);
      if (status === 'Accepted') {
        db.prepare("UPDATE marketplace_listings SET status = 'Reserved', updated_at = ? WHERE id = ?").run(now, row.listing_id);
        createNotification(String(row.buyer_id), 'request_accepted', `Your request for "${row.title}" was accepted!`, 'marketplace');
      } else if (status === 'Completed') {
        db.prepare("UPDATE marketplace_listings SET status = 'Exchanged', updated_at = ? WHERE id = ?").run(now, row.listing_id);
        const isDemoFlag = Number(row.is_demo) === 1 || Number(row.listing_demo) === 1 ? 1 : 0;
        db.prepare(
          `INSERT INTO transactions (id, source_type, source_id, seller_id, buyer_id, item_title, amount_inr, quantity, unit, status, is_demo, created_at)
           VALUES (?, 'household', ?, ?, ?, ?, ?, ?, ?, 'Completed', ?, ?)`
        ).run(
          crypto.randomUUID(),
          row.listing_id,
          row.seller_id,
          row.buyer_id,
          row.title,
          Number(row.price_inr) || 0,
          Number(row.proposed_quantity) || 1,
          row.unit,
          isDemoFlag,
          now
        );
        // Credit genuine verified contribution to seller & buyer when non-demo
        const estKg = String(row.unit).toLowerCase().includes('kg') ? Number(row.proposed_quantity) : Number(row.proposed_quantity) * 0.8;
        db.prepare(
          `INSERT INTO environmental_contributions (id, user_id, category, weight_kg, items_count, source_type, source_id, verified, is_demo, recorded_at)
           VALUES (?, ?, ?, ?, ?, 'marketplace', ?, 1, ?, ?)`
        ).run(crypto.randomUUID(), row.seller_id, String(row.category), estKg, Number(row.proposed_quantity) || 1, String(row.listing_id), isDemoFlag, now);
        db.prepare(
          `INSERT INTO rewards (id, user_id, points, badge_name, source_type, source_id, verified, awarded_at)
           VALUES (?, ?, 35, '', 'marketplace', ?, 1, ?)`
        ).run(crypto.randomUUID(), row.seller_id, String(row.listing_id), now);
        createNotification(String(row.buyer_id), 'exchange_completed', `Exchange completed for "${row.title}".`, 'dashboard');
      } else {
        createNotification(String(row.buyer_id), 'request_rejected', `Your request for "${row.title}" was declined.`, 'marketplace');
      }
    });
    tx();
    res.json({ ok: true });
  });

  // ======================== AGRICULTURAL MARKETPLACE ========================

  app.get('/api/agri-marketplace', (req: Request, res: Response) => {
    const { q, material, state, district, taluk, maxPrice, minQty } = req.query as Record<string, string>;
    let sql = `
      SELECT a.*, u.name as farmer_name, ${req.user ? 'u.phone' : "''"} as farmer_phone, u.is_demo as farmer_is_demo
      FROM agricultural_listings a
      JOIN users u ON a.farmer_id = u.id
      WHERE a.status != 'Deleted' AND a.status != 'Removed'
    `;
    const params: unknown[] = [];
    if (material && material !== 'All') {
      sql += ' AND a.material_type = ?';
      params.push(material);
    }
    if (state && state !== 'All') {
      sql += ' AND a.state = ?';
      params.push(state);
    }
    if (district && district.trim()) {
      sql += ' AND LOWER(a.district) LIKE ?';
      params.push(`%${district.trim().toLowerCase()}%`);
    }
    if (taluk && taluk.trim()) {
      sql += ' AND LOWER(a.taluk) LIKE ?';
      params.push(`%${taluk.trim().toLowerCase()}%`);
    }
    if (maxPrice && Number(maxPrice) > 0) {
      sql += ' AND a.price_per_unit_inr <= ?';
      params.push(Number(maxPrice));
    }
    if (minQty && Number(minQty) > 0) {
      sql += ' AND a.quantity >= ?';
      params.push(Number(minQty));
    }
    if (q && q.trim()) {
      sql += ' AND (LOWER(a.title) LIKE ? OR LOWER(a.material_type) LIKE ? OR LOWER(a.description) LIKE ? OR LOWER(a.village) LIKE ? OR LOWER(a.taluk) LIKE ?)';
      const like = `%${q.trim().toLowerCase()}%`;
      params.push(like, like, like, like, like);
    }
    sql += ' ORDER BY a.created_at DESC';
    const items = db.prepare(sql).all(...params);
    res.json({ items });
  });

  app.get('/api/agri-marketplace/my/listings', requireAuth, (req: Request, res: Response) => {
    const items = db
      .prepare('SELECT * FROM agricultural_listings WHERE farmer_id = ? ORDER BY created_at DESC')
      .all(req.user!.id);
    res.json({ items });
  });

  app.post('/api/agri-marketplace', requireAuth, (req: Request, res: Response) => {
    const { materialType, title, description, quantity, unit, pricePerUnitInr, condition, moisturePercent, state, district, taluk, village, pincode, imageUrl } = req.body;
    if (!materialType || !title || !quantity || !unit || !state || !district) {
      res.status(400).json({ error: 'Material type, title, quantity, unit, state, and district are required.' });
      return;
    }
    if (containsRestrictedHazardousMaterial(`${title} ${description || ''}`)) {
      res.status(400).json({ error: 'Hazardous or biomedical waste is prohibited.' });
      return;
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO agricultural_listings
       (id, farmer_id, material_type, title, description, quantity, unit, price_per_unit_inr, condition, moisture_percent, state, district, taluk, village, pincode, image_url, status, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Available', 0, ?, ?)`
    ).run(
      id,
      req.user!.id,
      String(materialType).trim(),
      String(title).trim(),
      String(description || '').trim(),
      Number(quantity),
      String(unit).trim(),
      Math.max(0, Number(pricePerUnitInr) || 0),
      String(condition || 'Dry').trim(),
      Number(moisturePercent ?? 12),
      String(state).trim(),
      String(district).trim(),
      String(taluk || '').trim(),
      String(village || '').trim(),
      String(pincode || '').trim(),
      String(imageUrl || '').trim(),
      now,
      now
    );
    writeAuditLog(req.user!.id, req.user!.role, 'CREATE_AGRI_LISTING', 'agricultural_listings', id, String(title));
    const item = db.prepare('SELECT a.*, u.name as farmer_name FROM agricultural_listings a JOIN users u ON a.farmer_id = u.id WHERE a.id = ?').get(id);
    res.status(201).json({ item });
  });

  app.put('/api/agri-marketplace/:id', requireAuth, (req: Request, res: Response) => {
    const existing = db.prepare('SELECT * FROM agricultural_listings WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Agricultural listing not found.' });
      return;
    }
    if (existing.farmer_id !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'You can only edit your own farm listings.' });
      return;
    }
    const { title, description, quantity, pricePerUnitInr, condition, moisturePercent, status } = req.body;
    if (containsRestrictedHazardousMaterial(`${title || ''} ${description || ''}`)) {
      res.status(400).json({ error: 'Hazardous or biomedical waste is prohibited.' });
      return;
    }
    db.prepare(
      `UPDATE agricultural_listings
       SET title = COALESCE(?, title),
           description = COALESCE(?, description),
           quantity = COALESCE(?, quantity),
           price_per_unit_inr = COALESCE(?, price_per_unit_inr),
           condition = COALESCE(?, condition),
           moisture_percent = COALESCE(?, moisture_percent),
           status = COALESCE(?, status),
           updated_at = ?
       WHERE id = ?`
    ).run(
      title ?? null,
      description ?? null,
      quantity ? Number(quantity) : null,
      typeof pricePerUnitInr === 'number' ? pricePerUnitInr : null,
      condition ?? null,
      typeof moisturePercent === 'number' ? moisturePercent : null,
      status ?? null,
      new Date().toISOString(),
      req.params.id
    );
    writeAuditLog(req.user!.id, req.user!.role, 'UPDATE_AGRI_LISTING', 'agricultural_listings', req.params.id, String(title || status || 'edited'));
    res.json({ ok: true });
  });

  app.delete('/api/agri-marketplace/:id', requireAuth, (req: Request, res: Response) => {
    const row = db.prepare('SELECT farmer_id FROM agricultural_listings WHERE id = ?').get(req.params.id) as { farmer_id: string } | undefined;
    if (!row) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    if (row.farmer_id !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Permission denied.' });
      return;
    }
    db.prepare('DELETE FROM agricultural_listings WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  app.post('/api/agri-marketplace/:id/order', requireAuth, (req: Request, res: Response) => {
    const listing = db.prepare('SELECT * FROM agricultural_listings WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!listing) {
      res.status(404).json({ error: 'Agricultural listing not found.' });
      return;
    }
    if (listing.farmer_id === req.user!.id) {
      res.status(400).json({ error: 'You cannot place an order on your own farm listing.' });
      return;
    }
    const { quantity, message } = req.body as { quantity?: number; message?: string };
    const orderQty = Math.min(Number(listing.quantity), Math.max(1, Number(quantity) || 1));
    const totalPrice = orderQty * Number(listing.price_per_unit_inr);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const isDemoTx = Number(listing.is_demo) === 1 || req.user!.is_demo ? 1 : 0;

    db.prepare(
      `INSERT INTO agricultural_orders (id, listing_id, buyer_id, quantity, unit, total_price_inr, message, status, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?)`
    ).run(id, listing.id, req.user!.id, orderQty, listing.unit, totalPrice, String(message || ''), isDemoTx, now, now);

    createNotification(
      String(listing.farmer_id),
      'agri_order_title',
      `${req.user!.name} requested ${orderQty} ${listing.unit} of ${listing.material_type} (₹${totalPrice}).`,
      'agri-marketplace'
    );
    res.status(201).json({ orderId: id, totalPriceInr: totalPrice });
  });

  app.get('/api/agri-marketplace/my/orders', requireAuth, (req: Request, res: Response) => {
    const purchases = db
      .prepare(
        `SELECT o.*, a.title as listing_title, a.material_type, a.district, a.state, u.name as farmer_name, u.phone as farmer_phone
         FROM agricultural_orders o
         JOIN agricultural_listings a ON o.listing_id = a.id
         JOIN users u ON a.farmer_id = u.id
         WHERE o.buyer_id = ?
         ORDER BY o.created_at DESC`
      )
      .all(req.user!.id);

    const sales = db
      .prepare(
        `SELECT o.*, a.title as listing_title, a.material_type, u.name as buyer_name, u.phone as buyer_phone
         FROM agricultural_orders o
         JOIN agricultural_listings a ON o.listing_id = a.id
         JOIN users u ON o.buyer_id = u.id
         WHERE a.farmer_id = ?
         ORDER BY o.created_at DESC`
      )
      .all(req.user!.id);

    res.json({ purchases, sales });
  });

  app.put('/api/agri-marketplace/orders/:orderId', requireAuth, (req: Request, res: Response) => {
    const { status } = req.body as { status: 'Accepted' | 'Rejected' | 'Completed' };
    if (!['Accepted', 'Rejected', 'Completed'].includes(status)) {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const order = db
      .prepare(
        `SELECT o.*, a.farmer_id, a.title, a.material_type, a.is_demo as listing_demo
         FROM agricultural_orders o
         JOIN agricultural_listings a ON o.listing_id = a.id
         WHERE o.id = ?`
      )
      .get(req.params.orderId) as Record<string, unknown> | undefined;

    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.farmer_id !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Only the farmer can manage this order.' });
      return;
    }
    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare('UPDATE agricultural_orders SET status = ?, updated_at = ? WHERE id = ?').run(status, now, req.params.orderId);
      if (status === 'Completed') {
        const isDemoFlag = Number(order.is_demo) === 1 || Number(order.listing_demo) === 1 ? 1 : 0;
        const unit = String(order.unit).toLowerCase();
        const qty = Number(order.quantity);
        const weightKg = unit.includes('tonne') ? qty * 1000 : unit.includes('quintal') ? qty * 100 : unit.includes('bag') ? qty * 25 : qty;

        db.prepare(
          `INSERT INTO transactions (id, source_type, source_id, seller_id, buyer_id, item_title, amount_inr, quantity, unit, status, is_demo, created_at)
           VALUES (?, 'agricultural', ?, ?, ?, ?, ?, ?, ?, 'Completed', ?, ?)`
        ).run(
          crypto.randomUUID(),
          order.listing_id,
          order.farmer_id,
          order.buyer_id,
          order.title,
          Number(order.total_price_inr),
          qty,
          order.unit,
          isDemoFlag,
          now
        );

        db.prepare(
          `INSERT INTO environmental_contributions (id, user_id, category, weight_kg, items_count, source_type, source_id, verified, is_demo, recorded_at)
           VALUES (?, ?, 'Agricultural', ?, 1, 'agricultural_sale', ?, 1, ?, ?)`
        ).run(crypto.randomUUID(), order.farmer_id, weightKg, String(order.listing_id), isDemoFlag, now);

        db.prepare(
          `INSERT INTO rewards (id, user_id, points, badge_name, source_type, source_id, verified, awarded_at)
           VALUES (?, ?, 60, '', 'agricultural_sale', ?, 1, ?)`
        ).run(crypto.randomUUID(), order.farmer_id, String(order.listing_id), now);
      }
      createNotification(String(order.buyer_id), 'agri_order_update', `Order for "${order.title}" updated to ${status}.`, 'agri-marketplace');
    });
    tx();
    res.json({ ok: true });
  });

  // ======================== REUSE TUTORIALS ========================

  app.get('/api/tutorials', (req: Request, res: Response) => {
    const { domain, material, q } = req.query as Record<string, string>;
    let sql = `
      SELECT t.*,
             COALESCE(ROUND(AVG(tr.rating), 1), 0) as avg_rating,
             COUNT(tr.id) as rating_count
      FROM reuse_tutorials t
      LEFT JOIN tutorial_ratings tr ON t.id = tr.tutorial_id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    if (domain && domain !== 'all') {
      sql += ' AND t.domain = ?';
      params.push(domain);
    }
    if (material && material !== 'All') {
      sql += ' AND LOWER(t.waste_material) LIKE ?';
      params.push(`%${material.toLowerCase()}%`);
    }
    if (q && q.trim()) {
      sql += ' AND (LOWER(t.title) LIKE ? OR LOWER(t.waste_material) LIKE ? OR LOWER(t.possible_uses) LIKE ?)';
      const like = `%${q.trim().toLowerCase()}%`;
      params.push(like, like, like);
    }
    sql += ' GROUP BY t.id';
    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;

    const userRatingsMap: Record<string, number> = {};
    if (req.user) {
      const ur = db.prepare('SELECT tutorial_id, rating FROM tutorial_ratings WHERE user_id = ?').all(req.user.id) as Array<{ tutorial_id: string; rating: number }>;
      for (const item of ur) userRatingsMap[item.tutorial_id] = item.rating;
    }

    const tutorials = rows.map((r) => ({
      ...r,
      tools: JSON.parse(String(r.tools_json || '[]')),
      steps: JSON.parse(String(r.steps_json || '[]')),
      user_rating: userRatingsMap[String(r.id)] || 0,
    }));
    res.json({ tutorials });
  });

  app.post('/api/tutorials/:id/rate', requireAuth, (req: Request, res: Response) => {
    const { rating, comment } = req.body as { rating?: number; comment?: string };
    const num = Number(rating);
    if (!Number.isInteger(num) || num < 1 || num > 5) {
      res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
      return;
    }
    const tut = db.prepare('SELECT id FROM reuse_tutorials WHERE id = ?').get(req.params.id);
    if (!tut) {
      res.status(404).json({ error: 'Tutorial not found.' });
      return;
    }
    const now = new Date().toISOString();
    const existing = db
      .prepare('SELECT id FROM tutorial_ratings WHERE tutorial_id = ? AND user_id = ?')
      .get(req.params.id, req.user!.id) as { id: string } | undefined;
    if (existing) {
      db.prepare('UPDATE tutorial_ratings SET rating = ?, comment = ?, created_at = ? WHERE id = ?').run(
        num,
        String(comment || '').trim(),
        now,
        existing.id
      );
    } else {
      db.prepare(
        'INSERT INTO tutorial_ratings (id, tutorial_id, user_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(crypto.randomUUID(), req.params.id, req.user!.id, num, String(comment || '').trim(), now);
    }
    const agg = db
      .prepare('SELECT COALESCE(ROUND(AVG(rating), 1), 0) as avg_rating, COUNT(*) as rating_count FROM tutorial_ratings WHERE tutorial_id = ?')
      .get(req.params.id) as { avg_rating: number; rating_count: number };
    res.json({ ok: true, avg_rating: agg.avg_rating, rating_count: agg.rating_count, user_rating: num });
  });

  app.get('/api/tutorials/my-projects', requireAuth, (req: Request, res: Response) => {
    const projects = db
      .prepare(
        `SELECT p.*, t.title, t.domain, t.waste_material, t.image_url
         FROM completed_reuse_projects p
         JOIN reuse_tutorials t ON p.tutorial_id = t.id
         WHERE p.user_id = ?
         ORDER BY p.started_at DESC`
      )
      .all(req.user!.id);
    res.json({ projects });
  });

  app.post('/api/tutorials/:id/progress', requireAuth, (req: Request, res: Response) => {
    const { status, notes } = req.body as { status: 'saved' | 'in_progress' | 'completed'; notes?: string };
    if (!['saved', 'in_progress', 'completed'].includes(status)) {
      res.status(400).json({ error: 'Invalid project status.' });
      return;
    }
    const tutorial = db.prepare('SELECT * FROM reuse_tutorials WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!tutorial) {
      res.status(404).json({ error: 'Tutorial not found.' });
      return;
    }
    const now = new Date().toISOString();
    const existing = db
      .prepare('SELECT * FROM completed_reuse_projects WHERE user_id = ? AND tutorial_id = ?')
      .get(req.user!.id, req.params.id) as Record<string, unknown> | undefined;

    const tx = db.transaction(() => {
      if (existing) {
        db.prepare(
          `UPDATE completed_reuse_projects SET status = ?, notes = COALESCE(?, notes), completed_at = ? WHERE id = ?`
        ).run(status, notes ?? null, status === 'completed' ? now : existing.completed_at, existing.id);
      } else {
        db.prepare(
          `INSERT INTO completed_reuse_projects (id, user_id, tutorial_id, status, notes, started_at, completed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(crypto.randomUUID(), req.user!.id, req.params.id, status, notes || '', now, status === 'completed' ? now : null);
      }

      if (status === 'completed' && (!existing || existing.status !== 'completed')) {
        const isAgri = tutorial.domain === 'agricultural';
        db.prepare(
          `INSERT INTO environmental_contributions (id, user_id, category, weight_kg, items_count, source_type, source_id, verified, is_demo, recorded_at)
           VALUES (?, ?, ?, ?, 1, 'reuse', ?, 1, ?, ?)`
        ).run(
          crypto.randomUUID(),
          req.user!.id,
          isAgri ? 'Agricultural' : 'Reuse',
          isAgri ? 10 : 2,
          req.params.id,
          req.user!.is_demo ? 1 : 0,
          now
        );
        db.prepare(
          `INSERT INTO rewards (id, user_id, points, badge_name, source_type, source_id, verified, awarded_at)
           VALUES (?, ?, 40, '', 'reuse', ?, 1, ?)`
        ).run(crypto.randomUUID(), req.user!.id, req.params.id, now);
        createNotification(req.user!.id, 'reuse_completed', `Great work completing "${tutorial.title}"! +40 verified points.`, 'dashboard');
      }
    });
    tx();
    res.json({ ok: true, status });
  });

  // ======================== PICKUP & COLLECTION (HOUSEHOLD + AGRICULTURAL) ========================

  app.get('/api/pickups', requireAuth, (req: Request, res: Response) => {
    const { bookingType, status, district, taluk, wasteCategory, assignedOnly } = req.query as Record<string, string>;
    let sql = `
      SELECT p.*, COALESCE(NULLIF(p.requester_name, ''), u.name) as requester_name, c.name as collector_name,
             pr.rating as service_rating, pr.comment as service_rating_comment
      FROM pickup_bookings p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN users c ON p.collector_id = c.id
      LEFT JOIN pickup_ratings pr ON p.id = pr.booking_id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    let collectorServiceDistricts = '';

    if (req.user!.role === 'waste_collector') {
      sql += " AND p.booking_type = 'household'";
      const cp = db.prepare('SELECT service_districts FROM collector_profiles WHERE user_id = ?').get(req.user!.id) as { service_districts?: string } | undefined;
      collectorServiceDistricts = cp?.service_districts || '';
    } else if (req.user!.role === 'agricultural_collector') {
      sql += " AND p.booking_type = 'agricultural'";
      const cp = db.prepare('SELECT service_districts FROM collector_profiles WHERE user_id = ?').get(req.user!.id) as { service_districts?: string } | undefined;
      collectorServiceDistricts = cp?.service_districts || '';
    } else if (req.user!.role !== 'admin') {
      sql += ' AND p.user_id = ?';
      params.push(req.user!.id);
    }

    if (assignedOnly === 'true' && collectorServiceDistricts.trim()) {
      const distList = collectorServiceDistricts
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean);
      if (distList.length > 0) {
        sql += ` AND LOWER(p.district) IN (${distList.map(() => '?').join(',')})`;
        params.push(...distList);
      }
    }

    if (bookingType && ['household', 'agricultural'].includes(bookingType)) {
      sql += ' AND p.booking_type = ?';
      params.push(bookingType);
    }
    if (status && status !== 'All') {
      sql += ' AND p.status = ?';
      params.push(status);
    }
    if (wasteCategory && wasteCategory !== 'All') {
      sql += ' AND LOWER(p.waste_category) = ?';
      params.push(wasteCategory.trim().toLowerCase());
    }
    if (district && district.trim()) {
      sql += ' AND LOWER(p.district) LIKE ?';
      params.push(`%${district.trim().toLowerCase()}%`);
    }
    if (taluk && taluk.trim()) {
      sql += ' AND LOWER(p.taluk) LIKE ?';
      params.push(`%${taluk.trim().toLowerCase()}%`);
    }
    sql += ' ORDER BY p.created_at DESC';
    const bookings = db.prepare(sql).all(...params);
    res.json({ bookings, collectorServiceDistricts });
  });

  app.post('/api/pickups', requireAuth, (req: Request, res: Response) => {
    const {
      bookingType,
      requesterName,
      wasteCategory,
      quantity,
      unit,
      photoUrl,
      address,
      state,
      district,
      taluk,
      village,
      pincode,
      lat,
      lng,
      preferredDate,
      preferredTime,
      contactPhone,
      instructions,
    } = req.body;
    if (!['household', 'agricultural'].includes(bookingType)) {
      res.status(400).json({ error: 'Booking type must be household or agricultural. Biomedical pickups require the Healthcare Biomedical portal.' });
      return;
    }
    if (!wasteCategory || !quantity || !address || !state || !district || !preferredDate || !contactPhone) {
      res.status(400).json({ error: 'Please complete all required pickup address, category, date, and phone fields.' });
      return;
    }
    if (containsRestrictedHazardousMaterial(`${wasteCategory} ${instructions || ''}`)) {
      res.status(400).json({ error: 'Biomedical, sharps, or hazardous medical materials cannot be booked through agricultural or household pickup services.' });
      return;
    }
    const id = `PK-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO pickup_bookings
       (id, user_id, requester_name, booking_type, waste_category, quantity, unit, photo_url, address, state, district, taluk, village, pincode, lat, lng, preferred_date, preferred_time, contact_phone, instructions, status, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?)`
    ).run(
      id,
      req.user!.id,
      String(requesterName || req.user!.name || '').trim(),
      bookingType,
      String(wasteCategory).trim(),
      Number(quantity),
      String(unit || 'Kilograms').trim(),
      String(photoUrl || '').trim(),
      String(address).trim(),
      String(state).trim(),
      String(district).trim(),
      String(taluk || '').trim(),
      String(village || '').trim(),
      String(pincode || '').trim(),
      lat != null && lat !== '' ? Number(lat) : null,
      lng != null && lng !== '' ? Number(lng) : null,
      String(preferredDate).trim(),
      String(preferredTime || '09:00 - 12:00').trim(),
      String(contactPhone).trim(),
      String(instructions || '').trim(),
      req.user!.is_demo ? 1 : 0,
      now,
      now
    );
    createNotification(req.user!.id, 'pickup_booked', `Pickup ${id} booked for ${wasteCategory} (${quantity} ${unit || 'kg'}).`, 'pickups');
    writeAuditLog(req.user!.id, req.user!.role, 'BOOK_PICKUP', 'pickup_bookings', id, `${bookingType}:${wasteCategory}`);
    const booking = db.prepare('SELECT * FROM pickup_bookings WHERE id = ?').get(id);
    res.status(201).json({ booking });
  });

  app.put('/api/pickups/:id/status', requireAuth, (req: Request, res: Response) => {
    const validStatuses = ['Pending', 'Accepted', 'Vehicle Assigned', 'Collector Assigned', 'On the Way', 'Collected', 'Completed', 'Cancelled'];
    const { status, vehicleNumber, actualQuantity, proofUrl, notes } = req.body;
    if (!validStatuses.includes(status)) {
      res.status(400).json({ error: 'Invalid pickup status.' });
      return;
    }
    const booking = db.prepare('SELECT * FROM pickup_bookings WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    const isOwner = booking.user_id === req.user!.id;
    const isRightCollector =
      (booking.booking_type === 'household' && req.user!.role === 'waste_collector') ||
      (booking.booking_type === 'agricultural' && req.user!.role === 'agricultural_collector') ||
      req.user!.role === 'admin';

    if (status === 'Cancelled' && !isOwner && !isRightCollector) {
      res.status(403).json({ error: 'Permission denied.' });
      return;
    }
    if (status !== 'Cancelled' && !isRightCollector) {
      res.status(403).json({ error: 'Only an authorised collector or administrator can update pickup progress.' });
      return;
    }

    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE pickup_bookings
         SET status = ?,
             collector_id = COALESCE(collector_id, ?),
             vehicle_number = COALESCE(NULLIF(?, ''), vehicle_number),
             actual_quantity = COALESCE(?, actual_quantity),
             proof_url = COALESCE(NULLIF(?, ''), proof_url),
             updated_at = ?
         WHERE id = ?`
      ).run(
        status,
        isRightCollector ? req.user!.id : null,
        String(vehicleNumber || ''),
        actualQuantity ? Number(actualQuantity) : null,
        String(proofUrl || ''),
        now,
        req.params.id
      );

      if (status === 'Completed' && booking.status !== 'Completed') {
        const finalQty = Number(actualQuantity || booking.actual_quantity || booking.quantity);
        const unit = String(booking.unit).toLowerCase();
        const weightKg = unit.includes('tonne') ? finalQty * 1000 : unit.includes('quintal') ? finalQty * 100 : unit.includes('bag') ? finalQty * 25 : finalQty;

        db.prepare(
          `INSERT INTO collection_records (id, booking_id, collector_id, collected_quantity, unit, notes, proof_url, completed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(crypto.randomUUID(), booking.id, req.user!.id, finalQty, booking.unit, String(notes || 'Collected & weighed'), String(proofUrl || ''), now);

        const isDemoFlag = Number(booking.is_demo) === 1 ? 1 : 0;
        const cat = booking.booking_type === 'agricultural' ? 'Agricultural' : String(booking.waste_category);

        db.prepare(
          `INSERT INTO environmental_contributions (id, user_id, category, weight_kg, items_count, source_type, source_id, verified, is_demo, recorded_at)
           VALUES (?, ?, ?, ?, 1, 'pickup', ?, 1, ?, ?)`
        ).run(crypto.randomUUID(), booking.user_id, cat, weightKg, String(booking.id), isDemoFlag, now);

        db.prepare(
          `INSERT INTO rewards (id, user_id, points, badge_name, source_type, source_id, verified, awarded_at)
           VALUES (?, ?, 50, '', 'pickup', ?, 1, ?)`
        ).run(crypto.randomUUID(), booking.user_id, String(booking.id), now);

        db.prepare('UPDATE collector_profiles SET completed_count = completed_count + 1 WHERE user_id = ?').run(req.user!.id);
      }

      createNotification(String(booking.user_id), 'pickup_status_update', `Pickup ${booking.id} status changed to ${status}.`, 'pickups');
      writeAuditLog(req.user!.id, req.user!.role, 'PICKUP_STATUS_UPDATE', 'pickup_bookings', String(booking.id), status);
    });
    tx();
    res.json({ ok: true });
  });

  app.post('/api/pickups/:id/rate', requireAuth, (req: Request, res: Response) => {
    const { rating, comment } = req.body as { rating?: number; comment?: string };
    const num = Number(rating);
    if (!Number.isInteger(num) || num < 1 || num > 5) {
      res.status(400).json({ error: 'Please select a rating from 1 to 5.' });
      return;
    }
    const booking = db.prepare('SELECT * FROM pickup_bookings WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.user_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the requester can rate this completed pickup.' });
      return;
    }
    if (booking.status !== 'Completed') {
      res.status(400).json({ error: 'You can rate a pickup once it has been marked Completed.' });
      return;
    }
    const existing = db.prepare('SELECT id FROM pickup_ratings WHERE booking_id = ?').get(req.params.id);
    if (existing) {
      res.status(409).json({ error: 'You have already rated this pickup.' });
      return;
    }
    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare(
        'INSERT INTO pickup_ratings (id, booking_id, user_id, collector_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(crypto.randomUUID(), req.params.id, req.user!.id, booking.collector_id || null, num, String(comment || '').trim(), now);

      if (booking.collector_id) {
        const avgRow = db
          .prepare('SELECT AVG(rating) as avg_r FROM pickup_ratings WHERE collector_id = ?')
          .get(booking.collector_id) as { avg_r: number | null };
        if (avgRow?.avg_r) {
          db.prepare('UPDATE collector_profiles SET rating_avg = ? WHERE user_id = ?').run(
            Math.round(avgRow.avg_r * 10) / 10,
            booking.collector_id
          );
        }
      }
    });
    tx();
    res.status(201).json({ ok: true });
  });

  app.get('/api/collector/profile', requireAuth, (req: Request, res: Response) => {
    const profile = db.prepare('SELECT * FROM collector_profiles WHERE user_id = ?').get(req.user!.id);
    res.json({ profile: profile || null });
  });

  app.put('/api/collector/profile', requireAuth, requireRole('waste_collector', 'agricultural_collector', 'biomedical_collector', 'admin'), (req: Request, res: Response) => {
    const { vehicleType, vehicleNumber, serviceDistricts, licenseId } = req.body as Record<string, string>;
    const existing = db.prepare('SELECT * FROM collector_profiles WHERE user_id = ?').get(req.user!.id);
    const cType =
      req.user!.role === 'agricultural_collector'
        ? 'agricultural'
        : req.user!.role === 'biomedical_collector'
        ? 'biomedical'
        : 'household';
    if (!existing) {
      db.prepare(
        `INSERT INTO collector_profiles (user_id, collector_type, vehicle_type, vehicle_number, service_districts, license_id, is_authorized, rating_avg, completed_count)
         VALUES (?, ?, ?, ?, ?, ?, 1, 5.0, 0)`
      ).run(req.user!.id, cType, String(vehicleType || 'Pickup Van'), String(vehicleNumber || ''), String(serviceDistricts || ''), String(licenseId || ''));
    } else {
      db.prepare(
        `UPDATE collector_profiles
         SET vehicle_type = COALESCE(?, vehicle_type),
             vehicle_number = COALESCE(?, vehicle_number),
             service_districts = COALESCE(?, service_districts),
             license_id = COALESCE(?, license_id)
         WHERE user_id = ?`
      ).run(vehicleType ?? null, vehicleNumber ?? null, serviceDistricts ?? null, licenseId ?? null, req.user!.id);
    }
    const updated = db.prepare('SELECT * FROM collector_profiles WHERE user_id = ?').get(req.user!.id);
    res.json({ profile: updated });
  });

  // ======================== RECYCLING CENTRES (OPENSTREETMAP) ========================

  app.get('/api/centres', (req: Request, res: Response) => {
    const { state, district, city, pincode, category, q } = req.query as Record<string, string>;
    let sql = 'SELECT * FROM recycling_centres WHERE 1=1';
    const params: unknown[] = [];
    if (state && state !== 'All') {
      sql += ' AND state = ?';
      params.push(state);
    }
    if (district && district.trim()) {
      sql += ' AND LOWER(district) LIKE ?';
      params.push(`%${district.trim().toLowerCase()}%`);
    }
    if (city && city.trim()) {
      sql += ' AND LOWER(city) LIKE ?';
      params.push(`%${city.trim().toLowerCase()}%`);
    }
    if (pincode && pincode.trim()) {
      sql += ' AND pincode LIKE ?';
      params.push(`%${pincode.trim()}%`);
    }
    if (category && category !== 'All') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (q && q.trim()) {
      sql += ' AND (LOWER(name) LIKE ? OR LOWER(address) LIKE ? OR LOWER(accepted_waste_json) LIKE ?)';
      const like = `%${q.trim().toLowerCase()}%`;
      params.push(like, like, like);
    }
    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    const centres = rows.map((r) => ({
      ...r,
      acceptedWaste: JSON.parse(String(r.accepted_waste_json || '[]')),
    }));
    res.json({ centres });
  });

  // ======================== COMMUNITY CHALLENGES ========================

  app.get('/api/challenges', (req: Request, res: Response) => {
    const challenges = db.prepare('SELECT * FROM challenges WHERE active = 1').all() as Array<Record<string, unknown>>;
    const leaderboard = db
      .prepare(
        `SELECT u.id, u.name, u.is_demo, p.district, p.state, COALESCE(SUM(r.points), 0) as total_points
         FROM users u
         LEFT JOIN user_profiles p ON u.id = p.user_id
         LEFT JOIN rewards r ON u.id = r.user_id AND r.verified = 1
         GROUP BY u.id
         ORDER BY total_points DESC
         LIMIT 10`
      )
      .all();

    let myParticipations: unknown[] = [];
    if (req.user) {
      myParticipations = db
        .prepare(
          `SELECT cp.*, es.id as latest_evidence_id, es.status as evidence_status, es.verification_note
           FROM challenge_participation cp
           LEFT JOIN evidence_submissions es ON cp.id = es.participation_id
           WHERE cp.user_id = ?`
        )
        .all(req.user.id);
    }
    res.json({ challenges, leaderboard, myParticipations });
  });

  app.post('/api/challenges/:id/join', requireAuth, (req: Request, res: Response) => {
    const challenge = db.prepare('SELECT * FROM challenges WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!challenge) {
      res.status(404).json({ error: 'Challenge not found.' });
      return;
    }
    const { orgName, orgType } = req.body as { orgName?: string; orgType?: string };
    const existing = db
      .prepare('SELECT id FROM challenge_participation WHERE challenge_id = ? AND user_id = ?')
      .get(req.params.id, req.user!.id);
    if (existing) {
      res.json({ participationId: (existing as { id: string }).id, alreadyJoined: true });
      return;
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO challenge_participation (id, challenge_id, user_id, org_name, org_type, progress_value, status, joined_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, 'joined', ?, ?)`
    ).run(id, req.params.id, req.user!.id, String(orgName || '').trim(), String(orgType || 'Individual').trim(), now, now);

    res.status(201).json({ participationId: id });
  });

  app.post('/api/challenges/participation/:partId/evidence', requireAuth, (req: Request, res: Response) => {
    const part = db
      .prepare('SELECT * FROM challenge_participation WHERE id = ?')
      .get(req.params.partId) as Record<string, unknown> | undefined;
    if (!part || part.user_id !== req.user!.id) {
      res.status(404).json({ error: 'Challenge participation record not found.' });
      return;
    }
    const { description, photoUrl, progressValue } = req.body;
    if (!description || String(description).trim().length < 5) {
      res.status(400).json({ error: 'Please describe your completed activity.' });
      return;
    }
    const subId = crypto.randomUUID();
    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO evidence_submissions (id, participation_id, user_id, description, photo_url, status, submitted_at)
         VALUES (?, ?, ?, ?, ?, 'Pending', ?)`
      ).run(subId, part.id, req.user!.id, String(description).trim(), String(photoUrl || '').trim(), now);

      db.prepare('UPDATE challenge_participation SET status = ?, progress_value = ?, updated_at = ? WHERE id = ?').run(
        'submitted',
        Number(progressValue || 1),
        now,
        part.id
      );
    });
    tx();
    res.status(201).json({ submissionId: subId });
  });

  app.put('/api/challenges/evidence/:subId/verify', requireAuth, requireRole('admin'), (req: Request, res: Response) => {
    const { approved, verificationNote } = req.body as { approved: boolean; verificationNote?: string };
    const sub = db
      .prepare(
        `SELECT es.*, cp.challenge_id, c.title as challenge_title, c.points_reward, c.category, c.target_value, u.is_demo as user_demo
         FROM evidence_submissions es
         JOIN challenge_participation cp ON es.participation_id = cp.id
         JOIN challenges c ON cp.challenge_id = c.id
         JOIN users u ON es.user_id = u.id
         WHERE es.id = ?`
      )
      .get(req.params.subId) as Record<string, unknown> | undefined;

    if (!sub) {
      res.status(404).json({ error: 'Evidence submission not found.' });
      return;
    }
    const now = new Date().toISOString();
    const newStatus = approved ? 'Verified' : 'Rejected';
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE evidence_submissions SET status = ?, admin_verified_by = ?, verification_note = ?, verified_at = ? WHERE id = ?`
      ).run(newStatus, req.user!.id, String(verificationNote || ''), now, req.params.subId);

      db.prepare('UPDATE challenge_participation SET status = ?, updated_at = ? WHERE id = ?').run(
        approved ? 'verified' : 'rejected',
        now,
        sub.participation_id
      );

      if (approved && sub.status !== 'Verified') {
        db.prepare(
          `INSERT INTO rewards (id, user_id, points, badge_name, source_type, source_id, verified, awarded_at)
           VALUES (?, ?, ?, '', 'challenge', ?, 1, ?)`
        ).run(crypto.randomUUID(), sub.user_id, Number(sub.points_reward), String(sub.challenge_id), now);

        db.prepare(
          `INSERT INTO environmental_contributions (id, user_id, category, weight_kg, items_count, source_type, source_id, verified, is_demo, recorded_at)
           VALUES (?, ?, ?, ?, 1, 'challenge', ?, 1, ?, ?)`
        ).run(
          crypto.randomUUID(),
          sub.user_id,
          String(sub.category),
          Number(sub.target_value) || 5,
          String(sub.challenge_id),
          Number(sub.user_demo) === 1 ? 1 : 0,
          now
        );
      }

      createNotification(
        String(sub.user_id),
        approved ? 'challenge_verified' : 'challenge_rejected',
        approved
          ? `Your submission for "${sub.challenge_title}" was verified! +${sub.points_reward} points awarded.`
          : `Your submission for "${sub.challenge_title}" needs attention: ${verificationNote || 'Please re-submit clearer evidence.'}`,
        'challenges'
      );
      writeAuditLog(req.user!.id, req.user!.role, 'VERIFY_CHALLENGE_EVIDENCE', 'evidence_submissions', req.params.subId, newStatus);
    });
    tx();
    res.json({ ok: true, status: newStatus });
  });

  // ======================== BIOMEDICAL WASTE MANAGEMENT (ROLE-RESTRICTED) ========================

  app.get('/api/biomedical/overview', (_req: Request, res: Response) => {
    // Public educational compliance info only — zero operational PII/records exposed here
    res.json({
      rulesStandard: 'Biomedical Waste Management Rules, 2016 (as amended) — CPCB / SPCB Guidance',
      publicSafetyNotice:
        'Ordinary citizens, households, and farmers must NEVER touch, open, wash, or recycle contaminated medical waste or sharps. Biomedical waste must NEVER enter public marketplaces or regular collection.',
      categories: [
        {
          color: 'Yellow',
          title: 'Yellow Category',
          description: 'Human anatomical waste, soiled dressings/bandages, expired/discarded medicines, chemical liquid & clinical lab waste.',
          treatment: 'Incineration or Plasma Pyrolysis or Deep Burial (authorised CBMWTF only).',
        },
        {
          color: 'Red',
          title: 'Red Category',
          description: 'Contaminated recyclable plastic waste such as IV tubes, catheters, urine bags, syringes without needles, and gloves.',
          treatment: 'Autoclaving / Microwaving / Hydroclaving followed by shredding & authorised recycling.',
        },
        {
          color: 'White',
          title: 'White (Translucent) Category',
          description: 'Waste sharps including needles, syringes with fixed needles, scalpels, blades, or puncture-causing metallic instruments.',
          treatment: 'Puncture-proof, leak-proof tamper-evident container → Autoclaving/Dry Heat Sterilization → Shredding/Encapsulation.',
        },
        {
          color: 'Blue',
          title: 'Blue Category',
          description: 'Broken or discarded glassware, medicine vials, ampoules (excluding cytotoxic), and metallic body implants.',
          treatment: 'Disinfection (Sodium Hypochlorite / Autoclave) followed by authorised recycling.',
        },
      ],
    });
  });

  app.get('/api/biomedical/facilities', requireAuth, requireRole(...BIOMEDICAL_ROLES), (req: Request, res: Response) => {
    const isAdmin = req.user!.role === 'admin';
    const whereClause = req.user!.role === 'healthcare_facility' ? 'WHERE user_id = ?' : '';
    const args = req.user!.role === 'healthcare_facility' ? [req.user!.id] : [];
    const rows = db.prepare(`SELECT * FROM healthcare_facilities ${whereClause} ORDER BY created_at DESC`).all(...args) as Array<Record<string, unknown>>;

    // Never expose unverified authorization claims to external collectors/facilities
    const facilities = rows.map((f) => {
      const isVerifiedOrDemo =
        String(f.authorization_status || '').includes('Verified') ||
        String(f.authorization_status || '').includes('Demo');
      const isOwner = f.user_id === req.user!.id;
      if (!isAdmin && !isOwner && !isVerifiedOrDemo) {
        return {
          ...f,
          authorization_details: '',
        };
      }
      return f;
    });
    res.json({ facilities });
  });

  app.post('/api/biomedical/facilities', requireAuth, requireRole('healthcare_facility', 'admin'), (req: Request, res: Response) => {
    const {
      facilityName,
      facilityType,
      registrationNumber,
      responsibleOfficer,
      contactPhone,
      email,
      state,
      district,
      taluk,
      address,
      pincode,
      authorizationDetails,
    } = req.body as Record<string, string>;

    if (!facilityName || !facilityType || !registrationNumber || !responsibleOfficer || !contactPhone || !state || !district || !address) {
      res.status(400).json({ error: 'All healthcare facility registration, responsible officer, and location fields are required.' });
      return;
    }

    const now = new Date().toISOString();
    const existing = db.prepare('SELECT * FROM healthcare_facilities WHERE user_id = ?').get(req.user!.id) as Record<string, unknown> | undefined;

    if (existing) {
      // Submitting or modifying facility registration keeps/sets Pending Verification unless edited by Admin
      const nextAuthStatus = req.user!.role === 'admin' ? String(existing.authorization_status) : 'Pending Verification';
      db.prepare(
        `UPDATE healthcare_facilities
         SET facility_name = ?, facility_type = ?, registration_number = ?, state = ?, district = ?, taluk = ?, pincode = ?, address = ?, responsible_officer = ?, contact_phone = ?, email = ?, authorization_details = ?, authorization_status = ?
         WHERE id = ?`
      ).run(
        facilityName.trim(),
        facilityType.trim(),
        registrationNumber.trim(),
        state.trim(),
        district.trim(),
        (taluk || '').trim(),
        (pincode || '').trim(),
        address.trim(),
        responsibleOfficer.trim(),
        contactPhone.trim(),
        (email || '').trim(),
        (authorizationDetails || '').trim(),
        nextAuthStatus,
        existing.id
      );
      writeAuditLog(req.user!.id, req.user!.role, 'UPDATE_HEALTHCARE_FACILITY', 'healthcare_facilities', String(existing.id), facilityName.trim());
      const updated = db.prepare('SELECT * FROM healthcare_facilities WHERE id = ?').get(existing.id);
      res.json({ facility: updated });
      return;
    }

    const fid = crypto.randomUUID();
    db.prepare(
      `INSERT INTO healthcare_facilities (id, user_id, facility_name, facility_type, registration_number, state, district, taluk, pincode, address, responsible_officer, contact_phone, email, authorization_details, authorization_status, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Verification', ?, ?)`
    ).run(
      fid,
      req.user!.id,
      facilityName.trim(),
      facilityType.trim(),
      registrationNumber.trim(),
      state.trim(),
      district.trim(),
      (taluk || '').trim(),
      (pincode || '').trim(),
      address.trim(),
      responsibleOfficer.trim(),
      contactPhone.trim(),
      (email || '').trim(),
      (authorizationDetails || '').trim(),
      req.user!.is_demo ? 1 : 0,
      now
    );
    writeAuditLog(req.user!.id, req.user!.role, 'REGISTER_HEALTHCARE_FACILITY', 'healthcare_facilities', fid, facilityName.trim());
    const created = db.prepare('SELECT * FROM healthcare_facilities WHERE id = ?').get(fid);
    res.status(201).json({ facility: created });
  });

  app.get('/api/biomedical/records', requireAuth, requireRole(...BIOMEDICAL_ROLES), (req: Request, res: Response) => {
    const { district, status, assignedOnly } = req.query as Record<string, string>;
    let sql = `
      SELECT r.*, f.facility_name, f.facility_type, f.state, f.district, f.taluk, f.pincode, f.address, f.registration_number, f.authorization_status,
             c.acknowledgement_no, c.transfer_vehicle, c.collected_quantity_kg,
             t.treatment_method, t.autoclaving_temp_c, t.completed_at as treated_at
      FROM biomedical_waste_records r
      JOIN healthcare_facilities f ON r.facility_id = f.id
      LEFT JOIN biomedical_collection_records c ON r.id = c.waste_record_id
      LEFT JOIN treatment_records t ON r.id = t.waste_record_id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    if (req.user!.role === 'healthcare_facility') {
      sql += ' AND r.user_id = ?';
      params.push(req.user!.id);
    }
    if (assignedOnly === 'true' && req.user!.role === 'biomedical_collector') {
      const cp = db.prepare('SELECT service_districts FROM collector_profiles WHERE user_id = ?').get(req.user!.id) as { service_districts?: string } | undefined;
      const distList = (cp?.service_districts || '')
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean);
      if (distList.length > 0) {
        sql += ` AND LOWER(f.district) IN (${distList.map(() => '?').join(',')})`;
        params.push(...distList);
      }
    }
    if (district && district.trim()) {
      sql += ' AND LOWER(f.district) LIKE ?';
      params.push(`%${district.trim().toLowerCase()}%`);
    }
    if (status && status !== 'All') {
      sql += ' AND r.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY r.created_at DESC';
    const records = db.prepare(sql).all(...params);
    res.json({ records });
  });

  app.post('/api/biomedical/records', requireAuth, requireRole('healthcare_facility', 'admin'), (req: Request, res: Response) => {
    const {
      facilityId,
      colorCategory,
      wasteDescription,
      quantityKg,
      unit,
      generationDate,
      collectionDate,
      pickupLocation,
      specialInstructions,
      department,
      containerId,
      responsibleOfficer,
      requestCollection,
    } = req.body;
    if (!['Yellow', 'Red', 'White', 'Blue'].includes(colorCategory) || !quantityKg || !department || !containerId || !responsibleOfficer) {
      res.status(400).json({ error: 'All BMWM 2016 segregation fields (color category, quantity, department, container ID, responsible officer) are required.' });
      return;
    }

    let facility = (
      facilityId
        ? db.prepare('SELECT * FROM healthcare_facilities WHERE id = ?').get(facilityId)
        : db.prepare('SELECT * FROM healthcare_facilities WHERE user_id = ?').get(req.user!.id)
    ) as { id: string; is_demo: number; address?: string } | undefined;

    if (!facility) {
      const fid = crypto.randomUUID();
      db.prepare(
        `INSERT INTO healthcare_facilities (id, user_id, facility_name, facility_type, registration_number, state, district, address, responsible_officer, contact_phone, authorization_status, is_demo, created_at)
         VALUES (?, ?, ?, 'Registered Facility', ?, 'Karnataka', 'Bengaluru Urban', 'Facility Address', ?, 'Not Provided', 'Pending Verification', ?, ?)`
      ).run(fid, req.user!.id, `${req.user!.name} Facility`, `REG-${Date.now().toString().slice(-5)}`, responsibleOfficer, req.user!.is_demo ? 1 : 0, new Date().toISOString());
      facility = { id: fid, is_demo: req.user!.is_demo ? 1 : 0 };
    }

    const id = `BMW-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();
    const status = requestCollection === false ? 'Recorded' : 'Pending';
    const desc = String(wasteDescription || `${colorCategory} category regulated biomedical waste`).trim();

    db.prepare(
      `INSERT INTO biomedical_waste_records
       (id, facility_id, user_id, color_category, waste_description, quantity_kg, unit, generation_date, collection_date, pickup_location, special_instructions, department, container_id, responsible_officer, status, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      facility.id,
      req.user!.id,
      colorCategory,
      desc,
      Number(quantityKg),
      String(unit || 'kg').trim(),
      String(generationDate || now.slice(0, 10)),
      String(collectionDate || now.slice(0, 10)),
      String(pickupLocation || facility.address || '').trim(),
      String(specialInstructions || '').trim(),
      String(department).trim(),
      String(containerId).trim(),
      String(responsibleOfficer).trim(),
      status,
      req.user!.is_demo ? 1 : 0,
      now,
      now
    );

    writeAuditLog(req.user!.id, req.user!.role, 'CREATE_BIOMEDICAL_RECORD', 'biomedical_waste_records', id, `${colorCategory}:${containerId}`);
    res.status(201).json({ id, status });
  });

  app.put('/api/biomedical/records/:id/status', requireAuth, requireRole('biomedical_collector', 'treatment_facility', 'admin'), (req: Request, res: Response) => {
    const valid = ['Pending', 'Accepted', 'Vehicle Assigned', 'On the Way', 'Collected', 'Received at Treatment Facility', 'Treatment Recorded', 'Completed'];
    const { status, vehicleNumber } = req.body as { status?: string; vehicleNumber?: string };
    if (!status || !valid.includes(status)) {
      res.status(400).json({ error: 'Invalid biomedical workflow status.' });
      return;
    }
    const rec = db.prepare('SELECT * FROM biomedical_waste_records WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!rec) {
      res.status(404).json({ error: 'Biomedical waste record not found.' });
      return;
    }

    const collectorAllowed = ['Accepted', 'Vehicle Assigned', 'On the Way'];
    const treatmentAllowed = ['Received at Treatment Facility', 'Completed'];
    if (req.user!.role === 'biomedical_collector' && !collectorAllowed.includes(status)) {
      res.status(403).json({ error: 'Collector role can only accept, assign vehicle, mark on the way, or record collection.' });
      return;
    }
    if (req.user!.role === 'treatment_facility' && !treatmentAllowed.includes(status)) {
      res.status(403).json({ error: 'Treatment facility role can only confirm receipt, record treatment, or mark completed.' });
      return;
    }

    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE biomedical_waste_records
         SET status = ?,
             collector_id = COALESCE(collector_id, ?),
             vehicle_number = COALESCE(NULLIF(?, ''), vehicle_number),
             updated_at = ?
         WHERE id = ?`
      ).run(
        status,
        req.user!.role === 'biomedical_collector' ? req.user!.id : null,
        String(vehicleNumber || ''),
        now,
        rec.id
      );

      if (status === 'Received at Treatment Facility') {
        const existingTr = db.prepare('SELECT id FROM treatment_records WHERE waste_record_id = ?').get(rec.id);
        if (!existingTr) {
          db.prepare(
            `INSERT INTO treatment_records (id, waste_record_id, treatment_facility_id, received_at, treatment_method, autoclaving_temp_c, completion_notes, completed_at, status)
             VALUES (?, ?, ?, ?, 'Pending Treatment Verification', 0, 'Received & weighed at CBMWTF gate', NULL, 'Received at Treatment Facility')`
          ).run(crypto.randomUUID(), rec.id, req.user!.id, now);
        }
      } else if (status === 'Completed') {
        db.prepare("UPDATE treatment_records SET status = 'Completed', completed_at = COALESCE(completed_at, ?) WHERE waste_record_id = ?").run(now, rec.id);
      }

      createNotification(String(rec.user_id), 'bmw_status_update', `Biomedical record ${rec.id} (${rec.container_id}) updated to ${status}.`, 'biomedical');
      writeAuditLog(req.user!.id, req.user!.role, 'BIOMEDICAL_STATUS_UPDATE', 'biomedical_waste_records', String(rec.id), status);
    });
    tx();
    res.json({ status });
  });

  app.post('/api/biomedical/records/:id/collect', requireAuth, requireRole('biomedical_collector', 'admin'), (req: Request, res: Response) => {
    const rec = db.prepare('SELECT * FROM biomedical_waste_records WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!rec) {
      res.status(404).json({ error: 'Biomedical waste record not found.' });
      return;
    }
    const { collectedQuantityKg, containerIds, transferVehicle, transferDetails } = req.body;
    const ackNo = `ACK-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO biomedical_collection_records (id, waste_record_id, collector_id, acknowledgement_no, collected_quantity_kg, container_ids, transfer_vehicle, transfer_details, status, collected_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Collected', ?)`
      ).run(
        crypto.randomUUID(),
        rec.id,
        req.user!.id,
        ackNo,
        Number(collectedQuantityKg || rec.quantity_kg),
        String(containerIds || rec.container_id),
        String(transferVehicle || rec.vehicle_number || 'Authorised Bio-Van'),
        String(transferDetails || 'Barcoded manifest verified'),
        now
      );
      db.prepare(
        `UPDATE biomedical_waste_records
         SET status = 'Collected',
             collector_id = COALESCE(collector_id, ?),
             vehicle_number = COALESCE(NULLIF(?, ''), vehicle_number),
             updated_at = ?
         WHERE id = ?`
      ).run(req.user!.id, String(transferVehicle || ''), now, rec.id);
      createNotification(String(rec.user_id), 'bmw_collected', `Container ${rec.container_id} collected (${ackNo}).`, 'biomedical');
      writeAuditLog(req.user!.id, req.user!.role, 'COLLECT_BIOMEDICAL', 'biomedical_waste_records', String(rec.id), ackNo);
    });
    tx();
    res.json({ acknowledgementNo: ackNo, status: 'Collected' });
  });

  app.post('/api/biomedical/records/:id/receive', requireAuth, requireRole('treatment_facility', 'admin'), (req: Request, res: Response) => {
    const rec = db.prepare('SELECT * FROM biomedical_waste_records WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!rec) {
      res.status(404).json({ error: 'Biomedical waste record not found.' });
      return;
    }
    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      const existingTreatment = db.prepare('SELECT id FROM treatment_records WHERE waste_record_id = ?').get(rec.id);
      if (!existingTreatment) {
        db.prepare(
          `INSERT INTO treatment_records (id, waste_record_id, treatment_facility_id, received_at, treatment_method, autoclaving_temp_c, completion_notes, completed_at, status)
           VALUES (?, ?, ?, ?, 'Pending Treatment Verification', 0, 'Received & weighed at CBMWTF gate', NULL, 'Received at Treatment Facility')`
        ).run(crypto.randomUUID(), rec.id, req.user!.id, now);
      }
      db.prepare("UPDATE biomedical_waste_records SET status = 'Received at Treatment Facility', updated_at = ? WHERE id = ?").run(now, rec.id);
      createNotification(String(rec.user_id), 'bmw_received', `Biomedical container ${rec.container_id} received at treatment facility.`, 'biomedical');
      writeAuditLog(req.user!.id, req.user!.role, 'RECEIVE_BIOMEDICAL', 'biomedical_waste_records', String(rec.id), 'Received at Treatment Facility');
    });
    tx();
    res.json({ status: 'Received at Treatment Facility' });
  });

  app.post('/api/biomedical/records/:id/treat', requireAuth, requireRole('treatment_facility', 'admin'), (req: Request, res: Response) => {
    const rec = db.prepare('SELECT * FROM biomedical_waste_records WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!rec) {
      res.status(404).json({ error: 'Biomedical waste record not found.' });
      return;
    }
    const { treatmentMethod, autoclavingTempC, completionNotes, markCompleted } = req.body;
    const nextStatus = markCompleted ? 'Completed' : 'Treatment Recorded';
    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      const existingTreatment = db.prepare('SELECT id FROM treatment_records WHERE waste_record_id = ?').get(rec.id) as { id: string } | undefined;
      if (existingTreatment) {
        db.prepare(
          `UPDATE treatment_records
           SET treatment_facility_id = ?, treatment_method = ?, autoclaving_temp_c = ?, completion_notes = ?, completed_at = ?, status = ?
           WHERE id = ?`
        ).run(
          req.user!.id,
          String(treatmentMethod || 'Autoclaving + Shredding (BMWM 2016)'),
          Number(autoclavingTempC || 134),
          String(completionNotes || 'Treatment cycle verified complete'),
          now,
          nextStatus,
          existingTreatment.id
        );
      } else {
        db.prepare(
          `INSERT INTO treatment_records (id, waste_record_id, treatment_facility_id, received_at, treatment_method, autoclaving_temp_c, completion_notes, completed_at, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          crypto.randomUUID(),
          rec.id,
          req.user!.id,
          now,
          String(treatmentMethod || 'Autoclaving + Shredding (BMWM 2016)'),
          Number(autoclavingTempC || 134),
          String(completionNotes || 'Treatment cycle verified complete'),
          now,
          nextStatus
        );
      }
      db.prepare('UPDATE biomedical_waste_records SET status = ?, updated_at = ? WHERE id = ?').run(nextStatus, now, rec.id);
      createNotification(String(rec.user_id), 'bmw_treated', `Biomedical record ${rec.id} (${rec.container_id}) updated to ${nextStatus}.`, 'biomedical');
      writeAuditLog(req.user!.id, req.user!.role, 'TREAT_BIOMEDICAL', 'biomedical_waste_records', String(rec.id), nextStatus);
    });
    tx();
    res.json({ status: nextStatus });
  });

  app.get('/api/biomedical/report.csv', requireAuth, requireRole(...BIOMEDICAL_ROLES), (req: Request, res: Response) => {
    let sql = `
      SELECT r.id, r.container_id, r.color_category, f.facility_name, f.registration_number, f.state, f.district, f.taluk, r.department, r.quantity_kg, r.unit,
             r.generation_date, r.collection_date, r.pickup_location, r.status, c.acknowledgement_no, c.transfer_vehicle, t.treatment_method, t.autoclaving_temp_c, t.completed_at, r.is_demo
      FROM biomedical_waste_records r
      JOIN healthcare_facilities f ON r.facility_id = f.id
      LEFT JOIN biomedical_collection_records c ON r.id = c.waste_record_id
      LEFT JOIN treatment_records t ON r.id = t.waste_record_id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    if (req.user!.role === 'healthcare_facility') {
      sql += ' AND r.user_id = ?';
      params.push(req.user!.id);
    }
    sql += ' ORDER BY r.created_at DESC';
    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['RecordID', 'ContainerID', 'ColorCategory', 'FacilityName', 'RegistrationNo', 'State', 'District', 'Taluk', 'Department', 'Quantity', 'Unit', 'GenerationDate', 'CollectionDate', 'PickupLocation', 'Status', 'AcknowledgementNo', 'Vehicle', 'TreatmentMethod', 'TempC', 'CompletedAt', 'IsDemo'];
    const lines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.id, r.container_id, r.color_category, r.facility_name, r.registration_number, r.state, r.district, r.taluk,
          r.department, r.quantity_kg, r.unit || 'kg', r.generation_date, r.collection_date, r.pickup_location, r.status,
          r.acknowledgement_no, r.transfer_vehicle, r.treatment_method, r.autoclaving_temp_c, r.completed_at, r.is_demo ? 'DEMO' : 'LIVE',
        ].map(esc).join(',')
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="waste-to-worth-bmwm-2016-report.csv"');
    res.send(lines.join('\n'));
  });

  // ======================== AI SMART IDENTIFICATION & MITRA ========================

  app.get('/api/ai/history', requireAuth, (req: Request, res: Response) => {
    const history = db
      .prepare('SELECT * FROM ai_identification_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 25')
      .all(req.user!.id);
    res.json({ history });
  });

  app.post('/api/ai/identify-waste', optionalAuth, async (req: Request, res: Response) => {
    const { imageBase64, mimeType, language, allowDemoFallback } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      language?: string;
      allowDemoFallback?: boolean;
    };
    if (!imageBase64 || !mimeType) {
      res.status(400).json({ error: 'Please upload or capture an image first.' });
      return;
    }
    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    const safeMime = ['image/jpeg', 'image/png', 'image/webp'].includes(mimeType) ? mimeType : 'image/jpeg';

    try {
      const result = await identifyWasteImage({
        base64Data: cleanBase64,
        mimeType: safeMime,
        language: language || 'en',
      });

      const id = crypto.randomUUID();
      if (req.user) {
        db.prepare(
          `INSERT INTO ai_identification_history
           (id, user_id, image_preview, identified_object, likely_material, category, waste_type, confidence_score, is_demo_ai, segregation_instructions, reuse_possibilities, recycling_recommendations, safe_disposal, user_confirmed, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
        ).run(
          id,
          req.user.id,
          '',
          result.identifiedObject,
          result.likelyMaterial,
          result.category,
          result.wasteType,
          result.confidenceScore,
          0,
          result.segregationInstructions,
          result.reusePossibilities,
          result.recyclingRecommendations,
          result.safeDisposalInstructions,
          new Date().toISOString()
        );
      }
      res.json({ id, result });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI analysis error';
      const isBusy = message.includes('503') || message.includes('UNAVAILABLE') || message.includes('429');
      if (message === 'GEMINI_NOT_CONFIGURED' || isBusy) {
        if (allowDemoFallback) {
          res.json({
            id: crypto.randomUUID(),
            result: {
              identifiedObject: 'Demo Sample: Clear Plastic Water Bottle',
              likelyMaterial: 'PET Plastic (Polyethylene Terephthalate)',
              category: 'Plastic',
              wasteType: 'Dry recyclable waste',
              confidenceScore: 0,
              isLowConfidence: false,
              segregationInstructions: 'Empty, rinse, flatten, and place in the Dry Recyclables bin.',
              reusePossibilities: 'Self-watering balcony herb planter (see Reuse Ideas tutorial).',
              recyclingRecommendations: 'Drop at a nearby Plastic Recycling Centre or list clean bulk bottles in Marketplace.',
              safeDisposalInstructions: 'Never burn plastic bottles; keep caps on after crushing.',
              recommendedModule: 'marketplace',
              safetyDisclaimer:
                message === 'GEMINI_NOT_CONFIGURED'
                  ? 'DEMO MODE ACTIVE: GEMINI_API_KEY is not configured. Confidence score is 0 because this is an explicit demonstration example, not a live vision inference.'
                  : 'DEMO MODE FALLBACK: Live Gemini Vision service is temporarily busy (503). Confidence score is 0 because this is an explicit demonstration sample.',
              isDemoAi: true,
            },
          });
          return;
        }
        res.status(503).json({
          error: isBusy ? 'AI_SERVICE_BUSY' : 'GEMINI_NOT_CONFIGURED',
          message: isBusy
            ? 'Gemini Vision service is experiencing high demand right now. Please try again in a few seconds or view an explicit demo sample.'
            : 'Gemini Vision API key is not configured on the server. Add GEMINI_API_KEY in Settings -> Secrets or preview in explicit Demo Mode.',
        });
        return;
      }
      res.status(500).json({ error: `AI Vision service unavailable: ${message}` });
    }
  });

  app.post('/api/ai/feedback', requireAuth, (req: Request, res: Response) => {
    const { identificationId, isAccurate, correctedCategory, comment } = req.body;
    if (!identificationId) {
      res.status(400).json({ error: 'Identification ID is required.' });
      return;
    }
    const existing = db.prepare('SELECT id FROM ai_identification_history WHERE id = ?').get(identificationId);
    if (existing) {
      db.prepare(
        `INSERT INTO identification_feedback (id, identification_id, user_id, is_accurate, corrected_category, comment, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(crypto.randomUUID(), identificationId, req.user!.id, isAccurate ? 1 : 0, String(correctedCategory || ''), String(comment || ''), new Date().toISOString());
      if (isAccurate) {
        db.prepare('UPDATE ai_identification_history SET user_confirmed = 1 WHERE id = ?').run(identificationId);
      }
    }
    res.json({ ok: true });
  });

  app.post('/api/ai/mitra', optionalAuth, async (req: Request, res: Response) => {
    const { query, language, userState } = req.body as { query?: string; language?: string; userState?: string };
    if (!query || query.trim().length < 2) {
      res.status(400).json({ error: 'Please enter or speak a question.' });
      return;
    }
    try {
      const response = await askMitraAssistant({
        query: query.trim(),
        language: language || 'en',
        userState,
      });
      res.json(response);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Mitra assistant error.';
      const isBusy = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
      res.status(isBusy ? 503 : 500).json({
        error: isBusy
          ? 'Mitra AI is temporarily busy due to high demand. Please retry in a few seconds.'
          : msg,
      });
    }
  });

  app.post('/api/translate', optionalAuth, async (req: Request, res: Response) => {
    const { targetLang, texts, domain } = req.body as {
      targetLang?: string;
      texts?: string[];
      domain?: string;
    };
    if (!targetLang || !VALID_LANGUAGES.includes(targetLang)) {
      res.status(400).json({ error: 'Valid target language code is required.' });
      return;
    }
    if (!Array.isArray(texts)) {
      res.status(400).json({ error: 'Texts array is required.' });
      return;
    }
    const result = await translateBatchTexts({ texts, targetLang, domain });
    res.json(result);
  });

  // ======================== GREEN CONTRIBUTION DASHBOARD ========================

  app.get('/api/dashboard/contributions', requireAuth, (req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM environmental_contributions WHERE user_id = ? ORDER BY recorded_at DESC')
      .all(req.user!.id) as Array<Record<string, unknown>>;

    const rewardsRows = db
      .prepare('SELECT COALESCE(SUM(points), 0) as pts FROM rewards WHERE user_id = ? AND verified = 1')
      .get(req.user!.id) as { pts: number };

    const pickupsCompleted = (
      db.prepare("SELECT COUNT(*) as c FROM pickup_bookings WHERE user_id = ? AND status = 'Completed'").get(req.user!.id) as { c: number }
    ).c;

    const reuseCompleted = (
      db.prepare("SELECT COUNT(*) as c FROM completed_reuse_projects WHERE user_id = ? AND status = 'completed'").get(req.user!.id) as { c: number }
    ).c;

    const challengesJoined = (
      db.prepare('SELECT COUNT(*) as c FROM challenge_participation WHERE user_id = ?').get(req.user!.id) as { c: number }
    ).c;

    let recycledKg = 0;
    let reusedItems = 0;
    let donatedItems = 0;
    let organicCompostedKg = 0;
    let agriRecoveredKg = 0;
    let agriSoldKg = 0;

    const byCategory: Record<string, number> = {};
    const byMonth: Record<string, number> = {};

    for (const r of rows) {
      if (!r.verified) continue;
      const cat = String(r.category);
      const kg = Number(r.weight_kg) || 0;
      const items = Number(r.items_count) || 0;
      const src = String(r.source_type);

      byCategory[cat] = (byCategory[cat] || 0) + kg;
      const monthKey = String(r.recorded_at).slice(0, 7);
      byMonth[monthKey] = (byMonth[monthKey] || 0) + kg;

      if (cat === 'Agricultural') {
        agriRecoveredKg += kg;
        if (src === 'agricultural_sale') agriSoldKg += kg;
      } else if (cat === 'Organic' || cat === 'Composting') {
        organicCompostedKg += kg;
      } else if (src === 'marketplace') {
        donatedItems += items;
        recycledKg += kg;
      } else if (src === 'reuse') {
        reusedItems += items;
      } else {
        recycledKg += kg;
      }
    }

    const badges = computeBadges(rewardsRows.pts, agriRecoveredKg, reuseCompleted + reusedItems, recycledKg);

    // Honest community comparison against verified non-demo users (never fabricated)
    const commStats = db
      .prepare(
        `SELECT COUNT(DISTINCT user_id) as contributors, COALESCE(SUM(weight_kg), 0) as total_kg
         FROM environmental_contributions WHERE is_demo = 0 AND verified = 1`
      )
      .get() as { contributors: number; total_kg: number };
    const userTotalKg = Math.round((recycledKg + organicCompostedKg + agriRecoveredKg) * 10) / 10;
    const communityAvgKg = commStats.contributors > 0 ? Math.round((commStats.total_kg / commStats.contributors) * 10) / 10 : 0;

    const milestones = [
      { label: 'First Verified Action', target: '10 pts', done: rewardsRows.pts >= 10 },
      { label: '25 kg Material Diverted', target: '25 kg', done: userTotalKg >= 25 },
      { label: 'Complete 1 Reuse Guide', target: '1 project', done: reuseCompleted >= 1 },
      { label: 'Complete 1 Doorstep Pickup', target: '1 pickup', done: pickupsCompleted >= 1 },
      { label: 'Community Challenge Verified', target: '150 pts', done: rewardsRows.pts >= 150 },
    ];

    res.json({
      summary: {
        totalWasteRecycledKg: Math.round(recycledKg * 10) / 10,
        totalItemsReused: reusedItems + reuseCompleted,
        totalItemsDonated: donatedItems,
        organicWasteCompostedKg: Math.round(organicCompostedKg * 10) / 10,
        agriWasteRecoveredKg: Math.round(agriRecoveredKg * 10) / 10,
        agriWasteSoldKg: Math.round(agriSoldKg * 10) / 10,
        completedPickups: pickupsCompleted,
        completedReuseProjects: reuseCompleted,
        challengesJoined,
        verifiedGreenPoints: rewardsRows.pts,
        badges,
        isDemoAccount: req.user!.is_demo,
      },
      communityComparison: {
        userTotalKg,
        communityAvgKg,
        activeVerifiedContributors: commStats.contributors,
        platformVerifiedTotalKg: Math.round(commStats.total_kg * 10) / 10,
      },
      milestones,
      charts: {
        byCategory: Object.entries(byCategory).map(([category, kg]) => ({ category, kg: Math.round(kg * 10) / 10 })),
        byMonth: Object.entries(byMonth)
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([month, kg]) => ({ month, kg: Math.round(kg * 10) / 10 })),
      },
      history: rows,
      methodology: {
        title: 'Waste Diversion & Conversion Factor Methodology',
        explanation:
          'Metrics reflect only verified pickup completions, verified challenge evidence, completed reuse projects, and completed marketplace exchanges. Where items are counted in units (bags = 25 kg est., standard household item = 0.8 kg est., quintal = 100 kg, tonne = 1,000 kg), conservative regional averages are applied.',
        uncertaintyNote:
          'Exact greenhouse gas (CO2e) savings depend on downstream processing efficiency, moisture content, and transport distance; therefore, Waste to Worth reports verified diverted mass (kg) directly rather than fabricating unverified carbon credit figures.',
      },
    });
  });

  app.get('/api/dashboard/role-workspace', requireAuth, (req: Request, res: Response) => {
    const uid = req.user!.id;
    const role = req.user!.role;

    const myAgriListings = (db.prepare("SELECT COUNT(*) as c FROM agricultural_listings WHERE farmer_id = ? AND status = 'Available'").get(uid) as { c: number }).c;
    const pendingAgriSales = (db.prepare("SELECT COUNT(*) as c FROM agricultural_orders o JOIN agricultural_listings a ON o.listing_id = a.id WHERE a.farmer_id = ? AND o.status = 'Pending'").get(uid) as { c: number }).c;
    const myPurchases = (db.prepare('SELECT COUNT(*) as c FROM agricultural_orders WHERE buyer_id = ?').get(uid) as { c: number }).c;
    const myHhListings = (db.prepare("SELECT COUNT(*) as c FROM marketplace_listings WHERE user_id = ? AND status = 'Available'").get(uid) as { c: number }).c;
    const myRequests = (db.prepare('SELECT COUNT(*) as c FROM marketplace_requests WHERE buyer_id = ?').get(uid) as { c: number }).c;
    const myPickupsOpen = (db.prepare("SELECT COUNT(*) as c FROM pickup_bookings WHERE user_id = ? AND status NOT IN ('Completed', 'Cancelled')").get(uid) as { c: number }).c;
    const myTransactionsCount = (db.prepare('SELECT COUNT(*) as c FROM transactions WHERE seller_id = ? OR buyer_id = ?').get(uid, uid) as { c: number }).c;
    const totalSalesInr = (db.prepare("SELECT COALESCE(SUM(amount_inr), 0) as s FROM transactions WHERE seller_id = ? AND status = 'Completed'").get(uid) as { s: number }).s;

    let collectorQueueCount = 0;
    let collectorProfile: Record<string, unknown> | null = null;
    if (role === 'waste_collector' || role === 'agricultural_collector') {
      const bType = role === 'agricultural_collector' ? 'agricultural' : 'household';
      collectorProfile = (db.prepare('SELECT * FROM collector_profiles WHERE user_id = ?').get(uid) as Record<string, unknown> | undefined) || null;
      const distList = String(collectorProfile?.service_districts || '')
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean);
      if (distList.length > 0) {
        collectorQueueCount = (
          db
            .prepare(
              `SELECT COUNT(*) as c FROM pickup_bookings WHERE booking_type = ? AND status IN ('Pending', 'Accepted', 'Vehicle Assigned', 'Collector Assigned', 'On the Way') AND LOWER(district) IN (${distList.map(() => '?').join(',')})`
            )
            .get(bType, ...distList) as { c: number }
        ).c;
      } else {
        collectorQueueCount = (
          db
            .prepare(
              "SELECT COUNT(*) as c FROM pickup_bookings WHERE booking_type = ? AND status IN ('Pending', 'Accepted', 'Vehicle Assigned', 'Collector Assigned', 'On the Way')"
            )
            .get(bType) as { c: number }
        ).c;
      }
    }

    let biomedicalSummary: Record<string, number> | null = null;
    if (BIOMEDICAL_ROLES.includes(role)) {
      const whereOwn = role === 'healthcare_facility' ? 'WHERE user_id = ?' : '';
      const args = role === 'healthcare_facility' ? [uid] : [];
      const openBio = (db.prepare(`SELECT COUNT(*) as c FROM biomedical_waste_records ${whereOwn ? whereOwn + " AND status NOT IN ('Treated', 'Completed')" : "WHERE status NOT IN ('Treated', 'Completed')"}`).get(...args) as { c: number }).c;
      const treatedBio = (db.prepare(`SELECT COUNT(*) as c FROM biomedical_waste_records ${whereOwn ? whereOwn + " AND status IN ('Treated', 'Completed')" : "WHERE status IN ('Treated', 'Completed')"}`).get(...args) as { c: number }).c;
      biomedicalSummary = { openContainers: openBio, treatedContainers: treatedBio };
    }

    const totalChallenges = (db.prepare('SELECT COUNT(*) as c FROM challenges WHERE active = 1').get() as { c: number }).c;

    res.json({
      role,
      metrics: {
        myAgriListings,
        pendingAgriSales,
        myPurchases,
        myHhListings,
        myRequests,
        myPickupsOpen,
        myTransactionsCount,
        totalSalesInr: Math.round(totalSalesInr),
        collectorQueueCount,
        totalChallenges,
      },
      collectorProfile,
      biomedicalSummary,
    });
  });

  // ======================== NOTIFICATIONS & FEEDBACK ========================

  app.get('/api/notifications', requireAuth, (req: Request, res: Response) => {
    const notifications = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
      .all(req.user!.id);
    res.json({ notifications });
  });

  app.put('/api/notifications/:id/read', requireAuth, (req: Request, res: Response) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
    res.json({ ok: true });
  });

  app.put('/api/notifications/read-all', requireAuth, (req: Request, res: Response) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
    res.json({ ok: true });
  });

  app.get('/api/feedback', requireAuth, (req: Request, res: Response) => {
    const items =
      req.user!.role === 'admin'
        ? db.prepare('SELECT c.*, u.name as user_name, u.email as user_email FROM complaints c JOIN users u ON c.user_id = u.id ORDER BY c.created_at DESC').all()
        : db.prepare('SELECT * FROM complaints WHERE user_id = ? ORDER BY created_at DESC').all(req.user!.id);
    res.json({ items });
  });

  app.post('/api/feedback', requireAuth, (req: Request, res: Response) => {
    const { category, targetId, rating, subject, message } = req.body;
    if (!category || !subject || !message) {
      res.status(400).json({ error: 'Category, subject, and message are required.' });
      return;
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO complaints (id, user_id, category, target_id, rating, subject, message, status, admin_response, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Open', '', ?, ?)`
    ).run(id, req.user!.id, String(category), String(targetId || ''), rating ? Number(rating) : null, String(subject).trim(), String(message).trim(), now, now);
    res.status(201).json({ id });
  });

  app.put('/api/feedback/:id/respond', requireAuth, requireRole('admin'), (req: Request, res: Response) => {
    const { status, adminResponse } = req.body;
    db.prepare('UPDATE complaints SET status = ?, admin_response = ?, updated_at = ? WHERE id = ?').run(
      String(status || 'Resolved'),
      String(adminResponse || ''),
      new Date().toISOString(),
      req.params.id
    );
    res.json({ ok: true });
  });

  // ======================== ADMIN DASHBOARD ========================

  app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req: Request, res: Response) => {
    const usersByRole = db.prepare('SELECT role, COUNT(*) as count FROM users GROUP BY role').all();
    const pendingEvidence = db
      .prepare(
        `SELECT es.*, cp.challenge_id, c.title as challenge_title, u.name as user_name
         FROM evidence_submissions es
         JOIN challenge_participation cp ON es.participation_id = cp.id
         JOIN challenges c ON cp.challenge_id = c.id
         JOIN users u ON es.user_id = u.id
         WHERE es.status = 'Pending'
         ORDER BY es.submitted_at DESC`
      )
      .all();
    const allUsers = db
      .prepare(
        `SELECT u.id, u.email, u.role, u.name, u.verified, u.is_demo, u.created_at, p.state, p.district, p.organization_name, p.authorization_status
         FROM users u
         LEFT JOIN user_profiles p ON u.id = p.user_id
         ORDER BY u.created_at DESC`
      )
      .all();
    const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50').all();
    const pickupsSummary = db.prepare('SELECT status, COUNT(*) as count FROM pickup_bookings GROUP BY status').all();
    const wasteByCategory = db.prepare('SELECT category, ROUND(SUM(weight_kg), 1) as total_kg FROM environmental_contributions GROUP BY category').all();
    const agriCount = (db.prepare('SELECT COUNT(*) as c FROM agricultural_listings').get() as { c: number }).c;
    const reuseCompletedCount = (db.prepare("SELECT COUNT(*) as c FROM completed_reuse_projects WHERE status = 'completed'").get() as { c: number }).c;

    const hhModeration = db
      .prepare(
        `SELECT m.id, 'household' as listing_type, m.title, m.category, m.district, m.state, m.status, m.is_demo, u.name as owner_name
         FROM marketplace_listings m JOIN users u ON m.user_id = u.id
         ORDER BY m.created_at DESC LIMIT 20`
      )
      .all();
    const agriModeration = db
      .prepare(
        `SELECT a.id, 'agricultural' as listing_type, a.title, a.material_type as category, a.district, a.state, a.status, a.is_demo, u.name as owner_name
         FROM agricultural_listings a JOIN users u ON a.farmer_id = u.id
         ORDER BY a.created_at DESC LIMIT 20`
      )
      .all();
    const pickupsList = db
      .prepare(
        `SELECT p.id, p.booking_type, p.waste_category, p.quantity, p.unit, p.district, p.state, p.status, p.vehicle_number, p.is_demo, u.name as requester_name
         FROM pickup_bookings p JOIN users u ON p.user_id = u.id
         ORDER BY p.created_at DESC LIMIT 25`
      )
      .all();
    const centres = db.prepare('SELECT * FROM recycling_centres ORDER BY created_at DESC').all();
    const healthcareFacilities = db.prepare('SELECT * FROM healthcare_facilities ORDER BY created_at DESC').all();
    const pickupsByService = db.prepare('SELECT booking_type, status, COUNT(*) as count FROM pickup_bookings GROUP BY booking_type, status').all();
    const biomedicalByStatus = db.prepare('SELECT status, COUNT(*) as count FROM biomedical_waste_records GROUP BY status').all();
    const districtBreakdown = db
      .prepare(
        `SELECT district,
                state,
                COUNT(DISTINCT id) as users_count,
                (SELECT COUNT(*) FROM agricultural_listings a WHERE LOWER(a.district) = LOWER(up.district)) as agri_listings,
                (SELECT COUNT(*) FROM marketplace_listings m WHERE LOWER(m.district) = LOWER(up.district)) as hh_listings,
                (SELECT COUNT(*) FROM pickup_bookings pb WHERE LOWER(pb.district) = LOWER(up.district)) as pickups_count,
                (SELECT COUNT(*) FROM recycling_centres rc WHERE LOWER(rc.district) = LOWER(up.district)) as centres_count,
                (SELECT COUNT(*) FROM healthcare_facilities hf WHERE LOWER(hf.district) = LOWER(up.district)) as facilities_count
         FROM (
           SELECT district, state, user_id as id FROM user_profiles WHERE district != ''
           UNION
           SELECT district, state, id FROM agricultural_listings WHERE district != ''
           UNION
           SELECT district, state, id FROM pickup_bookings WHERE district != ''
           UNION
           SELECT district, state, id FROM recycling_centres WHERE district != ''
         ) up
         GROUP BY LOWER(district)
         ORDER BY pickups_count DESC, agri_listings DESC, district ASC
         LIMIT 50`
      )
      .all();

    res.json({
      usersByRole,
      pendingEvidence,
      allUsers,
      auditLogs,
      pickupsSummary,
      pickupsByService,
      biomedicalByStatus,
      districtBreakdown,
      wasteByCategory,
      agriCount,
      reuseCompletedCount,
      marketplaceListings: [...hhModeration, ...agriModeration],
      pickupsList,
      centres,
      healthcareFacilities,
    });
  });

  app.put('/api/admin/listings/:type/:id/moderate', requireAuth, requireRole('admin'), (req: Request, res: Response) => {
    const { type, id } = req.params;
    const { status } = req.body as { status?: string };
    if (!['household', 'agricultural'].includes(type) || !['Available', 'Removed'].includes(String(status))) {
      res.status(400).json({ error: 'Invalid listing type or moderation status.' });
      return;
    }
    const table = type === 'agricultural' ? 'agricultural_listings' : 'marketplace_listings';
    db.prepare(`UPDATE ${table} SET status = ?, updated_at = ? WHERE id = ?`).run(status, new Date().toISOString(), id);
    writeAuditLog(req.user!.id, req.user!.role, 'MODERATE_LISTING', table, id, `status=${status}`);
    res.json({ ok: true });
  });

  app.post('/api/admin/centres', requireAuth, requireRole('admin'), (req: Request, res: Response) => {
    const { name, category, address, state, district, city, pincode, lat, lng, acceptedWaste, phone, openingHours } = req.body;
    if (!name || !category || !address || !state || !district || !city || !pincode || !lat || !lng) {
      res.status(400).json({ error: 'All centre address and coordinate fields are required.' });
      return;
    }
    const id = crypto.randomUUID();
    const acceptedArr = Array.isArray(acceptedWaste)
      ? acceptedWaste
      : String(acceptedWaste || category)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    db.prepare(
      `INSERT INTO recycling_centres (id, name, category, address, state, district, city, pincode, lat, lng, accepted_waste_json, phone, opening_hours, is_verified, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?)`
    ).run(
      id,
      String(name).trim(),
      String(category).trim(),
      String(address).trim(),
      String(state).trim(),
      String(district).trim(),
      String(city).trim(),
      String(pincode).trim(),
      Number(lat),
      Number(lng),
      JSON.stringify(acceptedArr),
      String(phone || 'Not provided').trim(),
      String(openingHours || '09:00 - 18:00').trim(),
      new Date().toISOString()
    );
    writeAuditLog(req.user!.id, req.user!.role, 'ADD_VERIFIED_CENTRE', 'recycling_centres', id, String(name));
    res.status(201).json({ id });
  });

  app.put('/api/admin/centres/:id/verify', requireAuth, requireRole('admin'), (req: Request, res: Response) => {
    const { isVerified } = req.body as { isVerified?: boolean };
    db.prepare('UPDATE recycling_centres SET is_verified = ?, is_demo = ? WHERE id = ?').run(
      isVerified ? 1 : 0,
      isVerified ? 0 : 1,
      req.params.id
    );
    writeAuditLog(req.user!.id, req.user!.role, 'VERIFY_CENTRE', 'recycling_centres', req.params.id, `verified=${Boolean(isVerified)}`);
    res.json({ ok: true });
  });

  app.get('/api/admin/report.csv', requireAuth, requireRole('admin'), (_req: Request, res: Response) => {
    const rows = db
      .prepare(
        `SELECT e.recorded_at, u.name as user_name, u.role, p.state, p.district, e.category, e.weight_kg, e.items_count, e.source_type, e.verified, e.is_demo
         FROM environmental_contributions e
         JOIN users u ON e.user_id = u.id
         LEFT JOIN user_profiles p ON u.id = p.user_id
         ORDER BY e.recorded_at DESC`
      )
      .all() as Array<Record<string, unknown>>;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['RecordedAt', 'UserName', 'Role', 'State', 'District', 'Category', 'WeightKg', 'ItemsCount', 'SourceType', 'Verified', 'DatasetType'];
    const lines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.recorded_at,
          r.user_name,
          r.role,
          r.state,
          r.district,
          r.category,
          r.weight_kg,
          r.items_count,
          r.source_type,
          r.verified ? 'Verified' : 'Pending',
          r.is_demo ? 'DEMO' : 'GENUINE',
        ]
          .map(esc)
          .join(',')
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="waste-to-worth-environmental-report.csv"');
    res.send(lines.join('\n'));
  });

  app.put('/api/admin/users/:id/verify', requireAuth, requireRole('admin'), (req: Request, res: Response) => {
    const { verified, authorizationStatus } = req.body as { verified?: boolean; authorizationStatus?: string };
    db.prepare('UPDATE users SET verified = ?, updated_at = ? WHERE id = ?').run(
      verified ? 1 : 0,
      new Date().toISOString(),
      req.params.id
    );
    if (authorizationStatus) {
      db.prepare('UPDATE user_profiles SET authorization_status = ?, updated_at = ? WHERE user_id = ?').run(
        authorizationStatus,
        new Date().toISOString(),
        req.params.id
      );
      db.prepare('UPDATE healthcare_facilities SET authorization_status = ? WHERE user_id = ?').run(authorizationStatus, req.params.id);
      db.prepare('UPDATE collector_profiles SET is_authorized = ? WHERE user_id = ?').run(verified ? 1 : 0, req.params.id);
    }
    writeAuditLog(req.user!.id, req.user!.role, 'ADMIN_VERIFY_USER', 'users', req.params.id, `verified=${verified}`);
    res.json({ ok: true });
  });

  app.post('/api/admin/reset-demo', requireAuth, requireRole('admin'), (req: Request, res: Response) => {
    resetDemoData();
    writeAuditLog(req.user!.id, req.user!.role, 'RESET_DEMO_DATA', 'system', 'demo', 'Administrator reset demonstration dataset');
    res.json({ ok: true, message: 'Demonstration records reset to initial sample state.' });
  });
}

function getFullUserPayload(userId: string) {
  const user = db
    .prepare(
      `SELECT u.id, u.email, u.role, u.name, u.phone, u.verified, u.is_demo, u.created_at,
              p.state, p.district, p.taluk, p.village, p.pincode, p.address, p.organization_name, p.bio, p.license_number, p.authorization_status,
              pref.language, pref.interface_mode, pref.high_contrast, pref.low_bandwidth_mode
       FROM users u
       LEFT JOIN user_profiles p ON u.id = p.user_id
       LEFT JOIN user_preferences pref ON u.id = pref.user_id
       WHERE u.id = ?`
    )
    .get(userId) as Record<string, unknown> | undefined;
  if (!user) return null;
  return {
    ...user,
    verified: Boolean(user.verified),
    is_demo: Boolean(user.is_demo),
    high_contrast: Boolean(user.high_contrast),
    low_bandwidth_mode: Boolean(user.low_bandwidth_mode),
  };
}
