import { Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(ticketId: string, userId: string, role: UserRole) {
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

    return this.prisma.activityLog.findMany({
      where: { ticketId },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    });
  }
}
