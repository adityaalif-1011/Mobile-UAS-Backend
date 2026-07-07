const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding database...');

  // Clean existing data (order matters due to FK constraints)
  await prisma.notification.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.user.deleteMany();
  console.log('  ✓ Cleaned existing data');

  // ── Users ──────────────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash('password123', 10);
  const adminHash = await bcrypt.hash('admin123', 10);
  const helpdeskHash = await bcrypt.hash('helpdesk123', 10);
  const userHash = await bcrypt.hash('user123', 10);

  const upsertUser = async (data) =>
    prisma.user.upsert({
      where: { email: data.email },
      update: {},
      create: data,
    });

  const admin = await upsertUser({
    name: 'Admin',
    email: 'admin@quickticket.com',
    password: adminHash,
    role: 'ADMIN',
    isActive: true,
  });
  console.log(`  ✓ Admin: ${admin.email}`);

  const helpdesk = await upsertUser({
    name: 'Sarah Chen',
    email: 'helpdesk@quickticket.com',
    password: helpdeskHash,
    role: 'HELPDESK',
    isActive: true,
  });
  console.log(`  ✓ Helpdesk: ${helpdesk.email}`);

  const user = await upsertUser({
    name: 'John Doe',
    email: 'user@quickticket.com',
    password: userHash,
    role: 'USER',
    isActive: true,
  });
  console.log(`  ✓ User: ${user.email}`);

  const demoUsers = await Promise.all([
    upsertUser({ name: 'Alice Johnson', email: 'alice@demo.com', password: passwordHash, role: 'USER', isActive: true }),
    upsertUser({ name: 'Bob Williams', email: 'bob@demo.com', password: passwordHash, role: 'USER', isActive: true }),
    upsertUser({ name: 'Carol Martinez', email: 'carol@demo.com', password: passwordHash, role: 'HELPDESK', isActive: true }),
    upsertUser({ name: 'David Brown', email: 'david@demo.com', password: passwordHash, role: 'HELPDESK', isActive: true }),
    upsertUser({ name: 'Eve Davis', email: 'eve@demo.com', password: passwordHash, role: 'USER', isActive: true }),
  ]);
  console.log(`  ✓ ${demoUsers.length} demo users created`);

  // ── Tickets ─────────────────────────────────────────────────────────
  const tickets = await Promise.all([
    prisma.ticket.create({
      data: {
        ticketNumber: 'TKT-000001',
        title: 'Wi-Fi connection drops every 10 minutes',
        description: 'My office Wi-Fi keeps disconnecting. Need help ASAP.',
        status: 'OPEN',
        priority: 'HIGH',
        category: 'NETWORK',
        createdById: user.id,
      },
    }),
    prisma.ticket.create({
      data: {
        ticketNumber: 'TKT-000002',
        title: 'Laptop will not boot after update',
        description: 'Windows update caused blue screen on startup.',
        status: 'ASSIGNED',
        priority: 'CRITICAL',
        category: 'HARDWARE',
        createdById: demoUsers[0].id,
        assignedToId: helpdesk.id,
      },
    }),
    prisma.ticket.create({
      data: {
        ticketNumber: 'TKT-000003',
        title: 'VPN access not working',
        description: 'Cannot connect to company VPN from home.',
        status: 'IN_PROGRESS',
        priority: 'HIGH',
        category: 'NETWORK',
        createdById: demoUsers[1].id,
        assignedToId: demoUsers[2].id,
      },
    }),
    prisma.ticket.create({
      data: {
        ticketNumber: 'TKT-000004',
        title: 'Printer not responding',
        description: 'Network printer shows offline status.',
        status: 'OPEN',
        priority: 'MEDIUM',
        category: 'HARDWARE',
        createdById: demoUsers[4].id,
      },
    }),
    prisma.ticket.create({
      data: {
        ticketNumber: 'TKT-000005',
        title: 'Email client crashes on startup',
        description: 'Outlook crashes immediately when opened.',
        status: 'RESOLVED',
        priority: 'MEDIUM',
        category: 'SOFTWARE',
        createdById: user.id,
        assignedToId: helpdesk.id,
        resolvedAt: new Date(),
      },
    }),
    prisma.ticket.create({
      data: {
        ticketNumber: 'TKT-000006',
        title: 'Access request to shared drive',
        description: 'Need read/write access to \\\\server\\projects',
        status: 'CLOSED',
        priority: 'LOW',
        category: 'OTHER',
        createdById: demoUsers[1].id,
        assignedToId: demoUsers[3].id,
        resolvedAt: new Date(),
        closedAt: new Date(),
      },
    }),
    prisma.ticket.create({
      data: {
        ticketNumber: 'TKT-000007',
        title: 'Slack notifications not working',
        description: 'Not receiving any push notifications on mobile.',
        status: 'ASSIGNED',
        priority: 'LOW',
        category: 'SOFTWARE',
        createdById: user.id,
        assignedToId: demoUsers[2].id,
      },
    }),
    prisma.ticket.create({
      data: {
        ticketNumber: 'TKT-000008',
        title: 'Keyboard keys sticking',
        description: 'Several keys on my mechanical keyboard are sticking.',
        status: 'OPEN',
        priority: 'LOW',
        category: 'HARDWARE',
        createdById: demoUsers[0].id,
      },
    }),
    prisma.ticket.create({
      data: {
        ticketNumber: 'TKT-000009',
        title: 'Website login page broken',
        description: 'The internal CRM login shows a 500 error.',
        status: 'IN_PROGRESS',
        priority: 'CRITICAL',
        category: 'SOFTWARE',
        createdById: demoUsers[4].id,
        assignedToId: helpdesk.id,
      },
    }),
    prisma.ticket.create({
      data: {
        ticketNumber: 'TKT-000010',
        title: 'Conference room AV setup',
        description: 'Projector and microphone need configuration for tomorrow meeting.',
        status: 'OPEN',
        priority: 'MEDIUM',
        category: 'OTHER',
        createdById: demoUsers[1].id,
      },
    }),
  ]);
  console.log(`  ✓ ${tickets.length} tickets created`);

  // ── Activity Logs ───────────────────────────────────────────────────
  const logs = await Promise.all([
    prisma.activityLog.create({ data: { action: 'TICKET_CREATED', details: { ticketNumber: 'TKT-000001' }, ticketId: tickets[0].id, userId: user.id } }),
    prisma.activityLog.create({ data: { action: 'TICKET_CREATED', details: { ticketNumber: 'TKT-000002' }, ticketId: tickets[1].id, userId: demoUsers[0].id } }),
    prisma.activityLog.create({ data: { action: 'TICKET_ASSIGNED', details: { assignedTo: helpdesk.name }, ticketId: tickets[1].id, userId: admin.id } }),
    prisma.activityLog.create({ data: { action: 'TICKET_CREATED', details: { ticketNumber: 'TKT-000003' }, ticketId: tickets[2].id, userId: demoUsers[1].id } }),
    prisma.activityLog.create({ data: { action: 'TICKET_ASSIGNED', details: { assignedTo: demoUsers[2].name }, ticketId: tickets[2].id, userId: admin.id } }),
    prisma.activityLog.create({ data: { action: 'STATUS_CHANGED', details: { from: 'OPEN', to: 'ASSIGNED' }, ticketId: tickets[2].id, userId: admin.id } }),
    prisma.activityLog.create({ data: { action: 'STATUS_CHANGED', details: { from: 'ASSIGNED', to: 'IN_PROGRESS' }, ticketId: tickets[2].id, userId: demoUsers[2].id } }),
    prisma.activityLog.create({ data: { action: 'TICKET_CREATED', details: { ticketNumber: 'TKT-000005' }, ticketId: tickets[4].id, userId: user.id } }),
    prisma.activityLog.create({ data: { action: 'TICKET_ASSIGNED', details: { assignedTo: helpdesk.name }, ticketId: tickets[4].id, userId: admin.id } }),
    prisma.activityLog.create({ data: { action: 'STATUS_CHANGED', details: { from: 'ASSIGNED', to: 'IN_PROGRESS' }, ticketId: tickets[4].id, userId: helpdesk.id } }),
    prisma.activityLog.create({ data: { action: 'STATUS_CHANGED', details: { from: 'IN_PROGRESS', to: 'RESOLVED' }, ticketId: tickets[4].id, userId: helpdesk.id } }),
    prisma.activityLog.create({ data: { action: 'TICKET_CREATED', details: { ticketNumber: 'TKT-000009' }, ticketId: tickets[8].id, userId: demoUsers[4].id } }),
    prisma.activityLog.create({ data: { action: 'TICKET_ASSIGNED', details: { assignedTo: helpdesk.name }, ticketId: tickets[8].id, userId: admin.id } }),
    prisma.activityLog.create({ data: { action: 'STATUS_CHANGED', details: { from: 'ASSIGNED', to: 'IN_PROGRESS' }, ticketId: tickets[8].id, userId: helpdesk.id } }),
  ]);
  console.log(`  ✓ ${logs.length} activity logs created`);

  // ── Comments ────────────────────────────────────────────────────────
  const comments = await Promise.all([
    prisma.comment.create({ data: { content: 'I have already tried restarting the router, but the issue persists.', ticketId: tickets[0].id, userId: user.id } }),
    prisma.comment.create({ data: { content: 'We will send a technician to check the connection.', ticketId: tickets[0].id, userId: helpdesk.id } }),
    prisma.comment.create({ data: { content: 'Can you bring the laptop to IT support? We need to run diagnostics.', ticketId: tickets[1].id, userId: helpdesk.id } }),
    prisma.comment.create({ data: { content: 'I will come by at 2 PM today.', ticketId: tickets[1].id, userId: demoUsers[0].id } }),
    prisma.comment.create({ data: { content: 'Try switching to the backup VPN server at vpn-backup.company.com', ticketId: tickets[2].id, userId: demoUsers[2].id } }),
    prisma.comment.create({ data: { content: 'That worked! Thank you for the quick fix.', ticketId: tickets[2].id, userId: demoUsers[1].id } }),
    prisma.comment.create({ data: { content: 'The email issue has been resolved after clearing the cache.', ticketId: tickets[4].id, userId: helpdesk.id } }),
    prisma.comment.create({ data: { content: 'Can confirm, email is working now. Thanks!', ticketId: tickets[4].id, userId: user.id } }),
    prisma.comment.create({ data: { content: 'We are deploying a hotfix for the CRM login issue.', ticketId: tickets[8].id, userId: helpdesk.id } }),
    prisma.comment.create({ data: { content: 'Please keep me updated on the progress.', ticketId: tickets[8].id, userId: demoUsers[4].id } }),
  ]);
  console.log(`  ✓ ${comments.length} comments created`);

  // ── Activity logs for comments ──────────────────────────────────────
  for (const c of comments) {
    await prisma.activityLog.create({
      data: { action: 'COMMENT_ADDED', details: { commentId: c.id }, ticketId: c.ticketId, userId: c.userId },
    });
  }
  console.log(`  ✓ ${comments.length} comment activity logs created`);

  // ── Notifications ───────────────────────────────────────────────────
  const notifications = await Promise.all([
    prisma.notification.create({ data: { type: 'TICKET_ASSIGNED', title: 'Helpdesk assigned to your ticket', message: 'Sarah Chen has been assigned to "Laptop will not boot after update"', userId: demoUsers[0].id, ticketId: tickets[1].id } }),
    prisma.notification.create({ data: { type: 'TICKET_ASSIGNED', title: 'New ticket assigned to you', message: 'Ticket "Laptop will not boot after update" has been assigned to you', userId: helpdesk.id, ticketId: tickets[1].id } }),
    prisma.notification.create({ data: { type: 'STATUS_CHANGED', title: 'Ticket status updated', message: 'Ticket "VPN access not working" moved to IN_PROGRESS', userId: demoUsers[1].id, ticketId: tickets[2].id } }),
    prisma.notification.create({ data: { type: 'STATUS_CHANGED', title: 'Ticket status updated', message: 'Ticket "Email client crashes on startup" moved to RESOLVED', userId: user.id, ticketId: tickets[4].id } }),
    prisma.notification.create({ data: { type: 'NEW_COMMENT', title: 'New comment on your ticket', message: 'Sarah Chen commented on "Wi-Fi connection drops every 10 minutes"', userId: user.id, ticketId: tickets[0].id } }),
    prisma.notification.create({ data: { type: 'NEW_COMMENT', title: 'New comment on your ticket', message: 'John Doe commented on "Wi-Fi connection drops every 10 minutes"', userId: helpdesk.id, ticketId: tickets[0].id } }),
    prisma.notification.create({ data: { type: 'TICKET_ASSIGNED', title: 'New ticket assigned to you', message: 'Ticket "Website login page broken" has been assigned to you', userId: helpdesk.id, ticketId: tickets[8].id } }),
    prisma.notification.create({ data: { type: 'STATUS_CHANGED', title: 'Ticket status updated', message: 'Ticket "Website login page broken" moved to IN_PROGRESS', userId: demoUsers[4].id, ticketId: tickets[8].id } }),
  ]);
  console.log(`  ✓ ${notifications.length} notifications created`);

  // ── Attachment metadata ─────────────────────────────────────────────
  const attachments = await Promise.all([
    prisma.attachment.create({
      data: {
        filename: 'error-screenshot.png',
        originalName: 'error-screenshot.png',
        mimetype: 'image/png',
        size: 245760,
        path: 'uploads/error-screenshot.png',
        ticketId: tickets[0].id,
        uploadedById: user.id,
      },
    }),
    prisma.attachment.create({
      data: {
        filename: 'diagnostic-log.txt',
        originalName: 'diagnostic-log.txt',
        mimetype: 'text/plain',
        size: 1280,
        path: 'uploads/diagnostic-log.txt',
        ticketId: tickets[1].id,
        uploadedById: demoUsers[0].id,
      },
    }),
    prisma.attachment.create({
      data: {
        filename: 'vpn-config.ovpn',
        originalName: 'vpn-config.ovpn',
        mimetype: 'application/octet-stream',
        size: 4096,
        path: 'uploads/vpn-config.ovpn',
        ticketId: tickets[2].id,
        uploadedById: demoUsers[1].id,
      },
    }),
  ]);
  console.log(`  ✓ ${attachments.length} attachment records created`);

  console.log('\n✅ Seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
