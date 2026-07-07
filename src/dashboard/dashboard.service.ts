import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(userId: string, role: UserRole) {
    const where: any = {};

    if (role === UserRole.USER) {
      where.createdById = userId;
    } else if (role === UserRole.HELPDESK) {
      where.assignedToId = userId;
    }

    const [total, open, assigned, inProgress, resolved, closed] = await Promise.all([
      this.prisma.ticket.count({ where }),
      this.prisma.ticket.count({ where: { ...where, status: 'OPEN' } }),
      this.prisma.ticket.count({ where: { ...where, status: 'ASSIGNED' } }),
      this.prisma.ticket.count({ where: { ...where, status: 'IN_PROGRESS' } }),
      this.prisma.ticket.count({ where: { ...where, status: 'RESOLVED' } }),
      this.prisma.ticket.count({ where: { ...where, status: 'CLOSED' } }),
    ]);

    return {
      totalTickets: total,
      openTickets: open,
      assignedTickets: assigned,
      inProgressTickets: inProgress,
      resolvedTickets: resolved,
      closedTickets: closed,
    };
  }
}
