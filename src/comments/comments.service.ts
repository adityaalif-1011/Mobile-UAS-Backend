import { Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCommentDto } from './dto/create-comment.dto';

@Injectable()
export class CommentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async findAccessibleTicketOrFail(ticketId: string, userId: string, role: UserRole) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
    });
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    const isAdmin = role === UserRole.ADMIN;
    const isOwner = ticket.createdById === userId;
    const isAssignedStaff = role === UserRole.HELPDESK && ticket.assignedToId === userId;
    if (role === UserRole.HELPDESK) {
      if (!isAssignedStaff) throw new NotFoundException('Ticket not found');
    } else if (role === UserRole.USER) {
      if (!isOwner) throw new NotFoundException('Ticket not found');
    } else if (!isAdmin) {
      throw new NotFoundException('Ticket not found');
    }
    return ticket;
  }

  async findAll(ticketId: string, userId: string, role: UserRole) {
    await this.findAccessibleTicketOrFail(ticketId, userId, role);

    return this.prisma.comment.findMany({
      where: { ticketId },
      orderBy: { createdAt: 'asc' },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    });
  }

  async create(ticketId: string, dto: CreateCommentDto, userId: string, role: UserRole) {
    const ticket = await this.findAccessibleTicketOrFail(ticketId, userId, role);

    const comment = await this.prisma.comment.create({
      data: {
        content: dto.message,
        ticketId,
        userId,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    await this.prisma.activityLog.create({
      data: {
        action: 'COMMENT_ADDED',
        details: { commentId: comment.id },
        ticketId,
        userId,
      },
    });

    if (ticket.createdById !== userId) {
      await this.prisma.notification.create({
        data: {
          type: 'NEW_COMMENT',
          title: 'New comment on your ticket',
          message: `${comment.user.name} commented on "${ticket.title}"`,
          userId: ticket.createdById,
          ticketId,
        },
      });
    }

    return comment;
  }
}
