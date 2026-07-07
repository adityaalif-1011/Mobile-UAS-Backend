import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AttachmentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async findTicketOrFail(ticketId: string) {
    const ticket = await this.prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }
    return ticket;
  }

  private canAccess(ticket: { createdById: string; assignedToId: string | null }, userId: string, role: UserRole) {
    if (role === UserRole.ADMIN) return true;
    if (role === UserRole.USER && ticket.createdById === userId) return true;
    if (role === UserRole.HELPDESK && ticket.assignedToId === userId) return true;
    throw new NotFoundException('Ticket not found');
  }

  async upload(
    ticketId: string,
    userId: string,
    role: UserRole,
    file: Express.Multer.File,
    commentId?: string,
  ) {
    const ticket = await this.findTicketOrFail(ticketId);
    this.canAccess(ticket, userId, role);

    const attachment = await this.prisma.attachment.create({
      data: {
        filename: file.filename,
        originalName: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        path: file.path,
        ticketId,
        commentId: commentId ?? null,
        uploadedById: userId,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        action: 'ATTACHMENT_UPLOADED',
        details: { filename: file.originalname, attachmentId: attachment.id },
        ticketId,
        userId,
      },
    });

    return attachment;
  }

  async findAll(ticketId: string, userId: string, role: UserRole) {
    const ticket = await this.findTicketOrFail(ticketId);
    this.canAccess(ticket, userId, role);

    return this.prisma.attachment.findMany({
      where: { ticketId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async remove(ticketId: string, attachmentId: string, userId: string, role: UserRole) {
    const ticket = await this.findTicketOrFail(ticketId);
    this.canAccess(ticket, userId, role);

    const attachment = await this.prisma.attachment.findUnique({
      where: { id: attachmentId },
    });
    if (!attachment || attachment.ticketId !== ticketId) {
      throw new NotFoundException('Attachment not found');
    }
    if (attachment.uploadedById !== userId && role !== UserRole.ADMIN) {
      throw new ForbiddenException('You can only delete your own attachments');
    }

    await this.prisma.attachment.delete({ where: { id: attachmentId } });

    return { message: 'Attachment deleted successfully' };
  }
}
